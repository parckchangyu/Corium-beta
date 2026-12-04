"""Back up durable operator state into a NEW directory. Run with worker/server stopped."""
import argparse,json,os,pathlib,shutil,sqlite3
root=pathlib.Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('output',type=pathlib.Path);args=p.parse_args()
home=pathlib.Path(os.environ.get('CORIUM_LAB_DIR',root/'.corium-lab')).resolve()
dest=args.output.resolve()
if dest==home or home in dest.parents or not (home/'lab.sqlite').is_file():p.error('운영 데이터 폴더 바깥에 새 백업 폴더를 지정하세요.')
dest.mkdir(parents=True,exist_ok=False,mode=0o700)
try:
 with sqlite3.connect(str(home/'lab.sqlite')) as source,sqlite3.connect(str(dest/'lab.sqlite')) as target:source.backup(target)
 for folder in ('builds','jobs','releases'):
  if (home/folder).is_dir():shutil.copytree(home/folder,dest/folder,ignore=shutil.ignore_patterns('worker.lock.sqlite*','worker.log'))
 if (home/'engines.json').exists():shutil.copy2(home/'engines.json',dest/'engines.json')
 # Workers resolve frozen builds relative to their store on restore, including on another machine.
 for f in (dest/'jobs').glob('*/control.json'):
  f.write_text(json.dumps({'desired':'pause'}));(f.parent/'pause').touch()
except BaseException:
 shutil.rmtree(dest);raise
print('복구 가능한 운영 백업:',dest)
