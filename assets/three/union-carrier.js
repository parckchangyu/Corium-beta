// Owner-supplied static GLB. Uniform scale and rigid flight pose; preserve source textures.
import {GLTFLoader} from './examples/jsm/loaders/GLTFLoader.js';
export async function loadUnionCarrier(T,root){
 const response=await fetch(new URL('carrier-glb-manifest.json',root),{cache:'no-cache'});
 if(response.status===404)return null;
 if(!response.ok)throw Error('Carrier manifest HTTP '+response.status);
 const cfg=await response.json();
 if(cfg.schema!==1||!Array.isArray(cfg.models))throw Error('Carrier manifest schema');
 // An explicit empty registry selects the legacy carrier without a missing-file request.
 const spec=cfg.models.find(x=>x.id==='union');
 if(!spec)return null;
 if(spec.file!=='carriers/union.glb'||!/^[0-9a-f]{64}$/.test(spec.sha256)||!Number.isFinite(spec.yaw)||spec.length<2||spec.length>3.8)throw Error('Union carrier manifest');
 const rr=await fetch(new URL(spec.file+'?sha='+spec.sha256,root));
 if(!rr.ok)throw Error('Carrier GLB HTTP '+rr.status);
 const bytes=await rr.arrayBuffer(),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==spec.sha256||bytes.byteLength!==spec.bytes)throw Error('Union carrier hash/size mismatch');
 const gltf=await new GLTFLoader().parseAsync(bytes,root.href),oriented=new T.Group();
 oriented.add(gltf.scene);oriented.rotation.y=spec.yaw;oriented.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(oriented,true),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 if(!Number.isFinite(size.z)||size.z<=0||size.z<size.x)throw Error('Carrier longitudinal axis');
 const k=spec.length/size.z,scaled=new T.Group();scaled.add(oriented);scaled.scale.setScalar(k);scaled.position.copy(center).multiplyScalar(-k);
 const model=new T.Group();model.add(scaled);model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model,true),extent=bounds.getSize(new T.Vector3());
 let triangles=0,meshCount=0,hasBase=false;const geos=new Set(),mats=new Set(),textures=new Set();
 model.traverse(o=>{if(!o.isMesh)return;meshCount++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;geos.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);hasBase||=!!m.map;for(const t of Object.values(m))if(t?.isTexture)textures.add(t);for(const t of Object.values(m))if(t?.isTexture&&!t.isCompressedTexture){t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;}m.needsUpdate=true}
 });
 if(triangles!==spec.triangles||!hasBase||gltf.animations.length||meshCount!==1)throw Error('Unexpected Union carrier topology');
 const info={revision:'carrier-union-glb-v1',concept:'Union assault dropship',name:'UNION / ASSAULT CARRIER',sourceSha256:digest,external:true,triangles,meshes:meshCount,size:extent.toArray(),sourceFront:spec.sourceFront,front:'+Z',textureCount:textures.size,keyColor:'#59cce9',animation:'rigid-flight+dock+assault-drop'};
 return {bounds,info,instantiate(){const g=new T.Group();g.add(model.clone(true));g.name=info.name;g.userData.carrierArt=info.revision;g.userData.externalCarrier=true;g.userData.sourceSha256=digest;return g},
 dispose(){geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>{t.dispose();t.source?.data?.close?.()})}};
}
// Pure visual state; logical carrier transit remains 1.2 seconds.
export function unionFlight(e,side,p){
 const leg=e.state.voyages?.[side],age=leg?e.time-leg.at:Infinity;
 if(e.reduced)return {phase:'docked',lift:0,pitch:0,roll:0,thrust:0,settle:0};
 if(age>=0&&age<1.2){
  const t=age/1.2,w=Math.sin(Math.PI*t),sign=Math.sign(leg.delta)||1;
  return {phase:t<.20?'depart':t<.72?'transit':'brake',lift:.13*w,pitch:-.085*Math.sin(2*Math.PI*t),roll:-sign*.105*w,thrust:w,settle:0};
 }
 const z=age-1.2,settle=z>=0&&z<.42?Math.sin(Math.PI*z/.42)*Math.exp(-5*z):0;
 return {phase:settle>0?'settle':'docked',lift:-.055*settle,pitch:.035*settle,roll:0,thrust:0,settle};
}
