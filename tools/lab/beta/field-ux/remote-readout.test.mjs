// Use the real seat projection, wire codec and public portrait updater.
// Keep only the two occupied portrait rows in the DOM stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {project} from '../friends/view.mjs';
import '../friends/codec.js';

function fixture(seat=0){
  const shown=[[],[]];
  const children=shown.map(log=>{
    const box={replaceChildren(){},append(el){log.push(el.textContent)}};
    const row={firstElementChild:{dataset:{},setAttribute(){},removeAttribute(){}},
      querySelector:()=>box};
    return {querySelectorAll:()=>[row]};
  });
  const actor={id:'U01',deployment:1,live:true,side:0,hp:120,curhp:100,damageTaken:0};
  const state={matchMode:'friend',phase:'action',elapsed:10,captains:[actor],damageCues:new Map(),
    skillCues:[],passiveCues:[],ultimateCues:[]};
  const read=frame=>FriendCodec.decode(JSON.parse(JSON.stringify(project(frame,seat))));
  const scene=read(state),u=scene.captains[0];
  const env=vm.createContext({state:scene,slotState:null,selection:null,$:()=>({children,querySelector:()=>true}),
    document:{createElement:()=>({})},slotConditions:()=>[],CaptainHUD:{mark:()=>''},PortraitArt:{url:()=>''},
    refreshSlotEffect(){},tacticalLabel:{predicted:'적중',hit:'타격',intercept:'경계',graze:'스침'}});
  for(const file of ['vitals.js','../deployment-hud.js'])
    vm.runInContext(readFileSync(new URL(file,import.meta.url),'utf8'),env);
  function tick(elapsed){
    state.elapsed=elapsed;
    const next=read(state),v=next.captains[0];
    env.CoriumVitals.remote(scene,next,u,v);
    Object.assign(u,v);
    scene.elapsed=next.elapsed;
    scene.damageCues=new Map([[u,next.damageCues.get(v)]]);
    env.updateSlots();
    assert.deepEqual(shown[1-seat],[]);
  }
  return {state,actor,log:shown[seat],tick};
}

for(const seat of [0,1])test('Friendly portrait on seat '+seat+' shows each public outcome once across snapshots',()=>{
  const {actor,state,tick,log}=fixture(seat);
  actor.damageTaken=28;actor.curhp=81;
  state.damageCues.set(actor,{at:10.05,amount:28,parts:{hit:8,graze:3,predicted:11,intercept:6,other:99}});
  tick(10.1);
  tick(10.1);tick(10.2);
  for(const t of [10.4,10.7,11,11.3,11.6,12.5])tick(t);
  assert.deepEqual(log,['경계 −6','스침 −3','타격 −8','적중 −11','회복 +9']);
  actor.feedback={text:'차단',at:12.55};tick(12.6);tick(12.8);tick(13);
  assert.deepEqual(log.slice(5),['차단']);
  actor.feedback.at=13.1;tick(13.3);
  assert.deepEqual(log.slice(5),['차단','차단']);
});

test('Only a fresh public result can label a hit. No invented labels after reconnect, upgrades or a terrain loss',()=>{
  const {actor,state,tick,log}=fixture();
  actor.hp=145;actor.curhp=125;tick(10.1);
  state.damageCues.set(actor,{at:11.95,parts:{predicted:5}});
  actor.damageTaken=5;actor.curhp-=5;tick(12);
  actor.damageTaken+=8;actor.curhp-=8;tick(12.1);
  state.damageCues.set(actor,{at:12.2,amount:3});
  actor.damageTaken+=3;actor.curhp-=3;tick(12.2);
  assert.deepEqual(log,[]);
  actor.curhp=0;actor.live=false;actor.damageTaken+=109;
  state.damageCues.set(actor,{at:12.3,parts:{hit:109}});
  tick(12.3);
  assert.deepEqual(log,['타격 −109']);
});
