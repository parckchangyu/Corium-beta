"""Play the local release's real Howler mixer with SFX only. No network, game saves or music."""
import argparse
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ORIGIN = 'http://127.0.0.1:18761'
ENGAGEMENT = '/assets/audio/sfx/engagement.mp3'
FIELD = '/assets/audio/sfx/field-foley.mp3'
ALLOWED = {'/assets/vendor/howler-2.2.4.min.js','/territos/v17/sound.js',
           '/assets/audio/corium-cues.mp3','/assets/audio/sfx-manifest.json'}
HTML = """<!doctype html><meta charset="utf-8"><body>
<div id="main" class="hide"></div><button id="go">Unlock</button>
<script>
localStorage.setItem('beta_corium_music_v17','off');
const PhaseCue={}, sectorFor=()=>({music:null});
let state={phase:'command',stageId:1,pause:false,winner:null},mute=false;
globalThis.CORIUM_VIEW={musicVolume:0,sfxVolume:100};
</script>
<script src="/assets/vendor/howler-2.2.4.min.js"></script>
<script src="/territos/v17/sound.js"></script>"""

# Parallel, read-only post-mixer taps. The harness deliberately does not synthesize,
# export, download or play anything beyond the local sound-effect bank cues.
METER = """
window.probe={samples:[],plays:[],stops:[],errors:[],ended:[],nodes:[],maxLayers:0,maxVoices:0};
const connect = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (target, ...args) {
  if(target===this.context.destination && this instanceof DynamicsCompressorNode){
    probe.nodes.length=0;
    const split=this.context.createChannelSplitter(2);
    connect.call(this,split);
    for(let i=0;i<2;i++){
      const tap=this.context.createAnalyser();tap.fftSize=512;
      connect.call(split,tap,i,0);probe.nodes.push(tap);
    }
  }
  return connect.call(this,target,...args);
};
const data=new Float32Array(512);
setInterval(()=>{
 if(!probe.nodes.length)return;
 const peaks=probe.nodes.map(node=>{
    node.getFloatTimeDomainData(data);
    let max=0;for(const v of data)max=Math.max(max,Math.abs(v));return max;
 });
 probe.samples.push([performance.now(),...peaks]);
 if(window.budget)budget();
},8);
"""
PROBE = """
window.budget=()=>{
  const s=FieldSound.status();
  probe.maxLayers=Math.max(probe.maxLayers,s.activeLayers);
  probe.maxVoices=Math.max(probe.maxVoices,s.activeVoices);
  return s;
};
window.playCue=(kind,side=-1)=>{
  const ok=FieldSound.play(kind,{x:side<0?80:764,y:260,width:844,height:390});
  return {ok,...budget()};
};
window.delay=ms=>new Promise(r=>setTimeout(r,ms));
window.clearProbe=()=>{
  for(const k of ['samples','plays','stops','ended','errors'])probe[k].length=0;
};
window.summary=(through=Infinity)=>{
 const heard=probe.samples.filter(a=>Math.max(a[1],a[2])>.0003);
 const peak=i=>Math.max(0,...heard.map(a=>a[i]));
 // Far reflections have a long, quiet coda. Measure interruptions while
 // automatic fire is sustained, and still check all tails for natural ends.
 const hits=heard.filter(a=>a[0]<=through);
 const gap=hits.reduce((m,a,i)=>Math.max(m,a[0]-(hits[i-1]?.[0]??a[0])),0);
 const trailingMs=Number.isFinite(through)?through-(hits.at(-1)?.[0]??0):0;
 return {plays:probe.plays,ends:probe.ended.length,stops:probe.stops.length,errors:probe.errors,
         peakL:peak(1),peakR:peak(2),audibleFrames:heard.length,gapMs:Math.round(Math.max(gap,trailingMs))};
};
const origPlay=Howl.prototype.play;
Howl.prototype.play=function(sprite,...args){
 const id=origPlay.call(this,sprite,...args);
 if(typeof id==='number'&&typeof sprite==='string'){
   const name=this._src.split('/').pop().split('?')[0];
   probe.plays.push({name,sprite,at:Math.round(performance.now())});
   this.once('end',()=>probe.ended.push(id),id);
   this.once('stop',()=>probe.stops.push(id),id);
   this.once('playerror',()=>probe.errors.push(id),id);
   queueMicrotask(budget);
 }
 return id;
};
window.idle=async()=>{
 const until=performance.now()+4000;
 while(budget().activeVoices||budget().activeLayers){
   if(performance.now()>until)throw Error('dangling voice '+JSON.stringify(budget()));
   await delay(15);
 }
 await delay(55);
};
window.hiddenForTest=flag=>{
 Object.defineProperty(document,'hidden',{configurable:true,get:()=>flag});
 document.dispatchEvent(new Event('visibilitychange'));
};
"""
CUES=['weapon/auto','weapon/optic','weapon/hammer','read/impact','receive/graze',
      'cin/FU03/release','ultimate/impact']

def run(browser,build,mode):
    fallback=mode=='fallback'
    upgraded=mode=='new'
    page=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
    errors=[]; paths=[]; denied=[]
    def fixture(route):
        url=urlsplit(route.request.url)
        path=url.path
        if url.scheme+'://'+url.netloc==ORIGIN and path=='/':
            return route.fulfill(body=HTML,content_type='text/html')
        if url.scheme+'://'+url.netloc!=ORIGIN or '..' in path or not (path in ALLOWED or path.startswith('/assets/audio/sfx/')):
            denied.append(path)
            return route.abort()
        paths.append(path)
        if fallback and path==ENGAGEMENT:
            return route.fulfill(status=404,body='Injected missing bank')
        return route.fulfill(path=build/path.lstrip('/'))
    page.route('**/*',fixture)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script(METER)
    page.goto(ORIGIN+'/')
    js=page.evaluate
    js(PROBE)
    page.locator('#go').click()
    page.wait_for_function("()=>{const s=FieldSound.status();return s.bank==='loaded'&&s.fieldBank==='loaded'&&s.context==='running'}")
    if upgraded:
        page.wait_for_function("()=>FieldSound.status().engagementBank==='loaded'",timeout=12000)
    page.wait_for_timeout(125)
    start=js('budget()')
    assert start['webAudio'] and start['limiter'] and start['voiceBudget']==16 and start['layerBudget']==24,start
    assert not denied and FIELD in paths,(denied,paths)
    assert not js('FieldMusic.enabled') and not js('FieldAmbience.status().playing')
    if fallback:
        assert ENGAGEMENT in paths and start['engagementBank']!='loaded',start
    print(mode,'start',json.dumps(start),flush=True)
    if upgraded:
        check_far(js)
    js("async()=>{FieldSound.silence();state.phase='command';await delay(90)}")
    cues=CUES if mode!='legacy' else [c for c in CUES if 'FU03' not in c]
    for cue in cues:
        for side in (-1,1) if not fallback else (-1,):
            row=js("""async ([cue,side])=>{
              FieldSound.silence();clearProbe();
              const pre=budget(),s=playCue(cue,side);
              await idle();
              return {ok:s.ok,pan:s.lastSpatial?.pan,world:s.lastSpatial?.world,
                delta:(s.engagementPlayed??0)-(pre.engagementPlayed??0),...summary()};
            }""",[cue,side])
            print(mode,cue,side,json.dumps(row),flush=True)
            assert row['ok'] and row['world'] and row['pan']*side>.3,row
            assert row['audibleFrames']>=2 and max(row['peakL'],row['peakR'])>.0005,row
            assert (row['peakL']>row['peakR'])==(side<0),row
            assert not row['errors'] and row['stops']==0 and row['ends']==len(row['plays']),row
            if upgraded:
                assert row['delta']==1 and row['plays'][0]['name']=='engagement.mp3',(cue,row)
            else:
                assert row['delta']==0 and row['plays'][0]['name']=='field-foley.mp3',(cue,row)
    if not fallback:
        continuity(js)
        lifecycle(js)
        limits(js)
    result=js("""async()=>{await idle();return {s:budget(),music:FieldMusic.status(),maxVoices:probe.maxVoices,maxLayers:probe.maxLayers,
          playing:Howler._howls.filter(h=>h.playing()).length}}""")
    print(mode,'end',json.dumps(result),flush=True)
    assert not result['playing'] and not result['s']['activeVoices'] and not result['s']['activeLayers'],result
    assert not result['music']['enabled'] and result['music']['tracks']==[] and not result['music']['tension'],result
    assert result['maxVoices']<=16 and result['maxLayers']<=24,result
    assert not denied and not errors,(denied,errors)
    assert result['s']['errors']==start['errors'] and (fallback or not start['errors']),result
    page.close()

def check_far(js):
    data=js("""async()=>{
      const sequence=[];
      state.phase='action';globalThis.CORIUM_SKILL_PREVIEW=true;
      playCue('weapon/auto',-1);playCue('weapon/optic',1);
      if(budget().farPlayed)throw Error('far lane in skill preview');
      delete globalThis.CORIUM_SKILL_PREVIEW;FieldSound.silence();
      const mark=(cue,side)=>{
        const s=playCue(cue,side);
        sequence.push([s.ok,s.farPlayed,Math.round(performance.now())]);
      };
      state.phase='command';
      mark('weapon/auto',-1);mark('weapon/optic',1);
      FieldSound.silence();state.phase='action';
      mark('weapon/auto',-1);await delay(815);
      mark('weapon/optic',1);await delay(100);
      mark('weapon/auto',-1);await delay(220);
      mark('weapon/optic',1);await delay(1900);
      mark('weapon/auto',-1);await delay(85);
      mark('weapon/optic',1);await delay(285);
      mark('weapon/auto',-1);
      await idle();
      if(probe.plays.filter(e=>/^far[0-2]$/.test(e.sprite)).length!==2)throw Error('wrong reflection count');
      return sequence;
    }""")
    print('far-voice timeline',data,flush=True)
    assert all(r[0] for r in data),data
    assert [r[1] for r in data]==[0,0,0,0,1,1,1,1,2],data

def continuity(js):
    data=js("""async()=>{
      FieldSound.silence();clearProbe();state.phase='action';
      const accepted=[];
      for(let n=0;n<10;n++){
        accepted.push(playCue(n%2?'weapon/optic':'weapon/auto',n%2?1:-1).ok);
        await delay(108);
      }
      const through=performance.now();await idle();
      return {accepted,...summary(through)};
    }""")
    print('stream',len(data['plays']),'layers, longest interval',data['gapMs'],'ms',flush=True)
    assert all(data['accepted']) and data['stops']==0 and not data['errors'],data
    assert data['ends']==len(data['plays']) and data['gapMs']<130,data

def lifecycle(js):
    data=js("""async()=>{
      const steps=[];
      for(const key of ['visibility','mute','pagehide']){
        clearProbe();
        if(!playCue('weapon/auto').ok||!playCue('weapon/optic',1).ok)throw Error(key+' start');
        if(key==='visibility')hiddenForTest(true);
        if(key==='mute'){mute=true;syncSoundPreference()}
        if(key==='pagehide')dispatchEvent(new Event('pagehide'));
        const count=probe.plays.length;
        const blocked=!playCue('weapon/optic').ok;
        await delay(220);
        const s=budget();
        if(Howler._howls.some(h=>h.playing()))throw Error(key+' runaway layer');
        steps.push([key,blocked,s.activeVoices,s.activeLayers,probe.plays.length-count]);
        if(key==='visibility')hiddenForTest(false);
        if(key==='mute'){mute=false;FieldSound.unlock()}
        if(key==='pagehide')dispatchEvent(new Event('pageshow'));
        await delay(80);
        if(!playCue('weapon/hammer').ok)throw Error(key+' recovery');
        FieldSound.silence();await delay(55);
      }
      state.pause=true;
      if(playCue('weapon/auto').ok)throw Error('paused');
      state.pause=false;
      return steps;
    }""")
    print('lifecycle',data,flush=True)
    assert all(row[1:]==[True,0,0,0] for row in data),data

def limits(js):
    data=js("""async()=>{
      FieldSound.silence();clearProbe();
      const kinds=['auto','optic','hammer','rifle','pistol','blade','scope','cannon','bow','twin','fist','vine','field'];
      for(const k of kinds)for(const d of [-1,1])playCue('weapon/'+k,d);
      for(const kind of ['receive/graze','cin/FU03/release','read/impact','ultimate/impact'])playCue(kind);
      const peak=budget();
      if('density' in peak&&!(peak.density>0&&peak.density<=1))throw Error('no crowd attenuation');
      await idle();
      // Force concurrent high-priority tails, as ordinary gunfire yields
      // early at 18 layers and alone will not exercise the hard cap.
      FieldSound.silence();
      const skills=['FU04','FU05','FB03','FB05','FA05','FM05','C01','C03',
                    'C04','C05','C07','C08','FU01','FU02','FB01','FB02'];
      for(const id of skills)playCue('cin/'+id+'/release');
      await idle();
      return [peak.activeVoices,peak.activeLayers,peak.dropped,peak.stolen,probe.maxVoices,probe.maxLayers,probe.errors,peak.density];
    }""")
    print('load',data,flush=True)
    assert data[2]+data[3]>0 and data[4]==16 and data[5]==24 and not data[6],data

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('build',type=Path,help='Assembled Three.js player directory')
    cli.add_argument('--legacy',action='store_true')
    cli.add_argument('--fallback-only',action='store_true')
    args=cli.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),
          args=['--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        for mode in (['legacy'] if args.legacy else ['fallback'] if args.fallback_only else ['new','fallback']):
            run(browser,args.build.resolve(),mode)
        browser.close()
    print('PASS local game effects',flush=True)
