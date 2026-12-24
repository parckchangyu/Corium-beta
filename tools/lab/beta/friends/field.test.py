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
    page.locator('#readyBtn').tap()
    assert evaluate("()=>ops.at(-1).type==='ready'&&!state.ready[0]")
    deliver(4)
    assert page.locator('#readyBtn').text_content()=='준비 취소'
    print('command',evaluate("()=>ops"),flush=True)
    snap('friend-command')
    deliver(5);deliver(6)
    assert evaluate("()=>selection===actor&&state.phase==='action'&&state.captains.includes(actor)")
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
