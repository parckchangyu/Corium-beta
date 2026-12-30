package main

import (
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

// Optional source package next to the launcher. Only the outer GitHub
// Actions archive can match the digest retrieved from the trusted run.
func bundlePath(id int64) string {
	exe, err := os.Executable()
	if err != nil || id < 1 {
		return ""
	}
	dir := filepath.Dir(exe)
	if filepath.Base(dir) == "bin" {
		dir = filepath.Dir(dir)
	}
	return filepath.Join(dir, fmt.Sprintf("Source-%d.zip", id))
}

func copyBundle(path, dest string, a artifact) bool {
	if path == "" || a.Size <= 0 || a.Size > zipTotalLimit {
		return false
	}
	src, size, err := openOrdinary(path)
	if err != nil {
		return false
	}
	defer src.Close()
	if size != a.Size {
		return false
	}
	out, err := os.OpenFile(dest, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return false
	}
	n, err := io.Copy(out, io.LimitReader(src, size+1))
	closeErr := out.Close()
	if err == nil && closeErr == nil && n == size {
		hash, e := fileDigest(dest)
		if e == nil && "sha256:"+hash == a.Digest {
			return true
		}
	}
	os.Remove(dest)
	say("동봉 파일이 검사를 통과하지 못해 GitHub에서 소스를 다시 받습니다.")
	return false
}

// Keep idle system sleep from suspending an active transfer on a Mac.
// -w releases the assertion even if the client is killed without cleanup.
// Never change the user's sleep settings or keep their display on.
func holdWhileBuilding(ctx context.Context) func() {
	if runtime.GOOS != "darwin" {
		return func() {}
	}
	active, cancel := context.WithCancel(ctx)
	cmd := exec.CommandContext(active, "/usr/bin/caffeinate", "-i", "-w", fmt.Sprint(os.Getpid()))
	if err := cmd.Start(); err != nil {
		cancel()
		say("작업 중 자동 잠자기를 방지할 수 없습니다. 맥이 깨어 있는지 확인해 주세요.")
		return func() {}
	}
	return func() {
		cancel()
		_ = cmd.Wait()
	}
}
