package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

type cliPackage struct {
	url, digest, member, cache, program string
}

func packageFor(system, arch string) (cliPackage, error) {
	if system == "windows" && arch == "amd64" {
		return cliPackage{cliURL, cliDigest, "bin/gh.exe", "gh-2.108.0.zip", "gh-2.108.0.exe"}, nil
	}
	digests := map[string]string{
		"arm64": "1d64e18a3b08c9c22109179b4c7e71efee59851afdcf36a67f0dbedbb77dc509",
		"amd64": "6cbee34b495083414c5d24539741b1cd0628ac96f8ee1007ca205f1a4a3f50c4",
	}
	digest, ok := digests[arch]
	if system != "darwin" || !ok {
		return cliPackage{}, fmt.Errorf("지원하지 않는 플랫폼 %s/%s", system, arch)
	}
	name := "gh_2.108.0_macOS_" + arch
	return cliPackage{
		url: "https://github.com/cli/cli/releases/download/v2.108.0/" + name + ".zip",
		digest: digest, member: name + "/bin/gh",
		cache: name + ".zip", program: name,
	}, nil
}

// Newer editors upgrade only the disposable build copy. Match receive.sh.
var supportedEditors = []string{"6000.7.1f1", "6000.6.12f1", "6000.3.30f1"}

func (c *client) locateEditor(system, base string) error {
	c.version, c.editor = "", ""
	if !filepath.IsAbs(base) {
		return errors.New("Unity Hub 에디터 설치 폴더는 절대 경로로 지정하세요")
	}
	var missingWeb []string
	for _, version := range supportedEditors {
		dir := filepath.Join(base, version)
		var exe string
		var roots []string
		switch system {
		case "darwin":
			app := filepath.Join(dir, "Unity.app", "Contents")
			exe = filepath.Join(app, "MacOS", "Unity")
			roots = []string{dir, app}
		case "windows":
			exe = filepath.Join(dir, "Editor", "Unity.exe")
			roots = []string{filepath.Join(dir, "Editor", "Data")}
		default:
			return errors.New("macOS 또는 Windows에서 실행하세요")
		}
		st, err := os.Stat(exe)
		if err != nil || !st.Mode().IsRegular() || (system == "darwin" && st.Mode().Perm()&0111 == 0) {
			continue
		}
		for _, root := range roots {
			if mod, err := os.Stat(filepath.Join(root, "PlaybackEngines", "WebGLSupport")); err == nil && mod.IsDir() {
				c.editor, c.version = exe, version
				return nil
			}
		}
		missingWeb = append(missingWeb, version)
	}
	if len(missingWeb) != 0 {
		return fmt.Errorf("Unity %s 에디터를 찾았지만 Web Build Support 폴더를 확인하지 못했습니다. Unity Hub의 관리 메뉴에서 Web 모듈을 확인하세요. 설치 위치 %s", strings.Join(missingWeb, ", "), base)
	}
	entries, err := os.ReadDir(base)
	if err != nil {
		return fmt.Errorf("Unity Hub 에디터 폴더를 열 수 없습니다. %w\n다른 위치라면 CORIUM_UNITY_EDITORS에 버전 폴더들의 상위 경로를 지정하세요", err)
	}
	var installed []string
	for _, entry := range entries {
		if entry.IsDir() && strings.HasPrefix(entry.Name(), "6000.") {
			installed = append(installed, entry.Name())
		}
	}
	found := "없음"
	if len(installed) != 0 {
		found = strings.Join(installed, ", ")
	}
	return fmt.Errorf("실행 가능한 Unity 에디터를 찾지 못했습니다.\n지원 버전 %s\n발견한 Unity 6 폴더 %s\n확인한 경로 %s\n다른 경로에 설치했다면 CORIUM_UNITY_EDITORS에 버전 폴더들의 상위 경로를 지정하세요", strings.Join(supportedEditors, ", "), found, base)
}

func (c *client) setup() error {
	if _, err := packageFor(runtime.GOOS, runtime.GOARCH); err != nil {
		return err
	}
	base := os.Getenv("LOCALAPPDATA")
	editors := filepath.Join(os.Getenv("ProgramFiles"), "Unity", "Hub", "Editor")
	if runtime.GOOS == "darwin" {
		var err error
		base, err = os.UserConfigDir()
		if err != nil {
			return err
		}
		editors = "/Applications/Unity/Hub/Editor"
	}
	if custom := os.Getenv("CORIUM_UNITY_EDITORS"); custom != "" {
		editors = custom
	}
	if err := c.locateEditor(runtime.GOOS, editors); err != nil {
		return err
	}
	if !filepath.IsAbs(base) {
		return errors.New("로컬 앱 폴더를 찾을 수 없습니다")
	}
	if err := os.MkdirAll(base, 0700); err != nil {
		return err
	}
	base, err := filepath.EvalSymlinks(base)
	if err != nil {
		return err
	}
	c.root = filepath.Join(base, "CORIUM", "Link")
	if err := checkArchivePath(c.root); err != nil {
		return err
	}
	return os.MkdirAll(c.root, 0700)
}

type liveRelease struct {
	Unity, Presentation, Renderer, Engine string
	Run                                   int64
	Friend                                struct{ Engine, Renderer string }
}

func (s liveRelease) matches(r run) bool {
	return shaRE.MatchString(r.SHA) && s.Unity == r.SHA && s.Run == r.ID && r.ID > 0 &&
		s.Presentation == "unity-only" && s.Renderer == "unity" && s.Friend.Renderer == "unity" &&
		s.Engine != "" && s.Engine == s.Friend.Engine
}

// A live match saves a redundant build. Publication under the Pages lock
// remains authoritative if two computers start before either one finishes.
func (c *client) alreadyLive(r run) bool {
	ctx, cancel := context.WithTimeout(c.ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "GET", fmt.Sprintf("%srelease.json?run=%d", liveURL, r.ID), nil)
	if err != nil {
		return false
	}
	req.Header.Set("Cache-Control", "no-cache")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return false
	}
	defer res.Body.Close()
	var s liveRelease
	if res.StatusCode != 200 || res.Request.URL.Host != req.URL.Host || res.Request.URL.Scheme != "https" ||
		json.NewDecoder(io.LimitReader(res.Body, 65536)).Decode(&s) != nil || !s.matches(r) {
		return false
	}
	say("동일한 소스가 이미 베타에 게시되어 있습니다 · %s", liveURL)
	return true
}
