"""Bake runtime geometry to lossless atlases without a live service or paid API."""
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from io import BytesIO
import argparse,base64,json
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]/'dist'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def decode(data):return Image.open(BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')
def berth_sheet():
    folder=ROOT/'territos/v17/figures'
    source=(folder/'hulls.js').read_text()
    views=json.loads(source.removeprefix('const HullViews=').rstrip(';\n'))
    poster=Image.new('RGBA',(4*312,3*214))
    for row,faction in enumerate(('union','black_comet','astra')):
        with Image.open(folder/(faction+'-hulls.webp')) as atlas:
            for col,heading in enumerate((8,24,40,56)):
                x,y,w,h,ox,oy=views[faction][heading]
                poster.paste(atlas.crop((x,y,x+w,y+h)),(col*312+ox,row*214+oy))
    poster.save(folder/'berths.webp',lossless=True,method=3)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('subject',choices=['hulls','crew','berths']);parser.add_argument('--chromium',default='/usr/bin/chromium')
    args=parser.parse_args()
    if args.subject=='berths':
        berth_sheet()
        return
    srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=args.chromium)
            page=browser.new_page();page.goto(f'http://127.0.0.1:{srv.server_port}/')
            hulls={}
            for faction in ('union','black_comet','astra'):
                if args.subject=='hulls':
                    views=[];rows=[];x=y=rowh=0;width=1024
                    for i in range(64):
                        im=decode(page.evaluate('([id,i])=>ShipArt.bakeHeading(id,i).toDataURL()',[faction,i]))
                        l,t,r,b=im.getbbox();crop=im.crop((l,t,r,b));w,h=crop.size
                        if x+w+1>width:y+=rowh+1;x=rowh=0
                        views.append([x,y,w,h,l,t]);rows.append((crop,(x,y)))
                        x+=w+1;rowh=max(h,rowh)
                    atlas=Image.new('RGBA',(width,y+rowh))
                    for im,position in rows:atlas.paste(im,position)
                    atlas.save(ROOT/'territos/v17/figures'/(faction+'-hulls.webp'),lossless=True,method=3)
                    hulls[faction]=views
                else:
                    for variant in range(7):
                        data=page.evaluate('([id,v])=>FigureArt.crewAtlas(id,v).toDataURL()',[faction,variant])
                        decode(data).save(ROOT/'territos/v17/figures'/f'{faction}-crew-{variant}.webp',lossless=True,method=3)
            if hulls:
                (ROOT/'territos/v17/figures/hulls.js').write_text('const HullViews='+json.dumps(hulls,separators=(',',':'))+';\n')
                berth_sheet()
            browser.close()
    finally:srv.shutdown()
if __name__=='__main__':main()
