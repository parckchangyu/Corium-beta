"""Build a portable studio from the project source. Player data and secrets live outside it."""
import argparse, pathlib, zipfile, os
root=pathlib.Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('output',nargs='?',default=str(pathlib.Path(os.environ.get('CORIUM_LAB_DIR',root/'.corium-lab'))/'exports/CORIUM-v1.233-Studio.zip'))
out=pathlib.Path(parser.parse_args().output).resolve()
out.parent.mkdir(parents=True,exist_ok=True)
names=['AGENTS.md','README.md','START_HERE.md','CORIUM_DESIGN_BRIEF.md','package.json','.gitignore','design','dist','docs','tools','tests','infra','.agents/skills','.codex/config.toml']
with zipfile.ZipFile(str(out)+'.tmp','w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
 for n in names:
  p=root/n
  for f in sorted(p.rglob('*')) if p.is_dir() else [p]:
   if (root/'dist/studio') in f.parents or f.is_symlink() or not f.is_file() or '__pycache__' in f.parts or f.suffix in ('.pyc','.zip','.env','.sqlite') or f.name.startswith('.env'):continue
   z.write(f,'CORIUM/'+f.relative_to(root).as_posix(),compress_type=zipfile.ZIP_STORED if f.suffix.lower() in {'.png','.webp','.jpg','.jpeg','.mp4','.m4a','.woff2','.ogg'} else zipfile.ZIP_DEFLATED)
os.replace(str(out)+'.tmp',out)
print(out, out.stat().st_size,'bytes')
