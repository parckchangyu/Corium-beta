"""Run with python3 -B -m unittest discover -s tools/unity-delivery."""
from pathlib import Path
import socket
import stat
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import warnings
import zipfile

import extract


class Delivery(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.out = self.root / "player"
        self.archive = self.root / "web.zip"
        self.source = self.root / "Corium"
        self.model = "StreamingAssets/Corium/A00.glb"
        self.notice = "StreamingAssets/Notices/Unsafe-THIRD-PARTY-NOTICES.txt"
        self.files = {f"StreamingAssets/Corium/A{i:02d}.glb": f"glTF{i}".encode() for i in range(168)}
        self.files[self.notice] = b"credits"
        self.files["CoriumGame.js"] = b"window.CoriumGame = {};"
        template = self.source / "Assets/WebGLTemplates/Corium"
        for name, data in self.files.items():
            path = (template if name == "CoriumGame.js" else self.source / "Assets") / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(data)
        html = '<script src="CoriumGame.js?v=2000"></script>\n'
        for key in extract.SUFFIXES:
            html += "Build/{{{ " + key + "_FILENAME }}}\n"
        (template / "index.html").write_text(html, encoding="utf-8")
        for key, suffix in extract.SUFFIXES.items():
            name = "Build-Web." + suffix
            self.files["Build/" + name] = b"\0asm\1\0\0\0" if suffix == "wasm" else b"data"
            html = html.replace("{{{ " + key + "_FILENAME }}}", name)
        self.files["index.html"] = html.replace("\n", "\r\n").encode()

    def pack(self, changes=None, extra=(), windows=False):
        files = dict(self.files)
        files.update(changes or {})
        with warnings.catch_warnings(), zipfile.ZipFile(self.archive, "w", zipfile.ZIP_DEFLATED) as z:
            warnings.simplefilter("ignore", UserWarning)
            for name, data in [*files.items(), *extra]:
                if data is not None:
                    if windows:
                        name = name.replace("/", "\\")
                    z.writestr(name, data)
        return extract.digest(self.archive)

    def run_check(self, expected):
        with patch.object(socket, "socket", side_effect=AssertionError("Unexpected network")):
            return extract.extract(self.archive, self.out, expected, self.source)

    def rejected(self, changes=None, extra=(), expected=None):
        sha = self.pack(changes, extra)
        with self.assertRaises((ValueError, zipfile.BadZipFile)):
            self.run_check(expected or sha)
        self.assertFalse(self.out.exists())
        self.assertEqual(set(self.root.iterdir()), {self.source, self.archive})

    def test_windows_paths(self):
        self.out.mkdir()
        self.assertEqual(self.run_check(self.pack(windows=True)), len(self.files))
        for name, data in self.files.items():
            self.assertEqual((self.out / name).read_bytes(), data)

    def test_cli_existing_source_rejects_overwrite(self):
        valid = self.pack({"StreamingAssets/aa/settings.json": b"{}",
                           "StreamingAssets/aa/catalog.json": b"[]",
                           "StreamingAssets/": b"", "Build/": b""})
        cmd = [sys.executable, "-B", extract.__file__, self.archive, self.out, valid, self.source]
        subprocess.run(cmd, capture_output=True, check=True)
        self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
        self.assertEqual((self.out / self.model).read_bytes(), self.files[self.model])

    def test_path_and_extras(self):
        for path in ("../escape", "/absolute", "Build/../C", "C:/file", "C:foo", "Build//f",
                     r"Build\..\..\bad", r"\\share\file", "Build/con.data", "Build/COM1.wasm",
                     "Build/NUL.loader.js", "Build/ads:stream", "Build/Bad .js", "Build/foo.",
                     "Build/../", ".git/HEAD", ".nojekyll", "__MACOSX/junk", "bad.meta",
                     "sw.js", "unexpected.html", "Build/extra.js", "Build/foo.wasm",
                     "StreamingAssets/aa/init.js", "StreamingAssets/aa/random.json",
                     "StreamingAssets/Notices/wrong.txt", "StreamingAssets/Corium/extra.glb"):
            with self.subTest(path=path):
                self.rejected({path: b"bad"})

    def test_duplicate(self):
        for path in ("index.html", "Index.HTML", self.model.replace("/", "\\")):
            self.rejected(extra=[(path, b"shadow")])

    def test_symlinks_and_special_files(self):
        for mode in (stat.S_IFLNK << 16, stat.S_IFSOCK << 16, stat.S_IFBLK << 16, stat.S_IFIFO << 16,
                     stat.S_IFDIR << 16, 0x400, 0x2, 0x10):
            info = zipfile.ZipInfo(self.model)
            info.external_attr = mode
            self.rejected({self.model: None}, [(info, self.files[self.model])])

    def test_missing_and_altered(self):
        for name in [self.model, self.notice, "CoriumGame.js", "index.html", "Build/Build-Web.wasm"]:
            for data in (None, b"", b"changed"):
                self.rejected({name: data})
        for suffix in extract.SUFFIXES.values():
            self.rejected({"Build/Build-Web." + suffix: None})
        self.rejected({"StreamingAssets/aa/settings.json": b"null"})
        self.rejected({"StreamingAssets/aa/catalog.json": b"<script/>"})

    def test_index(self):
        html = self.files["index.html"]
        for bad in [html + b"<script>bad()</script>", html.replace(b"Build/", b"//site/Build/"),
                    html.replace(b"Build/", b"/Build/"), html.replace(b"Build/", b"../Build/"),
                    html.replace(b"Build-Web", b"Other")]:
            self.rejected({"index.html": bad})

    def test_bounds(self):
        with patch.object(extract, "FILE_LIMIT", len(self.files["index.html"])):
            self.rejected()
        with patch.object(extract, "TOTAL_LIMIT", sum(map(len, self.files.values()))):
            self.rejected()
        self.rejected({f"bad{i}": b"x" for i in range(520)})

    def test_integrity(self):
        self.rejected(expected="0" * 64)
        self.rejected(expected="xyz")
        self.pack()
        self.archive.write_bytes(self.archive.read_bytes()[:-3])
        with self.assertRaises(ValueError):
            self.run_check(extract.digest(self.archive))
        self.pack()
        # A corrupt compressed entry must never leave a partial player.
        content = bytearray(self.archive.read_bytes())
        content[14] ^= 1
        content[content.index(b"PK\x01\x02") + 16] ^= 1
        self.archive.write_bytes(content)
        with self.assertRaises(zipfile.BadZipFile):
            self.run_check(extract.digest(self.archive))
        self.assertFalse(self.out.exists())

    def test_destination(self):
        sha = self.pack()
        self.out.symlink_to(self.source, target_is_directory=True)
        with self.assertRaises(ValueError):
            self.run_check(sha)
        self.out = self.out / "child"
        with self.assertRaises(ValueError):
            self.run_check(sha)
        self.assertFalse((self.source / "child").exists())

    def test_incomplete_source(self):
        (self.source / "Assets" / self.model).unlink()
        self.rejected()


if __name__ == "__main__":
    unittest.main()
