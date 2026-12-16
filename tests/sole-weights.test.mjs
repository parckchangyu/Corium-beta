import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectGlb} from '../tools/art/elite-glb-registry.mjs';
import {isolateFootWeights} from '../dist/territos/v17/elite-performance.js';

function skin(id){
 const bytes=readFileSync('source-assets/three/roster-v4/'+id+'.glb');
 const {json}=inspectGlb(bytes),mesh=json.meshes[0].primitives[0];
 const bin=bytes.byteOffset+28+bytes.readUInt32LE(12);
 function attribute(index){
   const a=json.accessors[index],view=json.bufferViews[a.bufferView];
   const Type=a.componentType===5123?Uint16Array:Float32Array;
   const size={SCALAR:1,VEC3:3,VEC4:4}[a.type];
   const array=new Type(bytes.buffer,bin+(view.byteOffset||0)+(a.byteOffset||0),size*a.count);
   return {array,count:a.count,getX:i=>array[3*i],getY:i=>array[3*i+1],getZ:i=>array[3*i+2]};
 }
 const [position,skinWeight,skinIndex]=['POSITION','WEIGHTS_0','JOINTS_0'].map(k=>attribute(mesh.attributes[k]));
 return {index:attribute(mesh.indices),attributes:{position,skinWeight,skinIndex}};
}

test('feet shed hand and pelvis weights while adjacent props and low hems keep their skin',()=>{
 for(const id of ['U15','A09','A20']){
   const g=skin(id),{position:p,skinIndex:j,skinWeight:w}=g.attributes;
   const indices=j.array.slice(),weights=w.array.slice();
   isolateFootWeights(g);
   let soles=0,adjacent=0;
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i);
     if(y<.03&&(id==='A20'||(id==='U15'?x>0:x<0))){
       let support=0;
       for(let k=4*i;k<4*i+4;k++)if(j.array[k]===(x<0?11:14))support+=w.array[k];
       assert.ok(support>.995,id+' sole '+i);
       soles++;
     }
     if(id==='U15'?x>.22&&y<.32:Math.abs(x)<.04&&y<.125){
       for(let k=4*i;k<4*i+4;k++){
         assert.equal(j.array[k],indices[k],id+' adjacent joint '+i);
         assert.equal(w.array[k],weights[k],id+' adjacent weight '+i);
       }
       adjacent++;
     }
   }
   assert.ok(soles>=100&&adjacent>=15,id);
 }
});

test('A17 front sash follows both thighs and leaves the boots and outer silhouette intact',()=>{
 const g=skin('A17'),{position:p,skinIndex:j,skinWeight:w}=g.attributes;
 const base=skin('A17');
 isolateFootWeights(base);
 const indices=base.attributes.skinIndex.array,weights=base.attributes.skinWeight.array;
 isolateFootWeights(g,'A17');
 let hem=0;
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(y<.115||y>.446||x<-.064||x>.109||z<-.068){
     for(let k=i*4;k<i*4+4;k++){
       assert.equal(j.array[k],indices[k]);
       assert.equal(w.array[k],weights[k]);
     }
   }else if(y<.28&&y>.15&&x>-.034&&x<.076&&z>-.024){
     const weights=new Map();
     for(let k=i*4;k<i*4+4;k++)weights.set(j.array[k],w.array[k]);
     assert.ok(weights.get(9)>.26&&weights.get(12)>.26);
     assert.ok(Math.abs([...weights.values()].reduce((sum,v)=>sum+v,0)-1)<1e-6);
     hem++;
   }
 }
 assert.ok(hem>10);
});
