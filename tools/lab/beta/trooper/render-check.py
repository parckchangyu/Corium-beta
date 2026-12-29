"""Exercise the compiled Three renderer and actual squad catalog in Chromium."""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

SETUP = """async ()=>{
  const host=document.createElement('div'),canvas=document.createElement('canvas');
  host.id='validation';host.style.cssText='position:fixed;inset:0;z-index:2147483646;background:#141928';
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%';
  host.append(canvas);document.body.append(host);
  mute=true;
  startBase({mode:'campaign',test:true,sites:[0,2],campaignDifficulty:false,environmentSeed:12,
    openingFunds:[4000,4000],enemyDeck:SQUAD_STARTERS.astra.slice()},1,
    {deck:SQUAD_STARTERS.union.slice(),prefFaction:'union'});
  if(typeof BattleCinema!=='undefined')BattleCinema.finish();
  frame=()=>{};state.pause=true;document.getElementById('main').classList.remove('hide');
  const check=(pass,note)=>{if(!pass)throw Error(note)};
  const T=CoriumThree,teams=['union','black_comet','astra','monarch'];
  const sample=state.troops[0],s=window.field={...state,troops:[],hand:[],enemyHand:[],squadIds:[[],[]],elapsed:4};
  const ids=teams.map(k=>SQUAD_STARTERS[k][0]);
  s.captains=ids.map((id,k)=>({...makeCaptain(id,k%2,2*k+1,6),faction:teams[k]}));
  T.prefetchElites(ids);
  for(let tier=1;tier<=3;tier++)for(const [index,faction] of teams.entries()){
    const x=2*index+1,y=[0,1,index===3?4:3,8][tier];
    const members=Array.from({length:4-tier},(_,j)=>({index:j,hp:32,maxhp:32,atk:6,nextAt:5+j*.16,progress:0,strike:{at:3.1,tx:x+2,ty:y+4,melee:true}}));
    s.troops.push({...sample,faction,x,y,ix:x,iy:y-1,tier,members,hp:members.length*32,maxhp:members.length*32,
      mine:null,side:index%2,serial:100+s.troops.length,role:'guard',mode:'to',stepAt:null});
  }
  selection=s.captains[0];
  const manifest=await fetch('/assets/three/squads/manifest.json').then(r=>r.json());
  const expected=new Map(manifest.models.map(m=>[[m.faction,m.role,m.tier].join('/'),m]));
  const elites=await fetch('/assets/three/elite-glb-manifest.json').then(r=>r.json());
  const heights=Object.fromEntries(elites.models.concat(elites.monarch).map(m=>[m.id,m.height]));
  const clock={zoom:null,dx:0,dy:0,pixelRatio:1,orbit:0};
  window.drawSquads=(time=4)=>{
    s.elapsed=time;
    const w=innerWidth,h=innerHeight,e=TerritosWorld.tacticalView(TerritosWorld.envFor(w,h,s,1,false,clock,time));
    const g=T.begin(canvas,w,h,1,e,s,time,false,[]);
    check(g,'Renderer failed '+T.state().reason);
    const rows=T.squadInfo().sort((a,b)=>a.serial-b.serial);
    check(rows.length===12,'Formation count '+rows.length);
    check(rows.every(r=>r.members.length===4-r.tier),'Wrong formation size');
    check(rows.every(r=>r.members.every(m=>m.bones===7&&m.phase.every(Number.isFinite)&&m.offset.every(x=>Math.abs(x)<.51)
      &&m.rate>=.9&&m.rate<=1.1&&m.delay>=.1&&m.delay<=.35)),'Invalid rig');
    for(const r of rows){
      const spec=expected.get(r.asset);
      const h=spec?.height??(r.asset==='field-kit'&&r.faction==='monarch'&&r.tier===1?.521:[0,.93,1.33,1.77][r.tier]*.72);
      check(r.members.every(m=>r.tracked&&!spec?.height?m.height>0&&m.height<=h+.001:Math.abs(m.height-h)<.001),'Wrong height '+r.asset);
      if(spec?.locomotion)check(r.locomotion===spec.locomotion,'Wrong gait '+r.asset);
    }
    const missing=rows.filter(r=>expected.has([r.faction,r.role,r.tier].join('/'))&&r.asset==='field-kit').length;
    const captains=T.actorInfo().filter(a=>ids.includes(a.id));
    for(const a of captains){
      const target=[1,1,1.3,1.1][ids.indexOf(a.id)]*.72;
      check(Math.abs(a.scale*heights[a.id]-target)<.001,'Wrong elite scale for '+a.id);
    }
    return {missing,ready:captains.filter(a=>a.visible).length,
      shadows:T.state().lighting?.mode,selected:T.pixelLayerInfo().outlined,rows};
  };
  window.setRole=role=>{
    for(const u of s.troops)u.role=role;
    return drawSquads();
  };
  window.oreFinale=()=>{
    const u=s.troops[0];
    const id=canvas.id,corium=s.corium;
    canvas.id='stage';
    Object.assign(u,{mode:'mining',mine:0,progress:3.4,workRate:1});
    for(const m of u.members)m.progress=3.4-.23*m.index;
    const working=drawSquads(4.04);
    check(working.rows[0].members.every(m=>m.mode==='mine'),'Mining cycle');
    s.corium=[CFG.goal-1,0];
    Object.assign(u,{carry:30,mode:'back'});
    drawSquads(4.12);
    const loads=T.finaleInfo().cargo;
    check(loads===1,'Missing finishing cargo marker');
    Object.assign(u,{carry:0,mode:'to',mine:null});s.corium=corium;canvas.id=id;
    return loads;
  };
  return {id:ids,count:expected.size};
}"""

ACTIONS = """()=>{
  const t=field.troops[0],check=(ok,note)=>{if(!ok)throw Error(note)};
  const modes=r=>r.rows.find(u=>u.serial===t.serial).members.map(m=>m.mode);
  const phase=()=>drawSquads(4).rows[0].members.map(m=>m.phase.join('/'));
  const a=phase(),b=phase();
  check(a.join(',')===b.join(',')&&new Set(a).size>1,'Nondeterministic or synchronous idle');
  Object.assign(t,{stepAt:4,stepDuration:.48,carry:15});
  check(modes(drawSquads(4.18)).every(m=>m==='haul'),'Haul gait');
  Object.assign(t,{carry:0,stepAt:null,mode:'combat'});
  t.members[0].strike={at:4.45,tx:t.x,ty:t.y+1,melee:true};
  t.members[1].impact={at:4.45,sx:t.x,sy:t.y+1};
  const fire=modes(drawSquads(4.51));
  check(['strike','volley'].includes(fire[0])&&fire[1]==='hit'&&fire[2]==='shield','Independent reaction '+fire);
  Object.assign(t.members[1],{hp:0,fellAt:4.52});
  t.hp-=32;
  check(modes(drawSquads(4.66))[1]==='death','Missing individual death');
  field.troops=structuredClone(field.troops);
  const after=drawSquads(6.1).rows.find(u=>u.serial===t.serial);
  check(after.members.map(m=>+m.visible).join('')==='101','Lost surviving members after projection');
  field.troops[0].mode='repair';
  check(modes(drawSquads(6.23))[0]==='repair','Repair');
  // Cross the same single shot at nominal speed and a quarter-speed replay.
  const gun=field.troops[0],gunner=gun.members[0];
  gun.mode='combat';gunner.strike={at:7,tx:gun.x+1,ty:gun.y,melee:false};
  const before=JSON.stringify(gun.members);
  for(const step of [1/30,1/120]){
    const frames=[];
    for(let i=-1;i<=Math.ceil(.56/step);i++){
      const at=7+i*step;
      const frame=drawSquads(at).rows.find(u=>u.serial===gun.serial).members[0];
      frames.push(frame.flash);
      if(i===0){
        const frozen=drawSquads(at).rows.find(u=>u.serial===gun.serial).members[0];
        check(frozen.phase.join('/')===frame.phase.join('/')&&frame.flash===frozen.flash,'Pause drift');
      }
    }
    check(!frames[0]&&frames[1]&&!frames.at(-1)&&frames.filter((v,i)=>v&&!frames[i-1]).length===1,'Duplicate muzzle flash');
  }
  check(before===JSON.stringify(gun.members),'Presentation changed a combat event');
  field.troops[0].members.reverse();
  check(modes(drawSquads(6.27))[1]==='down','Identity changed on reorder');
  return {fire,alive:after.members.filter(m=>m.visible).length};
}"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def texture_models(root):
    directory=root/'assets/three/squads'
    entries=json.loads((directory/'manifest.json').read_text(encoding='utf8'))['models']
    keys=set()
    for item in entries:
        with (directory/item['file']).open('rb') as f:
            header=f.read(20)
            assert header[:4]==b'glTF' and header[16:20]==b'JSON'
            gltf=json.loads(f.read(int.from_bytes(header[12:16],'little')))
        if any('baseColorTexture' in m.get('pbrMetallicRoughness',{}) for m in gltf.get('materials',[])):
            keys.add(f"{item['faction']}/{item['role']}/{item['tier']}")
    return keys

def run(root,out):
    expected=texture_models(root)
    out.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root.resolve())))
    Thread(target=server.serve_forever,daemon=True).start()
    report={'errors':[],'roles':{},'pass':False}
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CORIUM_CHROMIUM') or None,
                args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'])
            page=browser.new_page(viewport={'width':900,'height':540})
            page.on('pageerror',lambda e:report['errors'].append(str(e)))
            page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' and
                  any(s in m.text for s in ('[CORIUM THREE]','THREE.WebGLProgram','Shader Error','GL_INVALID')) else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='load',timeout=90000)
            page.wait_for_function("()=>globalThis.CoriumThree?.state()?.loadState==='ready'",timeout=90000)
            report['catalog']=page.evaluate(SETUP)
            def ready_role(role):
                row=page.evaluate('r=>setRole(r)',role)
                for _ in range(20):
                    if row['missing']==0 and row['ready']==4:break
                    page.wait_for_timeout(220)
                    row=page.evaluate('drawSquads()')
                assert row['missing']==0 and row['ready']==4 and row['selected']==1,row
                return row
            for role in ('guard','mining','fire','rush','sniper','control','support'):
                row=ready_role(role)
                report['roles'][role]=row
                print(role,'missing',row['missing'],'ready',row['ready'],'selection',row['selected'],flush=True)
                assert row['shadows']=='projected',row['shadows']
                if role=='mining':
                    report['oreFinale']=page.evaluate('oreFinale()')
                if role=='guard' or row['rows'][0]['asset']!='field-kit':
                    page.screenshot(path=str(out/(role+'.png')),timeout=60000)
            # Revisiting an earlier role may trigger a new download after
            # roster eviction. Exercise the actual GLBs once loaded.
            ready_role('guard')
            report['actions']=page.evaluate(ACTIONS)
            active={r['asset'] for row in report['roles'].values() for r in row['rows'] if r['textured']}
            report['liveTextures']=len(active)
            assert expected==active, sorted(expected^active)
            assert not report['errors'],report['errors']
            report['pass']=True
            browser.close()
    finally:
        (out/'render-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        server.shutdown();server.server_close()

if __name__=='__main__':
    run(*map(Path,sys.argv[1:3]))
