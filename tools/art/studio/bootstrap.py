"""Install approved tool sources on an ephemeral, read-only-token art runner.
Capture actual installation outcome. No disabled-extension bypass, no remote MCP port.
"""
import json, os, pathlib, subprocess, sys, tempfile, urllib.request, zipfile, hashlib, shutil
from urllib.parse import urlparse
from pathlib import Path
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
scripts=Path(os.environ['BLENDER_USER_SCRIPTS']);addons=scripts/'addons';addons.mkdir(parents=True,exist_ok=True)
report={'extensions':{},'legacy':{},'external':{'Mixamo':'requires Adobe account and authorized FBX download; offline import only','Blender MCP':'requires an active local Blender + trusted MCP client; no socket opened in CI'}}
def run(args,timeout=180):
    try:
        p=subprocess.run(args,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=timeout)
        return {'exit':p.returncode,'log':p.stdout[-16000:]}
    except Exception as e:return {'exit':-1,'log':str(e)}
def save(): (out/'install-report.json').write_text(json.dumps(report,indent=2))
report['catalog']=run(['blender','--command','extension','list','--sync'],240);save()
# Official package ids only. Blender selects the compatible extension version.
ext={'MPFB2':['mpfb'],'Rigify':['rigify'],'Extra Mesh Objects':['add_mesh_extra_objects'],'Bool Tool':['bool_tool'],'A.N.T. Landscape':['ant_landscape'],'Sapling Tree Gen':['add_curve_sapling','sapling_tree_gen'],'Node Wrangler':['node_wrangler'],'Game Asset Optimizer':['asset_optimizer']}
for name,ids in ext.items():
    attempts=[]
    for i in ids:
        result=run(['blender','--command','extension','install','--enable',i],210)
        attempts.append({'id':i,**result})
        if result['exit']==0:break
    report['extensions'][name]=attempts;save()
# Explicitly pinned upstream sources, not unverified release mirrors.
legacy={'TexTools':('franMarz/TexTools-Blender','89cb4cfe486de1643263b2e4d69d47c4ba3d886b','textools'),
        'Material Combiner':('Grim-es/material-combiner-addon','eed9ca25baffe5463bdd6104360fcd9f6e32ba15','material_combiner')}
for name,(repo,sha,module) in legacy.items():
    try:
        url='https://codeload.github.com/'+repo+'/zip/'+sha
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'src.zip'
            with urllib.request.urlopen(url,timeout=90) as r:
                if urlparse(r.geturl()).scheme!='https':raise RuntimeError('non-HTTPS source')
                with p.open('wb') as f:shutil.copyfileobj(r,f)
            target=addons/module
            if target.exists():shutil.rmtree(target)
            target.mkdir()
            with zipfile.ZipFile(p) as z:
                for entry in z.infolist():
                    q=Path(entry.filename)
                    if len(q.parts)<2 or entry.is_dir():continue
                    rel=Path(*q.parts[1:])
                    if rel.is_absolute() or '..' in rel.parts or (entry.external_attr>>16)&0o170000==0o120000:raise RuntimeError('unsafe archive member')
                    dest=target/rel;dest.parent.mkdir(parents=True,exist_ok=True)
                    with z.open(entry) as r,dest.open('wb') as f:shutil.copyfileobj(r,f)
            if not (target/'__init__.py').is_file():raise RuntimeError('missing addon entrypoint')
            report['legacy'][name]={'staged':True,'module':module,'source':url,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
    except Exception as e:report['legacy'][name]={'staged':False,'error':str(e)}
    save()
