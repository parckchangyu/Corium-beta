"""Real browser validation of the emitted Three.js BETA, no mock renderer."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from PIL import Image,ImageStat
import sys,json,runpy
root,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root.resolve())))
Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
report={"passed":False,"errors":[],"frames":[]}
def frame(page,name):
    fn=out/(name+".png")
    page.locator("canvas.corium-three-world").first.screenshot(path=str(fn),timeout=45000)
    im=Image.open(fn).convert("RGB");w,h=im.size
    crop=im.crop((int(w*.2),int(h*.18),int(w*.8),int(h*.85))).resize((96,96))
    std=sum(ImageStat.Stat(crop).stddev)/3
    colors=len(crop.quantize(colors=128).getcolors())
    report["frames"].append({"name":name,"size":[w,h],"colors":colors,"stddev":std})
    assert colors>=24 and std>7,("blank/low-information frame",report["frames"][-1])
    page.screenshot(path=out/(name+"-ui.png"))
try:
  with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage","--ignore-gpu-blocklist"])
    page=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
    page.on("pageerror",lambda e:report["errors"].append(str(e)))
    page.on("console",lambda m:report["errors"].append(m.text) if m.type=="error" and ("[CORIUM THREE]" in m.text or "THREE.WebGLProgram" in m.text or "Shader Error" in m.text) else None)
    page.on("response",lambda r:report["errors"].append(f"HTTP {r.status} {r.url}") if r.status>=400 and "/assets/three/" in r.url else None)
    alias=browser.new_page()
    alias.goto(url+"three-beta/?migration=1#keep",wait_until="domcontentloaded",timeout=60000)
    alias.wait_for_url(url+"?migration=1#keep",timeout=20000)
    alias.close()
    report["canonicalAlias"]=True
    page.goto(url,wait_until="load",timeout=90000)
    page.wait_for_function("()=>CoriumThree.state().loadState==='ready'",timeout=60000)
    assert page.evaluate("()=>!globalThis.PIXI&&!globalThis.CoriumPixi&&![...document.scripts].some(s=>/pixi-|coastal-master-v020/.test(s.src))")
    assert page.locator("#main").evaluate("m=>getComputedStyle(m).backgroundImage.includes('territos-orbit.webp')&&!m.querySelector('video')")
    # The same eight actions must fit on the smallest landscape layout.
    for width,height in [(568,320),(667,375),(932,430),(844,390)]:
      page.set_viewport_size({"width":width,"height":height})
      page.evaluate("()=>document.fonts.ready.then(()=>true)")
      layout=page.evaluate("""()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const buttons=[...document.querySelectorAll('.homeActions button')].map(b=>b.getBoundingClientRect());
        const copy=rect('.homeCopy'),row=rect('.homeActions'),mast=rect('.mast'),footer=rect('#homeFooter');
        const centers=buttons.map(b=>b.top+b.height/2);
        return {count:buttons.length,drift:Math.max(...centers)-Math.min(...centers),
          fits:buttons.every((b,i)=>b.right<=innerWidth+1&&(!i||buttons[i-1].right<=b.left+1)),
          space:[copy.top-mast.bottom,row.top-copy.bottom,footer.top-row.bottom],
          clean:!document.querySelector('#planetMission,.orbitalPin')&&!document.querySelector('.homeCopy p').textContent.includes('.')};
      }""")
      report.setdefault("home",{})[width]=layout
      top,bottom,foot=layout["space"]
      assert layout["clean"] and layout["count"]==8 and layout["fits"] and layout["drift"]<2,layout
      assert min(top,bottom,foot)>=-1 and abs(top-bottom)<3,layout
    page.screenshot(path=out/"home-landscape.png")
    page.locator('.homeLinks [data-page="archive"]').tap()
    page.locator('[data-rule]').filter(has_text='타격 판정').tap()
    assert page.locator('#archiveBody strong').all_text_contents()==['100%','200%','0%','0%']
    assert '공격으로 노린 칸' in page.locator('#archiveBody').inner_text()
    page.locator('[data-step="1"]').tap()
    assert page.locator('.followBoards figure').count()==3
    page.locator('.followBoards').scroll_into_view_if_needed()
    page.screenshot(path=out/"follow-guide.png")
    page.locator("#homeLink").tap()
    page.locator("#homeStart").tap()
    # Verify the release actually includes all four region paintings.
    report["regionArt"]=page.evaluate("""async ()=>{
      const main=document.getElementById('main'),result={};
      await document.fonts.ready;
      let top=null;
      for(const [index,zone] of SECTORS.entries()){
        document.querySelector('[data-stage="'+(index*5+1)+'"]').click();
        const rule=main.querySelector('.regionBrief');
        if(main.dataset.region!==zone.terrain||rule.innerText.trim()!==zone.rule)
          throw Error('Unexpected campaign rule '+zone.terrain);
        const y=main.querySelector('.routes').offsetTop;
        if(top!==null&&top!==y)throw Error('Stage selector shifted '+zone.terrain);
        top=y;
        const url=getComputedStyle(main).backgroundImage.split('url("').pop().split('")')[0];
        if(main.querySelector('video')||!url.endsWith('/'+zone.terrain+'.webp'))throw Error('Missing landscape '+zone.terrain);
        const art=new Image();art.src=url;await art.decode();
        if(art.naturalWidth<1500||art.naturalHeight<720)throw Error('Landscape resolution');
        result[zone.terrain]=[art.naturalWidth,art.naturalHeight];
      }
      return result;
    }""")
    assert len(report["regionArt"])==4
    stage_button=page.locator('[data-stage="1"]')
    if stage_button.is_visible():stage_button.tap()
    page.locator("#go").tap()
    skip=page.locator("#cinemaSkip")
    if skip.is_visible():skip.tap()
    page.wait_for_function("()=>typeof state!=='undefined'&&state?.stageId===1&&CoriumThree.state().mode==='three'&&CoriumThree.state().stage===1&&CoriumThree.state().frames>4&&CoriumThree.state().nativeTriangles===63516&&CoriumThree.state().actors>=6&&CoriumThree.state().props===5",timeout=90000)
    page.wait_for_function("()=>CoriumThree.gridInfo()?.segments===18&&CoriumThree.gridInfo().material===\'pixel-v1306\'&&CoriumThree.gridInfo().overlaySegments===18",timeout=15000)
    report["coastalArt"]=page.evaluate("""()=>{
      const art=CoriumThree.coastInfo(),map=seasonMap(1);
      if(!art||art.revision!=='coastal-v1302'||art.cells!==64||art.presets!==27||art.texture.join(',')!=='512,512'||art.pixelRevision!=='pixel-v1306'||art.texelsPerTile!==64||!art.nearest||art.mines!==3||art.decor.length<20)throw Error('Coastal art not fully installed');
      const blocked=new Set([...map.mines,...map.obstacles].map(p=>p.join(',')));
      for(const r of art.decor){
        const [x,y]=r.cell;
        if(x<1||x>6||y<1||y>6||blocked.has(r.cell.join(','))||r.height>.16||r.radius>.15||Math.abs(r.dx)+r.radius>.5||Math.abs(r.dz)+r.radius>.5||Math.hypot(r.dx,r.dz)-r.radius<.25)throw Error('Decoration overlaps tactical clearance '+JSON.stringify(r));
      }
      return art;
    }""")
    report["pixelActorLayer"]=page.evaluate("""()=>{
      const p=CoriumThree.pixelLayerInfo();
      if(!p||p.mode!=='selective-nearest-depth'||p.frames<1||p.scope.join(',')!=='elite,trooper,carrier'||p.terrain||p.ui||p.width!==p.world[0]||p.height!==p.world[1]||p.ratio!==1||CoriumThree.state().lighting?.mode!=="projected"||p.strength!==.44||p.landscape?.block!==2||p.landscape.strength!==.16||p.luminanceBands!==20||p.selectionStyle!=='silhouette-only')throw Error('Selective pixel pass '+JSON.stringify(p));
      const actors=CoriumThree.unitHudInfo();if(actors.length<6)throw Error('Missing troop HUD');
      for(const h of actors.filter(x=>!x.hidden)){
        if(!h.bar||Math.abs(h.body.top-h.bar.y-h.bar.height-6)>.01||Math.abs(h.bar.x+h.bar.width/2-h.x)>.01||h.x<h.body.left||h.x>h.body.right)throw Error('Detached HP bar '+JSON.stringify(h));
        if(h.rect.bottom>h.body.top-3.9)throw Error('HUD intersects actor body '+JSON.stringify(h));
        if(h.bar&&h.icons.some(i=>i.y+i.size/2>h.bar.y-3.9))throw Error('Icon intersects HP '+JSON.stringify(h));
        if(h.foreman&&(!h.bar||!h.icons.length))throw Error('Missing chief HP or insignia');
      }
      return {pixel:p,actors};
    }""")
    report["mineArt"]=page.evaluate("""()=>{
      const m=CoriumThree.mineInfo(),large=m.filter(x=>x.tier==='large'),small=m.filter(x=>x.tier==='small');
      if(large.length!==1||small.length!==2||large[0].yield!==20||small.some(x=>x.yield!==10||x.size[1]>=large[0].size[1]*.75||x.meshes>=large[0].meshes)||m.some(x=>x.size[0]>1.02||x.size[2]>1.02))throw Error('Mine model envelope '+JSON.stringify(m));
      return m;
    }""")
    report["exteriorArt"]=page.evaluate("""()=>{
      const a=CoriumThree.exteriorInfo();
      if(!a||a.revision!=='pixel-v1306'||a.sourceShoreRevision!=='exterior-v1303'||a.sourceTriangles!==63516||a.shoreSize.join(',')!=='512,512'||a.cliffSize.join(',')!=='256,256'||a.sandSize.join(',')!=='256,256'||a.waterSize.join(',')!=='128,128'||a.details.length<8)throw Error('Exterior pack missing '+JSON.stringify(a));
      for(const r of a.details){
        const edge=Math.max(Math.abs(r.x),Math.abs(r.z))-r.radius-Math.max(Math.abs(r.ground),Math.abs(r.ground+r.height))*1.54-4;
        if(Math.min(Math.abs(r.x),Math.abs(r.z))<2.78||edge<.045-1e-6||r.height>.17||r.radius>.16+1e-6)throw Error('Exterior intersects board/frontage '+JSON.stringify(r));
      }
      return a;
    }""")
    report["pixelDisplay"]=page.evaluate("""()=>{
      const r=CoriumThree.state(),cv=document.querySelector('.corium-three-world');
      if(r.worldRatio<.999||r.gridOverlaySegments!==18||cv.style.imageRendering!=='auto')throw Error('HD world or crisp grid missing');
      return {worldRatio:r.worldRatio,worldPixels:r.bufferPixels,gridOverlay:r.gridOverlaySegments};
    }""")
    report["unitArt"]=page.evaluate("""async()=>{
      const designs=CoriumThree.unitArtInfo(),byId=new Map(designs.map(a=>[a.id,a]));
      if(designs.length!==63||new Set(designs.map(a=>a.signature)).size!==63||designs.some(a=>a.revision!=='unit-v1313'||(a.id==='U01'?a.sourceSha256!=='cac8e01ca31020bdd33b852cf6199a493390ad72faf07a2ffb04790bfbedf17d'||a.triangles!==18718||a.bones!==6||a.texture.join(',')!=='1024,1024':a.triangles>14500||a.anatomy.headUnits<6.35||a.anatomy.headUnits>6.9||a.anatomy.legRatio<.42||a.anatomy.legRatio>.44)))throw Error('Native unit design set');
      const assets=await fetch('./assets/three/unit-art-manifest-v1313.json').then(r=>r.json());
      if(!assets.passed||assets.unchangedModels!==60||assets.signaturePilot.join(',')!=='U01,B08,A01'||Object.keys(assets.units).length!==60||Object.keys(assets.troopers).length!==3)throw Error('Unit asset pack missing');
      const glyphs=[...SkillCatalog.entries(),...SkillCatalog.ultimates()].map(s=>symbols[s.icon]);
      if(glyphs.length!==94||glyphs.some(d=>!d)||new Set(glyphs).size!==94)throw Error('Missing or duplicate skill symbols');
      const commandGlyphs=[symbols['skill-C09'],symbols.pursue786];
      if(commandGlyphs.some(d=>!d)||new Set([...glyphs,...commandGlyphs]).size!==96)throw Error('Missing or duplicate action command symbols');
      const royals=UNITS.filter(u=>u.faction==='monarch');
      if(royals.length!==20||SkillCatalog.entries().filter(s=>s.kind==='active').length!==80||SkillCatalog.entries().filter(s=>s.kind==='passive').length!==10)throw Error('Season 1 roster or skills');
      if(UNITS.some(u=>u.activeSkills.join()!=='P'+u.id||u.actionCommands?.join()!=='evade,pursue'))throw Error('Action commands and signature skills');
      await Promise.all(royals.map(async u=>{
        const pic=new Image();pic.src=PortraitArt.url(u.id);await pic.decode();
        if(!pic.naturalWidth||!tokenUrl(u).endsWith(u.id+'.webp?v=1423')||!tokenUrl(u,true).endsWith('monarch-back.webp?v=1423'))throw Error('Monarch token '+u.id);
      }));
      for(const u of UNITS.filter(u=>u.faction!=='monarch')){
        const a=byId.get(u.id),b=assets.units[u.id];
        if(!a||!b||a.name!==u.name||a.faction!==u.faction||a.role!==u.role||a.stats.cost!==u.cost||a.signature!==b.signature||b.portraitStyle!=='illustrated-original'||b.tokenStyle!=='original-portrait-relief'||!a.skillIds.includes('C09')||u.personalPassives.length||!PortraitArt.url(u.id).endsWith(u.id+'.webp?v=1503')||!tokenUrl(u).endsWith(u.id+'.webp?v=1419'))throw Error('Unit art/data mismatch '+u.id);
      }
      const plan=await fetch('./assets/three/unit-art-v1313.json').then(r=>r.json());
      for(const [id,sig] of Object.entries(plan.contract.unchangedSignatures)){if(byId.get(id)?.signature!==sig)throw Error('Non-pilot model changed '+id)}
      for(const id of ['U01','B08','A01'])if(!byId.get(id)?.sculpt)throw Error('Pilot sculpture missing '+id);
      const live=CoriumThree.actorInfo();if(live.length<6||live.some(r=>r.revision!=='unit-v1313'||!byId.has(r.id)||byId.get(r.id).signature!==r.signature))throw Error('Live models not connected');
      return {designs:designs.length,portraits:Object.keys(assets.units).length,troopers:Object.keys(assets.troopers).length,live};
    }""")
    report["carrierArt"]=page.evaluate("""()=>{
      const m=CoriumThree.carrierArtInfo(),factions=['union','astra','black_comet'];
      for(const f of factions){
        const a=m[f],key=FactionRegistry.get(f).color.toLowerCase();if(!a||a.revision!=='carrier-v1308'||a.parts<100||a.batches!==2||a.aspect<2.7||a.size[2]>3.80||a.size[1]>1.18||a.triangles>18000||a.keyColor!==key||a.keyVertices<500||a.supportVertices<200||a.colors<10||a.tech.length!==4)throw Error('Carrier art envelope '+JSON.stringify(a));
      }
      if(new Set(factions.map(f=>m[f].concept)).size!==3||new Set(factions.map(f=>m[f].triangles)).size!==3)throw Error('Identical carrier models');
      return m;
    }""")
    frame(page,"coastal-stage1")
    report["finale"]=runpy.run_path(str(Path(__file__).with_name("check-finale.py")))["check_finale"](page)
    report["relock"]=runpy.run_path(str(Path(__file__).with_name("check-relock.py")))["check_relock"](page)
    report["initial"]=page.evaluate("()=>({render:CoriumThree.state(),units:state.captains.length,troops:state.troops.length,phase:state.phase,round:state.round,mines:state.mines,obstacles:state.obstacles})")
    assert page.locator(".version").first.text_content().strip()=="v1.798 · BETA"
    report["roster"]=page.evaluate("""()=>{const names={M16:"초대 니벨",M09:"제17대 트리스",U01:"존 머서",U02:"아다 오코예",U04:"나디아 누르",U05:"루카스 리마",U08:"잉가 달",U09:"클라라 볼프",U10:"마테오 레온",U12:"사미르 알리",U13:"니아 키마니",U14:"파리드 아민",U18:"엘리 아사레",U19:"마르타 노박"},costs={B12:215,B14:215,A14:220,M09:245};if(UNITS.length!==80||UNITS.filter(u=>u.faction==="union").some(u=>Array.from(u.name).length>6))throw Error("Roster identity");for(const [id,name] of Object.entries(names))if(unitById(id).name!==name)throw Error("Roster name "+id);for(const [id,cost] of Object.entries(costs))if(unitById(id).cost!==cost)throw Error("Roster price "+id);return {count:UNITS.length,names,costs};}""")
    report["projection"]=page.evaluate("""()=>{
      const tests=[],carrierCases=[];const expected=seasonMap(1);
      if(JSON.stringify(expected.mines)!==JSON.stringify(state.mines)||JSON.stringify(expected.obstacles)!==JSON.stringify(state.obstacles))throw Error('simulation map changed');
      let maxError=0,maxAreaError=0,maxGridError=0;
      const before=JSON.stringify({sites:state.site,mines:state.mines,obstacles:state.obstacles});
      // Render the exact real match in an isolated canvas for all four continuous camera headings.
      const host=document.createElement('div');host.style.cssText='position:fixed;left:-2000px;top:0;width:844px;height:390px;pointer-events:none;';document.body.append(host);const cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;';host.append(cv);
      for(let turn=0;turn<4;turn++)for(const transit of [false,true]){
        const from=(4-turn)%4,to=(from+3)%4;
        const sc={...state,site:[transit?to:from,(from+2)%4],voyages:transit?[{from,delta:-1,at:state.elapsed-.6},null]:[]};
        const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,{zoom:transit?1.85:1.42,dx:0,dy:0},state.elapsed));
        if(!CoriumThree.begin(cv,844,390,1,e,sc,state.elapsed,false,[]))throw Error('Three render heading '+turn);
        const grid=CoriumThree.gridInfo(),axes={x:new Set(),y:new Set()};
        const labels=sc.mineFaces.flatMap((faces,index)=>faces.map(p=>({x:p.x,y:p.y,number:index+1})));
        if(labels.length!==4||JSON.stringify(grid.miningTiles)!==JSON.stringify(labels))throw Error('Mining tiles shifted on rotation '+turn);
        const carriers=CoriumThree.carrierInfo();
        if(carriers.length!==2||carriers.some(c=>c.clearance<.1199||c.scale!==.86||c.art!=='carrier-v1308'))throw Error('Actual native carrier covers tactical cells '+JSON.stringify(carriers));
        for(const c of carriers){
          const pose=TerritosWorld.pose(e,c.side),mid={x:c.hull.reduce((sum,p)=>sum+p.x,0)/c.hull.length,y:c.hull.reduce((sum,p)=>sum+p.y,0)/c.hull.length};
          if(!CoriumThree.carrierHit(pose,mid.x,mid.y))throw Error('Carrier hitbox does not follow native hull');
          for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p=e.gridPoint(x,y);if(CoriumThree.carrierHit(pose,p.x,p.y))throw Error('Carrier steals a tile tap')}
        }
        carrierCases.push({turn,transit,carriers:carriers.map(c=>({side:c.side,faction:c.faction,clearance:c.clearance,push:c.push}))});
        if(!grid||grid.cells!==64||grid.segments!==18||grid.points.length!==36||grid.overlaySegments!==18||!(grid.opacity<=.23&&grid.outerOpacity<=.35&&grid.opacity>0))throw Error('8x8 grid cardinality');
        for(let j=0;j<grid.points.length;j+=2){
          const a=grid.points[j],b=grid.points[j+1];
          if(a.z!==0||b.z!==0)throw Error('Grid datum not planar');
          if(a.x===b.x&&Math.abs(a.y-b.y)===8)axes.x.add(a.x);
          else if(a.y===b.y&&Math.abs(a.x-b.x)===8)axes.y.add(a.y);
          else throw Error('Bent or shortened grid line');
          for(const p of [a,b]){
            const u=CoriumThree.projected(p.x,p.y,p.z),v=e.plane(p.x,p.y),err=Math.hypot(u.x-v.x,u.y-v.y);
            maxGridError=Math.max(maxGridError,err);if(err>.001)throw Error('Visible grid and logical plane disagree '+err);
          }
        }
        for(const axis of Object.values(axes))for(let k=0;k<=8;k++)if(!axis.has(k-.5))throw Error('Missing regular line '+k);
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const logical=e.gridPoint(x,y),real=CoriumThree.projected(x,y,0),pick=e.pickGrid(logical.x,logical.y);
          const err=Math.hypot(real.x-logical.x,real.y-logical.y);maxError=Math.max(maxError,err);
          if(err>.001||pick.x!==x||pick.y!==y)throw Error('Native camera projection '+turn+' '+x+','+y+' '+err);
          const p=e.tileOutline(x,y);let area=0;for(let k=0;k<4;k++){const a=p[k],b=p[(k+1)%4];area+=a.x*b.y-a.y*b.x}
          const areaError=Math.abs(Math.abs(area)/2-1932*e.scale**2);maxAreaError=Math.max(maxAreaError,areaError);
          if(areaError>.001)throw Error('Unequal cell area '+x+','+y+' '+areaError);
        }
        for(const [x,y] of [[-.6,3],[7.6,3],[3,-.6],[3,7.6]]){
          const p=e.plane(x,y),hit=e.pickGrid(p.x,p.y);if(hit.x!==-1||hit.y!==-1)throw Error('Exterior picked as board');
        }
        tests.push({turn,transit,rotation:e.rotation,cells:64,segments:grid.segments});
      }
      // Exhaust all faction hulls, four berth headings, and 13 positions
      // around each adjacent voyage in both directions, at close zoom.
      const gridModes=[];for(const [mode,phase,showcase,expected] of [['idle','command',false,.16],['targeting','command',false,.23],['idle','action',false,.075],['idle','command',true,.08]]){
        const sc={...state,phase,site:[0,2],voyages:[]},e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,{zoom:1.42,dx:0,dy:0},state.elapsed));e.gridMode=mode;
        if(!CoriumThree.begin(cv,844,390,1,e,sc,state.elapsed,showcase,[]))throw Error('Grid tone render');const g=CoriumThree.gridInfo();if(g.opacity!==expected||g.overlaySegments!==18||g.cells!==64)throw Error('Grid tone mismatch '+JSON.stringify(g));gridModes.push({mode:g.mode,opacity:g.opacity,outer:g.outerOpacity});
      }
      const hullCases=[];for(const faction of ['union','black_comet','astra'])for(let from=0;from<4;from++)for(const delta of [-1,1])for(let k=0;k<=12;k++){
        const to=(from+delta+4)%4,t=k/12*1.2,sc={...state,teams:[faction,faction],site:[to,(from+2)%4],voyages:[{from,delta,at:state.elapsed-t},null]};
        const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,{zoom:2.60,dx:0,dy:0},state.elapsed));
        for(const side of [0,1]){const p=TerritosWorld.pose(e,side);
          if(!p.visual||p.visual.clearance<.1199||!Number.isFinite(p.visual.push)||p.visual.push>4)throw Error('Carrier trajectory clearance '+JSON.stringify({faction,from,delta,k,side,p}));
          hullCases.push(p.visual.clearance);
        }
      }
      if(before!==JSON.stringify({sites:state.site,mines:state.mines,obstacles:state.obstacles}))throw Error('Projection changed match');
      const stages=[];
      for(let n=2;n<=20;n++){
        const layout=seasonMap(n),sc={...state,mines:layout.mines,mineFaces:mineWorkTiles(layout.mines,n),obstacles:layout.obstacles,environment:{},site:[0,2],voyages:[]};
        const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,n,false,{zoom:1.42,dx:0,dy:0,orbit:n*.217},state.elapsed));
        if(!CoriumThree.begin(cv,844,390,1,e,sc,state.elapsed,false,[]))throw Error('Stage render '+n);
        const filters=CoriumThree.pixelLayerInfo();
        if(filters.ratio!==1||filters.strength!==.44||filters.landscape?.strength!==.16||filters.landscape.block!==2)throw Error('Stage filters '+n);
        if(Math.abs(e.rotation-n*.217)>1e-6)throw Error('Free camera '+n);
        const s=CoriumThree.state();if(s.stage!==n||s.triangles<100||s.props!==layout.mines.length+layout.obstacles.length)throw Error('Stage geometry '+n);
        const marks=CoriumThree.gridInfo().miningTiles;
        if(marks.map(p=>p.number).join(',')!=='1,1,2,3'||marks.some(p=>!sc.mineFaces[p.number-1].some(q=>q.x===p.x&&q.y===p.y)))throw Error('Wrong mining marks '+n);
        const ore=CoriumThree.mineInfo();if(ore.filter(m=>m.yield===20).length!==1||ore.filter(m=>m.yield===10).length!==2)throw Error('Regional mine art '+n);
        if(n<=5&&(!e.master||s.nativeTriangles!==63516||CoriumThree.gridInfo()?.segments!==18||CoriumThree.coastInfo()?.cells!==64))
          throw Error('Coastal stage '+n+' lost its native floor or grid');
        if(n>5&&s.nativeTriangles)throw Error('Coastal geometry leaked into '+n);
        if(n>5&&(!s.region||s.region.key!==sectorFor(n).terrain||!s.region.reliefTriangles))throw Error('Missing regional art '+n);
        if(!e.master||CoriumThree.gridInfo()?.overlaySegments!==18)throw Error('Non-planar tactical grid '+n);
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const p=e.gridPoint(x,y),q=CoriumThree.projected(x,y,0),hit=e.pickGrid(p.x,p.y);
          if(hit.x!==x||hit.y!==y||Math.hypot(p.x-q.x,p.y-q.y)>.001)throw Error('Stage '+n+' pick '+x+','+y);
        }
        stages.push({stage:n,triangles:s.triangles,props:s.props,mines:ore,art:s.region?.key??'quay'});
      }
      CoriumThree.release(cv);host.remove();
      return {tests,maxError,maxAreaError,maxGridError,carrierCases,gridModes,hullCases:hullCases.length,minCarrierClearance:Math.min(...hullCases),otherStages:stages};
    }""")
    # Render each faction pair through the real in-game world renderer,
    # on a visible isolated canvas with the exact Stage 1 battlefield.
    # These are actual game-engine captures, not generated concept artwork.
    for faction,opponent in [("union","astra"),("black_comet","union"),("astra","black_comet")]:
        page.evaluate("""([faction,opponent])=>{
          const host=document.createElement('div');host.id='carrierArtCapture';host.style.cssText='position:fixed;inset:0;z-index:99999;background:#163e50;pointer-events:none;';document.body.append(host);
          const cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;';host.append(cv);
          const sc={...state,teams:[faction,opponent],site:[0,2],voyages:[],captains:[],troops:[]};
          const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,{zoom:1.42,dx:0,dy:0},state.elapsed));
          if(!CoriumThree.begin(cv,844,390,1,e,sc,state.elapsed,false,[]))throw Error('Carrier native capture');
          const art=CoriumThree.carrierInfo();if(art.length!==2||art.some(a=>a.clearance<.1199))throw Error('Carrier capture clearance');
          window.__carrierCapture=cv;
        }""",[faction,opponent])
        page.locator("#carrierArtCapture canvas.corium-three-world").screenshot(path=out/("carrier-"+faction+".png"),timeout=45000)
        page.evaluate("()=>{CoriumThree.release(window.__carrierCapture);document.querySelector('#carrierArtCapture').remove();delete window.__carrierCapture}")
    # Native Stage 1 art review, isolated from the authoritative match.
    # All three pilot meshes appear together at gameplay scale.
    page.evaluate("""()=>{
      const host=document.createElement('div');host.id='signatureReview';host.style.cssText='position:fixed;inset:0;z-index:99999;background:#163e50;pointer-events:none';document.body.append(host);
      const cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%';host.append(cv);
      const units=['U01','B08','A01'].map((id,j)=>({...unitById(id),x:2+j,y:4,side:j===1?1:0,live:true,curhp:unitById(id).hp,route:[],order:{to:{x:2+j,y:5}},anim:0}));
      const sc={...state,teams:['union','black_comet'],site:[0,2],voyages:[],captains:units,troops:[],skillCues:[],passiveCues:[],fallen:[],zones:[],damageCues:new Map(),deliveryCues:[]};
      const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,{zoom:1.70,dx:0,dy:0},state.elapsed));
      if(!CoriumThree.begin(cv,844,390,1,e,sc,state.elapsed,true,[]))throw Error('Signature hero stage render');
      const rows=CoriumThree.actorInfo();if(rows.length!==3||rows.some(u=>!u.sculpt)||rows.find(u=>u.id==='U01')?.sourceSha256!=='cac8e01ca31020bdd33b852cf6199a493390ad72faf07a2ffb04790bfbedf17d')throw Error('Signature hero actor binding');
      window.__signatureReview=cv;
    }""")
    page.locator("#signatureReview canvas.corium-three-world").screenshot(path=out/"unit-reboot-stage1.png",timeout=45000)
    page.evaluate("()=>{CoriumThree.release(window.__signatureReview);document.querySelector('#signatureReview').remove();delete window.__signatureReview}")
    assert page.locator("canvas.corium-three-world").count()==1
    # Return to real input canvas, not the offscreen projection probe.
    page.wait_for_function("()=>CoriumThree.state().stage===1&&CoriumThree.state().directDisplay",timeout=30000)
    # A spreading quarter-turn rotates the live stage without changing its scale.
    page.evaluate("()=>resetBattleCamera()")
    def camera_pose():
        return page.evaluate("()=>[currentZoom(),viewEnv().scale,cam.orbit||0,cam.dx,cam.dy]")
    base=camera_pose()
    x,y=page.evaluate("()=>{const b=c.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}")
    session=page.context.new_cdp_session(page)
    def touch(kind,dx,dy):
        session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[
            dict(id=1,x=x-45,y=y),dict(id=2,x=x-45+dx,y=y+dy)]))
    touch('touchStart',90,0)
    touch('touchMove',175,0)
    spread=camera_pose()
    touch('touchMove',100,55)
    touch('touchMove',0,75)
    session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    session.detach()
    rotated=camera_pose()
    assert spread==base and abs(rotated[2]+1)<.01,(base,spread,rotated)
    assert rotated[:2]==base[:2] and rotated[3:]==base[3:],(base,rotated)
    before=page.evaluate("()=>CoriumThree.state().frames")
    page.mouse.move(x,y)
    page.mouse.wheel(0,-120)
    page.wait_for_function("a=>CoriumThree.state().frames>a+2",arg=before,timeout=20000)
    assert camera_pose()==rotated
    report["fieldCamera"]=dict(base=base,spread=spread,rotated=rotated)
    frame(page,"coastal-rotation")
    page.evaluate("()=>resetBattleCamera()")
    assert camera_pose()==base
    report["voyage"]=page.evaluate("""async()=>{
      const from=state.site[0],enemy=state.site[1],to=[(from+1)%4,(from+3)%4].find(i=>i!==enemy);
      if(state.phase!=='command')commandStart();
      state.events=state.events.filter(e=>e.type!=='carrier');
      state.events.push({type:'carrier',side:0,site:to});
      const start=state.elapsed;phaseAction();
      const samples=[];
      return await new Promise((resolve,reject)=>{
        const deadline=performance.now()+30000;
        const tick=()=>{
          const e=viewEnv(),age=state.elapsed-start,render=CoriumThree.state();
          if(render.mode!=='three'||render.nativeTriangles!==63516)reject(Error('Renderer lost during voyage'));
          else if(age>=1.25&&state.site[0]===to){if(!samples.some(s=>Math.abs(s.rotation-Math.round(s.rotation))>.01))reject(Error('No intermediate native camera angle'));else resolve({from,to,samples});}
          else if(performance.now()>deadline)reject(Error('Carrier voyage timeout '+JSON.stringify({age,phase:state.phase,paused:state.pause,site:state.site,from,to,frames:render.frames,lastSubmitMs:render.lastSubmitMs,samples:samples.slice(-12)})));
          else {samples.push({age,rotation:e.rotation,ms:performance.now(),frames:render.frames,submitMs:render.lastSubmitMs});requestAnimationFrame(tick);}
        };requestAnimationFrame(tick);
      });
    }""")
    frame(page,"coastal-carrier-arrival")
    report["final"]=page.evaluate("()=>({render:CoriumThree.state(),phase:state.phase,round:state.round,resources:state.corium,bridge:PresentationBridge.latest()?.stage})")
    assert report["final"]["render"]["legacyFrames"]==0 and not report["final"]["render"]["pixiLoaded"]
    page.evaluate("()=>showCarrier()")
    assert page.locator('.mineRoutes button').evaluate_all(
      r"""bs=>bs.length===3&&bs.every((b,i)=>b.firstElementChild.textContent===String(i+1)&&/^\d+기$/.test(b.lastElementChild.textContent)&&b.children.length===2)""")
    hint=page.locator('.mineRoutes #mineRouteHint')
    assert hint.is_visible() and hint.text_content()=='경로 변경 시 채굴 재시작'
    assert page.locator('.mineRoutes button[aria-describedby="mineRouteHint"]').count()==3
    assert page.locator('.carrierDock .berthTip').count()==0
    page.screenshot(path=out/"carrier-orders.png")
    page.evaluate("()=>hidePanels()")
    # Test real deployment (the unchanged simulation creates a live unit).
    report["deployment"]=page.evaluate("""()=>{
      if(state.phase!=='command')commandStart();
      const id='U01'; state.hand=[id,...state.hand.filter(other=>other!==id)]; state.corium[0]=Math.max(state.corium[0],deployCost(0,id));
      const t=border(state.site[0]).find(t=>deploymentCell(0,t));
      if(!id||!t||!deployElite(0,id,t))throw Error('Unable to deploy an affordable elite');
      return {id,x:t.x,y:t.y,captains:state.captains.filter(u=>u.live).length};
    }""")
    page.wait_for_function("id=>state.captains.some(u=>u.live&&u.id===id)&&CoriumThree.state().actors===state.captains.filter(u=>u.live).length+state.troops.filter(u=>u.hp>0).length",arg=report["deployment"]["id"],timeout=20000)
    page.wait_for_function("CoriumThree.unitHudInfo().some(h=>h.id==='U01'&&!h.hidden&&h.bar)",timeout=20000)
    report["eliteHud"]=page.evaluate("""()=>{
      const rows=CoriumThree.unitHudInfo().filter(h=>!h.hidden&&h.id==='U01');
      if(!rows.length||rows.some(h=>!h.bar||Math.abs(h.body.top-h.bar.y-h.bar.height-6)>.01||Math.abs(h.bar.x+h.bar.width/2-h.x)>.01||h.x<h.body.left||h.x>h.body.right||h.icons.some(i=>i.y+i.size/2>h.bar.y-3.9)))throw Error('Elite bar intersects real mesh '+JSON.stringify(rows));
      return rows;
    }""")
    frame(page,"coastal-elite-deployed")
    # Exercise the real roster renderer with separate presentation-only objects.
    report["rosterFeedback"]=page.evaluate("""()=>{
      const original=state;
      const u=state.captains.find(c=>c.live&&c.id==='U01');
      const a={...u,deployment:101,feedback:null},b={...u,deployment:102,side:1,feedback:null};
      try{
        state={...state,captains:[a,b],elapsed:10,skillCues:[],ultimateCues:[],passiveCues:[],damageCues:new Map()};
        const read=()=>{updateSlots();return [...document.querySelectorAll('.deployedSide')].map(x=>x.querySelector('.slotReadout').textContent).join('|')};
        const results=[];
        DeploymentHUD.strike({source:a,target:b,result:'hit'},5);
        results.push(read());
        const text=document.querySelector('#left [data-side="1"] .slotReadout em');
        if(!text||getComputedStyle(text).backgroundColor!=='rgba(0, 0, 0, 0)'||getComputedStyle(text).color!=='rgb(255, 82, 82)')throw Error('Hit style');
        state.elapsed++;
        state.passiveCues.push({unit:a,type:'resonance',at:state.elapsed});
        DeploymentHUD.heal(a,2);results.push(read());
        state.elapsed+=.35;results.push(read());
        state.elapsed+=2;
        DeploymentHUD.strike({source:a,target:b,steelwing:true,steelwingRate:.5},20);
        results.push(read());
        return results;
      }finally{state=original;updateSlots()}
    }""")
    assert report["rosterFeedback"]==['|타격 −5','공명|','회복 +2|','|체력 −50%'],report["rosterFeedback"]
    # At 844x390 the full six-slot roster fits one row below center.
    report["rosterLayout"]=page.evaluate("""()=>{
      const bounds=el=>el.getBoundingClientRect(), app=bounds(document.querySelector('#app'));
      const list=bounds(document.querySelector('#left'));
      const slots=[...document.querySelectorAll('#left .slotWrap')].map(bounds);
      const step=slots[1].top-slots[0].top, shift=list.top+list.height/2-(app.top+app.height/2);
      if(slots.length!==6||step<=0||Math.abs(shift-step)>1||slots[5].bottom>app.bottom-5)
        throw Error('Roster position '+JSON.stringify({step,shift,list,app}));
      return {step,shift,bottomGap:app.bottom-slots[5].bottom};
    }""")
    # The real deployed elite's command portrait and clickable artifact must
    # point to the rendered asset whose model signature matches its live rig.
    deployed=report["deployment"]["id"]
    page.evaluate("id=>showCaptain(state.captains.find(u=>u.live&&u.side===0&&u.id===id))",deployed)
    page.wait_for_function("id=>{const i=document.querySelector('.commandPortrait img');return i?.complete&&i.naturalWidth===256&&i.src.includes(id+'.webp?v=1503')}",arg=deployed,timeout=15000)
    report["commandCells"]=page.evaluate("""()=>{
      const row=document.querySelector('.eliteDock .commandActions');
      const buttons=[...row.querySelectorAll(':scope > button')];
      const sizes=new Set(buttons.map(b=>b.offsetWidth+'x'+b.offsetHeight));
      const visible=e=>e?.getBoundingClientRect().width>0&&getComputedStyle(e).visibility==='visible';
      if(sizes.size!==1 || row.querySelector('[data-mode=move] span').textContent!=='이동' ||
        buttons.some(b=>!visible(b.querySelector('svg'))) ||
        [...row.querySelectorAll('i em')].some(visible))throw Error('command cells '+[...sizes]);
      return [...sizes];
    }""")
    page.screenshot(path=out/"unit-command-portrait.png")
    # Isolate the real dock styles from the battle clock for repeatable action frames.
    dock=browser.new_page(device_scale_factor=2)
    markup=page.evaluate("""()=>{
      const row=document.querySelector('.eliteDock .commandActions').cloneNode(true);
      row.setAttribute('data-action','');
      const card=(attrs,symbol,name,value,arc)=>{
        const b=document.createElement('button');
        for(const [key,v] of Object.entries(attrs))b.setAttribute('data-'+key,v);
        b.innerHTML=CaptainHUD.dial(symbol,'remaining')+'<span>'+name+'</span>';
        const e=b.querySelector('em');e.hidden=false;e.textContent=value;
        e.style.setProperty('--arc',arc+'deg');return b;
      };
      row.querySelectorAll('[data-skills],[data-energy-skill],[data-ultimate]').forEach(b=>b.remove());
      for(const [mode,key,title,n,deg] of [['move','move','이동','1',90],['attack','strike','공격','12',256]]){
        const b=card({mode,ring:''},key,title,n,deg);b.disabled=true;
        row.querySelector('[data-mode='+mode+']').replaceWith(b);
      }
      const hero=unitById('U05');
      row.append(card({'action-command':'evade',status:'COOLDOWN'},'skill-C09','긴급 회피','2',120),
        card({'action-command':'pursue',status:'COOLDOWN'},'pursue786','추격','3',0));
      row.insertAdjacentHTML('beforeend',EnergyHUD.chip(hero));
      return [...document.querySelectorAll('link[rel=stylesheet]')].map(l=>'<link rel="stylesheet" href="'+l.href+'">').join('')+
        '<div id="app"><div id="modal" class="open actionDock eliteDock">'+row.outerHTML+'</div></div>';
    }""")
    dock.set_content("<!doctype html><html lang=ko>"+markup+"</html>")
    for width in (844,932,568):
      dock.set_viewport_size({"width":width,"height":390})
      dock.evaluate("""width=>{
        if(width===932){
          const e=document.querySelector('[data-mode=attack] em');
          e.textContent='4';e.style.setProperty('--arc','300deg');
        }
        const skill=document.querySelector('[data-energy-skill]'),timer=skill.querySelector('em');
        timer.hidden=false;timer.textContent='9%';timer.style.setProperty('--arc','32deg');skill.dataset.ring='';
        const rect=e=>e.getBoundingClientRect(),mid=r=>r.left+r.width/2;
        for(const b of document.querySelectorAll('.commandActions>button')){
          const svg=rect(b.querySelector('svg')),title=rect(b.querySelector('span')),r=rect(b);
          const em=b.querySelector('em:not([hidden])');
          if(Math.abs(mid(svg)-mid(r))>1||svg.width<.37*r.width||title.top<svg.bottom-1||
             title.bottom>r.bottom+1||title.width>r.width+1)throw Error('Icon/label '+b.outerHTML);
          if(!em)continue;
          const ring=rect(em),range=document.createRange();
          range.selectNodeContents(em);
          const number=range.getBoundingClientRect();
          if(Math.abs(mid(number)-mid(svg))>1.5||Math.abs(number.top+number.height/2-svg.top-svg.height/2)>2||
             number.width>ring.width||getComputedStyle(em,'::before').backgroundImage!=='none')
            throw Error('Off-center count or extra rim '+em.outerHTML);
          if(Math.abs(mid(ring)-mid(svg))>1||Math.abs(ring.top+ring.height/2-svg.top-svg.height/2)>1||
             ring.width<svg.width||ring.bottom>title.top+1||!getComputedStyle(em).backgroundImage.includes('conic-gradient'))
            throw Error('Overlay '+b.outerHTML);
        }
      }""",width)
      dock.locator('.commandActions').screenshot(path=out/f'action-dock-{width}.png')
    assert page.locator('#readyBtn').count()==0
    # Verify the whole command dock, including its identity, at either side of the former ready offset.
    report["dockCenter"]=[]
    for width in (568,667,812,844,890,932):
      dock.set_viewport_size({"width":width,"height":390})
      report["dockCenter"].append(dock.evaluate("""()=>{
        const panel=document.querySelector('#modal'),app=document.querySelector('#app');
        if(!panel.querySelector('.commandName'))panel.insertAdjacentHTML('afterbegin',
          '<button class="commandPortrait"></button><div class="commandName"><small>연합 · 수호</small><strong>존 머서</strong></div>');
        const result=[innerWidth];
        for(const kind of ['eliteDock','carrierDock']){
          panel.className='open actionDock '+kind;
          const p=panel.getBoundingClientRect(),a=app.getBoundingClientRect();
          const dx=(p.left+p.right-a.left-a.right)/2;
          if(!p.width||Math.abs(dx)>1||p.bottom>a.bottom+1)throw Error('Dock offset '+kind+' '+[innerWidth,dx,p.bottom,a.bottom]);
          result.push(dx);
        }
        return result;
      }"""))
    dock.close()
    page.locator(".commandPortrait").click()
    page.wait_for_function("id=>{const i=document.querySelector('#recruitOverlay .tokenFront img');return i?.complete&&i.naturalWidth===448&&i.src.includes(id+'.webp?v=1419')}",arg=deployed,timeout=15000)
    page.screenshot(path=out/"unit-token-inspect.png")
    report["unitLinks"]=page.evaluate("id=>({id,portrait:PortraitArt.url(id),token:tokenUrl(unitById(id)),live:CoriumThree.actorInfo().find(r=>r.id===id&&r.side===0)})",deployed)
    page.evaluate("()=>{closeToken();hidePanels()}")
    page.wait_for_function("()=>!document.querySelector('#recruitOverlay').classList.contains('open')",timeout=10000)
    # Recreate the player's R05 HUD without advancing the live WebGL scene.
    report["volleyClock"]=page.evaluate("""()=>{
      const saved=state;
      try{
        const unit={...saved.captains.find(u=>u.live&&u.id==='U01'),...unitById('B12'),
          commands:['attack'],actionIndex:0,actionAt:0,attackClosed:false,shotsFired:4,
          order:{kind:'attack',budget:23,remaining:19,to:{x:4,y:4}}};
        state={...saved,phase:'action',time:1.5,round:5,pause:false,settlingCommand:false,
          energyCombat:true,actionBudget:30,actionMinimum:30,captains:[unit]};
        const panel=document.createElement('div');
        panel.innerHTML='<button data-mode="attack"><i class="commandDial"><em></em></i><span>공격</span></button>';
        function read(){
          updateHUD();CaptainHUD.sync(unit,panel);
          return [document.getElementById('phaseLabel').textContent,
            document.getElementById('timerText').textContent,panel.querySelector('em').textContent];
        }
        const active=read();
        unit.actionIndex=1;unit.order.remaining=0;state.time=28.5;
        const end=read();
        Object.assign(unit,{commands:[],order:null,autoMoveLeft:1,autoShotsLeft:4,energy:91,side:0});
        panel.innerHTML='<button data-mode="move">'+CaptainHUD.dial('move','moveRemaining')+'</button>'+
          '<button data-mode="attack">'+CaptainHUD.dial('strike','strikeRemaining')+'</button>'+
          EnergyHUD.chip(unit)+'<div class="orderStrip"></div>';
        CaptainHUD.sync(unit,panel);EnergyHUD.sync(unit,panel);EnergyHUD.orderLine(panel,unit,state);
        const counters=[...panel.querySelectorAll('em')].map(el=>el.textContent);
        if(panel.querySelector('.orderStrip')||counters.join()!=='1,4,9%')throw Error('Action counters '+counters);
        unit.energy=100;EnergyHUD.sync(unit,panel);
        if(panel.querySelector('[data-energy-skill] em').textContent!=='0%')throw Error('Charge complete');
        return [active,end];
      }finally{state=saved;updateHUD()}
    }""")
    assert report["volleyClock"]==[['R05/50 · 액션','00:29','19'],['R05/50 · 액션','00:02','0']],report["volleyClock"]
    # Use the real encyclopedia and iframe controls, not a mocked demo.
    page.evaluate("()=>showMenu('skills')")
    assert page.locator('.bookTabs button').all_inner_texts()==['패시브','액티브','특수 명령']
    assert page.locator('.bookTabs [aria-pressed="true"]').get_attribute('data-kind')=='passive'
    assert page.locator('#skillRows .skillGroup h3').all_inner_texts()==['세력','병과']
    assert page.locator('#skillRows .skillCard b').all_inner_texts()[:10]==['협동','약탈','공명','계승','희생','연쇄','확산','무시','제압','구호']
    page.locator('[data-skill-key="passive/ricochet"]').first.click()
    assert page.locator('.bookHolders [data-holder]').count()==6
    page.wait_for_function("()=>document.querySelector('#skillFrame')?.dataset.phase==='playing'",timeout=30000)
    sniper=page.locator("#skillFrame").element_handle().content_frame()
    sniper.wait_for_function("""()=>{
      if(!state?.passiveMetrics?.ricochet?.count)return false;
      const [actor,front,rear]=state.captains.slice().sort((a,b)=>a.x-b.x);
      return actor.role==='저격'&&!lineOfSight(actor,rear)&&state.obstacles.length>0&&
        front.curhp===front.initialHP&&rear.curhp<rear.initialHP;
    }""",timeout=30000)
    page.locator('#bookBack').click()
    page.locator('.bookTabs [data-kind="ultimate"]').click()
    assert page.locator('#skillRows .skillCard b').all_inner_texts()==['스틸윙','깡통따기','레보카 옴네르','M00.EXE']
    assert page.locator('#skillRows .skillCard').evaluate_all("rows=>rows.map(b=>b.dataset.skillKey)")==[
        'ultimate/union','ultimate/black_comet','ultimate/astra','ultimate/monarch']
    page.locator('.bookTabs [data-kind="active"]').click()
    cards=page.locator('#skillRows .skillCard')
    assert cards.count()==80 and page.locator('#skillRows .skillGroup h3').all_inner_texts()==['고유']
    assert cards.evaluate_all("rows=>rows.every(b=>/^active\\/P[UBAM][0-9]{2}$/.test(b.dataset.skillKey))")
    assert page.evaluate("""()=>SkillCatalog.facts(SkillCatalog.entries().find(s=>s.id==='PU05'))
        .some(([key,value])=>key==='에너지' && value==='100')""")
    assert page.evaluate("()=>!SkillCatalog.entries().some(s=>s.id==='C09'||s.name==='추격')")
    active=page.evaluate("()=>SkillCatalog.entries().find(s=>s.id==='PU05'&&s.holders.length===1).id")
    page.locator(f'[data-skill-key="active/{active}"]').first.click()
    page.wait_for_function("()=>{const w=document.querySelector('#skillFrame')?.contentWindow;return w?.CoriumThree?.state().stage===0&&w.CoriumThree.state().actors>=2&&document.querySelector('#skillFrame').dataset.phase==='playing'}",timeout=30000)
    demo=page.locator("#skillFrame").element_handle().content_frame()
    assert demo.evaluate("()=>{const p=CoriumThree.pixelLayerInfo();return p.ratio===.96&&p.strength===.44&&p.landscape===null}")
    report["skillBefore"]=demo.evaluate("()=>CoriumThree.state()")
    demo.locator("canvas.corium-three-world").screenshot(path=out/"skill-demo.png")
    assert page.locator('.demoBox button').count()==0
    assert page.locator('.bookTrail [data-cast]').evaluate_all(
        "rows=>rows.filter(b=>!b.disabled).map(b=>b.dataset.cast)")==['replay','pause','rate']
    demo.wait_for_function("id=>state.skillMetrics[id]?.casts>0||state.skillCues.length>0",arg=active,timeout=30000)
    demo.wait_for_function("()=>CoriumThree.state().effects>0",timeout=12000)
    demo.locator("canvas.corium-three-world").screenshot(path=out/"skill-effect.png")
    report["skillAfter"]=demo.evaluate("()=>({render:CoriumThree.state(),metrics:state.skillMetrics,cues:state.skillCues.length})")
    assert report["skillAfter"]["render"]["mode"]=="three" and not report["skillAfter"]["render"]["pixiLoaded"]
    page.wait_for_function("Number(document.querySelector('#skillFrame')?.dataset.cycle)>1",timeout=30000)
    assert not report["errors"],report["errors"]
    browser.close();report["passed"]=True
except Exception as e:
  report["failure"]=str(e)
  try:page.screenshot(path=out/"failed-ui.png")
  except Exception:pass
  raise
finally:
  server.shutdown()
  (out/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding="utf8")
