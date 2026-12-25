"""Exercise 80 actual elite GLBs in the assembled local player.

Usage: python check-models.py PLAYER OUT
Uses a fresh browser and the local-only entry point. No login, remote service,
database or saved profile is involved. Browser HTTP cache remains enabled, so
the number of GLB fetch calls may exceed the number of loopback requests.
"""
import json
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class LocalPlayer(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        model = re.search(r"/elites/([^/.]+)\.glb", self.path)
        if model:
            self.server.requests.append(model[1])
        super().do_GET()


# Count explicit releases and inspect the liveness of the remaining WebGL
# wrappers after GC. Never hold a strong reference to a context or GL object.
MONITOR = r"""(()=>{
  localStorage.setItem('beta_corium_music_v17','off');
  Object.defineProperty(navigator,'deviceMemory',{get:()=>4});
  const original=window.fetch;
  const stats=window.modelProbe={fetches:[],open:0,closed:0};
  window.fetch=function(...args){
    const match=String(args[0]?.url||args[0]).match(/\/elites\/([^/.]+)\.glb/);
    const response=original.apply(this,args);
    if(!match)return response;
    stats.fetches.push(match[1]);stats.open++;
    return response.finally(()=>{stats.open--});
  };
  const refs=new Map(),ids=new WeakMap(),contexts=new WeakSet(),hosts=[];
  const proto=WebGL2RenderingContext.prototype;
  for(const name of ['Texture','Buffer','VertexArray','Framebuffer','Program']){
    const create=proto['create'+name],remove=proto['delete'+name];
    const group={created:0,deleted:0,pending:new Map()};
    refs.set(name,group);
    proto['create'+name]=function(...args){
      const value=create.apply(this,args);
      if(!contexts.has(this)){contexts.add(this);hosts.push(new WeakRef(this))}
      if(value){
        const n=++group.created;
        ids.set(value,n);
        group.pending.set(n,new WeakRef(value));
      }
      return value;
    };
    proto['delete'+name]=function(...args){
      if(group.pending.delete(ids.get(args[0])))group.deleted++;
      return remove.apply(this,args);
    };
  }
  const live=arr=>Array.from(arr).filter(ref=>ref.deref()).length;
  stats.resources=()=>Object.fromEntries([...refs].map(([name,g])=>[name,{
    created:g.created,deleted:g.deleted,stillReachable:live(g.pending.values())
  }]));
  stats.contexts=()=>live(hosts);
  const close=ImageBitmap.prototype.close;
  ImageBitmap.prototype.close=function(...args){stats.closed++;return close.apply(this,args)};
})()"""

# Freeze gameplay between independent cases. Spawn the actual crews and ten
# captains in formation to exercise simultaneous use, without waiting for ore.
SETUP = """()=>{
  profileData.master=false;
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);
  window.CORIUM_VIEW={...window.CORIUM_VIEW,quality:'low',fps:30,particles:false,reduceMotion:false};
  showMenu('home');
  window.roster=group=>{
    const ids=prefix=>Array.from({length:5},(_,k)=>prefix+String(5*(group%4)+k+1).padStart(2,'0'));
    const own=ids(group<4?'U':'B'),foe=ids(group<4?'A':'M');
    return {own,foe,a:unitById(own[0]).faction,b:unitById(foe[0]).faction};
  };
  window.enterGroup=group=>{
    const {a,b,own,foe}=roster(group);
    profileData.owned[a]=FactionRegistry.roster(a).map(u=>u.id);
    prefFaction=a;deck=own.slice();stage=group%2?2:1;
    startBase({mode:'campaign',test:true,sites:[0,2],teams:[a,b],campaignDifficulty:true,
      skillSides:[],enemyDeck:foe.slice(),environmentSeed:17});
    BattleCinema.finish();state.pause=false;
    state.captains=[...own.map((id,j)=>makeCaptain(id,0,1+j,6)),
                    ...foe.map((id,j)=>makeCaptain(id,1,1+j,1))];
    document.getElementById('fieldName').textContent=missionTitle(stage);
    updateHUD();
    paintRoster();
  };
  window.paintRoster=()=>{
    resize();cam.paintedAt=state.elapsed+.71;
    TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR);
  };
  window.cacheState=()=>{
    const {mode,reason,externalElites,frames,drawCalls,stage,triangles,bufferPixels,
      worldRatio,artRatio,qualityStep,weather,lighting}=CoriumThree.state();
    const ids=status=>Object.entries(externalElites).filter(([id,s])=>s.status===status).map(([id])=>id);
    const active=CoriumThree.actorInfo().filter(u=>u.external&&u.visible&&!u.awaitingExternal).map(u=>u.id);
    return {ready:ids('ready'),pending:ids('loading'),failed:ids('failed'),active,
      expected:state.captains.map(u=>u.id),bytes:coriumModelDownloads.size,done:coriumCompletedModels300.size,
      fetches:modelProbe.fetches.slice(),closed:modelProbe.closed,heap:performance.memory?.usedJSHeapSize,
      resources:modelProbe.resources(),contexts:modelProbe.contexts(),
      frame:{mode,reason,stage,frames,drawCalls,triangles,bufferPixels,worldRatio,artRatio,qualityStep,
        weather,lighting,width:W,height:H,dpr:DPR,quality:CORIUM_VIEW.quality,limit:CORIUM_VIEW.fps}};
  };
  return {touch:navigator.maxTouchPoints,ram:navigator.deviceMemory,dpr:devicePixelRatio};
}"""


def run(player, folder):
    folder.mkdir(exist_ok=True, parents=True)
    report = {"stages": [], "errors": []}
    handler = partial(LocalPlayer, directory=str(player))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        server.requests = []
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(
            executable_path=os.getenv("CORIUM_CHROMIUM", "/tmp/chromium"),
            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox",
                  "--disable-background-networking", "--enable-precise-memory-info",
                  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"])
        page = browser.new_page(viewport={"width": 640, "height": 320}, has_touch=True,
                                is_mobile=True, device_scale_factor=2)
        page.set_default_timeout(160000)
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        page.on("console", lambda e: report["errors"].append(e.text) if e.type == "error" else None)
        page.add_init_script(MONITOR)
        page.goto(f"http://127.0.0.1:{server.server_port}/", wait_until="load")
        page.wait_for_function("()=>CoriumThree.state().loadState==='ready'&&!!activeProfile")
        report["device"] = page.evaluate(SETUP)

        def sample(label, draw=True):
            page.wait_for_function("""()=>!modelProbe.open&&
                !Object.values(CoriumThree.state().externalElites).some(u=>u.status==='loading')""", polling=100)
            page.wait_for_timeout(170)
            if draw:
                page.evaluate("paintRoster()")
            page.request_gc()
            row = page.evaluate("cacheState()")
            row.update(label=label, network=server.requests.copy())
            report["stages"].append(row)
            (folder / "status.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8")
            print(label, "ready", len(row["ready"]), "raw", row["bytes"], "active", len(row["active"]),
                  "fetch", len(row["fetches"]), "server", len(row["network"]), "closed", row["closed"], flush=True)
            assert not report["errors"], report["errors"]
            assert not row["failed"] and not row["pending"]
            assert row["bytes"] == row["done"] <= 12
            assert len(row["ready"]) <= max(20, len(set(row["active"])))
            if draw:
                assert row["frame"]["mode"] == "three" and row["frame"]["worldRatio"] == 1
                assert len(row["expected"]) == 10 and set(row["expected"]) <= set(row["active"])
                assert set(row["active"]) <= set(row["ready"])
            return row

        visited = set()
        for n, group in enumerate([0, 1, 2, 3, 4, 5, 6, 7, 0]):
            page.evaluate("group=>enterGroup(group)", group)
            row = sample(f"group-{group}-{n}")
            visited.update(row["expected"])
            if n in (0, 4, 8):
                page.screenshot(path=folder / f"group-{n}.png")
            if n == 0:
                page.evaluate("""()=>CoriumThree.prefetchElites([1,2,3].flatMap(j=>{
                    const {own,foe}=roster(j);return [...own,...foe]}))""")
                warm = sample("prefetch-30")
                assert warm["bytes"] == 12 and len(warm["ready"]) == 20
                assert set(row["active"]) <= set(warm["ready"])
                page.evaluate("()=>CoriumThree.prefetchElites(state.captains.map(u=>u.id))")
                assert sample("active-revisit", False)["fetches"] == warm["fetches"]
            elif n == 7:
                before = row
            elif n == 8:
                again = row["fetches"][len(before["fetches"]):]
                assert set(row["expected"]) <= set(again)
        assert len(visited) == 80
        page.evaluate("CoriumThree.release(c)")
        assert not sample("field-release", False)["active"]
        page.evaluate("CoriumThree.dispose()")
        end = sample("disposed", False)
        assert not end["ready"] and end["bytes"] == end["done"] == 0
        assert end["closed"] > 0
        # Context lifetime is browser-controlled. Absence of a WebGL delete
        # call alone does not establish a live resource after the final GC.
        page.wait_for_timeout(600)
        sample("post-gc", False)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    run(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())
