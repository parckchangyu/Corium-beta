"""Render actual adult-proportion native models for QA.
Preserve the original illustrated portraits and matching engraved tokens.
Elite UI art is never generated from the simplified field meshes.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageOps, ImageFilter, ImageChops, ImageFont
from io import BytesIO
import sys, json, base64, hashlib, math, shutil
import numpy as np

root,out=map(Path,sys.argv[1:3]);root=root.resolve();out.mkdir(parents=True,exist_ok=True)
asset=root/'assets/three';catalog=json.loads((asset/'unit-art-v1313.json').read_text())
units=catalog['units'];troopers=catalog['troopers'];by_id={u['id']:u for u in units+troopers}
portrait_dir=root/'territos/v17/portraits';compat_dir=root/'territos/v16/portraits';token_dir=root/'territos/v17/tokens'
for d in [portrait_dir,compat_dir,token_dir]:d.mkdir(parents=True,exist_ok=True)
# Keep the original high-quality artifact backs and material silhouettes.
backs={f:Image.open(token_dir/(f+'-back.webp')).convert('RGBA') for f in ('union','black_comet','astra')}
back_hashes={f:hashlib.sha256((token_dir/(f+'-back.webp')).read_bytes()).hexdigest() for f in backs}
source_root=Path('dist/territos/v17')
originals={u['id']:{kind:hashlib.sha256((source_root/kind/(u['id']+'.webp')).read_bytes()).hexdigest() for kind in ('portraits','tokens')} for u in units}
# Model bust uses the actual unit geometry, not a generated approximation.
comparison_js=asset/'_comparison-v1312.js';comparison_json=asset/'_comparison-v1312.json'
shutil.copyfile('dist/territos/v17/unit-art-v1312.js',comparison_js)
shutil.copyfile('source-assets/three/unit-art-v1312.json',comparison_json)
html=root/'_unit-art-build-preview.html'
html.write_text("""<!doctype html><meta charset="utf-8"><canvas id="preview"></canvas>
<script type="module">
import * as T from './assets/three/three.module.min.js';
import {loadMercerArt} from './assets/three/mercer-glb-v1314.js';
const catalog=await fetch('./assets/three/unit-art-v1313.json').then(r=>r.json());
const art=await loadMercerArt(T,catalog);
const {createUnitArt:previousFactory}=await import('./assets/three/_comparison-v1312.js');
const previousArt=previousFactory(T,await fetch('./assets/three/_comparison-v1312.json').then(r=>r.json()));
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#preview'),alpha:true,antialias:false,preserveDrawingBuffer:true});
renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0,0);renderer.setPixelRatio(1);renderer.setSize(192,192,false);
const scene=new T.Scene();
const cam=new T.OrthographicCamera(-1,1,1,-1,.01,20);
window.unitArtRender=(id,mode,old=false,angle=0)=>{
  const selected=old?previousArt:art,row=selected.instantiate(id,0),a=selected.asset(id);scene.add(row.g);
  row.outline.visible=false;row.cargo.visible=false;row.g.scale.setScalar(1);
  row.body.rotation.z=0;
  selected.animate(row,{serial:0,carry:0,mode:'to'},{moving:false},0,true,true);
  row.g.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(row.body,true),center=box.getCenter(new T.Vector3());
  let focus=center.clone(),half;
  if(mode==='bust'){
    const head=new T.Box3().setFromObject(row.head,true);
    focus.set(0,head.getCenter(new T.Vector3()).y-.21*a.u.design.height,.015);
    // Fit crown/antlers and shoulder silhouette, while intentionally cropping
    // lower legs. Shoulder, face and weapon remain the portrait's focal point.
    half=Math.max(.415*a.u.design.height,(head.max.y-focus.y)*1.16,a.u.faction==='astra'?.51*a.u.design.height:.44);
  }else{
    const size=box.getSize(new T.Vector3());half=Math.max(size.y*.64,Math.hypot(size.x,size.z)*.59,.47);
  }
  if(mode==='comparison'){focus.set(0,.595,.035);half=.74;}
  cam.left=cam.bottom=-half;cam.right=cam.top=half;const direction=new T.Vector3(1.43,mode==='bust'?.80:1.42,2.75).applyAxisAngle(new T.Vector3(0,1,0),angle);cam.position.copy(focus).add(direction);cam.lookAt(focus);cam.updateProjectionMatrix();
  renderer.render(scene,cam);
  const data=renderer.domElement.toDataURL('image/png').split(',')[1];
  selected.disposeRow?.(row);scene.remove(row.g);row.g.traverse(o=>{if(o.userData.ownMaterial)o.material.dispose()});
  return data;
};
window.unitArtInfo=()=>art.info();
window.mercerMotionQA=()=>{
  const a=art.instantiate('U01',0),b=art.instantiate('U01',1);
  const mesh=a.mercer.mesh,other=b.mercer.mesh;
  if(mesh.skeleton===other.skeleton||mesh.geometry!==other.geometry||mesh.material!==other.material)throw Error('Mercer instances');
  const evidence={};
  for(const name of art.mercer.clips){
    art.pose(a,name,0);a.g.updateMatrixWorld(true);const start=mesh.skeleton.bones.map(x=>x.quaternion.toArray()).flat();
    art.pose(a,name,name==='idle'?.6:name==='walk'?.15:name==='guard'?.12:name==='attack'?.19:name==='hit'?.08:.1);
    a.g.updateMatrixWorld(true);const end=mesh.skeleton.bones.map(x=>x.quaternion.toArray()).flat();
    if(!end.every(Number.isFinite)||!start.some((x,i)=>Math.abs(x-end[i])>1e-4))throw Error('Mercer motion '+name);
    const box=new T.Box3().setFromObject(a.body,true);if(!Number.isFinite(box.max.y)||box.max.y-box.min.y>1.5)throw Error('Mercer motion bounds '+name);
    evidence[name]=true;
  }
  for(const row of [a,b]){art.disposeRow(row);row.g.traverse(o=>{if(o.userData.ownMaterial)o.material.dispose()})}
  return evidence;
};window.unitArtReady=true;
</script>""",encoding='utf8')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def handle(self):
        try:super().handle()
        except (ConnectionResetError,BrokenPipeError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/_unit-art-build-preview.html'
report={'revision':catalog['revision'],'source':catalog['source'],'render':'actual Three.js native geometry','passed':False,'units':{},'troopers':{},'backs':back_hashes}
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def decode(data):
    im=Image.open(BytesIO(base64.b64decode(data))).convert('RGBA')
    assert im.size==(192,192) and im.getchannel('A').getbbox(), 'Empty actual render'
    mask=np.asarray(im.getchannel('A'))
    assert (mask>0).sum()>1500,'Too little visible geometry'
    return im
def palette(f):
    return {'union':((11,23,39),(48,102,132),(89,204,233)),
            'black_comet':((34,19,25),(116,52,44),(233,126,112)),
            'astra':((18,31,26),(64,111,70),(164,230,157))}[f]
def background(f,raw):
    low,high,key=palette(f)
    y,x=np.meshgrid(np.arange(192),np.arange(192),indexing='ij')
    t=np.clip(1-np.sqrt(((x-96)/122)**2+((y-74)/135)**2),0,1)
    t=np.floor(t*10)/10
    arr=(np.array(low)[None,None,:]*(1-t[...,None])+np.array(high)[None,None,:]*t[...,None]).astype(np.uint8)
    base=Image.fromarray(arr,'RGB').convert('RGBA');d=ImageDraw.Draw(base)
    # A restrained faction frame and small diagonal identity mark.
    d.line([(8,25),(8,9),(25,9)],fill=key,width=1)
    d.line([(167,182),(183,182),(183,166)],fill=key,width=1)
    mask=raw.getchannel('A')
    shadow=Image.new('RGBA',raw.size,(3,7,10,0));shadow.putalpha(mask.point(lambda p:int(p*.58)))
    base.alpha_composite(shadow,(2,3))
    base.alpha_composite(raw)
    return base.convert('RGB').resize((384,384),Image.Resampling.NEAREST)
def token_face(f,bust):
    # Re-use precisely the existing material back, flipped to the original
    # front orientation. Rendered relief is clipped to the existing inset.
    template=ImageOps.mirror(backs[f]).resize((448,448),Image.Resampling.LANCZOS)
    mask=Image.new('L',(448,448));md=ImageDraw.Draw(mask)
    if f=='union':
        shape=[(130,152),(162,150),(177,134),(181,114),(282,114),(317,146),(317,347),(280,380),(161,380),(130,349)]
        md.polygon(shape,fill=255);rect=(124,112,322,385);colors=('#162c3d','#8ba8b4','#d1e7e6')
    elif f=='black_comet':
        md.ellipse((92,91,357,357),fill=255);rect=(88,87,361,362);colors=('#40251b','#ae7440','#f1c88d')
    else:
        md.polygon([(224,76),(286,117),(330,160),(357,214),(343,267),(306,308),(224,345),(142,310),(103,267),(89,215),(119,162),(164,114)],fill=255)
        rect=(84,73,364,354);colors=('#183d29','#739d5e','#d8ecac')
    x0,y0,x1,y1=rect;w,h=x1-x0,y1-y0
    src=bust.resize((max(w,h),max(w,h)),Image.Resampling.NEAREST)
    # A relief-like material finish rather than a flat pasted photograph.
    lum=ImageOps.autocontrast(ImageOps.grayscale(src),cutoff=1)
    tinted=ImageOps.colorize(lum,colors[0],colors[2],mid=colors[1]).convert('RGBA')
    tinted.putalpha(src.getchannel('A'))
    relief=Image.new('RGBA',template.size)
    relief.alpha_composite(tinted,(x0-(src.width-w)//2,y0-(src.height-h)//2))
    alpha=ImageChops.multiply(relief.getchannel('A'),mask)
    relief.putalpha(alpha.point(lambda v:int(v*(.95 if f!='astra' else .90))))
    # Soft material rim underneath the actual hard pixel portrait.
    shadow=Image.new('RGBA',template.size,(8,9,7,0));shadow.putalpha(alpha.filter(ImageFilter.MaxFilter(3)).point(lambda v:int(v*.46)))
    template.alpha_composite(shadow,(1,2));template.alpha_composite(relief)
    return template
def contact_sheet(f,rows):
    # 4 x 5 full body + portrait/tokens; actual 3D render evidence.
    cw,ch=228,176;canvas=Image.new('RGB',(cw*4,ch*5+32),(15,23,30));d=ImageDraw.Draw(canvas)
    font=ImageFont.load_default();d.text((12,10),f.upper()+' / NATIVE MODEL + PORTRAIT + TOKEN',fill=(208,226,225),font=font)
    for j,(u,full,face,token) in enumerate(rows):
        x=(j%4)*cw;y=(j//4)*ch+32
        d.rectangle((x+3,y+2,x+cw-3,y+ch-3),fill=(24,35,42))
        bg=Image.new('RGBA',(112,112),(32,46,53,255));bg.alpha_composite(full.resize((112,112),Image.Resampling.NEAREST))
        canvas.paste(bg.convert('RGB'),(x+5,y+10))
        canvas.paste(face.resize((73,73),Image.Resampling.NEAREST),(x+133,y+8))
        tok=token.resize((75,75),Image.Resampling.LANCZOS)
        canvas.paste(tok,(x+132,y+85),tok)
        d.text((x+7,y+130),u['id']+' '+u['design']['weapon'],fill=(221,230,227),font=font)
        d.text((x+7,y+146),u['design']['gear'],fill=(149,174,178),font=font)
    canvas.save(out/('unit-art-'+f+'.png'))
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':512,'height':512},device_scale_factor=1)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url,wait_until='load');page.wait_for_function('()=>window.unitArtReady',timeout=60000)
        info=page.evaluate('()=>window.unitArtInfo()')
        report['mercerMotions']=page.evaluate('()=>window.mercerMotionQA()')
        assert len(info)==63 and len({r['signature'] for r in info})==63
        info_by={r['id']:r for r in info};
        assert all(info_by[uid]['signature']==sig for uid,sig in catalog['contract']['unchangedSignatures'].items())
        assert all(info_by[uid]['sculpt'] for uid in catalog['contract']['signaturePrototypeIDs'])
        report['unchangedModels']=len(catalog['contract']['unchangedSignatures']);report['signaturePilot']=catalog['contract']['signaturePrototypeIDs']
        sheets={f:[] for f in backs};troop_sheet=Image.new('RGB',(576,230),(18,30,36));td=ImageDraw.Draw(troop_sheet)
        for u in units+troopers:
            id=u['id'];f=u['faction'];entry=info_by[id]
            full=decode(page.evaluate('id=>window.unitArtRender(id,"full")',id))
            assert entry['revision']==catalog['revision'] and entry['weapon']==u['design']['weapon'] and entry['gear']==u['design']['gear']
            if id=='U01':
                assert entry['sourceSha256']=='cac8e01ca31020bdd33b852cf6199a493390ad72faf07a2ffb04790bfbedf17d' and entry['triangles']==18718 and entry['bones']==6 and entry['texture']==[1024,1024]
            else:
                assert 6.35<=entry['anatomy']['headUnits']<=6.9 and .42<=entry['anatomy']['legRatio']<=.44, id
            if id.startswith('T-'):
                bust=decode(page.evaluate('id=>window.unitArtRender(id,"bust")',id))
                face=background(f,bust)
                troop_path=asset/(id+'-portrait.webp');face.save(troop_path,'WEBP',lossless=True,method=5)
                j=len(report['troopers']);bg=Image.new('RGBA',(184,184),(25,44,51,255));bg.alpha_composite(full.resize((184,184),Image.Resampling.NEAREST));troop_sheet.paste(bg.convert('RGB'),(j*192+4,5));td.text((j*192+6,200),f.upper(),fill=(210,228,225))
                report['troopers'][id]={**entry,'portrait':str(troop_path.relative_to(root)),'portraitHash':digest(troop_path)}
                continue
            pp=portrait_dir/(id+'.webp');tp=token_dir/(id+'.webp')
            # Restore exactly the authored character art that v1.311 had replaced.
            pp.write_bytes((source_root/'portraits'/(id+'.webp')).read_bytes())
            tp.write_bytes((source_root/'tokens'/(id+'.webp')).read_bytes())
            (compat_dir/(id+'.webp')).write_bytes(pp.read_bytes())
            assert digest(pp)==originals[id]['portraits'] and digest(tp)==originals[id]['tokens']
            face=Image.open(pp).convert('RGB');token=Image.open(tp).convert('RGBA')
            assert face.size==(256,256) and token.size==(448,448),id
            report['units'][id]={**entry,'portrait':str(pp.relative_to(root)),'token':str(tp.relative_to(root)),'portraitHash':digest(pp),'tokenHash':digest(tp),'portraitStyle':'illustrated-original','tokenStyle':'original-portrait-relief'}
            sheets[f].append((u,full,face,token))
        for f,rows in sheets.items():assert len(rows)==20;contact_sheet(f,rows)
        troop_sheet.save(out/'unit-art-troopers.png')
        assert len(report['units'])==60 and len(report['troopers'])==3
        assert len({r['portraitHash'] for r in report['units'].values()})==60 and len({r['tokenHash'] for r in report['units'].values()})==60
        assert all(digest(token_dir/(f+'-back.webp'))==h for f,h in back_hashes.items())
        # Fixed scale, identical angle and native renderer before/after.
        # Preserve source illustration and artifact in the review sheet.
        pilot=[('U01','UNION / MERCER'),('B08','BLACK COMET / SEONGKKAL'),('A01','ASTRA / ARBANOK')]
        comparison=Image.new('RGB',(1152,650),(17,24,31));cd=ImageDraw.Draw(comparison)
        try:
            font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
            big=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
        except OSError:
            font=big=ImageFont.load_default()
        cd.text((18,12),'CORIUM / MERCER GLB PILOT   v1.314',font=big,fill=(230,235,239))
        for j,(uid,label) in enumerate(pilot):
            x=j*384
            cd.text((x+14,47),label,font=font,fill=(197,218,218))
            for k,(old,angle,caption) in enumerate([(True,0,'V1.312 / BEFORE'),(False,0,'V1.314 / PILOT'),(False,math.pi,'REBUILT / REAR'),(False,math.pi/2,'REBUILT / SIDE')]):
                raw=decode(page.evaluate('([id,old,angle])=>window.unitArtRender(id,"comparison",old,angle)',[uid,old,angle]))
                bg=Image.new('RGBA',(192,192),(38,48,54,255));bg.alpha_composite(raw)
                xx=x+(k%2)*192;yy=74+(k//2)*204
                comparison.paste(bg.convert('RGB'),(xx,yy));cd.text((xx+6,yy+174),caption,font=font,fill=(233,237,233))
            face=Image.open(portrait_dir/(uid+'.webp')).convert('RGB').resize((138,138),Image.Resampling.LANCZOS)
            token=Image.open(token_dir/(uid+'.webp')).convert('RGBA').resize((138,138),Image.Resampling.LANCZOS)
            comparison.paste(face,(x+38,500));comparison.paste(token,(x+208,500),token)
            cd.text((x+38,480),'ORIGINAL PORTRAIT',font=font,fill=(176,197,201))
            cd.text((x+208,480),'ORIGINAL TOKEN',font=font,fill=(176,197,201))
        comparison.save(out/'unit-reboot-comparison.png')
        assert not errors,errors
        browser.close()
    report['passed']=True
    target=asset/'unit-art-manifest-v1313.json';target.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    build_path=root/'three-build.json';build=json.loads(build_path.read_text());build['unitArtAssets']={'revision':catalog['revision'],'elites':60,'troopers':3,'portraits':60,'tokenFaces':60,'manifestHash':digest(target),'source':catalog['source'],'portraitStyle':'illustrated-original','tokenStyle':'original-portrait-relief','signaturePilot':report['signaturePilot'],'unchangedModels':report['unchangedModels']};build_path.write_text(json.dumps(build,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print('Native art render complete:',len(report['units']),'elite model/portrait/token links and',len(report['troopers']),'troopers')
finally:
    server.shutdown();html.unlink(missing_ok=True);comparison_js.unlink(missing_ok=True);comparison_json.unlink(missing_ok=True)
    (out/'unit-art-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
