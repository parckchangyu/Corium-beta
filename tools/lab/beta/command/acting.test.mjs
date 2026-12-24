// Exercise the actual assembled pose sampler, including the previous seasonal layers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const root=resolve(process.env.CORIUM_PLAYER);
const modules=file=>import(pathToFileURL(resolve(root,'assets/three',file)));
const {ROSTER_MOTION,planMotion,motionMemory}=await modules('union-action-polish.js');
const {attackPose,attackFitting,joinedArms}=await modules('armament.js');
const roster=Object.keys(ROSTER_MOTION);
const hit=(source='U06',take=0)=>({at:2.93,x:3,y:3,sx:4,sy:3,weaponId:source,
  serial:3,stroke:take,result:'hit',loss:5});
const wave={phase:'impact',id:'FB02',x:4,y:3,at:2.86,side:1};
function sample(id,clip='idle',unit={},field={},options={},position={}){
  const moving=clip==='walk';
  const p={field:true,moving,yaw:0,x:3,y:3,...position};
  const u={id,side:0,live:true,x:3,y:3,hp:10,curhp:8,role:'수호',entryAt:0,...unit};
  if(moving){
    Object.assign(u,{sx:2,sy:3,stepAt:2.85,stepDuration:.5});
    Object.assign(p,{travel:.3,progress:.3});
  }
  const scene={phase:'action',elapsed:3,winner:null,captains:[u],...field};
  const before=structuredClone(scene);
  const result=planMotion(id,u,p,3,scene,{name:clip,time:.2},{idle:1,walk:1,hit:.3},motionMemory(),options);
  assert.deepEqual(scene,before,'animation touched battle state');
  assert.ok(Object.values(result.offsets).flat().every(Number.isFinite),id+' '+clip);
  return result;
}
test('the recorded weapon chooses its contact phrase without a second hit or foot movement',()=>{
  const kinds=new Set();
  assert.equal(roster.length,80);
  for(const source of roster){
    const base=sample('U07','hit',{impact:hit(null)});
    assert.equal(base.response,undefined);
    for(let n=0;n<6;n++){
      const pose=sample('U07','hit',{impact:hit(source,n)});
      const kind=attackFitting(source,attackPose(source,3,n)).kind;
      assert.equal(pose.response?.weapon,kind);
      kinds.add(kind);
      assert.deepEqual(pose.shift,base.shift);
      assert.equal(pose.t,base.t);
      assert.equal(pose.clip,base.clip);
      assert.notDeepEqual(pose.offsets.chest,base.offsets.chest);
      for(const key of Object.keys(pose.offsets)){
        if(!['chest','head'].includes(key))assert.deepEqual(pose.offsets[key],base.offsets[key]);
      }
    }
  }
  assert.equal(kinds.size,11);
  const sampleHit=(side)=>sample('M03','hit',{impact:{...hit('U09'),sx:side}});
  assert.notDeepEqual(sampleHit(4).offsets,sampleHit(2).offsets);
  assert.deepEqual(sampleHit(4),sampleHit(4));
});
test('all 80 elites react to health, travel and victory while respecting joined scans',()=>{
  const houses=new Set();
  for(const id of roster){
    const rest=sample(id),hurt=sample(id,'idle',{curhp:2}),stride=sample(id,'walk');
    assert.equal(rest.response.kind,'rest');
    assert.equal(hurt.response.kind,'weary');
    assert.notDeepEqual(rest.offsets.chest,hurt.offsets.chest);
    if(joinedArms(id)){
      // The base clip itself has a health-dependent carry pose.
      const base=sample(id,'idle',{curhp:2},{},{},{field:false});
      for(const key of ['left_upper_arm','right_upper_arm','left_forearm','right_forearm']){
        assert.deepEqual(hurt.offsets[key],base.offsets[key]);
      }
    }
    assert.equal(stride.response.kind,'stride');
    assert.equal(stride.response.house,id[0]);houses.add(stride.response.house);
    const end={phase:'ended',elapsed:2.22,winner:0,endReason:'round-score'};
    assert.equal(sample(id,'idle',{},end).response.kind,'victory');
    for(const winner of [1,2])assert.equal(sample(id,'idle',{},{...end,winner}).response,undefined);
  }
  assert.equal(houses.size,4);
});
test('only resolved nearby blasts reach witnesses, and primary hits take priority',()=>{
  const sampleWave=(extra={},u={})=>sample('A05','idle',u,{skillCues:[{...wave,...extra}]});
  assert.equal(sampleWave().response.kind,'flinch');
  for(const extra of [{phase:'release'},{at:3.1},{at:1},{x:7},{x:3},{id:'C01'}]){
    assert.notEqual(sampleWave(extra).response?.kind,'flinch');
  }
  assert.notEqual(sampleWave({},{entryAt:2.97}).response?.kind,'flinch');
  assert.equal(sampleWave({},{impact:hit()}).response.kind,'contact');
  for(const flags of [{reduced:true},{showcase:true},{terminal:{name:'retreat',at:2.97}}]){
    assert.equal(sample('A05','hit',{impact:hit()},{},flags).response,undefined);
    assert.equal(sample('A05','idle',{},{skillCues:[wave]},flags).response,undefined);
  }
  assert.equal(sample('A05','hit',{impact:hit()},{},{},{field:false}).response,undefined);
});
test('contact accents consume at most ten trailing strokes and skip invisible or expired receipts',()=>{
  const js=readFileSync(resolve(root,'territos/v17/three-renderer.js'),'utf8');
  const context={};
  vm.runInNewContext(js.slice(js.indexOf('globalThis.CoriumBattleArt=(()=>{')).split('\n})();')[0]+'\n})();',context);
  const rows=roster.map(id=>[{impact:hit(id)},{g:{visible:true,userData:{unitArt:{
    motionPolish:sample('U05','hit',{impact:hit(id)})}}}}]);
  const point=(x,y,h)=>({x,y:h,z:y,clone(){return point(this.x,this.z,this.y)}});
  let strips=0;
  const paint={point,ribbon:(path,width,tint,alpha)=>{
    for(const f of [0,.5,1]){
      const {x,y,z}=path(f);
      assert.ok([x,y,z,width,tint,alpha].every(Number.isFinite));
    }
    strips++;
  }};
  const draw=(at=3,actors=rows)=>context.CoriumBattleArt.weaponEdges(actors,paint,at);
  for(const row of rows){
    strips=0;draw(3,[row]);assert.ok(strips>0&&strips<=2);
  }
  strips=0;
  draw();assert.ok(strips>0&&strips<=10);
  strips=0;draw(4);assert.equal(strips,0);
  for(const [u] of rows)u.hidden=true;
  draw();assert.equal(strips,0);
});


test('terrain shadows track both real soles, while low quality and previews clear the local light',async()=>{
  const T=await modules('three.module.min.js');
  const {GLTFLoader}=await modules('examples/jsm/loaders/GLTFLoader.js');
  const {isolateFootWeights}=await modules('elite-performance.js');
  const {makePoseRig,applyPolishedPose}=await modules('union-action-polish.js');
  const js=readFileSync(resolve(root,'territos/v17/three-renderer.js'),'utf8');
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const context={T,CORIUM_VIEW:{quality:'high'},clamp,smooth:x=>clamp(x)**2*(3-2*clamp(x))};
  vm.runInNewContext(js.slice(js.indexOf('function bindSoles(r)'),js.indexOf('function skillTravel(age)')),context);
  const loader=new GLTFLoader();
  for(const id of ['U07','B06','A09','M05']){
    // Retain the production skeleton, skin weights and animation channels.
    // The Node loader has no image decoder, so omit texture references.
    const bytes=readFileSync(resolve(root,'assets/three/elites',id+'.glb'));
    const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size));
    delete json.textures;delete json.images;delete json.samplers;
    json.materials=json.materials.map(()=>({}));
    bytes.write(JSON.stringify(json).padEnd(size,' '),20,size);
    const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    const body=new T.Group(),g=new T.Group();
    g.userData.unitArt={};g.scale.setScalar(1.115*.96);body.add(scene);g.add(body);
    scene.traverse(mesh=>{if(mesh.isSkinnedMesh)isolateFootWeights(mesh.geometry,id)});
    const clips=new Map(animations.map(c=>[c.name,c]));
    const durations=Object.fromEntries(animations.map(c=>[c.name,c.duration]));
    const rig=makePoseRig(T,scene,clips,id);
    const soleL={value:new T.Vector3()},soleR={value:new T.Vector3()},slope={value:new T.Vector2()};
    const shadow=new T.Mesh(undefined,new T.ShaderMaterial({uniforms:{soleL,soleR,slope}}));
    const ore={value:new T.Vector4()};
    const row={g,body,external:{polish:rig,durations,shadow,ore}};
    const sceneState={phase:'action',mines:[[4,4]],captains:[],elapsed:3};
    const actor={id,side:0,live:true,curhp:5,hp:30,role:'수호',x:3,y:3,sx:2,sy:3,entryAt:0};
    sceneState.captains.push(actor);
    const e={surface:{standingHeight:true}};
    let bestLift=1;
    for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
      g.rotation.y=yaw;
      for(const f of [-1,.12,.25,.39,.5,.61,.75,.92]){
        const moving=f>=0;
        if(moving){actor.stepAt=3-.5*f;actor.stepDuration=.5}
        else delete actor.stepAt;
        const motion={name:moving?'walk':'idle',time:moving?f*.5:.2};
        const p={field:true,moving,x:3,y:3,yaw,travel:f,progress:f,footRelief:(x,z)=>.062*x-.043*z};
        rig.time=null;rig.memory=motionMemory();rig.transition=rig.stepBlend=null;
        assert.ok(applyPolishedPose(T,row,actor,p,3,sceneState,motion,{}));
        context.groundActor(row,e,actor,sceneState,false,p);
        assert.equal(rig.contactSoles.length,2,id);
        for(const node of rig.nodes.values())assert.ok(Math.abs(node.quaternion.length()-1)<1e-6,id+' '+node.name);
        assert.ok([soleL.value,soleR.value,slope.value,ore.value].every(v=>v.toArray().every(Number.isFinite)),id);
        assert.ok(ore.value.w>.7&&slope.value.x>0&&slope.value.y<0,id);
        if(moving)bestLift=Math.min(bestLift,soleL.value.z,soleR.value.z);
        else{
          assert.ok(soleL.value.x>soleR.value.x,id);
          assert.ok(Math.max(soleL.value.z,soleR.value.z)>.6,id);
        }
      }
    }
    assert.ok(bestLift<.8,id+' boot pressure should release on lift');
    for(const low of [true,false]){
      context.CORIUM_VIEW.quality=low?'low':'high';
      context.groundActor(row,{...e,preview:!low},actor,sceneState,false,{});
      assert.equal(ore.value.w+soleL.value.z+soleR.value.z+slope.value.length(),0);
    }
  }
});
