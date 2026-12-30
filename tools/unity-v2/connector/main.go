// CORIUM Link is a foreground build client for one repository and one trusted
// branch. It is not a GitHub runner. No service, inbound listener or remote shell.
package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

const (
	repo        = "parckchangyu/Corium-beta"
	owner       = "parckchangyu"
	branch      = "unity-v2000"
	sourceYML   = "unity-v2000.yml"
	deliveryYML = "unity-deploy.yml"
	sourceName  = "corium-unity-2.000-source"
	projectZip  = "CORIUM-Unity-2.000.zip"
	liveURL     = "https://parckchangyu.github.io/Corium-beta/"
	cliURL      = "https://github.com/cli/cli/releases/download/v2.108.0/gh_2.108.0_windows_amd64.zip"
	cliDigest   = "fbf16c540c4c167fd0b55da15e52cd62ee47a36bdb54e3092583699eff301ef7"
)

var shaRE = regexp.MustCompile("^[a-f0-9]{40}$")

type user struct{ Login string }
type repository struct {
	Name string `json:"full_name"`
}
type run struct {
	ID                              int64
	Path, Event, Conclusion, Status string
	SHA                             string `json:"head_sha"`
	Branch                          string `json:"head_branch"`
	Actor                           user
	Repo                            repository `json:"head_repository"`
	Title                           string     `json:"display_title"`
}
type artifact struct {
	Size         int64 `json:"size_in_bytes"`
	ID           int64
	Name, Digest string
	Expired      bool
	Run          struct {
		ID  int64
		SHA string `json:"head_sha"`
	} `json:"workflow_run"`
}
type client struct {
	root, gh, editor, version string
	ctx                       context.Context
}

func say(message string, a ...any) {
	fmt.Printf("[%s] %s\n", time.Now().Format("15:04:05"), fmt.Sprintf(message, a...))
}
func trusted(r run, head string) bool {
	return r.ID > 0 && shaRE.MatchString(head) && r.SHA == head && r.Branch == branch && r.Actor.Login == owner &&
		r.Path == ".github/workflows/"+sourceYML && r.Repo.Name == repo && r.Event == "push" && r.Status == "completed" && r.Conclusion == "success"
}
func (c *client) command(ctx context.Context, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, c.gh, args...)
	cmd.Dir = c.root
	cmd.Env = append(os.Environ(), "GH_HOST=github.com", "GH_REPO="+repo, "GH_NO_UPDATE_NOTIFIER=1", "GH_NO_EXTENSION_UPDATE_NOTIFIER=1", "GH_PAGER=cat", "NO_COLOR=1")
	return cmd
}
func (c *client) call(dst any, args ...string) error {
	ctx, cancel := context.WithTimeout(c.ctx, 15*time.Minute)
	defer cancel()
	out, err := c.command(ctx, args...).Output()
	if err != nil {
		if e, ok := err.(*exec.ExitError); ok && len(e.Stderr) > 0 {
			fmt.Fprintln(os.Stderr, strings.TrimSpace(string(e.Stderr)))
		}
		return fmt.Errorf("GitHub %s 명령 실패 (%w)", args[0], err)
	}
	if dst != nil {
		return json.Unmarshal(out, dst)
	}
	return nil
}
func (c *client) api(dst any, path string) error { return c.call(dst, "api", "repos/"+repo+"/"+path) }
func (c *client) login() error {
	ctx, cancel := context.WithTimeout(c.ctx, 8*time.Minute)
	defer cancel()
	if c.command(ctx, "auth", "status", "--hostname", "github.com", "--active").Run() != nil {
		say("브라우저에서 %s 계정으로 GitHub CLI에 로그인해 주세요. 인증 코드는 채팅으로 보내지 마세요.", owner)
		cmd := c.command(ctx, "auth", "login", "--hostname", "github.com", "--web", "--git-protocol", "https", "--skip-ssh-key")
		cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
		if err := cmd.Run(); err != nil {
			return err
		}
	}
	var u user
	if err := c.call(&u, "api", "user"); err != nil {
		return err
	}
	if u.Login != owner {
		return fmt.Errorf("%s 계정이 필요합니다. 다른 계정의 저장소에는 연결하지 않습니다", owner)
	}
	return nil
}
func (c *client) cli() error {
	// Use an exact portable CLI build. Verify the archive every launch and
	// extract only its named executable, never arbitrary entries into PATH.
	pkg, err := packageFor(runtime.GOOS, runtime.GOARCH)
	if err != nil {
		return err
	}
	zipPath := filepath.Join(c.root, pkg.cache)
	if hash, _ := fileDigest(zipPath); hash != pkg.digest {
		say("공식 GitHub CLI 준비 중")
		ctx, stop := context.WithTimeout(c.ctx, 4*time.Minute)
		defer stop()
		req, err := http.NewRequestWithContext(ctx, "GET", pkg.url, nil)
		if err != nil {
			return err
		}
		response, err := http.DefaultClient.Do(req)
		if err != nil {
			return errors.New("GitHub CLI 다운로드에 실패했습니다. 인터넷 연결을 확인해 주세요")
		}
		defer response.Body.Close()
		if response.StatusCode != 200 || response.Request.URL.Scheme != "https" {
			return fmt.Errorf("CLI 다운로드 실패 %d", response.StatusCode)
		}
		file, err := os.CreateTemp(c.root, "cli-*.tmp")
		if err != nil {
			return err
		}
		defer os.Remove(file.Name())
		_, err = io.Copy(file, io.LimitReader(response.Body, 40<<20))
		closeErr := file.Close()
		if err != nil || closeErr != nil {
			return errors.New("CLI 저장 오류")
		}
		if hash, _ := fileDigest(file.Name()); hash != pkg.digest {
			return errors.New("공식 GitHub CLI 파일의 검증값과 다릅니다")
		}
		if err = os.Rename(file.Name(), zipPath); err != nil {
			return err
		}
	}
	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return err
	}
	defer zr.Close()
	stream, err := zr.Open(pkg.member)
	if err != nil {
		return err
	}
	defer stream.Close()
	c.gh = filepath.Join(c.root, pkg.program)
	binary, err := io.ReadAll(stream)
	if err != nil {
		return err
	}
	// Always install a fresh inode. In-place overwrites of signed Mach-O
	// executables can leave stale signing state in the kernel.
	tmp, err := os.CreateTemp(c.root, "gh-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, err = tmp.Write(binary)
	if err == nil {
		err = tmp.Chmod(0700)
	}
	if err = errors.Join(err, tmp.Close()); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), c.gh)
}
func (c *client) head() (string, error) {
	var ref struct{ Object struct{ SHA string } }
	if err := c.api(&ref, "git/ref/heads/"+branch); err != nil {
		return "", err
	}
	if !shaRE.MatchString(ref.Object.SHA) {
		return "", errors.New("잘못된 소스 리비전")
	}
	return ref.Object.SHA, nil
}
func (c *client) latest(head string) (run, error) {
	var results struct {
		Runs []run `json:"workflow_runs"`
	}
	if err := c.api(&results, "actions/workflows/"+sourceYML+"/runs?branch="+branch+"&event=push&head_sha="+head+"&per_page=1"); err != nil {
		return run{}, err
	}
	if len(results.Runs) == 0 {
		return run{}, nil
	}
	r := results.Runs[0]
	if r.Status != "completed" {
		return run{}, nil
	}
	if !trusted(r, head) {
		return run{}, errors.New("소스 검사에 실패했거나 승인된 소유자와 경로가 아닙니다. 빌드하지 않습니다")
	}
	return r, nil
}
func (c *client) dispatch(kind string, r run, ticket, hash string) error {
	inputs := map[string]string{"kind": kind, "source": r.SHA, "run": fmt.Sprint(r.ID), "ticket": ticket, "editor": c.version, "digest": hash}
	data, _ := json.Marshal(inputs)
	ctx, stop := context.WithTimeout(c.ctx, 2*time.Minute)
	defer stop()
	cmd := c.command(ctx, "workflow", "run", deliveryYML, "--ref", "main", "--repo", repo, "--json")
	cmd.Stdin = bytes.NewReader(data)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	return cmd.Run()
}
func (c *client) source(r run, temp string) error {
	return c.sourceFrom(r, temp, bundlePath(r.ID))
}
func (c *client) sourceFrom(r run, temp, bundle string) error {
	var results struct{ Artifacts []artifact }
	if err := c.api(&results, fmt.Sprintf("actions/runs/%d/artifacts?name=%s", r.ID, sourceName)); err != nil {
		return fmt.Errorf("%w · 소스 정보 조회 실패 (%v)", errTransfer, err)
	}
	if len(results.Artifacts) != 1 {
		return errors.New("검증된 소스 패키지를 찾지 못했습니다. GitHub에서 해당 검사를 다시 실행해 주세요")
	}
	a := results.Artifacts[0]
	if a.ID < 1 || a.Name != sourceName || a.Expired || a.Run.ID != r.ID || a.Run.SHA != r.SHA || !regexp.MustCompile("^sha256:[0-9a-f]{64}$").MatchString(a.Digest) {
		return errors.New("소스 패키지 정보가 일치하지 않습니다")
	}
	outer := filepath.Join(temp, "source.zip")
	if a.Size < 0 || a.Size > zipTotalLimit {
		return errors.New("소스 패키지 크기 오류")
	}
	if !copyBundle(bundle, outer, a) {
		if err := c.fetchArtifact(a, outer); err != nil {
			return err
		}
	} else {
		say("동봉된 소스 검증 완료 · 다운로드 생략")
	}
	hash, err := fileDigest(outer)
	if err != nil || "sha256:"+hash != a.Digest {
		return errors.New("소스 패키지 SHA-256 불일치")
	}
	zr, err := zip.OpenReader(outer)
	if err != nil {
		return err
	}
	defer zr.Close()
	if len(zr.File) != 1 || zr.File[0].Name != projectZip || zr.File[0].UncompressedSize64 > 500<<20 {
		return errors.New("소스 패키지 구조 불일치")
	}
	in, err := zr.File[0].Open()
	if err != nil {
		return err
	}
	defer in.Close()
	inner := filepath.Join(temp, projectZip)
	out, err := os.OpenFile(inner, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	_, err = io.Copy(out, in)
	ce := out.Close()
	if err != nil || ce != nil {
		return errors.New("프로젝트 압축 해제 실패")
	}
	return unpackSource(inner, filepath.Join(temp, "src"))
}
func (c *client) build(temp string) error {
	ctx, cancel := context.WithTimeout(c.ctx, 90*time.Minute)
	defer cancel()
	project := filepath.Join(temp, "src", "Corium")
	log := filepath.Join(c.root, "Unity-build.log")
	if err := os.WriteFile(log, nil, 0600); err != nil {
		return err
	}
	say("Unity %s에서 Web 빌드 중입니다. 첫 실행은 오래 걸릴 수 있습니다.\n로그 %s", c.version, log)
	cmd := exec.CommandContext(ctx, c.editor, "-batchmode", "-accept-apiupdate", "-quit", "-projectPath", project, "-buildTarget", "WebGL", "-executeMethod", "Corium.V2.Editor.CoriumBuild.BuildWeb", "-logFile", log)
	cmd.Dir = project
	for _, v := range os.Environ() {
		key, _, _ := strings.Cut(strings.ToUpper(v), "=")
		if !strings.HasPrefix(key, "GH_") && !strings.HasPrefix(key, "GITHUB_") && !strings.HasPrefix(key, "UNITY_") {
			cmd.Env = append(cmd.Env, v)
		}
	}
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("Unity 실행 오류 %w · Unity Hub 로그인과 로컬 로그를 확인하세요", err)
	}
	logs, err := os.ReadFile(log)
	if err != nil || !bytes.Contains(logs, []byte("CORIUM_WEB_BUILD_OK 2.000 Unity "+c.version)) {
		return errors.New("Unity에서 완료 신호를 받지 못했습니다. 로컬 빌드 로그를 확인하세요")
	}
	return packWeb(filepath.Join(project, "Build-Web"), filepath.Join(temp, "corium-web.zip"))
}
func (c *client) process(r run) error {
	if c.alreadyLive(r) {
		return nil
	}
	temp, err := os.MkdirTemp(c.root, "web-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(temp)
	b := make([]byte, 12)
	if _, err = rand.Read(b); err != nil {
		return err
	}
	ticket := hex.EncodeToString(b)
	say("새 소스 %s · 검사 #%d 통과", r.SHA[:10], r.ID)
	if err = c.dispatch("connected", r, ticket, ""); err != nil {
		return fmt.Errorf("GitHub 자동 배포 연결 실패 %w", err)
	}
	say("연결 완료. GitHub에서 소스 다운로드 및 무결성 확인 중")
	defer holdWhileBuilding(c.ctx)()
	if err = c.source(r, temp); err != nil {
		return err
	}
	if head, e := c.head(); e != nil || head != r.SHA {
		return errors.New("소스가 갱신되었거나 확인되지 않았습니다")
	}
	if err = c.build(temp); err != nil {
		if c.ctx.Err() == nil {
			_ = c.dispatch("build-failed", r, ticket, "")
		}
		return err
	}
	if head, e := c.head(); e != nil || head != r.SHA {
		return errors.New("새 소스가 있습니다. 이전 빌드는 보내지 않습니다")
	}
	if c.alreadyLive(r) {
		return nil
	}
	name := filepath.Join(temp, "corium-web.zip")
	hash, err := fileDigest(name)
	if err != nil {
		return err
	}
	// Draft is never published. Only the validated Web output leaves the PC.
	tag := "corium-web-" + ticket
	say("빌드 성공. 임시 초안에 Web 플레이어 업로드 중")
	if err = c.call(nil, "release", "create", tag, name, "--repo", repo, "--draft", "--target", r.SHA, "--title", tag, "--notes", "CORIUM Unity staging only. Do not publish."); err != nil {
		return err
	}
	if err = c.dispatch("deploy", r, ticket, hash); err != nil {
		return fmt.Errorf("배포 요청 실패 %w · 보관된 비공개 초안 %s", err, tag)
	}
	say("GitHub에서 실행 화면과 모델 로딩 검사 중 · https://github.com/%s/actions/workflows/%s", repo, deliveryYML)
	return c.wait(ticket)
}
func (c *client) wait(ticket string) error {
	timeout := time.NewTimer(90 * time.Minute)
	defer timeout.Stop()
	for {
		select {
		case <-c.ctx.Done():
			return c.ctx.Err()
		case <-timeout.C:
			return errors.New("배포 확인 제한 시간에 도달했습니다. GitHub Actions를 확인하세요")
		case <-time.After(20 * time.Second):
			var results struct {
				Runs []run `json:"workflow_runs"`
			}
			if err := c.api(&results, "actions/workflows/"+deliveryYML+"/runs?event=workflow_dispatch&per_page=30"); err != nil {
				continue
			}
			for _, a := range results.Runs {
				if a.Title != "Unity deploy "+ticket || a.Status != "completed" {
					continue
				}
				if a.Conclusion == "success" {
					say("배포와 접속 확인 완료 · %s", liveURL)
					return nil
				}
				return fmt.Errorf("배포 검사를 통과하지 못했습니다 · https://github.com/%s/actions/runs/%d", repo, a.ID)
			}
		}
	}
}
func (c *client) loop() error {
	if err := c.setup(); err != nil {
		return err
	}
	say("CORIUM Link 1.3 · %s/%s · Unity %s\n  %s / %s\n  이 창을 열어 두면 소유자가 올린 검증된 프로젝트만 빌드하고 베타에 자동 배포합니다.\n  종료는 Ctrl+C · 관리자 권한 불필요 · 빌드 로그는 이 컴퓨터에만 보관합니다.", runtime.GOOS, runtime.GOARCH, c.version, repo, branch)
	if err := c.cli(); err != nil {
		return err
	}
	if err := c.login(); err != nil {
		return err
	}
	state := filepath.Join(c.root, "published.txt")
	last, _ := os.ReadFile(state)
	previous := strings.TrimSpace(string(last))
	say("GitHub 확인 완료. 60초마다 %s 최신 버전을 확인합니다.", branch)
	waiting := ""
	for {
		head, err := c.head()
		if err != nil {
			say("GitHub 연결 재시도 · %v", err)
		} else if head != previous {
			r, err := c.latest(head)
			if err != nil {
				say("소스 확인 · %v", err)
			} else if r.ID != 0 {
				waiting = ""
				if err = c.process(r); err != nil {
					if c.ctx.Err() != nil {
						return nil
					}
					if errors.Is(err, errTransfer) {
						// Revalidate the branch and the trusted run after recovery.
						// Never mark an interrupted download as processed.
						say("전송이 중단됐습니다. 3분 뒤 최신 소스를 다시 확인합니다. 창을 열어 두세요.")
						select {
						case <-c.ctx.Done():
							return nil
						case <-time.After(3 * time.Minute):
							continue
						}
					}
					say("처리 중지 · %v\n같은 빌드를 다시 시도하려면 창을 닫고 프로그램을 다시 실행하세요. 새 버전은 자동으로 확인합니다.", err)
				} else if e := os.WriteFile(state, []byte(head), 0600); e != nil {
					say("기록 실패 %v", e)
				}
				previous = head
			} else if waiting != head {
				say("소스 테스트 완료 대기 · %s", head[:10])
				waiting = head
			}
		}
		select {
		case <-c.ctx.Done():
			return nil
		case <-time.After(time.Minute):
		}
	}
}
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	c := client{ctx: ctx}
	if len(os.Args) == 2 && os.Args[1] == "--version" {
		fmt.Printf("CORIUM Link 1.3 · %s/%s\n", runtime.GOOS, runtime.GOARCH)
		return
	}
	if len(os.Args) == 2 && os.Args[1] == "--check" {
		if err := c.setup(); err != nil {
			say("설치 확인 실패 · %v", err)
			os.Exit(1)
		}
		say("Unity %s · Web Build Support 확인 · %s", c.version, c.editor)
		return
	}
	if len(os.Args) > 1 {
		fmt.Fprintln(os.Stderr, "Corium-Link [--check | --version]")
		os.Exit(2)
	}
	if err := c.loop(); err != nil {
		say("연결 오류 · %v", err)
		if runtime.GOOS == "windows" {
			fmt.Println("Enter 키를 누르면 종료합니다.")
			fmt.Scanln()
		}
		os.Exit(1)
	}
}
