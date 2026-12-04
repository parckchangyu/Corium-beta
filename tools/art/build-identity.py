"""Build channel-specific iOS and manifest icons. Requires Pillow."""

from math import exp, hypot
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "dist/assets/territos-v13.png"
OUTPUT = ROOT / "dist/assets/identity"
SIZE = 640
# Same silhouette as the CORIUM brand icon in territos/v17/shell.js.
MARK = [(11, 1), (6, 12), (1, 16), (11, 23), (7, 14), (13, 5),
        (20, 14), (15, 17), (17, 21), (24, 15), (15, 1)]


def emblem_points(points, beta):
    center_y = 277 if beta else 315
    return [(round((x - 12.5) * 16.4 + 320), round((y - 12) * 16.4 + center_y))
            for x, y in points]


def beta_stamp(draw):
    # Geometric lettering has no external font dependency.
    letters = {
        "B": [[(0, 0), (13, 0), (18, 5), (18, 10), (13, 14), (0, 14),
               (0, 28), (13, 28), (19, 22), (19, 18), (13, 14)], [(0, 0), (0, 28)]],
        "E": [[(18, 0), (0, 0), (0, 28), (18, 28)], [(0, 14), (14, 14)]],
        "T": [[(0, 0), (20, 0)], [(10, 0), (10, 28)]],
        "A": [[(0, 28), (7, 0), (14, 0), (22, 28)], [(4, 18), (18, 18)]],
    }
    badge = [(229, 503), (238, 494), (407, 494), (407, 538), (398, 547), (229, 547)]
    draw.polygon(badge, fill="#f6b15c")
    draw.line(badge[:3], fill="#ffe0a3", width=2)
    for index, letter in enumerate("BETA"):
        for path in letters[letter]:
            points = [(259 + index * 32 + x, 506 + y) for x, y in path]
            draw.line(points, fill="#392410", width=4, joint="curve")


def orbital_background(source, beta):
    scene = source.crop((375, 0, 1316, 941)).resize((SIZE, SIZE), Image.Resampling.LANCZOS)
    scene = ImageEnhance.Color(scene).enhance(0.72 if beta else 1.02)
    pixels = scene.load()
    for y in range(SIZE):
        for x in range(SIZE):
            rgb = pixels[x, y]
            edge = min(1, hypot((x - 320) / 475, (y - 290) / 475))
            shade = 0.60 - 0.26 * edge + 0.12 * (1 - y / SIZE)
            if beta:
                r, g, b = rgb
                light = 0.21 * r + 0.72 * g + 0.07 * b
                rgb = (light * 0.98 + r * 0.26, light * 0.54 + g * 0.20, light * 0.28 + b * 0.13)
            pixels[x, y] = tuple(int(min(255, value * shade + 4)) for value in rgb)
    return scene


def metal_mark(canvas, beta):
    points = emblem_points(MARK, beta)
    mask = Image.new("L", canvas.size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    layers = [((255, 146, 46) if beta else (44, 202, 249), 20, 0.30, (0, 0)),
              ((0, 0, 0), 5, 0.93, (2, 13))]
    for tint, radius, opacity, offset in layers:
        shadow = Image.new("L", canvas.size)
        shadow.paste(mask, offset)
        blur = shadow.filter(ImageFilter.GaussianBlur(radius)).point(lambda level: int(level * opacity))
        canvas.paste(tint, (0, 0, SIZE, SIZE), blur)

    draw = ImageDraw.Draw(canvas)
    for depth in range(9, 0, -1):
        draw.polygon([(x, y + depth) for x, y in points], fill=(90, 56, 29) if beta else (25, 61, 79))
    face = canvas.load()
    left, top, right, bottom = mask.getbbox()
    for y in range(top, bottom):
        for x in range(left, right):
            if not mask.getpixel((x, y)):
                continue
            diagonal = (0.55 * x + 0.45 * y) / SIZE
            engraving = 2 if (x + y) % 5 == 0 else -1
            gleam = exp(-((diagonal - 0.40) / 0.08) ** 2)
            if beta:
                color = (250 - 48 * diagonal + 19 * gleam, 222 - 77 * diagonal + 40 * gleam,
                         153 - 88 * diagonal + 60 * gleam)
            else:
                color = (218 - 111 * diagonal + 55 * gleam, 248 - 56 * diagonal + 16 * gleam,
                         247 - 41 * diagonal + 16 * gleam)
            face[x, y] = tuple(int(min(255, value + engraving)) for value in color)
    bright, dark = ("#fff1c0", "#ba8853") if beta else ("#f2ffff", "#78adbe")
    for start, end in zip(points, points[1:] + points[:1]):
        draw.line([start, end], width=3, fill=bright if end[0] >= start[0] else dark)

    top, right, bottom, left, center = emblem_points(
        [(12.8, 8.8), (16.3, 14.3), (12.6, 19.8), (9.45, 14.75), (12.7, 14.1)], beta)
    facets = [([left, top, center], "#f6d6ff"), ([top, right, center], "#e78cff"),
              ([left, center, bottom], "#b566e7"), ([center, right, bottom], "#6e3c9c")]
    for triangle, fill in facets:
        draw.polygon(triangle, fill=fill)
    draw.line([left, top, center], fill="#fff2ff", width=2)
    if beta:
        beta_stamp(draw)


def build(source, channel):
    beta = channel == "beta"
    canvas = orbital_background(source, beta)
    metal_mark(canvas, beta)
    destination = OUTPUT / channel
    destination.mkdir(parents=True, exist_ok=True)
    for dimension in (180, 192, 512):
        image = canvas.resize((dimension, dimension), Image.Resampling.LANCZOS)
        image.save(destination / f"icon-{dimension}.png", optimize=True)


if __name__ == "__main__":
    with Image.open(SOURCE) as source:
        for channel in ("beta", "public"):
            build(source.convert("RGB"), channel)
