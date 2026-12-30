import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import {repairEliteSkin} from './elite-skin.mjs';

const root=process.env.CORIUM_PLAYER||'.';
const T=await import(pathToFileURL(join(root,'assets/three/three.module.min.js')));
const player=join(root,'unity-beta');
const {source,run}=JSON.parse(readFileSync(join(player,'revision.json')));
const original=join(player,'r-'+source+'-'+run,'StreamingAssets','Corium');
const shell=readFileSync(join(player,'index.html'),'utf8');
const rendered=join(player,shell.match(/streamingAssetsUrl:\s*['"](art-[a-f0-9]{12})['"]/)[1],'Corium');

function load(directory,id){
  const b=readFileSync(join(directory,id+'.glb')),s=b.readUInt32LE(12);
  const doc=JSON.parse(b.subarray(20,20+s)),prim=doc.meshes[0].primitives[0];
  const {POSITION,JOINTS_0,WEIGHTS_0}=prim.attributes;
  function read(key,size){
    const a=doc.accessors[key],view=doc.bufferViews[a.bufferView];
    const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
    return new Type(b.buffer,b.byteOffset+28+s+(view.byteOffset||0)+(a.byteOffset||0),a.count*size);
  }
  return {p:read(POSITION,3),indices:read(prim.indices,1),bind:read(doc.skins[0].inverseBindMatrices,16),
    joints:read(JOINTS_0,4),weights:read(WEIGHTS_0,4),nodes:doc.nodes};
}

// Local XYZ rotations in degrees, rounded from the actual Unity palette
// on the 1.5x stride (frame 23) and the first unprepared strike (frame 48).
// Deliberately omit rigid root movement, which cannot stretch an edge.
const poses={
  A09:[[1,2,0],[3,-5,-1],[-3,2,0],[-38,21,2],[26,-41,124],[51,25,-95],[-26,-11,-6],
    [65,35,8],[-65,-43,-26],[-74,4,3],[37,-9,7],[35,-2,-7],[19,-1,-11],[26,9,-5],[-31,-13,11]],
  B16:[[7,9,1],[14,34,1],[-18,-30,-1],[-3,-42,-5],[-72,-33,62],[8,-5,-1],[-54,-33,-18],
    [86,-71,-67],[-63,34,23],[-1,-6,-16],[20,-3,22],[-25,-5,-3],[-45,-16,0],[65,7,-29],[-25,-8,11]]
};
function peakStretch(mesh,skin,angles){
  const {p,indices,bind,nodes}=mesh,{joints,weights}=skin;
  const transforms=[],palette=angles.map((angle,i)=>{
    const rot=new T.Euler(...angle.map(x=>x*Math.PI/180));
    const local=new T.Matrix4().makeRotationFromEuler(rot).setPosition(...nodes[i+1].translation);
    const parent=nodes.findIndex(n=>n.children?.includes(i+1));
    transforms[i]=parent>0?local.premultiply(transforms[parent-1]):local;
    return transforms[i].clone().multiply(new T.Matrix4().fromArray(bind,i*16));
  });
  const result=new Float32Array(p.length),sum=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<p.length/3;i++){
    sum.set(0,0,0);
    for(let j=i*4;j<i*4+4;j++)if(weights[j])
      sum.addScaledVector(v.fromArray(p,3*i).applyMatrix4(palette[joints[j]]),weights[j]);
    sum.toArray(result,3*i);
  }
  const length=(x,a,b)=>Math.hypot(x[a]-x[b],x[a+1]-x[b+1],x[a+2]-x[b+2]);
  let worst=0;
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=3*indices[i+j],b=3*indices[i+(j+1)%3];
    worst=Math.max(worst,length(result,a,b)-length(p,a,b));
  }
  return worst;
}

for(const [id,angles] of Object.entries(poses))test(id+' separates weapon, clothing and leg motion without changing the rig',()=>{
  const a=load(original,id),b=load(rendered,id);
  const before=peakStretch(b,a,angles),after=peakStretch(b,b,angles);
  assert.ok(before>.24&&after<(id==='B16'?.075:.1)&&after<before*.4,id+' '+before+' to '+after);
  const saved=a.p.slice();
  repairEliteSkin(a.p,a.indices,a.bind,a.joints,a.weights,id);
  assert.deepEqual(a.p,saved);
  for(const key of ['indices','bind','joints','weights'])assert.deepEqual(a[key],b[key],id+' '+key);
});

test('all 80 shipped skins preserve the majority of authored weights and match across UV seams',()=>{
  for(const faction of 'UBAM')for(let i=1;i<=20;i++){
    const id=faction+String(i).padStart(2,'0'),a=load(original,id),b=load(rendered,id);
    const points=new Map();
    let changed=0;
    for(let k=0;k<a.p.length;k+=3){
      const token=a.p[k]+','+a.p[k+1]+','+a.p[k+2],index=k/3*4;
      const prev=points.get(token);
      points.set(token,index);
      let different=false;
      for(let j=0;j<4;j++){
        const h=index+j;
        if(a.joints[h]!==b.joints[h]||a.weights[h]!==b.weights[h])different=true;
        if(prev!==undefined&&(b.weights[h]!==b.weights[prev+j]||b.joints[h]!==b.joints[prev+j]))
          assert.fail(id+' split seam '+token);
      }
      if(different)changed++;
    }
    assert.ok(changed<a.p.length/3*.26,id+' changed '+changed);
  }
});
