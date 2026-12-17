import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../tools/art/finale-field.js',import.meta.url),'utf8');
const goal=4000;
function data(){
  return {phase:'command',carrierMaxHP:900,carrierHP:[900,900],elapsed:4,
    corium:[3799,3800],troops:[],winner:null,viewSide:0};
}
const ui=new Function('CFG','border',src+'\nreturn BattleFinale;')({goal},x=>[{x,y:0}]);
const read=s=>ui.read(s,goal);
const haul=(side,carry)=>({side,carry,mode:'back',hp:1});

test('near, a possible finish, spending and interception change only presentation',()=>{
  const s=data();
  assert.deepEqual(read(s).finish,['','near']);
  s.corium=[goal-20,goal-40];
  const a=haul(0,12),b=haul(0,8),c=haul(1,40);
  s.troops.push(a,b,c,{...a,mode:'mining',carry:300},{...a,hp:0,carry:500});
  const snapshot=JSON.stringify(s),both=read(s);
  assert.equal(JSON.stringify(s),snapshot);
  assert.deepEqual(both.cargo,[20,40]);assert.deepEqual(both.loads,[a,b,c]);
  assert.deepEqual(both.finish,['cargo','cargo']);assert.equal(both.pressure,1);
  b.hp=0;s.corium[1]-=200;
  assert.deepEqual(read(s).finish,['near','']);assert.equal(read(s).loads.length,0);
  s.corium=[3250,3240];assert.equal(read(s).pressure,0);
});

test('only the actual last delivery is shown, including a same-step casualty',()=>{
  const s={...data(),phase:'ended',winner:1,endReason:'ore-goal',corium:[goal-10,goal+2]};
  s.troops=[{side:1,unloadedAt:3.95},{side:0,unloadedAt:4}];
  assert.deepEqual(read(s).finish,['','won']);assert.equal(read(s).deposits.length,0);
  assert.equal(ui.title(s),'적군 코리움 목표 달성');
  s.site=[1,5];s.deliveryCues=[{at:4,x:5,y:0,lane:1,amount:20},{at:4,x:1,y:0,lane:3,amount:40}];
  assert.equal(read(s).deposits.length,1);assert.equal(ui.title(s),'적군 최종 입고');
  const unit={side:1,x:5,y:0,lane:1,unloadedAt:4};
  s.troops.push(unit);assert.deepEqual(read(s).deposits,[unit]);
  s.viewSide=1;assert.equal(ui.title(s),'아군 최종 입고');
  s.endReason='round-score';assert.equal(ui.title(s),'');assert.deepEqual(read(s).finish,['','']);
});

test('simultaneous results and destroyed carriers follow the recorded winner and reason',()=>{
  const s={...data(),phase:'ended',winner:2,endReason:'simultaneous-equal-goal',corium:[goal,goal]};
  assert.equal(ui.title(s),'양측 채굴 목표 달성');assert.deepEqual(read(s).finish,['won','won']);
  s.endReason='both-carriers-lost';s.carrierHP=[0,0];
  assert.equal(ui.title(s),'양측 캐리어 격침');
  assert.deepEqual(read(s).finish,['','']);assert.deepEqual(read(s).tiers,[4,4]);
  s.winner=0;s.endReason='carrier-destroyed';s.carrierHP[0]=90;
  assert.equal(ui.title(s),'적 캐리어 격침');
  assert.deepEqual([451,450,225,90,0].map(n=>ui.tier(n,900)),[0,1,2,3,4]);
});

test('result framing targets the correct berth, preserves player pan and honors reduced motion',()=>{
  const s={...data(),phase:'ended',winner:0,endReason:'ore-goal',corium:[goal,2000]};
  const cam=Object.freeze({dx:-33,dy:12,orbit:1.2,zoom:1.45});
  const base={...cam,sequence:{kind:'result',age:.65}};
  const project=c=>({...c}),pose=(v,side)=>({x:v.dx+100+side*600,y:v.dy+56});
  const focus=b=>ui.focus(b,800,400,s,cam,project,pose);
  assert.equal(focus(base).dx,300);assert.equal(focus(base).dy,120);
  s.endReason='carrier-destroyed';assert.equal(focus(base).dx,-300);
  for(const b of [{...base,reduced:true},{...base,sequence:null},{...base,sequence:{kind:'launch'}}])
    assert.equal(focus(b),b);
  assert.equal(cam.dx,-33);assert.equal(cam.zoom,1.45);
});
