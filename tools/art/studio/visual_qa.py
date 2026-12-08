"""Actual browser GLB comparisons; no concept art, fixed camera, asset-specific pose."""
import base64, json, sys, threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image,ImageDraw
import numpy as np
from playwright.sync_api import sync_playwright
p=Path(sys.argv[1]).resolve();report={'variants':{},'actual_browser':True,'gameplay_deployed':False}
contract=json.loads((p/'asset-contract.json').read_text())
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(p)))
threading.Thread(target=server.serve_forever,daemon=True).start()
def metrics(a,b):
    a=np.asarray(a).astype(float)/255;b=np.asarray(b).astype(float)/255
    x=a[:,:,3]>.25;y=b[:,:,3]>.25;union=x|y
    if not union.any():raise RuntimeError('empty render')
    # Premultiplied pixel differences, no hidden RGB color in transparent pixels.
    a[:,:,:3]*=a[:,:,3:4];b[:,:,:3]*=b[:,:,3:4]
    return {'iou':float((x&y).sum()/union.sum()),'mae':float(abs(a-b)[union].mean())}
def capture(page,name,angle,res,clip=None,phase=0):
    import io
    raw=base64.b64decode(page.evaluate('a=>snapshot(...a)',[name,angle,res,clip,phase]))
    im=Image.open(io.BytesIO(raw)).convert('RGBA')
    if im.getbbox() is None:raise RuntimeError('empty GLB screenshot')
    return im
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('http://127.0.0.1:'+str(server.server_port)+'/review.html');page.wait_for_function('window.ready===true',timeout=90000)
        images={}
        cases=[(a,r,None,0) for a in range(0,360,45) for r in [56,256]]
        cases += [(45,128,c,.45) for c in contract['source']['clips']]
        for name in ['source','lossless','meshopt']:
            row=[];assert page.evaluate('n=>checkIndependent(n)',name),'skeleton clones not independent'
            for a,r,c,t in cases:
                key=(a,r,c,t);im=capture(page,name,a,r,c,t)
                if name=='source':images[key]=im
                else:row.append({'angle':a,'resolution':r,'clip':c,**metrics(images[key],im)})
                if a in [0,45,90,180] and r==256 and c is None:im.save(p/(name+'-'+str(a)+'.png'))
                if a==45 and r==56 and c is None:im.resize((224,224),Image.Resampling.NEAREST).save(p/(name+'-pixel.png'))
            passed=all(x['iou']>=.97 and x['mae']<=.025 for x in row)
            report['variants'][name]={'passed':passed,'independent_skeletons':True,'cases':row,'bytes':contract[name]['bytes']}
        report['browser_errors']=errors;browser.close()
        if errors:raise RuntimeError(str(errors))
        report['promotion_candidate']='lossless' if report['variants']['lossless']['passed'] else 'source'
        if report['variants']['meshopt']['passed'] and contract['meshopt']['bytes']<contract[report['promotion_candidate']]['bytes']:report['promotion_candidate']='meshopt'
        report['approval_required']=True
        # Comparison PNG of the actual rendered assets.
        sheet=Image.new('RGB',(1200,820),(26,35,44));draw=ImageDraw.Draw(sheet)
        for i,n in enumerate(['source','lossless','meshopt']):
            draw.text((14,12+i*270),n+' / '+str(contract[n]['bytes'])+' bytes',fill='white')
            for j,k in enumerate(['0','90','180','45','pixel']):
                im=Image.open(p/(n+'-'+k+'.png')).convert('RGBA').resize((224,224),Image.Resampling.NEAREST if k=='pixel' else Image.Resampling.LANCZOS)
                sheet.paste(im,(j*238+3,i*270+31),im)
        sheet.save(p/'studio-glb-comparison.png')
        assert report['variants']['lossless']['passed'],'Lossless candidate visual regression; retain source'
finally:
    server.shutdown();(p/'visual-report.json').write_text(json.dumps(report,indent=2))
