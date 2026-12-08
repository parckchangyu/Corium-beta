import json,sys,base64,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).parent.parent/'studio'));from inspect_glb import info
p=Path(sys.argv[1]).resolve();names=['artlist','candidate','optimized']
report={'glb':{n:info(p/(n+'.glb')) for n in names},'render':'actual Three.js WebGL','approved':False}
assert report['glb']['candidate']['triangles']>1000
assert report['glb']['candidate']['triangles']==report['glb']['optimized']['triangles']
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(p)));threading.Thread(target=s.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        page=b.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)))
        page.goto('http://127.0.0.1:'+str(s.server_port)+'/v3-review.html');page.wait_for_function('window.ready===true',timeout=90000);report['models']=page.evaluate('modelInfo')
        def get(n,a,res,face=False):
            im=Image.open(BytesIO(base64.b64decode(page.evaluate('x=>snapshot(...x)',[n,a,res,face])))).convert('RGBA')
            assert im.getbbox(),(n,a);return im
        records=[]
        for a in range(0,360,45):
            for n in names:get(n,a,256).save(p/(n+'-'+str(a)+'.png'))
            for res in [56,256]:
                x=np.asarray(get('candidate',a,res)).astype(float)/255;y=np.asarray(get('optimized',a,res)).astype(float)/255
                m=x[:,:,3]>.25;n=y[:,:,3]>.25;u=m|n;assert u.any()
                x[:,:,:3]*=x[:,:,3:4];y[:,:,:3]*=y[:,:,3:4];records.append({'angle':a,'res':res,'iou':float((m&n).sum()/u.sum()),'mae':float(abs(x-y)[u].mean())})
        for n in names:
            get(n,45,56).resize((224,224),Image.Resampling.NEAREST).save(p/(n+'-pixel.png'));get(n,0,384,True).save(p/(n+'-face.png'))
        report['compression_cases']=records;report['compression_pass']=all(x['iou']>=.97 and x['mae']<=.025 for x in records);report['browser_errors']=err;assert not err;b.close()
    font=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
    im=Image.new('RGB',(1280,820),(25,34,43));d=ImageDraw.Draw(im);d.text((20,15),'CORIUM U01 | Actual GLB: Artlist vs MPFB Blender V3',font=font(23),fill='white')
    for row,(n,label) in enumerate([('artlist','A / Artlist'),('candidate','B / Blender V3')]):
        y=55+row*259;d.text((20,y),label+' / '+str(report['glb'][n]['triangles'])+' triangles',font=font(17),fill='white')
        for j,k in enumerate(['0','90','180','45','pixel']):
            a=Image.open(p/(n+'-'+k+'.png')).convert('RGBA').resize((232,232),Image.Resampling.NEAREST if k=='pixel' else Image.Resampling.LANCZOS);im.paste(a,(15+j*250,y+24),a)
    for i,n in enumerate(['artlist','candidate']):
        a=Image.open(p/(n+'-face.png')).convert('RGBA').resize((205,205));d.text((25+i*460,585),n+' face',font=font(16),fill='white');im.paste(a,(165+i*460,600),a)
    im.save(p/'Mercer-V3-AB.png');report['render_pass']=True
finally:
    s.shutdown();(p/'webgl-report.json').write_text(json.dumps(report,indent=2))
