"""Publish the private offline kit by reusing hosted binary assets. No developer secrets are inputs."""
import hashlib,json,pathlib,shutil,struct,sys,zipfile
root=pathlib.Path(__file__).resolve().parents[2];dist=root/'dist';out=dist/'studio';out.mkdir(exist_ok=True)
archive=pathlib.Path(sys.argv[1]);data=archive.read_bytes();rest=bytearray();cursor=0;parts=[];known={}
digest=lambda b:hashlib.sha256(b).hexdigest()
for f in sorted(dist.rglob('*')):
 if f.is_file() and out not in f.parents:known[digest(f.read_bytes())]=f.relative_to(dist).as_posix()
with zipfile.ZipFile(archive) as z:
 for entry in z.infolist():
  if entry.compress_type!=zipfile.ZIP_STORED:continue
  h=entry.header_offset;n,extra=struct.unpack_from('<HH',data,h+26)
  start=h+30+n+extra;end=start+entry.compress_size;asset=known.get(digest(data[start:end]))
  if not asset:continue
  rest.extend(data[cursor:start]);parts.append([start,end,asset]);cursor=end
rest.extend(data[cursor:])
(out/'studio.pack').write_bytes(rest)
(out/'layout.json').write_text(json.dumps(dict(bytes=len(data),sha256=digest(data),parts=parts),separators=(',',':')))
shutil.copy2(root/'tools/lab/kit-download.html',out/'index.html')
print('Private manifest',len(parts),'asset entries,',len(rest),'additional bytes')
