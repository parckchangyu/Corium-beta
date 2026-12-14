import {one} from './rules.mjs';
// These functions run in the existing Three renderer closure of the opt-in build.
function buildMonarch(B){
  const silver=0xc7cbd0,shade=0x737e89,gold=0xb29259,amber=0xffc05c,slate=0x293549;
  B.loft([[-1.74,.32,-.13,.08],[-1.50,.46,-.22,.22],[-.50,.5,-.25,.25],[.85,.37,-.19,.19],[1.6,.15,-.1,.13],[1.84,.03,.01,.05]],
    [slate,shade,silver,gold,silver,gold,silver,shade]);
  B.loft([[-1.1,.12,.17,.27],[-.74,.30,.2,.39],[-.38,.26,.2,.38],[.5,.12,.2,.28],[1.4,.02,.08,.13]],[slate,shade,slate,gold,silver,gold,slate,shade]);
  // Three castellated vanes and twin propulsion rails.
  for(const k of [-1,0,1]){
    const x=.23*k,h=k?.34:.46;
    B.block(x,.26+h/2,-.85,.14,h,.31,silver,[-.18,0,0]);
    B.block(x,.26+h,-.88,.15,.04,.33,gold);
    B.block(x,.18+h,-.70,.085,.085,.035,amber,undefined,true);
    B.tube(x,0,-1.69,.099,.18,slate);
    B.rim(x,0,-1.79,.091,gold);
    B.tube(x,0,-1.80,.068,.02,amber,'z',true);
  }
  for(const s of [-1,1]){
    B.pipe([s*.36,.14,.37],[s*.09,.10,1.58],.028,gold);
    B.block(s*.48,-.026,-.61,.20,.25,1.98,slate);
    B.tube(s*.49,-.02,-1.49,.143,.37,shade);
    B.rim(s*.49,-.02,-1.69,.12,gold);
    B.tube(s*.49,-.02,-1.7,.089,.02,amber,'z',true);
    for(let j=0;j<6;j++){
      const z=-1.3+j*.29;
      B.block(.49*s,.088,z,.202,.12,.25,silver,[0,0,-.40*s]);
      B.block(.59*s,.012,z,.026,.032,.19,amber,undefined,true);
    }
    B.pipe([s*.31,.25,-.81],[s*.56,.12,-1.19],.032,gold);
  }
  B.rim(0,.307,.14,.144,gold,'y');
  B.tube(0,.303,.14,.101,.03,amber,'y',true);
}

// A small two-sided illustrated game piece. No placeholder humanoid meshes.
function royalPiece(u){
  const g=new T.Group(),body=new T.Group(),cargo=new T.Group(),outline=new T.Group();
  const id=u.id||'T-monarch',elite=!!u.id,edge=u.side?0xff9677:0x87e2fa;
  g.add(body);body.add(cargo,outline);
  function part(parent,geo,color,x,y,z){
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.66}));
    Object.assign(mesh.userData,{ownGeometry:true,ownMaterial:true});
    parent.add(mesh);mesh.position.set(x,y,z);return mesh;
  }
  const row={g,body,cargo,outline,monarch:true,scale:1};
  g.userData.unitArt={id,faction:'monarch',signature:'royal-piece-'+id,revision:'1.400'};
  if(elite){
    part(body,new T.CylinderGeometry(.24,.28,.065,12),0x273549,0,.038,0);
    part(body,new T.CylinderGeometry(.246,.246,.018,12),edge,0,.073,0);
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=300;
    const ctx=canvas.getContext('2d'),img=new Image(),texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;row.texture=texture;
    const panel=part(body,new T.PlaneGeometry(.62,.73),0xffffff,0,.50,0);
    panel.material.dispose();
    panel.material=new T.MeshBasicMaterial({map:texture,alphaTest:.4,side:T.DoubleSide});
    row.panel=panel;
    const paint=()=>{
      ctx.clearRect(0,0,256,300);
      ctx.save();ctx.beginPath();ctx.moveTo(128,4);ctx.lineTo(248,39);ctx.lineTo(248,214);
      ctx.lineTo(128,296);ctx.lineTo(8,214);ctx.lineTo(8,39);ctx.closePath();ctx.clip();
      ctx.fillStyle='#172539';ctx.fillRect(0,0,256,300);
      if(img.naturalWidth)ctx.drawImage(img,0,0,256,384);
      ctx.fillStyle='#152337';ctx.fillRect(0,199,256,110);
      ctx.lineWidth=19;ctx.strokeStyle=u.side?'#ff9575':'#9adff4';ctx.stroke();
      ctx.textAlign='center';ctx.fillStyle='#ffe2a3';ctx.font='bold 51px sans-serif';ctx.fillText(id,128,248);
      ctx.restore();texture.needsUpdate=true;
    };
    paint();img.onload=paint;img.src=PortraitArt.url(id);
    texture.addEventListener('dispose',()=>{img.onload=null});
  }else{
    makeSquire(T,row,u.side);
  }
  return row;
}
function animateRoyal(i,row,u,time,exit,p,reduced,current){
  if(row.squire){
    row.mineClock=null;
    if(!exit&&!reduced&&u.mode==='mining'&&current){
      const progress=(u.progress||0)+Math.max(0,time-current.elapsed)*(u.workRate||0);
      row.mineClock={cycles:CombatArt.miningCycles(progress,u.variant),contact:CombatArt.miningContactPhase};
    }
  }
  if(row.squire)poseSquire(row,u,p,time,reduced,exit);
  if(row.panel)row.panel.quaternion.copy(row.g.quaternion).invert().multiply(i.camera.quaternion);
  if(exit)row.body.scale.setScalar(1-clamp((time-exit.at)/(exit.name==='death'?.75:.55)));
}
function royalSignals(i,current,point){
  const seen=new Set();
  for(const m of current.royalMarks||[]){
    const key=m.x+','+m.y+','+m.side;
    if(m.round!==current.round||seen.has(key))continue;
    seen.add(key);
    const color=m.side?0xff8961:0xffda81;
    pulse(i,point(m.x,m.y,.08),color,.235,.65);
    for(const d of [-1,1])beam(i,point(m.x+d*.12,m.y+.066,.09),point(m.x,m.y-.075,.09),color,.025,.86);
  }
  for(const u of current.captains||[]){
    if(!u.live||u.inheritedAt!==current.round||!u.inheritedSpeed)continue;
    pulse(i,point(u.x,u.y,.094),0xffd27a,.31,.64);
    if(u.inheritedSpeed>10)pulse(i,point(u.x,u.y,.09),0xffd27a,.39,.5);
  }
}
function royalSkill(c,age,paint){
  const t=age/.75;
  if(t<0||t>=1)return;
  const {point,pulse,beam,color}=paint,{x,y}=c;
  const end=point(x,y,.24),start=point(c.src.x,c.src.y,.24),gold=0xffd684;
  if(c.effect==='standard'){
    beam(point(x,y,.09),point(x,y,.76),gold,.023,1-t);
    beam(point(x,y,.72),point(x+.27,y,.56),color,.06,1-t);
  }else if(c.effect==='breakthrough'){
    beam(start.clone().lerp(end,t),end,gold,.04,1-t);pulse(end,color,.35*t,1-t);
  }else if(c.effect==='oath'){
    beam(start,end,gold,.021,1-t);pulse(end,color,.36+.1*t,1-t,true);
  }else if(c.effect==='bell'){
    for(const d of [0,.17,.34])if(t>=d)pulse(point(x,y,.15),gold,(t-d)*1.55,1-t);
  }
}
export function render(src,meshes=false){
  src=one(src,'  let regional;', '  let regional,makeSquire,poseSquire,workSquire;');
  src=one(src,'      unitArt=await loadEliteArt(T,unitPlan,root);',`
      ({makeSquire,poseSquire,workSquire}=await import(new URL('monarch-squire.js?v=1412',root).href));
      unitArt=await loadEliteArt(T,unitPlan,root);`);
  src=one(src,'      o.rotation.set(Math.sin(a)*(j===0?.06:.24),', '      o.userData.vein=true;\n      o.rotation.set(Math.sin(a)*(j===0?.06:.24),');
  src=one(src,'    for(const z of current.zones||[])',`    for(const [u,row] of i.actorsByUnit)if(row.squire){
      const mine=current.mines?.[u.mine];
      const vein=mine&&row.mineClock?i.props.getObjectByName('mine:'+mine[0]+','+mine[1]):null;
      workSquire(T,row,u,time,vein);
    }
    for(const z of current.zones||[])`);
  src=one(src,'const fleet={','const fleet={monarch:[0xc3cfda,0x292f44,0xffbd51],');
  src=one(src,'const carrierStyles={',`const carrierStyles={
    monarch:{concept:'royal sky fortress',id:'MONARCH / 천공성채',pulse:2.8,key:0xffc05c,support:0xb29259,tech:['twin rails','crown bridge','gold beacon']},`);
  src=one(src,'({union:buildUnion,','({monarch:buildMonarch,union:buildUnion,');
  src=one(src,'  function actorModel(u,faction){',`
  ${buildMonarch}
  ${royalPiece}
  ${animateRoyal}
  ${royalSignals}
  ${royalSkill}
  function actorModel(u,faction){
    if(faction==='monarch'${meshes?"&&!unitArt.hasModel?.(u.id)":""})return royalPiece(u);`);
  src=one(src,'row=unitArt.instantiate(u.id,u.side);','row=actorModel(u,u.faction);');
  src=one(src,'unitArt.animate(row,u,p,time,e.reduced,showcase,current,exit);',
    'if(row.monarch)animateRoyal(i,row,u,time,exit,p,e.reduced,current);else unitArt.animate(row,u,p,time,e.reduced,showcase,current,exit);');
  src=one(src,'unitArt.animate(row,u,p,time,e.reduced,showcase,current);',
    'if(row.monarch)animateRoyal(i,row,u,time,null,p,e.reduced,current);else unitArt.animate(row,u,p,time,e.reduced,showcase,current);');
  src=one(src,'unitArt.animate(row,u,{x:end.x','if(row.monarch)animateRoyal(i,row,u,time);else unitArt.animate(row,u,{x:end.x');
  src=src.replaceAll('unitArt.disposeRow?.(row)','row.monarch?row.texture?.dispose():unitArt.disposeRow?.(row)');
  src=one(src,'    if(row.outline){','    if(row.outline&&!row.monarch){');
  src=one(src,'const copy=m.clone();','const copy=row.monarch?m:m.clone();');
  src=one(src,'drawSkill(c,time-c.at,paint);',"if(['FM01','FM02','SM01','SM02'].includes(c.id))royalSkill(c,time-c.at,paint);else drawSkill(c,time-c.at,paint);");
  return one(src,'    for(const z of current.zones||[])','    royalSignals(i,current,point);\n    for(const z of current.zones||[])');
}
