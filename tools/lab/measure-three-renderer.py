"""Same-runner WebGL comparison: fixed scene and camera, unchanged rendering quality.
SwiftShader results describe this CI host, not iPhone GPU performance or battery life.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import sys, json, subprocess, re, statistics
root,out=map(Path,sys.argv[1:3]);base=sys.argv[3]
assert re.fullmatch(r"[a-f0-9]{40}",base)
out.mkdir(parents=True,exist_ok=True)
old_source=subprocess.check_output(["git","show",base+":dist/territos/v17/three-renderer.js"])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root.resolve())))
Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
report={"baseline":base,"passed":False,"scope":"Chromium SwiftShader, same machine, fixed coastal scene; CPU wall time includes explicit WebGL completion, not physical device FPS or GPU memory bytes.","runs":{}}
PROBE=r"""async()=> {
  const t=4.25;
  const units=['U01','B08','A01'].map((id,j)=>({...unitById(id),x:2+j,y:4,side:j===1?1:0,live:true,curhp:unitById(id).hp,route:[],order:{to:{x:2+j,y:5}},anim:0}));
  const sc={...state,elapsed:t,phase:'command',teams:['union','black_comet'],site:[0,2],voyages:[],captains:units,troops:[],
    skillCues:[],passiveCues:[],fallen:[],zones:[],damageCues:new Map(),deliveryCues:[],hullHits:[null,null]};
  const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:99999;background:#163e50;pointer-events:none';document.body.append(host);
  const cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%';host.append(cv);
  const render=(w=844,dx=0,zoom=1.42)=>{
    const e=TerritosWorld.tacticalView(TerritosWorld.envFor(w,390,sc,1,false,{zoom,dx,dy:0},t));
    if(!CoriumThree.begin(cv,w,390,1,e,sc,t,true,[]))throw Error('Fixed native scene failed');
    const expected=e.plane(3,3),actual=CoriumThree.projected(3,3,0);
    if(Math.hypot(expected.x-actual.x,expected.y-actual.y)>.001)throw Error('Camera projection drift');
  };
  const before=CoriumThree.diagnostics?.()||null;
  render();
  const canvas=host.querySelector('.corium-three-world'),gl=canvas.getContext('webgl2');
  if(!gl)throw Error('Expected WebGL2');
  const hash=async()=>{
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed');
    const digest=await crypto.subtle.digest('SHA-256',pixels);
    return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
  };
  for(let k=0;k<5;k++){render();gl.finish()}
  const warm=CoriumThree.diagnostics?.()||null;
  const times=[];
  for(let k=0;k<16;k++){const start=performance.now();render();gl.finish();times.push(performance.now()-start)}
  const steady=CoriumThree.diagnostics?.()||null,stats=CoriumThree.state();
  const pixels=await hash();
  // Camera position, zoom and actual buffer resize must all invalidate the cache.
  render(844,18,1.42);render(844,18,1.85);render(824,18,1.85);gl.finish();
  const moved=CoriumThree.diagnostics?.()||null,movedPixels=await hash();
  if(warm){
    if(steady.cameraUpdates!==warm.cameraUpdates||steady.surfaceResizes!==warm.surfaceResizes)throw Error('Stable camera/buffer updated again');
    if(moved.cameraUpdates!==steady.cameraUpdates+3||moved.surfaceResizes!==steady.surfaceResizes+1)throw Error('Camera/buffer invalidation missing');
    if(warm.staticNodesFrozen<=before.staticNodesFrozen)throw Error('Static scene not frozen');
  }
  // Select the isolated renderer again after awaits; the main RAF can update last.
  render(824,18,1.85);
  CoriumThree.release(cv);host.remove();
  const released=CoriumThree.diagnostics?.()||null;
  if(before&&released){
    if(released.activeInstances!==before.activeInstances||released.instancesReleased!==before.instancesReleased+1||
       released.instanceBuffersDisposed<=before.instanceBuffersDisposed||released.contextReleaseAttempts!==before.contextReleaseAttempts+1)
      throw Error('Renderer resource cleanup incomplete '+JSON.stringify({before,released}));
  }
  return {times,pixels,movedPixels,stats,warm,steady,moved,released};
}"""
try:
  with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage","--ignore-gpu-blocklist"])
    for label in ["baseline","optimized"]:
      context=browser.new_context(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
      page=context.new_page();errors=[]
      page.on("pageerror",lambda e:errors.append(str(e)))
      if label=="baseline":
        page.route(re.compile(r"/territos/v17/three-renderer\.js(?:\?.*)?$"),lambda route:route.fulfill(status=200,content_type="application/javascript",body=old_source))
      page.goto(url,wait_until="load",timeout=90000)
      page.wait_for_function("()=>CoriumThree.state().loadState==='ready'",timeout=60000)
      page.evaluate("()=>{stage=1;startBase({sites:[0,2],randomSeed:915,environmentSeed:42,openingFunds:[2000,2000]});state.pause=true}")
      page.wait_for_function("()=>CoriumThree.state().frames>1",timeout=60000)
      result=page.evaluate(PROBE)
      assert (result["warm"] is None)==(label=="baseline"),"Incorrect renderer selected"
      assert not errors,errors
      result["medianMs"]=statistics.median(result["times"])
      result["p95Ms"]=sorted(result["times"])[-1] # nearest-rank p95 for 16 samples
      report["runs"][label]=result
      context.close()
    browser.close()
    a,b=report["runs"]["baseline"],report["runs"]["optimized"]
    assert a["pixels"]==b["pixels"],"Fixed scene pixels differ"
    assert a["movedPixels"]==b["movedPixels"],"Changed camera pixels differ"
    for key in ["triangles","drawCalls","bufferPixels","worldRatio","actors","props","ships"]:
      assert a["stats"][key]==b["stats"][key],(key,a["stats"][key],b["stats"][key])
    report["medianChangePercent"]=(b["medianMs"]/a["medianMs"]-1)*100
    report["passed"]=True
finally:
  server.shutdown()
  (out/"three-performance-comparison.json").write_text(json.dumps(report,indent=2),encoding="utf8")
