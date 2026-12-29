"""Exercise the built BETA in isolated browsers. No production player data.

After OUTPUT EVIDENCE, use --backup-restore to repeat backup/restore three
times, or --rollback PREVIOUS_OUTPUT to switch between builds at one origin.
"""
from pathlib import Path
from urllib.parse import urlsplit
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import json, os, re, sys, uuid

root,out=map(Path,sys.argv[1:3])
pending_only='--pending-save' in sys.argv[3:]
out.mkdir(exist_ok=True,parents=True)
assert sorted(f.name for f in root.glob("corium-*.mp4"))==["corium-intro.mp4"]
assert "bindScenery" not in (root/"beta-portal.js").read_text()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root.resolve())))
Thread(target=srv.serve_forever,daemon=True).start()
address=f'http://127.0.0.1:{srv.server_port}/?portal'
pin=str(uuid.uuid4().int%10000).zfill(4)
assert not re.search(r"practiceCode'\).value!==", (root/'territos/v17/shell.js').read_text())
accounts={'legacy':dict(name='legacy',id=str(uuid.uuid4()),revision=0,progress=None,learningAccepted=False)};reports=[];errors=[];opened=[]
def api(route):
    req=route.request
    def reply(obj,status=200):
        route.fulfill(status=status,json=obj,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'})
    if req.method=='OPTIONS': return reply({})
    data=req.post_data_json;op=data['op']
    if op in ['signup','login','refresh']:
        name=data.get('name',data.get('refresh'))
        if op=='signup':
            assert data.get('agreement')=='battle-ai-v1'
            accounts[name]=dict(name=name,id=str(uuid.uuid4()),revision=0,progress=None,learningAccepted=True)
        if name not in accounts:return reply({'error':'auth'},401)
        return reply(dict(access=name,refresh=name,expires=3600))
    n=req.headers['authorization'].split()[1]
    a=accounts[n]
    if op=='account':return reply(a)
    if op=='agree':
        assert data['account']==a['id'] and data['agreement']=='battle-ai-v1'
        a['learningAccepted']=True
        return reply({'ok':True})
    if op!='logout':assert a['learningAccepted']
    if op=='save':
        assert data['account']==a['id'] and 'master' not in data['progress']
        if data['revision']!=a['revision']:return reply({'error':'conflict'},409)
        a.update(revision=a['revision']+1,progress=data['progress']);return reply(dict(revision=a['revision']))
    if op=='report':
        assert data['account']==a['id']
        reports.append(data);return reply({'stored':True})
    if op=='policy':return reply(dict(source='lab',weights=[[0,1,0,0],[1,0,0,0],[0,0,1,0]]))
    if op=='policyStats':return reply(dict(lab=120,labShare=1,players=0,human=0,share=0,ai=0,aiShare=0))
    if op=='open':
        opened.append(n)
        if n!='pilot' or data.get('pin')!=pin:return reply({'error':'denied'},403)
        a['masterKey']='session-for-test'
        return reply({'key':a['masterKey']})
    if op=='close':
        assert a.pop('masterKey')==data['key']
        return reply({'ok':True})
    if op in ['stats','activity','patch','train']:
        assert n=='pilot' and data.get('key')=='session-for-test'
        if op=='stats':return reply({'sim':{'n':120,'ore':120,'hull':0,'missions':[{'win':i*4,'n':24} for i in range(1,6)]}})
        if op=='activity':return reply({'now':1,'rows':[]})
        if op=='train':return reply({'lab':120,'human':0,'labTest':{'count':120,'accuracy':.5,'brier':.25,'baseline':.25}})
    return reply({'ok':True})
def device():
    ctx=browser.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
    # Playwright runs the most recent matching handler first. Only our mock
    # API and the ephemeral game server are allowed to satisfy requests.
    ctx.route('**/*',lambda r:r.continue_() if urlsplit(r.request.url).hostname=='127.0.0.1' else r.abort())
    ctx.route('**/functions/v1/corium-beta',api)
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:print('console',m.text[:180],flush=True) if m.type=='error' else None)
    # The short intro can finish before DOMContentLoaded on software WebGL.
    page.set_default_timeout(18000);page.goto(address,wait_until='commit')
    if 'pilot' not in accounts:
        page.locator('#coriumBoot').wait_for()
        assert not page.locator('#main').is_visible()
        page.wait_for_timeout(430);screen(page,'opening')
        # Decoding or capturing the opening can outlast its short playback on
        # software WebGL. Skip only while the ident is still on screen.
        page.evaluate("document.querySelector('#skipBoot:not([hidden])')?.click()")
    page.locator('#betaCredentials').wait_for()
    assert not page.locator('#researchConsent').count()
    assert page.locator('.authScreen').bounding_box()['width']>=843
    return page
def login(p,name,action,start_training=False):
    if action=='signup':
        p.locator('#switchAuth').click()
        for width,height in [(568,320),(667,375),(844,390)]:
            p.set_viewport_size({'width':width,'height':height})
            screen(p,'signup-'+str(width))
            assert p.evaluate("document.querySelector('.authScreen').scrollHeight<=innerHeight+1")
    p.locator('[name=login]').fill(name);p.locator('[name=password]').fill('offline-only')
    button=p.locator('[value='+action+']')
    if action=='signup':
        box=p.locator('#researchConsent')
        assert not box.is_checked() and not box.evaluate('el=>el.validity.valid')
        button.click();assert name not in accounts
        box.check()
    button.click()
    if name=='legacy':
        p.locator('#agreeForm').wait_for()
        assert not p.locator('#researchConsent').is_checked()
        assert not p.locator('.accountLink').is_visible()
        p.locator('#agreeForm button[type=submit]').click()
        assert not accounts[name]['learningAccepted']
        p.locator('#researchConsent').check()
        p.locator('#agreeForm button[type=submit]').click()
    p.locator('.accountLink').wait_for()
    if action=='signup':
        p.locator('.trainHub').wait_for()
        assert p.evaluate("""()=>{
          showMenu('stages');
          return inAcademy()&&menu==='training'&&!canLaunch()&&deck.length===0&&
            !Object.values(profileData.owned).flat().length&&
            document.querySelector('#menuStages').disabled&&
            !document.querySelector('#onboarding[open]');
        }""")
        if not start_training and '--onboarding' not in sys.argv:
            # Test all four grants against independent in-memory saves first.
            assert p.evaluate("""()=>{
              for(const [f,ids] of Object.entries(CampaignRewards.starters)){
                const d=academyProfile(),b=d.rewardBook.training;
                TrainingLedger.advance(b,{completed:Training.ids.slice(0,-1)});
                if(TrainingLedger.commission(d,b,f)||Object.values(profileShape(d).owned).flat().length)return false;
                TrainingLedger.advance(b,{completed:['11']});
                if(!TrainingLedger.commission(d,b,f)||TrainingLedger.commission(d,b,f))return false;
                const restored=profileShape(profileShape(d));
                if(restored.faction!==f||restored.deck.join()!==ids.join()||
                  Object.values(restored.owned).flat().join()!==ids.join())return false;
              }
              return true;
            }""")
            assert p.evaluate("TrainingProfile.save({completed:Training.ids.slice(0,-1)})")
            assert p.evaluate("inAcademy()&&!canLaunch()&&TrainingProfile.get().completed.length===18")
            assert p.evaluate("TrainingProfile.save({completed:['11']})")
            p.evaluate("showMenu('training')")
            assert p.locator('[data-company]').count()==4
            assert p.locator('[data-enlist]').is_disabled()
            p.locator('[data-company="union"]').tap()
            if '--academy' in sys.argv:
                for w,h in [(568,320),(844,390)]:
                    p.set_viewport_size(dict(width=w,height=h))
                    p.screenshot(path=out/('reward-'+str(w)+'.png'),timeout=90000)
            p.locator('[data-enlist]').tap()
            p.wait_for_function("!inAcademy()&&canLaunch()&&menu==='home'")
            assert p.evaluate("Object.values(profileData.owned).flat().length===5&&starterDeck('astra').length===0")
            print('PASS: 0 owned, 18/19 locked, four choices, exactly 5 owned after one grant',flush=True)
    else:
        assert not p.locator('#onboarding[open]').count()
    assert p.locator('.accountLink').inner_text()==name
    assert p.locator('#main video').count()==0
    assert not p.evaluate("""performance.getEntriesByType('resource').some(e=>e.name.includes('.mp4')&&!e.name.includes('corium-intro.mp4'))""")
    assert not p.get_by_text('AI 연구소',exact=True).first.is_visible()
    assert not p.locator('#labToggle').is_visible()
    assert p.locator('#commanderBar').is_visible()
    assert p.locator('#creditReadout').is_visible()
def unlock(p):
    p.evaluate("showMenu('settings')")
    p.locator('#practiceCode').fill(pin);p.locator('#masterBtn').click()
def screen(p,s):
    if not pending_only:
        # Reading the composite frame through SwiftShader can be slower
        # than the UI interaction itself on a loaded CI runner.
        p.screenshot(path=out/(s+'.png'),timeout=90000)
def pending_reward_sync(p):
    # Hold the same IndexedDB store that settles a battle. A manual refresh
    # must not re-install the pre-victory cloud record over the pending write.
    p.set_viewport_size({'width':667,'height':308})
    p.locator('.accountLink').tap()
    p.evaluate("""async()=>{
      const db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open(PROFILE_DB+'-lock',1);
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      });
      const tx=db.transaction('mutex','readwrite'),store=tx.objectStore('mutex');
      tx.oncomplete=()=>db.close();
      const hold=()=>{if(!window.releaseWrite)store.get(activeProfile).onsuccess=hold};
      hold();
      const attempt={id:receiptId(),profile:activeProfile,epoch:profileData.rewardBook.epoch,
        mode:'campaign',faction:'union',seasonId:'s1',stageId:1,version:CampaignRewards.version};
      const match={attempt,commanders:[{id:'U01',deployed:true}],winner:0,round:6,
        carrierHP:[800,800],corium:[CFG.goal,0]};
      window.paid=settleMatch(match).then(()=>!!match.receipt);
    }""")
    try:
        assert p.evaluate("Object.keys(JSON.parse(sessionStorage.getItem(pendingKey()))).length===1")
        p.locator('#syncAccount').tap()
        assert p.locator('#syncAccount').is_disabled()
    finally:
        p.evaluate('window.releaseWrite=true')
    assert p.evaluate('window.paid')
    p.locator('#syncAccount').wait_for(state='detached')
    p.reload(wait_until='domcontentloaded')
    p.locator('.accountLink').wait_for()
    assert p.evaluate("""()=>{
      const check=d=>d.credits===380&&d.rewardBook.xp===60&&d.rewardBook.first['s1/union/1']&&
        EliteGrowth.status(d,'U01').fragments===1&&Object.keys(d.rewardBook.attempts).length===1;
      return check(profileData)&&check(profileDb[activeProfile].data)&&
        Object.keys(JSON.parse(sessionStorage.getItem(pendingKey())||'{}')).length===0;
    }""")
    saved=accounts['pilot']['progress']
    assert saved['credits']==380 and saved['rewardBook']['xp']==60
    assert saved['rewardBook']['first']['s1/union/1'] and saved['growth']['U01']['fragments']==1
    assert not errors,errors
    print('PASS: first clear, gold, XP and captain fragment survive concurrent sync and reload')
def cross_device_season(p):
    # The account response is the only bridge between independent contexts.
    # Archive the observation alongside a valid receipt and retry the same
    # settlement before moving devices. No real user or service is contacted.
    first=p.evaluate("""async()=>{
      const attempt={id:receiptId(),profile:activeProfile,epoch:profileData.rewardBook.epoch,
        mode:'campaign',faction:'union',seasonId:'s1',stageId:1,version:CampaignRewards.version,result:'win',round:7};
      const row={at:Date.now(),u:[['U01',1,80,1]],stage:1,team:'union',mode:'campaign',out:'win',round:7,
        value:1,met:true,hull:false,daily:false,weekly:false};
      if(!await payAttempt(attempt,row))throw Error('receipt');
      await payAttempt(attempt,row);await storeProfile();
      window.dispatchEvent(new Event('corium-training-saved'));
      return [attempt.id,profileData.credits,profileData.rewardBook.xp];
    }""")
    p.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('corium:beta:v2:draft:'))")
    records=accounts['pilot']['progress']['rewardBook']['history300']['games']
    assert len(records)==1 and records[0]['id']==first[0]
    q=device()
    login(q,'pilot','login')
    next_device=q.evaluate("""async()=>{
      const rows=await CoriumLog250.read(CoriumLog250.owner());
      return [rows.length,rows[0]?.id,profileData.credits,profileData.rewardBook.xp];
    }""")
    assert next_device==[1,*first]
    q.context.close()
    assert not errors,errors
    print('PASS: season receipt restored exactly once in an independent account session')


def operation_reward_layout(p):
    # Exercise public and master labels on each region's first unlocked map.
    size=p.viewport_size
    try:
        for w,h in [(568,320),(667,308)]:
            p.set_viewport_size({'width':w,'height':h})
            clipped=p.evaluate("""()=>{
              const before=stage, failures=[];
              try{
                for(const id of [1,6,11,16]){
                  stage=id;stageScreen();
                  const row=document.querySelector('.missionRewardHeading'),button=$('rewardPreview');
                  if(button.scrollWidth>button.clientWidth+1 || row.scrollWidth>row.clientWidth+1 ||
                      row.scrollHeight>row.clientHeight+1)failures.push([id,button.textContent]);
                }
              }finally{stage=before;stageScreen()}
              return failures;
            }""")
            assert not clipped,(w,clipped)
    finally:
        p.set_viewport_size(size)
def headquarters(p):
    names=['작전 선택','훈련','전술 교범','스쿼드 편성','세력 본부','스킬 교본','보급고','설정']
    assert p.locator('#homeStart').inner_text().strip()==names[0]
    assert p.locator('.homeLinks button').all_inner_texts()==names[1:]
    p.locator('#homeStart').click()
    operation_reward_layout(p)
    p.locator('#homeLink').click()
    p.locator('.homeLinks [data-page="archive"]').click()
    assert p.locator('.menuLeft button:visible').all_inner_texts()==names
    assert p.locator('[data-rule="0"]').get_attribute('aria-pressed')=='true'
    assert p.locator('[data-rule]').count()==28 and not p.locator('[data-archive]').count()
    nav=p.locator('.guideLayout nav')
    assert nav.evaluate('n=>n.scrollWidth>n.clientWidth')
    def topic(label):
        button=nav.get_by_role('button',name=label,exact=True)
        button.click()
        assert button.get_attribute('aria-pressed')=='true'
        return p.locator('#archiveBody').inner_text()
    assert '810개' in topic('성장')
    assert '전투 능력치는 그대로' in p.locator('#archiveBody').inner_text()
    assert p.locator('.ruleExample').count()==1
    assert '캡틴 지정' in topic('캡틴')
    p.locator('[data-step="1"]').click()
    assert nav.locator('[aria-pressed=true]').inner_text()=='특수 명령'
    rules=p.locator('#archiveBody').inner_text()
    assert all(word in rules for word in ['11라운드','전투당 한 번'])
    rules=topic('세력별 명령')
    assert all(word in rules for word in ['스틸윙','깡통따기','레보카 옴네르','M00.EXE'])
    assert '즉시 철수' in topic('철수') and '즉시 철수' not in topic('승리 조건')
    assert '스틸윙 폭격은 기지 보호와 보호막을 무시합니다' in topic('캐리어')
    assert '이미 실은 코리움은 그대로 운반합니다' in topic('채굴')
    assert topic('전투 흐름').count('30초')==2
    rules=topic('명령 선택')
    assert all(word in rules for word in ['이동','공격','경계','명령 교체'])
    assert '적중' in topic('타격 판정')
    assert p.locator('#archiveBody strong').all_inner_texts()==['100%','200%','0%','0%']
    assert '자율 교전' in topic('예측과 자율') and p.locator('.followBoards figure').count()==3
    rules=topic('액션 명령')
    assert all(word in rules for word in ['긴급 회피','추격','직접','3라운드','남은 횟수'])
    rules=topic('스킬')
    assert all(word in rules for word in ['고유 스킬','에너지가 100','필살기'])
    assert '긴급 회피' not in rules and '추격' not in rules
    p.locator('#menuShop').click()
    assert p.locator('.packs .packArt').first.locator('img').count()==1
    assert '모나크 인장' in p.locator('.packs').inner_text() and '확률' not in p.locator('.packs').inner_text()
    assert p.locator('.packs').evaluate('x=>x.scrollWidth>x.clientWidth && x.scrollHeight<=x.clientHeight+1')
    p.locator('.supplyScroll button').last.click()
    p.wait_for_function("document.querySelector('.packs').scrollLeft>0")
    p.locator('#menuElites').click()
    for team in ['union','black_comet','astra','monarch']:
        p.locator(f'[data-house-tab="{team}"]').click()
        p.locator('#eliteQuery').fill('01')
        p.locator('.readFaction').click()
        assert p.locator('.hqReader').get_attribute('data-house')==team
        assert p.locator('.hqReader .houseCrest path').get_attribute('d')==p.locator('.houseHero .houseCrest path').get_attribute('d')
        for n,name in enumerate(['기원','문명','신념','출항','도착','교전']):
            p.locator('.hqReader nav button').nth(n).click()
            p.wait_for_function("document.querySelector('.hqScene').naturalWidth===640")
            assert p.locator('.hqKicker b').inner_text()==name
            assert p.locator('.hqReader article').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            if n==5:
                screen(p,'record-'+team)
        p.keyboard.press('Escape')
        assert p.locator('.hqReader').count()==0 or not p.locator('.hqReader').is_visible()
        assert p.locator('#eliteQuery').input_value()=='01'
        p.locator('#eliteQuery').fill('')
    p.locator('#menuArchive').click()
    assert p.locator('[data-rule="0"]').get_attribute('aria-pressed')=='true'
    for key in ['Deck','Skills','Shop','Settings']:
        p.locator('#menu'+key).click()
        assert p.locator('#menu'+key).get_attribute('aria-current')=='page'
    p.locator('#homeLink').click()
def onboarding(p):
    p.evaluate("showMenu('training'); TrainingProfile.save({cursor:{id:'06',step:12}})")
    p.evaluate("TrainingProfile.save({cursor:{id:'01',step:0}})")
    p.wait_for_timeout(1200)
    p.reload(wait_until='domcontentloaded')
    p.locator('.accountLink').wait_for()
    assert not p.locator('#onboarding').count()
    assert p.evaluate("TrainingProfile.get().checkpoints")=={'06':12,'01':0}
    assert p.evaluate("inAcademy()&&menu==='training'&&!canLaunch()&&!deck.length")
    assert p.evaluate("TrainingProfile.save({completed:Training.ids.slice(0,-1)})")
    p.evaluate("showMenu('stages')")
    assert p.evaluate("menu==='training'&&!document.querySelector('[data-company]')&&!canLaunch()")
    assert p.evaluate("TrainingProfile.save({completed:['11']})")
    p.evaluate("showMenu('training')")
    p.locator('[data-company="union"]').tap()
    p.locator('[data-enlist]').tap()
    p.wait_for_function("!inAcademy()&&canLaunch()&&menu==='home'")
    assert p.evaluate("Object.values(profileData.owned).flat().length===5")

    assert not p.evaluate("profileData.rewardBook.training.guides")
    p.evaluate("showMenu('deck')")
    assert not p.locator('#onboarding').count()
    p.evaluate("showMenu('shop'); TrainingProfile.duplicate([{id:'U01',duplicate:true,fragments:10}])")
    assert not p.locator('#onboarding').count()
    p.evaluate("showMenu('settings')")
    p.locator('#guideReplay').tap()
    p.locator('[data-guide-page=skills]').tap()
    p.locator('[data-guide-skip]').tap()
    assert not p.evaluate('profileData.rewardBook.training.guides')
    p.locator('#menuSettings').tap()
    p.locator('#guideToggle').tap()
    p.wait_for_function("profileData.rewardBook.training.guides")
    guide=p.locator('#onboarding[open]')
    p.set_viewport_size({'width':568,'height':320})
    def check(key,n):
        guide.wait_for()
        assert guide.get_attribute('data-guide')==key,(key,guide.get_attribute('data-guide'))
        for i in range(n):
            p.wait_for_timeout(250)
            if p.locator('#onboarding[open]').count()==0:raise AssertionError((key,i,'gone'))
            b=guide.locator('section').bounding_box()
            r=guide.locator('.guideSpot').bounding_box()
            w,h=p.viewport_size.values()
            assert b['x']>=0 and b['y']>=0 and b['x']+b['width']<=w+1 and b['y']+b['height']<=h+1,(key,i,b)
            assert r['width']>10 and r['height']>10,(key,i,r)
            screen(p,'spot-'+key+str(i))
            guide.locator('[data-guide-next]').tap()
        assert not guide.count(),key
    for key,n in [('stages',3),('archive',2),('deck',3),('elites',2),('skills',2),('shop',3)]:
        p.evaluate('key=>showMenu(key)',key)
        check(key,n)
        p.evaluate('key=>showMenu(key)',key)
        assert not guide.count(),key
    p.locator('[data-pack="mixed"][data-count="1"]').first.wait_for()
    p.evaluate("""()=>{const source=Math.random;Math.random=()=>0;window.restoreRandom=()=>Math.random=source}""")
    p.locator('[data-pack="mixed"][data-count="1"]').first.tap()
    p.locator('#supplyReveal [data-next]').tap()
    p.evaluate('restoreRandom()')
    check('duplicate',1)
    p.locator('#menuStages').tap()
    p.locator('[data-stage="6"]').tap()
    check('quarry',1)
    p.locator('#menuElites').tap()
    p.evaluate("""async()=>{await economicChange(activeProfile,profileData.rewardBook.epoch,d=>{EliteGrowth.credit(d,'U01',1000);return true});Expedition.openElite('U01')}""")
    p.locator('#levelUp').tap()
    check('up',1)
    # The final shard payment awards the badge in the same transaction.
    # There is no separate promotion button or second onboarding dialog.
    for rarity in ('레어','에픽','레전더리','울트라','인피니티'):
        p.locator('#levelUp').tap()
        p.wait_for_function("""rank=>profileData.growth.U01.rarity===rank&&
          document.querySelector('#eliteLevel')?.textContent===rank""",arg=rarity)
        assert not guide.count(),rarity
    assert not p.locator('#levelUp').count()
    assert p.locator('#sheetToken .rankClasp').count()==1
    assert p.evaluate("profileData.growth.U01.invested===810&&profileData.growth.U01.promoted")
    p.set_viewport_size({'width':844,'height':390})
    for key,win,number,n in [('win',0,1,2),('loss',1,1,1),('commander',0,2,1)]:
        p.evaluate("""async ([win,number])=>{
          stage=number;start({mode:'campaign'});
          state.commanders[0].deployed=true;
          state.winner=win;state.phase='ended';state.corium[win]=CFG.goal;
          await settleMatch(state);
          showMenu('result')
        }""",[win,number])
        check(key,n)
    p.evaluate("state=null;showMenu('home')")
    assert p.evaluate("TrainingProfile.claim()")==None
    assert p.evaluate("""async()=>{
      const before=profileData.credits,a=TrainingProfile;
      const previous=JSON.stringify(profileData.owned);
      const claims=await Promise.all([a.claim(),a.claim(),a.claim()]);
      return claims.every(v=>!v)&&a.get().claimed&&a.get().completed.length===19&&
        previous===JSON.stringify(profileData.owned)&&before===profileData.credits&&profileData.rewardBook.training.guides;
    }""")
    p.wait_for_timeout(1200)
    assert accounts['pilot']['progress']['rewardBook']['training']['claimed']
    p.reload(wait_until='domcontentloaded')
    p.locator('.accountLink').wait_for()
    assert not p.locator('#onboarding').count()
    assert p.evaluate("TrainingProfile.get().claimed&&TrainingProfile.get().completed.length===19")
    assert p.evaluate("TrainingProfile.claim()")==None
    q=device();login(q,'pilot','login')
    assert q.evaluate("TrainingProfile.get().claimed&&TrainingProfile.get().completed.length===19")
    assert q.evaluate("TrainingProfile.claim()")==None
    q.evaluate("showMenu('deck')")
    assert not q.locator('#onboarding').count()
    q.evaluate("showMenu('settings')")
    q.locator('#guideReplay').tap()
    q.locator('[data-guide-reset]').tap()
    q.wait_for_function("!profileData.rewardBook.training.seen.length")
    assert q.evaluate("TrainingProfile.get().claimed&&TrainingProfile.get().completed.length===19")
    q.evaluate("showMenu('deck')")
    q.locator('#onboarding [data-guide-skip]').tap()
    q.context.close()
    r=device();login(r,'recruit','signup',True)
    assert r.evaluate("menu==='training'&&!TrainingProfile.get().claimed")
    assert not errors,errors
    print('PASS: signup decisions, six guides, hints, settings replay, single claim, account isolation and cloud reload')

def profile_snapshot(page):
    return page.evaluate("""()=>{
      const d=profileData,b=d.rewardBook;
      return {stage,deck,credits:d.credits,first:b.first,xp:b.xp,levels:d.growth,training:b.training,
              faction:d.faction,owned:d.owned,presets:d.presets,receipts:b.attempts};
    }""")


def settle_receipt(page,receipt,history=False):
    page.evaluate("""async ([id,history])=>{
      const attempt={id,profile:activeProfile,epoch:profileData.rewardBook.epoch,mode:'campaign',
          faction:'union',leader:'U01',seasonId:'s1',stageId:1,version:CampaignRewards.version};
      const m={attempt,commanders:[{id:'U01',deployed:true}],winner:0,round:7,
          carrierHP:[800,800],corium:[CFG.goal,0]};
      if(history){
        const row={at:Date.now(),u:[['U01',1,70,1]],stage:1,team:'union',mode:'campaign',out:'win',round:7,
          value:1,met:true,hull:false,daily:false,weekly:false};
        const result=await payAttempt({...attempt,captain:'U01',result:'win',round:7},row);
        if(!result)throw Error('missing test receipt');
      }else await settleMatch(m);
      await storeProfile();
      window.dispatchEvent(new Event('corium-training-saved'));
    }""",[receipt,history])
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('corium:beta:v2:draft:'))")
    result=profile_snapshot(page)
    assert receipt in result['receipts']
    assert accounts['pilot']['progress']['rewardBook']['attempts']==result['receipts']
    return result


def backup_restore(page):
    account=accounts['pilot']

    def checkpoint(n):
        page.evaluate("""async n=>{
          stage=n;await storeProfile();window.dispatchEvent(new Event('corium-training-saved'));
        }""",n)

    def saved(n):
        page.wait_for_function("""n=>!Object.keys(localStorage).some(k=>k.startsWith('corium:beta:v2:draft:'))&&
            document.querySelector('.accountLink')?.textContent==='pilot'&&!!activeProfile&&stage===n""",arg=n)
        assert account['progress']['stage']==n

    def transfer():
        page.locator('.accountLink').click()
        page.locator('a[href$="transfer.html?account=1"]').click()
        page.locator('#save').wait_for()

    def accept(dialog):
        assert dialog.type=='confirm' and '기록' in dialog.message
        dialog.accept()

    def offline(route):
        req=route.request
        if req.method=='POST' and req.post_data_json['op']=='save':
            return route.abort('internetdisconnected')
        return api(route)

    def load(data):
        page.locator('#load').set_input_files(dict(name='copy.json',mimeType='application/json',
                                                  buffer=json.dumps(data).encode()))

    page.on('dialog',accept)
    for n in range(1,4):
        receipt='qa-local-'+str(n)
        initial=settle_receipt(page,receipt,history=True)
        assert len(initial['receipts'])==n and initial['levels']['U01']['fragments']==n
        checkpoint(6);saved(6)
        original=profile_snapshot(page)
        transfer()
        with page.expect_download() as incoming:
            page.locator('#save').click()
        exported=json.loads(incoming.value.path().read_text())
        incoming.value.delete()
        assert exported['format']=='corium-beta-2' and exported['accountId']==account['id']
        assert exported['formation']['stage']==6 and 'master' not in exported['formation']
        assert 'session' not in exported and 'password' not in exported
        assert receipt in exported['formation']['rewardBook']['attempts']
        page.locator('#back').click()
        page.locator('.accountLink').wait_for()
        saved(6)
        # Simulate a failed upload and close the page before the retry timer.
        url='**/functions/v1/corium-beta'
        page.context.route(url,offline)
        checkpoint(11)
        page.wait_for_function("document.querySelector('.accountLink').textContent.includes('저장 대기')")
        assert account['progress']['stage']==6
        assert page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('corium:beta:v2:draft:'))")
        page.context.unroute(url,offline)
        page.reload(wait_until='domcontentloaded')
        page.locator('.accountLink').wait_for()
        saved(11)
        # A new server revision leaves this device's draft in the backup slot.
        account['progress']['stage']=16
        account['revision']+=1
        checkpoint(1)
        page.wait_for_function("document.querySelector('.accountLink').textContent.includes('충돌')")
        page.locator('.accountLink').click()
        page.locator('#syncAccount').click()
        page.locator('#keepCloud').click()
        saved(16)
        page.locator('.accountLink').click()
        page.locator('#restoreLastBackup').click()
        saved(1)
        transfer()
        load({**exported,'accountId':'foreign-fixture'})
        page.wait_for_function("document.getElementById('status').textContent.includes('현재 계정')")
        assert account['progress']['stage']==1
        load(exported)
        page.locator('.accountLink').wait_for()
        saved(6)
        assert profile_snapshot(page)==original
        assert settle_receipt(page,receipt)==original
        assert page.evaluate('''async n=>{
          const book=profileData.rewardBook;
          return book.history300.epoch===book.epoch&&book.history300.games.length===n&&
            (await CoriumLog250.read(CoriumLog250.owner())).length===n;
        }''',n)
        print('PASS: backup, offline recovery, conflict, import, receipt replay',n,flush=True)


def rollback(page,previous):
    def switch(directory):
        # Keep one origin, the same account and the same IndexedDB database.
        version=json.loads((directory/'three-build.json').read_text())['version']
        srv.RequestHandlerClass=partial(Quiet,directory=str(directory.resolve()))
        page.reload(wait_until='domcontentloaded')
        page.locator('.accountLink').wait_for()
        page.wait_for_function("v=>document.title.includes(v)&&!!activeProfile&&!!profileData",arg=version)
        assert page.locator('.accountLink').inner_text()=='pilot'
        return version

    prior=switch(previous)
    for n in range(1,4):
        old_id='qa-old-'+str(n)
        new_id='qa-new-'+str(n)
        old=settle_receipt(page,old_id)
        current=switch(root)
        assert current!=prior and profile_snapshot(page)==old
        assert settle_receipt(page,old_id)==old
        new=settle_receipt(page,new_id)
        assert len(new['receipts'])==n*2 and new['levels']['U01']['fragments']==n*2
        assert switch(previous)==prior and profile_snapshot(page)==new
        assert settle_receipt(page,new_id)==new
        print('PASS: update and rollback',n,prior,current,prior,len(new['receipts']),'receipts',flush=True)


with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
    p=device();screen(p,'login');login(p,'pilot','signup')
    p.wait_for_timeout(1100)
    if '--backup-restore' in sys.argv[3:] or '--rollback' in sys.argv[3:]:
        p.set_default_timeout(45000)
        if '--rollback' in sys.argv[3:]:
            rollback(p,Path(sys.argv[sys.argv.index('--rollback')+1]))
        else:
            backup_restore(p)
        assert not errors,errors
        browser.close()
        srv.shutdown()
        sys.exit(0)
    if '--onboarding' in sys.argv[3:]:
        onboarding(p)
        browser.close()
        srv.shutdown()
        sys.exit(0)
    if pending_only:
        pending_reward_sync(p)
        cross_device_season(p)
        browser.close()
        srv.shutdown()
        sys.exit(0)
    p.evaluate('async()=>{stage=6;await storeProfile()}')
    p.wait_for_timeout(2200)
    assert accounts['pilot']['progress']['stage']==6
    p.evaluate("()=>{const k='corium:beta:v2:auth',a=JSON.parse(localStorage.getItem(k));a.until=0;localStorage.setItem(k,JSON.stringify(a))}")
    p.reload(wait_until='domcontentloaded');p.locator('.accountLink').wait_for()
    assert p.evaluate('stage')==6
    q=device();login(q,'pilot','login')
    assert q.evaluate('stage')==6
    q.evaluate('async()=>{stage=11;await storeProfile()}')
    q.wait_for_timeout(1800)
    p.evaluate('async()=>{stage=1;await storeProfile()}');p.wait_for_timeout(2000)
    assert accounts['pilot']['progress']['stage']==11
    p.locator('.accountLink').click();p.locator('#syncAccount').click();p.locator('#keepCloud').click()
    p.wait_for_function('()=>stage===11')
    q.context.close()
    unlock(p);p.locator('#labToggle').wait_for()
    assert p.evaluate('profileData.master')
    p.reload(wait_until='domcontentloaded')
    p.locator('#labToggle').wait_for()
    assert p.evaluate('profileData.master')
    p.evaluate("showMenu('home')")
    for width,height in [(874,402),(844,390),(667,375),(568,320)]:
        p.set_viewport_size({'width':width,'height':height});p.wait_for_timeout(250)
        screen(p,'home-'+str(width))
        boxes=p.evaluate("Array.from(document.querySelectorAll('.mast button,.mastEnd a,.mastEnd .balance')).filter(x=>x.offsetWidth).map(x=>[x.getBoundingClientRect().left,x.getBoundingClientRect().right])")
        assert all(x[0]>=-1 and x[1]<=width+1 for x in boxes),boxes
        assert p.evaluate("Array.from(document.querySelectorAll('.labLink:not(.accountLink)')).every(x=>x.clientWidth>=x.scrollWidth)")
        controls=p.locator('.mastEnd .labLink:visible')
        assert controls.count()==1
        assert p.locator('#labToggle').is_visible()
        assert p.locator('.mastEnd a').count()==0
        assert p.locator('#commanderXP').inner_text().endswith(' XP')
        assert p.locator('#commanderBar').evaluate('b=>b.value===levelState().amount&&b.max===levelState().cost')
        assert p.locator('.homeLinks button').all_inner_texts()==['훈련','전술 교범','스쿼드 편성','세력 본부','스킬 교본','보급고','설정']
        assert p.locator('.homeLinks button').evaluate_all('bs=>bs.every(b=>b.getBoundingClientRect().right<=innerWidth)')
        assert p.locator('#labChoices').is_hidden()
        assert controls.evaluate_all("""buttons=>buttons.every(b=>{
          const face=getComputedStyle(b,'::before'),rect=b.getBoundingClientRect();
          return rect.height>=30&&parseFloat(face.height)<=24&&parseFloat(getComputedStyle(b).fontSize)<=11&&
            document.elementFromPoint(rect.left+rect.width/2,rect.top+2)===b;
        })""")
    p.set_viewport_size({'width':844,'height':390})
    headquarters(p)
    p.locator('#labToggle').click()
    assert p.locator('#labChoices button:visible').count()==2
    p.get_by_text('AI 연구소',exact=True).first.click()
    p.wait_for_function("document.querySelectorAll('#labFactions strong').length===4")
    assert p.locator('#labFactions strong').count()==4
    assert '80기' in p.locator('#labRoster').inner_text()
    p.locator('#fitModel').click();p.get_by_text('검증 결과와 가중치를 저장했어요').wait_for();screen(p,'ai')
    p.locator('#labClose').click()
    p.locator('#labToggle').click()
    p.get_by_text('밸런스 연구소',exact=True).first.click()
    p.wait_for_function("document.querySelectorAll('#labUnit option').length===80")
    assert p.locator('#labUnit option').count()==80
    for faction in ['union','black_comet','astra','monarch']:
        p.locator('#labFaction').select_option(faction)
        assert p.locator('#labUnit option').count()==20
    p.locator('#labUnit').select_option('M09')
    assert '계승' in p.locator('#labAbilities').inner_text()
    p.locator('#runPair').click()
    p.wait_for_function("()=>document.querySelector('#cloudHint').textContent.includes('완료')||document.querySelector('#cloudHint').textContent.includes('실패')",timeout=110000)
    print('paired:',p.locator('#cloudHint').inner_text(),p.locator('#patchSummary').inner_text(),flush=True)
    screen(p,'patch');assert p.locator('#savePatch').is_visible()
    p.locator('#savePatch').click();p.locator('#labClose').click()
    p.evaluate("showMenu('settings')");p.locator('#masterBtn').click()
    assert p.locator('.mastEnd .labLink:visible').count()==1
    p.wait_for_function("()=>!document.querySelector('#masterBtn').disabled && !profileData.master")
    assert 'masterKey' not in accounts['pilot']
    assert not p.locator('#labToggle').is_visible()
    p.reload(wait_until='domcontentloaded');p.locator('.accountLink').wait_for()
    assert p.locator('.mastEnd .labLink:visible').count()==1
    p.evaluate("showMenu('settings')")
    p.locator('#settingsLogout').click()
    p.locator('#betaCredentials').wait_for()
    login(p,'legacy','login')
    p.reload(wait_until='domcontentloaded');p.locator('.accountLink').wait_for()
    assert p.locator('.accountLink').inner_text()=='legacy'
    p.locator('.accountLink').click()
    assert not p.locator('#useData').count()
    assert p.locator('.coriumPanel a[href$="transfer.html?account=1"]').is_visible()
    p.locator('#stopSession').click()
    p.locator('#betaCredentials').wait_for()
    login(p,'tester','signup');assert p.evaluate('stage')==1
    unlock(p);p.wait_for_timeout(600)
    assert p.locator('.mastEnd .labLink:visible').count()==1
    assert not p.evaluate('profileData.master')
    p.evaluate("showMenu('home')")
    p.locator('#homeStart').click()
    assert p.locator('[data-stage]:not(.lockedMission)').count()==4
    operation_reward_layout(p)
    assert p.locator('.missionGoal').inner_text()==p.evaluate('FactionRegistry.get(CampaignRewards.opponent(prefFaction,stage)).n')
    assert p.evaluate("""()=>{
      const key='s1/'+prefFaction+'/1',first=profileData.rewardBook.first;
      first[key]='paid';
      try{
        stageScreen();
        const button=n=>document.querySelector('[data-stage="'+n+'"]');
        return button(1).textContent.trim()==='1'&&!button(1).querySelector('svg')&&
          button(1).classList.contains('clearedMission')&&!button(2).classList.contains('clearedMission')&&button(3).classList.contains('lockedMission');
      }finally{delete first[key];stageScreen()}
    }""")
    assert not p.locator('#regionReward').count()
    screen(p,'operations')
    tokens=p.evaluate("""async ()=>{
      const ids=[],d=document.querySelector('#rewardDialog');
      for(const [team,plan] of Object.entries(SeasonRoutes)){
        for(let n=1;n<=20;n++){
          RewardUI.preview(n,null,team);
          const images=d.querySelectorAll('img'),last=n%5===0;
          const u=unitById(plan.boss[Math.floor((n-1)/5)]);
          if(images.length!==Number(last)||d.innerText.includes(u.name)!==last||
             /단계|합류/.test(d.innerText))throw Error(team+' preview '+n);
          if(last){
            if(images[0].getAttribute('src')!==tokenUrl(u))throw Error(u.id+' token');
            await images[0].decode();ids.push(u.id);
          }
          d.close();
        }
      }
      return ids;
    }""")
    assert len(tokens)==len(set(tokens))==16
    p.locator('[data-stage="6"]').click()
    p.locator('[data-stage="10"]').click()
    assert p.locator('#rewardDialog').is_visible()
    p.locator('#rewardDialog .rewardToken img').wait_for()
    assert p.locator('#rewardDialog').evaluate('el=>el.scrollHeight<=el.clientHeight+1')
    screen(p,'stage-reward')
    p.locator('.rewardClose').click()
    p.locator('#arenaMode').click()
    p.locator('[data-zone="2"]').click()
    assert p.evaluate('stage')==6
    p.locator('#backSingle').click()
    assert p.locator('[data-stage="6"]').get_attribute('aria-pressed')=='true'
    p.locator('#arenaMode').click()
    assert p.locator('[data-zone="2"]').get_attribute('aria-pressed')=='true'
    screen(p,'arena')
    p.locator('#go').click()
    p.wait_for_function("state?.attempt?.mode==='arena'")
    if p.locator('#cinemaSkip').is_visible():
        assert p.locator('#cinemaSkip strong').inner_text()==p.evaluate('missionName(state.stageId)')
        p.locator('#cinemaSkip').click()
    p.wait_for_timeout(2400)
    assert p.evaluate("state.rival.source==='lab'&&state.teams[0]!==state.teams[1]&&state.attempt.mode==='arena'")
    assert p.evaluate("stage===6 && state.stageId>=11 && state.stageId<=15 && state.attempt.stageId===state.stageId")
    assert reports and all(x['account']==accounts['tester']['id'] and x['consent'] is True for x in reports)
    p.evaluate('async()=>{state.round=5;state.corium[0]=CFG.goal;await end()}')
    p.wait_for_timeout(2400)
    assert p.evaluate("profileData.rewardBook.xp===110&&profileData.credits===462&&Object.keys(profileData.rewardBook.first).length===0")
    assert any(r['status']=='win' and r['summary']['mode']=='arena' and 'patterns' in r['summary'] for r in reports)
    if p.locator('#cinemaSkip').is_visible():p.locator('#cinemaSkip').click()
    p.locator('#openBattleReport').click()
    p.locator('#backLobby').click()
    p.locator('#backSingle').click()
    assert p.evaluate('stage')==6
    assert p.locator('[data-stage="6"]').get_attribute('aria-pressed')=='true'
    assert opened==['pilot','tester'],opened
    assert not errors,errors
    print('PASS: two devices, signup, auto login, revision conflict, account isolation, master access, game reports and simulation')
    browser.close()
srv.shutdown()
