// Run on the assembled BETA (including its actual pinned Three.js and Blender export).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const player=process.env.CORIUM_PLAYER;
const T=await import(pathToFileURL(join(player,'assets/three/three.module.min.js')));
const source=readFileSync(join(player,'territos/v17/three-renderer.js'),'utf8');
function block(begin,end){
  const a=source.indexOf(begin),b=source.indexOf(end,a);
  assert.ok(a>=0&&b>a,begin);
  return source.slice(a,b);
}
const decode=Function(block('function decode(buffer)','const fetchOk=')+';return decode')();
const bytes=readFileSync(join(player,'assets/three/coastal.bytes'));
const {groups}=decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));

test('coast · every authored exterior placement matches the full triangle raycast',()=>{
  const run=Function('T',`
    const TAU=Math.PI*2;
    ${block('const artRand=', 'function grassMaterial(')}
    ${block('function coastSampler(', 'function coastContact(')}
    function coastInstances(){}
    function grassMaterial(){}
    function coastTuftGeometry(){}
    return {coastSampler, coastExterior, coastRim};
  `)(T);
  const shell=[],all=[];
  for(const group of groups){
    const {name,positions,indices}=group;
    if(!/^(?:Sandstone |V013 shore blend|V010 rock kit )/.test(name))continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setIndex(new T.BufferAttribute(indices,1));
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
    all.push(mesh);
    if(!name.startsWith('V010 rock kit '))shell.push(mesh);
  }
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,4);
  const original=T.Ray.prototype.intersectTriangle;
  let comparisons=0,full=0,indexed=0,calls=0,rim=0;
  T.Ray.prototype.intersectTriangle=function(...args){comparisons++;return original.apply(this,args)};
  try{
    const sample=run.coastSampler(groups);
    function check(x,y,z,kit){
      calls++;if(!kit)rim++;
      ray.ray.origin.set(x,y,z);
      comparisons=0;
      const hit=ray.intersectObjects(kit?all:shell,false)[0];
      full+=comparisons;
      comparisons=0;
      const actual=sample(x,y,z,kit);
      indexed+=comparisons;
      if(hit)assert.deepEqual(actual,{y:hit.point.y,slope:Math.abs(hit.face.normal.y)});
      else assert.ok(!actual);
      return actual;
    }
    const i={ground:new T.Group()};
    run.coastExterior(i,check);run.coastRim(i,check);
    assert.equal(rim,68);
    assert.ok(i.exteriorDetails.length>20&&i.coastExteriorCount>0);
    assert.ok(indexed>0&&indexed<full/10);
    console.log({calls,full,indexed});
  }finally{T.Ray.prototype.intersectTriangle=original}
});

test('props · unchanged cover and mines survive a break, in-place edits, drops, and preview filters',()=>{
  let builds=0,mineBuilds=0,scatters=0,animated=0;
  const release=[];
  const draw=Function('T','mineModel','freeObject','coastScatter','coastProp','regional',`
    const materials=new Map(),coastPlan={},isCoast=s=>s===1,pos=()=>new T.Vector3(),artRand=null,ownMesh=null;
    function coastContact(){}
    ${block('function sameTiles(', 'function mineInfo(')}
    return props;
  `)(T,(g,e,p)=>{g.userData.mineTier=p.rich?'large':'small';mineBuilds++},
    g=>{release.push(g);g.removeFromParent()},()=>scatters++,()=>builds++,
    {obstacle(){builds++},animateProps(){animated++}});
  const i={props:new T.Group()},e={stage:1},s={mines:[[2,2],[5,5]],obstacles:[[1,3],[6,4]]};
  draw(i,e,s,0);
  const [a,b,c,d]=i.props.children;
  for(let n=0;n<180;n++)draw(i,e,s,n/60);
  assert.equal(scatters,1);
  s.obstacles.shift();draw(i,e,s,4);
  assert.deepEqual(release,[c]);
  assert.deepEqual(i.props.children,[a,b,d]);
  assert.equal(mineBuilds,2);assert.equal(builds,2);
  s.obstacles[0][0]=5;draw(i,e,s,5);
  assert.equal(release.at(-1),d);assert.equal(builds,3);
  s.mines.reverse();draw(i,e,s,6);
  assert.equal(mineBuilds,4);assert.equal(i.props.children[0].name,'mine:5,5');
  assert.equal(i.props.children[0].userData.mineTier,'large');
  const q={props:new T.Group(),region:true},quarry={stage:6};
  s.environment={rocks:[{x:2,y:2},{x:5,y:4},{x:4,y:1,hp:2}]};
  draw(q,quarry,s,7);assert.equal(q.props.children.length,4);
  const rock=q.props.children.at(-1);
  s.environment.rocks[2].hp=1;draw(q,quarry,s,8);
  assert.equal(q.props.children.at(-1),rock);
  s.environment.rocks.pop();draw(q,quarry,s,9);
  assert.equal(release.at(-1),rock);assert.equal(animated,3);
  const preview={props:new T.Group()};
  draw(preview,{stage:1,preview:true},{obstacles:[[0,0],[2,3],[6,5],[1,7]]},1);
  assert.deepEqual(preview.props.children.map(g=>g.name),['rock:2,3','rock:1,7']);
});
