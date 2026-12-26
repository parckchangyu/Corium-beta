// Elite dossier: actual field models, never a second character mesh.
import * as T from '../../assets/three/three.module.min.js';
import {loadEliteArt} from '../../assets/three/elite-glb-loader-v1.js?rev=0fb6807a1c569c562ea60ccb6995f393b8f41b7b';
import {finishActor} from '../../assets/three/field-light.js?rev=0fb6807a1c569c562ea60ccb6995f393b8f41b7b';
const root=new URL('../../assets/three/',import.meta.url);
let current=null;
const tau=2*Math.PI,initial=.32;
function release(v){
 if(!v||v.closed)return;v.closed=true;
 cancelAnimationFrame(v.raf||0);v.observer?.disconnect();v.resize?.disconnect();v.uniform?.disconnect();
 if(v.row){v.art?.disposeRow(v.row);v.row.g.removeFromParent();v.row.g.traverse(o=>{if(o.userData.ownMaterial)o.material?.dispose();});}
 v.pixel?.dispose();v.art?.dispose();v.renderer?.dispose();v.renderer?.forceContextLoss();
 v.canvas?.remove();if(current===v)current=null;
}
// Match the battlefield miniature layer, with transparent space around the
// model. Keep all text, badges and controls at the display's native resolution.
function miniaturePass(renderer){
 const {miniatureStyle}=globalThis.CoriumThree;
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
 const image=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
 const material=new T.ShaderMaterial({
  uniforms:{colorMap:{value:image.texture}},depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 vUv;
   void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 vUv;
   uniform sampler2D colorMap;
   void main(){
    vec4 c=texture2D(colorMap,vUv);
    if(c.a<0.01)discard;
    gl_FragColor=vec4(c.rgb/max(c.a,0.01),c.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    ${miniatureStyle.shader}
    #include <premultiplied_alpha_fragment>
   }`,premultipliedAlpha:true
 });
 const scene=new T.Scene(),camera=new T.Camera(),quad=new T.PlaneGeometry(2,2);
 const display=new T.Mesh(quad,material);display.frustumCulled=false;scene.add(display);
 return {
  resize(w,h){
   const ratio=Math.min(1.44,renderer.getPixelRatio());
   image.setSize(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
   renderer.domElement.dataset.miniatureWidth=image.width;
  },
  draw(model,view){
   renderer.setRenderTarget(image);renderer.render(model,view);
   renderer.setRenderTarget(null);renderer.render(scene,camera);
  },
  dispose(){image.dispose();quad.dispose();material.dispose()}
 };
}
export function close(){release(current)}
export async function mount(host,id){
 close();
 if(!host?.isConnected||!/^[UBAM](0[1-9]|1[0-9]|20)$/.test(id))return;
 const v={host,id,closed:false,yaw:initial};current=v;
 const status=host.querySelector('[data-model-status]'),stage=host.querySelector('[data-model-stage]');
 v.observer=new MutationObserver(()=>{if(!host.isConnected||host.closest('#main')?.classList.contains('hide'))release(v)});
 v.observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 try{
  const res=await fetch(new URL('unit-art-v1313.json',root));if(!res.ok)throw Error('Catalog unavailable');
  const catalog=await res.json();
  if(!catalog.units.some(u=>u.id===id)&&!catalog.monarch?.some(u=>u.id===id)){
    if(!v.closed){host.dataset.modelState='pending';status.textContent='모델 준비 중'}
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
  row.g.scale.setScalar(1);const uniformPose=()=>art.animate(row,{id,uniformLevel:Number(host.dataset.uniformLevel),promoted:host.dataset.promoted==='true',side:0,serial:0,carry:0,mode:'to'},{moving:false},0,true,true);uniformPose();
  finishActor(row.g,({U:'union',B:'black_comet',A:'astra',M:'monarch'})[id[0]]);
  row.g.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(row.body,true),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
  if(!Number.isFinite(size.y)||size.y<=0)throw Error('Invalid model bounds');
  const renderer=new T.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});v.renderer=renderer;v.canvas=renderer.domElement;
  renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));v.canvas.setAttribute('aria-label',id+' 3D 모델');v.canvas.tabIndex=0;
  v.pixel=miniaturePass(renderer);stage.appendChild(v.canvas);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,50);
  const hemi=new T.HemisphereLight(0xc7e8ff,0x6b6859,2.05),key=new T.DirectionalLight(0xffe6be,3.05),rim=new T.DirectionalLight(0xa4ccff,1.28);
  key.position.set(-6,12,8);rim.position.set(5,5,-8);scene.add(hemi,key,rim,row.g);
  const orbitTilt=Math.atan2(.65,2.9),widthEnvelope=Math.hypot(size.x,size.z);
  // Fit the complete rotating silhouette, not the widest square canvas.
  function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),a=w/h;
   const half=Math.max(.36,(size.y*Math.cos(orbitTilt)+widthEnvelope*Math.sin(orbitTilt))*.535,widthEnvelope*.535/a);
   camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();renderer.setSize(w,h,false);v.pixel.resize(w,h);requestDraw()}
  // Draw only when the angle or viewport changes. A horizontal drag turns
  // the miniature under the finger, while vertical swipes can scroll the page.
  function requestDraw(){
   host.dataset.yaw=String(v.yaw);
   if(v.raf||v.closed)return;
   v.raf=requestAnimationFrame(()=>{
    v.raf=0;
    if(v.closed||!host.isConnected){release(v);return}
    camera.position.copy(center).add(new T.Vector3(2.9*Math.sin(v.yaw),.65,2.9*Math.cos(v.yaw)));
    camera.lookAt(center);v.pixel.draw(scene,camera);
   });
  }
  v.uniform=new MutationObserver(()=>{if(!v.closed){uniformPose();requestDraw()}});
  v.uniform.observe(host,{attributeFilter:['data-uniform-level']});
  v.resize=new ResizeObserver(resize);v.resize.observe(stage);resize();
  let drag=null;
  const canvas=v.canvas;
  canvas.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||drag)return;
   canvas.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,yaw:v.yaw,width:Math.max(1,canvas.clientWidth)};
  });
  function turn(e){
   if(drag?.id!==e.pointerId)return;
   v.yaw=drag.yaw-(e.clientX-drag.x)*tau/drag.width;
   requestDraw();
  }
  canvas.addEventListener('pointermove',turn);
  canvas.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){turn(e);drag=null}});
  for(const name of ['pointercancel','lostpointercapture']){
   canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null});
  }
  canvas.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
   e.preventDefault();
   v.yaw=e.key==='Home'?0:v.yaw+(e.key==='ArrowLeft'?1:-1)*Math.PI/8;
   requestDraw();
  });
  host.dataset.modelState='ready';host.dataset.modelKind=entry?'external':'legacy';host.dataset.modelSha=entry?.sha256||'';
  status.textContent='';status.hidden=true;stage.classList.add('ready');
 }catch(err){if(!v.closed){host.dataset.modelState='failed';status.textContent='모델을 불러오지 못했습니다.';console.warn('[Elite viewer]',err);release(v)}}
}
addEventListener('pagehide',close);
