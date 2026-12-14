// Export the precise field mesh. No second source model to keep in sync.
// node tools/monarch/export-squire.mjs THREE_PACKAGE_DIRECTORY OUTPUT.glb
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {makeSquire,poseSquire} from '../../dist/territos/v17/monarch-squire.js';
const [, ,vendor,output]=process.argv;
if(!vendor||!output)throw Error('Expected Three package directory and output.glb');
const read=file=>import(pathToFileURL(resolve(vendor,file)));
const T=await read('build/three.module.js');
const {GLTFExporter}=await read('examples/jsm/exporters/GLTFExporter.js');
globalThis.FileReader??=class {
  readAsArrayBuffer(blob){
    blob.arrayBuffer().then(buffer=>{this.result=buffer;this.onloadend?.()});
  }
};
const g=new T.Group(),body=new T.Group(),cargo=new T.Group();
g.add(body);body.add(cargo);g.name='T-monarch';g.userData.unitArt={id:g.name};
const row={g,body,cargo};
makeSquire(T,row,0);
const clips=[];
for(const [label,duration] of [['Idle',4],['Flight',3],['Mine',4],['Haul',3]]){
  const slots=new Map(),times=[];
  for(let i=0;i<=24*duration;i++){
    const t=i/24;
    times.push(t);
    const u={serial:0,side:0,carry:label==='Haul',mode:label==='Mine'?'mining':'to'};
    row.mineClock={cycles:t,contact:.64};
    poseSquire(row,u,{moving:label==='Flight'||!!u.carry},t,false);
    cargo.scale.setScalar(cargo.visible?1:.00001);
    g.traverse(node=>{
      for(const attr of ['position','quaternion','scale']){
        const key=node.name+'.'+attr;
        if(!slots.has(key))slots.set(key,[]);
        slots.get(key).push(...node[attr].toArray());
      }
    });
  }
  const tracks=[];
  for(const [key,values] of slots){
    const rotation=key.endsWith('quaternion'),stride=rotation?4:3;
    const Track=rotation?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
    if(!values.some((x,j)=>x!==values[j%stride])&&key!=='Hold.scale')continue;
    tracks.push(new Track(key,times,values).optimize());
  }
  clips.push(new T.AnimationClip(label,duration,tracks));
}
poseSquire(row,{side:0,carry:1},{},0,true);
const binary=await new GLTFExporter().parseAsync(g,{binary:true,animations:clips});
const {GLTFLoader}=await read('examples/jsm/loaders/GLTFLoader.js');
const copy=await new GLTFLoader().parseAsync(binary,'');
if(!copy.scene.getObjectByName('CrownSocket')||copy.animations.length!==4)throw Error('Incomplete squire');
const mixer=new T.AnimationMixer(copy.scene);
for(const clip of copy.animations){
  mixer.stopAllAction();mixer.clipAction(clip).play();mixer.setTime(.61);
  const box=new T.Box3().setFromObject(copy.scene,true);
  if(!(box.min.y>0&&box.max.y<1))throw Error(clip.name+' out of bounds');
}
await writeFile(output,new Uint8Array(binary));
console.log(g.userData.unitArt,copy.animations.map(c=>c.name),binary.byteLength);
