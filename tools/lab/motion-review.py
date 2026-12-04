"""Replay matching coastal scenes from two dist directories. Run each browser separately for timing."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

# The review fixture supplies inputs and visual time to the real field renderer.
# It is never loaded by a player's browser. No review state is saved or sent to LAB.
SETUP="""()=>{
  resize();frame=()=>{};window.originalTick=tick;tick=()=>{};
  const units=['U01','B03','A01','U09','B07','A11'];
  state.captains=units.map((id,i)=>makeCaptain(id,i%2,2+i%3,2+Math.floor(i/3)*3));
  state.upgrades[0][2]=state.upgrades[1][2]=9;
  for(let i=0;i<29;i++)for(const side of [0,1])spawnTrooper(side);
  for(const [i,t] of state.troops.entries()){
    if(i%4===0){const [x,y]=state.mines[t.mine];Object.assign(t,{x:x+1,y,mode:'mining',workRate:1})}
    else{t.carry=i%3===0?10:0;t.x=1+i%6;t.y=i%8;t.ix=t.x-.6;t.iy=t.y}
  }
  state.phase='action';state.time=4;state.elapsed=1;
  window.paintReview=(time,orbit)=>{
    state.elapsed=time;state.time=4+time;
    for(const [i,t] of state.troops.entries()){if(t.mode==='mining')t.progress=time%5;else t.stepAt=time-(time+i*.043)%.72}
    for(const [i,c] of state.captains.entries()){
      c.strike={at:time-(time+i*.17)%1.1,tx:c.x+1,ty:c.y,duration:.26,melee:c.attack_type==='근접'};
    }
    state.site[0]=orbit?1:0;state.voyages=orbit?[{from:0,delta:1,at:time-(time%1.2)},null]:[];
    cam.paintedAt=time;TerritosWorld.render(ctx,W,H,state,1,cam,time,false);
  };
}"""
BENCH="""async orbit=>{
 let last,frames=[],costs=[];const start=performance.now();
 for(let i=0;i<150;i++){
  const now=await new Promise(requestAnimationFrame);
  const t=2+(now-start)/1000,before=performance.now();paintReview(t,orbit);
  if(i>=30){frames.push(now-last);costs.push(performance.now()-before)}last=now;
 }
 const percentile=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*p)-1];
 return {frames:frames.length,fps:Math.round(10000/(frames.reduce((x,y)=>x+y,0)/frames.length))/10,
  frameP95ms:+percentile(frames,.95).toFixed(2),over33ms:frames.filter(t=>t>33.5).length,
  drawP95ms:+percentile(costs,.95).toFixed(2)};
}"""
TRACK_IMAGES=r"""(() => {
  const original=window.Image, refs=[];
  window.Image=new Proxy(original,{construct(type,args){
    const image=Reflect.construct(type,args);refs.push(new WeakRef(image));return image;
  }});
  window.motionMemory=()=>{
    const sheets=refs.map(ref=>ref.deref()).filter(im=>im?.naturalWidth&&/-(rig|crew-\d|hulls)\.webp/.test(im.src));
    const pixels=sheets.reduce((n,im)=>n+im.naturalWidth*im.naturalHeight,0);
    return {liveSheets:sheets.length,decodedSheetMiB:+(pixels*4/1048576).toFixed(2)};
  };
})()"""
AUDIO_STRESS="""async()=>{
  mute=false;await FieldSound.unlock();await new Promise(r=>setTimeout(r,400));FieldSound.silence();
  const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop,active=new Set();
  let peak=0,started=0;
  proto.start=function(...args){
    if(this.buffer?.duration>4){active.add(this);peak=Math.max(peak,active.size);started++;
      this.addEventListener('ended',()=>active.delete(this),{once:true});}
    return start.apply(this,args);
  };
  proto.stop=function(...args){if(!args[0])active.delete(this);return stop.apply(this,args)};
  try{
    for(let i=0;i<10;i++){
      for(const cue of ['rifle','hit','landing','thrust','step','boarding','departure','docking','pickup','haul','mineHit','deposit','select'])FieldSound.play(cue);
      await new Promise(r=>setTimeout(r,75));
    }
    await new Promise(r=>setTimeout(r,1400));
    return {sampledCues:started,peak,activeAfter:active.size};
  }finally{proto.start=start;proto.stop=stop}
}"""
def resources(page,context):
    cdp=context.new_cdp_session(page)
    cdp.send('Performance.enable')
    def sample():
        cdp.send('HeapProfiler.collectGarbage')
        stats=page.evaluate('motionMemory()')
        metrics=cdp.send('Performance.getMetrics')['metrics']
        heap=next(m['value'] for m in metrics if m['name']=='JSHeapUsedSize')
        return dict(stats,jsHeapMiB=round(heap/1048576,2))
    first=sample()
    for circuit in range(6):
        page.evaluate('n=>{for(let i=0;i<60;i++)paintReview(n*1.2+i*.02,true)}',circuit+3)
    return {'afterWarmup':first,'afterSixOrbits':sample(),'audio':page.evaluate(AUDIO_STRESS)}

def review(browser,folder,capture,rate,measure_resources,dpr,formation=False):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(folder)))
    Thread(target=server.serve_forever,daemon=True).start()
    context=browser.new_context(viewport={'width':844,'height':390},device_scale_factor=dpr,has_touch=True)
    if measure_resources:context.add_init_script(TRACK_IMAGES)
    page=context.new_page();errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.locator('#homeStart').tap()
        page.wait_for_timeout(500)
        preview=page.evaluate("""async()=>{
          const render=TerritosWorld.render,times=[];
          TerritosWorld.render=(...args)=>{times.push(performance.now());return render(...args)};
          try{await new Promise(r=>setTimeout(r,1800))}finally{TerritosWorld.render=render}
          return Math.round((times.length-1)*10000/(times.at(-1)-times[0]))/10;
        }""")
        page.locator('#go').tap()
        page.evaluate(SETUP)
        if formation:
            page.evaluate('''() => {
              state.captains=['U01','A01','U09','A02','U03','A03'].map((id,i)=>
                makeCaptain(id,i%2,2+Math.floor(i/2),i%2?5:3));
              if(typeof FieldAbilities!=='undefined')for(const c of state.captains)FieldAbilities.emit('formation',c);
              if(state.captains.length!==6||state.troops.length!==64)throw Error('Incomplete stress fixture');
            }''')
        # Warm the same sequence before measuring; static camera and relocation are separate measurements.
        page.evaluate('()=>{for(let i=0;i<36;i++)paintReview(2+i/30,false)}')
        page.wait_for_timeout(350)
        result={name:page.evaluate(BENCH,orbit) for name,orbit in [('field',False),('orbit',True)]}
        result['previewFps']=preview
        if measure_resources:result['resources']=resources(page,context)
        if capture:
            capture.mkdir(parents=True,exist_ok=True)
            # Time samples are independent of screenshot latency. 30fps review at 1x or 0.25x.
            for i in range(round(1.5*30/rate)):
                page.evaluate('t=>paintReview(t,true)',i*rate/30)
                page.locator('#stage').screenshot(path=capture/f'{i:04d}.png')
        if errors:raise RuntimeError(errors)
        return result
    finally:context.close();server.shutdown()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',type=Path);p.add_argument('--after',type=Path,default=ROOT/'dist')
    p.add_argument('--engine',choices=['chromium','webkit'],default='chromium');p.add_argument('--executable')
    p.add_argument('--formation',action='store_true',help='Benchmark six deployed elites with a Union formation and 64 crew')
    p.add_argument('--resources',action='store_true',help='Chromium only: decoded motion sheets, collected JS heap and local audio voice burst')
    p.add_argument('--dpr',type=float,default=1,help='Emulated device pixel ratio')
    p.add_argument('--capture',type=Path);p.add_argument('--rate',type=float,choices=[.25,1],default=1)
    args=p.parse_args()
    if args.resources and args.engine!='chromium':p.error('--resources requires Chromium')
    with sync_playwright() as pw:
        b=getattr(pw,args.engine).launch(executable_path=args.executable)
        for label,folder in [('before',args.before),('after',args.after)]:
            if folder:print(json.dumps({label:review(b,folder,args.capture/label if args.capture else None,args.rate,args.resources,args.dpr,args.formation)}),flush=True)
        b.close()
