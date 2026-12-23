import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {installMobile} from '../tools/lab/beta/mobile-upgrade.mjs';
import {installRecovery} from '../tools/lab/beta/recovery.mjs';

const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const view=source('tools/lab/beta/mobile-display.js');
function one(s,a,b){
  assert.equal(s.split(a).length,2,a);
  return s.replace(a,()=>b);
}
const path='territos/v17/',renderer=path+'three-renderer.js',battle='territos/battle-v15.js';
const fixture={
  [renderer]:source('dist/'+renderer).replace("'field-weather.js'","'field-weather.js?rev=sample'"),
  [battle]:source('dist/'+battle),
  [path+'expedition.js']:source('dist/'+path+'expedition.js'),
  'assets/three/union-carrier.js':source('dist/'+path+'union-carrier.js'),
  'assets/three/region-art.mjs':source('dist/'+path+'region-art.mjs'),
};
await installRecovery(async (file,fn)=>{if(file===renderer)fixture[file]=fn(fixture[file])},one);
await installMobile(async (file,fn)=>{if(file in fixture)fixture[file]=fn(fixture[file])},one);

test('Device display preferences inherit account values, respect reduced motion and never export personal data',()=>{
  let raw='{"fps":45,"vibration":true,"musicVolume":0,"credits":900}';
  const localStorage={getItem:()=>raw,setItem:(key,value)=>{raw=value}};
  const display=runInNewContext(view+';MobileDisplay',{localStorage,matchMedia:()=>({matches:true})});
  const account=Object.freeze({quality:'auto',fps:60,musicVolume:63,vibration:false,reduceMotion:false});
  assert.deepEqual({...display.settings(account)},{...account,reduceMotion:true,vibration:true});
  assert.ok(display.save('fps',30));
  assert.ok(display.save('reduceMotion',false));
  assert.equal(display.save('musicVolume',80),false);
  assert.equal(display.save('quality','invalid'),false);
  assert.deepEqual(JSON.parse(raw),{fps:30,vibration:true,reduceMotion:false});
  assert.deepEqual({...display.settings(account)},{...account,vibration:true,fps:30});
  localStorage.setItem=()=>{throw Error('full')};
  assert.equal(display.save('particles',false),false);
  raw='not json';
  assert.deepEqual({...display.settings(account)},{...account,reduceMotion:true});
});

test('Display buttons write this device only. Volume still changes the account and persists once',async()=>{
  const src=fixture[path+'expedition.js'],settings=src.slice(src.indexOf('function settingsControls()'),src.indexOf('function descriptionLines('));
  const prefs={quality:'auto',particles:true,reduceMotion:false,fps:60,musicVolume:90};
  const saved={},button=(key,value)=>({dataset:{[key]:value},setAttribute(k,v){this[k]=v}});
  const controls={qualityMode:button(),frameLimit:button(),reduce:button('pref','reduceMotion'),volume:button('volume','musicVolume')};
  const ctx={navigator:{},CORIUM_VIEW:{...prefs},profileData:{menuPrefs:prefs},
    MobileDisplay:{save:(k,v)=>{saved[k]=v;return true}},FieldMusic:{update(){}},FieldSound:{setLevels(){}},
    document:{documentElement:{classList:{toggle(){}}}},$:id=>controls[id],storeProfile:async()=>{ctx.writes++;return true},writes:0,
    pane:{querySelectorAll:sel=>[sel==='[data-pref]'?controls.reduce:controls.volume]}};
  const markup=runInNewContext(settings+';bindSettings();settingsControls()',ctx);
  assert.match(markup,/이 기기에 저장/);
  for(const b of [controls.qualityMode,controls.frameLimit,controls.reduce]){
    b.onclick({currentTarget:b});assert.equal(b['aria-pressed'],'true');
  }
  assert.equal(ctx.writes,0);assert.equal(prefs.fps,60);assert.equal(prefs.quality,'auto');assert.equal(prefs.reduceMotion,false);
  assert.deepEqual(saved,{fps:30,quality:'low',reduceMotion:true});
  Object.assign(controls.volume,{valueAsNumber:63,value:'63',nextElementSibling:{}});
  controls.volume.oninput();await controls.volume.onchange();
  assert.equal(ctx.writes,1);assert.equal(prefs.musicVolume,63);assert.equal(ctx.CORIUM_VIEW.musicVolume,63);
});

test('The portal waits for a real field request and a failed convoy can load again with the same models',()=>{
  const src=fixture[renderer],gate=src.slice(src.indexOf('  let load,firstActors='),src.indexOf('  function heightAt('));
  const loads=[],links=[],ctx={preview:false,URL,root:'https://test.invalid/three/',
    document:{getElementById:()=>({}),createElement:()=>({}),head:{append:link=>links.push(link)}},
    instances:new Map(),problem:'',loadState:'loading',ready:false,
    loadField:(actors,teams)=>{loads.push({actors:[...actors],teams});return Promise.resolve()}};
  const api=runInNewContext(gate+';({requestField,fieldAvailability,retryField})',ctx);
  assert.equal(ctx.loadState,'idle');assert.equal(loads.length,0);assert.equal(links.length,0);
  const trial={convoyTrial:true,teams:['union','black_comet'],captains:[{id:'U01'},{id:'B01'}],troops:[{side:0}]};
  assert.equal(api.fieldAvailability(null,trial),'loading');
  api.requestField(trial);
  assert.deepEqual(loads,[{actors:['U01','B01','T-union'],teams:trial.teams}]);
  ctx.loadState='failed';api.retryField(null);
  assert.equal(loads.length,2);assert.deepEqual(loads[0],loads[1]);
  assert.equal(links.length,1);assert.match(links[0].href,/opening\.webp/);
  assert.match(fixture['assets/three/region-art.mjs'],/field-weather\.js\?rev=sample/);
});

test('Remaining carriers use the original manifest without downloading the tutorial fleet twice',async()=>{
  const src=fixture['assets/three/union-carrier.js'],batch=src.slice(src.indexOf('export async function loadCarriers'),src.indexOf('async function loadCarrier(')).replace('export ','');
  const names=['union','black_comet','astra','monarch'],calls=[];
  let fetches=0;
  const read=runInNewContext(batch+';loadCarriers',{URL,designs:Object.fromEntries(names.map(n=>[n,{}])),
    fetch:async()=>{fetches++;return {ok:true,json:async()=>({schema:1,models:names.map(id=>({id}))})}},
    loadCarrier:async(T,root,spec)=>{calls.push(spec.id);return spec}});
  const fleet=await read({},'https://test.invalid/',names.slice(0,2));
  assert.deepEqual(calls,names.slice(0,2));assert.equal(fleet.ships.size,2);
  await fleet.remaining();
  assert.deepEqual(calls,names);assert.equal(fetches,1);assert.equal(fleet.ships.size,4);
});

test('Paint budgets cap high-refresh displays independently of fixed physics steps',()=>{
  const src=fixture[battle],loop=src.slice(src.indexOf('let lastScenePaint='),src.indexOf('function pixel(x,y)'));
  function play(hz,fps,waiting=false){
    let paints=0,ticks=0;
    const ctx={last:0,stage:1,c:{},W:844,H:390,DPR:2,cam:{},requestAnimationFrame(){},
      state:{matchMode:waiting?'tutorial':'campaign',winner:null,elapsed:0},BATTLE_STEP:.05,Training:{playing:()=>false},
      document:{hidden:false},LandscapeGate:{blocked:()=>false},$:()=>({classList:{contains:()=>true}}),resize:()=>true,
      CORIUM_VIEW:{fps},tick(){ticks++},TerritosWorld:{render(){paints++}}};
    const frame=runInNewContext(loop+';frame',ctx);
    for(let i=1;i<=hz*10;i++)frame(i*1000/hz);
    return {paints,ticks};
  }
  for(const hz of [60,90,120,144]){
    assert.deepEqual(play(hz,60),{paints:600,ticks:200});
    assert.deepEqual(play(hz,30),{paints:300,ticks:200});
    assert.equal(play(hz,60,true).paints,150);
  }
});
