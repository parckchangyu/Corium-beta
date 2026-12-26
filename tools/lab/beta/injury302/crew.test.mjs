// CORIUM_PLAYER is the assembled player, including the three fitted GLBs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const player=process.env.CORIUM_PLAYER;
const check=(name,fn)=>test(name,{skip:!player},fn);
const file=name=>resolve(player,'assets/three',name);
const load=name=>player&&import(pathToFileURL(file(name+'.js')));
const T=await load('three.module.min'),crew=await load('crew-motion'),royal=await load('monarch-squire');
const mounts={'T-union':[.946,-.222],'T-black_comet':[1.035,-.253],'T-astra':[.907,-.223]};
const ids=[...Object.keys(mounts),'T-monarch'];
const xyz=v=>[v.x,v.y,v.z];
const world=node=>node.getWorldPosition(new T.Vector3());
const same=(a,b)=>assert.ok(a.distanceTo(b)<1e-8,`${a.toArray()} != ${b.toArray()}`);

function fixture(id){
  const g=new T.Group(),body=new T.Group(),cargo=new T.Group(),info=g.userData.unitArt={id};
  const row={g,body,cargo,art:{u:{id}}};
  g.add(body);body.add(cargo);
  if(id==='T-monarch')royal.makeSquire(T,row,0);
  else{
    const bytes=readFileSync(file('elites/'+id+'.glb'));
    const glb=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const nodes=glb.nodes.map(n=>{
      const bone=new T.Bone();bone.name=n.name;
      if(n.translation)bone.position.fromArray(n.translation);
      if(n.rotation)bone.quaternion.fromArray(n.rotation);
      body.add(bone);
      return bone;
    });
    glb.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
    const joints=new Map(glb.skins[0].joints.map(i=>[nodes[i].name,nodes[i]]));
    assert.equal(joints.size,15);
    row.external={joints,scene:body,durations:{idle:2.4,walk:.6,hit:.3,attack:.5,heal:.8,death:.7}};
  }
  return (hp,{unit={},travel,time=3,reduced=false,exit,footRelief}={})=>{
    const u=Object.freeze({id,hp,maxhp:35,serial:0,side:0,ix:0,iy:0,x:1,y:0,...unit});
    const p=Object.freeze({moving:travel!=null,travel,progress:travel,footRelief});
    body.position.set(0,0,0);body.rotation.set(0,0,0);
    let clip;
    // Simulate a paused mixer, which need not rewrite any unchanged keys.
    if(row.squire)royal.poseSquire(row,u,p,time,reduced,exit);
    else crew.poseCrew(row,u,p,time,reduced,exit,(_,name,t)=>clip=[name,t]);
    const joints=row.external?.joints,hip=joints?.get('pelvis'),chest=joints?.get('chest');
    if(clip?.[0]==='walk'&&u.carry&&!info.transfer){
      const [height,depth]=mounts[id];
      const socket=new T.Vector3(u.carry>=20?-.056:0,height-.64,depth);
      same(chest.localToWorld(socket),world(cargo));
    }
    const parts=joints?[...joints.values()]:[...row.squire.wings,...row.squire.clamps];
    const pose=[body,cargo,...parts].flatMap(n=>[...xyz(n.position),...xyz(n.rotation)]);
    assert.ok(pose.every(Number.isFinite));
    return {pose,clip,motion:info.motion,transfer:info.transfer,cargo:cargo.visible,
      pitch:(chest||body).rotation.x,bank:(chest||body).rotation.z,y:(hip||body).position.y,
      feet:joints&&['left_foot','right_foot'].map(name=>world(joints.get(name)))};
  };
}

check('302 · progressive trooper lean is reversible and independent of maximum HP, frame order and load',()=>{
  for(const id of ids){
    const sample=fixture(id);
    for(const serial of [0,1])for(const carry of [0,10,20])for(const travel of [undefined,.31]){
      const args={unit:{serial,carry},travel};
      const healthy=sample(35,args);
      let previous=healthy;
      for(const hp of [27,18,9,1]){
        const frame=sample(hp,args);
        assert.ok(frame.pitch>previous.pitch,id);
        assert.ok((serial?-1:1)*(frame.bank-previous.bank)>0,id);
        if(travel||id==='T-monarch')assert.ok(frame.y<previous.y,id);
        assert.equal(frame.motion,healthy.motion);
        assert.equal(frame.cargo,!!carry);
        assert.deepEqual(sample(hp*2,{...args,unit:{serial,carry,maxhp:70}}),frame);
        assert.deepEqual(sample(hp,args),frame);
        previous=frame;
      }
      assert.deepEqual(sample(35,args),healthy);
    }
  }
});

check('302 · injured knees retain both fitted ankle paths, footfall clock and crystal socket',()=>{
  for(const id of Object.keys(mounts)){
    const sample=fixture(id);
    for(const carry of [0,10,20])for(const footRelief of [undefined,(x,z)=>.08*x+.10*z]){
      for(let i=0;i<60;i++){
        const args={unit:{carry,serial:i%3},travel:i/60,footRelief};
        const a=sample(35,args),b=sample(1,args);
        assert.deepEqual(b.clip,a.clip);
        for(const j of [0,1])same(a.feet[j],b.feet[j]);
      }
    }
  }
});

check('302 · existing action, handoff, return, reduced motion and exit tracks keep priority',()=>{
  for(const id of ids){
    const sample=fixture(id);
    for(const args of [{unit:{mode:'mining'}},{unit:{strike:{at:2.94}}},
      {unit:{impact:{at:2.93,result:'hit',sx:1,sy:1,take:1}},travel:.3},
      {unit:{healedAt:2.81},travel:.4},{unit:{crewSpawnAt:2.9}},
      {unit:{carry:20,loadedAt:2.9}},{unit:{unloadedAt:2.8}},{unit:{unloadedAt:2.31}},
      {reduced:true},{travel:.27,reduced:true,unit:{carry:20}},{exit:{name:'death',at:2.9}}]){
      const original=sample(35,args);
      sample(1,{time:4.1,travel:.65});
      assert.deepEqual(sample(1,args),original,id+' '+JSON.stringify(args));
    }
    for(const hp of [0,-1,NaN,40])assert.deepEqual(sample(hp),sample(35));
  }
});

check('302 · low quality keeps the mechanical list but drops the secondary engine tremor',()=>{
  const sample=fixture('T-monarch'),prior=globalThis.CORIUM_VIEW;
  const list=time=>sample(1,{time}).bank-sample(35,{time}).bank;
  try{
    globalThis.CORIUM_VIEW={quality:'high'};
    assert.notEqual(list(3),list(3.13));
    globalThis.CORIUM_VIEW={quality:'low'};
    assert.ok(list(3)>.16);
    assert.equal(list(3),list(3.13));
  }finally{
    if(prior===undefined)delete globalThis.CORIUM_VIEW;
    else globalThis.CORIUM_VIEW=prior;
  }
});

check('302 · the worker settles into its wound after the impact or healing clip, including on seek',()=>{
  for(const id of ids){
    const sample=fixture(id);
    for(const unit of [{impact:{at:3-.295,result:'hit'}},{healedAt:3-.8},
      {strike:{at:2.63,duration:.37}},{carry:20,loadedAt:2.56},{unloadedAt:2.1}]){
      const bend=time=>sample(1,{unit,time}).pitch-sample(35,{unit,time}).pitch;
      const full=bend(3.2),middle=bend(3.09);
      assert.ok(full>.05);
      assert.ok(Math.abs(bend(3))<1e-9);
      assert.ok(Math.abs(middle/full-.5)<1e-9);
      assert.equal(bend(3.09),middle);
    }
  }
});
