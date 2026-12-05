"""List installed media with provenance, file sizes and checksums. Uses the standard library."""

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / "design/asset-provenance.json"
MEDIA = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg", ".woff", ".woff2",
         ".wav", ".ogg", ".mp3", ".aac", ".m4a", ".flac", ".mp4", ".webm", ".zip"}


TEMPLATES = {
    "{unit}": [f"{prefix}{i:02}" for prefix in "UBA" for i in range(1, 21)],
    "{faction}": ("union", "black_comet", "astra"),
    "{prefix}": ("U", "B", "A"),
    "{biome}": ("quarry", "grove", "core"),
    "{size}": ("180", "192", "512"),
}


def expand(pattern):
    for tag, values in TEMPLATES.items():
        if tag in pattern:
            return [pattern.replace(tag, value) for value in values]
    return [pattern]


def inventory():
    groups = json.loads(REGISTRY.read_text())["groups"]
    owners = {}
    expected = {}
    problems = []
    generated_root = ROOT / "dist/assets/native-renderer"
    generated_manifest = generated_root / "manifest.json"
    generated = generated_manifest.is_file()
    if generated:
        try:
            manifest = json.loads(generated_manifest.read_text(encoding="utf-8"))
            if manifest["schema"] != 1:
                raise ValueError("native manifest schema")
            for name, sha in manifest["outputs"].items():
                if Path(name).name != name:
                    raise ValueError("invalid generated filename")
                path = generated_root / name
                if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != sha:
                    problems.append(f"{name} — generated output checksum mismatch")
                expected[path.relative_to(ROOT).as_posix()] = sha
            for name, sha in manifest["inputs"].items():
                path = ROOT / name
                if not path.is_file() or not path.resolve().is_relative_to(ROOT.resolve()) or hashlib.sha256(path.read_bytes()).hexdigest() != sha:
                    problems.append(f"{name} — native bake input checksum mismatch")
        except (KeyError, ValueError, OSError) as error:
            problems.append(f"native renderer manifest — {error}")
    for group in groups:
        expected.update(group.get("sha256", {}))
        for template in group["files"]:
            for pattern in expand(template):
                matches = list(ROOT.glob(pattern))
                if not matches and (not group.get("generated") or generated):
                    problems.append(f"{pattern} — 등록된 파일 없음")
                for path in matches:
                    owners.setdefault(path, set()).add(group["id"])
    rows = []
    for folder in ("dist", "design/references"):
        for path in sorted((ROOT / folder).rglob("*")):
            if path.suffix.lower() not in MEDIA or not path.is_file():
                continue
            name = path.relative_to(ROOT).as_posix()
            matches = sorted(owners.get(path, set()))
            if len(matches) != 1:
                problems.append(f"{name} — 등록 그룹 {matches}")
                continue
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if name in expected and digest != expected[name]:
                problems.append(f"{name} — 원장에 기록된 SHA-256과 다름")
            rows.append({"file": name, "group": matches[0], "bytes": path.stat().st_size,
                         "sha256": digest})
    return groups, rows, problems


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true", help="Emit per-file records for this build")
    args = parser.parse_args()
    groups, rows, problems = inventory()
    if args.json:
        print(json.dumps({"groups": groups, "files": rows, "errors": problems},
                         ensure_ascii=False, indent=2))
    else:
        counts = Counter(row["group"] for row in rows)
        for group in groups:
            print(f"{counts[group['id']]:3}  {group['id']:<24} {group['rights']}")
        print(f"{len(rows)}개 파일 등록 · 매핑 오류 {len(problems)}개")
        for issue in problems:
            print(issue, file=sys.stderr)
    sys.exit(1 if problems else 0)
