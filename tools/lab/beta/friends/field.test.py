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
      // Use real roster skills and a separate projected match per button.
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
        frames.push(project(game.state(),1));
      }
      const redraw=createEngine({source,stage:1,seed:42,players});
      for(let n=0;n<2;n++){
        if(!redraw.act(1,{type:'shuffle'}))throw Error('Full hand redraw failed');
        frames.push(project(redraw.state(),1));
      }
      console.log(JSON.stringify(frames));
    """
    raw = subprocess.check_output(['node','--input-type=module','-',str(build.resolve())],
                                  input=code.encode(),cwd=Path(__file__).parent)
    return json.loads(raw)


def check(page,frames,shots):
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
    for index,skill in enumerate(['C09','C01','FA03','FB04','SA01'],6):
        if index>6:
            evaluate("()=>FriendField.reset()")
            deliver(index)
        evaluate("""()=>{
          window.actor=state.captains.find(u=>u.side===0);
          window.beforeCast=[actor.x,actor.y,actor.curhp,ops.length];
          showCaptain(actor);
        }""")
        page.locator('#modal [data-skills="'+skill+'"]').tap()
        assert evaluate("""skill=>{
          const [x,y,hp,count]=beforeCast,op=ops.at(-1);
          return ops.length===count+1&&op.type==='skill'&&op.skill===skill&&op.id===actor.id&&
            op.deployment===actor.deployment&&!('target' in op)&&!op.queued&&!op.retarget&&
            actor.mode!=='skill'&&actor.x===x&&actor.y===y&&actor.curhp===hp&&!state.castQueue.length;
        }""",skill),skill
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
    frames=snapshots(args.build)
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
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
        check(page,frames,args.shots)
        assert not errors,errors
        print('PASS friend field controls, authority, reconciling active actors, surrender and exit')
        browser.close()
        server.shutdown()
