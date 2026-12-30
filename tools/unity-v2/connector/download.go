package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"time"
)

// Only an exhausted network transfer should be eligible for an automatic rerun.
// Local filesystem and integrity failures require attention.
var errTransfer = errors.New("GitHub 소스 다운로드 재시도 한도 도달")

func (c *client) fetchArtifact(a artifact, dest string) error {
	path := fmt.Sprintf("repos/%s/actions/artifacts/%d/zip", repo, a.ID)
	request := func(ctx context.Context, offset int64) *exec.Cmd {
		if offset == 0 {
			return c.command(ctx, "api", path)
		}
		return c.command(ctx, "api", path, "--include", "-H", fmt.Sprintf("Range: bytes=%d-", offset))
	}
	return downloadSource(c.ctx, a, dest, request, 45*time.Second, []time.Duration{
		2 * time.Second, 5 * time.Second, 10 * time.Second, 20 * time.Second,
	})
}

type sourceRequest func(context.Context, int64) *exec.Cmd

func downloadSource(ctx context.Context, a artifact, dest string, request sourceRequest, idle time.Duration, delays []time.Duration) error {
	if a.Size < 0 || a.Size > zipTotalLimit {
		return errors.New("소스 패키지 크기가 허용 범위를 벗어났습니다")
	}
	f, err := os.OpenFile(dest, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	verified := false
	defer func() {
		if !verified {
			f.Close()
			os.Remove(dest)
		}
	}()
	var offset int64
	for attempt := 0; ; attempt++ {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if attempt > 0 {
			say("소스 전송이 끊겼습니다. %d초 후 재시도합니다 (%d/%d)", delays[attempt-1]/time.Second, attempt, len(delays))
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(delays[attempt-1]):
			}
		}
		n, err := sourceAttempt(ctx, f, a.Size, offset, request, idle)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if errors.Is(err, errTransfer) {
			if attempt == len(delays) {
				return errTransfer
			}
			offset = 0
			if n > 0 && n < a.Size {
				offset = n
			}
			continue
		}
		if err != nil {
			return err
		}
		if err = f.Close(); err != nil {
			return err
		}
		hash, err := fileDigest(dest)
		if err != nil {
			return err
		}
		if "sha256:"+hash != a.Digest {
			return errors.New("소스 패키지 SHA-256 불일치")
		}
		verified = true
		say("소스 %.1f MiB 다운로드 및 무결성 확인 완료", float64(n)/zipMiB)
		return nil
	}
}

// A new gh process obtains a fresh redirect on each attempt. gh handles the
// credentials and transfer encoding. Never log headers or a signed asset URL.
func sourceAttempt(parent context.Context, f *os.File, size, offset int64, request sourceRequest, idle time.Duration) (int64, error) {
	ctx, cancel := context.WithTimeout(parent, 15*time.Minute)
	defer cancel()
	cmd := request(ctx, offset)
	out, err := cmd.StdoutPipe()
	if err != nil {
		return 0, err
	}
	if err = cmd.Start(); err != nil {
		return 0, err
	}
	watch := time.AfterFunc(idle, cancel)
	defer watch.Stop()
	n, streamErr := streamSource(f, bufio.NewReader(out), size, offset, func() { watch.Reset(idle) })
	if streamErr != nil {
		cancel()
	}
	exitErr := cmd.Wait()
	if streamErr != nil {
		return n, streamErr
	}
	if exitErr != nil || ctx.Err() != nil || n == 0 || (size > 0 && n != size) {
		return n, errTransfer
	}
	return n, nil
}

func streamSource(f *os.File, src *bufio.Reader, size, offset int64, progress func()) (int64, error) {
	if offset > 0 {
		response, err := http.ReadResponse(src, nil)
		if err != nil {
			return 0, errTransfer
		}
		switch response.StatusCode {
		case http.StatusPartialContent:
			want := fmt.Sprintf("bytes %d-%d/%d", offset, size-1, size)
			if response.Header.Get("Content-Range") != want {
				return 0, errTransfer
			}
			say("소스 %.1f MiB부터 이어받습니다", float64(offset)/zipMiB)
		case http.StatusOK:
			// Some storage endpoints ignore Range on a redirect.
			offset = 0
		default:
			return 0, errTransfer
		}
	}
	if err := f.Truncate(offset); err != nil {
		return 0, err
	}
	if _, err := f.Seek(offset, io.SeekStart); err != nil {
		return 0, err
	}
	limit := size
	if limit == 0 {
		limit = zipTotalLimit
	}
	buf := make([]byte, 64*1024)
	report := time.Now().Add(5 * time.Second)
	for {
		n, readErr := src.Read(buf)
		if n > 0 {
			progress()
			offset += int64(n)
			if offset > limit {
				return 0, errors.New("소스 패키지 크기 초과")
			}
			if _, err := f.Write(buf[:n]); err != nil {
				return 0, err
			}
			if time.Now().After(report) {
				if size > 0 {
					say("소스 다운로드 %d%% · %.1f / %.1f MiB", offset*100/size, float64(offset)/zipMiB, float64(size)/zipMiB)
				} else {
					say("소스 다운로드 %.1f MiB", float64(offset)/zipMiB)
				}
				report = time.Now().Add(5 * time.Second)
			}
		}
		if readErr == io.EOF {
			return offset, nil
		}
		if readErr != nil {
			return offset, errTransfer
		}
	}
}
