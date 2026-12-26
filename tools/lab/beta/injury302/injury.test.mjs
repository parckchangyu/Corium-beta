import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const player=process.env.CORIUM_PLAYER;
const check=(name,fn)=>test(name,{skip:!player},fn);
const load=name=>player&&import(pathToFileURL(resolve(player,'assets/three',name+'.js')));
const art=await load('union-action-polish');
const gear=await load('armament');
const events=await load('elite-motion-events');
const durations={idle:1,walk:.5,attack:.45,hit:.31,guard:.36,skill:.5,cast:.35,critical:.56,death:.89,dodge:.51,heal:.5};
function sample(id,hp,{phase='action',dt=.1,walking=false,unit,point,battle,options={},memory=art.motionMemory(),gesture}={}){
  const now=2+dt;
  const u={id,x:2,y:3,hp:100,curhp:hp,entryAt:0,side:0,live:true,deployment:2,
    rng:gear.attackFitting(id,0).range,role:'전사',...unit};
  const p={field:true,x:2,y:3,yaw:0,moving:walking,...point};
  if(walking){
    Object.assign(u,{stepAt:2,stepDuration:.4,sx:1,sy:3,locomotion:{at:2,entry:true,exit:true}});
    p.progress=p.travel=dt/.4;
  }
  const state={elapsed:now,phase,skillCues:[],captains:[u],troops:[],passiveCues:[],shots:[],
    left:8,site:[0,2],teams:['union','black_comet'],...battle};
  const motion=gesture??events.selectEliteMotion(u,p,now,state,durations,options);
  return art.planMotion(id,u,p,now,state,motion,durations,memory,options);
}

check('302 · all 80 elite rigs lower the torso and gaze progressively, then recover at the same instant',()=>{
  const ids=Object.keys(art.ROSTER_MOTION);
  assert.equal(ids.length,80);
  for(const id of ids)for(const phase of ['command','action']){
    const options={phase,memory:art.motionMemory()};
    const rest=sample(id,100,options);
    assert.equal(rest.burden302,undefined);
    let prior=rest.offsets.chest[0],look=prior+rest.offsets.head[0],level=0,side;
    for(const hp of [75,50,25,10]){
      const pose=sample(id,hp,options),load=pose.burden302;
      const chest=pose.offsets.chest,head=pose.offsets.head;
      assert.ok(load&&load.level>level&&load.level<=1,id+' '+phase+' '+hp);
      assert.ok(chest[0]>prior&&chest[0]<38&&chest[0]+head[0]>look,id+' '+hp);
      assert.ok(Math.abs(chest[2])<20);
      if(hp===10)assert.ok(chest[2]*side>6);
      if(side)assert.equal(load.side,side);
      side=load.side;level=load.level;prior=chest[0];look=prior+head[0];
      assert.deepEqual(sample(id,hp,options).offsets,pose.offsets);
    }
    assert.deepEqual(sample(id,100,options).offsets,rest.offsets);
  }
});

check('302 · asymmetric step load keeps the movement clock, root travel and foot controls intact',()=>{
  for(const id of Object.keys(art.ROSTER_MOTION)){
    const samples=[.1,.3].map(dt=>{
      const options={dt,walking:true};
      // Above 55% the legacy exhaustion layer leaves the pelvis unmodified.
      const rest=sample(id,100,options),hurt=sample(id,65,options);
      for(const key of ['clip','t','weight','stride','shift','gait','blend','delivery'])
        assert.deepEqual(hurt[key],rest[key],id+' '+key);
      for(const key of ['pelvis','left_thigh','right_thigh','left_shin','right_shin','left_foot','right_foot'])
        assert.deepEqual(hurt.offsets[key],rest.offsets[key],id+' '+key);
      assert.ok(hurt.offsets.chest[0]>rest.offsets.chest[0],id);
      return hurt.burden302;
    });
    assert.equal(samples[0].side,samples[1].side);
    assert.ok(samples[0].load>samples[1].load+.75,id);
  }
});

check('302 · preserve combat cues, reduced motion, terminal poses and off-field views',()=>{
  const strike={at:2,beat:0,take:0,result:'hit',sx:2,sy:3,tx:2,ty:4,duration:.26};
  const impact={at:2,sx:2,sy:4,x:2,y:3,weaponId:'U06',stroke:0,result:'hit'};
  for(const id of ['U04','B01','A17','M06']){
    for(const options of [
      {unit:{strike}},{unit:{impact}},{unit:{windup:{at:2,duration:.25,tx:2,ty:4}}},
      {unit:{healedAt:2}},{unit:{hidden:true}},{unit:{live:false}},{unit:{entryAt:2}},
      {options:{reduced:true}},{options:{showcase:true}},{options:{terminal:{name:'death',at:2}}},
      {point:{field:false}},{battle:{winner:0}},{phase:'ended'},
      {gesture:{name:'guard',time:.1}},{gesture:{name:'skill',time:.12,skillId:'FU03'}}
    ])assert.equal(sample(id,15,options).burden302,undefined,id+' '+JSON.stringify(options));
    for(const hp of [0,-2,NaN,100,110])assert.equal(sample(id,hp).burden302,undefined);
  }
});

check('302 · injury eases onto the planted foot on the public clock, including on a seek',()=>{
  for(const id of Object.keys(art.ROSTER_MOTION)){
    const memory=art.motionMemory(),unit={stepAt:2,stepDuration:.4,sx:1,sy:3,
      locomotion:{at:2,entry:true,exit:false,index:1}};
    sample(id,15,{dt:.35,walking:true,memory,unit});
    let previous=0;
    const full=sample(id,15).burden302.level;
    for(let i=0;i<=14;i++){
      const dt=.4+i/24;
      const pose=sample(id,15,{dt,memory,unit});
      const level=pose.burden302?.level??0;
      assert.equal(level,sample(id,15,{dt,unit}).burden302?.level??0,id+' seek '+i);
      assert.ok(level>=previous&&level-previous<.25,id+' weight '+i);
      if(i<=1)assert.equal(level,0);
      if(i===4)assert.ok(pose.inertia&&level>0&&level<full);
      if(i>=8)assert.equal(level,full);
      previous=level;
    }
  }
});
