import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createReadImpact,installReadImpact} from '../tools/art/read-impact.mjs';

const env={},source=new URL('../dist/territos/v17/',import.meta.url);
let impact;
await installReadImpact(async(path,patch)=>{
  if(path.endsWith('three-renderer.js'))return; // renderer and release loader are checked in WebGL QA
  const src=patch(readFileSync(new URL(path.split('/').at(-1),source),'utf8'));
  if(path.endsWith('impact-art.js'))impact=new Function('globalThis',src.replace(/^export /gm,'')+'\nreturn {contactPose,drawImpacts}')(env);
},(src,anchor,next)=>{
  assert.equal(src.split(anchor).length,2,anchor);
  return src.replace(anchor,()=>next);
});

function field(kind='predicted'){
  const clamp=x=>Math.min(1,Math.max(0,x)),smooth=n=>clamp(n)**2*(3-2*clamp(n));
  const bars=[],shards=[],trails=[],put=[];
  const point=(x,y,h)=>({x,y:h,z:y,clone(){return point(this.x,this.z,this.y)},lerp(b,t){for(const k of ["x","y","z"])this[k]+=(b[k]-this[k])*t;return this}});
  const effect=(_i,_g,color,alpha)=>{
    const mark={color,alpha,position:{copy:p=>mark.p=p},scale:{set:(...a)=>mark.size=a}};
    bars.push(mark);return mark;
  };
  const paint={point,ribbon:path=>trails.push(path(.5)),particles:true};
  const target={id:'B01',x:5,y:3,side:1,impact:{at:4,result:'predicted',sx:3,sy:3,x:5,y:3}};
  const source={id:'U10',strike:{at:4,take:0},x:3,y:3};
  const cue={kind,x:5,y:3,target,sx:3,sy:3,at:4};
  const records=new Map([[source,cue]]);
  const ai={input:{id:'stage'}},current={captains:[target,source]};
  const layer=new Function('effect','box','spark','BattleRead','clamp','smooth','globalThis','return ('+createReadImpact.toString()+')()')(
    effect,()=>{},(_i,p)=>shards.push(p),records,clamp,smooth,env);
  env.CORIUM_VIEW={};env.CoriumThree={firstRead:layer.first};
  function frame(age,options={},showcase=false){
    const before=JSON.stringify(current);
    bars.length=shards.length=trails.length=put.length=0;
    layer.prepare(ai,options,current,4+age,showcase);
    layer.draw(ai,paint,4+age);
    assert.equal(JSON.stringify(current),before);
    return [bars.length,shards.length,trails.length];
  }
  function contact(at){
    const receipt={amount:10,at,contacts:{predicted:{...target.impact,at}}};
    impact.drawImpacts({damageCues:new Map([[target,receipt]])},at+.05,paint,(...p)=>put.push(p));
    return put.map(p=>p[0]);
  }
  return {frame,layer,source,target,bars,shards,contact};
}

test('first prediction closes four corners with deterministic directional chips after 64 ms',()=>{
  const {frame,layer,source,target,bars,shards}=field();
  assert.deepEqual(frame(-.003),[0,0,0]);
  assert.deepEqual(frame(.025),[8,0,0]);
  const x=bars[0].p.x;
  assert.deepEqual(frame(.11),[8,4,8]);assert.ok(bars[0].p.x>x);
  assert.ok(shards.every(p=>p.x>5));
  const snapshot=JSON.stringify([bars,shards]);source.x=7;target.x=6;frame(.11);
  assert.equal(JSON.stringify([bars,shards]),snapshot);
  assert.ok(layer.primary(source,{tx:5,ty:3,take:0}));
  assert.equal(layer.primary(source,{tx:5,ty:3,take:1}),false);
  assert.equal(layer.primary(source,{tx:4,ty:3,take:0}),false);
  assert.deepEqual(frame(.48),[0,0,0]);
});

test('only the confirmed target and tick get an extra 50 ms recoil hold and a full opening',()=>{
  const {frame,target,contact}=field();
  frame(.04);
  const sample=t=>impact.contactPose(target,4+t);
  assert.deepEqual(sample(.036),sample(.084));
  assert.ok(sample(.09).t>sample(.084).t);
  assert.equal(sample(.461),null);
  assert.ok(contact(4).includes('cinderChip'));
  frame(.4);assert.deepEqual(contact(4.35),['rupture','giltChip']);
  target.impact.at=4.35;assert.notEqual(sample(.39).t,sample(.43).t);
  frame(.4,{reduced:true});assert.equal(env.CoriumThree.firstRead(target,4),undefined);
});

test('reacquiring shows mint corners only, with no cue in previews, reduced motion or quiet mode',()=>{
  const {frame,bars,layer}=field('relock');
  assert.deepEqual(frame(.1),[8,0,0]);assert.ok(bars.every(p=>p.color===0x60ffbb));
  assert.deepEqual(layer.info(),{predicted:0,relock:1});
  for(const opts of [{reduced:true},{preview:true}])assert.deepEqual(frame(.1,opts),[0,0,0]);
  assert.deepEqual(frame(.1,{},true),[0,0,0]);
  assert.deepEqual(frame(.24),[0,0,0]);
  env.CORIUM_VIEW.particles=false;
  assert.deepEqual(frame(.1),[0,0,0]);
});
