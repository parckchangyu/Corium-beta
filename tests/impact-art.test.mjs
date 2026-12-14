import assert from 'node:assert/strict';
import test from 'node:test';
import {contactPose,drawImpacts,hitSpan} from '../dist/territos/v17/impact-art.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {crewReaction} from '../dist/territos/v17/crew-motion.js';

const kinds=['intercept','graze','hit','predicted'];
const d={idle:2.6,walk:.48,attack:.42,critical:.58,guard:.54,hit:.27,cast:.4,skill:.62};
const impact=(result,sx=2)=>({at:1,result,sx,sy:1,x:1,y:1});
const event=(id,result)=>({id,side:0,x:1,y:1,impact:impact(result)});
const battle={phase:'action',time:1,skillCues:[],castQueue:[]};

test('four resolved contacts have separate poses and stable recovery on all 80 rigs',()=>{
  const ids=Object.keys(ROSTER_MOTION);
  assert.equal(ids.length,80);
  for(const id of ids){
    const signatures=new Set();
    for(const result of kinds){
      const u=event(id,result),p={yaw:Math.PI/2};
      const span=hitSpan(u.impact);
      const pose=(t,opts={})=>{
        const m=selectEliteMotion(u,p,t,battle,d,opts);
        return planMotion(id,u,p,t,battle,m,d,motionMemory(),opts);
      };
      const plan=pose(1.041);
      assert.equal(plan.reaction,result);
      signatures.add(JSON.stringify(plan.offsets));
      assert.ok(plan.shift.every(v=>Math.abs(v)<=.14));
      assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
      assert.equal(pose(.999).reaction,undefined);
      assert.equal(pose(1.001+span).reaction,undefined);
      assert.equal(pose(1.03,{reduced:true}).reaction,undefined);
      assert.deepEqual(pose(1.041).offsets,plan.offsets);
      u.commands=['guard'];u.actionIndex=0;
      assert.ok(pose(1.041).delivery.brace);
      assert.equal(pose(1.001+span).name,'guard');
    }
    assert.equal(signatures.size,4,id);
  }
});

test('contact direction follows the hit tile through movement and concurrent actions',()=>{
  const u=event('M01','predicted'),x=contactPose(u,1.056);
  assert.ok(x.shift[0]<0);
  u.x=4;
  assert.deepEqual(contactPose(u,1.056),x);
  assert.ok(contactPose(u,1.056,Math.PI).shift[0]>0);
  u.strike={at:1.02,result:'hit'};
  const m=selectEliteMotion(u,{},1.06,battle,d);
  assert.equal(m.name,'attack');
  assert.equal(planMotion(u.id,u,{},1.06,battle,m,d,motionMemory()).reaction,'predicted');
  for(const result of kinds.slice(0,3)){
    const troop=event(null,result);
    assert.equal(crewReaction(troop,1.03,false).name,'hit');
    assert.equal(crewReaction(troop,1.001+hitSpan(troop.impact),false),null);
    assert.equal(crewReaction(troop,1.03,true),null);
  }
});

test('crossfire retains each silhouette and tint, with no residual sparks during pause or after expiry',()=>{
  class Point{constructor(x,y,z){Object.assign(this,{x,y,z})}clone(){return new Point(this.x,this.y,this.z)}}
  const u=event('U01','hit');
  const sample=(results,age,reduced=false)=>{
    const lines=[],lights=[],debris=[];
    const contacts=Object.fromEntries(results.map(k=>[k,impact(k)]));
    const damageCues=new Map([[u,{at:1,contacts,amount:9}]]);
    const paint={particles:true,reduced,point:(x,z,y)=>new Point(x,y,z),
      ribbon:(fn,width,color)=>lines.push(color),spark:p=>debris.push(p)};
    drawImpacts({damageCues},1+age,paint,name=>lights.push(name));
    return [lines,lights,debris];
  };
  const all=sample(kinds,.047);
  assert.deepEqual(kinds.map(k=>sample([k],.047)[0].length),[2,2,5,6]);
  assert.equal(new Set(all[1]).size,4);
  assert.deepEqual(sample(kinds,.047),all);
  assert.deepEqual(sample(kinds,.047,true)[0],[]);
  assert.deepEqual(sample(kinds,.38),[[],[],[]]);
  assert.deepEqual(sample(kinds,-.001),[[],[],[]]);
});
