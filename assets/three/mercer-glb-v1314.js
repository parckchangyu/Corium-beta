// CORIUM: approved U01 face-detail GLB pilot, presentation only.
import {createUnitArt as createLegacyUnitArt} from './unit-art-v1313.js?rev=7bf57e0faff23a0a37768008b6607f2c919a7e7e';
import {GLTFLoader} from './examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from './examples/jsm/utils/SkeletonUtils.js';
const SIGNATURE='cac8e01ca31020bd', SHA='cac8e01ca31020bdd33b852cf6199a493390ad72faf07a2ffb04790bfbedf17d';
const FILE='U01-mercer-face-detail.glb';
const clips=['idle','walk','attack','guard','hit','dodge'];
const bounded=(x,n)=>Math.min(Math.max(0,x),Math.max(0,n-0.00001));
async function verifiedBytes(url){
  const response=await fetch(url,{cache:'force-cache'});
  if(!response.ok)throw Error('Mercer GLB HTTP '+response.status);
  const bytes=await response.arrayBuffer();
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')!==SHA)throw Error('Mercer GLB digest mismatch');
  return bytes;
}

export async function loadMercerArt(T,catalog,root=new URL('./',import.meta.url)){
  const legacy=createLegacyUnitArt(T,catalog);
  const url=new URL(FILE,root);url.searchParams.set('sha',SHA);
  // Same-origin skill frames reuse the parent download. GPU objects stay in their renderer.
  const host=window.frameElement ? window.parent : window;
  const cache=host.coriumModelDownloads ??= new Map();
  if(!cache.has(url.href))cache.set(url.href,verifiedBytes(url).catch(error=>{
    cache.delete(url.href);
    throw error;
  }));
  const shared=await cache.get(url.href);
  const bytes=shared instanceof ArrayBuffer ? shared : new Uint8Array(shared).slice().buffer;
  const gltf=await new GLTFLoader().parseAsync(bytes,new URL('./',url).href);
  const motions=new Map(gltf.animations.map(c=>[c.name,c]));
  const meshes=[];gltf.scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});
  if(meshes.length!==1||meshes[0].skeleton.bones.length!==6||clips.some(c=>!motions.has(c))||motions.size!==6)throw Error('Mercer rig contract');
  const source=meshes[0],triangles=(source.geometry.index?.count||source.geometry.attributes.position.count)/3;
  if(triangles!==18718)throw Error('Mercer topology');
  gltf.scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(gltf.scene,true),height=bounds.max.y-bounds.min.y;
  if(Math.abs(bounds.min.y)>.015||Math.abs(height-1.05)>.02)throw Error('Mercer scale '+height);
  const map=source.material.map;if(!map||map.image.width!==1024||map.image.height!==1024)throw Error('Mercer face texture');
  map.magFilter=T.NearestFilter;map.minFilter=T.NearestFilter;map.generateMipmaps=false;map.anisotropy=1;map.needsUpdate=true;
  source.material.toneMapped=false;source.frustumCulled=false;
  const meta={signature:SIGNATURE,triangles,sculpt:'approved-glb-mercer-face-detail',sourceSha256:SHA,bones:6,clips:clips.slice(),texture:[1024,1024],height};
  const mercerInfo=()=>{const old=legacy.info().find(x=>x.id==='U01');const {anatomy,...rest}=old;return {...rest,...meta,anatomy:null}};
  function instantiate(id,side=0){
    const row=legacy.instantiate(id,side);if(id!=='U01')return row;
    // Keep existing side ring and cargo; remove procedural geometry only.
    for(const child of [...row.body.children])if(child!==row.cargo)row.body.remove(child);
    row.body.scale.set(1,1,1);
    const scene=cloneSkeleton(gltf.scene);row.body.add(scene);
    let mesh;scene.traverse(o=>{if(o.isSkinnedMesh){mesh=o;o.frustumCulled=false;}});
    if(!mesh||mesh.skeleton===source.skeleton)throw Error('Mercer cloned skeleton');
    row.head=mesh.skeleton.bones.find(b=>b.name==='head');
    row.g.userData.unitArt={...row.g.userData.unitArt,...meta};
    // No clock integration into gameplay. Sample the visual clip at authoritative elapsed time.
    row.mercer={mesh,mixer:new T.AnimationMixer(scene),scene,clip:null,action:null};
    row.art={...row.art,triangles,signature:SIGNATURE,sculpt:meta.sculpt};
    return row;
  }
  function pose(row,name,t){
    const m=row.mercer,c=motions.get(name);
    if(!c)throw Error('Mercer clip '+name);
    if(m.clip!==name){m.mixer.stopAllAction();m.action=m.mixer.clipAction(c);m.action.reset().setLoop(T.LoopRepeat,Infinity).play();m.clip=name}
    m.mixer.setTime(bounded(t,c.duration));row.g.userData.unitArt.motion=name;
  }
  function animate(row,u,p,time,reduced,showcase,battle){
    if(!row.mercer)return legacy.animate(row,u,p,time,reduced,showcase);
    row.body.position.set(0,0,0);row.body.rotation.set(0,0,0);
    const strike=time-(u.strike?.at??-Infinity),hit=time-(u.impact?.at??-Infinity);
    const guard=battle?.phase==='action'&&u.commands?.[u.actionIndex]==='guard'&&!showcase;
    const release=u.deployment==null?null:battle?.skillCues?.findLast(cue=>
      cue.effect==='evade'&&cue.phase==='release'&&cue.caster===u.deployment&&cue.side===u.side);
    const evade=time-(release?.at??-Infinity);
    let name='idle',t=time;
    if(!reduced){
      if(evade>=0&&evade<.36){name='dodge';t=evade}
      else if(hit>=0&&hit<.22){name='hit';t=hit}
      else if(strike>=0&&strike<.38){name='attack';t=strike}
      else if(p.moving){name='walk';t=time%.60}
      else if(guard){name='guard';t=u.actionAt==null?.35:Math.max(0,battle.time-u.actionAt)}
      else t=time%2.4;
    }else t=0;
    pose(row,name,t);row.cargo.visible=!!u.carry;row.outline.visible=!showcase;
  }
  function disposeRow(row){if(!row.mercer)return;const m=row.mercer;m.mixer.stopAllAction();m.mixer.uncacheRoot(m.scene);m.mesh.skeleton.dispose()}
  function dispose(){legacy.dispose();source.geometry.dispose();source.material.dispose();map.dispose();map.source.data.close?.();source.skeleton.dispose()}
  return {...legacy,instantiate,animate,pose,disposeRow,dispose,info:()=>legacy.info().map(a=>a.id==='U01'?{...mercerInfo()}:a),mercer:meta};
}
