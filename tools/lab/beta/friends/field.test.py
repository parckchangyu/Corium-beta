"""Serve an assembled field and test actual captain controls against generated snapshots."""
import argparse
import json
import os
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def snapshots(build):
    code = """
      import {readFileSync} from 'node:fs';
      import {createEngine} from './engine.mjs';
      import {project} from './view.mjs';
      const source=readFileSync(process.argv[2]+'/campaign-study.js','utf8');
      const players=['union','black_comet'].map((faction,i)=>({
        faction,squad:[1,2,3,4,5].map(n=>({id:'UB'[i]+'0'+n,level:i?30:1}))
      }));
      const e=createEngine({source,stage:1,seed:42,players});
      const frames=[],capture=()=>frames.push(project(e.state(),1));
      capture();
      for(const side of [0,1])e.act(side,{type:'deploy',id:'UB'[side]+'03',x:3,y:side?7:0});
      capture();e.step(.1);capture();
      e.act(1,{type:'move',id:'B03',x:3,y:6});capture();
      e.act(1,{type:'ready'});capture();
      e.act(0,{type:'ready'});e.step(.05);capture();e.step(.2);capture();
      // Real roster skills and a separate projected match for each effect.
      const casts=[];
      for(const [faction,id] of [['union','U05'],['astra','A08'],['black_comet','B05'],['astra','A05']]){
        const squad=[1,2,Number(id.slice(1)),4,3].map(n=>({id:id[0]+'0'+n,level:1}));
        const p={faction,squad};
        const game=createEngine({source,stage:1,seed:42,players:[p,p]});
        game.state().corium=[300,300]; // Include the higher-cost skill fixtures.
        for(const side of [0,1]){
          if(!game.act(side,{type:'deploy',id,x:3,y:side?7:0}))throw Error('Missing '+id);
          game.act(side,{type:'ready'});
        }
        game.step(.05);
        for(const u of game.state().captains)Object.assign(u,{x:4+u.side,y:3+u.side});
        if(id==='A08')game.state().captains[1].curhp-=60;
        const actor=game.state().captains[1];
        actor.energy=100;
        if(game.act(1,{type:'skill',id,skill:actor.skillId}))throw Error('Manual special accepted');
        frames.push(project(game.state(),1));
        game.step(.35);
        if(actor.energyPulse?.id!==actor.skillId||actor.energy>=100)throw Error('No auto cast '+id);
        casts.push(project(game.state(),1));
      }
      const redraw=createEngine({source,stage:1,seed:42,players});
      for(let n=0;n<2;n++){
        if(!redraw.act(1,{type:'shuffle'}))throw Error('Full hand redraw failed');
        frames.push(project(redraw.state(),1));
      }
      const p={faction:'union',captain:'U01',squad:['U01','U02','U10','U04','U05'].map(id=>({id,level:1}))};
      const duel=createEngine({source,stage:1,seed:42,players:[p,p]}),s=duel.state();
      s.corium=[2000,2000];s.troops=[];s.obstacles=[];s.mines=[];s.environment.rocks=[];
      for(const side of [0,1]){
        if(!duel.act(side,{type:'deploy',id:'U10',x:3,y:side?7:0}))throw Error('Missing gunner');
        Object.assign(s.captains.find(u=>u.side===side),{x:3+side,y:2});
      }
      const orders=[];
      for(const type of ['attack','move','guard']){
        const op={type,id:'U10'};
        if(type==='attack')op.target={x:3,y:2};
        if(type==='move')op.target={x:4,y:3};
        if(!duel.act(1,op)||s.captains[1].commands.join(',')!==type)throw Error('Invalid replacement '+type);
        orders.push(project(s,1));
      }
      for(const side of [0,1]){
        if(!duel.act(side,{type:'attack',id:'U10',target:{id:'U10',side:1-side}}))throw Error('Attack refused');
        duel.act(side,{type:'ready'});
      }
      const exchange=[project(s,1)];
      for(let i=0;i<40&&!s.captains[0].strike;i++)duel.step(.05);
      if(!s.captains.every(u=>u.strike?.at===s.elapsed))throw Error('Expected crossfire');
      exchange.push(project(s,1));
      duel.step(.3);exchange.push(project(s,1));
      console.log(JSON.stringify({frames,casts,orders,exchange}));
    """
    raw = subprocess.check_output(['node','--input-type=module','-',str(build.resolve())],
                                  input=code.encode(),cwd=Path(__file__).parent)
    return json.loads(raw)


def check_exchange(page,exchange,shots):
    # Forward calls to the real renderer and mixer. Inspect the render time
    # before a slow WebGL readback can advance the browser's animation frame.
    page.evaluate("""()=>{
      globalThis.FriendLink={room:()=>({seat:1})};
      FieldMusic.setEnabled(false);mute=false;FieldSound.unlock();
      Object.assign(CORIUM_VIEW,{particles:true,reduceMotion:false,quality:'high'});
    }""")
    page.wait_for_function("FieldSound.status().engagementBank==='loaded'")
    result=page.evaluate("""([before,hit,after])=>{
      const previous=CoriumBattleArt,play=FieldSound.play,events=[],drawn=[];
      const send=packet=>FriendField.receive(FriendCodec.decode(packet));
      const render=age=>{
        resize();cam.paintedAt=state.elapsed+age;
        TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR);
        if(CoriumThree.state().reason)throw Error(CoriumThree.state().reason);
      };
      globalThis.CoriumBattleArt={...previous,shot(...args){
        drawn.push([args[1].side,args[2],args[9]]);
        return previous.shot(...args);
      }};
      FieldSound.play=(kind,...rest)=>{
        if(kind==='weapon/auto')events.push(kind);
        return play(kind,...rest);
      };
      try{
        send(before);send(hit);
        const saved=shots.slice(),hp=state.captains.map(u=>u.curhp).join();
        send(hit);
        if(shots.length!==2||shots.some((v,i)=>v!==saved[i]))throw Error('Repeated muzzle');
        render(.112);
        if(hp!==state.captains.map(u=>u.curhp).join())throw Error('Render changed HP');
        render(.29);
        send(after);
        return {drawn,events,expired:shots.length===0};
      }finally{globalThis.CoriumBattleArt=previous;FieldSound.play=play}
    }""",exchange)
    assert len(result['events'])==2 and result['expired'],result
    assert sorted(x[0] for x in result['drawn'])==[0,1],result
    assert all(abs(t-.112/.26)<1e-6 and gap==.055 for _,t,gap in result['drawn']),result
    print('PASS friend crossfire',result,flush=True)
    page.evaluate("()=>FriendField.reset()")


def check(page,frames,casts,orders,shots):
    evaluate=page.evaluate
    def snap(name):
        if shots:
            page.screenshot(path=shots / (name+'.png'))
    def deliver(idx):
        evaluate('(raw)=>FriendField.receive(FriendCodec.decode(raw))',frames[idx])

    evaluate("""()=>{
      globalThis.ops=[];
      globalThis.FriendLink={room:()=>({seat:1}),act(op){ops.push(op);return true},
        leave(){ops.push({type:'leave'});FriendField.reset()},
        surrender(){ops.push({type:'surrender'})}};
    }""")
    deliver(0)
    assert evaluate("()=>CoriumEnergy.enabled()&&CFG.command===30&&CFG.action===30&&state.left===30")
    initial=evaluate("()=>{showDrawer();return state.hand.slice()}")
    swap=page.locator('#shuffleBtn')
    assert not page.locator('#openingSwap').is_visible()
    assert '무료' in swap.text_content()
    swap.tap()
    assert evaluate("()=>ops.at(-1).type==='shuffle'&&ops.at(-1).drawCount===0&&!state.handExchanges[0]&&state.corium[0]===200")
    assert initial==evaluate("()=>state.hand")
    deliver(-2)
    assert evaluate("()=>state.handExchanges[0]===1&&state.corium[0]===200")
    assert set(initial).isdisjoint(evaluate("()=>state.hand"))
    assert '200' in swap.text_content() and swap.is_enabled()
    swap.tap()
    assert evaluate("()=>ops.at(-1).drawCount===1&&state.corium[0]===200")
    deliver(-1)
    assert swap.is_disabled() and evaluate("()=>state.handExchanges[0]===2&&state.corium[0]===0")
    evaluate("()=>FriendField.reset()")
    deliver(0)
    assert evaluate("""()=>{
      const time=state.elapsed;
      tick(.05);AIplan();
      const ok=deployElite(0,'B03',{x:3,y:7});
      return ok&&!state.captains.length&&state.elapsed===time&&ops.at(-1).type==='deploy';
    }""")
    deliver(1)
    evaluate("""()=>{
      globalThis.actor=state.captains.find(u=>u.side===0);
      showCaptain(actor);document.querySelector('#modal [data-mode=move]').click();
    }""")
    deliver(2)
    assert evaluate("""()=>{
      if(selection!==actor||selection.mode!=='move')return false;
      const foe=state.captains.find(u=>u.side===1);
      if(FriendField.target(foe).side!==0||FriendField.target(actor).side!==1)return false;
      const tile={x:3,y:6};
      if(!planMove(actor,tile))return false;
      finishTargeting(actor);
      return !actor.route.length&&ops.at(-1).type==='move';
    }""")
    deliver(3)
    assert evaluate("""()=>{
      if(selection!==actor||actor.route.length!==1||!document.querySelector('[data-clear=move]'))return false;
      document.querySelector('[data-clear=move]').click();
      return ops.at(-1).type==='cancel'&&actor.route.length===1;
    }""")
    assert evaluate("""()=>{
      const n=ops.length;
      return !FieldAbilities.playerSkill(0,actor,null,'C09')&&ops.length===n;
    }""")
    page.locator('#readyBtn').tap()
    assert evaluate("()=>ops.at(-1).type==='ready'&&!state.ready[0]")
    deliver(4)
    assert page.locator('#readyBtn').text_content()=='준비 취소'
    print('command',evaluate("()=>ops"),flush=True)
    snap('friend-command')
    deliver(5);deliver(6)
    assert evaluate("()=>selection===actor&&state.phase==='action'&&state.captains.includes(actor)")
    assert evaluate("()=>actor.autoMoveLeft===3&&actor.autoShotsLeft===19&&actor.energy>20")
    for index,skill in enumerate(['C09','C01','FA03','FB04','SA01'],6):
        if index>6:
            evaluate("()=>FriendField.reset()")
            deliver(index)
        evaluate("""()=>{
          window.actor=state.captains.find(u=>u.side===0);
          window.beforeCast=[actor.x,actor.y,actor.curhp,ops.length];
          showCaptain(actor);
        }""")
        assert page.locator('#modal [data-skills]').evaluate_all("buttons=>buttons.map(b=>b.dataset.skills)")==['C09']
        if skill!='C09':
            chip=page.locator('#modal [data-energy-skill="'+skill+'"]')
            assert chip.get_attribute('data-energy')=='100'
            chip.tap()
            assert '에너지 100' in page.locator('#elitePopover').inner_text()
            chip.tap()
            assert evaluate("""skill=>{
              const [x,y,hp,count]=beforeCast;
              return !FieldAbilities.playerSkill(0,actor,null,skill)&&ops.length===count&&
                actor.mode!=='skill'&&actor.x===x&&actor.y===y&&actor.curhp===hp&&actor.energy===100;
            }""",skill),skill
            evaluate('(raw)=>FriendField.receive(FriendCodec.decode(raw))',casts[index-7])
            assert evaluate("""skill=>selection===actor&&actor.energyPulse?.id===skill&&
              actor.energy<100&&ops.length===beforeCast[3]""",skill),skill
            assert chip.get_attribute('data-condition-state')=='발동'
            continue
        page.locator('#modal [data-skills="C09"]').tap()
        assert evaluate("""skill=>{
          const [x,y,hp,count]=beforeCast,op=ops.at(-1);
          return ops.length===count+1&&op.type==='skill'&&op.skill===skill&&op.id===actor.id&&
            op.deployment===actor.deployment&&!('target' in op)&&!op.queued&&!op.retarget&&
            actor.mode!=='skill'&&actor.x===x&&actor.y===y&&actor.curhp===hp&&!state.castQueue.length;
        }""",skill),skill
    print('PASS friend emergency dodge, four auto casts and energy snapshots',flush=True)
    evaluate("()=>FriendField.reset()")
    for i,key in enumerate(['attack','move','guard']):
        evaluate('(raw)=>FriendField.receive(FriendCodec.decode(raw))',orders[i])
        if not i:
            evaluate("()=>{window.actor=state.captains.find(u=>!u.side);showCaptain(actor)}")
        assert evaluate("""key=>selection===actor&&actor.commands.join(',')===key&&
          document.querySelectorAll('#modal [data-clear]').length===1&&
          document.querySelector('#modal [data-clear]').dataset.clear===key&&
          document.querySelector('#modal .orderStrip [data-step]').dataset.step===key""",key),key
        if key=='move':
            page.locator('#modal [data-mode=guard]').tap()
            assert evaluate("()=>ops.at(-1).type==='guard'&&actor.commands.join(',')==='move'")
    print('PASS single order replacement follows room snapshots',flush=True)
    assert page.locator('#pauseBtn').is_disabled()
    evaluate("()=>$('lobbyBtn').click()")
    page.locator('#friendBattleSheet button.danger').tap()
    assert evaluate("()=>ops.at(-1).type==='surrender'&&state.winner===null")
    evaluate("()=>FriendField.result({winner:1,reason:'surrender'})")
    assert page.locator('#friendHeadline').text_content()=='패배'
    snap('friend-result')
    page.locator('#friendBattleSheet button').tap()
    assert evaluate("()=>!FriendField.active()&&!state&&!$('pauseBtn').disabled")


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('build',type=Path)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True,parents=True)
    data=snapshots(args.build)
    handler=partial(Static,directory=str(args.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
        server.handle_error=lambda *_:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page=browser.new_page(viewport=dict(width=568,height=320),has_touch=True,is_mobile=True)
        errors=[]
        page.on('pageerror',lambda e:(errors.append(e.stack),print(e.stack[:400],flush=True)))
        page.set_default_timeout(90000)
        page.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
        check_exchange(page,data['exchange'],args.shots)
        check(page,data['frames'],data['casts'],data['orders'],args.shots)
        assert not errors,errors
        print('PASS friend field controls, authority, reconciling active actors, surrender and exit')
        browser.close()
        server.shutdown()
