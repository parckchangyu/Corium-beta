"""Real menu QA: locked and owned dossiers, real GLBs, rotation, token and cleanup."""
import os,sys,json,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
manifest=json.loads((root/"assets/three/elite-glb-manifest.json").read_text())
identity=json.loads((root/"assets/three/elite-identity-manifest.json").read_text())
full=manifest.get("style")=="miniature-5"
expected_ids={f"{p}{i:02d}" for p in ("UBA" if full else "U") for i in range(1,21)}
assert identity["passed"] and set(identity["units"])==expected_ids
assert len(manifest["models"])==len(expected_ids) and {m["id"] for m in manifest["models"]}==expected_ids
for m in manifest["models"]:
 assert m["sha256"]==identity["units"][m["id"]]["modelSha256"]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,BrokenPipeError):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
report={"passed":False,"units":{}}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
  page=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
  errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(f"http://127.0.0.1:{srv.server_port}/");page.wait_for_function("CoriumThree.state().loadState==='ready'")
  # On the home screen the navbar is intentionally hidden; use its visible shortcut.
  page.locator('.homeLinks [data-page="elites"]').click()
  royals=manifest.get('monarch',[])
  if royals:assert {m['id'] for m in royals}=={f'M{i:02d}' for i in range(1,21)}
  factions={'U':'union','B':'black_comet','A':'astra'}
  if royals:factions['M']='monarch'
  assert page.locator('[data-house-tab]').evaluate_all('list=>list.map(b=>b.dataset.houseTab)')==list(factions.values())
  assert page.locator('.collectUnit').count()==20
  for uid in (sorted(expected_ids)+[m['id'] for m in royals] if full else ["U04","U01","U13","U20","B01"]):
   faction=factions[uid[0]]
   tab=page.locator(f'[data-house-tab="{faction}"]')
   if tab.get_attribute('aria-pressed')!='true':tab.click()
   assert tab.get_attribute('aria-pressed')=='true'
   assert page.locator('.houseHero .houseCrest').count()==1
   assert page.locator('.houseLore p').inner_text().strip()
   page.wait_for_function("document.querySelector('.houseShip').naturalWidth > 0")
   assert page.locator('.collectUnit').evaluate_all('xs=>xs.map(b=>b.dataset.elite)')==[f'{uid[0]}{i:02d}' for i in range(1,21)]
   page.locator(f'[data-elite="{uid}"]').click()
   stage=page.locator("#eliteExhibit");stage.wait_for()
   page.wait_for_function("document.querySelector('#eliteExhibit')?.dataset.modelState==='ready'",timeout=90000)
   assert stage.locator("canvas").count()==1
   kind=stage.get_attribute("data-model-kind");expected=next((m for m in manifest["models"]+royals if m["id"]==uid),None)
   if expected:
    if uid.startswith("M"):assert identity["monarch"][uid]["modelSha256"]==expected["sha256"]
    assert kind=="external" and stage.get_attribute("data-model-sha")==expected["sha256"]
    if uid in expected_ids:assert identity["units"][uid]["modelSha256"]==expected["sha256"]
   else:assert kind=="legacy"
   assert stage.locator("button:not(#sheetBack)").count()==0
   canvas=stage.locator("canvas");bounds=canvas.bounding_box()
   a=float(stage.get_attribute("data-yaw"))
   def swipe(f,t):
    x,y,w=bounds["x"],bounds["y"]+bounds["height"]*.5,bounds["width"]
    page.mouse.move(x+w*f,y);page.mouse.down();page.mouse.move(x+w*t,y,steps=3);page.mouse.up()
    return float(stage.get_attribute("data-yaw"))
   b=swipe(.25,.75);assert abs(b-a+3.14159)<.05,(a,b)
   c=swipe(.25,.75);assert abs(c-a+6.28319)<.08,(a,c)
   assert swipe(.75,.25)>c
   canvas.press("Home");assert float(stage.get_attribute("data-yaw"))==0
   assert stage.locator('.eliteOrbitHint,.eliteModelStage button').count()==0
   # The dossier now uses the same high-density ceiling as a short battlefield.
   density=min(1.44,page.evaluate("window.devicePixelRatio"))
   assert abs(int(canvas.get_attribute('data-miniature-width'))-bounds['width']*density)<=1.5
   assert page.locator(".eliteDossier .eliteBust,.eliteDossier .eliteIdentityPair,.eliteDossier img.eliteModelFallback").count()==0
   assert page.locator(".eliteTitleLine > .eliteUnitCode").inner_text()==uid
   assert page.locator(".eliteModelTop .eliteUnitCode").count()==0
   assert page.locator(".eliteTitleLine").evaluate("""line=>{
     const code=line.querySelector('small'),name=line.querySelector('h2');
     const a=code.getBoundingClientRect(),b=name.getBoundingClientRect();
     return a.right<b.left && a.top>=b.top && a.bottom<=b.bottom &&
       parseFloat(getComputedStyle(code).fontSize)<parseFloat(getComputedStyle(name).fontSize);
   }""")
   assert page.locator(".eliteTitleLine h2 + .eliteOwnership svg").count()==1
   assert page.locator(".eliteOwnership").get_attribute("aria-label") in ("보유","미보유")
   assert not page.locator(".eliteOwnership").inner_text().strip()
   assert not page.locator("[data-model-status]").is_visible()
   assert page.locator(".eliteTokenDisplay figcaption").count()==0
   assert page.locator("#sheetLore,.eliteDossier details").count()==0
   assert page.locator("#eliteInfoDialog .eliteLinks #sheetSource").count()==1
   assert not page.locator("#sheetSource").is_visible()
   assert not page.locator("#sheetBoard").is_visible()
   assert page.locator("#sheetBack").get_attribute("aria-label")=="뒤로 가기"
   assert page.locator(".eliteModelIdentity #sheetBack").count()==1
   assert page.locator(".eliteDossierActions").count()==0
   assert page.locator(".eliteTitleLine #sheetInfo").get_attribute("aria-label").endswith("정보")
   expected_skills=page.evaluate("id=>SkillCatalog.entries().filter(s=>s.holders.some(u=>u.id===id)).map(s=>({key:s.kind+'/'+s.id,name:s.name,kind:s.kind}))",uid)
   buttons=page.locator("#eliteSkillLinks [data-skill-key]")
   assert buttons.count()==len(expected_skills)
   assert set(buttons.evaluate_all("bs=>bs.map(b=>b.dataset.skillKey)"))=={s["key"] for s in expected_skills}
   skill_keys=buttons.evaluate_all("bs=>bs.map(b=>b.dataset.skillKey)")
   passive_count=sum(s["kind"]=="passive" for s in expected_skills)
   assignment=page.evaluate("""id=>{
     const u=unitById(id),auto=CoriumEnergy.skill(u);
     const pool=FieldAbilities.activeList(u).filter(s=>s.id!=='C09');
     if(!auto||auto!==(pool.find(s=>s.faction)||pool[0])?.id)throw Error('Invalid auto skill '+id);
     return [...FieldAbilities.list(u).map(s=>'passive/'+s.id),'active/C09','active/'+auto];
   }""",uid)
   assert page.locator("#eliteSkillCount").inner_text()==f"패시브 {passive_count} · 회피 1 · 자동 1"
   assert skill_keys==assignment,uid
   assert buttons.nth(passive_count).get_attribute('aria-label').endswith('수동 회피 스킬')
   assert buttons.last.get_attribute('aria-label').endswith('자동 액티브 스킬')
   if uid=="B13":
    assert buttons.locator("b").all_inner_texts()==["약탈","제압","화물 사냥","충격 분산","긴급 회피","고철 갈고리"]
   assert buttons.locator("svg").count()==len(expected_skills)
   assert buttons.evaluate_all("bs=>bs.every(b=>b.getBoundingClientRect().height>0)")
   page.wait_for_function("document.querySelector('#sheetToken img')?.complete&&document.querySelector('#sheetToken img')?.naturalWidth>0")
   layout=page.evaluate("""()=>{
     const panel=document.querySelector('#menuPanel');panel.scrollTop=0;
     const bound=panel.getBoundingClientRect(),box=sel=>document.querySelector(sel).getBoundingClientRect();
     const rects=Object.fromEntries(['.eliteModelStage','.eliteDossierHeader','#sheetToken','.eliteQuickStats','.eliteSkillSection','.eliteDossierProgress','#sheetInfo','#sheetBack'].map(sel=>{const q=box(sel);return [sel,{left:q.left,top:q.top,right:q.right,bottom:q.bottom,width:q.width,height:q.height}]}));
     for(const [k,q] of Object.entries(rects))if(q.left<bound.left-2||q.right>bound.right+2||q.top<bound.top-2||q.bottom>bound.bottom+3)throw Error('Dossier clipped '+k+' '+JSON.stringify({q,bound}));
     if(rects['#sheetBack'].right>=rects['.eliteModelStage'].left)throw Error('Back button overlaps the model');
     if(rects['.eliteModelStage'].height<150||rects['.eliteModelStage'].right>rects['.eliteDossierHeader'].left+1)throw Error('Dossier model/info collision');
     if(document.querySelectorAll('.eliteQuickStats>div').length!==6)throw Error('Missing basic stats');
     const stats=rects['.eliteQuickStats'],bar=rects['.eliteDossierProgress'],skills=rects['.eliteSkillSection'];
     if(skills.top-stats.bottom<8||bar.left>=stats.left-1&&stats.top-bar.bottom<8)throw Error('Dossier spacing '+JSON.stringify(rects));
     const last=box('#eliteSkillLinks button:last-child');
     if(last.bottom>bound.bottom+3||last.right>bound.right+2)throw Error('Skill clipped');
     return rects;
   }""")
   page.locator("#sheetToken").click()
   page.wait_for_function("document.querySelector('#recruitOverlay')?.classList.contains('open')")
   front=page.locator('#recruitOverlay .materialLine + .eliteStory')
   expected_story=page.evaluate("id=>descriptionLines(EliteStories[id].join('\\n'))",uid)
   assert expected_story and front.text_content()==expected_story,uid
   facts=page.locator('#recruitOverlay .materialLine + .tokenFacts')
   assert facts.count()==0
   if uid in ("A06","M01","B01","U02","B08","B13"):
    page.locator("#flipToken").click()
    reverse=page.locator(".tokenReverse")
    reverse.wait_for()
    assert front.count()==0 and facts.locator('dt').all_text_contents()==['특징','약점','획득 경로'],uid
    expected_facts=page.evaluate("""id=>{
      const u=unitById(id);
      return [u.specialty+' · '+descriptionLines(u.tactics),descriptionLines(u.weakness),RewardUI.routeLabel(u)];
    }""",uid)
    assert all(expected_facts) and facts.locator('dd').all_text_contents()==expected_facts,uid
    page.wait_for_function("document.querySelector('.tokenReverse img')?.naturalWidth>0")
    marks=reverse.locator(".skillMarks button")
    assert marks.count()==len(expected_skills)
    assert marks.evaluate_all("bs=>bs.map(b=>b.dataset.kind+'/'+b.dataset.skill.replace(/^passive-/,''))")==skill_keys
    assert reverse.evaluate("""el=>{
      const marks=[...el.querySelectorAll('.skillMarks button')],box=el.querySelector('.engraving').getBoundingClientRect();
      return new Set(marks.map(m=>m.dataset.skill)).size===marks.length
        && marks.every(m=>m.getBoundingClientRect().left>=box.left-1&&m.getBoundingClientRect().right<=box.right+1)
        && new Set(marks.map(m=>m.offsetTop)).size===2;
    }""")
    for kind in ("active","passive"):
     mark=reverse.locator(f'[data-kind="{kind}"]').last
     name=mark.get_attribute("aria-label");mark.click()
     assert name in page.locator(".skillNote").inner_text()
     assert facts.count()==0
    mark.click()
    assert facts.locator('dd').all_text_contents()==expected_facts
    page.locator("#flipToken").click()
    front.wait_for()
    assert front.text_content()==expected_story and facts.count()==0
   page.evaluate("closeToken()")
   page.wait_for_function("!document.querySelector('#recruitOverlay').classList.contains('open')")
   page.locator("#sheetInfo").click()
   assert page.locator("#eliteInfoDialog").evaluate("d=>d.open")
   assert page.locator("#sheetSource").is_visible()
   assert page.locator("#sheetBoard").is_visible()==page.evaluate("id=>profileData.owned[unitById(id).faction].includes(id)",uid)
   # Validate lore and the new class/tactics/weakness block independently.
   assert page.locator('#eliteInfoDialog .recordLabel').all_inner_texts()==['유닛 특징','유닛 약점','획득 경로']
   assert page.locator('#eliteInfoDialog > p.unitStory').inner_text().strip()
   assert page.locator('#eliteInfoDialog .unitStory br, #eliteInfoDialog #supplyRoute').count()==0
   route=page.locator('#eliteInfoDialog p.supplyRoute')
   assert '›' not in route.inner_text() and route.locator('span:last-child').inner_text().strip()
   notes=page.locator("#eliteInfoDialog .eliteFieldNotes")
   expected_notes=page.evaluate("id=>{const u=unitById(id);return [u.role,u.specialty,descriptionLines(u.tactics),descriptionLines(u.weakness)]}",uid)
   text=notes.inner_text()
   assert all(value and value in text for value in expected_notes),(uid,expected_notes,text)
   page.locator("#eliteInfoClose").click()
   assert not page.locator("#eliteInfoDialog").evaluate("d=>d.open")
   assert page.locator("#sheetGrow,#growState,#levelUp").count()==0
   page.screenshot(path=str(out/f"{uid}-dossier.png"))
   linked=[]
   if uid=="U04":
    for kind_key in ("active","passive"):
     entry=next((s for s in expected_skills if s["kind"]==kind_key),None)
     if not entry:continue
     page.locator(f'#eliteSkillLinks [data-skill-key="{entry["key"]}"]').click()
     page.wait_for_function("document.querySelector('#main')?.dataset.screen==='skills'")
     assert entry["name"] in page.locator(".bookDetail h2").inner_text()
     page.locator("#bookBack").click()
     page.wait_for_function("document.querySelector('#eliteExhibit')?.dataset.modelState==='ready'",timeout=90000)
     assert page.locator(".eliteUnitCode").inner_text()==uid
     linked.append(entry["key"])
   report["units"][uid]={"kind":kind,"modelSha256":stage.get_attribute("data-model-sha"),"rotation360":True,"drag":True,"filter":"field-miniature","portraitInDossier":False,"token":True,"layout":layout,"skills":expected_skills,"linked":linked,"info":True}
   page.locator("#sheetBack").click();assert page.locator("#eliteExhibit canvas").count()==0
   assert tab.get_attribute("aria-pressed")=="true"
  # These checks need the approved GLBs restored after the legacy compatibility pass.
  if full and royals:
   page.evaluate("showMenu('skills')")
   for passive in ('cooperation','plunder','resonance','succession'):
    page.locator('.bookTabs [data-kind="passive"]').click()
    page.locator(f'[data-skill-key="passive/{passive}"]').click()
    preview=page.locator('#skillFrame')
    preview.wait_for()
    assert page.locator('.demoBox button').count()==0
    page.wait_for_function("document.querySelector('#skillFrame')?.dataset.phase==='playing'",timeout=45000)
    demo=preview.element_handle().content_frame()
    demo.wait_for_function("""id=>state.passiveCues.some(c=>c.type===id&&c.unit===state.captains[0])""",arg=passive,timeout=30000)
    check=demo.evaluate("""id=>{
      const [u,v]=state.captains,render=CoriumThree.state(),models=CoriumThree.actorInfo();
      if(render.mode!=='three'||render.stage!==0||!models.some(a=>a.id===u.id&&a.external&&a.visible))throw Error(id+' missing 3D actor');
      if(id==='cooperation'&&(!u.teamBonus||v.motion.actual.length!==2))throw Error('formation');
      if(id==='resonance'&&u.curhp<=u.initialHP)throw Error('recovery');
      if(id==='plunder'){
        // The demo's single loaded crew leaves the roster on the confirmed kill.
        const loot=40*FieldAbilities.settings(u).cargoRate;
        if(!(loot>0)||state.plundered[0]!==loot||state.corium[0]!==loot||
           state.passiveMetrics.plunder.count!==1||state.troops.length!==0)throw Error('loot');
      }
      if(id==='succession'&&(Succession.active(u,u)||!Succession.speed(u)||!models.some(a=>a.id===v.id&&a.external)))throw Error('inheritance');
      return {models:models.map(a=>a.id),metric:state.passiveMetrics[id]};
    }""",passive)
    report.setdefault("passives",{})[passive]=check
    page.wait_for_function("Number(document.querySelector('#skillFrame')?.dataset.cycle)>1",timeout=30000)
    page.locator('#bookBack').click()
  assert not errors,errors;browser.close()
 report["passed"]=True
finally:
 srv.shutdown();(out/"codex-qa.json").write_text(json.dumps(report,indent=2)+"\n")
