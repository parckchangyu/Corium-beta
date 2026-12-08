import sys, json, threading, base64
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from playwright.sync_api import sync_playwright
p=Path(sys.argv[1]).resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(p)));threading.Thread(target=s.serve_forever,daemon=True).start()
report={'render':'actual Three.js 0.180.0 WebGL','approved':False,'deployed':False}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)))
        page.goto('http://127.0.0.1:'+str(s.server_port)+'/intake-review.html');page.wait_for_function('window.ready===true',timeout=90000)
        info=page.evaluate('window.modelInfo');report['models']=info
        assert abs(info['normalized']['height']-1.05)<1e-5 and abs(info['normalized']['min'][1])<1e-5
        def get(n,a,res,face=False,polish=True):
            im=Image.open(BytesIO(base64.b64decode(page.evaluate('x=>render(...x)',[n,a,res,face,polish])))).convert('RGBA')
            assert im.getbbox(),(n,a);return im
        cases=[]
        for a in range(0,360,45):
            for res in [56,256]:
                x=np.asarray(get('source',a,res)).astype(float)/255;y=np.asarray(get('normalized',a,res)).astype(float)/255
                m=x[:,:,3]>.25;n=y[:,:,3]>.25;u=m|n;assert u.any()
                cases.append({'angle':a,'resolution':res,'iou':float((m&n).sum()/u.sum()),'mae':float(abs(x-y)[u].mean())})
            get('normalized',a,384).save(p/f'U01-{a:03}.png')
        report['normalization_parity']=cases;report['parity_pass']=all(x['iou']>=.995 and x['mae']<=.005 for x in cases)
        for n in ['previous','normalized']:
            for a in [0,45,90,180,270]:get(n,a,256).save(p/f'{n}-{a}.png')
            get(n,45,56).resize((224,224),Image.Resampling.NEAREST).save(p/f'{n}-pixel.png')
        get('normalized',0,512,True).save(p/'U01-face.png')
        get('normalized',45,384,False,False).save(p/'U01-unadjusted-material.png')
        report['browser_errors']=err;assert not err;browser.close()
    im=Image.new('RGB',(1480,660),(27,36,45));d=ImageDraw.Draw(im)
    font=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
    d.text((15,12),'CORIUM U01 | uploaded Tripo miniature / actual GLB',font=font(24),fill='white')
    for i,(n,label) in enumerate([('previous','Current beta Mercer'),('normalized','New Artlist candidate (static)')]):
        y=52+i*296;d.text((16,y),label,font=font(18),fill=(222,231,238))
        for k,v in enumerate(['0','45','90','180','270','pixel']):
            a=Image.open(p/f'{n}-{v}.png').convert('RGBA').resize((232,232),Image.Resampling.NEAREST if v=='pixel' else Image.Resampling.LANCZOS);x=6+k*245;im.paste(a,(x,y+29),a);d.text((x+10,y+263),v,font=font(13),fill=(170,190,210))
    im.save(p/'U01-intake-comparison.png');report['render_pass']=True
    assert report['parity_pass'],'Normalization visual regression'
finally:
    s.shutdown();(p/'render-report.json').write_text(json.dumps(report,indent=2))
