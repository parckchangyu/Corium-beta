"""Publish only a complete, verified CORIUM Unity player to a fresh directory.

Input must be a trusted Windows CI artifact. Validation cannot establish the
provenance of compiled Unity JS or WASM. Never run those files in this job.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import struct
import sys
import tempfile
import zipfile

MIB = 1024 * 1024
FILE_LIMIT = 100 * MIB
TOTAL_LIMIT = 550 * MIB
SUFFIXES = {"LOADER": "loader.js", "FRAMEWORK": "framework.js", "CODE": "wasm", "DATA": "data"}
COMPONENT = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.-]{0,119}")
DEVICE = re.compile(r"(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\..*)?", re.I)
BUILD = re.compile(r"Build/[A-Za-z0-9_][A-Za-z0-9_-]{0,94}\.(loader\.js|framework\.js|wasm|data)")
OPTIONAL_JSON = re.compile(
    r"StreamingAssets/(?:aa/(?:settings|catalog(?:_[A-Za-z0-9_-]+)?|AddressablesLink)|"
    r"(?:Unity\.)?(?:BurstAotSettings(?:_WebGL)?|Burst|glTFast))\.json"
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    require(not path.is_symlink() and path.is_file(), "Missing or linked source file")
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def sources(root):
    stream = root / "Assets/StreamingAssets"
    template = root / "Assets/WebGLTemplates/Corium"
    models = list((stream / "Corium").glob("*.glb"))
    require(len(models) == 168, "Verified source must have exactly 168 models")
    files = {"StreamingAssets/Corium/" + p.name: p for p in models}
    for p in (stream / "Notices").glob("*.txt"):
        require(re.fullmatch(r"[A-Za-z0-9_-]+-(?:LICENSE|NOTICES)\.txt", p.name), "Unexpected notice")
        files["StreamingAssets/Notices/" + p.name] = p
    files["CoriumGame.js"] = template / "CoriumGame.js"
    return files, (template / "index.html").read_text(encoding="utf-8-sig")


def preflight(f, expected):
    require(re.fullmatch(r"[0-9a-fA-F]{64}", expected), "Invalid expected SHA-256")
    size = f.seek(0, os.SEEK_END)
    require(22 <= size < TOTAL_LIMIT + 8 * MIB, "Invalid ZIP size")
    f.seek(0)
    require(hashlib.file_digest(f, "sha256").hexdigest() == expected.lower(), "ZIP SHA-256 mismatch")
    # A .NET player ZIP needs neither a comment nor multipart/ZIP64 records.
    # Bound central directory allocation before ZipFile instantiates entries.
    f.seek(-22, os.SEEK_END)
    tag, disk, start, local, count, length, offset, comment = struct.unpack("<4s4H2IH", f.read(22))
    require(tag == b"PK\x05\x06" and not (disk or start or comment)
            and 0 < count == local <= 512 and length <= MIB
            and offset + length + 22 == size, "Invalid ZIP directory")
    return count


def member(info):
    path = info.orig_filename.replace("\\", "/")
    directory = path.endswith("/")
    name = path[:-1] if directory else path
    mode = stat.S_IFMT(info.external_attr >> 16)
    require(mode in (0, stat.S_IFDIR if directory else stat.S_IFREG)
            and not info.external_attr & 0x40e
            and not (info.external_attr & 0x10 and not directory),
            "Linked, special or hidden entry")
    require(not info.flag_bits & ~0x80e and info.compress_type in (0, 8), "Unsupported ZIP encoding")
    require(len(name) <= 240 and all(COMPONENT.fullmatch(p) and not p.endswith(".")
            and not DEVICE.fullmatch(p) for p in name.split("/")), "Unsafe member name")
    return name, directory


def inspect(archive, count, known):
    require(len(archive.infolist()) == count, "Inconsistent ZIP directory")
    found, builds, seen, folders = {}, {}, set(), set()
    total = 0
    for info in archive.infolist():
        name, directory = member(info)
        require(name.lower() not in seen, "Duplicate ZIP entry")
        seen.add(name.lower())
        if directory:
            require(info.file_size == 0, "Nonempty directory entry")
            folders.add(name)
            continue
        total += info.file_size
        require(0 < info.file_size < FILE_LIMIT and total < TOTAL_LIMIT, "Player exceeds size limits or empty file")
        if match := BUILD.fullmatch(name):
            key = match.group(1)
            require(key not in builds, "Duplicate Unity output")
            builds[key] = name.split("/")[1]
        elif name == "index.html" or OPTIONAL_JSON.fullmatch(name):
            require(info.file_size < (MIB if name == "index.html" else 8 * MIB), "Oversized text")
        else:
            require(name in known, "Unexpected file " + name)
        found[name] = info
    require(set(known) <= set(found) and "index.html" in found and len(builds) == 4,
            "Incomplete player")
    require(all(any(n.startswith(d + "/") for n in found) for d in folders), "Unexpected directory")
    return found, builds


def extract(archive_path, output, expected, source):
    output = Path(output)
    require(output.name not in ("", "..") and not any(p.is_symlink() for p in [output, *output.parents]),
            "Unsafe destination")
    require(not output.exists() or (output.is_dir() and not any(output.iterdir())), "Destination not empty")
    known, page = sources(Path(source))
    with Path(archive_path).open("rb") as raw:
        count = preflight(raw, expected)
        with zipfile.ZipFile(raw) as archive:
            entries, builds = inspect(archive, count, known)
            for token, suffix in SUFFIXES.items():
                placeholder = "{{{ " + token + "_FILENAME }}}"
                require("Build/" + placeholder in page, "Invalid verified template")
                page = page.replace(placeholder, builds[suffix])
            require("{{{" not in page and "CoriumGame.js" in page, "Incomplete template")
            output.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
                work = Path(tmp)
                for name, info in entries.items():
                    dest = work / name
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    sha = hashlib.sha256()
                    with archive.open(info) as src, dest.open("xb") as dst:
                        while chunk := src.read(MIB):
                            dst.write(chunk)
                            sha.update(chunk)
                        require(dst.tell() == info.file_size, "Invalid file length")
                    if name in known:
                        require(sha.hexdigest() == digest(known[name]), "Source mismatch " + name)
                    elif name == "index.html":
                        require(dest.read_text(encoding="utf-8-sig").strip() == page.strip(), "Unexpected player HTML")
                    elif name.endswith(".wasm"):
                        with dest.open("rb") as wasm:
                            require(wasm.read(8) == b"\0asm\1\0\0\0", "Invalid WebAssembly header")
                    elif name.endswith(".json"):
                        require(isinstance(json.loads(dest.read_text(encoding="utf-8-sig")), (dict, list)),
                                "Invalid runtime JSON")
                if output.exists():
                    output.rmdir()
                work.rename(output)
    return len(entries)


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit("usage: extract.py input.zip outputdir expected-sha256-zip path-to-verified-source-Corium-root")
    try:
        print(f"Verified {extract(*sys.argv[1:])} files including 168 models")
    except (OSError, ValueError, RuntimeError, zipfile.BadZipFile, EOFError, RecursionError) as exc:
        sys.exit(f"Rejected Unity Web ZIP: {exc}")
