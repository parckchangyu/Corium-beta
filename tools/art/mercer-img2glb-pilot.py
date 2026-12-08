"""One live, anonymous TRELLIS attempt on the original Mercer full-body art.
No production edits. No API secrets, paid fallback or retry loop.
The sprite is low-resolution and the generated rear is inferred, not observed.
"""
import argparse, hashlib, importlib.metadata, json, os, shutil, struct, subprocess, sys
from pathlib import Path
from PIL import Image
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--tool-home',type=Path,required=True)
p.add_argument('--evidence',type=Path,required=True)
a=p.parse_args()
root=Path(__file__).resolve().parents[2]
home=a.tool_home.resolve()
out=a.evidence.resolve()
assert root not in out.parents and root not in home.parents
out.mkdir(parents=True,exist_ok=True)
refs=out/'references';refs.mkdir(exist_ok=True)
src=root/'dist/territos/v17/figures/U.webp'
portrait=root/'dist/territos/v17/portraits/U01.webp'
sprite=Image.open(src).convert('RGBA')
assert sprite.size==(480,600)
# The first 120x120 tile is U01. The shield is fully within the cell.
crop=sprite.crop((0,0,120,120))
bbox=crop.getchannel('A').getbbox()
assert bbox==(38,2,120,119),bbox
crop=crop.crop(bbox)
crop.save(refs/'U01-original-pixels.png')
Image.open(portrait).convert('RGB').save(refs/'U01-portrait.png')
# Preserve original painted details; interpolate only to make the input
# compatible with the hosted model. Do not call this higher-resolution art.
w,h=crop.size
factor=576/h
big=crop.resize((round(w*factor),576),Image.Resampling.LANCZOS)
reference=Image.new('RGBA',(640,640),(0,0,0,0))
reference.alpha_composite(big,((640-big.width)//2,32))
input_path=refs/'U01-mercer.png';reference.save(input_path)
workspace=out/'pilot-workspace'
assert workspace.is_dir()
glb=workspace/'.img2/artifacts/img2glb/U01-mercer.glb'
tool=home/'img2/plugins/img2glb/tools/img2glb.py'
gate=home/'img2/plugins/img2glb/tools/gate_glb_artifact.py'
report={'stage':'live-GLB','unit':'U01','provider':'trellis-community/TRELLIS','authentication':'anonymous only','actualGLBGenerated':False,'rigValidated':False,'deployed':False,'source':str(src.relative_to(root)),'portrait':str(portrait.relative_to(root)),'nativeCrop':[w,h],'inputSize':[640,640],'inputSha256':hashlib.sha256(input_path.read_bytes()).hexdigest(),'sourceSha256':hashlib.sha256(src.read_bytes()).hexdigest(),'portraitSha256':hashlib.sha256(portrait.read_bytes()).hexdigest(),'limitations':['single three-quarter full-body source, not an orthographic multi-view scan','original visible art is low resolution; resampling cannot add true detail','rear, hidden limbs and occluded equipment are inferred','static generated proxy; weapon separation, rig and animation not validated'],'meshSimplify':.90,'textureSize':1024,'dependencies':{k:importlib.metadata.version(k) for k in ['gradio_client','huggingface_hub','Pillow']}}
env={**os.environ,'IMG2_HOME':str(home/'img2'),'HF_HOME':str(home/'hf-isolated'),'HF_HUB_DISABLE_IMPLICIT_TOKEN':'1','HF_HUB_DISABLE_TELEMETRY':'1','GRADIO_ANALYTICS_ENABLED':'False'}
for key in ['HF_TOKEN','HUGGING_FACE_HUB_TOKEN','HUGGINGFACEHUB_API_TOKEN','GH_TOKEN','GITHUB_TOKEN']:
    env.pop(key,None)
def write_report():
    (out/'live-generation-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
write_report()
# Pinned plugin expects the Gradio 6 keyword 'token', whereas the tested
# gradio_client 1.14.0 (Gradio 5 family) uses 'hf_token'. This run is
# anonymous, so omit the optional credential keyword in the temporary copy.
# The failed previous execution stopped in Client.__init__, before upload.
raw=tool.read_text()
old="client = Client(args.space, token=token, verbose=False)"
assert raw.count(old)==1, 'Unexpected upstream Client contract'
compat=tool.with_name('img2glb-coriumpilot-anonymous.py')
compat.write_text(raw.replace(old,"client = Client(args.space, verbose=False)"))
report['compatibility']={'upstreamSha256':hashlib.sha256(raw.encode()).hexdigest(),'adaptation':'omit unsupported optional auth keyword for anonymous client','previousAttemptReachedProvider':False}
write_report()
cmd=[sys.executable,str(compat),'--image',str(input_path),'--workspace',str(workspace),'--seed','0','--mesh-simplify','.90','--texture-size','1024']
try:
    with (out/'provider.log').open('w') as log:
        run=subprocess.run(cmd,env=env,stdout=log,stderr=subprocess.STDOUT,text=True,timeout=360)
    report['providerExitCode']=run.returncode
    if run.returncode!=0:
        report['failure']='Hosted generation failed; see provider.log. No retry or paid fallback.'
        write_report();sys.exit(run.returncode)
    r=subprocess.run([sys.executable,str(gate),'--workspace',str(workspace),'--input',str(input_path)],env=env,capture_output=True,text=True,timeout=30)
    (out/'actual-glb-gate.json').write_text(r.stdout)
    if r.returncode!=0:raise RuntimeError('Upstream GLB gate failed')
    data=glb.read_bytes()
    magic,version,length=struct.unpack_from('<III',data,0)
    size,kind=struct.unpack_from('<II',data,12)
    assert magic==0x46546c67 and version==2 and length==len(data) and kind==0x4e4f534a and size+20<=length
    doc=json.loads(data[20:20+size])
    for item in doc.get('buffers',[])+doc.get('images',[]):
        assert 'uri' not in item or item['uri'].startswith('data:'),'external URI not allowed in standalone GLB'
    accessors=doc.get('accessors',[])
    vertices=triangles=0
    for mesh in doc.get('meshes',[]):
        for prim in mesh.get('primitives',[]):
            pos=prim.get('attributes',{}).get('POSITION')
            if pos is None:continue
            n=accessors[pos]['count'];vertices+=n
            mode=prim.get('mode',4)
            count=accessors[prim['indices']]['count'] if 'indices' in prim else n
            if mode==4:triangles+=count//3
            elif mode in (5,6):triangles+=max(0,count-2)
    assert vertices>0 and triangles>0
    target=out/'U01-mercer.glb';shutil.copyfile(glb,target)
    report.update(actualGLBGenerated=True,glbSha256=hashlib.sha256(data).hexdigest(),bytes=len(data),vertices=vertices,triangles=triangles,meshes=len(doc.get('meshes',[])),materials=len(doc.get('materials',[])),textures=len(doc.get('textures',[])),skins=len(doc.get('skins',[])),animations=len(doc.get('animations',[])),extensionsRequired=doc.get('extensionsRequired',[]))
    report['webglValidated']=False
    write_report()
    print(json.dumps(report,indent=2))
except subprocess.TimeoutExpired:
    report['failure']='Hosted request exceeded one-attempt timeout; no additional requests.'
    write_report();raise
except Exception as e:
    report['failure']=str(e)
    write_report();raise
