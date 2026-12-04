"""Capture identical real 8x8 casts at default landscape zoom and measure their drawn footprints."""
import argparse, base64, json
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('build',type=Path)
parser.add_argument('out',type=Path)
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.build))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport={'width':844,'height':390},device_scale_factor=1,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.locator('#homeStart').tap()
    page.evaluate("frame=()=>{};mute=true")
    ids=page.evaluate("[...SeasonActives.entries.keys()]")
    cases=[(id,0) for id in ids]+([('C09',i) for i in range(1,4)] if 'C09' in ids else [])
    sizes={}
    for id,direction in cases:
        capture=id in ('C01','FA02','FB02','SU01','C09')
        key=id if id!='C09' else f'{id}-{direction}'
        path=args.out/key
        if capture:path.mkdir(exist_ok=True)
        page.evaluate("""async ([id,index])=>{
          stage={FA02:11,SU01:16,FB02:6}[id]||1;start({skillSides:[],environmentSeed:31});resize();
          state.phase='action';state.elapsed=2;state.time=0;state.mines=state.mines.filter(([x,y])=>x<2||x>6||y<2||y>5);
          state.obstacles=state.obstacles.filter(([x,y])=>x<2||x>6||y<2||y>5);
          state.troops=[];const def=SeasonActives.entries.get(id).rule,holder=UNITS.find(u=>u.activeSkills.includes(id));
          const u=makeCaptain(holder.id,0,3,4),t=makeCaptain('B04',1,def.effect==='pull'?5:4,4),ally=makeCaptain('U06',0,3,3);
          if(id==='C09'){t.x=6;ally.x=2;ally.y=2}
          state.captains=[u,t,ally];ally.curhp*=.4;u.curhp*=.7;
          const pt=(x,y)=>({x,y});const tile=id==='C09'?neighbors(u.x,u.y)[index]:pt(4,3);
          if(def.effect==='dash')tile.y=4,t.y=3; if(def.effect==='trap')t.y=5;
          const target={tile,area:def.effect==='grove'?ally:t,self:u,ally,enemy:t}[def.target];
          const begin=state.elapsed;let used=false;window.fieldBox={width:0,height:0,peakPixels:0};
          const off=document.createElement('canvas');off.width=W;off.height=H;const ink=off.getContext('2d',{willReadFrequently:true});
          await Promise.all(state.captains.map(v=>EliteMotion.preload(FactionRegistry.get(v.faction).visuals.rig).decode()));
          await SignatureFX.ready();TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false);
          window.fieldFrame=(n,capture)=>{
            const age=n/20;state.elapsed=begin+age;state.time=age;
            if(!used&&age>=.4){used=FieldAbilities.request(0,u,target,id);if(!used)throw Error('Fixture target '+id)}
            const hits=[];FieldAbilities.flush(hits);SeasonActives.tickZones(hits);
            if(def.effect==='trap'&&n===31){t.x=tile.x;t.y=tile.y}
            if(n===34&&['shield','cover'].includes(def.effect))queueHit(hits,t,def.effect==='cover'?u:ally,70,'shot');
            settleHits(hits);
            const e=viewEnv();e.time=state.elapsed;
            ink.clearRect(0,0,W,H);const objects=[];
            SignatureFX.field(ink,e,state,state.elapsed,objects);
            // Exclude full-field lighting and floor markings while retaining physical installed objects.
            ink.clearRect(0,0,W,H);for(const obj of objects)obj.draw();
            for(const v of state.captains)SignatureFX.statusArt(ink,e,v,state.elapsed,e.point(v.x,v.y),false);
            SignatureFX.drawEvents(ink,e,state,state.elapsed);
            const rgba=ink.getImageData(0,0,W,H).data;
            let x0=W,y0=H,x1=-1,y1=-1,area=0;
            for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2)if(rgba[(y*W+x)*4+3]>=40){x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);area+=4}
            if(area>fieldBox.peakPixels)Object.assign(fieldBox,{width:x1-x0+2,height:y1-y0+2,peakPixels:area});
            if(!capture)return;
            TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false);
            return ctx.canvas.toDataURL('image/jpeg',.90).split(',')[1];
          }
        }""",[id,direction])
        page.wait_for_function('DistrictArt.ready(stage)')
        for n in range(0,80,8):
            images=page.evaluate("([n,capture])=>Array.from({length:8},(_,i)=>fieldFrame(n+i,capture))",[n,capture])
            if capture:
                for i,image in enumerate(images):(path/f'{n+i:03}.jpg').write_bytes(base64.b64decode(image))
        sizes[key]=page.evaluate('fieldBox')
        (args.out/'sizes.json').write_text(json.dumps(sizes,indent=2)+'\n')
    assert not errors,errors
    browser.close()
server.shutdown()
