"""Bake the first-party Territos ore, coastal pine and survey ruin atlas with Pillow.

The front of each tile is (positive x, positive y). All units are native sprite pixels.
No input artwork, fonts, textures or online resources are used.
"""

from math import ceil, cos, exp, floor, pi, sin, sqrt
from pathlib import Path
from random import Random

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CELL = (156, 144)
TAU = 2 * pi


def pigment(rgb, gain):
    return tuple(max(0, min(255, round(c * gain))) for c in rgb)


def project(point):
    x, y, z = point
    return 75 + 0.88 * (x - y), 107 + 0.45 * (x + y) - z, x + y + 0.90 * z


class Tile:
    def __init__(self):
        self.image = Image.new("RGBA", CELL)
        self.pixels = self.image.load()
        self.depth = [[float("-inf")] * CELL[0] for _ in range(CELL[1])]
        for y in range(92, 130):
            for x in range(43, 123):
                radius = ((x - 81) / 31) ** 2 + ((y - 111) / 11) ** 2
                alpha = round(90 * max(0, exp(-radius * 1.7) - 0.05))
                if alpha:
                    self.pixels[x, y] = (17, 26, 34, alpha)

    def triangle(self, a, b, c, color, grain):
        ax, ay, az = project(a)
        bx, by, bz = project(b)
        cx, cy, cz = project(c)
        area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(area) < 0.001:
            return
        for y in range(max(0, floor(min(ay, by, cy))), min(CELL[1], ceil(max(ay, by, cy)))):
            for x in range(max(0, floor(min(ax, bx, cx))), min(CELL[0], ceil(max(ax, bx, cx)))):
                dx, dy = x + 0.5 - ax, y + 0.5 - ay
                u = (dx * (cy - ay) - dy * (cx - ax)) / area
                v = ((bx - ax) * dy - (by - ay) * dx) / area
                if min(u, v, 1 - u - v) < -0.00001:
                    continue
                depth = az + u * (bz - az) + v * (cz - az)
                if self.depth[y][x] > depth + 0.0001:
                    continue
                self.depth[y][x] = depth
                speckle = ((x * 47 + y * 109 + (x // 3) * (y // 2) * 7) % 19 - 9) / 9
                self.pixels[x, y] = (*pigment(color, 1 + grain * speckle), 255)

    def face(self, vertices, color, grain=0.026):
        for i in range(1, len(vertices) - 1):
            self.triangle(vertices[0], vertices[i], vertices[i + 1], color, grain)


def ring(x, y, z, radius, count, phase=0, squeeze=1, jagged=None):
    vertices = []
    for i in range(count):
        angle = phase + TAU * i / count
        r = radius * (jagged[i] if jagged else 1)
        vertices.append((x + r * cos(angle), y + squeeze * r * sin(angle), z))
    return vertices


def sides(tile, lower, upper, color, shade=1, grain=0.026):
    for i, a in enumerate(lower):
        j = (i + 1) % len(lower)
        b = lower[j]
        nx, ny = b[1] - a[1], a[0] - b[0]
        length = max(0.001, sqrt(nx * nx + ny * ny))
        light = 0.81 + 0.37 * (-0.28 * nx + 0.82 * ny) / length
        tile.face([a, b, upper[j], upper[i]], pigment(color, light * shade), grain)


def rock(tile, rng, x, y, radius, height, color):
    count = rng.choice((5, 6, 7))
    phase = rng.random()
    irregular = [rng.uniform(0.77, 1.15) for _ in range(count)]
    base = ring(x, y, 0, radius, count, phase, 0.82, irregular)
    ledge = ring(x + 0.3, y - 0.2, height * 0.56, radius * 1.04, count, phase, 0.82, irregular)
    cap = ring(x - 0.4, y - 0.2, height, radius * 0.67, count, phase, 0.82, irregular)
    sides(tile, base, ledge, color, 0.66, 0.15)
    sides(tile, ledge, cap, color, 0.98, 0.09)
    tile.face(cap, pigment(color, 1.23), 0.06)


def stone_bed(tile, rng, colors):
    for i in range(38):
        angle = i * 2.40 + rng.uniform(-0.22, 0.22)
        radius = sqrt(i / 38) * 20
        x = cos(angle) * radius * 1.12
        y = sin(angle) * radius * 0.9
        size = rng.uniform(2.3, 5.9) * (1.15 if i < 12 else 0.88)
        rock(tile, rng, x, y, size, size * rng.uniform(0.62, 1), rng.choice(colors))


def crystal(tile, x, y, height, radius, dx, dy, phase, active):
    # A hexagonal column with a long tapered termination, growth bands and asymmetric crown.
    lower = ring(x, y, 2.2, radius * 0.72, 6, phase)
    flute = ring(x + dx * 0.55, y + dy * 0.55, height * 0.36, radius, 6, phase)
    shoulder = ring(x + dx, y + dy, height * 0.76, radius * 0.93, 6, phase)
    apex = (x + dx * 1.34 - radius * 0.24, y + dy * 1.34 - radius * 0.16, height)
    base_color = (182, 67, 225) if active else (141, 64, 186)
    sides(tile, lower, flute, base_color, 0.77)
    sides(tile, flute, shoulder, base_color, 1.08)
    for i, lo in enumerate(flute):
        j = (i + 1) % 6
        hi, beside = shoulder[i], shoulder[j]
        orientation = 0.5 + 0.5 * sin(phase + TAU * (i + 0.5) / 6)
        cold = (209, 126, 253) if active else (170, 102, 213)
        tile.face([hi, beside, apex], pigment(cold, 0.73 + 0.51 * orientation), 0.018)
        if orientation < 0.32:
            continue
        def along(a, b, t):
            return tuple(p + (q - p) * t for p, q in zip(a, b))
        glint = (249, 209, 255) if active else (212, 172, 238)
        end = along(hi, apex, 0.87)
        tile.face([hi, along(hi, beside, 0.12), end], glint, 0.01)
        tile.face([lo, hi, along(hi, beside, 0.1)], pigment(glint, 0.90))
        # Thin step at the termination of the crystal, like a growth striation.
        tile.face([along(lo, hi, 0.72), along(flute[j], beside, 0.76),
                   along(flute[j], beside, 0.81), along(lo, hi, 0.77)],
                  pigment(cold, 0.81 + 0.2 * orientation))


def ore(index, active):
    tile = Tile()
    rng = Random(3101 + index)
    stone_bed(tile, rng, [(58, 54, 65), (86, 74, 85), (80, 76, 77), (126, 97, 130)])
    # Side cants and heights differ by site. All three silhouettes read at phone scale.
    clusters = [
        [(-7, -4, 42, 8.0, -3, 1), (3, -6, 27, 5.2, 4, -3), (0, 7, 28, 6.1, -1, 4),
         (6, 4, 20, 4.2, 4, 1), (10, -2, 14, 3.5, 5, -1)],
        [(-5, -6, 30, 6.5, -4, -2), (4, -3, 49, 8.3, 1, -1), (-3, 7, 23, 5.5, -2, 4),
         (7, 6, 31, 4.5, 4, 1), (13, 0, 13, 3.7, 5, -1)],
        [(-5, -5, 51, 7.8, -3, 0), (5, -4, 36, 6.7, 4, -3), (-3, 8, 32, 5.1, -3, 4),
         (8, 6, 22, 5.3, 3, 1), (10, -4, 17, 3.4, 3, -3)]]
    for x, y, h, r, dx, dy in clusters[index]:
        crystal(tile, x, y, h, r, dx, dy, rng.uniform(0, pi / 3), active)
    return tile.image


def pine(tile, rng, x, y, height):
    trunk = ring(x, y, 0, 2, 5)
    crown = ring(x, y, height * 0.76, 0.7, 5)
    sides(tile, trunk, crown, (111, 91, 64), 1.1, 0.10)
    for tier in range(8):
        level = 0.12 + tier * 0.097
        reach = height * (1 - level) * 0.24
        phase = rng.uniform(0, pi)
        for b in range(9):
            angle = phase + b * TAU / 9
            r = reach * rng.uniform(0.82, 1.18)
            def tip(a, radius, elevation):
                return x + radius * cos(a), y + radius * sin(a), elevation * height
            crest = tip(angle + 0.1, r * 0.11, min(1, level + 0.22))
            ridge = tip(angle, r * 0.68, level + 0.09)
            left = tip(angle - 0.49, r * 0.68, level + 0.025)
            right = tip(angle + 0.45, r * 0.7, level + 0.015)
            point = tip(angle, r, level)
            green = pigment((69, 101, 77), 0.65 + tier * 0.035 + 0.18 * sin(angle))
            tile.face([crest, left, point, ridge], pigment(green, 1.16), 0.13)
            tile.face([crest, ridge, point, right], pigment(green, 0.83), 0.14)


def grove(index):
    tile = Tile()
    rng = Random(4301 + index)
    stone_bed(tile, rng, [(54, 67, 54), (87, 89, 63), (79, 83, 66)])
    for x, y, h in [(-5, 4, 32 + index * 2), (6, -4, 44 + index * 3), (6, 6, 18 + index)]:
        pine(tile, rng, x, y, h)
    return tile.image


def block(tile, x, y, z, width, depth, height, color):
    base = [(x, y, z), (x + width, y, z), (x + width, y + depth, z), (x, y + depth, z)]
    top = [(a, b, c + height) for a, b, c in base]
    sides(tile, base, top, color, grain=0.07)
    tile.face(top, pigment(color, 1.33), 0.08)


def ruin(index):
    tile = Tile()
    rng = Random(5441 + index)
    stone_bed(tile, rng, [(82, 81, 76), (105, 98, 80), (75, 80, 69)])
    # Decayed geological survey pylons with a contrast marking and an oxidised seam.
    for x, y, h, side in [(-9, -7, 33 + index * 5, 10), (5, 4, 15 - index * 3, 7)]:
        block(tile, x - 2, y - 2, 0.8, side + 4, side + 4, 4, (103, 107, 97))
        block(tile, x, y, 4.8, side, side, h, (126, 132, 122))
        for z in (8, h - 3):
            block(tile, x - 0.6, y - 0.6, z, side + 1.2, side + 1.2, 1.9, (87, 97, 92))
        block(tile, x + 1, y + 1, h + 4.8, side - 2, side - 2, 2, (149, 151, 134))
        block(tile, x + 2, y + side, h - 1, side - 4, 0.38, 2, (182, 154, 93))
    return tile.image


def ferric_boulders():
    atlas = Image.new("RGBA", (CELL[0] * 3, CELL[1]))
    colors = [(155, 89, 61), (128, 73, 57), (177, 110, 72), (100, 88, 77)]
    for variant in range(3):
        rng = Random(11430 + variant)
        tile = Tile()
        stone_bed(tile, rng, colors)
        for x, y, radius, height in [(-4, -4, 17, 25), (9, 4, 10, 12), (-10, 7, 8, 9)]:
            rock(tile, rng, x, y, radius, height + variant * 2, rng.choice(colors))
        atlas.paste(tile.image, (variant * CELL[0], 0))
    return atlas


if __name__ == "__main__":
    ferric_boulders().save(ROOT / "dist/territos/v17/terrain/ferric-rocks.png", optimize=True)
    outcrops = Image.new("RGBA", (CELL[0] * 4, CELL[1] * 2))
    active = Image.new("RGBA", (CELL[0] * 3, CELL[1]))
    sprites = [ore(i, False) for i in range(3)] + [grove(i) for i in range(3)] + [ruin(i) for i in range(2)]
    for i, sprite in enumerate(sprites):
        outcrops.paste(sprite, ((i % 4) * CELL[0], (i // 4) * CELL[1]))
    for i in range(3):
        active.paste(ore(i, True), (i * CELL[0], 0))
    outcrops.save(ROOT / "dist/territos/v16/outcrops.png", optimize=True)
    active.save(ROOT / "dist/territos/v17/terrain/minerals.png", optimize=True)
