import test from 'node:test';
import assert from 'node:assert/strict';
import {effectCrowding,stageSkills} from '../dist/territos/v17/skill-objects.js';
import {drawSkill,drawPassive} from '../dist/territos/v17/skill-art.js';
import {drawStrike} from '../dist/territos/v17/strike-art.js';

class Point {
  constructor(x,y,z){Object.assign(this,{x,y,z})}
  clone(){return new Point(this.x,this.y,this.z)}
  lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
function trace(crowding,reduced=false){
  const calls={objects:[],rings:[],ribbons:[],beams:[],sparks:[]};
  const paint={
    crowding,reduced,particles:true,physical:true,receipts:true,color:0xaaffff,
    point:(x,z,y)=>new Point(x,y,z),pulse:(...v)=>calls.rings.push(v),
    ribbon:(fn,w,color,alpha)=>calls.ribbons.push([fn(.5),w,color,alpha]),
    beam:(...v)=>calls.beams.push(v),spark:(...v)=>calls.sparks.push(v)
  };
  return {paint,calls,put:(...v)=>calls.objects.push(v)};
}
const event=(id,x=3,at=1,phase='impact')=>Object.freeze({id,x,y:4,side:1,phase,at,radius:1,src:{x:1,y:4}});
function render(skillCues,reduced=false,t=1.145){
  const state=Object.freeze({skillCues});
  const {paint,calls,put}=trace(effectCrowding(state,t,reduced),reduced);
  stageSkills(state,t,paint,null,put,new WeakMap());
  for(const c of skillCues)drawSkill(c,t-c.at,paint);
  return calls;
}

test('only concurrent public effects matter, even when an enemy trap shares the tile',()=>{
  const blast=event('FB02'),hidden=event('SB02',3,1,'release');
  const one=render([blast]);
  for(const extra of [hidden,event('SB02',3,1,'cast'),event('SU01',3,1.3),event('SA01',3,.1)]){
    assert.deepEqual(render([blast,extra]),one);
  }
  assert.equal(effectCrowding({skillCues:[blast,hidden]},1.145,false),null);
  assert.ok(effectCrowding({skillCues:[blast,event('SB02')]},1.145,false).get(blast)>0);
  assert.equal(effectCrowding({skillCues:[blast,event('SU01')]},1.145,true),null);
  assert.deepEqual(render([blast,blast],true).rings,[...render([blast],true).rings,...render([blast],true).rings]);
});

test('coincident effects keep both colours, contact and range while shedding smoke and secondary strips',()=>{
  const a=event('FB02'),b=event('SU01'),c=event('SB02');
  const one=[a,b,c].map(c=>render([c])),close=render([a,b,c]),far=render([event('FB02',1),b,event('SB02',6)]);
  assert.deepEqual(close.rings,one.flatMap(v=>v.rings));
  assert.equal(close.beams.length,1);
  assert.deepEqual(close.beams[0].slice(0,3),one[1].beams[0].slice(0,3));
  for(const k of ['ash','flare','plasma']){
    const count=ops=>ops.objects.filter(([name])=>name===k).length;
    assert.equal(count(far),one.reduce((total,ops)=>total+count(ops),0));
    assert.ok(count(close)>0&&count(close)<count(far),k);
  }
  assert.ok(close.ribbons.length<far.ribbons.length);
  assert.deepEqual(render([a,b,c],false,1.77).objects,[]);
  assert.deepEqual(render([a,b,c]),close);
  const flash=ops=>ops.objects.find(([name])=>name==='sunburst')[2];
  assert.ok(flash(close)[2]<flash(one[0])[2]);
  assert.deepEqual(flash(far),flash(one[0]));
});

test('a crossing strike and a passive keep their timing and endpoints with thinner afterimages',()=>{
  const release=event('C01',3,1,'release'),passive={type:'shell',x:3,y:4,at:1};
  const shot=Object.freeze({eliteId:'U01',x:2,y:4,tx:3,ty:4,result:'hit',duration:.31,life:.27});
  const state={skillCues:[release],passiveCues:[passive]};
  const density=effectCrowding(state,1.05,false,[shot]);
  const a=trace(null),b=trace(density);
  for(const {paint} of [a,b]){
    drawStrike(shot,.15,null,paint);
    drawSkill(release,.05,paint);
    drawPassive(passive,.05,paint);
  }
  assert.ok(b.calls.ribbons.length>1);
  for(const [i,[p,w,col,alpha]] of a.calls.ribbons.entries()){
    const [q,width,tint,opacity]=b.calls.ribbons[i];
    assert.deepEqual(q,p);
    assert.equal(col,tint);
    assert.ok(width<w&&opacity<alpha&&opacity>0);
  }
  assert.deepEqual(b.calls.rings[0],a.calls.rings[0]);
  assert.ok(b.calls.rings[1][3]<a.calls.rings[1][3]);
});
