package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf8"
)

// These limits and filename rules also apply at the portal's extract.py boundary.
const (
	zipMiB        = 1 << 20
	zipFileLimit  = 100 * zipMiB
	zipTotalLimit = 550 * zipMiB
	zipMembers    = 512
)

var (
	zipPart   = regexp.MustCompile(`^[A-Za-z0-9_][A-Za-z0-9_.-]{0,119}$`)
	zipDevice = regexp.MustCompile(`(?i)^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\..*)?$`)
	webBinary = regexp.MustCompile(`^Build/[A-Za-z0-9_][A-Za-z0-9_-]{0,94}\.(loader\.js|framework\.js|wasm|data)$`)
	webJSON   = regexp.MustCompile(`^StreamingAssets/(aa/(settings|catalog(_[A-Za-z0-9_-]+)?|AddressablesLink)|(Unity\.)?(BurstAotSettings(_WebGL)?|Burst|glTFast))\.json$`)
	webModel  = regexp.MustCompile(`^StreamingAssets/Corium/([UABM](0[1-9]|1[0-9]|20)|carrier-(union|black_comet|astra|monarch)|(union|black_comet|astra|monarch)-(mining|guard|rush|fire|control|support|sniper)-[123])\.glb$`)
	webNotice = regexp.MustCompile(`^StreamingAssets/Notices/((TripoSR|FONT|jint|acornima|Unsafe)-LICENSE|Unsafe-THIRD-PARTY-NOTICES)\.txt$`)
)

func archivePath(name string, source bool) bool {
	if len(name) > 240 || !fs.ValidPath(name) || name == "." {
		return false
	}
	if source {
		if name == "Corium/.gitignore" || name == "Corium/.gitattributes" {
			return true
		}
		if name != "Corium" && !strings.HasPrefix(name, "Corium/") {
			return false
		}
	}
	for _, part := range strings.Split(name, "/") {
		if !zipPart.MatchString(part) || strings.HasSuffix(part, ".") || zipDevice.MatchString(part) {
			return false
		}
	}
	return true
}

// Refuse linked parents as well as a linked leaf, even on Windows junctions.
func checkArchivePath(name string) error {
	p, err := filepath.Abs(name)
	if err != nil {
		return err
	}
	for {
		st, e := os.Lstat(p)
		if e != nil && !errors.Is(e, os.ErrNotExist) {
			return e
		}
		if e == nil && st.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 {
			return fmt.Errorf("linked path %q", p)
		}
		next := filepath.Dir(p)
		if next == p {
			return nil
		}
		p = next
	}
}

func openOrdinary(name string) (*os.File, int64, error) {
	info, err := os.Lstat(name)
	if err != nil {
		return nil, 0, err
	}
	if !info.Mode().IsRegular() {
		return nil, 0, fmt.Errorf("not a regular file %q", name)
	}
	f, err := os.Open(name)
	if err != nil {
		return nil, 0, err
	}
	current, err := f.Stat()
	if err != nil || !os.SameFile(info, current) {
		f.Close()
		return nil, 0, fmt.Errorf("file changed %q", name)
	}
	return f, current.Size(), nil
}

func fileDigest(path string) (string, error) {
	f, _, err := openOrdinary(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha256.New()
	if _, err = io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// Check the single-disk end record before archive/zip allocates member metadata.
func sourceReader(f *os.File, size int64) (*zip.Reader, error) {
	var rec [22]byte
	if size < 22 || size >= zipTotalLimit+8*zipMiB {
		return nil, errors.New("invalid ZIP size")
	}
	if _, err := f.ReadAt(rec[:], size-22); err != nil {
		return nil, err
	}
	le := binary.LittleEndian
	n := le.Uint16(rec[10:])
	length := le.Uint32(rec[12:])
	offset := le.Uint32(rec[16:])
	if string(rec[:4]) != "PK\x05\x06" || le.Uint32(rec[4:]) != 0 || le.Uint16(rec[8:]) != n || n == 0 || n > zipMembers ||
		length > zipMiB || int64(length)+int64(offset)+22 != size || le.Uint16(rec[20:]) != 0 {
		return nil, errors.New("invalid ZIP directory")
	}
	z, err := zip.NewReader(f, size)
	if err != nil {
		return nil, err
	}
	if len(z.File) != int(n) {
		return nil, errors.New("ZIP directory length mismatch")
	}
	seen := map[string]bool{}
	files := map[string]bool{}
	models := 0
	var total uint64
	for _, m := range z.File {
		name := strings.TrimSuffix(m.Name, "/")
		dir := name != m.Name
		kind := m.ExternalAttrs >> 16 & 0170000
		if !archivePath(name, true) || seen[strings.ToLower(name)] || m.ExternalAttrs&0x40e != 0 ||
			m.Flags & ^uint16(0x80e) != 0 || (m.Method != zip.Deflate && m.Method != zip.Store) ||
			(dir && (m.UncompressedSize64 != 0 || kind != 0 && kind != 0040000)) ||
			(!dir && (!m.Mode().IsRegular() || m.ExternalAttrs&0x10 != 0 || kind != 0 && kind != 0100000 || m.UncompressedSize64 == 0 || m.UncompressedSize64 >= zipFileLimit)) {
			return nil, fmt.Errorf("unsafe or duplicate ZIP member %q", m.Name)
		}
		seen[strings.ToLower(name)] = true
		if dir {
			continue
		}
		files[name] = true
		total += m.UncompressedSize64
		if total >= zipTotalLimit {
			return nil, errors.New("source ZIP exceeds size limit")
		}
		if strings.HasSuffix(strings.ToLower(name), ".glb") {
			if !strings.HasPrefix(name, "Corium/Assets/") || !webModel.MatchString(strings.TrimPrefix(name, "Corium/Assets/")) {
				return nil, fmt.Errorf("unexpected GLB %q", name)
			}
			models++
		}
	}
	if models != 168 {
		return nil, fmt.Errorf("expected 168 models, got %d", models)
	}
	for _, part := range []string{"ProjectSettings/ProjectVersion.txt", "Packages/manifest.json", "Assets/Scenes/Territos.unity", "Assets/Corium/Editor/CoriumBuild.cs", "Assets/Corium/Runtime/CoriumClient.cs", "Assets/Resources/Corium/Rules.txt", "Assets/WebGLTemplates/Corium/index.html", "Assets/WebGLTemplates/Corium/CoriumGame.js", "Assets/Plugins/Managed/Jint.dll"} {
		if !files["Corium/"+part] {
			return nil, fmt.Errorf("source missing %s", part)
		}
	}
	return z, nil
}

func checkModelHeader(src io.ReaderAt, size int64) error {
	var b [12]byte
	if _, err := src.ReadAt(b[:], 0); err != nil {
		return err
	}
	if string(b[:8]) != "glTF\x02\x00\x00\x00" || int64(binary.LittleEndian.Uint32(b[8:])) != size {
		return errors.New("invalid GLB header")
	}
	return nil
}

func unpackMember(m *zip.File, stage string) error {
	path := filepath.Join(stage, filepath.FromSlash(m.Name))
	if strings.HasSuffix(m.Name, "/") {
		return os.MkdirAll(path, 0700)
	}
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	src, err := m.Open()
	if err != nil {
		return err
	}
	defer src.Close()
	dst, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_RDWR, 0600)
	if err != nil {
		return err
	}
	n, err := io.Copy(dst, io.LimitReader(src, int64(m.UncompressedSize64)+1))
	if err == nil && n != int64(m.UncompressedSize64) {
		err = io.ErrUnexpectedEOF
	}
	if err == nil && strings.HasSuffix(m.Name, ".glb") {
		err = checkModelHeader(dst, n)
	}
	return errors.Join(err, dst.Close())
}

func unpackSource(zipPath, dst string) error {
	if dst == "" {
		return errors.New("missing destination")
	}
	if err := checkArchivePath(zipPath); err != nil {
		return err
	}
	if err := checkArchivePath(dst); err != nil {
		return err
	}
	f, size, err := openOrdinary(zipPath)
	if err != nil {
		return err
	}
	defer f.Close()
	z, err := sourceReader(f, size)
	if err != nil {
		return err
	}
	if err = os.MkdirAll(dst, 0700); err != nil {
		return err
	}
	contents, err := os.ReadDir(dst)
	if err != nil {
		return err
	}
	if len(contents) != 0 {
		return errors.New("destination not empty")
	}
	stage, err := os.MkdirTemp(dst, ".source-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(stage)
	for _, m := range z.File {
		if err = unpackMember(m, stage); err != nil {
			return fmt.Errorf("%s: %w", m.Name, err)
		}
	}
	return os.Rename(filepath.Join(stage, "Corium"), filepath.Join(dst, "Corium"))
}

type webInventory struct {
	files   map[string]bool
	builds  map[string]string
	models  int
	notices int
	total   int64
	page    string
}

func (v *webInventory) add(z *zip.Writer, path, name string) error {
	f, size, err := openOrdinary(path)
	if err != nil {
		return err
	}
	defer f.Close()
	v.total += size
	key := strings.ToLower(name)
	if size <= 0 || size >= zipFileLimit || v.total >= zipTotalLimit || v.files[key] || len(v.files) >= zipMembers {
		return fmt.Errorf("duplicate, empty or oversized file %q", name)
	}
	v.files[key] = true
	switch {
	case webBinary.MatchString(name):
		suffix := webBinary.FindStringSubmatch(name)[1]
		if v.builds[suffix] != "" {
			return fmt.Errorf("duplicate Web output %s", suffix)
		}
		v.builds[suffix] = name
		if suffix == "wasm" {
			var h [8]byte
			if _, err = io.ReadFull(f, h[:]); err != nil || string(h[:]) != "\x00asm\x01\x00\x00\x00" {
				return errors.New("invalid WebAssembly header")
			}
		}
	case webModel.MatchString(name):
		if err = checkModelHeader(f, size); err != nil {
			return err
		}
		v.models++
	case name == "index.html" || webJSON.MatchString(name):
		if size >= 8*zipMiB || name == "index.html" && size >= zipMiB {
			return errors.New("oversized text")
		}
		b, err := io.ReadAll(io.LimitReader(f, size))
		if err != nil {
			return err
		}
		if !utf8.Valid(b) {
			return errors.New("invalid UTF-8")
		}
		if name == "index.html" {
			v.page = string(b)
		} else {
			b = bytes.TrimSpace(bytes.TrimPrefix(b, []byte{0xef, 0xbb, 0xbf}))
			if !json.Valid(b) || (b[0] != '{' && b[0] != '[') {
				return errors.New("invalid runtime JSON")
			}
		}
	case webNotice.MatchString(name):
		v.notices++
	case name == "CoriumGame.js":
	default:
		return fmt.Errorf("unexpected player file %q", name)
	}
	if _, err = f.Seek(0, 0); err != nil {
		return err
	}
	w, err := z.Create(name)
	if err != nil {
		return err
	}
	n, err := io.Copy(w, io.LimitReader(f, size+1))
	if err != nil {
		return err
	}
	if n != size {
		return fmt.Errorf("file changed %q", name)
	}
	return nil
}

func packWeb(webRoot, outputZip string) (err error) {
	if err = checkArchivePath(webRoot); err != nil {
		return err
	}
	if err = checkArchivePath(outputZip); err != nil {
		return err
	}
	out, err := os.OpenFile(outputZip, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	z := zip.NewWriter(out)
	defer func() {
		err = errors.Join(err, z.Close(), out.Close())
		if err != nil {
			os.Remove(outputZip)
		}
	}()
	v := webInventory{files: map[string]bool{}, builds: map[string]string{}}
	err = filepath.WalkDir(webRoot, func(path string, d fs.DirEntry, e error) error {
		if e != nil {
			return e
		}
		if path == webRoot && d.IsDir() {
			return nil
		}
		rel, e := filepath.Rel(webRoot, path)
		if e != nil {
			return e
		}
		name := filepath.ToSlash(rel)
		// Finder may write metadata if a build folder is open. Never include it.
		if d.Name() == ".DS_Store" && d.Type().IsRegular() {
			return nil
		}
		if !archivePath(name, false) || d.Type()&(os.ModeSymlink|os.ModeIrregular) != 0 {
			return fmt.Errorf("unsafe player entry %q", name)
		}
		if d.IsDir() {
			return nil
		}
		return v.add(z, path, name)
	})
	if err != nil {
		return err
	}
	if v.models != 168 || v.notices != 6 || len(v.builds) != 4 || !v.files["coriumgame.js"] || !strings.Contains(v.page, "CoriumGame.js") || strings.Contains(v.page, "{{{") {
		return errors.New("incomplete Unity Web player")
	}
	for _, name := range v.builds {
		if !strings.Contains(v.page, name) {
			return fmt.Errorf("unreferenced Unity output %q", name)
		}
	}
	return nil
}
