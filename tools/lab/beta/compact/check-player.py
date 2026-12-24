"""Check full captions and equal action hit areas on all 80 elites."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(page,shots):
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('frame=()=>{}')
    page.locator('#homeStart').tap()
    page.locator('[data-stage="1"]').first.tap()
    page.locator('#go').tap()
    page.wait_for_function("state?.phase==='command'")
    page.evaluate("""()=>{
      BattleCinema.finish();document.documentElement.classList.add('reduceFx');
      window.showUnit=(id,side=0)=>{
        hidePanels();
        const model=unitById(id);
        state.teams[side]=model.faction;
        const u=makeCaptain(id,side,4,4);
        state.commanders[side].id=id;
        state.captains=[u];state.squadIds[side][0]=id;
        showCaptain(u);
        return u;
      };
      window.measure=()=>{
        const issues=[],seen=new Set();
        let max=0,example;
        for(const model of UNITS){
          const u=showUnit(model.id),skills=FieldAbilities.activeList(u);
          if(skills.length>max){max=skills.length;example=model.id}
          const dock=document.querySelector('#modal');
          const buttons=[...dock.querySelectorAll('.commandActions>button')];
          const size=buttons[0].getBoundingClientRect();
          const box=dock.getBoundingClientRect();
          if(Math.abs(box.width-.8*dock.offsetWidth)>.5||Math.abs(box.height-.8*dock.offsetHeight)>.5)
            issues.push([model.id,'dock scale',box.width,box.height]);
          if(box.x<0||box.right>innerWidth||dock.scrollWidth>dock.clientWidth+1)issues.push([model.id,'dock',box.x,box.right,dock.scrollWidth,dock.clientWidth]);
          if(buttons.length!==skills.length+6)issues.push([model.id,'count',buttons.length,skills.length]);
          for(const b of buttons){
            const r=b.getBoundingClientRect(),label=b.querySelector('span');
            const name=skills.find(s=>s.id===b.dataset.skills)?.name;
            if(name){
              seen.add(name);
              if(label?.textContent!==name||!b.getAttribute('aria-label').includes(name))issues.push([model.id,'caption',name]);
            }
            if(Math.abs(size.width-r.width)>.02||Math.abs(size.height-r.height)>.02||
              b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||
              label&&(label.scrollWidth>label.clientWidth+1||label.scrollHeight>label.clientHeight+1))
                issues.push([model.id,'overflow',label?.textContent,r.width,r.height,b.clientHeight,b.scrollHeight,label?.clientWidth,label?.scrollWidth]);
          }
        }
        const u=showUnit(example);
        const actions=document.querySelector('.eliteDock .commandActions');
        const dims=()=>[...actions.children].map(b=>[b.offsetWidth,b.offsetHeight]);
        const baseline=JSON.stringify(dims());
        u.commands=['move','attack'];syncCaptain();
        if(JSON.stringify(dims())!==baseline)issues.push(['selected size changed']);
        const marker=actions.querySelector('[data-skills]');
        for(const status of ['QUEUED','COOLDOWN','CASTING','READY']){
          marker.dataset.status=status;
          marker.querySelector('em').textContent=status==='COOLDOWN'?'3':'';
          if(JSON.stringify(dims())!==baseline)issues.push([status,'size changed']);
        }
        showUnit(example,1);
        const disabled=document.querySelectorAll('.eliteDock [data-mode]:disabled');
        if(disabled.length!==3)issues.push(['enemy',disabled.length]);
        showUnit(example);
        return {max,example,count:seen.size,issues:issues.slice(0,10),evasion:seen.has('긴급 회피')};
      };
    }""")
    for w,h in [(568,320),(844,390)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(200)
        results=page.evaluate("measure()")
        print(w,results,flush=True)
        if shots:
            shots.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=shots/f'{w}-compact.png')
        assert not results['issues'] and results['evasion'] and results['max']>=3
        # The two popovers live outside the dock. Check each input route
        # using screen coordinates, including long-press without casting.
        def check_tip(selector,button):
            tip=page.locator(selector)
            tip.wait_for()
            assert tip.evaluate("""el=>{
              const b=el.getBoundingClientRect();
              return Math.abs(b.width-.8*el.offsetWidth)<.5 && Math.abs(b.height-.8*el.offsetHeight)<.5 &&
                b.left>=0 && b.right<=innerWidth && b.top>=0;
            }""")
            b=button.bounding_box()
            r=tip.bounding_box()
            assert r['y']+r['height']<=b['y'] and r['x']<=b['x']+b['width']/2<=r['x']+r['width']

        for key in ['[data-info-elite=stats]','[data-info-elite=passive]','[data-skills=C09]']:
            button=page.locator('.eliteDock '+key)
            button.tap()
            check_tip('#elitePopover',button)
            button.tap()
            assert not page.locator('#elitePopover').count()
        button=page.locator('.eliteDock [data-skills]').last
        button.hover()
        page.mouse.down()
        try:
            check_tip('#heldSkillTip',button)
        finally:
            page.mouse.up()
        assert not page.locator('#heldSkillTip').count()


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('build',type=Path)
    cli.add_argument('--shots',type=Path)
    args=cli.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(args.build.resolve()))) as server,sync_playwright() as pw:
        server.handle_error=lambda *args:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page=browser.new_page(viewport=dict(width=568,height=320),has_touch=True,is_mobile=True,locale='ko-KR')
        errors=[]
        page.on('pageerror',lambda e:errors.append(e.stack))
        page.set_default_timeout(60000)
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
        check(page,args.shots)
        assert not errors,errors
        browser.close()
        server.shutdown()
