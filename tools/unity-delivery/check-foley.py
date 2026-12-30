"""Offline post-assemble test of actual Howler + decoded samples. No songs or account."""
import os, sys, json
from pathlib import Path
from threading import Thread
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

fixture = """<!doctype html><meta charset=utf-8><div id=main class=hide></div>
<button onclick="FieldSound.unlock()">Unlock</button>
<script src="./assets/vendor/howler-2.2.4.min.js"></script>
<script>
let mute=false,state={stageId:1,phase:"action",elapsed:1};
const FieldMusic={duck(){},interrupt(){},recover(){}};
const CORIUM_VIEW=window.CORIUM_VIEW={sfxVolume:100};
const events=[];
const start=Howl.prototype.play;
Howl.prototype.play=function(...args){
 const id=start.apply(this,args);
 if(id && typeof args[0]!=="number"){
   events.push({file:this._src.split('/').pop().slice(0,60),sprite:args[0],at:performance.now()});
 }
 return id;
};
</script>"""

site=Path(sys.argv[1]).resolve()
body=(site/'territos/v17/sound.js').read_text().split('// Regional diegetic ambience')[0]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(site))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    origin='http://127.0.0.1:%d/'%server.server_port
    browser=pw.chromium.launch(executable_path=os.environ.get('CORIUM_CHROMIUM'),args=['--disable-dev-shm-usage'])
    try:
        page=browser.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)[:150]))
        page.route(origin+'field-audio-test',lambda r:r.fulfill(content_type='text/html',body=fixture))
        page.goto(origin+'field-audio-test')
        page.add_script_tag(path=str(Path(__file__).with_name('choreography.js')))
        page.add_script_tag(content=body)
        page.tap('button')
        page.wait_for_function("""()=>{const s=FieldSound.status();return s.context==='running'&&s.manifestReady&&
          s.engagementBank==='loaded'&&s.fieldBank==='loaded'&&s.customBanks>=5&&
          Howler._howls.filter(h=>h._src.includes('sfx/corium-')&&h.state()==='loaded').length===3}""",timeout=16000)
        row=page.evaluate("""async()=>{
          const sleep=delay=>new Promise(resolve=>setTimeout(resolve,delay));
          const centre={x:410,y:250,width:844,height:390};
          const contact={id:'B16',impact:{at:1,weaponId:'U11',serial:2,stroke:0,result:'hit',loss:9}};
          const results=[];
          for(const kind of ['deposit','docking','read/impact']){
            const before=FieldSound.status().customPlayed;
            events.length=0;
            const at=performance.now();
            if(!FieldSound.play(kind,centre,contact))throw Error(kind);
            if(kind==='read/impact'&&FieldSound.play('receive/predicted',centre,contact))throw Error('duplicate receipt');
            await sleep(310);
            const row=events.filter(e=>e.file.startsWith('corium-')&&e.file.endsWith('.wav'));
            if(row.length!==1||FieldSound.status().customPlayed!==before+1)throw Error(kind+JSON.stringify(events));
            results.push([kind,row[0].file,Math.round(row[0].at-at)]);
            FieldSound.silence();
          }
          const floor=[];
          for (const n of [1,6,11,16]){
            state.stageId=n;
            events.length=0;
            FieldSound.play('step',centre,{id:'U06',locomotion:{at:n},faction:'union',stepAt:n});
            floor.push(events[0]?.sprite?.split('/')[0]);
            FieldSound.silence();
          }
          events.length=0;
          FieldSound.play('read/impact',centre,contact);
          FieldSound.silence();
          await sleep(220);
          if(events.length)throw Error('late sound');
          mute=true;
          if(FieldSound.play('deposit',centre)||FieldSound.play('docking',centre))throw Error('mute');
          return {results,floor,status:FieldSound.status()};
        }""")
        print(json.dumps(row,ensure_ascii=False))
        assert not errors,errors
        assert [r[1].split('-')[1] for r in row['results']]==['quartz','clamps','strike']
        assert row['results'][2][2]>=64
        assert row['floor']==['cloth','rock','leaves','plate']
        s=row['status']
        assert s['activeVoices']==s['activeLayers']==s['errors']==0
    finally:
        browser.close()
        server.shutdown()
