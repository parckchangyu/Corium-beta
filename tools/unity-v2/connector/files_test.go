package main

import (
	"archive/zip"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPackageSource(t *testing.T) {
	path := os.Getenv("CORIUM_TEST_ZIP")
	if _, err := os.Stat(path); os.IsNotExist(err) {
		t.Skip("local source archive unavailable")
	}
	dst := t.TempDir()
	if err := unpackSource(path, dst); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dst, "Corium", "Assets", "StreamingAssets", "Corium", "U01.glb")); err != nil {
		t.Fatal(err)
	}
	if err := unpackSource(path, dst); err == nil {
		t.Fatal("overwrote project")
	}
}

func TestSourceNames(t *testing.T) {
	for _, name := range []string{"Corium/..", "Corium/C:evil", "Corium/CON.log", "Corium/f:x", "Corium/x.", "Corium/Lpt0", "Corium/a~1", "/Corium/a", "Corium/\\a", "Corium//a", "Corium/Asset s", "Other/a", "Corium/" + strings.Repeat("x", 121)} {
		if archivePath(name, true) {
			t.Error(name)
		}
	}
	for _, bad := range []string{"Corium/a", "Corium/A", "Corium/../escape", "Corium/link", "Corium/COM3.dat"} {
		buf := new(strings.Builder)
		w := zip.NewWriter(buf)
		for i, name := range []string{"Corium/a", bad} {
			h := &zip.FileHeader{Name: name}
			if i == 1 && bad == "Corium/link" {
				h.SetMode(os.ModeSymlink | 0777)
			}
			f, err := w.CreateHeader(h)
			if err != nil {
				t.Fatal(err)
			}
			fmt.Fprint(f, "example")
		}
		if err := w.Close(); err != nil {
			t.Fatal(err)
		}
		tmp := t.TempDir()
		src := filepath.Join(tmp, "bad.zip")
		if err := os.WriteFile(src, []byte(buf.String()), 0600); err != nil {
			t.Fatal(err)
		}
		if err := unpackSource(src, filepath.Join(tmp, "out")); err == nil || !strings.Contains(err.Error(), "unsafe") {
			t.Errorf("%q: %v", bad, err)
		}
	}
}

func webFixture(t *testing.T, root string) func(string, string) {
	t.Helper()
	put := func(name, data string) {
		p := filepath.Join(root, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(p), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	put("CoriumGame.js", "abc")
	digest, err := fileDigest(filepath.Join(root, "CoriumGame.js"))
	if err != nil || digest != "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" {
		t.Fatal(digest, err)
	}
	page := "CoriumGame.js"
	for _, suffix := range []string{"loader.js", "framework.js", "wasm", "data"} {
		p := "Build/Build-Web." + suffix
		put(p, "\x00asm\x01\x00\x00\x00")
		page += " " + p
	}
	put("index.html", page)
	for _, notice := range []string{"TripoSR-LICENSE", "FONT-LICENSE", "jint-LICENSE", "Unsafe-THIRD-PARTY-NOTICES", "acornima-LICENSE", "Unsafe-LICENSE"} {
		put("StreamingAssets/Notices/"+notice+".txt", "license")
	}
	put("StreamingAssets/aa/settings.json", "{}")
	model := func(stem string) { put("StreamingAssets/Corium/"+stem+".glb", "glTF\x02\x00\x00\x00\x0c\x00\x00\x00") }
	for i, f := range []string{"union", "black_comet", "astra", "monarch"} {
		model("carrier-" + f)
		for n := 1; n <= 20; n++ {
			model(fmt.Sprintf("%c%02d", "UBAM"[i], n))
		}
		for _, role := range []string{"guard", "support", "fire", "control", "mining", "sniper", "rush"} {
			for level := 1; level <= 3; level++ {
				model(fmt.Sprintf("%s-%s-%d", f, role, level))
			}
		}
	}
	put("Build/.DS_Store", "finder metadata")
	return put
}

func TestPackWeb(t *testing.T) {
	dir := t.TempDir()
	root := filepath.Join(dir, "Build-Web")
	out := filepath.Join(dir, "player.zip")
	put := webFixture(t, root)
	if err := packWeb(root, out); err != nil {
		t.Fatal(err)
	}
	if err := packWeb(root, out); err == nil {
		t.Fatal("overwrote player")
	}
	z, err := zip.OpenReader(out)
	if err != nil {
		t.Fatal(err)
	}
	if len(z.File) != 181 {
		t.Fatal(len(z.File))
	}
	for _, f := range z.File {
		if strings.Contains(f.Name, "\\") || strings.HasPrefix(f.Name, "Build-Web/") {
			t.Fatal(f.Name)
		}
	}
	z.Close()
	if err = os.Remove(out); err != nil {
		t.Fatal(err)
	}
	fail := func() {
		if err := packWeb(root, out); err == nil {
			t.Fatal("packed invalid player")
		}
		if _, err := os.Lstat(out); !os.IsNotExist(err) {
			t.Fatal("partial output")
		}
	}
	if err = os.Symlink(filepath.Join(root, "index.html"), filepath.Join(root, "linked")); err == nil {
		fail()
		os.Remove(filepath.Join(root, "linked"))
	}
	put("rogue.txt", "bad")
	fail()
	os.Remove(filepath.Join(root, "rogue.txt"))
	put("StreamingAssets/Notices/Other-LICENSE.txt", "other")
	fail()
	os.Remove(filepath.Join(root, "StreamingAssets", "Notices", "Other-LICENSE.txt"))
	put("StreamingAssets/aa/settings.json", "null")
	fail()
	put("StreamingAssets/aa/settings.json", "{}")
	if err = os.Truncate(filepath.Join(root, "Build", "Build-Web.data"), zipFileLimit); err != nil {
		t.Fatal(err)
	}
	fail()
	put("Build/Build-Web.data", "x")
	put("Build/Build-Web.wasm", "wrong")
	fail()
}
