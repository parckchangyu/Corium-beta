"""Assemble an import-ready Unity source project. Third-party archives are verified before extraction."""
from pathlib import Path
import os, sys, json, shutil, subprocess, hashlib, urllib.request, zipfile
from field_audio import prepare_audio
root=Path(__file__).resolve().parents[2]
here=Path(__file__).resolve().parent
project=root/'unity/Corium'
assets=project/'Assets'
source=root/'source-assets/three'
res=assets/'Resources/Corium'
stream=assets/'StreamingAssets/Corium'
cache=Path(os.environ.get('CORIUM_DEPOT',str(Path.home()/'.cache/corium-v2000')))
cache.mkdir(parents=True,exist_ok=True)
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def put(src,dst):
    dst.parent.mkdir(parents=True,exist_ok=True)
    if not dst.exists() or digest(src)!=digest(dst):shutil.copyfile(src,dst)
def fetch(name,url,sha):
    path=cache/name
    if not path.exists():
        part=path.with_suffix('.part')
        urllib.request.urlretrieve(url,part)
        if digest(part)!=sha:raise ValueError('Dependency digest '+name)
        part.replace(path)
    if digest(path)!=sha:raise ValueError('Dependency digest '+name)
    return path
for filename,pkg,version,tfm,dll,sha in [
    ('jint','jint','4.4.2','netstandard2.1','Jint','4fcafb109ad37f37debc7c1f70e04649a711a519c8c919bf293c8c56c250f20a'),
    ('acornima','acornima','1.2.0','netstandard2.1','Acornima','783029c28260b163a609318f9fea36c697d9117ba9030d7ee359c206d0334dab'),
    ('unsafe','system.runtime.compilerservices.unsafe','6.0.0','netstandard2.0','System.Runtime.CompilerServices.Unsafe','6c41b53e70e9eee298cff3a02ce5acdd15b04125589be0273f0566026720a762')
]:
    url=f'https://api.nuget.org/v3-flatcontainer/{pkg}/{version}/{pkg}.{version}.nupkg'
    with zipfile.ZipFile(fetch(filename+'.zip',url,sha)) as z:
        path=assets/'Plugins/Managed'/(dll+'.dll')
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(z.read('lib/'+tfm+'/'+dll+'.dll'))
face='NanumGothic-Bold.ttf'
put(fetch(face,'https://raw.githubusercontent.com/google/fonts/main/ofl/nanumgothic/'+face,'f96298f9fb18e364d2370f4c3ce948ac67a2b61af992d7234bc15c42b033c674'),res/face)
for p in list(here.glob('*LICENSE.txt'))+list(here.glob('*NOTICES.txt'))+[source/'squads/TripoSR-LICENSE.txt']:
    put(p,stream.parent/'Notices'/p.name)
for name in ('coastal.bytes','painted-floor.png','stage1.json'):
    put(source/name,res/'Generated'/name)
prepare_audio()
catalog=source/'squads/manifest.json'
put(catalog,res/'Models/manifest.json')
models=json.loads(catalog.read_text())['models']
assert len(models)==84 and len({m['file'] for m in models})==84
pool={}
for m in models:
    p=source/'squads'/m['file']
    if digest(p)!=m['sha256']:raise ValueError(str(p))
    pool[p.stem]=p
for prefix in 'UABM':
    for n in range(1,21):
        key=prefix+str(n).zfill(2)
        pool[key]=source/('monarch' if prefix=='M' else 'roster-v4')/(key+'.glb')
for team in ('union','black_comet','astra','monarch'):
    pool['carrier-'+team]=source/'carriers'/(team+'.glb')
assert len(pool)==168
for k,p in pool.items():
    with p.open('rb') as f:assert f.read(4)==b'glTF',p
    put(p,stream/(k+'.glb'))
assert {p.stem for p in stream.glob('*.glb')}==set(pool)
subprocess.run(['node',str(here/'bake-districts.mjs')],check=True,cwd=root)
engine=assets/'WebGLTemplates/Corium/CoriumGame.js'
subprocess.run(['node',str(here/'generate.mjs'),str(here/'reference.js'),str(engine)],check=True,cwd=root)
put(engine,res/'Rules.txt')
print('CORIUM 2.000',len(pool),'GLB files | rules',digest(engine))
