package main

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

// A real child process exercises cancellation of a pipe blocked in Read on
// both Mac and Windows runners. No network or GitHub login is needed.
func TestDownloadSubprocess(t *testing.T) {
	if os.Getenv("CORIUM_DOWNLOAD_FIXTURE") != "yes" {
		return
	}
	switch os.Getenv("CORIUM_DOWNLOAD_REPLY") {
	case "cut":
		fmt.Print("abc")
		os.Exit(1)
	case "short":
		fmt.Print("abc")
	case "resume":
		fmt.Print("HTTP/2.0 206 Partial Content\r\nContent-Range: bytes 3-5/6\r\n\r\ndef")
	case "wrong-offset":
		fmt.Print("HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 2-5/6\r\n\r\ncdef")
	case "ignored":
		fmt.Print("HTTP/1.1 200 OK\r\n\r\nabcdef")
	case "invalid":
		fmt.Print("abcdefg")
	case "bad":
		fmt.Print("abcdex")
	case "full":
		fmt.Print("abcdef")
	case "stall":
		time.Sleep(time.Minute)
	default:
		os.Exit(2)
	}
	os.Exit(0)
}

func TestDownloadRetries(t *testing.T) {
	for _, tc := range []struct {
		name    string
		size    int64
		replies []string
		offsets []int64
		failure bool
	}{
		{"resumed transfer", 6, []string{"cut", "resume"}, []int64{0, 3}, false},
		{"server sends whole file", 6, []string{"short", "ignored"}, []int64{0, 3}, false},
		{"incorrect range forces fresh start", 6, []string{"cut", "wrong-offset", "full"}, []int64{0, 3, 0}, false},
		{"no metadata size", 0, []string{"cut", "full"}, []int64{0, 0}, false},
		{"timeout limit", 6, []string{"stall", "stall"}, []int64{0, 0}, true},
		{"overlong body", 6, []string{"invalid"}, []int64{0}, true},
		{"checksum mismatch", 6, []string{"bad"}, []int64{0}, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dest := filepath.Join(t.TempDir(), "source.zip")
			a := artifact{Size: tc.size, Digest: fmt.Sprintf("sha256:%x", sha256.Sum256([]byte("abcdef")))}
			var offsets []int64
			request := func(ctx context.Context, offset int64) *exec.Cmd {
				if len(offsets) >= len(tc.replies) {
					t.Fatal("unexpected retry")
				}
				cmd := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestDownloadSubprocess$")
				cmd.Env = append(os.Environ(), "CORIUM_DOWNLOAD_FIXTURE=yes", "CORIUM_DOWNLOAD_REPLY="+tc.replies[len(offsets)])
				offsets = append(offsets, offset)
				return cmd
			}
			idle := 10 * time.Second
			stall := tc.replies[0] == "stall"
			if stall {
				idle = 100 * time.Millisecond
			}
			err := downloadSource(t.Context(), a, dest, request, idle, make([]time.Duration, len(tc.offsets)-1))
			if !reflect.DeepEqual(offsets, tc.offsets) || (err != nil) != tc.failure || errors.Is(err, errTransfer) != stall {
				t.Fatalf("offsets=%v, error=%v", offsets, err)
			}
			data, readErr := os.ReadFile(dest)
			if tc.failure {
				if !errors.Is(readErr, os.ErrNotExist) {
					t.Fatal("incomplete archive survived failure")
				}
				if tc.replies[0] == "bad" && !strings.Contains(err.Error(), "SHA-256") {
					t.Fatal(err)
				}
			} else if readErr != nil || string(data) != "abcdef" {
				t.Fatalf("data=%q, error=%v", data, readErr)
			}
		})
	}
}

func TestDownloadCancelled(t *testing.T) {
	dest := filepath.Join(t.TempDir(), "source.zip")
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	err := downloadSource(ctx, artifact{}, dest, nil, time.Second, nil)
	if !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	if _, err := os.Stat(dest); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("cancelled transfer left a file")
	}
}
