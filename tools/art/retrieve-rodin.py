"""Retrieve only a publicly accessible model path; never publish signed URLs or credentials."""
import hashlib,json,struct,sys,urllib.request,urllib.error
from pathlib import Path
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
url=sys.argv[2]
assert url.startswith('https://cms-toolkit-artifacts.artlist.io/content/') and url.endswith('.glb') and '?' not in url
report={'unit':'U01','provider':'Artlist Hyper3D Rodin v2.5 Fast','actualGLBGenerated':False,'webglValidated':False,'rigValidated':False,'deployed':False,'transfer':'unsigned public asset endpoint only'}
target=out/'live-generation-report.json'
def record():target.write_text(json.dumps(report,indent=2)+'\n')
try:
    req=urllib.request.Request(url,headers={'User-Agent':'CORIUM-art-review/1.0','Accept':'model/gltf-binary,application/octet-stream'})
    with urllib.request.urlopen(req,timeout=50) as response:
        report['httpStatus']=response.status
        data=response.read(80_000_001)
    if len(data)>80_000_000:raise ValueError('Model exceeds review size budget')
    magic,version,length=struct.unpack_from('<III',data,0)
    size,kind=struct.unpack_from('<II',data,12)
    assert magic==0x46546c67 and version==2 and length==len(data) and kind==0x4e4f534a and size+20<=length
    doc=json.loads(data[20:20+size])
    for item in doc.get('buffers',[])+doc.get('images',[]):
        assert 'uri' not in item or item['uri'].startswith('data:'),'External asset URI'
    accessors=doc.get('accessors',[])
    vertices=triangles=0
    for mesh in doc.get('meshes',[]):
        for prim in mesh.get('primitives',[]):
            pos=prim.get('attributes',{}).get('POSITION')
            if pos is None:continue
            n=accessors[pos]['count'];vertices+=n
            c=accessors[prim['indices']]['count'] if 'indices' in prim else n
            mode=prim.get('mode',4)
            if mode==4:triangles+=c//3
            elif mode in (5,6):triangles+=max(0,c-2)
    assert vertices>0 and triangles>0
    (out/'U01-mercer.glb').write_bytes(data)
    report.update(actualGLBGenerated=True,bytes=len(data),glbSha256=hashlib.sha256(data).hexdigest(),vertices=vertices,triangles=triangles,meshes=len(doc.get('meshes',[])),materials=len(doc.get('materials',[])),textures=len(doc.get('textures',[])),skins=len(doc.get('skins',[])),animations=len(doc.get('animations',[])),extensionsRequired=doc.get('extensionsRequired',[]))
    record();print('GLB bytes validated; vertices:',vertices,'triangles:',triangles)
except urllib.error.HTTPError as e:
    report['httpStatus']=e.code;report['failure']='CDN requires signed access or denied anonymous retrieval';record();print('Unsigned asset retrieval HTTP',e.code);sys.exit(2)
except Exception as e:
    report['failure']=str(e);record();raise
