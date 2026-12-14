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



def native_compositor_smoke(page, output):
    # GPU-only paint fixture; the input surface must never acquire a Canvas2D context.
    result = page.evaluate("""async()=>{
        const P=globalThis.PIXI,app=new P.Application();
        await app.init({width:320,height:180,preference:'webgl',autoStart:false,
            backgroundAlpha:0,antialias:false,preserveDrawingBuffer:true});
        app.stop();
        const c=document.createElement('canvas');c.width=320;c.height=180;
        const original=c.getContext.bind(c);let contextRequests=0;
        c.getContext=()=>{contextRequests++;throw Error('Native compositor requested a Canvas2D context')};
        const image=document.createElement('canvas');image.width=image.height=12;
        const pen=image.getContext('2d');pen.fillStyle='#406080';pen.fillRect(0,0,12,12);
        image.coriumStaticSprite=true;
        const font=await CoriumGpuDraw.loadFont();
        const compositor=CoriumGpuDraw.create(P,app,{font});
        try{
            const f=compositor.begin(c,320,180,1),q=f.ctx;
            q.fillStyle='#ff0000';q.fillRect(4,4,16,16);
            q.save();q.beginPath();q.rect(30,4,12,12);q.clip();
            q.fillStyle='#00ff00';q.fillRect(26,0,25,25);
            q.strokeStyle='#0000ff';q.lineWidth=2;q.beginPath();q.moveTo(26,10);q.lineTo(50,10);q.stroke();
            q.restore();
            if(!f.withSilhouette(0xf8eea6,()=>q.drawImage(image,72,4)))throw Error('native silhouette unavailable');
            q.save();q.filter='brightness(1.5)';q.drawImage(image,100,4);q.restore();
            q.fillStyle='#ff00ff';q.beginPath();q.moveTo(128,4);q.lineTo(152,4);q.lineTo(152,12);q.lineTo(136,12);q.lineTo(136,28);q.lineTo(128,28);q.closePath();q.fill();
            q.save();q.strokeStyle='#ffff00';q.lineWidth=2;q.setLineDash([4,4]);q.beginPath();q.moveTo(170,12);q.lineTo(210,12);q.stroke();q.restore();
            q.save();q.translate(245,14);q.scale(1,.5);q.strokeStyle='#00ffff';q.lineWidth=4;q.beginPath();q.ellipse(0,0,13,10,0,0,Math.PI*2);q.stroke();q.restore();
            q.font='bold 22px system-ui';q.textAlign='left';q.textBaseline='middle';q.strokeStyle='#204060';q.lineWidth=3;q.strokeText('CORIUM 정밀 타격',8,68);q.fillStyle='#ffffff';q.fillText('CORIUM 정밀 타격',8,68);
            const stats=f.finish(),gl=app.renderer.gl,bytes=new Uint8Array(320*180*4);
            gl.readPixels(0,0,320,180,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
            const pixel=(x,y)=>Array.from(bytes.slice(((179-y)*320+x)*4,((179-y)*320+x)*4+4));
            const expect=(x,y,color,tol=12)=>{const p=pixel(x,y);if(p.some((v,i)=>Math.abs(v-color[i])>tol))throw Error('GPU pixel '+x+','+y+': '+p+' expected '+color)};
            expect(8,8,[255,0,0,255]);expect(36,6,[0,255,0,255]);expect(28,6,[0,0,0,0]);
            expect(36,10,[0,0,255,255]);expect(46,10,[0,0,0,0]);
            expect(77,9,[248,238,166,255],20);expect(105,9,[96,144,192,255],20);
            expect(131,22,[255,0,255,255]);expect(144,22,[0,0,0,0]);
            expect(172,12,[255,255,0,255]);expect(176,12,[0,0,0,0]);
            let textPixels=0,canvasPixels=0;
            for(let y=46;y<90;y++)for(let x=0;x<300;x++)if(pixel(x,y)[3]>0)textPixels++;
            const raw=original('2d',{willReadFrequently:true}).getImageData(0,0,320,180).data;
            for(let i=3;i<raw.length;i+=4)if(raw[i])canvasPixels++;
            if(contextRequests!==0||!stats.nativePaintState||!stats.bitmapText||stats.glyphSprites<10||stats.missingGlyphs!==0||textPixels<100||canvasPixels!==0||stats.rasterSlices!==0||Object.keys(stats.rasterReasons).length||stats.nativeMasks!==1||stats.nativeEffects!==1||stats.nativeTexts!==2)throw Error('Strict native paint fixture '+JSON.stringify({stats,textPixels,canvasPixels}));
            const shot=document.createElement('canvas');shot.width=320;shot.height=180;shot.getContext('2d').drawImage(app.canvas,0,0);
            return {stats,textPixels,canvasPixels,contextRequests,image:shot.toDataURL('image/png').split(',')[1]};
        }finally{compositor.destroy();app.destroy({removeView:true,releaseGlobalResources:false},{children:true})}
    }""")
    (output/"native-compositor.png").write_bytes(base64.b64decode(result.pop("image")))
    (output/"native-compositor-summary.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print("Strict native compositor: masks, text, brightness, silhouette, concave fill and dashed stroke; zero Canvas paint.",flush=True)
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
            # A separate realm avoids destroying shared global GPU resources.
            paint_page=page.context.browser.new_page()
            try:
                paint_page.goto(base+'assets/native-renderer/glyphs.json',wait_until='load')
                paint_page.set_content('<!doctype html><html><head><base href="'+base+'"></head><body></body></html>')
                paint_page.add_script_tag(url=base+'assets/vendor/pixi-8.23.0.min.js')
                paint_page.add_script_tag(url=base+'territos/v17/pixi-compositor.js')
                native_compositor_smoke(paint_page,output)
            finally:
                paint_page.close()
        finally:
            gallery.close()
    if require_pixi:
        page.add_init_script("""(()=>{
            const get=HTMLCanvasElement.prototype.getContext;
            globalThis.__qaStage2dRequests=0;
            HTMLCanvasElement.prototype.getContext=function(type,...args){
                if(this.id==='stage'&&type==='2d')globalThis.__qaStage2dRequests++;
                return get.call(this,type,...args);
            };
        })()""")
    # Keep the full legacy-renderer regression suite (all 20 stages and
    # its original mesh statistics). The deployment gate separately
    # checks the new default Stage 1 path in the actual assembled BETA.
    page.goto(base+"?coastalMaster=0", wait_until="load", timeout=90000)
    page.locator(".homeLinks [data-page=settings]").tap()
    page.locator("#practiceCode").fill("0328")
    page.locator("#masterBtn").tap()
    page.locator("#menuStages").tap()
    # Real Howler playback, not just simulated calls. A trusted tap above unlocks mobile audio.
    page.wait_for_function("""()=>{const s=globalThis.CoriumAudio?.state().sfx;return s?.bank==='loaded'&&s.manifestReady}""",timeout=30000)
    audio=page.evaluate("""()=>{FieldSound.silence();const before=CoriumAudio.state().sfx.played;
        const ok=FieldSound.play('cin/C01/release',-.45);return {ok,before,after:CoriumAudio.state().sfx}}""")
    if not audio["ok"] or audio["after"]["played"]<=audio["before"] or audio["after"]["activeVoices"]>16:
        raise AssertionError("Howler real cue playback failed: "+str(audio))
    page.wait_for_function("""()=>CoriumAudio.state().sfx.activeVoices===0""",timeout=10000)
    page.evaluate("()=>{FieldSound.silence();FieldMusic.update(true)}")
    page.wait_for_function("""()=>CoriumAudio.state().music.tracks.some(t=>t.playing&&t.weight>.95)""",timeout=60000)
    audio_state=page.evaluate("()=>CoriumAudio.state()")
    assert audio_state["sfx"]["engine"]=="howler" and audio_state["sfx"]["version"]=="2.2.4"
    assert audio_state["sfx"]["activeVoices"]<=16 and len(audio_state["music"]["tracks"])<=2
    assert audio_state["sfx"]["layerBudget"]==24 and audio_state["sfx"]["manifestReady"]
    (output/"howler-audio-summary.json").write_text(json.dumps(audio_state,ensure_ascii=False,indent=2),encoding="utf-8")
    print("Howler real cue and BGM playback verified; voice and track budgets passed.",flush=True)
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
                    &&s.nativeMeshes>=(n<=5?13:6)&&s.carrierBaseMeshes===0&&s.surfaceRelief&&s.surfaceTriangles===2048&&s.exteriorHighland&&s.exteriorTriangles===768&&Math.abs(s.exteriorHeight-TerrainRelief.perimeter(n).peak)<1e-7
                    &&s.exteriorHeight>TerrainRelief.visualSurface(n).max-TerrainRelief.visualSurface(n).base+12
                    &&(n<=5||s.exteriorHeight>32)&&s.surfaceHeightRange===TerrainRelief.visualSurface(n).terraceRange&&s.flatSiteCount===4&&s.nativeByKind.prop>0&&s.nativeByKind.carrier>0&&s.nativePrimitives>0&&s.tilesetCells===64
                    &&(n>5||(s.coastalArt==='unit-matched-coast-v1'&&s.tilePixels===192&&s.coastalGrain===2&&s.detailPixels===128&&s.detailPages===2&&s.groundTexturePixels===1766&&s.cliffTexturePixels===1024&&s.waterTexturePixels===768&&s.terrainTextureBytes<=56*1024*1024&&s.worldWater&&s.reefCount===10&&s.shoreVertices===64&&s.microRelief>9&&s.tilesetVariants===64&&s.detailViews===32))
                    &&s.textureBytes<=96*1024*1024&&s.textureSources<=64&&s.textureFrames<=2400
                    &&s.rasterSlices===0&&Object.keys(s.rasterReasons||{}).length===0&&s.nativeTexts>0
                    &&s.nativePaintState&&s.bitmapText&&s.glyphSprites>0&&s.missingGlyphs===0&&s.legacyFrames===0&&s.legacyContextAcquisitions===0&&globalThis.__qaStage2dRequests===0}""",arg=n,timeout=60000)
        result = page.evaluate("""n=>{
            const k=DistrictArt.kit(n),g=DistrictArt.ground(n);
            const expected=['quay','quarry','grove','core'][Math.floor((n-1)/5)];
            if(k.id!==expected||g.naturalWidth!==896||g!==DistrictArt.relief(n))
                throw Error('material slot '+n);
            if(n>5&&(!k.floor.coriumScenic||k.floor.naturalWidth!==768))throw Error('missing high resolution scenic layer '+n);
            if(Landform.mesh(n).topLift!==TerrainRelief.forStage(n).max/2)throw Error('plateau mismatch '+n);
            const exterior=TerrainRelief.perimeter(n),surface=TerrainRelief.visualSurface(n),views=[];
            if(!exterior||exterior.peak<=surface.max-surface.base||exterior.points.some(p=>p.t>=.25&&p.t<=.75&&p.z!==surface.base))throw Error('exterior site clearance '+n);
            for(const turn of [0,1,2,3]){
                const scene={...state,site:[(4-turn)%4,state.site[1]],voyages:[]};
                const e=TerritosWorld.envFor(844,390,scene,n,false,{zoom:1,dx:0,dy:0},state.elapsed);
                for(let y=0;y<8;y++)for(let x=0;x<8;x++){
                    const p=e.gridPoint(x,y),q=e.pickGrid(p.x,p.y);
                    if(q.x!==x||q.y!==y)throw Error('picking '+n+' '+turn+' '+x+' '+y);
                }
                for(const p of exterior.points){
                    if(p.r===0)continue;
                    const q=e.plane(p.x,p.y),hit=e.pickGrid(q.x,q.y-p.z*e.scale);
                    if(hit.x>=0&&hit.x<8&&hit.y>=0&&hit.y<8)throw Error('exterior pick '+n+' '+turn);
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
            camera=page.evaluate("""()=>{
                const baseline=currentZoom(),view=viewEnv(),span=view.gridPoint(7.5,-.5).x-view.gridPoint(-.5,7.5).x;
                setZoom(.1);const floor=currentZoom();
                setZoom(1.85);const close=currentZoom();
                setZoom(99);const max=currentZoom();
                resetBattleCamera();const reset=currentZoom();
                const s=CoriumPixi.state();
                return {baseline,floor,close,max,reset,span,zoom:view.zoom,ratio:DPR,texture:s.groundTexturePixels,water:s.waterTexturePixels,tilePixels:s.tilePixels,detailPixels:s.detailPixels,cliffPixels:s.cliffTexturePixels,terrainBytes:s.terrainTextureBytes,
                  intro:TerritosWorld.presentationZoom(TerritosWorld.camera(W,H),null,{kind:'launch',age:0,span:2.35}),
                  introY:TerritosWorld.presentationCenter(TerritosWorld.camera(W,H),{kind:'launch',age:0,span:2.35}).y,
                  closeY:TerritosWorld.presentationCenter(TerritosWorld.camera(W,H),null).y,
                  microRelief:s.microRelief,tileBevels:s.tileBevels,tiles:s.tilesetCells,detailViews:s.detailViews};
            }""")
            assert camera["baseline"]==camera["floor"]==camera["reset"]==1.42 and camera["close"]==1.85 and camera["zoom"]==1.42
            assert camera["intro"]==1 and camera["texture"]==1766 and camera["water"]==768
            assert camera["max"]==2.60 and camera["tilePixels"]==192 and camera["detailPixels"]==128 and camera["cliffPixels"]==1024
            assert camera["ratio"]>1.8
            assert 8<camera["closeY"]-camera["introY"]<22 and camera["microRelief"]>9 and camera["tiles"]==64 and camera["detailViews"]==32 and camera["tileBevels"]==0
            result["cameraClarity"]=camera
            relief=page.evaluate("""()=>{
                const e=viewEnv(),f=e.surface,r=CoriumPixi.state();
                const cells=Array.from({length:64},(_,i)=>({x:i%8,y:Math.floor(i/8)}));
                cells.forEach(p=>p.z=f.tileHeight(p.x,p.y));cells.sort((a,b)=>a.z-b.z);
                const highCell=cells.at(-1),lowCell=cells[0],high=e.gridPoint(highCell.x,highCell.y),low=e.gridPoint(lowCell.x,lowCell.y);
                const highZ=(e.plane(highCell.x,highCell.y).y-high.y)/e.scale,lowZ=(e.plane(lowCell.x,lowCell.y).y-low.y)/e.scale;
                let topError=0,footError=0,maxRiser=0,pickErrors=0;
                for(const p of cells){
                    const top=e.tileOutline(p.x,p.y),centre=e.gridPoint(p.x,p.y),foot=CombatArt.foot(e,p.x,p.y,null),hit=e.pickGrid(centre.x,centre.y);
                    if(hit.x!==p.x||hit.y!==p.y)pickErrors++;
                    footError=Math.max(footError,Math.hypot(foot.x-centre.x,foot.y-centre.y));
                    for(const [i,[dx,dy]] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].entries()){
                        const q=e.plane(p.x+dx,p.y+dy);
                        topError=Math.max(topError,Math.abs(q.x-top[i].x),Math.abs(q.y-p.z*e.scale-top[i].y));
                    }
                    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
                        const x=p.x+dx,y=p.y+dy;
                        if(x>=0&&x<8&&y>=0&&y<8)maxRiser=Math.max(maxRiser,Math.abs(p.z-f.tileHeight(x,y)));
                    }
                }
                return {range:f.terraceRange,renderedRange:r.surfaceHeightRange,slope:f.maxSlope,triangles:r.surfaceTriangles,highZ,lowZ,footError,topError,maxRiser,pickErrors,baseMeshes:r.carrierBaseMeshes};
            }""")
            assert 6<=relief["range"]<=18 and relief["renderedRange"]==relief["range"] and relief["slope"]<20 and relief["triangles"]==2048
            assert abs(relief["highZ"]-relief["lowZ"]-relief["range"])<1e-7
            assert relief["maxRiser"]<=6 and relief["topError"]<1e-7 and relief["footError"]<1e-7 and relief["pickErrors"]==0 and relief["baseMeshes"]==0
            result["visualRelief"]=relief
            print("Playable relief: 2048 triangles; separate 768-triangle highland ring and four flat sites.",flush=True)
            print("Close battle baseline, downward settling, camera reset, 64 connected atlas tiles and baked directional terrain sprites passed.",flush=True)
            page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            page.screenshot(path=output/"stage-01-close-baseline.png")
            page.evaluate("()=>setZoom(2.60)")
            page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            page.screenshot(path=output/"stage-01-max-zoom.png")
            # Freeze the same match and camera, and exercise the actual BETA
            # controls. Capture comparable frames, not separate matches.
            page.evaluate("()=>{state.pause=true;setZoom(1.42);cam.dx=0;cam.dy=0}")
            before=page.evaluate("()=>JSON.stringify({round:state.round,elapsed:state.elapsed,site:state.site,obstacles:state.obstacles,mines:state.mines,zoom:currentZoom(),dx:cam.dx,dy:cam.dy})")
            for grain in (2,4,6,8):
                page.locator("#tacticsMenu").tap()
                page.locator(f"#terrainGrainTools [data-grain='{grain}']").tap()
                page.wait_for_function("""grain=>{const r=CoriumPixi.state(),v=CoriumPixi.grainStatus();
                    return r.directDisplay&&r.coastalGrain===grain&&!v.pending&&r.terrainTextureBytes<=56*1024*1024}""",arg=grain,timeout=60000)
                page.wait_for_function("""grain=>document.querySelector('#terrainGrainTools [data-grain="'+grain+'"]').getAttribute('aria-pressed')==='true'""",arg=grain,timeout=10000)
                page.locator("#tacticsMenu").tap()
                page.wait_for_timeout(160)
                page.screenshot(path=output/f"stage-01-grain-{grain}px.png")
                assert page.evaluate("()=>JSON.stringify({round:state.round,elapsed:state.elapsed,site:state.site,obstacles:state.obstacles,mines:state.mines,zoom:currentZoom(),dx:cam.dx,dy:cam.dy})")==before
            # Restore the default style for the remainder of all 20 stage checks.
            page.locator("#tacticsMenu").tap()
            page.locator("#terrainGrainTools [data-grain='2']").tap()
            page.wait_for_function("()=>CoriumPixi.state().coastalGrain===2&&!CoriumPixi.grainStatus().pending",timeout=60000)
            page.locator("#tacticsMenu").tap()
            page.evaluate("()=>{state.pause=false;resetBattleCamera()}")
            print("Coastal unit-matched 2/4/6/8px comparison passed without changing camera or match state.",flush=True)
            page.evaluate("()=>resetBattleCamera()")
            page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            # Exercise the actual game rules and presentation clock in a disposable local profile.
            action=page.evaluate("""()=>{
                const id=state.hand.find(id=>deployCost(0,id)<=state.corium[0]);
                const tile=border(state.site[0]).find(p=>deploymentCell(0,p));
                if(!id||!tile||!deployElite(0,id,tile))throw Error('QA deploy');
                selection=state.captains.find(u=>u.id===id&&u.side===0&&u.live)||selection;
                return {id,selected:!!selection};
            }""")
            page.wait_for_function("""()=>{const r=CoriumPixi.state();return r.directDisplay&&r.nativeEffects>0&&r.nativeByKind.elite>0&&r.rasterSlices===0}""",timeout=30000)
            page.screenshot(path=output/"stage-01-selected.png")
            action=page.evaluate("""id=>{
                const bridge=PresentationBridge,begin=bridge.sync(state,stage).cursor;
                phaseAction();bridge.sync(state,stage);
                for(let i=0;i<8&&state.phase==='action';i++){tick(.05);bridge.sync(state,stage)}
                const event=bridge.readSince(begin);
                if(!event.events.some(e=>e.type==='PHASE_CHANGED'&&e.phase==='action'))throw Error('missing action event');
                if(!bridge.latest().units.some(u=>u.unitId===id))throw Error('missing deployed unit snapshot');
                return {id,events:event.events.length,round:state.round,phase:state.phase};
            }""", action["id"])
            page.wait_for_function("""()=>{const r=CoriumPixi.state();return r.directDisplay&&r.nativeByKind.elite>0&&r.nativePrimitives>0&&r.rasterSlices===0}""",timeout=30000)
            spatial=page.evaluate("""()=>{
                const cells=Array.from({length:64},(_,i)=>({x:i%8,y:Math.floor(i/8)}));
                const env=viewEnv();cells.sort((a,b)=>env.point(a.x,a.y).x-env.point(b.x,b.y).x);
                FieldSound.silence();audio('hit',cells[0]);const left=CoriumAudio.state().sfx.lastSpatial;
                FieldSound.silence();audio('hit',cells.at(-1));const right=CoriumAudio.state().sfx.lastSpatial;
                FieldSound.silence();return {left,right};
            }""")
            assert spatial["left"]["world"] and spatial["right"]["world"] and spatial["left"]["pan"]<spatial["right"]["pan"]
            print("Actual battlefield camera positions drive stereo and distance gain.",flush=True)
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
            const r=CoriumPixi.state(),s={stage:state.stageId,round:state.round,attempts:r.recoveryAttempts,frames:r.frames,legacyFrames:r.legacyFrames,contextRequests:globalThis.__qaStage2dRequests};
            if(s.legacyFrames||s.contextRequests||r.legacyContextAcquisitions)throw Error('Canvas2D was requested before the intentional WebGL loss');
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
                &&r.nativePaintState&&r.legacyFrames>0&&r.legacyContextAcquisitions===1&&globalThis.__qaStage2dRequests===1
        }""",arg=before,timeout=60000)
        recovered=page.evaluate("()=>CoriumPixi.state()")
        page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
        assert page.evaluate("n=>CoriumPixi.state().legacyFrames===n&&globalThis.__qaStage2dRequests===1",recovered['legacyFrames']), 'Emergency renderer continued during native gameplay'
        summary[-1]["webglRecovery"]={"before":before,"after":recovered}
        print("All 20 native battlefields requested zero stage Canvas2D contexts. Real WebGL loss used one isolated emergency context; native recovery stopped legacy frames.",flush=True)
        # Actual user-facing 5×5 skill book: open a common skill and wait for a complete automatic loop.
        page.evaluate("state=null;showMenu('skills')")
        page.locator('.bookTabs [data-kind="active"]').click()
        page.locator('[data-skill-key="active/C01"]').tap()
        demo=page.frame_locator('#skillFrame')
        demo.locator('#pixi-stage').wait_for(state="attached",timeout=30000)
        page.wait_for_function("""()=>{const w=document.querySelector('#skillFrame')?.contentWindow,r=w?.CoriumPixi?.state();return r?.mode==='pixi'&&r.directDisplay}""",timeout=30000)
        assert page.locator('.demoBox button').count()==0
        page.wait_for_function("""()=>{const w=document.querySelector('#skillFrame')?.contentWindow,r=w?.CoriumPixi?.state();return r?.mode==='pixi'&&r.directDisplay&&r.vfxSkills?.includes('C01')&&r.rasterSlices===0&&r.nativePaintState&&r.bitmapText&&r.missingGlyphs===0&&r.legacyFrames===0&&w.__qaStage2dRequests===0}""",timeout=30000)
        page.locator('#skillFrame').screenshot(path=output/"skill-book-c01.png")
        page.wait_for_function("Number(document.querySelector('#skillFrame')?.dataset.cycle)>1")
        print("Skill book: real C01 demo uses native PixiJS VFX; automatic replay succeeded.",flush=True)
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
            page=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=2,is_mobile=True,has_touch=True)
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
