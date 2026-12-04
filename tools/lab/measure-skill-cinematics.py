"""Replay the same burst on four real maps. Sample frame intervals and draw calls separately."""
import argparse
import json
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument("player",type=Path)
p.add_argument("results",type=Path)
p.add_argument("--engine",default="chromium",choices=["chromium","webkit"])
p.add_argument("--full-roster",action="store_true",help="Deploy the maximum troops on both sides alongside the six field elites")
args=p.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=args.player))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=getattr(pw,args.engine).launch(executable_path="/usr/bin/chromium" if args.engine=="chromium" else None)
    page=b.new_page(viewport={"width":844,"height":390},has_touch=True,is_mobile=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.locator("#homeStart").tap()
    data=[]
    for stage in (1,7,13,20):
        page.evaluate("""async n=>{mute=true;resize();frame=()=>{};stage=n;start({skillSides:[],environmentSeed:13});tick=()=>{};
          state.captains=['U13','A10','B14','A05','B08','U02'].map((id,i)=>makeCaptain(id,i%2,2+i%3,2+Math.floor(i/3)*2));
          state.phase='action';state.time=1;state.elapsed=2;
          await Promise.all(state.captains.map(u=>EliteMotion.preload(FactionRegistry.get(u.faction).visuals.rig).decode()));
          if(typeof SignatureFX!=='undefined')await SignatureFX.ready();
          window.castSet=()=>{const c=state.captains,t=c[1];
            for (const [id,i,phase] of [['SU01',0,'impact'],['FA02',1,'release'],['FB02',2,'impact'],['SA01',3,'release'],['C07',5,'release']]){
              const s=SeasonActives.entries.get(id).rule;SeasonActives.feedback(c[i],t,s,phase);
              if(id==='FA02')state.zones=[{source:c[i],s,x:4,y:4,effect:'wall',until:state.elapsed+s.duration}];
            }}; }""",stage)
        if args.full_roster:
            page.evaluate("""()=>{for(const side of [0,1]){
              state.upgrades[side][2]=state.economy.capacity.length-1;
              while(activeTroops(side).length<troopCapacity(side))spawnTrooper(side);
              activeTroops(side).forEach((u,i)=>{u.x=1+(i%6);u.y=1+(Math.floor(i/6)+side*3)%6})}}""")
        for orbit in (False,True):
            result=page.evaluate("""async orbit=>{
              const dt=[],draw=[],input=[],base=state.elapsed;let last,pressed;
              const mark=()=>{pressed=performance.now()};
              canvasForInput().addEventListener('renderinput',mark);
              function canvasForInput(){return ctx.canvas}
              for(let i=0;i<87;i++){
                const now=await new Promise(requestAnimationFrame);state.elapsed=base+i/60;state.time=1+i/60;
                if(i%27===0)castSet();
                if(i%12===3)canvasForInput().dispatchEvent(new Event('renderinput'));state.skillCues=state.skillCues.filter(c=>state.elapsed-c.at<1.5);
                if(typeof SignatureFX!=='undefined')SignatureFX.clock(state);
                state.voyages[0]=orbit?{from:0,delta:1,at:base}:null;
                const before=performance.now();TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false);
                if(i>=15){dt.push(now-last);draw.push(performance.now()-before)}if(pressed!=null){input.push(performance.now()-pressed);pressed=null}last=now;
              }
              const pct=(a,n)=>+a.slice().sort((a,b)=>a-b)[Math.ceil(n*a.length)-1].toFixed(2);
              canvasForInput().removeEventListener('renderinput',mark);
              const worst=dt.slice().sort((a,b)=>b-a).slice(0,Math.ceil(dt.length*.01));
              return {heapBytes:performance.memory?.usedJSHeapSize??null,syntheticInputToDrawP95Ms:pct(input,.95),
                p99FrameMs:pct(dt,.99),low1Fps:+(1000*worst.length/worst.reduce((a,b)=>a+b)).toFixed(1),fps:+(1000*dt.length/dt.reduce((a,b)=>a+b,0)).toFixed(1),p95FrameMs:pct(dt,.95),p95DrawMs:pct(draw,.95),over33ms:dt.filter(x=>x>33.5).length};
            }""",orbit)
            data.append(dict(stage=stage,orbit=orbit,**result))
    assert not errors,errors
    args.results.write_text(json.dumps({"engine":args.engine,"version":b.version,"viewport":"844x390 DPR1","fullRoster":args.full_roster,"measuredFramesPerScene":72,"scenes":data},indent=2)+"\n")
    b.close()
server.shutdown()
