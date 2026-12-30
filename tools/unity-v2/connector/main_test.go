package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestOnlyTrustedSources(t *testing.T) {
	id := strings.Repeat("a", 40)
	good := run{ID: 8, Path: ".github/workflows/" + sourceYML, SHA: id, Event: "push", Status: "completed", Conclusion: "success", Branch: branch, Actor: user{owner}, Repo: repository{repo}}
	if !trusted(good, id) {
		t.Fatal("missing eligible build")
	}
	for _, change := range []func(*run){
		func(r *run) { r.Actor.Login = "other" }, func(r *run) { r.Event = "pull_request" },
		func(r *run) { r.Path = "build.yml" }, func(r *run) { r.Status = "pending" },
		func(r *run) { r.Conclusion = "failure" }, func(r *run) { r.Repo.Name = "fork/" + repo },
		func(r *run) { r.SHA = strings.Repeat("b", 40) }, func(r *run) { r.Branch = "main" },
	} {
		copy := good
		change(&copy)
		if trusted(copy, id) {
			t.Fatalf("refused input accepted %+v", copy)
		}
	}
}

// Native jobs use read-only Actions access. It never launches a player,
// publishes content, prompts for user credentials, or activates an Editor.
func TestNativeHandoff(t *testing.T) {
	if os.Getenv("CORIUM_TEST_DOWNLOAD") != "1" {
		t.Skip("only on GitHub native runners")
	}
	sourceRun := os.Getenv("CORIUM_TEST_SOURCE_RUN")
	if sourceRun == "" {
		sourceRun = os.Getenv("GITHUB_RUN_ID")
	}
	rid, err := strconv.ParseInt(sourceRun, 10, 64)
	if err != nil {
		t.Fatal(err)
	}
	current := os.Getenv("GITHUB_SHA")
	c := client{ctx: context.Background(), root: t.TempDir()}
	if err = c.cli(); err != nil {
		t.Fatal(err)
	}
	if _, err = exec.LookPath(c.gh); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		if i == 1 {
			if err = c.cli(); err != nil {
				t.Fatal(err)
			}
		}
		version, e := c.command(c.ctx, "--version").Output()
		if e != nil || !strings.Contains(string(version), "gh version 2.108.0") {
			t.Fatal("pinned CLI did not run", e, string(version))
		}
	}
	download, bundled := t.TempDir(), t.TempDir()
	r := run{ID: rid, SHA: current}
	if err = c.sourceFrom(r, download, ""); err != nil {
		t.Fatal(err)
	}
	archive := filepath.Join(download, "source.zip")
	// The real run metadata must also accept the exact same bundled archive.
	hash, err := fileDigest(archive)
	if err != nil {
		t.Fatal(err)
	}
	st, err := os.Stat(archive)
	if err != nil || !copyBundle(archive, filepath.Join(bundled, "check.zip"), artifact{Size: st.Size(), Digest: "sha256:" + hash}) {
		t.Fatal("could not copy verified package", err)
	}
	if err = c.sourceFrom(r, bundled, archive); err != nil {
		t.Fatal(err)
	}
	for _, dir := range []string{download, bundled} {
		if _, err := os.Stat(filepath.Join(dir, "src", "Corium", "Assets", "Scenes", "Territos.unity")); err != nil {
			t.Fatal(err)
		}
	}
}
