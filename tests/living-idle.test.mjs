import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {idleGesture} from '../dist/territos/v17/battle-life.js';

const unit=(id,deployment=1,side=0)=>Object.freeze({id,side,live:true,deployment,x:2,y:2,curhp:90});
const command=(...captains)=>Object.freeze({phase:'command',captains:Object.freeze(captains)});
const sample=(u,t,battle,memory=motionMemory(),options={},name='idle')=>
  planMotion(u.id,u,{},t,battle,{name,time:t%2.4},{[name]:2.4},memory,options);
const joined=new Set(['U07','U10','U11','U12','U14']);
const signature={U:'wrist',B:'roll',A:'listen',M:'index'};

test('all 80 idle rigs take six distinct gestures, breathe between them and leave orders untouched',()=>{
  const ids=Object.keys(ROSTER_MOTION);
  assert.equal(ids.length,80);
  for(const [i,id] of ids.entries()){
    const u=unit(id,i+1),battle=command(u),memory=motionMemory(),seen=new Set();
    const expected=['scan','shift','tilt',...(id[0]==='M'?['servo','calibrate']:['adjust','check']),
      joined.has(id)?'harness':signature[id[0]]];
    let rest=0;
    for(let step=0;step<98;step++){
      const t=step/4,pose=sample(u,t,battle,memory);
      const key=pose.habit||pose.accent;
      if(!key){rest++;continue}
      const quiet=sample(u,t,{phase:'action'});
      if(joined.has(id)){
        for(const side of ['left_','right_'])for(const part of ['upper_arm','forearm','hand'])
          assert.deepEqual(pose.offsets[side+part],quiet.offsets[side+part],id+' '+key);
      }
      if(seen.has(key))continue;
      assert.deepEqual(sample(u,t,battle,memory),pose,id+' paused');
      assert.notDeepEqual(pose.offsets,quiet.offsets,id+' '+key);
      assert.ok([...pose.shift,...Object.values(pose.offsets).flat()].every(Number.isFinite),id);
      seen.add(key);
    }
    assert.deepEqual(seen,new Set(expected),id);
    assert.ok(rest>49,id+' needs still gaps');
  }
});

test('nearby deployments stagger gestures independent of draw order and vary their next take',()=>{
  const trio=[unit('B11',1),unit('B12',8),unit('B13',15)];
  const scene=command(...trio),reverse=command(...trio.toReversed());
  const takes=new Set();
  for(let i=0;i<4*49*15;i++){
    const t=i/30,active=new Set();
    for(const u of trio){
      const beat=idleGesture(u,scene,t,20);
      assert.deepEqual(beat,idleGesture(u,reverse,t,20));
      if(!beat)continue;
      assert.ok(!active.has(beat.kind),beat.kind+' '+t);
      active.add(beat.kind);
      if(u===trio[0]&&beat.kind==='signature')takes.add(beat.take);
    }
  }
  assert.equal(takes.size,4);
});

test('orders and ready replace personal habits only for the local player',()=>{
  const u=unit('U03'),enemy=unit('U03',1,1);
  const move={route:[{x:4,y:2}],commands:['move']};
  const attack={order:{kind:'attack',to:{x:2,y:5}},commands:['attack']};
  const armed={...move,...attack,commandComplete:true};
  for(let i=0;i<98;i++){
    const t=i/4;
    const other=sample(enemy,t,command(enemy));
    const hidden={...enemy,...armed};
    assert.deepEqual(other,sample(hidden,t,{...command(hidden),ready:[false,true]}));
    const poses=[];
    for(const [order,patch,ready] of [['move',move],['attack',attack],['hold',{holdOrdered:true}],['ready',armed],['ready',{},true]]){
      const a={...u,...patch};
      const pose=sample(a,t,{...command(a),ready:[!!ready,false]});
      assert.equal(pose.accent,'order-'+order);assert.equal(pose.habit,undefined);
      poses.push(JSON.stringify(pose.offsets));
    }
    assert.equal(new Set(poses).size,4);
    assert.equal(sample(u,t,command(u),motionMemory(),{reduced:true}).habit,undefined);
  }
});

test('attention crosses smoothly between visible opponents, ignores hidden guards and respects signals',()=>{
  const u=unit('U03'),a={...unit('B01',2,1),x:1,y:3},b={...unit('B02',3,1),x:3,y:3};
  const action=(...captains)=>({phase:'action',captains});
  const look=d=>sample(u,2,action(a,{...b,x:b.x+d})).focus.yaw;
  assert.ok(Math.abs(look(0))<1e-8&&Math.abs(look(.01)-look(-.01))<.04);
  for(const patch of [{hidden:true},{curhp:0},{live:false}]){
    const field=action({...a,...patch});
    assert.equal(sample(u,2,field).focus,undefined);
    assert.notEqual(sample(u,2,field,motionMemory(),{},'guard').accent,'track');
  }
  for(let i=0;i<98;i++){
    const t=i/4;
    const signal={side:0,caster:1,faction:'union',at:t-.2};
    const pose=sample(u,t,{...command(u),ultimateCues:[signal]});
    assert.equal(pose.accent,'command-U');assert.equal(pose.habit,undefined);
  }
});
