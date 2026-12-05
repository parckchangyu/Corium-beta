"""Read-only browser QA for the BOLD PIXEL remaster; no deployment or account data."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(page, base, output, require_pixi=False):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(base, wait_until="load", timeout=90000)
    page.locator(".homeLinks [data-page=settings]").tap()
    page.locator("#practiceCode").fill("0328")
    page.locator("#masterBtn").tap()
    page.locator("#menuStages").tap()
    summary = []
    for n in range(1, 21):
        page.locator(f'[data-stage="{n}"]').tap()
        page.locator("#go").tap()
        page.wait_for_function(
            """n=>DistrictArt.ready(n) && !!DistrictArt.kit(n).edge.coriumAuthored
                && !!DistrictArt.kit(n).objects.coriumSpriteCells""",
            arg=n, timeout=60000)
        skip=page.locator('#cinemaSkip')
        if skip.is_visible():
            skip.tap()
        if require_pixi:
            page.wait_for_function("""n=>{const s=globalThis.CoriumPixi?.state(),b=globalThis.PresentationBridge?.latest();
                return !!state&&state.stageId===n&&document.getElementById('main').classList.contains('hide')
                    &&b?.stage===n&&b.map?.size===8&&s?.mode==='pixi'&&s.directDisplay&&s.lastStage===n
                    &&s.nativeMeshes>=13&&s.nativeByKind.prop>0&&s.nativeByKind.carrier>0&&s.nativePrimitives>0
                    &&s.textureBytes<=96*1024*1024&&s.textureSources<=64&&s.textureFrames<=2400}""",arg=n,timeout=60000)
        result = page.evaluate("""n=>{
            const k=DistrictArt.kit(n),g=DistrictArt.ground(n);
            const expected=['quay','quarry','grove','core'][Math.floor((n-1)/5)];
            if(k.id!==expected||g.naturalWidth!==896||g!==DistrictArt.relief(n))
                throw Error('material slot '+n);
            if(n>5&&(!k.floor.coriumScenic||k.floor.naturalWidth!==768))throw Error('missing high resolution scenic layer '+n);
            if(Landform.mesh(n).topLift!==TerrainRelief.forStage(n).max/2)throw Error('plateau mismatch '+n);
            const views=[];
            for(const turn of [0,1,2,3]){
                const scene={...state,site:[(4-turn)%4,state.site[1]],voyages:[]};
                const e=TerritosWorld.envFor(844,390,scene,n,false,{zoom:1,dx:0,dy:0},state.elapsed);
                for(let y=0;y<8;y++)for(let x=0;x<8;x++){
                    const p=e.gridPoint(x,y),q=e.pickGrid(p.x,p.y);
                    if(q.x!==x||q.y!==y)throw Error('picking '+n+' '+turn+' '+x+' '+y);
                }
                views.push(turn);
            }
            return {stage:n,region:k.id,material:g.naturalWidth,edge:k.edge.coriumAuthored,
                objectRows:k.objects.naturalHeight/128,orientations:views.length,renderer:globalThis.CoriumPixi?.state(),bridge:globalThis.PresentationBridge?.latest()?.stage};
        }""", n)
        # Read actual rendered game screen after two frames. In addition, exercise
        # the real landform compositor (rather than a Canvas mock) at a non-cardinal angle.
        if n in (1, 6, 11, 16):
            page.evaluate("""n=>{
                const kit=DistrictArt.kit(n);
                const parts=Landform.orbitView(n,kit,.37,()=>document.createElement('canvas'));
                if(parts.length!==3||parts.some(p=>p.canvas.width<1||p.canvas.height<1))
                    throw Error('orbit layers '+n);
            }""", n)
            skip=page.locator('#cinemaSkip')
            if skip.is_visible():
                skip.tap()
            page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            if require_pixi:
                page.wait_for_function("""n=>{const r=CoriumPixi.state();return r.directDisplay&&r.lastStage===n&&r.nativeByKind.trooper>0&&PresentationBridge.latest()?.stage===n}""",arg=n,timeout=30000)
            page.screenshot(path=output/f"stage-{n:02}.png")
        if require_pixi and n==1:
            # Exercise the actual game rules and presentation clock in a disposable local profile.
            action=page.evaluate("""()=>{
                const id=state.hand.find(id=>deployCost(0,id)<=state.corium[0]);
                const tile=border(state.site[0]).find(p=>deploymentCell(0,p));
                if(!id||!tile||!deployElite(0,id,tile))throw Error('QA deploy');
                const bridge=PresentationBridge,begin=bridge.sync(state,stage).cursor;
                phaseAction();bridge.sync(state,stage);
                for(let i=0;i<8&&state.phase==='action';i++){tick(.05);bridge.sync(state,stage)}
                const event=bridge.readSince(begin);
                if(!event.events.some(e=>e.type==='PHASE_CHANGED'&&e.phase==='action'))throw Error('missing action event');
                if(!bridge.latest().units.some(u=>u.unitId===id))throw Error('missing deployed unit snapshot');
                return {id,events:event.events.length,round:state.round,phase:state.phase};
            }""")
            page.wait_for_function("""()=>{const r=CoriumPixi.state();return r.directDisplay&&r.nativeByKind.elite>0&&r.nativePrimitives>0}""",timeout=30000)
            page.screenshot(path=output/"stage-01-deployed.png")
            result["actionSmoke"]=action
        summary.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)
        if n<20:
            page.evaluate("state=null;showMenu('stages')")
    if errors:
        raise AssertionError(errors)
    (output/"summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print("20 operations, 80 pick projections and four actual game screenshots verified.", flush=True)


def main():
    p=argparse.ArgumentParser()
    p.add_argument("source",type=Path)
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--executable")
    p.add_argument("--require-pixi",action="store_true")
    args=p.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(args.source)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=args.executable,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            page=browser.new_page(viewport={"width":844,"height":390},is_mobile=True,has_touch=True)
            try:
                run(page,f"http://127.0.0.1:{server.server_port}/",args.output,args.require_pixi)
            except Exception:
                page.screenshot(path=args.output/"failure.png")
                raise
            finally:
                browser.close()
    finally:
        server.shutdown()


if __name__=="__main__":
    main()
