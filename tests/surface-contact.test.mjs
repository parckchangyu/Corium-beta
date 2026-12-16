import test from 'node:test';
import assert from 'node:assert/strict';
import {groundHistory,surfaceContact} from '../dist/territos/v17/field-weather.js';
import {finishField} from '../dist/territos/v17/field-finish.js';

const step={id:'A06',live:true,sx:2,sy:3,x:3,y:3,stepAt:0,stepDuration:.4,locomotion:{at:0,exit:false}};
const marks=u=>groundHistory().sample({round:1,phase:'action',elapsed:.4,captains:[u]},.4).steps;
const [push,brake]=marks(step);
const calm={x:0,z:0,power:0};
function sample(region,age,mark=brake,wind=calm,low=false){
  const ground=[],air=[];
  surfaceContact(mark,age,region,wind,(...p)=>ground.push(p),(...p)=>air.push(p),low);
  return {ground,air};
}

test('both boot contacts survive along each boundary without admitting off-board actors or hidden movement',()=>{
  for(const y of [0,7])for(const passing of [true,false]){
    for(const path of [{sy:y,y},{sx:y,x:y,sy:2,y:3}]){
      const u={...step,...path,passing};
      assert.deepEqual(marks(u).map(m=>m.boot),[1,-1]);
      assert.deepEqual(marks({...u,hidden:true}),[]);
      assert.deepEqual(marks({...u,locomotion:null}),[]);
    }
  }
  assert.deepEqual(marks({...step,sy:-.1,y:-.1}),[]);
});

test('four materials change trajectory and silhouette, with no stale or unbounded effects',()=>{
  const shapes=new Set();
  for(let region=0;region<4;region++){
    const p=sample(region,.10);
    assert.deepEqual(p,sample(region,.10));
    shapes.add(JSON.stringify(p.air[0].slice(0,5)));
    for(const age of [-.001,.56])assert.deepEqual(sample(region,age),{ground:[],air:[]});
    for(const mark of [push,brake])for(const low of [false,true])for(let n=0;n<56;n++){
      const {ground,air}=sample(region,n/100,mark,calm,low);
      assert.ok(ground.length<=3&&air.length<=(low?1:2));
      for(const point of [...ground,...air]){
        assert.ok(point.every(Number.isFinite));
        assert.ok(Math.hypot(point[0]-mark.x,point[1]-mark.y)<.4);
        assert.ok(point[6]>=0&&point[6]<=1);
      }
    }
  }
  assert.equal(shapes.size,4);
});

test('salt spray, gravel, leaves and embers respond to braking, gravity, wind and cooling',()=>{
  assert.ok(sample(0,.12,push).air[0][0]<push.x);
  assert.ok(sample(0,.12).air[0][0]>brake.x);
  const height=q=>sample(1,q*.42).air[0][2];
  assert.ok(height(.3)>height(.72)&&height(.72)>height(.59));
  assert.ok(Math.abs(height(.59)-height(.84))<1e-8);
  const gust={x:.8,z:-.2,power:.8};
  assert.ok(sample(2,.25,push,gust).air[0][0]>sample(2,.25,push).air[0][0]);
  const hot=sample(3,.01),cool=sample(3,.31);
  assert.ok(hot.air[0][2]<cool.air[0][2]&&hot.ground[0][6]>cool.ground[0][6]);
});

test('a tracked field step has no duplicate on the preview dust clock',()=>{
  const position={x:2,y:0,z:3,clone(){return {...this}}};
  const g={position,rotation:{y:0},visible:true,userData:{unitArt:{motion:'walk',motionPolish:{}}}};
  const draw=fieldFacing=>{
    const out=[];
    finishField({},.06,{particles:true},[[step,{g,fieldFacing}]],key=>out.push(key));
    return out;
  };
  assert.deepEqual(draw({yaw:0}),[]);
  assert.deepEqual(draw(null),['veil']);
});
