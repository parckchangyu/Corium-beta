import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,cpSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {installMap} from './map.mjs';
import {installCore} from './core.mjs';
import {installDock} from './dock.mjs';
import {installRender} from './render.mjs';

export async function installTroopers(output,{preview=false}={}){
  const asset=(file)=>join(output,file);
  const source=fileURLToPath(new URL('../../../../source-assets/three/squads/',import.meta.url));
  const file=asset('three-build.json');
  const metadata=JSON.parse(readFileSync(file));
  assert(!metadata.corps,'Do not double-patch the battle engine');
  const touched=new Set();
  const one=(s,a,b)=>{
    const i=s.indexOf(a);
    assert(i>=0&&s.indexOf(a,i+1)<0,'Missing or ambiguous squad adapter anchor '+String(a).slice(0,120));
    return s.slice(0,i)+b+s.slice(i+a.length);
  };
  function patch(path,adapt){
    const p=asset(path),s=readFileSync(p,'utf8'),next=adapt(s);
    assert.equal(typeof next,'string',path);
    if(next!==s){writeFileSync(p,next);touched.add(path)}
  }
  const {models}=JSON.parse(readFileSync(join(source,'manifest.json')));
  const ids=new Set(),shapes=new Set();
  for(const model of models){
    const {file,role,tier,faction,sha256,triangles}=model;
    assert(['union','black_comet','astra','monarch'].includes(faction));
    assert(['mining','guard','fire','rush','control','sniper','support'].includes(role));
    assert([1,2,3].includes(tier));
    assert.equal(file,[faction,role,tier].join('-')+'.glb');
    const buf=readFileSync(join(source,file));
    assert.equal(buf.toString('ascii',0,4),'glTF');
    assert.equal(createHash('sha256').update(buf).digest('hex'),sha256);
    assert(triangles>100&&triangles<=7000&&!ids.has(file));ids.add(file);
    if(!preview){
      assert(statSync(join(source,file.replace('.glb','.webp'))).size>120);
      assert(['beast','foot','hover','track','wheel'].includes(model.locomotion));
      // Reject a repainted, byte-identical body even when the embedded art differs.
      assert.equal(buf.readUInt32LE(8),buf.length,file);
      const end=20+buf.readUInt32LE(12);
      const gltf=JSON.parse(buf.toString('utf8',20,end));
      const part=gltf.meshes[0].primitives[0];
      assert(Number.isInteger(part.attributes.TEXCOORD_0)&&Number.isInteger(part.attributes.NORMAL),file);
      assert(gltf.materials[part.material].pbrMetallicRoughness.baseColorTexture,file);
      assert.equal(gltf.accessors[part.indices].count,triangles*3,file);
      const v=gltf.bufferViews[gltf.accessors[part.attributes.POSITION].bufferView];
      const base=end+8+(v.byteOffset||0);
      const shape=createHash('sha256').update(buf.subarray(base,base+v.byteLength)).digest('hex');
      assert(!shapes.has(shape),'Repeated troop body '+file);
      shapes.add(shape);
    }
  }
  if(!preview)assert.equal(ids.size,84,'Missing squad assets');
  await installMap(patch,one);
  await installCore(patch,one);
  await installDock(patch,one);
  await installRender(patch,one);
  cpSync(source,asset('assets/three/squads'),{recursive:true});
  for(const item of touched)if(/\.m?js$/.test(item))execFileSync(process.execPath,['--check',asset(item)],{stdio:'inherit'});
  metadata.corps={models:models.length,board:10,mines:3,roles:7,groupSizes:[3,2,1],eliteRevival:false};
  writeFileSync(file,JSON.stringify(metadata,null,2)+'\n');
  console.log('Squads installed',metadata.corps);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  await installTroopers(resolve(process.argv[2]),{preview:process.argv.includes('--preview')});
