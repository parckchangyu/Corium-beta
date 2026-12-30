import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {polishSquadGait} from './squad-gait.mjs';
import {effectClock} from './effect-clock.mjs';

const read=name=>readFileSync(join(process.env.CORIUM_PLAYER||'.',name),'utf8');
const source=read('territos/v17/stage-renderer.js');
const position=runInNewContext(read('territos/v17/combat-art.js')+'\nCombatArt.position');
const roster=JSON.parse(read('assets/three/squads/manifest.json')).models;
const bridge=readFileSync(new URL('./poses.js',import.meta.url),'utf8');
const slice=(a,b)=>{
  const i=source.indexOf(a),j=source.indexOf(b,i);
  assert.ok(i>=0&&j>i,a);
  return source.slice(i,j);
};
// Invoke the real packaged pose solver and Unity projection. Only the mesh
// loader, height sample and vector storage are replaced with flat fixtures.
const frame=runInNewContext(`
  ${bridge}
  const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const height=()=>0,pos=(e,x,y)=>({x,y:0,z:y});
  const FieldRig={sample:${slice('function sample(n,t,step,air','  return {bind,create,sample}')}};
  ${slice('const human=.72,heights=', '  function elite(row,faction)')}
  ${slice('function pose(n,row,u,m,p,e,time,current,exit,goal)', '  function info(i){')}
  (i,e,current,u,row,p,t)=>{
    function run(){frame(i,e,current,u,row.faction,p,t);return CoriumStagePoses(i,e)}
    request=()=>row.model;
    return run();
  }
`,{request:null,CoriumEffects:effectClock()});
function vec(){
  return {x:0,y:0,z:0,copy(p){this.set(p.x,p.y,p.z)},set(x,y,z){Object.assign(this,{x,y,z})},setScalar(v){this.set(v,v,v)}};
}
const node=()=>({position:vec(),rotation:vec(),scale:vec(),visible:true,userData:{unitArt:{}}});
function fixture({faction='union',role='fire',tier=1,locomotion='foot'}={}){
  const members=Array.from({length:4-tier},(_,index)=>({index,hp:30,progress:0}));
  const u={x:1,y:2,ix:1,iy:1,stepDuration:1,serial:1,side:0,tier,role,members,rng:role==='rush'||role==='guard'?1:2};
  const tank=locomotion==='track'||locomotion==='wheel';
  const model={locomotion,depth:.4,bind:{points:Array.from({length:7},vec),hull:tank,wing:locomotion==='hover',beast:locomotion==='beast'}};
  const platoon=members.map(({index})=>({index,h:.66,model,tank,deck:node(),pivot:node(),shadow:node(),swing:node(),flash:node(),
    skeleton:{bones:Array.from({length:7},node)},seed:34+331*index,delay:.12+.09*index,rate:.91+.08*index}));
  const row={g:node(),cargo:node(),tier,role,faction,model,platoon};
  const i={stack:new Map(),actorsByUnit:new Map([[u,row]]),ships:[]},e={};
  return {u,i,e,platoon,at:(t,p={x:u.x,y:u.y},s={elapsed:t,mines:[[1,3]]})=>frame(i,e,s,u,row,p,t)};
}
test('the packaged renderer uses one member movement pass',()=>{
  assert.ok(source.includes('The formation follows the route.'));
  assert.ok(polishSquadGait(source)===source);
});
test('every member crosses once in one second, with stagger and fixed foot plants',()=>{
  assert.equal(roster.length,84);
  for(const spec of roster){
    const a=fixture(spec);
    a.u.stepAt=0;
    const before=JSON.stringify(a.u);
    const poses=k=>a.at(k/60,position(a.u,k/60));
    const start=poses(0),ys=start.map(v=>v.y);
    for(let k=1;k<=60;k++){
      const p=poses(k);
      p.forEach((v,j)=>{
        assert.ok([v.x,v.y,v.yaw,v.dx,v.dy,v.dz,v.pitch,v.twist,v.roll,v.scale].every(Number.isFinite));
        assert.ok(v.y>ys[j]);ys[j]=v.y;
      });
      if(k===30)assert.equal(new Set(p.map((v,j)=>(v.y-start[j].y).toFixed(4))).size,p.length);
    }
    ys.forEach((y,j)=>assert.ok(Math.abs(y-start[j].y-1)<1e-7));
    assert.equal(JSON.stringify(a.u),before);
  }
});
test('walking and slowed marches keep three weight transfers per cell for every squad size',()=>{
  for(const tier of [1,2,3])for(const duration of [.5,1,1.5]){
    const {u,at,platoon}=fixture({tier});
    u.stepAt=0;u.stepDuration=duration;
    const legs=platoon.map(()=>[]),frames=duration*120;
    const marks=[];
    for(let k=0;k<=frames;k++){
      at(k/120,position(u,k/120));
      platoon.forEach((n,j)=>legs[j].push(n.skeleton.bones[3].rotation.x));
    }
    for(const leg of legs){
      assert.ok(Math.abs(leg[0])<1e-7&&Math.abs(leg.at(-1))<1e-7);
      const peaks=[];
      for(let k=1;k<leg.length-1;k++){
        const a=Math.abs(leg[k]);
        if(a>Math.abs(leg[k-1])&&a>=Math.abs(leg[k+1]))peaks.push(k);
      }
      assert.equal(peaks.length,3);
      marks.push(peaks.join('/'));
    }
    assert.equal(new Set(marks).size,4-tier);
    assert.ok(platoon.every(n=>duration===.5?n.loading===1:n.loading<1));
  }
});

test('opposite targets turn soldiers independently without pulling the formation around',()=>{
  const {u,i,at}=fixture();
  u.mode='combat';
  const base=at(0);
  u.members[0].strike={at:.05,tx:2,ty:2};u.members[1].strike={at:.22,tx:0,ty:2};
  const p=at(.05);
  assert.ok(p[0].dz<0&&p[0].yaw>0&&p[0].yaw<90);
  assert.equal(Math.abs(p[1].dz),0);assert.equal(Math.abs(p[1].yaw),0);
  assert.deepEqual(at(.05),p);
  for(let k=4;k<=36;k++)at(k/60);
  const last=at(.6);
  assert.ok(last[0].yaw>60&&last[1].yaw< -60);
  last.forEach((v,j)=>{assert.equal(v.x,base[j].x);assert.equal(v.y,base[j].y);assert.equal(Math.abs(v.dz),0)});
  i.stack.set(u,{x:.15,y:0});
  const next=at(.616);
  assert.ok(next[0].x>last[0].x&&next[0].x-last[0].x<.04);
});
test('melee has a single forward contact, while reduced motion keeps the formation still',()=>{
  const {u,e,at,platoon}=fixture({role:'rush'});
  u.mode='combat';u.members[0].strike={at:1,tx:1,ty:3,melee:true};
  const p=at(1);
  assert.ok(p[0].dz>0);assert.ok(!platoon[0].flash.visible);
  assert.ok(at(1.2)[0].dz<p[0].dz);assert.equal(at(1.6)[0].dz,0);
  e.reduced=true;u.mode='to';
  const moving={x:1,y:1.5,moving:true,travel:.5};
  assert.deepEqual(at(2,moving),at(2.5,moving));
});

test('different legs and root velocities stay in formation across frame rates and fresh network packets',()=>{
  const snapshots=[];
  for(const fps of [24,30,60,120]){
    const {u,i,at}=fixture();
    const members=structuredClone(u.members);
    const begin=at(0,{x:1,y:1,moving:true,travel:0});
    for(let step=1;step<=fps;step++){
      const travel=step/fps;
      // Match the per-snapshot replacement of soldiers in a network room.
      u.members=structuredClone(members);
      const frame=at(step/fps,{x:1,y:1+travel,moving:true,travel});
      const relative=frame.map((v,j)=>v.y-begin[j].y);
      if(travel===.5){
        assert.ok(Math.max(...relative)-Math.min(...relative)>.18);
        assert.equal(new Set(frame.map(v=>v.roll.toFixed(1))).size,3);
        snapshots.push(frame);
      }
      if(travel===1)assert.ok(relative.every(q=>Math.abs(q-1)<1e-7));
    }
    assert.deepEqual(u.members,members);
    assert.equal(i.actorsByUnit.size,1);
  }
  for(const frame of snapshots)assert.deepEqual(frame,snapshots[0]);
});

test('troopers shift their weight independently at rest, during repairs and while carrying ore',()=>{
  for(const role of ['mining','guard','support','sniper']){
    const {u,at}=fixture({role});
    for(const mode of ['to','repair','back']){
      u.mode=mode;u.carry=mode==='back'?30:0;
      const series=Array.from({length:48},(_,k)=>at(2+k/24));
      const traces=u.members.map((_,j)=>series.map(s=>s[j].pitch.toFixed(2)));
      assert.equal(new Set(traces.map(t=>t.join(','))).size,3);
      assert.ok(traces.every(t=>new Set(t).size>10));
      assert.deepEqual(at(2+47/24),series.at(-1));
    }
  }
});

test('readiness can cancel, individual recovery follows confirmed fire and distinct weapon jobs',()=>{
  const shapes=new Set();
  for(const role of ['guard','rush','fire','control','sniper','support']){
    const {u,at,platoon}=fixture({role});
    const melee=role==='guard'||role==='rush';
    u.mode='combat';
    for(const m of u.members)m.nextAt=1;
    const waiting=at(.94);
    assert.ok(platoon.every(n=>!n.flash.visible&&n.activity!=='strike'&&n.activity!=='volley'));
    for(const m of u.members)m.nextAt=3;
    u.mode='to';at(.96);
    assert.ok(platoon.every(n=>n.activity.startsWith('idle-')));
    u.mode='combat';
    for(const m of u.members)m.strike={at:1,tx:1,ty:3,melee};
    const contact=at(1),recover=at(1.19);
    assert.ok(contact.every(v=>melee?v.dz>0:v.dz<0));
    assert.ok(waiting.some((v,j)=>Math.abs(v.pitch-contact[j].pitch)>1));
    assert.equal(new Set(recover.map(v=>v.pitch.toFixed(2))).size,3);
    shapes.add([contact[0].pitch,recover[0].twist].map(n=>n.toFixed(1)).join(','));
    assert.ok(at(1.84).every(v=>Math.abs(v.dz)<1e-6));
    assert.ok(platoon.every(n=>!n.flash.visible));
  }
  assert.equal(shapes.size,6);
});

test('worker contact and recoil follow the public extraction beat and finish at the cap',()=>{
  const {u,at}=fixture({role:'mining'});u.mode='mining';u.mine=0;u.workRate=1;
  for(const m of u.members)m.progress=.86;
  u.members[0].chippedAt=1;
  const chip=at(1);
  assert.ok(chip[0].pitch>8);
  assert.equal(new Set(chip.map(a=>a.pitch.toFixed(1))).size,3);
  assert.deepEqual(chip,at(1));
  for(const m of u.members)m.progress=5-(u.members.length-1-m.index)*.18;
  for(const t of [2,2.4,3.3,4])assert.ok(at(t).every(v=>Math.abs(v.dz)<1e-6));
});

test('a hit from the left or right pushes just the struck member away from the source',()=>{
  const sample=sx=>{
    const {u,at}=fixture();
    u.mode='combat';u.members[1].impact={at:1,sx,sy:2};
    return at(1.065);
  };
  const a=sample(0),b=sample(2);
  assert.deepEqual(a[0],b[0]);assert.deepEqual(a[2],b[2]);
  assert.ok(a[1].dx>0&&b[1].dx<0);
});

test('a fallen member holds ground while the rest cross the tile, then rejoins after repair',()=>{
  for(const spec of roster.filter(m=>m.tier<3)){
    const {u,i,at}=fixture(spec);
    i.stagePresented=true;
    u.stepAt=0;u.mode='to';
    const tick=t=>at(t,position(u,t));
    tick(0);tick(.22);
    Object.assign(u.members[0],{hp:0,fellAt:.25,impact:{at:.25,sx:0,sy:1}});
    const first=tick(.25);
    const untouched=JSON.stringify(u);
    for(const t of [.33,.45,.68,.96]){
      u.members=structuredClone(u.members);
      const now=tick(t);
      assert.ok(Math.hypot(now[0].x-first[0].x,now[0].y-first[0].y)<1e-8);
      assert.ok(now[1].y>first[1].y);
      assert.deepEqual(tick(t),now);
    }
    assert.equal(JSON.stringify(u),untouched);
    assert.ok(!tick(1.6).some(p=>p.member===0));
    u.mode='repair';u.members[0]={index:0,hp:6,progress:0};
    const repaired=tick(1.7);
    assert.ok(repaired[0].y>first[0].y+.64);
    assert.equal(repaired[0].scale,1);
  }
});

test('a lethal hit inherits the exact pose, then deflects away from the impact',()=>{
  for(const spec of roster){
    const sample=sx=>{
      const {u,i,at}=fixture(spec);
      i.stagePresented=true;u.mode='combat';
      const m=u.members[0];
      m.strike={at:.8,tx:1,ty:3,melee:u.rng===1};
      at(.8);m.impact={at:.9,sx:1,sy:3};
      const before=at(.96)[0];
      Object.assign(m,{hp:0,fellAt:1,impact:{at:1,sx,sy:2}});
      const start=at(1)[0];
      for(const k of ['pitch','twist','roll','dx','dy','dz','scale'])
        assert.ok(Math.abs(start[k]-before[k])<1e-8,spec.file+' '+k);
      return at(1.16)[0];
    };
    const left=sample(0),right=sample(2);
    assert.ok(left.dx>right.dx,spec.file);
    assert.equal(left.scale,1);assert.equal(right.scale,1);
  }
});

test('command finishes reactions on the cue clock, without consuming orders or replaying on resume',()=>{
  for(const spec of roster){
    const {u,i,at,platoon}=fixture(spec);
    const s={phase:'action',round:2,elapsed:4,left:0,mines:[[1,3]]};
    i.stagePresented=true;u.mode='combat';
    const m=u.members[0],p={x:u.x,y:u.y};
    at(3.91,p,s);
    m.nextAt=4.08;m.strike={at:3.97,tx:2,ty:2,melee:u.rng===1};
    m.impact={at:3.98,sx:0,sy:2};
    const raw=JSON.stringify(u);
    const impact=at(4,p,s)[0];
    Object.assign(s,{phase:'command',round:3,left:30});
    const hold=t=>{s.left=30-t;return at(4+t,p,s)[0]};
    const start=hold(0),recover=hold(.08),rest=hold(.66);
    assert.deepEqual(start,impact);
    assert.notEqual(recover.pitch,start.pitch);
    for(const v of [start,recover,rest]){
      assert.equal(v.x,impact.x);assert.equal(v.y,impact.y);assert.equal(v.scale,1);
    }
    for(const k of ['dx','dz','pitch','twist','roll'])assert.equal(Math.abs(rest[k]),0);
    assert.equal(rest.dy,spec.locomotion==='hover'?.084:0);
    assert.ok(platoon.every(n=>!n.flash.visible&&n.activity.startsWith('idle-')));
    assert.deepEqual(hold(.66),rest);
    assert.deepEqual(hold(3),rest);
    assert.equal(JSON.stringify(u),raw);
    s.phase='action';s.left=15;
    const resumed=at(4,p,s)[0];
    assert.equal(Math.abs(resumed.dz),0);
    assert.ok(!platoon[0].flash.visible);
  }
});

test('the last pivot completes in place during command while gait, work and later attacks wait',()=>{
  for(const role of ['guard','rush','mining','control']){
    const {u,i,at,platoon}=fixture({role});
    i.stagePresented=true;
    const s={phase:'action',elapsed:7,round:1,left:1,mines:[[4,4]]};
    u.mode='to';
    at(6.8,{x:1,y:1},s);
    Object.assign(u,{x:1,y:0,ix:1,iy:1,stepAt:6.91,stepDuration:1});
    const p=position(u,7);
    u.members[0].nextAt=7.04;u.members[0].progress=.73;
    const start=at(7,p,s)[0];
    const phase=platoon[0].footPhase;
    const raw=JSON.stringify(u);
    Object.assign(s,{phase:'command',round:2,left:30});
    const plans=t=>{s.left=30-t;return at(7+t,p,s)[0]};
    const mid=plans(.073),end=plans(.56);
    assert.ok(Math.abs(mid.yaw-start.yaw)>1);
    assert.ok(Math.abs(end.yaw)>160);
    assert.equal(end.x,start.x);assert.equal(end.y,start.y);
    assert.equal(platoon[0].footPhase,phase);
    assert.equal(JSON.stringify(u),raw);
    assert.ok(!platoon[0].flash.visible);
    assert.deepEqual(plans(5),end);
    s.phase='action';s.left=15;
    const resumed=at(7,p,s)[0];
    assert.equal(resumed.yaw,end.yaw);
    for(const k of ['pitch','roll','twist','dx','dy','dz'])assert.equal(Math.abs(resumed[k]),0);
  }
});

test('a casualty can finish falling while surviving members wait for orders',()=>{
  const {u,i,at}=fixture({role:'guard'});
  i.stagePresented=true;
  const s={phase:'action',elapsed:3,round:1,left:0,mines:[]};
  const p={x:1,y:2};
  at(2.94,p,s);
  Object.assign(u.members[0],{hp:0,fellAt:3,impact:{at:3,sx:2,sy:2}});
  const start=at(3,p,s)[0];
  Object.assign(s,{phase:'command',round:2,left:29.6});
  const falling=at(3,p,s)[0];
  assert.ok(Math.abs(falling.pitch-start.pitch)>20);
  assert.equal(falling.x,start.x);assert.equal(falling.y,start.y);
  s.left=28.4;
  assert.deepEqual([...at(3,p,s)].map(p=>p.member),[1,2]);
  assert.equal(u.members[0].fellAt,3);
});

test('a missed departure or attack still faces the same way as 60 fps playback',()=>{
  function sample(attack,dense){
    const {u,i,at}=fixture({role:'guard'});
    i.stagePresented=true;
    u.mode=attack?'combat':'to';
    at(.9);
    if(attack)u.members[0].strike={at:1,tx:1,ty:0};
    else Object.assign(u,{ix:1,iy:2,x:1,y:1,stepAt:1,stepDuration:1});
    const pose=t=>attack?at(t):at(t,position(u,t));
    const count=attack?12:15;
    if(dense)for(let k=0;k<count;k++)pose(1+k/60);
    return pose(1+count/60).map(v=>v.yaw);
  }
  for(const attack of [false,true]){
    const dense=sample(attack,true),sparse=sample(attack,false);
    assert.ok(Math.abs(sparse[0])>160);
    for(let i=0;i<dense.length;i++){
      const delta=(dense[i]-sparse[i])*Math.PI/180;
      assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.04,
        JSON.stringify({attack,dense,sparse}));
    }
  }
});

test('a reversal transfers weight, rotates through the short arc and brakes on the same clock after a dropped frame',()=>{
  const end=[];
  for(const fps of [24,30,60,120]){
    const {u,at}=fixture();
    u.mode='combat';
    const begin=at(.9)[0];
    u.members[0].strike={at:1,tx:1,ty:0};
    const arc=[],angles=[];
    for(let j=0;j<=fps/2;j++){
      const t=1+j/fps;
      const p=at(t)[0];
      arc.push(p);angles.push(Math.abs(p.yaw-begin.yaw));
      assert.deepEqual(p,at(t)[0]);
    }
    const delta=angles.map((a,index)=>a-(angles[index-1]||0));
    assert.ok(angles.at(-1)>170&&angles.at(-1)<=180);
    assert.ok(delta.every(q=>q>-.001&&q<Math.min(82,2100/fps)));
    assert.ok(delta[0]<3&&delta.at(-1)===0);
    assert.ok(Math.min(...arc.map(v=>v.dy))<-.012);
    end.push(angles.at(-1));
  }
  const {u,at}=fixture();
  u.mode='combat';
  at(.9);u.members[0].strike={at:1,tx:1,ty:0};
  const delayed=Math.abs(at(1.093)[0].yaw);
  assert.ok(delayed>50&&delayed<174);
  assert.equal(Math.abs(at(1.5)[0].yaw),end[0]);
  assert.ok(end.every(a=>a===end[0]));
});

test('successive hits, attacks and extraction strokes have distinct shapes on the same member',()=>{
  const key=v=>[v.dx,v.dy,v.dz,v.pitch,v.twist,v.roll].map(q=>q.toFixed(3)).join('/');
  // Measured at the same relative time from each contact. dz isolates the
  // weapon and incoming deflection from continuous breathing and glances.
  for(const role of ['guard','rush','support','control','fire','sniper']){
    const {u,at}=fixture({role});
    u.mode='combat';u.cadence=2.35;
    const recover=new Set(),impulse=new Set();
    for(let j=0;j<8;j++){
      const stamp=1+j*u.cadence;
      const m=u.members[0];
      m.strike={at:stamp,tx:1,ty:3,melee:u.rng===1};
      m.nextAt=stamp+u.cadence;
      at(stamp);
      recover.add(at(stamp+.117)[0].dz.toFixed(5));
      m.impact={at:stamp+.84,sx:1,sy:3};
      impulse.add(at(stamp+.935)[0].dz.toFixed(5));
    }
    assert.ok(recover.size>=6&&impulse.size>=6,role);
  }
  const {u,at}=fixture({role:'mining'});
  u.mode='mining';u.mine=0;
  const dig=new Set();
  for(let j=0;j<5;j++){
    u.members[0].progress=(j+.52)*.86;
    dig.add(at((j+.52)*.86)[0].dz.toFixed(5));
  }
  assert.equal(dig.size,5);
  const before=key(at(4.221)[0]);
  u.mode='back';u.carry=25;
  assert.equal(key(at(4.222)[0]),before);
  assert.notEqual(key(at(4.462)[0]),before);
});

test('an interrupted wind-up releases through a short blend without inventing a hit',()=>{
  const {u,at,platoon}=fixture({role:'rush'});
  u.mode='combat';u.members[0].nextAt=3;
  const ready=at(2.96)[0];
  u.mode='to';u.members[0].nextAt=8;
  const cancel=at(2.97)[0];
  assert.equal(cancel.dz,ready.dz);
  assert.equal(cancel.twist,ready.twist);
  const recovering=at(3.04)[0];
  assert.ok(ready.dz<recovering.dz&&recovering.dz<0);
  assert.equal(Math.abs(at(3.2)[0].dz),0);
  assert.ok(platoon.every(n=>!n.flash.visible&&n.activity.startsWith('idle-')));
});

test('Unity weight transfer follows the shader across tile boundaries and freezes on a duplicate frame',()=>{
  for(const spec of roster){
    const {u,i,platoon,at}=fixture(spec);
    i.stagePresented=true;
    u.stepAt=0;
    at(0,position(u,0));
    const initial=platoon.map(n=>n.footPhase);
    for(const k of [1,2]){
      let p;
      for(let j=1;j<=48;j++){
        const time=k-1+j/48;
        p=at(time,position(u,time));
      }
      const mass=({guard:1.21,rush:.84,fire:1.24,sniper:1.08,control:.94,support:.98})[u.role]||1.05;
      for(const [j,n] of platoon.entries()){
        const hash=key=>{
          let x=(n.seed*4933+key*79687)>>>0;
          x=Math.imul(x^(x>>>16),2146121005)>>>0;
          return ((x^(x>>>15))&65535)/65535;
        };
        const stride=spec.locomotion==='beast'?1.84:n.tank?2.87:2.34;
        const phase=k*stride*(.9+.2*hash(2))/Math.sqrt(mass*(.87+.13*u.tier));
        assert.ok(Math.abs((n.footPhase-initial[j])/(Math.PI*2)-phase)<1e-6);
      }
      assert.deepEqual(at(k,position(u,k)),p);
      u.iy=u.y;u.y++;u.stepAt=k;
    }
    const still={x:1,y:3,moving:false};
    at(2.2,still);
    assert.ok(platoon.every(n=>n.footWeight===0));
  }
});

test('the squad only turns to visible threats, with hysteresis and no anticipatory shot',()=>{
  const {u,i,at,platoon}=fixture();
  const foe={x:2,y:2,side:1,serial:4,hp:18,hidden:true};
  const other={x:0,y:2,side:1,serial:5,hp:18};
  const current={mines:[[1,3]],troops:[u,foe],captains:[]};
  const sample=t=>at(t,{x:1,y:2},current);
  const begin=sample(0);
  assert.deepEqual(sample(.12).map(v=>v.yaw),begin.map(v=>v.yaw));
  foe.hidden=false;sample(.14);
  for(let j=1;j<=20;j++)sample(.14+j/60);
  current.troops.push(other);
  other.x=.1;
  assert.ok(sample(.54).every(v=>v.yaw>55&&v.yaw<120));
  assert.ok(platoon.every(n=>!n.flash.visible));
  assert.ok(u.members.every(m=>!m.strike));
  assert.equal(i.actorsByUnit.get(u).sighted,'t4');
});

test('a rush transitions through contact, carries weight forward once and returns to stance',()=>{
  const {u,at}=fixture({role:'rush'});
  u.mode='combat';const m=u.members[0];m.nextAt=1;
  const before=at(.98)[0];
  m.strike={at:1,tx:1,ty:3,melee:true};m.nextAt=3.35;
  const contact=at(1)[0],through=at(1.075)[0],settle=at(1.63)[0];
  assert.ok(contact.dz>0&&contact.dz<through.dz&&through.dz<.16);
  assert.ok(Math.abs(contact.twist-before.twist)<12);
  assert.equal(settle.dz,0);
});

test('Unity squads hold separate lanes through a reversal and keep their fitted footprint in the tile',()=>{
  // Fixture positions are absolute. The projected pose adds the half-board
  // offset which the live camera normally subtracts in pos().
  const mid=4.5;
  for(const [j,spec] of roster.entries()){
    const {u,i,at}=fixture(spec);
    i.stagePresented=true;
    const dx=Math.round(Math.sin(j*Math.PI/4)),dy=Math.round(Math.cos(j*Math.PI/4));
    Object.assign(u,{ix:2,iy:2,x:2+dx,y:2+dy,stepAt:0,side:j%2});
    function read(time,stack=false){
      const p=position(u,time);
      const dots=at(time,p).map(v=>({x:v.x-p.x-mid,y:v.y-p.y-mid,yaw:v.yaw}));
      const width=[0,.453,.497,.951][u.tier],depth=[0,.432,.767,.95][u.tier];
      for(const d of dots){
        assert.ok(Math.abs(d.x)+width/2<=.5&&Math.abs(d.y)+depth/2<=.5);
      }
      if(!stack)for(const [k,a] of dots.entries())for(const b of dots.slice(k+1)){
        const x=a.x-b.x,y=a.y-b.y;
        assert.ok(Math.hypot(x,y)>(u.tier===1?.45:.51));
        // Battlefield.Pose uses an orthographic 45° camera at pitch sin 23/42.
        assert.ok(Math.hypot(x-y,(x+y)*23/42)*Math.SQRT1_2>(u.tier===1?.32:.49));
      }
      return dots;
    }
    for(const t of [0,.25,.5,.75])read(t);
    let previous=read(59/60);
    Object.assign(u,{ix:u.x,iy:u.y,x:2,y:2,stepAt:1});
    for(const k of [60,61,62,63,64,65,66]){
      const poses=read(k/60);
      poses.forEach((v,k)=>{
        assert.ok(Math.hypot(v.x-previous[k].x,v.y-previous[k].y)<.003);
        assert.ok(Math.abs(v.yaw-previous[k].yaw)<30);
      });
      previous=poses;
    }
    i.stack.set(u,{x:.156,y:0});
    read(1.5,true);
  }
});

test('sentries watch different sectors, then aim at the same public contact without a shoulder snap',()=>{
  for(const faction of ['union','black_comet','astra','monarch']){
    const {u,i,at}=fixture({faction,role:'control'});
    i.stagePresented=true;
    const idle=at(0);
    assert.ok(idle[1].yaw<idle[0].yaw-5&&idle[2].yaw>idle[0].yaw+5);
    u.mode='combat';
    for(const m of u.members)m.nextAt=1;
    let previous;
    for(let k=1;k<=90;k++){
      if(k===60)for(const m of u.members){
        m.strike={at:1,sx:1,sy:2,tx:1,ty:3,melee:false};
        m.nextAt=3.35;
      }
      const current=at(k/60);
      for(const [j,v] of current.entries()){
        assert.equal(v.x,idle[j].x);assert.equal(v.y,idle[j].y);
        if(previous)assert.ok(Math.abs(v.twist-previous[j].twist)<5,[faction,k,j,v.twist,previous[j].twist].join(' '));
        if(k===90){
          const aim=Math.atan2(1+4.5-v.x,3+4.5-v.y)*180/Math.PI;
          assert.ok(Math.abs(v.yaw-aim)<.1);
        }
      }
      previous=current;
    }
  }
});
