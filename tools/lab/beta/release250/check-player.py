"""Run the packaged player at two touch sizes with throwaway profiles and no payment writes."""
import sys
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True)
host=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=host.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,h in [(568,320),(844,390)]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
  p.set_default_timeout(90000)
  errors=[];p.on('pageerror',lambda e:(errors.append(str(e)),print('pageerror',str(e)[:180],flush=True)))
  p.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
  p.goto('http://127.0.0.1:%d/'%host.server_port,wait_until='load')
  p.wait_for_function("()=>CoriumThree.state().loadState==='ready'&&!!activeProfile",timeout=60000)
  print('ready',w,flush=True)
  def snap(name):p.screenshot(path=out/f'{name}-{w}.png')
  try:
   p.evaluate("""()=>{profileData.master=false;profileData.owned.union=FactionRegistry.roster('union').map(u=>u.id);prefFaction='union';deck=['U01','U02','U03','U04','U05'];profileData.growth.U07={level:1,tier:1,fragments:EliteGrowth.status({},"U07").cost+35};profileData.growth.U08={level:1,tier:1,fragments:EliteGrowth.status({},"U07").cost+35};window.initial250=JSON.stringify([profileData.growth,deck]);showMenu('deck')}""")
   p.locator('#autoFill').tap()
   for foe in ['monarch','black_comet','astra']:
    p.locator('.squadPreview[open] select').select_option(foe)
    p.wait_for_function("s=>document.querySelector('.squadPreview[open] select')?.value===s",arg=foe)
    assert p.locator('.squadPreview[open] li').count()==5
    assert p.locator('.squadPreview[open] li').first.get_attribute('data-member')=='U01'
   snap("preview")
   p.locator('.squadPreview[open] #cancelSquad').tap()
   p.evaluate("""()=>{showMenu('shop');SupplyReveal.open(Array.from({length:10},(_,i)=>({id:i===3?'U07':'U06',duplicate:true,fragments:10})));}""")
   p.locator('#supplyReveal [data-skip]').tap()
   p.locator('.canGrow250').wait_for()
   p.wait_for_function("[...document.querySelectorAll('#supplyReveal .supplyTile')].every(el=>el.getAnimations().every(a=>a.playState!=='running'))")
   snap('reward')
   p.locator('[data-arrival]').tap()
   p.locator('.growthNext').wait_for()
   assert p.evaluate('''()=>{
    const g=EliteGrowth.status(profileData,'U07'),u=unitById('U07');
    const visible=document.querySelector('.eliteDossier').innerText;
    const values=[...document.querySelectorAll('.eliteQuickStats dd')].map(el=>el.textContent);
    return $('eliteLevel').textContent===g.rarity&&$('levelUp').textContent==='승급'&&
      document.querySelector('.growthNext').innerText.includes(g.rarity+' → '+g.next)&&
      document.querySelectorAll('.rankTrack i').length===EliteGrowth.ranks.length&&
      !document.querySelector('.eliteGain')&&!/레벨|Lv[.]|[+]0/.test(visible)&&
      values.join() === [u.hp,u.atk,Number((u.defense*100).toFixed(2))+'%',u.spd,u.rng,u.mov].join();
   }''')
   snap('growth')
   p.locator('[data-next-growth]').tap()
   assert p.evaluate("initial250===JSON.stringify([profileData.growth,deck])")
   p.locator('#sheetBack').tap()
   print('selection growth OK',w,flush=True)
   p.evaluate("showMenu('home')")
   p.locator('#homeStart').tap()
   p.locator('[data-stage="1"]').first.tap()
   p.locator('#go').tap()
   p.evaluate("BattleCinema.finish();updateHUD()")
   p.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3 && state?.phase==='command'")
   p.wait_for_function("CoriumThree.actorInfo().filter(u=>u.visible && u.side===0).length>=2")
   p.evaluate("""()=>{
    const original=state,view=globalThis.CORIUM_VIEW;
    try{
      globalThis.CORIUM_VIEW={...view,particles:true,reduceMotion:false,quality:'auto'};
      const max=state.carrierMaxHP;
      state={...original,hullHits:[],carrierHP:[max,max]};
      for(const [pct,minimum,tier] of [[76,0,0],[75,2,0],[51,2,0],[50,3,1],[25,3,2],[10,3,3],[100,0,0]]){
        state.carrierHP[0]=pct*max/100;
        TerritosWorld.render(c,W,H,state,stage,cam,state.elapsed,false,DPR);
        const a=CoriumThree.finaleInfo();
        if(!(a.armourCount>=minimum)||(!minimum&&a.armourCount)||a.tiers[0]!==tier||Boolean(a.count)!==Boolean(tier))
          throw Error('Carrier '+pct+' '+JSON.stringify(a));
      }
    }finally{state=original;globalThis.CORIUM_VIEW=view}
   }""")
   print('armour thresholds OK',w,flush=True)
   stats=p.evaluate("""()=>{stage=2;startBase({mode:'campaign',campaignMission:true,test:true,teams:['union','black_comet'],campaignDifficulty:true,skillSides:[],enemyDeck:SQUAD_STARTERS.black_comet.slice(),environmentSeed:17});
    BattleCinema.finish(); state.pause=false;
    for(let k=0;k<6000&&state.winner===null&&state.round<5;k++){
       if(state.phase==='command'&&!state.ready[0])AIplan(0);tick(BATTLE_STEP);
    }
    const hp=state.carrierHP[0];state.carrierHP[0]=0;CoriumReview.shot(state,0,hp);end();BattleCinema.finish();
    window.record250=JSON.stringify([state.fieldRecord,state.corium,state.spending250,profileData.growth,deck]);
    return [state.round,state.fieldRecord.rounds.length,state.spending250]}""")
   print(stats,flush=True)
   p.locator('#openBattleReport').tap()
   p.locator('#viewRounds').tap()
   p.locator('.rrBack').wait_for()
   p.locator('.rrRound').wait_for()
   p.locator('.roundReview footer input').evaluate("el=>{el.value=2;el.dispatchEvent(new Event('input',{bubbles:true}))}")
   snap('summary')
   p.locator('.rrMoment').tap()
   p.wait_for_function("document.querySelector('.rrSeek input').value>0")
   p.locator('.rrMoment').tap()
   p.locator('.rrSeek input').evaluate("el=>{el.value=Number(el.max)-1;el.dispatchEvent(new Event('input',{bubbles:true}))}")
   assert p.locator('.rrState250 div').count()==4
   snap('clip')
   assert p.locator('.rrTile').count()==64
   assert p.locator('.rrSeek').is_visible()
   p.locator('.rrCompare').tap()
   assert not p.locator('.rrSeek').is_visible()
   p.locator('.rrBack').tap()
   assert p.evaluate("record250===JSON.stringify([state.fieldRecord,state.corium,state.spending250,profileData.growth,deck])")
   assert not errors,errors
   print(w,'replay OK',flush=True)
  except Exception:
   snap('error');raise
  finally:p.close()
 b.close()
host.shutdown()
