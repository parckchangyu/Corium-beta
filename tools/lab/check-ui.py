"""Playwright operator smoke test. Always starts a disposable authenticated server."""
import argparse, pathlib, tempfile, subprocess, os, time, json, urllib.request
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('browser',choices=['chromium','webkit']);p.add_argument('--executable');p.add_argument('--screenshot');a=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryFile('w+') as log:
 proc=subprocess.Popen(['node','tools/lab/server.mjs'],cwd=root,env={**os.environ,'PORT':'0','CORIUM_BIND':'127.0.0.1','CORIUM_OWNER_PORTAL':'','CORIUM_HTTPS_ORIGIN':'','CORIUM_LAB_DIR':tmp},stdout=log,stderr=log)
 try:
  for _ in range(100):
   log.seek(0);lines=log.read()
   if 'CORIUM BETA port ' in lines:break
   if proc.poll() is not None:raise RuntimeError(lines)
   time.sleep(.1)
  port=lines.split('CORIUM BETA port ')[1].split()[0];url='http://127.0.0.1:'+port
  with sync_playwright() as pw:
   engine=getattr(pw,a.browser);br=engine.launch(**({'executable_path':a.executable} if a.executable else {}));context=br.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   assert page.request.get(url+'/api/state').status==401
   page.goto(url+'/lab/');expect(page.locator('h1')).to_have_text('관리자 로그인');page.locator('[name=password]').fill((pathlib.Path(tmp)/'admin-password').read_text().strip());page.locator('button').click();page.wait_for_selector('#channels b')
   get=lambda: page.request.get(url+'/api/state').json()
   s=get();old=s['playUrl'];assert len(s['labRows'])==60
   assert page.request.post(url+'/api/reset',data={'rev':s['rev']}).status==403
   page.locator('[data-tab=editor]').click();hp=s['labRows'][0]['hp'];page.locator('#edit input').fill(str(hp+1));page.locator('#edit button').click();expect(page.locator('#values')).to_contain_text(str(hp+1));assert get()['beta']==s['beta']
   page.get_by_text('세력 공통 패시브',exact=True).click()
   form=page.locator('#factionForm')
   form.locator('[name=perAlly]').fill('6')
   form.locator('button').click()
   page.wait_for_function("()=>state.labEconomy.factions.union.perAlly===.06")
   assert get()['beta']==s['beta']
   page.get_by_text('트루퍼 전투·경제 및 캐리어 수용량',exact=True).click()
   econ=page.locator('#economyForm')
   econ.locator('[name=attackPercent]').fill('55');econ.locator('[name=hpPerLevel]').fill('8');econ.locator('[name=deliveryHealPercent]').fill('22');econ.locator('[name=mineCrowdingPercent]').fill('12');econ.locator('[name=recruitCost]').fill('57');econ.locator('[name=capacity]').fill('6');econ.locator('[name=expansionCost]').fill('165')
   econ.locator('button').click();page.wait_for_function("state.labEconomy.recruitCost===57")
   assert get()['beta']==s['beta']
   page.locator('[data-tab=release]').click();page.locator('#showDiff').click();expect(page.locator('#diff')).to_contain_text(str(hp+1))
   expect(page.locator('#diff')).to_contain_text('생산 비용')
   page.locator('#promote').click();expect(page.locator('#promote')).to_be_disabled();assert get()['beta']!=s['beta']
   before=page.request.get(url+old+'territos/captains.js').text();after=page.request.get(url+get()['playUrl']+'territos/captains.js').text();assert before!=after and s['beta'] in before
   page.locator('[data-tab=runs]').click();page.locator('[name=pairs]').fill('1');page.locator('#newRun button').click();page.wait_for_function("document.querySelector('#jobs').innerText.includes('완료')",timeout=90000);page.get_by_role('button',name='결과 보기').click();expect(page.locator('#result')).to_contain_text('비정상 종료 0')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   if a.screenshot:page.screenshot(path=a.screenshot)
   page.locator('.play').click();page.set_viewport_size({'width':844,'height':390});page.locator('#homeStart').click();page.locator('#go').click();page.wait_for_function('typeof state==="object" && state?.elapsed>.3')
   assert page.evaluate('state.balanceVersion')==get()['beta']
   assert page.evaluate('state.factionBalance.union.perAlly===.06 && state.economy.mineCrowdingPercent===12 && state.economy.recruitCost===57 && state.economy.deliveryHealPercent===22 && state.economy.trooperCombat.attackPercent===55 && state.economy.trooperCombat.hpPerLevel===8 && troopCapacity(0)===6 && troopUpgradePrice(0,2)===165')
   page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(180);f=page.evaluate('state.elapsed');page.wait_for_timeout(550);assert page.evaluate('state.elapsed')==f
   page.set_viewport_size({'width':844,'height':390});page.wait_for_function('state.elapsed>'+str(f))
   assert errors==[],errors
   print(a.browser,'operator auth, 60 elites, stale game URL, LAB→BETA, detached job results, portrait layout, game snapshot and rotation OK');br.close()
 finally:proc.terminate();proc.wait(timeout=10)
