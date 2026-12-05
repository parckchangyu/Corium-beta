function loadMotionSheet(url){
  const im=new Image();im.decoding='async';im.src=url;return im;
}
// Bounded cutouts keep the active draw surface small on software and mobile canvases.
function motionCutout(cache,key,image,x,y,w,h,limit){
  let tile=cache.get(key);
  if(!tile){
    tile=document.createElement('canvas');tile.width=w;tile.height=h;
    tile.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
    tile.coriumStaticSprite=true;tile.coriumSpriteKind=/-hulls\.webp|berths\.webp/.test(image.src||'')?'carrier':/\/vfx\//.test(image.src||'')?'vfx':'elite';
    if(cache.size>=limit)cache.delete(cache.keys().next().value);
    cache.set(key,tile);
  }
  return tile;
}
// Transforms are in the 120px coordinate system of the original miniature. Gameplay never reads them.
const EliteMotion=(()=>{
  const parents=[-1,0,1,1,1,4,5,1,7,8,0,10,11,0,13,14,8];
  const paint=[3,4,5,6,13,14,15,10,11,12,0,1,2,7,8,9,16];
  const sheets=new Map(),tau=2*Math.PI;

  function preload(code){
    if(!sheets.has(code)){const im=loadMotionSheet('./territos/v17/figures/'+code+'-rig.webp');sheets.set(code,im)}
    return sheets.get(code);
  }
  // An authored directional rig supplies all sixteen views, reusing the same
  // animation solver. The legacy two-sided art stays available during loading.
  const directional=new Map(),atlasChecks=new WeakMap(),directionalSheets=new Map();
  const MAX_DIRECTIONAL_SHEETS=24;
  function directionalImage(code){
    if(sheets.has(code))return sheets.get(code);
    let im=directionalSheets.get(code);
    if(im)directionalSheets.delete(code);
    else im=loadMotionSheet('./territos/v17/figures/'+code+'-rig.webp');
    directionalSheets.set(code,im);
    // Directional pages may be shared by units. Bound CPU-side image references
    // without destroying textures that the compositor is currently using.
    while(directionalSheets.size>MAX_DIRECTIONAL_SHEETS)directionalSheets.delete(directionalSheets.keys().next().value);
    return im;
  }
  function registerDirectionalRig(id,views){
    if(typeof id!=='string'||!id||!Array.isArray(views)||views.length!==16)return false;
    const copy=[];
    for(const v of views){
      if(!v||typeof v.sheet!=='string'||!(/^[A-Za-z0-9_-]+$/).test(v.sheet)||
        !Array.isArray(v.bones)||v.bones.length!==17||!Array.isArray(v.paint)||v.paint.length!==17||
        new Set(v.paint).size!==17||!v.paint.every(i=>Number.isInteger(i)&&i>=0&&i<17)||
        !v.bones.every(b=>Array.isArray(b)&&b.length===8&&b.every(Number.isFinite)&&b.slice(2,6).every(n=>Number.isInteger(n)&&n>=0)&&((b[4]===0)===(b[5]===0))))return false;
      copy.push(Object.freeze({sheet:v.sheet,bones:Object.freeze(v.bones.map(b=>Object.freeze(b.slice()))),
        paint:Object.freeze(v.paint.slice()),mirrorX:v.mirrorX===true}));
    }
    directional.set(id,Object.freeze(copy));
    for(const key of parts.keys())if(key.startsWith(id+'/'))parts.delete(key);
    return true;
  }
  function directionalRig(id,heading){
    return Number.isInteger(heading)&&heading>=0&&heading<16?directional.get(id)?.[heading]||null:null;
  }
  function fitsRigAtlas(v,width,height){
    return !!v&&width>0&&height>0&&v.bones.every(([, ,sx,sy,w,h])=>!w||!h||sx+w<=width&&sy+h<=height);
  }
  function readyRig(v,im){
    if(!v||!im?.complete||!im.naturalWidth||!im.naturalHeight)return false;
    const key=im.naturalWidth+'/'+im.naturalHeight;
    let cached=atlasChecks.get(v);
    if(!cached||cached.key!==key){cached={key,valid:fitsRigAtlas(v,im.naturalWidth,im.naturalHeight)};atlasChecks.set(v,cached)}
    return cached.valid;
  }
  const parts=new Map();
  const transforms=Array.from({length:4},()=>new Float64Array(17));
  // Pure forward kinematics, independent of image loading and the renderer.
  // The live draw path supplies reusable buffers; offline tooling may omit them.
  function solveRig(bones,angles,{step=0,hit=0,fall=0,crouch=0,breath=0,organic=false}={},out=Array.from({length:4},()=>new Float64Array(17))){
    const [c,s,xx,yy]=out;
    for(let i=0;i<bones.length;i++){
      const [x,y]=bones[i],par=parents[i],a=angles[i];
      const co=Math.cos(a),si=Math.sin(a);
      if(par<0){c[i]=co;s[i]=si;xx[i]=x+step*1.4+hit*2+fall*14;yy[i]=y+crouch-Math.abs(step)*1.8;continue}
      const dx=x-bones[par][0],dy=y-bones[par][1];
      xx[i]=xx[par]+c[par]*dx-s[par]*dy;yy[i]=yy[par]+s[par]*dx+c[par]*dy;
      if(i===1)yy[i]-=breath*(organic?3.5:3.1);
      // Plant the stance foot while the swing knee lifts. Both legs retain their chain to the hip.
      if(i===12||i===15)yy[i]-=Math.max(0,(i===12?step:-step))*3;
      c[i]=c[par]*co-s[par]*si;s[i]=s[par]*co+c[par]*si;
    }
    return out;
  }
  function draw(g,u,height,now,dir,m={}){
    const fleet=FactionRegistry.get(u.faction),variant=directionalRig(u.id,m.heading16);
    const candidate=variant?directionalImage(variant.sheet):null,authored=readyRig(variant,candidate);
    const bones=authored?variant.bones:EliteRigData[u.id],sheet=authored?candidate:preload(fleet.visuals.rig);
    const paintOrder=authored?variant.paint:paint;
    if(authored)dir=variant.mirrorX?-1:1;
    if(!bones||!sheet.complete||!sheet.naturalWidth)return false;
    const serial=FactionRegistry.index(u.id)+1,organic=fleet.trooper.art==='astra',scrap=fleet.trooper.art==='black_comet';
    const weight=(u.role==='수호'?.66:1)*(scrap?1.17:organic?1.07:.88);
    const seed=serial*1.73+(u.side||0)*.77+(organic?1.1:scrap?2.3:0)+(u.deployment??0)*.41;
    if(m.reduced)now=0;
    const shift=Math.sin(now*.91+seed),adjust=Math.max(0,Math.sin(now*.61+seed))**12;
    const phase=m.phase||0,amp=m.walk||0,step=Math.sin(phase*tau)*amp;
    const wind=m.wind||0,hit=m.hit||0,strike=m.strike||0,fall=m.fall||0;
    const guard=m.guard&&!m.signature&&!fall,melee=u.attack_type==='근접';
    const knee=(m.knee||0)+(guard?(melee?.56:.69):0),turn=m.turn||0,settle=m.settle||0;
    const resting=1-Math.min(1,Math.max(amp,wind,Math.abs(strike),hit,fall,settle,knee));
    const breath=m.reduced?0:Math.sin(now*tau/(4.2+(serial%6)*.16)+seed)*resting;
    const shield=u.id==='U01'||u.id==='A01';
    const reach=shield?.35:1;
    const body=weight*(melee?strike*.26-wind*.23:-strike*.13+wind*.04);
    const angles=[
      step*.049+body*.32+hit*.06+fall*.56,
      breath*.018+adjust*.033-step*.065+body+hit*.19+fall*.64+knee*.16,
      -breath*.022+adjust*.055+turn*.10-body*.51-hit*.21-fall*.27,
      Math.sin(now*1.38+seed)*.035+step*.16-body*.62-hit*.13-fall*.48,
      -step*.14+body*.42+hit*.13, step*.19+wind*.14-strike*.17+fall*.31, -step*.04-body*.20,
      step*.23-body*.49+(melee?reach*(wind*.49-strike*.57):wind*.13-strike*.24)+fall*.49,
      -step*.18+(melee?reach*(wind*.36-strike*.34):wind*-.21+strike*.16)-knee*.24+fall*.50,
      wind*.08-strike*.10, step*.28+knee*.52+fall*.93, -step*.20-knee*.93-fall*1.05,
      -step*.11+knee*.41+fall*.27, -step*.30+knee*.48+fall*.60,step*.22-knee*.85-fall*1.14,
      step*.10+knee*.39+fall*.30, (organic?.038:.023)*shift+step*.07-wind*.07+strike*.15+fall*.47
    ];
    if((wind||strike)&&(!m.signature||(m.signatureBlend??1)<1)&&typeof EliteWeapons!=='undefined'){
      const rig=EliteWeapons.types[EliteWeapons.type(u.id)];
      if(rig){
        const impulse=(strike-wind*.68)*(guard?.61:1)*(1-(m.signature?m.signatureBlend??1:0));
        angles[0]+=rig[0]*impulse*.31;angles[1]+=rig[0]*impulse;
        angles[7]+=rig[1]*impulse;angles[8]+=rig[2]*impulse;angles[4]+=rig[3]*impulse;
        angles[10]+=rig[4]*Math.abs(impulse)*.43;angles[11]-=rig[4]*Math.abs(impulse)*.65;
      }
    }
    if(guard){
      // Plant both feet and keep the weapon presented between real intercepts.
      angles[1]+=melee?.15:-.10;angles[2]-=.09;
      angles[4]-=shield?.66:.32;angles[5]-=melee?.18:.48;
      angles[7]-=melee?.55:.42;angles[8]+=melee?.11:.34;
      angles[10]+=.14;angles[13]-=.16;
    }
    if(m.signature){
      const [lean,arm,wrist,brace,bend]=m.signature;
      angles[1]+=lean*weight;angles[2]-=lean*.35;angles[7]+=arm;angles[8]+=wrist;angles[4]+=brace;
      angles[10]+=bend*.42;angles[11]-=bend*.79;angles[13]+=bend*.36;angles[14]-=bend*.75;
    }
    const crouch=knee*8+(m.signature?.[4]||0)*6+fall*27+settle*2;
    const [c,s,xx,yy]=solveRig(bones,angles,{step,hit,fall,crouch,breath,organic},transforms);
    g.save();g.scale(dir*height/120*(1-.20*turn),height/120);g.translate(-60,-118);
    for(const i of paintOrder){
      const [x,y,sx,sy,w,h,l,t]=bones[i];if(!w)continue;
      g.save();g.transform(c[i],s[i],-s[i],c[i],xx[i],yy[i]);
      if(typeof document==='undefined'||globalThis.CoriumPixi?.isRecording(g))g.drawImage(sheet,sx,sy,w,h,l-x,t-y,w,h);
      else g.drawImage(motionCutout(parts,authored?u.id+'/'+variant.sheet+'/'+m.heading16+'/'+i:u.id+'/'+i,sheet,sx,sy,w,h,340),l-x,t-y,w,h);g.restore();
    }
    g.restore();return true;
  }
  return {draw,preload,solveRig,registerDirectionalRig,directionalRig,fitsRigAtlas,directionalCacheSize:()=>directionalSheets.size};
})();
