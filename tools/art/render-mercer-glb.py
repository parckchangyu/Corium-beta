"""Render the actual generated GLB, unmodified, in pinned Three.js r180.
Static preview only; no game integration or fake geometry fallback.
"""
from pathlib import Path
from io import BytesIO
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from PIL import Image,ImageDraw,ImageFont,ImageStat
from playwright.sync_api import sync_playwright
import sys, json, base64, shutil
out,pkg,preview=map(lambda p:Path(p).resolve(),sys.argv[1:4])
report_path=out/'live-generation-report.json'
report=json.loads(report_path.read_text())
assert report['actualGLBGenerated'] and (out/'U01-mercer.glb').is_file()
preview.mkdir(parents=True,exist_ok=False)
shutil.copyfile(out/'U01-mercer.glb',preview/'U01-mercer.glb')
shutil.copytree(pkg/'build',preview/'three/build')
shutil.copytree(pkg/'examples/jsm',preview/'three/addons')
(preview/'index.html').write_text("""<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"./three/build/three.module.js","three/addons/":"./three/addons/"}}</script>
<body style="margin:0;background:#18232d"><canvas></canvas>
<script type="module">
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
renderer.setSize(512,512,false);
const scene=new T.Scene();scene.background=new T.Color(0x18232d);
scene.add(new T.HemisphereLight(0xfff0dc,0x72899c,2.1));
const key=new T.DirectionalLight(0xfff3e0,2.25);key.position.set(-3,5,4);scene.add(key);
const rim=new T.DirectionalLight(0x9ed4fb,1.0);rim.position.set(3,2,-3);scene.add(rim);
const draco=new DRACOLoader().setDecoderPath('./three/addons/libs/draco/');
const ktx=new KTX2Loader().setTranscoderPath('./three/addons/libs/basis/').detectSupport(renderer);
const loader=new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
const gltf=await loader.loadAsync('./U01-mercer.glb');
const model=gltf.scene,group=new T.Group();group.add(model);scene.add(group);
model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model,true),center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
if(!Number.isFinite(size.y)||size.y<1e-6)throw Error('Invalid generated geometry bounds');
const scale=1/Math.max(size.x,size.y,size.z);model.position.sub(center);group.scale.setScalar(scale);
const camera=new T.OrthographicCamera(-.66,.66,.66,-.66,.01,20);
let meshes=0,triangles=0,skinned=0;model.traverse(o=>{if(o.isMesh){meshes++;if(o.isSkinnedMesh)skinned++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});
window.inspectGLB={size:size.toArray(),meshes,triangles,skinned,clips:gltf.animations.length,revision:T.REVISION};
window.capture=(angle,elevation,pixels)=>{
 renderer.setSize(pixels,pixels,false);
 camera.position.set(4*Math.sin(angle)*Math.cos(elevation),4*Math.sin(elevation),4*Math.cos(angle)*Math.cos(elevation));camera.lookAt(0,0,0);camera.updateProjectionMatrix();
 renderer.render(scene,camera);
 return renderer.domElement.toDataURL('image/png').split(',')[1];
};
window.ready=true;
</script>""",encoding='utf8')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(preview)))
Thread(target=server.serve_forever,daemon=True).start()
frames=[]
def decode(raw,pixels):
    im=Image.open(BytesIO(base64.b64decode(raw))).convert('RGB')
    assert im.size==(pixels,pixels)
    assert max(ImageStat.Stat(im).stddev)>8,'blank mesh render'
    return im
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':512,'height':512})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='load',timeout=90000)
        page.wait_for_function('()=>window.ready===true',timeout=60000)
        report['threeInspection']=page.evaluate('()=>window.inspectGLB')
        for name,angle,el,pixels in [('front',0,.15,512),('quarter',.785,.45,512),('side',1.571,.10,512),('back',3.142,.15,512),('pixel-quarter',.785,.55,112),('pixel-back',3.927,.55,112)]:
            im=decode(page.evaluate('args=>window.capture(...args)',[angle,el,pixels]),pixels)
            im.save(out/('mesh-'+name+'.png'))
            frames.append(name)
        assert not errors,errors
        browser.close()
    sheet=Image.new('RGB',(1260,855),(21,30,39));d=ImageDraw.Draw(sheet)
    try:
        title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',23)
        small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
    except OSError:title=small=ImageFont.load_default()
    d.text((18,12),'CORIUM / MERCER - IMAGE-TO-3D STATIC PROXY',font=title,fill=(220,232,239))
    for j,(file,label) in enumerate([('references/U01-portrait.png','ORIGINAL PORTRAIT'),('references/U01-mercer.png','ORIGINAL FULL-BODY ART'),('mesh-quarter.png','ACTUAL TRELLIS / QUARTER'),('mesh-side.png','ACTUAL TRELLIS / SIDE'),('mesh-back.png','ACTUAL TRELLIS / BACK'),('mesh-pixel-quarter.png','112 PX PIXEL RENDER')]):
        x=12+(j%3)*420;y=54+(j//3)*400
        d.rectangle((x,y,x+408,y+391),fill=(28,41,50))
        im=Image.open(out/file).convert('RGBA');im.thumbnail((354,354),Image.Resampling.LANCZOS)
        if 'pixel-' in file:im=im.resize((336,336),Image.Resampling.NEAREST)
        sheet.paste(im,(x+(408-im.width)//2,y+9+(354-im.height)//2),im)
        d.text((x+12,y+366),label,font=small,fill=(220,230,235))
    sheet.save(out/'mercer-image-to-3d-review.png')
    report['webglValidated']=True;report['frames']=frames
except Exception as e:
    report['webglValidated']=False;report['renderFailure']=str(e)
    raise
finally:
    server.shutdown();report_path.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
