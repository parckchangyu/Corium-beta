"""Actual deployment heading regression: every site, both sides, all U01-U20."""
import sys, json, threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
site,out,start=Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve(),int(sys.argv[3])
assert site.name=="three-wave3-review" and 0<=start<4
out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def handle(self):
        try:super().handle()
        except (BrokenPipeError,ConnectionResetError):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(site)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
def launch_review(pw,errors,cold):
    # Keep at most six posed GLBs in each browser. Closing it also frees
    # the software renderer's shader and texture caches.
    browser=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage","--num-raster-threads=1"])
    pg=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.on("console",lambda m:errors.append(m.text) if m.type=="error" and any(k in m.text for k in ("[CORIUM THREE]","[CORIUM elite]","THREE.WebGLProgram","Shader Error")) else None)
    delayed=[]
    # Hold a real approved U20 download until the first deployed frame is rendered.
    # This ensures the legacy-flash regression is not masked by a warmed cache.
    if cold:pg.route("**/assets/three/elites/U20.glb*",lambda route:delayed.append(route))
    pg.goto(f"http://127.0.0.1:{srv.server_port}/")
    pg.wait_for_function("CoriumThree.state().loadState==='ready'")
    pg.locator("#homeStart").click()
    if pg.locator('[data-stage="1"]').is_visible():pg.locator('[data-stage="1"]').click()
    pg.locator("#go").click()
    if pg.locator("#cinemaSkip").is_visible():pg.locator("#cinemaSkip").click()
    pg.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3")
    # All samples below draw the live renderer at an explicit timestamp.
    # Stop the unsampled background loop after three normal gameplay frames.
    pg.evaluate("()=>{frame=()=>{}}")
    return browser,pg,delayed

try:
    with sync_playwright() as pw:
        errors=[];cold_checked=False
        records=[]
        for group in range(7):
            browser,pg,delayed=launch_review(pw,errors,group==6)
            info=pg.evaluate("""([home,group])=>{
              const ids=Array.from({length:Math.min(3,20-group*3)},(_,n)=>'U'+String(group*3+n+1).padStart(2,'0'));
              state.pause=true;state.phase='command';state.ready=[false,false];
              state.teams=['union','union'];state.site=[home,(home+2)%4];
              state.voyages=[null,null];state.carrierOrder=[null,null];state.obstacles=[];state.mines=[];
              state.wallCells=new Set();state.troops=[];state.captains=[];state.fallen=[];state.boarders=[];
              state.redeployRound=[{},{}];state.withdrawals=[{},{}];state.corium=[100000,100000];
              state.squadIds=[ids.slice(),ids.slice()];state.hand=ids.slice();state.enemyHand=ids.slice();
              state.elapsed=10+group*2;state.time=state.elapsed;
              const t=state.elapsed;
              const draw=at=>TerritosWorld.render(c,W,H,state,1,cam,at,false,DPR);
              draw(t);
              const expected=[];
              state.pause=false;
              for(const side of [0,1]){
                const dock=state.site[side];
                for(let k=0;k<ids.length;k++){
                  const id=ids[k],cell=border(dock)[(k+group)%4];
                  if(!deployElite(side,id,cell))throw Error('Real deploy rejected '+JSON.stringify({id,side,dock,cell}));
                  expected.push({id,side,dock,cell});
                }
              }
              state.pause=true;
              draw(t);
              // Independently read the actual carrier hull center from the
              // same rendered frame; bob and clearance depend on frame time.
              const carriers=CoriumThree.carrierInfo();
              for(const want of expected){
                const carrier=carriers.find(p=>p.side===want.side);
                if(!carrier)throw Error('Rendered carrier missing');
                want.mid=((state.boardSize??8)-1)/2;
                want.wx=carrier.center.x+want.mid;want.wy=carrier.center.z+want.mid;
                want.yaw=Math.atan2(want.cell.x-want.wx,want.cell.y-want.wy);
              }
              return {expected,first:CoriumThree.actorInfo().filter(r=>ids.includes(r.id)),t,ids};
            }""",[start,group])
            # On the exact first frame, an approved elite is either the true GLB or fully hidden. No legacy flash.
            def check(rows,expected,stage):
                import math
                assert len(rows)==len(expected),(stage,len(rows))
                for want in expected:
                    got=next(r for r in rows if r["id"]==want["id"] and r["side"]==want["side"])
                    diff=math.atan2(math.sin(got["yaw"]-want["yaw"]),math.cos(got["yaw"]-want["yaw"]))
                    assert abs(diff)<1e-6,(stage,want,got)
                    if stage=="first":
                        # External metadata is attached only after GLB promotion.
                        # Pending rows deliberately have no external key. Require
                        # affirmative pending state AND invisibility, never just a
                        # missing flag. Ready rows must already be the posed GLB.
                        if got.get("external") is True:
                            assert got["visible"] and not got["awaitingExternal"],(stage,"ready model not posed",want,got)
                        else:
                            assert got.get("requestedExternal") is True and got.get("modelStatus")=="loading" and got["visible"] is False and got["awaitingExternal"] is True,(stage,"legacy model flash or failed request",want,got)
                    assert got["launchYaw"] is not None and not got["launchReleased"],(stage,want,got)
                    if stage!="first":
                        assert got["external"] and got["visible"] and not got["awaitingExternal"],(stage,want,got)
                    # The carrier determines bearing. Union drops start above the
                    # target tile, bank across the approach and land at 0.58 s.
                    age=0 if stage=="first" else float(stage)
                    f=min(1,max(0,age/.58))
                    yaw=want["yaw"]
                    lateral=-.12*math.sin(math.pi*f)
                    forward=-.51*(1-f*f*(3-2*f))
                    px=want["cell"]["x"]-want["mid"]+lateral*math.cos(yaw)+forward*math.sin(yaw)
                    pz=want["cell"]["y"]-want["mid"]-lateral*math.sin(yaw)+forward*math.cos(yaw)
                    assert abs(got["position"][0]-px)<1e-5 and abs(got["position"][2]-pz)<1e-5,(stage,want,got)
            check(info["first"],info["expected"],"first")
            if "U20" in info["ids"]:
                for _ in range(100):
                    if delayed:break
                    pg.wait_for_timeout(50)
                assert delayed,"Cold U20 request was not intercepted"
                cold=[a for a in info["first"] if a["id"]=="U20"]
                assert len(cold)==2 and all(not a.get("external") and a.get("requestedExternal") is True and a.get("modelStatus")=="loading" and a["visible"] is False and a["awaitingExternal"] is True for a in cold),cold
                # Check more actual frames while the asset is deliberately unavailable.
                for age in [.10,.30,.60]:
                    rows=pg.evaluate("""([t,age])=>{TerritosWorld.render(c,W,H,state,1,cam,t+age,false,DPR);return CoriumThree.actorInfo().filter(r=>r.id==='U20')}""",[info["t"],age])
                    assert len(rows)==2 and all(not a.get("external") and a.get("modelStatus")=="loading" and a["visible"] is False and a["awaitingExternal"] is True for a in rows),rows
                for route in delayed:route.continue_()
                cold_checked=True
            pg.wait_for_function("""({ids,t})=>{
              TerritosWorld.render(c,W,H,state,1,cam,t,false,DPR);
              return CoriumThree.actorInfo().filter(r=>ids.includes(r.id)&&r.external===true&&r.visible&&!r.awaitingExternal).length===2*ids.length;
            }""",arg={"ids":info["ids"],"t":info["t"]},timeout=90000)
            for age in [0.0,.12,.29,.57,.58,.70,.9,1.2]:
                rows=pg.evaluate("""([t,age,ids])=>{
                  TerritosWorld.render(c,W,H,state,1,cam,t+age,false,DPR);
                  return CoriumThree.actorInfo().filter(r=>ids.includes(r.id));
                }""",[info["t"],age,info["ids"]])
                check(rows,info["expected"],str(age))
                records.append({"group":group,"age":age,"actors":rows,"expected":info["expected"]})
            # Verify a queued order cannot turn a freshly landed unit before
            # actual movement, and a real strike cue releases the facing lock.
            turn=pg.evaluate("""([t,ids])=>{
              const a=state.captains.find(u=>u.side===0),last=(state.boardSize??8)-1;
              const target={x:last-a.x,y:last-a.y};
              a.order={kind:'attack',to:target};
              TerritosWorld.render(c,W,H,state,1,cam,t+1.25,false,DPR);
              const queued=CoriumThree.actorInfo().find(r=>r.id===a.id&&r.side===0);
              a.strike={at:t+1.3,tx:target.x,ty:target.y,duration:.38};
              TerritosWorld.render(c,W,H,state,1,cam,t+1.31,false,DPR);
              const active=CoriumThree.actorInfo().find(r=>r.id===a.id&&r.side===0);
              return {queued,active,expected:Math.atan2(target.x-a.x,target.y-a.y)};
            }""",[info["t"],info["ids"]])
            import math
            assert not turn["queued"]["launchReleased"] and turn["active"]["launchReleased"],turn
            assert abs(math.atan2(math.sin(turn["active"]["yaw"]-turn["expected"]),math.cos(turn["active"]["yaw"]-turn["expected"])))<1e-6,turn
            records.append({"group":group,"turn":turn})
            pg.screenshot(path=str(out/f"site-{start}-group-{group}.png"))
            browser.close()
        deployed={(a['id'],a['side']) for row in records if row.get('age')==0 for a in row['actors']}
        assert deployed=={(f"U{i:02d}",side) for i in range(1,21) for side in [0,1]}
        samples=sum(len(row.get('actors',[])) for row in records)
        assert samples==320 and sum('turn' in row for row in records)==7
        assert cold_checked,"No forced cold-load coverage"
        assert not errors,errors
        (out/"deployment-heading-report.json").write_text(json.dumps({"site":start,"deployments":len(deployed),"samples":samples,"records":records,"browserErrors":errors,"legacyFlashFrames":0,"forcedColdU20":cold_checked,"deployed":False},indent=2))
        print(f"site {start}: 40 actual elite deployments; 320 facing samples; queued/active turn handoff verified")
finally:srv.shutdown()
