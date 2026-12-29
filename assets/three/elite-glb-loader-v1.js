import {secondary,shadeCloth} from './battle-life.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
import {isolateFootWeights} from './elite-performance.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
// Approved external miniature GLBs never show legacy geometry while loading; unconverted units retain their original art.
import {crewEntries,poseCrew,crewReaction} from './crew-motion.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
import {prepareFieldPose,finishFieldPose,createPack} from './field-action.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
import {loadMercerArt} from './mercer-glb-v1314.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
import {createUnitArt} from './unit-art-v1313.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
import {GLTFLoader} from './examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from './examples/jsm/utils/SkeletonUtils.js';
import {COMMON_CLIPS as CLIPS,selectEliteMotion} from './elite-motion-events.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
import {makePoseRig,applyPolishedPose} from './union-action-polish.js?rev=0bfef9b171f2fb9004995345729f8ab3af666382';
// One restrained enamel accent per approved ID. Only the cool, painted
// surfaces of the original diffuse map are tinted. Faces keep their albedo.
const trim=Object.freeze({
 U:[0x75b8fd,0x77c8ed,0x6c9acf,0x89a8cf,0x8bb6ec,0x6edbe0,0x98b9ef,0x90c1da,0x94e3ff,0x82aac9,0x91d9fa,0xbdbde6,0x82c6dd,0x8cb7d9,0x6eaede,0xa3cfe3,0x75dace,0x86a4de,0xc0d8f3,0x74c2d9],
 B:[0xff935c,0xe76d46,0xf4a551,0xe88256,0xdf774b,0xff6233,0xec705b,0xe5896b,0xffb471,0xce6043,0xff9862,0xe35a3b,0xf28e62,0xff6c47,0xe98448,0xff9555,0xf1ad66,0xe5906c,0xed6448,0xfbba70],
 A:[0x99ead1,0x77e8cd,0x92d5ad,0x6ed98d,0x8add93,0x8fc8df,0x8ad795,0xc0e799,0x56dfca,0x8fe1c6,0xcfe79c,0x78e9da,0x85cbb8,0x9ee6b3,0x78dbc2,0x68d4bb,0x7ddba6,0x8fdbc8,0x7bdaca,0xc4d99b],
 M:[0xcad7ff,0xb9d3ff,0xa9c0f1,0xc6d3e4,0xaabddd,0xcddfff,0xc2b4f9,0xbec8e8,0xbecbff,0xacc0e6,0xd2d6ef,0xadbbfb,0xc3ccff,0xdbdff8,0xc7bdf5,0xa4c6ef,0xd2d0fc,0xacc4ea,0xa5c9ec,0xd2c9fa]
});
function contactLight(axis,tint,unit,time,enabled){
  axis.w=0;
  if(!enabled)return;
  const hit=unit.lastHit??unit.impact,age=time-hit?.at;
  if(!(age>=0&&age<.205&&hit.loss>0)||hit.at<unit.entryAt)return;
  const dx=hit.sx-(hit.x??unit.x),dz=hit.sy-(hit.y??unit.y);
  const len=Math.hypot(dx,.24,dz);
  if(!Number.isFinite(len))return;
  let strength;
  switch(hit.result){
    case 'predicted':tint.setRGB(1,.22,.53);strength=.88;break;
    case 'intercept':tint.setRGB(.19,.62,1);strength=.36;break;
    case 'graze':tint.setRGB(1,.77,.17);strength=.31;break;
    case 'hit':tint.setRGB(1,.26,.14);strength=.55;break;
    default:return;
  }
  const t=age/(hit.result==='predicted'?.205:.143);
  if(t>=1)return;
  axis.set(dx/len,.24/len,dz/len,strength*(.62+.38*Math.min(1,hit.loss/40))*(1-t*t)**2);
}
function gradeInlay(level,promoted){
  return promoted?4:level>=30?3:level>=20?2:level>=10?1:0;
}
export function insignia(id){return trim[id[0]]?.[Number(id.slice(1))-1]}
const clipTime=(t,d)=>Math.min(Math.max(0,t),Math.max(0,d-.00001));
const safeId=id=>/^[UBA](0[1-9]|1[0-9]|20)$/.test(id);
export function prepareMiniatureMaterial(T,m){
 // Preserve the supplied texture and baked illumination. MeshBasic/unlit does not become PBR.
 if(m.isMeshStandardMaterial){m.roughness=.70;m.metalness=Math.min(m.metalness??0,.30);}
 for(const t of Object.values(m))if(t?.isTexture&&!t.isCompressedTexture){t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;}
 m.needsUpdate=true;
 return m;
}
export async function loadEliteArt(T,catalog,root=new URL('./',import.meta.url)){
 const r=await fetch(new URL('elite-glb-manifest.json',root),{cache:'no-cache'});
 if(!r.ok)throw Error('Elite manifest HTTP '+r.status);
 const manifest=await r.json(),known=new Set(catalog.units.map(u=>u.id));
 if(manifest.schema!==1||!['miniature-3.5','miniature-5'].includes(manifest.style)||!Array.isArray(manifest.models))throw Error('Elite manifest contract');
 const v4=manifest.style==='miniature-5';
 if(v4&&(known.size!==60||manifest.models.length!==60||new Set(manifest.models.map(m=>m.sha256)).size!==60))throw Error('Incomplete five-head roster');
 // V4 always supplies U01. Skip the superseded 1.6 MB GLB and its decoder.
 const base=v4?createUnitArt(T,catalog):await loadMercerArt(T,catalog,root);
 const entries=new Map(),records=new Map(),oldInfo=new Map(v4?[]:base.info().map(x=>[x.id,x]));let ended=false;
 const crews=crewEntries(manifest,catalog);
 const royal=manifest.monarch||[],royalUnits=catalog.monarch||[];
 if(royal.length||(v4&&royalUnits.length)){
   if(!v4||royal.length!==20||royalUnits.length!==20||
      new Set([...manifest.models,...crews,...royal].map(m=>m.sha256)).size!==83)throw Error('Incomplete Monarch models');
   for(let i=0;i<20;i++){
     const id='M'+String(i+1).padStart(2,'0'),u=royalUnits[i],m=royal[i];
     if(u.id!==id||u.faction!=='monarch'||m.id!==id||m.provider!=='Higgsfield'||m.bones!==15)throw Error('Invalid Monarch ID '+id);
     oldInfo.set(id,{...u,revision:catalog.revision,signature:m.sha256.slice(0,16),triangles:m.triangles});
   }
 }
 for(const m of [...manifest.models,...crews,...royal]){
   if((!crews.includes(m)&&!royal.includes(m)&&(!safeId(m.id)||!known.has(m.id)))||entries.has(m.id)||m.file!=='elites/'+m.id+'.glb'||!/^[a-f0-9]{64}$/.test(m.sha256)||!Number.isFinite(m.height)||!CLIPS.every(n=>m.clips.includes(n)))throw Error('Elite entry '+m.id);
   if(v4&&(m.style!==manifest.style||m.bones!==15))throw Error('Mismatched V4 model '+m.id);
   entries.set(m.id,m);
 }
 // Never retain a child frame's fetch promises in the persistent player.
 const bytesCache=globalThis.coriumModelDownloads??=new Map();
 const recent300=globalThis.coriumCompletedModels300??=new Set();
 const phone=(globalThis.navigator?.maxTouchPoints||0)>0;
 const mobileLimit=phone?20:36;
 function trimRoster(records,limit,release){
  let count=records.size;
  for(const [id,rec] of records){
    if(count<=limit)break;
    if(rec.users||rec.status!=='ready'||!rec.asset||rec.pinned)continue;
    records.delete(id);count--;
    release(rec.asset);rec.asset=rec.motions=null;
  }
}
 function keepBytes(cache,done,key,limit){
  // Only completed entries may leave the window. Other readers still
  // hold the same promise and can finish parsing without re-downloading.
  done.delete(key);done.add(key);
  while(done.size>limit){
    const old=done.values().next().value;
    done.delete(old);cache.delete(old);
  }
}
 function touch300(id,rec){
   records.delete(id);records.set(id,rec);
 }
 function trim300(){trimRoster(records,mobileLimit,releaseAsset)}
 function release300(row){
   if(!row.template300)return;
   row.template300.users--;row.template300=null;
   if(!ended)trim300();
 }
 const geometry=new T.PlaneGeometry(.80,.80);geometry.rotateX(-Math.PI/2);
 // Project the existing contact plane onto the fixed key-light axis.
 // One shared draw, independent of model heading, with a short soft penumbra.
 const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
   uniforms:{soleL:{value:new T.Vector3()},soleR:{value:new T.Vector3()},slope:{value:new T.Vector2()}},
   vertexShader:`varying vec2 q,solePos;uniform vec2 slope;
     void main(){
       solePos=position.xz;
       vec3 delta=mat3(modelMatrix)*position;
       q=delta.xz/max(.0001,length(modelMatrix[0].xyz));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,dot(slope,solePos),0.),1.);
     }`,
   fragmentShader:`varying vec2 q,solePos;uniform vec3 soleL,soleR;
     float underBoot(vec3 p){
       vec2 d=(solePos-p.xy)*vec2(1.,.72);
       return p.z*(1.-smoothstep(.016,.114,length(d)));
     }
     void main(){
       float contact=1.-smoothstep(.046,.279,length(q));
       vec2 a=vec2(dot(q,vec2(.989,-.148))-.086,dot(q,vec2(.148,.989)));
       float penumbra=1.-smoothstep(.12,1.,length(a/vec2(.293,.199)));
       float weight=max(underBoot(soleL),underBoot(soleR));
       gl_FragColor=vec4(.025,.033,.045,.232*contact+.137*penumbra+.34*weight);
     }`});
 function releaseAsset(a,close=true){
   const geos=new Set(),mats=new Set(),tex=new Set(),skins=new Set();
   a.scene.traverse(x=>{if(x.isMesh){geos.add(x.geometry);for(const m of Array.isArray(x.material)?x.material:[x.material]){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)tex.add(v);}if(x.isSkinnedMesh)skins.add(x.skeleton);}});
   for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of tex){t.dispose();if(close)t.source?.data?.close?.();}for(const s of skins)s.dispose();
 }
 function request(id){
   const spec=entries.get(id);if(!spec)return Promise.resolve(null);
   if(records.has(id)){
     const cached=records.get(id);
     if(cached.status!=='failed'){touch300(id,cached);return cached.promise}
     records.delete(id);
   }
   const rec={status:'loading',asset:null,error:null,users:0};records.set(id,rec);
   rec.promise=(async()=>{
     const url=new URL(spec.file,root);url.searchParams.set('sha',spec.sha256);
     const parentCopy=globalThis.frameElement&&globalThis.parent.coriumModelDownloads?.get(url.href);
     if(!parentCopy&&!bytesCache.has(url.href))bytesCache.set(url.href,(async()=>{const res=await fetch(url,{cache:'force-cache'});if(!res.ok)throw Error('GLB HTTP '+res.status);const b=await res.arrayBuffer();const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');if(h!==spec.sha256)throw Error('GLB SHA mismatch');return b;})().catch(e=>{bytesCache.delete(url.href);throw e;}));
     const shared=await (parentCopy||bytesCache.get(url.href));
     if(ended)return null;
     if(!parentCopy)keepBytes(bytesCache,recent300,url.href,phone?12:24);
     // The skill book is a different JS realm. GLTFLoader checks instanceof
     // ArrayBuffer, so parent-realm buffers must be copied into this realm.
     const bytes=shared instanceof ArrayBuffer?shared.slice(0):new Uint8Array(shared).slice().buffer;
     const a=await new GLTFLoader().parseAsync(bytes,new URL('./',url).href);
     try{
       const meshes=[],motions=new Map(a.animations.map(c=>[c.name,c]));
       a.scene.traverse(x=>{if(x.isMesh){for(const m of Array.isArray(x.material)?x.material:[x.material])prepareMiniatureMaterial(T,m);if(x.isSkinnedMesh){meshes.push(x);x.frustumCulled=false;}}});
       if(!meshes.length||!a.scene.getObjectByName(spec.headBone)||CLIPS.some(n=>!motions.has(n)||motions.get(n).duration<=0))throw Error('Rig/clip mismatch '+id);
       a.scene.updateMatrixWorld(true);const b=new T.Box3().setFromObject(a.scene,true),size=b.getSize(new T.Vector3());
       if(!Number.isFinite(size.y)||Math.abs(b.min.y)>.04||Math.abs(size.y-spec.height)>.04)throw Error('Normalized bounds '+id);
       if(v4)for(const g of new Set(meshes.map(m=>m.geometry)))isolateFootWeights(g,id);
       if(ended){releaseAsset(a);return null;}rec.asset=a;rec.motions=motions;rec.status='ready';touch300(id,rec);
       // A just-resolved model is still needed by pending row promotions.
       rec.pinned=true;
       setTimeout(()=>{rec.pinned=false;if(!ended)trim300()},0);
       return rec;
     }catch(e){releaseAsset(a);throw e;}
   })().catch(e=>{rec.status='failed';rec.error=String(e.message||e);console.error('[CORIUM elite]',id,rec.error);return null;});
   return rec.promise;
 }
 function meta(id){const old=oldInfo.get(id)??base.info(id)[0],m=entries.get(id);return {...old,signature:m.sha256.slice(0,16),sourceSha256:m.sha256,triangles:m.triangles,bones:m.bones,clips:m.clips,sculpt:(m.provider==='Higgsfield'?'higgsfield-':'artlist-')+manifest.style,anatomy:null,external:true,modelStatus:records.get(id)?.status??'unloaded'};}
 function promote(row,id,rec){
   if(ended||row._retired||!rec?.asset||row.external)return;
   const scene=cloneSkeleton(rec.asset.scene),head=scene.getObjectByName(entries.get(id).headBone);
   const skins=[];scene.traverse(x=>{if(x.isSkinnedMesh){skins.push(x.skeleton);x.frustumCulled=false;}});
   if(!head||!skins.length)return;
   touch300(id,rec);row.template300=rec;rec.users++;
   base.disposeRow?.(row);row.mercer=null;
   for(const child of [...row.body.children])if(child!==row.cargo)row.body.remove(child);
   row.body.scale.set(1,1,1);row.body.add(scene);row.head=head;
   const shadow=new T.Mesh(geometry,row.art.trooper?shadowMat:shadowMat.clone());shadow.position.y=.012;shadow.renderOrder=1;row.g.add(shadow);
   // A screen-door fade keeps the low-resolution depth buffer accurate.
   // Compile it with the rig so the first elimination has no shader stall.
   // Never edit the cached GLB material or another deployment's uniforms.
   const ore={value:new T.Vector4(0,0,0,0)},dissolve={value:0},bounce={value:new T.Vector3()},drift={value:new T.Vector2()},materials=new Map();
   const enamel={value:new T.Color(insignia(id)??0xffffff)};
   const inlay={value:0};
   const contactAxis={value:new T.Vector4(0,0,0,0)},contactTint={value:new T.Color()};
   const enamelBand={value:({수호:.62,돌격:.54,저격:.75,화력:.51,제어:.68,지원:.73})[row.art.u.role]??.6};
   function owned(src){
     if(materials.has(src))return materials.get(src);
     const m=src.clone();
     m.onBeforeCompile=shader=>{
       shadeCloth(shader,drift);
       shader.uniforms.ore=ore;
       shader.uniforms.contactAxis=contactAxis;
       shader.uniforms.contactTint=contactTint;
       shader.uniforms.groundBounce=bounce;
       shader.uniforms.enamel=enamel;
       shader.uniforms.enamelBand=enamelBand;shader.uniforms.inlay=inlay;
       shader.vertexShader='varying float armourLight;uniform vec4 contactAxis,ore;varying float veinGlow,groundMask,crHeight;\n'+shader.vertexShader.replace(
         '#include <project_vertex>',
         `crHeight=position.y;groundMask=1.-smoothstep(.04,.48,transformed.y);
          veinGlow=0.;
          armourLight=0.;
          if(contactAxis.w>0.){
            #if defined(STANDARD) || defined(LAMBERT) || defined(PHONG)
              float alignment=dot(normalize(transformedNormal),mat3(viewMatrix)*contactAxis.xyz);
            #else
              float alignment=dot(normalize(mat3(modelMatrix)*normal),contactAxis.xyz);
            #endif
            armourLight=contactAxis.w*smoothstep(-.15,.68,alignment);
          }
          if(ore.w>0.){
            #if defined(STANDARD) || defined(LAMBERT) || defined(PHONG)
              float faced=dot(normalize(transformedNormal),mat3(viewMatrix)*ore.xyz);
            #else
              float faced=dot(normalize(mat3(modelMatrix)*normal),ore.xyz);
            #endif
            veinGlow=ore.w*max(0.,faced)*(.24+.76*(1.-smoothstep(.08,.92,transformed.y)));
          }
          #include <project_vertex>`);
       shader.fragmentShader='varying float armourLight;uniform vec3 contactTint;varying float veinGlow;uniform vec3 groundBounce,enamel;uniform float enamelBand,inlay;\nvarying float groundMask,crHeight;\n'+shader.fragmentShader.replace(
         '#include <color_fragment>',
         `#include <color_fragment>
          diffuseColor.rgb*=vec3(1.)+groundMask*groundBounce;
          vec3 originalPigment=diffuseColor.rgb;
          float panel=1.-smoothstep(.012,.108,abs(crHeight-enamelBand));
          float cool=max(originalPigment.g,originalPigment.b)-originalPigment.r;
          float mask=smoothstep(-.026,.022,cool)*smoothstep(.012,.18,max(originalPigment.g,originalPigment.b));
          float enamelValue=dot(originalPigment,vec3(.26,.60,.14));
          diffuseColor.rgb+=enamel*mask*(.026+.22*enamelValue)*(.42+panel);
          // Narrow rim at the armour seam, never a flat horizontal stripe.
          diffuseColor.rgb+=enamel*mask*smoothstep(.62,.98,panel)*.042;
          if(inlay>.5){
            float seam=crHeight-enamelBand;
            float line=abs(seam);
            if(inlay>1.5)line=min(line,abs(seam-.046));
            if(inlay>2.5)line=min(line,abs(seam+.046));
            float stitch=1.-smoothstep(.009,.017,line);
            vec3 thread=inlay>3.5?vec3(1.26,.76,.21):vec3(.18)+enamel*.94;
            diffuseColor.rgb=mix(diffuseColor.rgb,thread,mask*stitch*.69);
          }
          diffuseColor.rgb+=contactTint*armourLight*(.23+.55*mask+.22*panel);
          diffuseColor.rgb+=veinGlow*(vec3(.077,.025,.158)+vec3(.31,.09,.46)*originalPigment);`);
       shader.uniforms.collapseFade=dissolve;
       shader.fragmentShader='uniform float collapseFade;\n'+shader.fragmentShader.replace(
         '#include <alphatest_fragment>',
         `#include <alphatest_fragment>
          if(collapseFade>0.0){
            vec2 cell=floor(gl_FragCoord.xy);
            float threshold=fract(52.982 * fract(dot(cell,vec2(.06711056,.00583715))));
            if(threshold<collapseFade)discard;
          }`);
     };
     materials.set(src,m);
     return m;
   }
   if(!row.art.trooper)scene.traverse(x=>{
     if(x.isMesh)x.material=Array.isArray(x.material)?x.material.map(owned):owned(x.material);
   });
   row.external={scene,skins,shadow,dissolve,bounce,ore,drift,materials,inlay,contactAxis,contactTint,mixer:new T.AnimationMixer(scene),motions:rec.motions,durations:Object.fromEntries([...rec.motions].map(([name,c])=>[name,c.duration])),name:null};
   row.external.polish=makePoseRig(T,scene,rec.motions,id);
   row.g.userData.unitArt=meta(id);
 }
 function instantiate(id,side=0){
   const row=base.instantiate(id,side);if(!entries.has(id)){createPack(T,row);return row}
   // Hide the entire placeholder before it can be attached to a rendered scene.
   // Keep the actor root (and its tactical pose) alive so deployment is unchanged.
   row.g.visible=false;row.awaitingExternal=true;
   row.g.userData.unitArt={...row.g.userData.unitArt,requestedExternal:true,modelStatus:'loading'};
   const rec=records.get(id);
   if(rec?.status==='ready')promote(row,id,rec);
   else request(id).then(x=>{if(row._retired||ended)return;if(x)promote(row,id,x);else row.g.userData.unitArt.modelStatus='failed';});
   return row;
 }
 function pose(row,name,t){
   if(!row.external)return base.pose?.(row,name,t);
   const x=row.external,c=x.motions.get(name);if(!c)throw Error('Missing elite motion '+name);
   if(x.name!==name){x.mixer.stopAllAction();x.mixer.clipAction(c).reset().setLoop(T.LoopOnce,1).play();x.name=name;}
   x.mixer.setTime(clipTime(t,c.duration));row.g.userData.unitArt.motion=name;
 }
 // Promotion uses the authored texture as a mask. Clone materials per
 // instance so a matching opponent and the shared asset stay untouched.
 function dressUniform(row,id){
   const colors={U:0x55caff,B:0xff593c,A:0x51e0aa,M:0xb0bfff};
   const accent=new T.Color(insignia(id)??colors[id[0]]);
   const materials=row.external.regalia=new Map();
   const decorate=source=>{
     if(materials.has(source))return materials.get(source);
     const m=source.clone();
     m.customProgramCacheKey=()=> 'corium-promotion-fade-v1';
     m.onBeforeCompile=shader=>{
       source.onBeforeCompile(shader);
       shader.uniforms.houseColor={value:accent};
       shader.fragmentShader='uniform vec3 houseColor;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
         #include <map_fragment>
         vec3 cloth=diffuseColor.rgb;
         float lightness=dot(cloth,vec3(0.213,0.715,0.072));
         float chroma=max(max(cloth.r,cloth.g),cloth.b)-min(min(cloth.r,cloth.g),cloth.b);
         float metal=(1.-smoothstep(.12,.46,chroma/max(.04,lightness)))*smoothstep(.06,.34,lightness);
         vec3 gilt=vec3(1.49,.88,.29)*lightness;
         vec3 enamel=cloth*(vec3(.56)+houseColor*1.65);
         // Keep warm skin tones and the darkest ink lines intact.
         float warm=smoothstep(.02,.18,cloth.r-cloth.b);
         vec3 dye=mix(cloth,enamel,(1.-warm)*smoothstep(.008,.09,chroma)*.78);
         float braid=1.-smoothstep(.007,.029,abs(crHeight-enamelBand));
         vec3 rankTrim=mix(gilt,vec3(1.14,.67,.19),.54);
         diffuseColor.rgb=mix(mix(dye,gilt,metal*.93),rankTrim,braid*metal*.9);
       `);
     };
     materials.set(source,m);
     return m;
   };
   row.external.scene.traverse(mesh=>{
     if(mesh.isMesh)mesh.material=Array.isArray(mesh.material)?mesh.material.map(decorate):decorate(mesh.material);
   });
 }
 function animate(row,u,p,time,reduced,showcase,battle,terminal=null){
   if(!row.external){
     if(row.awaitingExternal){row.g.visible=false;return;}
     prepareFieldPose(row);
     const reaction=row.art.trooper&&crewReaction(u,time,reduced);
     const actor=reaction&&u.mode==='mining'?{...u,mode:'to'}:u;
     base.animate(row,actor,p,time,reduced,showcase,battle);
     finishFieldPose(row,actor,p,time,battle,{reduced,showcase,terminal});
     if(reaction){
       row.g.userData.unitArt.motion=reaction.name;
       if(reaction.name==='heal')row.head.rotation.x-=.18*Math.sin(Math.PI*reaction.progress);
     }
     return;
   }
   row.body.position.set(0,0,0);row.body.rotation.set(0,0,0);
   if(row.art.trooper){
     poseCrew(row,u,p,time,reduced,terminal,pose,row.mineClock);
     row.outline.visible=!terminal&&!showcase;
     row.awaitingExternal=false;row.g.visible=true;
     return;
   }
   contactLight(row.external.contactAxis.value,row.external.contactTint.value,u,time,
     !reduced&&!showcase&&(p.field||terminal?.name==='death')&&battle?.phase==='action'&&globalThis.CORIUM_VIEW?.particles!==false);
   row.external.inlay.value=gradeInlay(u.uniformLevel,u.promoted);
   if(u.promoted&&!row.external.regalia)dressUniform(row,u.id);
   const drift=row.external.drift.value;
   if(reduced||showcase||terminal||!p.field)drift.set(0,0);
   else drift.set(...secondary(u.id,p,time,row.g.rotation.y,((battle?.boardSize??8)-1)/2));
   const motion=selectEliteMotion(u,p,time,battle,row.external.durations,{reduced,showcase,terminal});
   const age=terminal?.name==='death'&&!reduced?time-terminal.at:0;
   const out=Math.min(1,Math.max(0,(age-.84)/.34));
   row.external.dissolve.value=out*out*(3-2*out);
   if(!applyPolishedPose(T,row,u,p,time,battle,motion,{reduced,showcase,terminal}))pose(row,motion.name,motion.time);row.cargo.visible=!terminal&&!!u.carry;row.outline.visible=!terminal&&!showcase;
   if(out>0)row.external.shadow.scale.multiplyScalar(1-row.external.dissolve.value);
   // Reveal only after the approved mesh has its current authoritative pose.
   row.awaitingExternal=false;row.g.visible=true;
 }
 function disposeRow(row){
   row._retired=true;release300(row);if(!row.external)return base.disposeRow?.(row);
   row.external.regalia?.forEach(material=>material.dispose());
   const x=row.external;x.mixer.stopAllAction();x.mixer.uncacheRoot(x.scene);for(const s of new Set(x.skins))s.dispose();
   for(const material of x.materials.values())material.dispose();
   if(x.shadow.material!==shadowMat)x.shadow.material.dispose();
   x.shadow.removeFromParent();row.external=null;
 }
 function dispose(){ended=true;warmQueue.clear();bytesCache.clear();recent300.clear();
   globalThis.document?.removeEventListener?.('visibilitychange',drainWarm);for(const r of records.values())if(r.asset)releaseAsset(r.asset);records.clear();geometry.dispose();shadowMat.dispose();base.dispose();}
 function info(){return [...(v4?base.info():[]),...oldInfo.values()].map(a=>entries.has(a.id)&&records.get(a.id)?.status==='ready'?meta(a.id):entries.has(a.id)?{...a,requestedExternal:true,modelStatus:records.get(a.id)?.status??'unloaded'}:a);}
 // Warm the opening hand and the remaining squad without blocking the game loop.
 // Two background requests at a time; explicitly deployed units still get immediate priority.
 let warming=0;const warmQueue=new Set();
 function drainWarm(){
   if(globalThis.document?.hidden)return;
   const link=globalThis.navigator?.connection;
   const slots=link?.saveData||['2g','slow-2g','3g'].includes(link?.effectiveType)?1:2;
   while(!ended&&warming<slots&&warmQueue.size){
     const id=warmQueue.values().next().value;warmQueue.delete(id);
     if(!entries.has(id)||records.has(id))continue;
     warming++;request(id).finally(()=>{warming--;drainWarm()});
   }
 }
 globalThis.document?.addEventListener?.('visibilitychange',drainWarm);
 function prefetch(ids){
   for(const id of ids||[])if(entries.has(id)&&!records.has(id))warmQueue.add(id);
   drainWarm();
 }
 function freeGpu300(){
   for(const rec of records.values())if(rec.asset)releaseAsset(rec.asset,false);
   geometry.dispose();shadowMat.dispose();
   // V4 generates the shared selection rings and pack meshes on demand.
   // Their buffers also carry callbacks to the previous WebGL renderer.
   if(v4)base.dispose();
 }
 return {...base,freeGpu300,hasModel:id=>entries.has(id),instantiate,animate,pose,disposeRow,dispose,info,prefetch,whenReady:request,externalEntries:()=>[...entries.values()],externalStatus:()=>Object.fromEntries([...entries].map(([id])=>[id,{status:records.get(id)?.status??'unloaded',error:records.get(id)?.error??null}]))};
}
