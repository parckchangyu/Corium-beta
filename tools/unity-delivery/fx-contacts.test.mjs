import test from 'node:test';
import assert from 'node:assert/strict';
import './choreography.js';
import './skill-fx.js';
import {effectClock} from './effect-clock.mjs';

// Use the minimal public contact sent by settleHits, including the case
// where the target is represented by a separate object in the friend feed.
function fixture(id='U09',result='hit',troop=false){
  const strike={sx:1,sy:2,tx:5,ty:2,duration:.26,take:2,at:1,result};
  const owner={id,side:0,deployment:7,strike};
  const impact={at:1,sx:1,sy:2,x:4.75,y:2,result,serial:7,loss:5};
  const victim={side:1,...(troop?{lane:1}:{id:'B03',deployment:9}),impact};
  const row={amount:5,at:1,contacts:{[result]:impact}};
  return {phase:'action',elapsed:1,round:1,left:6,captains:troop?[owner]:[owner,victim],
    troops:troop?[victim]:[],damageCues:new Map([[structuredClone(victim),row]])};
}
function paint(view,age,shots=[]){
  const draw=[],ctx={globalAlpha:1,save(){},restore(){},scale(){},closePath(){},
    beginPath(){this.path=[]},moveTo(...p){this.path.push(p)},lineTo(...p){this.path.push(p)},
    fill(){draw.push(['fill',this.fillStyle,this.path])},stroke(){draw.push(['stroke',this.strokeStyle,this.path])},
    fillRect(...p){draw.push(['dot',this.fillStyle?.p??this.fillStyle,p])},
    createRadialGradient(...p){return {p,addColorStop(){}}}
  };
  CoriumSkillFX.draw(ctx,{scale:1,point:(x,y)=>({x:x*50,y:y*50})},view,1+age,shots,{stagePresented:true});
  return draw;
}

test('the tracer ends at the frozen contact, shield face or glancing edge, even with a copied public receipt',()=>{
  for(const troop of [false,true])for(const [result,dx,dy] of [['hit',0,0],['intercept',-14,0],['graze',0,11]]){
    const scene=fixture('U09',result,troop),original=structuredClone(scene);
    const frame=paint(scene,.045);
    const beam=frame.find(([op,col])=>op==='stroke'&&col==='#2568df');
    assert.deepEqual(beam[2][1],[Math.round(4.75*50+dx),83+dy]);
    assert.deepEqual(scene,original);
    const v=troop?scene.troops[0]:scene.captains[1];
    delete v.impact;
    v.x=8;v.y=7;
    const shot={x:1,y:2,tx:5,ty:2,side:0,eliteId:'U09',duration:.26,life:.21,deployment:7};
    assert.deepEqual(frame,paint(scene,.045,[shot]));
  }
});

test('contacts without weapon metadata inherit flight time and posture from the matching strike',()=>{
  for(const [id,wait] of [['U11',.065],['A09',.045],['U06',0]]){
    const scene=fixture(id),explicit=structuredClone(scene);
    Object.assign(explicit.damageCues.values().next().value.contacts.hit,{weaponId:id,stroke:2});
    const projectile={...scene,damageCues:null,captains:structuredClone(scene.captains.slice(0,1))};
    projectile.captains[0].strike.tx=4.75;
    if(wait>0)assert.deepEqual(paint(scene,wait-.001),paint(projectile,wait-.001));
    assert.deepEqual(paint(scene,wait+.015),paint(explicit,wait+.015));
    assert.ok(paint(scene,wait+.015).length>paint(projectile,wait+.015).length);
    scene.captains[0].strike.at=2;
    assert.ok(paint(scene,.01).length>0,'later strike cannot delay the original receipt');
  }
});

test('guard and graze remain distinct in a compact command frame, finish once and do not replay',()=>{
  globalThis.CoriumEffects=effectClock();
  globalThis.CORIUM_VIEW={quality:'low'};
  try{
    for(const id of ['U09','U06'])for(const result of ['intercept','graze']){
      const scene={...fixture(id,result),phase:'command',left:30};
      const first=paint(scene,0);
      const accent=result==='intercept'?'#78ddff':'#ffda66';
      assert.ok(first.some(row=>row[1]===accent));
      assert.ok(first.length<=18&&first.every(row=>typeof row[1]==='string'));
      scene.left=29.84;
      assert.notDeepEqual(first,paint(scene,0));
      scene.left=29.5;
      assert.deepEqual(paint(scene,0),[]);
      scene.phase='action';
      assert.deepEqual(paint(scene,0),[]);
    }
  }finally{delete globalThis.CoriumEffects;delete globalThis.CORIUM_VIEW}
});
