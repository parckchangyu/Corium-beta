import test from 'node:test';
import assert from 'node:assert/strict';
import './choreography.js';
import './skill-fx.js';
import {effectClock} from './effect-clock.mjs';

function frame(scene,age,{stage=1,reduced=false,renderer,shots=[]}={}){
  const drawn=[],stack=[];
  let sx=1,sy=1;
  const ctx={
    globalAlpha:.84,
    save(){stack.push([sx,sy,this.globalAlpha])},
    restore(){[sx,sy,this.globalAlpha]=stack.pop()},
    scale(x,y){sx*=x;sy*=y},
    createRadialGradient(x,y,_,u,v,r){
      return {light:[x*sx,y*sy,r*sx,r*sy],addColorStop(t,c){if(!t)this.colour=c}};
    }
  };
  for(const op of ['fill','stroke','beginPath','closePath','fillRect','lineTo','moveTo']){
    ctx[op]=(...v)=>{
      const colour=op==='stroke'?ctx.strokeStyle:ctx.fillStyle;
      assert.ok(v.every(Number.isFinite)&&ctx.globalAlpha>=0&&ctx.globalAlpha<=.84);
      if(op==='moveTo'||op==='lineTo'||op==='fillRect'){v[0]*=sx;v[1]*=sy}
      if(op!=='beginPath'&&op!=='closePath')
        drawn.push({op,v,alpha:ctx.globalAlpha,colour:colour?.colour??colour,light:op==='fillRect'?colour?.light:null});
    };
  }
  CoriumSkillFX.draw(ctx,{point:(x,y)=>({x:80+48*x,y:80+24*y}),scale:1,stage,reduced},scene,1+age,shots,renderer);
  assert.equal(stack.length,0);
  assert.deepEqual([ctx.globalAlpha,sx,sy],[.84,1,1]);
  return drawn;
}

test('only a committed windup can charge a raised weapon, without reading its destination',()=>{
  const paths=new Set();
  for(const id of ['U09','B10','A13','M12']){
    const windup={at:1,duration:.32,get tx(){throw Error('hidden aim')},get ty(){throw Error('hidden aim')}};
    const u={id,x:1,y:1,live:true,windup,side:0};
    const view={captains:[u],phase:'action'};
    const inner={position:{clone:()=>({setFromMatrixPosition(){return this},project:()=>({x:-.3,y:.12})})},matrixWorld:{}};
    const nodes=new Map([['right_hand',inner],['left_hand',inner]]);
    const renderer={w:400,h:200,camera:{},actorsByUnit:new Map([[u,{external:{polish:{nodes}}}]])};
    const ops=frame(view,.17,{renderer});
    assert.ok(ops.some(a=>a.light&&Math.abs(a.light[0]-140)<1e-7&&Math.abs(a.light[1]-88)<1e-7));
    paths.add(ops.map(o=>o.op).join());
    assert.deepEqual(ops,frame(view,.17,{renderer}));
    for(const time of [-.01,.35])assert.deepEqual(frame(view,time),[]);
    assert.deepEqual(frame(view,.2,{reduced:true}),[]);
    assert.deepEqual(frame({...view,phase:'command'},.2),[]);
    u.hidden=true;
    assert.deepEqual(frame(view,.2),[]);
    delete u.windup;u.hidden=false;
    assert.deepEqual(frame(view,.2),[]);
  }
  assert.equal(paths.size,4);
});

const contact=(weaponId,result='hit')=>({weaponId,at:1,x:4,y:1,sx:1,sy:1,result,loss:7});
const impact=hit=>({captains:[{id:'U04',impact:hit}]});
test('lobs, bolts and arrows arrive before the receipt. Unconfirmed contact markers never become hits',()=>{
  for(const [id,arrival] of [['U11',.065],['A09',.045],['A14',.045]]){
    const strike={at:1,sx:1,sy:1,tx:4,ty:1,duration:.26};
    const cast={captains:[{id,strike}]};
    const track=frame(cast,arrival*.45);
    const shadow=ops=>ops.find(o=>o.light&&o.colour==='#101630');
    const dot=shadow(track);
    assert.ok(dot&&dot.light[0]>128&&dot.light[0]<272&&dot.light[2]>dot.light[3]);
    assert.ok(!shadow(frame(cast,arrival+.001)));
    assert.deepEqual(frame(impact(contact(id)),arrival-.001),[]);
    assert.ok(frame(impact(contact(id)),arrival+.001).length>0);
  }
  assert.deepEqual(frame(impact({at:1,sx:1,sy:1,x:3,y:1}),.02),[]);
  for(const result of ['evade','miss'])assert.deepEqual(frame(impact(contact('U07',result)),.04),[]);
});

test('debris inherits local material, only confirmed heavy hits throw fragments, and one pink fracture decays',()=>{
  const stamp=impact(contact('U07','predicted')),before=structuredClone(stamp);
  const images=new Set();
  for(const stage of [1,6,11,16]){
    const first=frame(stamp,.089,{stage});
    const cells=first.filter(o=>o.op==='fill'&&o.colour==='#ff608c');
    assert.equal(cells.length,4);
    assert.ok(first.some(o=>o.light&&o.light[2]>o.light[3]));
    assert.ok(frame(stamp,.32,{stage}).every(o=>o.colour!=='#ff608c'||o.alpha<cells[0].alpha));
    images.add(first.filter(o=>o.op==='fill').map(o=>o.colour).join());
    const still=frame(stamp,.089,{stage,reduced:true});
    assert.ok(!still.some(o=>o.light));
    assert.ok(still.length<first.length/4);
    assert.deepEqual(frame(stamp,.46,{stage}),[]);
  }
  assert.equal(images.size,4);
  assert.deepEqual(stamp,before);
  const graze=impact(contact('U07','graze'));
  assert.deepEqual(frame(graze,.09,{stage:1}),frame(graze,.09,{stage:11}));
});

test('a released chain follows the stamped centres, fades through planning and never follows a moved victim',()=>{
  const hit={at:1,phase:'release',id:'PB12',x:3,y:1,side:0,src:{x:1,y:1},points:[{x:3,y:1},{x:4,y:1}]};
  const view={elapsed:1,phase:'command',round:2,left:30,skillCues:[hit],troops:[{x:4,y:1}]};
  globalThis.CoriumEffects=effectClock();
  try{
    const start=frame(view,0);
    view.left=29.83;
    const now=frame(view,0);
    assert.notDeepEqual(start,now);
    view.troops[0].x=7;
    assert.deepEqual(frame(view,0),now);
    view.left=28.5;
    assert.deepEqual(frame(view,0),[]);
    view.phase='action';
    assert.deepEqual(frame(view,0),[]);
  }finally{delete globalThis.CoriumEffects}
});
