"""Capture the shipped 5×5 simulations at deterministic times. No QA controls enter the player."""
import argparse
import base64
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("player", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--engine", choices=["chromium", "webkit"], default="chromium")
parser.add_argument("--url")
parser.add_argument("--only", help="Comma-separated IDs to record")
parser.add_argument("--fps", type=int, default=24)
parser.add_argument("--clips", default="C01,FA02,SU01")
options = parser.parse_args()
options.output.mkdir(parents=True, exist_ok=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=options.player))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = getattr(pw, options.engine).launch(executable_path="/usr/bin/chromium" if options.engine == "chromium" else None)
    page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, ignore_https_errors=True)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.add_init_script("""if(window!==window.top){
      let callbacks=new Map(),serial=0,now=performance.now();
      window.requestAnimationFrame=fn=>{callbacks.set(++serial,fn);return serial};
      window.cancelAnimationFrame=id=>callbacks.delete(id);
      window.reviewFrame=dt=>{now+=dt;const work=[...callbacks.values()];callbacks.clear();for(const fn of work)fn(now)};
    }""")
    page.goto(options.url or f"http://127.0.0.1:{server.server_port}/")
    page.locator("#homeStart").click()
    page.locator("#menuSkills").click()
    page.locator('.bookTabs [data-kind="active"]').click()
    registry=page.evaluate("SkillCatalog.entries().filter(s=>s.kind==='active').map(s=>({id:s.id,name:s.name}))")
    page.add_style_tag(content="#skillFrame{position:fixed!important;inset:0 auto auto 0;width:480px!important;height:280px!important;z-index:0;pointer-events:none}")
    records={}
    for skill in registry:
        skill_id=skill["id"]
        if options.only and skill_id not in options.only.split(","): continue
        page.locator(f'[data-skill-key="active/{skill_id}"]').evaluate("b=>b.click()")
        page.wait_for_function("document.getElementById('demoPlay')?.disabled===false")
        frame=page.locator("#skillFrame").element_handle().content_frame()
        frame.evaluate("""async()=>{await Promise.all(state.captains.map(u=>EliteMotion.preload(FactionRegistry.get(u.faction).visuals.rig).decode()));
          if(typeof SignatureFX!=='undefined')await SignatureFX.ready()}""")
        page.locator("#demoPlay").evaluate("b=>b.click()")
        directory=options.output/skill_id
        directory.mkdir(exist_ok=True)
        full=skill_id in options.clips.split(",")
        # Return small batches; rendering uses the ordinary frame code and actual skill scheduler.
        count=0
        while count<options.fps*14:
            result=frame.evaluate("""({fps,base,full})=>{
              const frames=[];let ended=false;
              for(let i=0;i<8;i++){
                reviewFrame(1000/fps);
                if(full||[.50,.83,1.2,1.8,2.45].some(t=>Math.round(t*fps)===base+i))
                  frames.push([base+i,c.toDataURL('image/png').split(',')[1]]);
                if(parent.document.getElementById('demoPlay').textContent==='다시 보기'){ended=true;break}
              }
              return {frames,ended}
            }""",{"fps":options.fps,"base":count,"full":full})
            for index,data in result["frames"]:
                (directory/f"{index:04}.png").write_bytes(base64.b64decode(data))
            count+=8
            if result["ended"]: break
        assert result["ended"],(skill_id,errors)
        records[skill_id]=frame.evaluate("""()=>({metric:state.skillMetrics,cooldowns:state.cooldowns,
          units:state.captains.map(u=>[u.id,u.side,u.x,u.y,u.curhp,u.live]),corium:state.corium,
          remainingZones:state.zones.map(z=>z.effect),round:state.round,time:state.elapsed})""")
        assert records[skill_id]["metric"][skill_id]["casts"]==1
        page.locator("#bookBack").evaluate("b=>b.click()")
    assert not errors,errors
    (options.output/"outcomes.json").write_text(json.dumps(records,ensure_ascii=False,indent=2)+"\n")
    print(f"{options.engine} · {len(records)} skills")
    browser.close()
server.shutdown()
