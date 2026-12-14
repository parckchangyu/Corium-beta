// Elite dossier: actual field models, never a second character mesh.
import * as T from '../../assets/three/three.module.min.js';
import {loadEliteArt} from '../../assets/three/elite-glb-loader-v1.js?v=roster4';
const root=new URL('../../assets/three/',import.meta.url);
let current=null;
const tau=2*Math.PI,initial=.32;
function release(v){
 if(!v||v.closed)return;v.closed=true;
 cancelAnimationFrame(v.raf||0);v.observer?.disconnect();v.resize?.disconnect();
 if(v.row){v.art?.disposeRow(v.row);v.row.g.removeFromParent();v.row.g.traverse(o=>{if(o.userData.ownMaterial)o.material?.dispose();});}
 v.art?.dispose();v.renderer?.dispose();v.renderer?.forceContextLoss();
 v.canvas?.remove();if(current===v)current=null;
}
export function close(){release(current)}
export async function mount(host,id){
 close();
 if(!host?.isConnected||!/^[UBAM](0[1-9]|1[0-9]|20)$/.test(id))return;
 const v={host,id,closed:false,yaw:initial,auto:!globalThis.CORIUM_VIEW?.reduceMotion,last:0};current=v;
 const status=host.querySelector('[data-model-status]'),stage=host.querySelector('[data-model-stage]');
 const update=()=>{host.dataset.yaw=String(v.yaw);host.querySelector('[data-model-auto]')?.setAttribute('aria-pressed',String(v.auto));};
 v.observer=new MutationObserver(()=>{if(!host.isConnected||host.closest('#main')?.classList.contains('hide'))release(v)});
 v.observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 host.querySelector('[data-model-left]').onclick=()=>{v.auto=false;v.yaw-=Math.PI/4;update()};
 host.querySelector('[data-model-right]').onclick=()=>{v.auto=false;v.yaw+=Math.PI/4;update()};
 host.querySelector('[data-model-reset]').onclick=()=>{v.auto=false;v.yaw=0;update()};
 host.querySelector('[data-model-auto]').onclick=()=>{v.auto=!v.auto;update()};
 update();
 try{
  const res=await fetch(new URL('unit-art-v1313.json',root));if(!res.ok)throw Error('Catalog unavailable');
  const catalog=await res.json();
  if(!catalog.units.some(u=>u.id===id)){
    if(!v.closed){host.dataset.modelState='pending';status.textContent='모델 준비 중';
      if(id.startsWith('M')){status.textContent='기체 원화';
        const u=unitById(id);
        stage.querySelector('.eliteModelFallback').remove();
        host.querySelector('.eliteModelTools').hidden=true;
        host.querySelector('.eliteModelTop').lastElementChild.textContent='모나크 · 왕실 기계 기사단';
        const block=document.createElement('div');block.className='knightReview';
        const img=document.createElement('img');img.src=PortraitArt.url(id);img.alt='';
        const note=document.createElement('div');note.textContent=u.specialty;
        const text=document.createElement('p');text.textContent=u.tactics;
        block.append(img,note,text);stage.append(block,status);
      }}
    return;
  }
  if(v.closed)return;
  const art=await loadEliteArt(T,catalog,root);
  if(v.closed){art.dispose();return}v.art=art;
  const entry=art.externalEntries().find(m=>m.id===id);
  if(entry){const loaded=await art.whenReady(id);if(v.closed)return;if(!loaded)throw Error('Verified GLB unavailable')}
  if(v.closed)return;
  const row=art.instantiate(id,0);v.row=row;
  if(row.outline)row.outline.visible=false;if(row.cargo)row.cargo.visible=false;
  if(row.external?.shadow)row.external.shadow.visible=false;
  row.g.scale.setScalar(1);art.animate(row,{id,side:0,serial:0,carry:0,mode:'to'},{moving:false},0,true,true);
  row.g.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(row.body,true),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
  if(!Number.isFinite(size.y)||size.y<=0)throw Error('Invalid model bounds');
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});v.renderer=renderer;v.canvas=renderer.domElement;
  renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));v.canvas.setAttribute('aria-label',id+' 360도 모델');v.canvas.tabIndex=0;
  stage.appendChild(v.canvas);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,50);
  const hemi=new T.HemisphereLight(0xc7e8ff,0x6b6859,2.05),key=new T.DirectionalLight(0xfff3dc,2.65),rim=new T.DirectionalLight(0x97b8ef,.65);
  key.position.set(-6,12,8);rim.position.set(5,5,-8);scene.add(hemi,key,rim,row.g);
  const orbitTilt=Math.atan2(.65,2.9),widthEnvelope=Math.hypot(size.x,size.z);
  // Fit the complete rotating silhouette, not the widest square canvas.
  function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),a=w/h;
   const half=Math.max(.36,(size.y*Math.cos(orbitTilt)+widthEnvelope*Math.sin(orbitTilt))*.58,widthEnvelope*.58/a);
   camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
  v.resize=new ResizeObserver(resize);v.resize.observe(stage);resize();
  v.canvas.addEventListener('pointerdown',e=>{v.auto=false;v.drag={x:e.clientX,yaw:v.yaw};v.canvas.setPointerCapture(e.pointerId);update()});
  v.canvas.addEventListener('pointermove',e=>{if(!v.drag)return;v.yaw=v.drag.yaw+(e.clientX-v.drag.x)*.014;update()});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])v.canvas.addEventListener(type,()=>v.drag=null);
  v.canvas.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();v.auto=false;v.yaw+=(e.key==='ArrowLeft'?-1:1)*Math.PI/8;update()});
  const render=now=>{
   if(v.closed||!host.isConnected){release(v);return}
   if(!document.hidden){
    const dt=Math.min(.05,(now-(v.last||now))/1000);
    if(v.auto){v.yaw=(v.yaw+dt*.48)%tau;update()}
    camera.position.copy(center).add(new T.Vector3(2.9*Math.sin(v.yaw),.65,2.9*Math.cos(v.yaw)));camera.lookAt(center);
    renderer.render(scene,camera);
   }
   v.last=now;v.raf=requestAnimationFrame(render);
  };
  host.dataset.modelState='ready';host.dataset.modelKind=entry?'external':'legacy';host.dataset.modelSha=entry?.sha256||'';
  status.textContent='';status.hidden=true;stage.classList.add('ready');v.raf=requestAnimationFrame(render);
 }catch(err){if(!v.closed){host.dataset.modelState='failed';status.textContent='모델을 불러오지 못했습니다.';console.warn('[Elite viewer]',err);release(v)}}
}
addEventListener('pagehide',close);
