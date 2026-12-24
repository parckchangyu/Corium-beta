"""Real field smoke and overlay invariants. Run against a built Pages tree."""
import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, shots):
    read=page.evaluate
    def snap(name):
        if shots:
            page.screenshot(path=shots / (name+'.png'))

    for selector in ('#homeStart','[data-stage="1"]','#go'):
        page.locator(selector).first.tap()
    page.wait_for_function("()=>state?.phase==='command'")
    print('Field ready',read("""()=>{
      BattleCinema.finish();updateHUD();state.pause=true;
      globalThis.paintFrame=(time=state.elapsed)=>{
        resize();cam.paintedAt=time;
        TerritosWorld.render(c,W,H,state,state.stageId,cam,time,false,DPR);
        if(CoriumThree.state().reason)throw Error(CoriumThree.state().reason);
        return TerritosWorld.fieldSignals.info();
      };
      globalThis.scene=(map,faction='union')=>{
        const prefix={union:'U',black_comet:'B',astra:'A',monarch:'M'}[faction];
        const deck=[2,3,4,5,6].map(i=>prefix+'0'+i);
        startBase({teams:[faction,'black_comet'],environmentSeed:9821},map,{deck,prefFaction:faction});
        BattleCinema.finish();state.pause=true;state.elapsed=2;
        return state.stageId;
      };
      return [state.teams,W,H,CORIUM_VIEW.quality,!!state.pause,paintFrame()];
    }"""),flush=True)
    page.wait_for_function('()=>CoriumThree.unitHud(state.troops[0])?.hidden===false')
    read('()=>{globalThis.stopPaintLoop=true}')
    print('haul',read("""()=>{
      state.elapsed=2;const t=state.troops[0];
      const cells=Array.from({length:64},(_,i)=>({x:i%8,y:i>>3})).filter(p=>
        valid(p.x,p.y)&&p.x>=2&&p.x<=5&&p.y>=2&&p.y<=5);
      const at=cells[Math.floor(cells.length/2)];
      Object.assign(t,at,{ix:at.x,iy:at.y,mode:'back',carry:37});
      paintFrame();const env=viewEnv(),p=CombatArt.foot(env,t.x,t.y,t.lane);
      handleTap(p.x,p.y-11*env.scale);
      const before=JSON.stringify([state.corium,state.deposits,state.troops]);
      const info=paintFrame();
      if(before!==JSON.stringify([state.corium,state.deposits,state.troops]))throw Error('hauler state changed');
      if(!info.haul?.route?.length||!info.haul.label.includes('미입고 37'))throw Error('cargo '+JSON.stringify(info));
      return info;
    }"""),flush=True)
    snap('haul')
    assert read("""()=>{
      const t=state.troops[0];t.mode='mining';t.carry=0;
      return paintFrame().haul?.label==='채굴 중'&&!paintFrame().haul?.route.length;
    }""")
    print('carrier',read("""()=>{
      scene(1);state.carrierHP[1]=0;state.phase='ended';state.winner=0;
      paintFrame(state.elapsed+.74);
      const info=CoriumThree.finaleInfo();
      if(!info.split[1])throw Error('Comet hull '+JSON.stringify(info));
      state.carrierHP[1]=state.carrierMaxHP;state.phase='command';state.winner=null;
      paintFrame();
      if(CoriumThree.finaleInfo().split[1])throw Error('Comet geometry not restored');
      return info;
    }"""),flush=True)
    for sector in (1,6,11,16):
        for faction in ('union','black_comet','astra','monarch'):
            result=read("""([map,faction])=>{
              scene(map,faction);
              const env=state.environment;
              if(state.stageId!==map||state.teams[0]!==faction)throw Error('scenario');
              state.round=env.rules.period||2;RegionEnvironment.begin();
              state.left=1;state.phase='action';
              const info=paintFrame();
              if(map===6&&!info.falling.length)throw Error('no rockfall');
              if(map===11&&(env.current!==info.resonant||env.next!==info.next||env.current===env.next))throw Error('resonance');
              if(map===16&&(!env.warning||info.exposed.length))throw Error('pulse');
              return [map,faction,info];
            }""",[sector,faction])
            print('landscape',result,flush=True)
            if faction=='union':snap(str(sector)+'-'+faction)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('build', type=Path)
    cli.add_argument('--shots', type=Path)
    cli.add_argument('--size', default='568x320')
    args = cli.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    width, height = map(int, args.size.split('x'))
    handler=partial(Static, directory=str(args.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        server.handle_error=lambda *_:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page=browser.new_page(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True)
        errors=[]
        page.on('pageerror',lambda e: (errors.append(e.stack), print(e.stack[:400],flush=True)))
        page.set_default_timeout(90000)
        page.add_init_script("""{
          const raf=requestAnimationFrame.bind(window);
          window.requestAnimationFrame=cb=>globalThis.stopPaintLoop&&cb.name==='frame'?0:raf(cb);
        }""")
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
        check(page,args.shots)
        assert not errors,errors
        print('PASS field FX',width,height)
        browser.close()
        server.shutdown()
