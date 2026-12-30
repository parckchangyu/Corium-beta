package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBundleSelection(t *testing.T) {
	if bundlePath(0) != "" || filepath.Base(bundlePath(812)) != "Source-812.zip" {
		t.Fatal("bundle must be bound to the trusted source run")
	}
	d := t.TempDir()
	src := filepath.Join(d, "Source-812.zip")
	dst := filepath.Join(d, "source.zip")
	if err := os.WriteFile(src, []byte("verified"), 0600); err != nil {
		t.Fatal(err)
	}
	hash, err := fileDigest(src)
	if err != nil {
		t.Fatal(err)
	}
	a := artifact{Size: 8, Digest: "sha256:" + hash}
	for _, bad := range []artifact{
		{Size: 8, Digest: "sha256:" + strings.Repeat("0", 64)},
		{Size: 7, Digest: a.Digest},
		{Size: 0, Digest: a.Digest},
		{Size: zipTotalLimit + 1, Digest: a.Digest},
	} {
		if copyBundle(src, dst, bad) {
			t.Fatal("accepted untrusted archive")
		}
		if _, err := os.Stat(dst); !os.IsNotExist(err) {
			t.Fatal("failed copy left partial data")
		}
	}
	if copyBundle(d, dst, a) || copyBundle(src+".missing", dst, a) {
		t.Fatal("invalid source")
	}
	if !copyBundle(src, dst, a) || copyBundle(src, dst, a) {
		t.Fatal("expected exactly one exclusive copy")
	}
	if err := os.WriteFile(src, []byte("tampered"), 0600); err != nil {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(dst); err != nil || string(data) != "verified" {
		t.Fatal("must verify a private copy of the bundle")
	}
}
