package main

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestPackages(t *testing.T) {
	seen := map[string]bool{}
	for _, machine := range [][2]string{{"darwin", "arm64"}, {"darwin", "amd64"}, {"windows", "amd64"}} {
		p, err := packageFor(machine[0], machine[1])
		if err != nil || !strings.HasPrefix(p.url, "https://github.com/cli/cli/releases/download/v2.108.0/") ||
			!strings.Contains(p.url, machine[1]) || len(p.digest) != 64 || p.member == "" {
			t.Fatal(machine, p, err)
		}
		for _, key := range []string{p.cache, p.program, p.digest} {
			if seen[key] {
				t.Fatal("shared CLI cache", key)
			}
			seen[key] = true
		}
	}
	for _, machine := range [][2]string{{"darwin", "386"}, {"linux", "amd64"}} {
		if _, err := packageFor(machine[0], machine[1]); err == nil {
			t.Fatal("unverified CLI", machine)
		}
	}
}

func TestDifferentComputers(t *testing.T) {
	r := run{SHA: strings.Repeat("b", 40), ID: 712}
	s := liveRelease{Unity: r.SHA, Run: r.ID, Renderer: "unity", Presentation: "unity-only", Engine: "verified"}
	s.Friend.Engine, s.Friend.Renderer = s.Engine, s.Renderer
	if !s.matches(r) {
		t.Fatal("same deployment missed")
	}
	for _, change := range []func(*liveRelease){
		func(l *liveRelease) { l.Run++ },
		func(l *liveRelease) { l.Unity = "" },
		func(l *liveRelease) { l.Friend.Renderer = "three" },
		func(l *liveRelease) { l.Friend.Engine = "different" },
		func(l *liveRelease) { l.Presentation = "" },
	} {
		other := s
		change(&other)
		if other.matches(r) {
			t.Fatal("incorrectly skipped deployment", other)
		}
	}
}

func TestFindHub(t *testing.T) {
	if runtime.GOOS != "windows" && runtime.GOOS != "darwin" {
		t.Skip("requires a supported platform")
	}
	root := filepath.Join(t.TempDir(), "에디터 경로", "Unity Hub")
	latest, newer, older := "6000.7.1f1", "6000.6.12f1", "6000.3.30f1"
	writeEditor := func(version string, module bool) string {
		d := filepath.Join(root, version)
		program := filepath.Join(d, "Unity.app", "Contents", "MacOS", "Unity")
		if runtime.GOOS == "windows" {
			program = filepath.Join(d, "Editor", "Unity.exe")
			d = filepath.Join(d, "Editor", "Data")
		}
		if err := os.MkdirAll(filepath.Dir(program), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(program, []byte("editor"), 0700); err != nil {
			t.Fatal(err)
		}
		if module {
			if err := os.MkdirAll(filepath.Join(d, "PlaybackEngines", "WebGLSupport"), 0700); err != nil {
				t.Fatal(err)
			}
		}
		return program
	}
	var c client
	writeEditor("6000.7.1b1", true)
	if err := c.locateEditor(runtime.GOOS, root); err == nil || !strings.Contains(err.Error(), "6000.7.1b1") {
		t.Fatal("unknown editor accepted or missing from diagnostic", err)
	}
	writeEditor(latest, false)
	if err := c.locateEditor(runtime.GOOS, root); err == nil || !strings.Contains(err.Error(), latest+" 에디터") || !strings.Contains(err.Error(), "Web Build Support") {
		t.Fatal("missing web module misdiagnosed", err)
	}
	for _, version := range []string{older, newer, latest} {
		exe := writeEditor(version, true)
		if err := c.locateEditor(runtime.GOOS, root); err != nil || c.editor != exe || c.version != version {
			t.Fatal("wrong install", err, c.editor, c.version)
		}
	}
	if err := c.locateEditor(runtime.GOOS, "."); err == nil || c.editor != "" {
		t.Fatal("accepted relative or stale editor")
	}
}

func TestMac67Only(t *testing.T) {
	if runtime.GOOS != "darwin" {
		t.Skip("macOS module locations")
	}
	for _, bundled := range []bool{false, true} {
		root := filepath.Join(t.TempDir(), "Applications", "Unity", "Hub", "Editor")
		dir := filepath.Join(root, "6000.7.1f1")
		app := filepath.Join(dir, "Unity.app", "Contents")
		editor := filepath.Join(app, "MacOS", "Unity")
		if err := os.MkdirAll(filepath.Dir(editor), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(editor, []byte("fixture"), 0700); err != nil {
			t.Fatal(err)
		}
		if bundled {
			dir = app
		}
		if err := os.MkdirAll(filepath.Join(dir, "PlaybackEngines", "WebGLSupport"), 0700); err != nil {
			t.Fatal(err)
		}
		var c client
		if err := c.locateEditor("darwin", root); err != nil || c.editor != editor || c.version != "6000.7.1f1" {
			t.Fatal("6.7-only Hub install", err, c.editor, c.version)
		}
	}
}

// Exercise the command line and log handshake, not a licensed Unity build.
func TestMacEditorInvocation(t *testing.T) {
	if runtime.GOOS != "darwin" {
		t.Skip("macOS fixture")
	}
	root := filepath.Join(t.TempDir(), "테리토스 Link")
	project := filepath.Join(root, "src", "Corium")
	if err := os.MkdirAll(project, 0700); err != nil {
		t.Fatal(err)
	}
	c := client{root: root, editor: filepath.Join(root, "Fake Unity"), version: "6000.7.1f1", ctx: context.Background()}
	script := `#!/bin/bash
set -eu
[[ "$1" == -batchmode && "$2" == -accept-apiupdate && "$3" == -quit ]]
[[ "$4" == -projectPath && "$5" -ef "$PWD" && "$6" == -buildTarget && "$7" == WebGL ]]
[[ "$8" == -executeMethod && "$9" == Corium.V2.Editor.CoriumBuild.BuildWeb ]]
[[ "${10}" == -logFile && -z "${GH_TOKEN:-}" && -z "${GITHUB_TOKEN:-}" && -z "${UNITY_TOKEN:-}" ]]
echo 'CORIUM_WEB_BUILD_OK 2.000 Unity 6000.7.1f1' > "${11}"
`
	for _, key := range []string{"GH_TOKEN", "GITHUB_TOKEN", "UNITY_TOKEN"} {
		t.Setenv(key, "do-not-forward")
	}
	if err := os.WriteFile(c.editor, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	webFixture(t, filepath.Join(project, "Build-Web"))
	if err := c.build(root); err != nil {
		t.Fatal(err)
	}
	if f, err := os.Stat(filepath.Join(root, "corium-web.zip")); err != nil || f.Size() == 0 {
		t.Fatal("no player", err)
	}
	if err := os.WriteFile(c.editor, []byte("#!/bin/bash\nexit 0\n"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := c.build(root); err == nil || !strings.Contains(err.Error(), "완료 신호") {
		t.Fatal("accepted stale success log", err)
	}
}
