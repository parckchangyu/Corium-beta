"""Read-only browser QA for the BOLD PIXEL remaster; no deployment or account data."""
import argparse
import base64
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def native_vfx_smoke(page, output):
    # Isolated visual recipe fixtures on a real PixiJS/WebGL context.
    # This is not a substitute for legal in-game skill activation tests.
    result = page.evaluate("""async()=>{
        const P=globalThis.PIXI,app=new P.Application();
        await app.init({width:420,height:260,preference:'webgl',autoStart:false,backgroundAlpha:0,antialias:false,preserveDrawingBuffer:true});
        app.stop();const v=CoriumPixiVfx.create(P),ids=Object.keys(CoriumPixiVfx.profiles),results=[];
        const gallery=document.createElement('canvas');gallery.width=420*3;gallery.height=286*7;
        const g=gallery.getContext('2d');g.fillStyle='#14252d';g.fillRect(0,0,gallery.width,gallery.height);
        const project=(x,y)=>({x:210+(x-y)*34,y:45+(x+y)*18});
        const e={scale:1,rotation:0,point:project,gridPoint:project,reduced:false};
        try{
            for(const [i,id] of ids.entries()){
                app.stage.removeChildren();v.reset({});
                const item=Object.freeze({id,phase:['C02','FB02','SU01','SB02'].includes(id)?'impact':'release',at:0,life:1,rank:id[0]==='S'?3:id[0]==='F'?2:1,faction:'union',
                    cue:Object.freeze({src:Object.freeze({x:2,y:3}),x:4,y:3,arrival:Object.freeze({x:5,y:3})})});
                const node=v.draw('skills',e,[item],.32);
                if(!node)throw Error('empty VFX '+id);app.stage.addChild(node);
                app.renderer.render({container:app.stage,clear:true});
                const stat=v.stats();
                const gl=app.renderer.gl,bytes=new Uint8Array(420*260*4);gl.readPixels(0,0,420,260,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
                let visible=0;for(let j=3;j<bytes.length;j+=4)if(bytes[j]>0)visible++;
                if(visible<6||!stat.vfxSkills.includes(id)||stat.vfxDraws<1)throw Error('invisible VFX '+id);
                results.push({id,style:CoriumPixiVfx.profiles[id].style,pixels:visible,particles:stat.vfxParticles});
                const x=(i%3)*420,y=Math.floor(i/3)*286;g.drawImage(app.canvas,x,y+24);g.fillStyle='#f3f3e8';g.font='bold 14px system-ui';g.fillText(id+'  '+CoriumPixiVfx.profiles[id].style,x+12,y+17);
            }
            app.stage.removeChildren();v.reset({});
            const shot={faction:'union',x:2,y:3,tx:4,ty:3,life:.2,duration:.3,kind:'사격'};
            const particle={type:'hit',x:3,y:3,life:.2,max:.4,vx:8,vy:2,lift:12,height:16,size:3,color:'#ffd58a'};
            const combat=v.draw('combat',e,{shots:[shot],particles:[particle]},.2);app.stage.addChild(combat);
            app.renderer.render({container:app.stage,clear:true});
            if(v.stats().vfxParticles<1)throw Error('ParticleContainer was not used');
            if(results.length!==21)throw Error('skill count mismatch');
            return {results,combat:v.stats(),gallery:gallery.toDataURL('image/png').split(',')[1]};
        }finally{app.stage.removeChildren();v.destroy();app.destroy({removeView:true,releaseGlobalResources:false},{children:true})}
    }""")
    (output/"native-vfx-recipes.png").write_bytes(base64.b64decode(result.pop("gallery")))
    (output/"native-vfx-summary.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print("Native WebGL VFX recipes: "+str(len(result["results"]))+"/21; ParticleContainer rendered.",flush=True)
    return result


def run(page, base, output, require_pixi=False):
    errors = []
    page.on("pageerror", lambda err: (errors.append(str(err)), print('PAGE ERROR: '+str(err),flush=True)))
    page.on('console',lambda msg: print('RENDERER: '+msg.text,flush=True) if '[CORIUM PixiJS fallback]' in msg.text else None)
    native=None
    if require_pixi:
        # Run the independent recipe gallery in a different JS realm before creating
        # the real game renderer. Never tear down shared Pixi resources mid-match.
        gallery=page.context.browser.new_page()
        try:
            gallery.set_content('<!doctype html><html><body></body></html>')
            gallery.add_script_tag(url=base+'assets/vendor/pixi-8.23.0.min.js')
            gallery.add_script_tag(url=base+'territos/v17/pixi-vfx.js')
            native=native_vfx_smoke(gallery,output)
        finally:
            gallery.close()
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
            result["nativeVfx"]=native["combat"]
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
    if require_pixi:
        # A real WebGL loss during an active match must retain the logical game
        # and return to the native renderer, without another app or page reload.
        before = page.evaluate("""()=>{
            const c=document.querySelector('#pixi-stage');
            const gl=c?.getContext('webgl2')||c?.getContext('webgl');
            const ext=gl?.getExtension('WEBGL_lose_context');
            if(!ext)throw Error('WebGL loss test extension unavailable');
            const r=CoriumPixi.state(),s={stage:state.stageId,round:state.round,attempts:r.recoveryAttempts,frames:r.frames};
            ext.loseContext();return s;
        }""")
        page.wait_for_function("""()=>{
            const r=CoriumPixi.state(),c=document.getElementById('stage');
            return r.mode==='fallback'&&c.style.opacity!=='0'
        }""",timeout=15000)
        page.wait_for_function("""b=>{
            const r=CoriumPixi.state();
            return r.mode==='pixi'&&r.directDisplay&&r.recoveryAttempts===b.attempts+1
                &&r.frames>b.frames&&r.lastStage===b.stage&&state?.stageId===b.stage
        }""",arg=before,timeout=60000)
        recovered=page.evaluate("()=>CoriumPixi.state()")
        summary[-1]["webglRecovery"]={"before":before,"after":recovered}
        print("Real WebGL context loss: Canvas fallback and bounded Pixi recovery succeeded.",flush=True)
        # Actual user-facing 5×5 skill book: open a common skill, play and reset.
        page.evaluate("state=null;showMenu('skills')")
        page.locator('[data-skill-key="active/C01"]').tap()
        demo=page.frame_locator('#skillFrame')
        demo.locator('#pixi-stage').wait_for(state="attached",timeout=30000)
        page.wait_for_function("""()=>{const w=document.querySelector('#skillFrame')?.contentWindow,r=w?.CoriumPixi?.state();return r?.mode==='pixi'&&r.directDisplay}""",timeout=30000)
        page.locator('#demoPlay').tap()
        page.wait_for_function("""()=>{const w=document.querySelector('#skillFrame')?.contentWindow,r=w?.CoriumPixi?.state();return r?.mode==='pixi'&&r.directDisplay&&r.vfxSkills?.includes('C01')}""",timeout=30000)
        page.locator('#skillFrame').screenshot(path=output/"skill-book-c01.png")
        page.locator('#demoReset').tap()
        print("Skill book: real C01 demo uses native PixiJS VFX; reset succeeded.",flush=True)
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
                try:
                    print("FAILURE STATE: "+json.dumps(page.evaluate("()=>({renderer:globalThis.CoriumPixi?.state(),bridge:globalThis.PresentationBridge?.latest()?.stage,stage:typeof state!==\'undefined\'?state?.stageId:null,phase:typeof state!==\'undefined\'?state?.phase:null})"),ensure_ascii=False),flush=True)
                except Exception:
                    pass
                page.screenshot(path=args.output/"failure.png")
                raise
            finally:
                browser.close()
    finally:
        server.shutdown()


if __name__=="__main__":
    main()
