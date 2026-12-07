// Visual resources use the operation number and sector ID. Simulation state is read-only here.
const DistrictArt=(()=>{
  const root='./territos/v17/terrain/regions/';
  const regions=new Map(),grounds=new Map(),bakedRegions=new Map(),bakedGrounds=new Map();
  let regionalSource,coastalSource,inlandSource,inlandFallback;
  const profiles={
    quay:{ambient:'harbor',light:'#b1e9e5',edgeDepth:15},
    quarry:{ambient:'dust',light:'#d0a17c',edgeDepth:24},
    grove:{ambient:'spores',light:'#9fe3ba',edgeDepth:23},
    core:{ambient:'shards',light:'#caa6d7',edgeDepth:25}
  };
  function load(file){const image=new Image();image.src=root+file+'.webp?land=4';return image}
  const loaded=i=>!!i?.complete&&i.naturalWidth>0;
  function material(coastal=false){
    const name=coastal?'coastal-materials-v2':'regional-materials-v2';
    let source=coastal?coastalSource:regionalSource;
    if(!source){source=new Image();source.src='./territos/v17/terrain/'+name+'.webp?art=2';if(coastal)coastalSource=source;else regionalSource=source}
    return source;
  }
  function inlandEnvironment(){
    if(!inlandSource){inlandSource=new Image();inlandSource.src='./territos/v17/terrain/inland-environment-v3.webp?art=4'}
    if(inlandSource.complete&&!BoldPixelTerrain.validInlandAtlas(inlandSource)){
      if(!inlandFallback){inlandFallback=new Image();inlandFallback.src='./territos/v17/terrain/inland-environment-v2.webp?art=3'}
      return inlandFallback;
    }
    return inlandSource;
  }
  // Browser gameplay uses only images baked before deployment. The old generator
  // remains available to standalone legacy tooling, never to native frames.
  const nativeAssets=()=>typeof globalThis.CoriumGpuDraw?.loadFont==='function';
  function baked(file,flags={}){
    const im=new Image();Object.assign(im,flags);im.decoding='async';
    im.src='./assets/native-renderer/'+file+'.webp?v=1.211&ridge=18';return im;
  }
  function kit(stage){
    const id=sectorFor(stage).terrain;
    if(nativeAssets()){
      if(!bakedRegions.has(id))bakedRegions.set(id,{...profiles[id],id,
        edge:baked(id+'-edge',{coriumAuthored:true,coriumStaticSprite:true,coriumSpriteKind:'decoration'}),
        floor:baked(id+'-floor',{coriumScenic:id!=='quay'}),
        ridge:baked(id+'-ridge'),wall:baked(id+'-wall'),
        objects:baked(id+'-objects',{coriumSpriteCells:true})});
      return bakedRegions.get(id);
    }
    if(!regions.has(id)){
      const edge=load(id+'-edge'),floor=load(id+'-horizon'),objects=load(id+'-objects');
      regions.set(id,{...profiles[id],id,
        get edge(){const old=BoldPixelTerrain.skin(edge,'edge',id);return (id==='quay'?BoldPixelTerrain.coastalEdge(material(true),old):BoldPixelTerrain.inlandEdge(inlandEnvironment(),old,id))||old},
        get floor(){return (id==='quay'?BoldPixelTerrain.coastalFloor(material(true)):BoldPixelTerrain.inlandFloor(inlandEnvironment(),id))||BoldPixelTerrain.skin(floor,'floor',id)},
        get objects(){return BoldPixelTerrain.objectAtlas(objects,id)}
      });
    }
    return regions.get(id);
  }
  function ground(stage){
    if(nativeAssets()){
      if(!bakedGrounds.has(stage)){
        if(bakedGrounds.size>=3)bakedGrounds.delete(bakedGrounds.keys().next().value);
        bakedGrounds.set(stage,baked('ground-'+String(stage).padStart(2,'0')));
      }
      return bakedGrounds.get(stage);
    }
    if(!grounds.has(stage)){
      if(grounds.size===3)grounds.delete(grounds.keys().next().value);
      grounds.set(stage,{paint:null,relief:null});
    }
    const row=grounds.get(stage);
    if(row.paint)return row.paint;
    const id=sectorFor(stage).terrain;
    let coastal=id==='quay',source=material(coastal);
    if(coastal&&source.complete&&!BoldPixelTerrain.validAtlas(source)){coastal=false;source=material(false)}
    if(!source.complete)return source;
    const texture=BoldPixelTerrain.surface(source,stage,id,coastal);
    if(texture){row.paint=texture;row.relief=texture}
    else{
      const key=String(stage).padStart(2,'0');
      row.paint=load('ground-'+key);row.relief=load('relief-'+key);
    }
    return row.paint;
  }
  function relief(stage){const paint=ground(stage);return nativeAssets()?paint:grounds.get(stage).relief||paint}
  function ready(stage){const k=kit(stage);return loaded(ground(stage))&&loaded(relief(stage))&&loaded(k.edge)&&loaded(k.objects)&&loaded(k.floor)}
  function stamp(stage){const k=kit(stage),paint=ground(stage),edge=k.edge;return Number(loaded(paint))+2*Number(loaded(edge))+4*Number(loaded(relief(stage)))+8*Number(!!edge.coriumAuthored)+16*Number(loaded(k.ridge))+32*Number(loaded(k.wall))}
  function surface(g,pt,stage){
    const im=ground(stage);if(!loaded(im))return;
    const a=pt(-1.5,-1.5),b=pt(8.5,-1.5),c=pt(-1.5,8.5);
    g.save();g.imageSmoothingEnabled=false;g.transform((b.x-a.x)/640,(b.y-a.y)/640,(c.x-a.x)/640,(c.y-a.y)/640,a.x,a.y);
    g.drawImage(im,0,0,640,640);g.restore();
  }
  function edgePoint(side,t,d){return [[t,7.5+d],[7.5+d,7-t],[7-t,-.5-d],[-.5-d,t]][side]}
  // Low-profile decorative details are selected only from empty interior cells.
  // They never enter simulation state, and disappear if a later environmental obstacle occupies the tile.
  const decorCandidates=new Map();
  const decorFrames={quay:[0,1],quarry:[0,1],grove:[0,1],core:[0,1]};
  function decorationPlan(stage){
    if(decorCandidates.has(stage))return decorCandidates.get(stage);
    const cells=[];
    for(let y=1;y<=6;y++)for(let x=1;x<=6;x++){
      const hash=Math.imul(x+17,73856093)^Math.imul(y+31,19349663)^Math.imul(stage+1,83492791);
      cells.push({x,y,key:hash>>>0});
    }
    cells.sort((a,b)=>a.key-b.key);decorCandidates.set(stage,cells);
    return cells;
  }
  function decorations(g,e){
    if(e.master)return;
    const k=kit(e.stage),source=k.edge;
    if(!loaded(source)||source.naturalWidth<512||source.naturalHeight<512)return;
    const blocked=new Set([...(e.state?.mines||[]),...(e.state?.obstacles||[])].map(t=>t.join('/')));
    const coastalNative=k.id==='quay'&&globalThis.CoriumPixi?.isRecording(g);
    const frames=coastalNative?[0,1]:(decorFrames[k.id]||[0,1]),items=[];
    for(const {x,y,key} of decorationPlan(e.stage)){
      if(blocked.has(x+'/'+y)||items.some(v=>Math.abs(v.x-x)+Math.abs(v.y-y)<2))continue;
      // Near the edge of a tile, not its logical centre or the unit's foot anchor.
      const ox=((key>>>7)&1)?.29:-.29,oy=((key>>>11)&1)?.26:-.26;
      const coastal=k.id==='quay';
      const p=e.point(x+ox,y+oy),size=(coastalNative?22+(key%6):coastal?24+(key%9):12+(key%5))*e.scale;
      items.push({x,y,p,size,frame:frames[key%frames.length]});
      if(items.length===(coastalNative?3:5))break;
    }
    items.sort((a,b)=>a.p.y-b.p.y);g.save();g.imageSmoothingEnabled=false;g.globalAlpha=k.id==='quay'?1:.89;
    for(const {p,size,frame} of items)g.drawImage(source,frame*128,384,128,128,p.x-size/2,p.y-size*125/128,size,size);
    g.restore();
  }
  function prop(g,e,x,y,kind,time,resonant,rock){
    const k=kit(e.stage);
    if(!loaded(k.objects))return false;
    const seed=(x*37+y*19+e.stage*7)>>>0;
    const mine=kind==='mine',frame=mine?4:(seed^(seed>>3))%4;
    const level=!rock?0:rock.hp<=rock.maxHP/3?2:rock.hp<=rock.maxHP*2/3?1:0;
    const size=(mine?72:58)*e.scale,p=e.point(x,y),lift=size*125/128;
    g.save();
    g.fillStyle='rgba(8,11,16,.32)';g.beginPath();g.ellipse(p.x+2*e.scale,p.y+2*e.scale,size*.33,size*.116,0,0,Math.PI*2);g.fill();
    const native=globalThis.CoriumPixi?.isRecording(g),mineFx={point:p,size,seed,resonant};
    if(mine&&native)globalThis.CoriumPixi.drawVfx(g,'mine-ground',e,mineFx,time);
    if(mine&&!native){
      // Compact violet/green bounce lighting on the ground is anchored to the real mine tile.
      const pulse=e.reduced?.55:.44+.15*Math.sin(time*2.1+seed);
      g.save();g.translate(p.x,p.y-2*e.scale);g.scale(e.scale,e.scale*.52);
      const aura=g.createRadialGradient(0,0,3,0,0,28);
      aura.addColorStop(0,resonant?'rgba(124,255,181,.42)':'rgba(215,111,255,.48)');
      aura.addColorStop(.55,resonant?'rgba(68,224,137,.17)':'rgba(154,66,233,.20)');
      aura.addColorStop(1,'rgba(0,0,0,0)');
      g.globalAlpha=pulse;g.fillStyle=aura;g.fillRect(-28,-28,56,56);g.restore();
    }
    if(mine&&resonant&&!native){
      g.save();g.translate(p.x,p.y);g.scale(e.scale,e.scale*.52);g.lineWidth=2.3;g.strokeStyle='#99ffd2';
      const beat=e.reduced ? .5 : (Math.sin(time*2.3+seed)+1)*.5;
      g.globalAlpha=.46+.30*beat;g.beginPath();g.ellipse(0,0,28+4*beat,28+4*beat,0,0,Math.PI*2);g.stroke();
      for(let j=0;j<5;j++){
        const angle=j*1.257+seed,r=33+5*Math.sin(time*.9+j);
        const ax=Math.cos(angle),ay=Math.sin(angle);
        g.beginPath();g.moveTo(ax*r,ay*r);g.quadraticCurveTo(ax*16-ay*5,ay*16+ax*5,ax*5,ay*5);g.stroke();
      }
      g.restore();
    }
    g.imageSmoothingEnabled=false;
    g.drawImage(k.objects,frame*128,level*128,128,128,p.x-size/2,p.y-lift,size,size);
    if(mine){
      if(native)globalThis.CoriumPixi.drawVfx(g,'mine-spark',e,mineFx,time);
      const glow=e.reduced ? .55 : .42+.23*Math.sin(time*1.9+seed);
      g.fillStyle=resonant?'#bbffdb':'#ffdafc';g.globalAlpha=glow;
      if(!native)g.fillRect(p.x+size*.065,p.y-lift+size*.20,1.9*e.scale,2.6*e.scale);
      if(!native&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
        for(let i=0;i<4;i++){
          const phase=(time*.27+i*.25+seed*.013)%1,angle=i*2.4+seed*.1;
          g.globalAlpha=Math.sin(phase*Math.PI)*.62;
          const dx=Math.sin(angle+phase)*size*.24,dy=-(size*.25+phase*size*.59);
          const px=p.x+dx,py=p.y+dy,unit=Math.max(.8,1.6*e.scale);
          g.fillRect(Math.round(px),Math.round(py),unit,unit);
        }
      }
      if(resonant){
        g.globalAlpha=1;g.textAlign='center';g.font='bold '+Math.max(10,11*e.scale)+'px system-ui';
        g.lineWidth=3*e.scale;g.strokeStyle='#14332f';g.fillStyle='#bdffde';
        const label='×'+e.state.environment.rules.multiplier;
        g.strokeText(label,p.x+21*e.scale,p.y-30*e.scale);g.fillText(label,p.x+21*e.scale,p.y-30*e.scale);
      }
    }
    g.restore();return true;
  }
  function crown(e,x,y){
    if(!loaded(kit(e.stage).objects))return null;
    const p=e.point(x,y);
    return {x:p.x,y:p.y-68*e.scale};
  }
  const haze=new Map();
  function mist(ambient){
    if(!haze.has(ambient)){
      const tile=document.createElement('canvas');tile.width=96;tile.height=28;
      const ctx=tile.getContext('2d');ctx.scale(1,.292);
      const gradient=ctx.createRadialGradient(48,48,1,48,48,48);
      gradient.addColorStop(0,ambient==='harbor'?'#c0dce3':'#d4a084');gradient.addColorStop(1,'transparent');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);haze.set(ambient,tile);
    }
    return haze.get(ambient);
  }
  function ambient(g,e,time){
    if(e.reduced||globalThis.CORIUM_VIEW?.particles===false)return;
    const {ambient:kind,light}=kit(e.stage),s=e.scale;
    if(globalThis.CoriumPixi?.drawVfx(g,'ambient',e,{kind,light},time))return;
    g.save();g.fillStyle=light;g.strokeStyle=light;
    const low=globalThis.CORIUM_VIEW?.quality==='low',count=low?4:9;
    for(let i=0;i<count;i++){
      const phase=(time*(.085+(i%3)*.017)+i*.618+e.stage*.23)%1;
      const angle=i*2.4+e.stage*.31,off=e.point(3.5+Math.cos(angle)*(4.25+phase*.22),3.5+Math.sin(angle)*4.6);
      const at=(i+e.stage)%4;
      const wave=Math.sin(Math.PI*phase),drift=Math.sin(i+phase*6.28);
      if(kind==='harbor'){
        const p=e.point(...edgePoint(at,(i*1.73+.2)%7,.72+phase*.63));
        g.globalAlpha=.27*wave;g.lineWidth=1.4*s;g.beginPath();
        g.ellipse(p.x,p.y+14*s,(7+phase*17)*s,(2+4*phase)*s,i%2*.16,.20,2.82);g.stroke();
      }else if(kind==='dust'){
        const a=e.point(...edgePoint(at,i*.83,.28+phase*.12));
        g.globalAlpha=.18*wave;g.drawImage(mist(kind),a.x-9*s,a.y+(phase*8-3)*s,(22+phase*32)*s,8*s);
        if(!low){g.globalAlpha=.56*wave;g.fillRect(a.x+7*drift*s,a.y+phase*14*s,2*s,1.4*s)}
      }else if(kind==='spores'){
        const p=e.point(...edgePoint(at,.33+i*.74,.26));
        g.globalAlpha=.52*wave;g.fillStyle=i%2?'#b9db8b':'#7ba775';
        g.beginPath();g.moveTo(p.x,p.y);g.quadraticCurveTo(p.x+5*s,p.y-(7+drift*3)*s,p.x+(9+drift*2)*s,p.y-6*s);
        g.quadraticCurveTo(p.x+5*s,p.y-2*s,p.x,p.y);g.fill();g.fillStyle=light;
      }else{
        const a=e.point(...edgePoint(at,.4+i*.66,.12)),b=e.point(...edgePoint(at,.85+i*.66,.23));
        g.globalAlpha=(e.state?.environment?.warning ? .33 : .20)*wave;g.lineWidth=s*1.6;
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.x+(b.x-a.x)*.38,a.y-3*s);g.lineTo(b.x,b.y);g.stroke();
      }
      if(kind==='harbor'){
        if(i<4){
          const p=e.point(...edgePoint(at,1.6+.2*i,.38));
          g.globalAlpha=.39+.24*Math.sin(time*1.6+i);g.fillRect(p.x-1.5*s,p.y-2*s,3*s,1.7*s);
        }else if(i<7){g.globalAlpha=.075*Math.sin(phase*Math.PI);g.drawImage(mist(kind),off.x,off.y+12*s,69*s,12*s)}
      }else if(kind==='dust'){
        g.globalAlpha=.13*Math.sin(Math.PI*phase);g.drawImage(mist(kind),off.x+phase*23*s,off.y,54*s,9*s);
        g.globalAlpha=.34*(1-phase);g.fillRect(off.x+phase*12*s,off.y+phase*7*s,1.8*s,1.2*s);
      }else if(kind==='spores'){
        const p=e.point(.5+(i*19%7),.3+(i*11%7));
        g.globalAlpha=.12+.32*Math.sin(Math.PI*phase);g.beginPath();g.arc(p.x+Math.sin(phase*6+i)*3*s,p.y-(4+phase*13)*s,1.25*s,0,Math.PI*2);g.fill();
        if(i%3===0){g.globalAlpha=.20;g.lineWidth=s;g.beginPath();g.moveTo(p.x,p.y);g.quadraticCurveTo(p.x+5*s,p.y-3*s,p.x+(7+Math.sin(time+i))*s,p.y-2*s);g.stroke()}
      }else{
        g.globalAlpha=.13+.20*Math.sin(phase*Math.PI);const x=off.x+Math.sin(time*.5+i)*2*s,y=off.y-(5+phase*11)*s;
        g.beginPath();g.moveTo(x,y-2.8*s);g.lineTo(x+1.6*s,y);g.lineTo(x,y+2*s);g.lineTo(x-s,y);g.fill();
      }
    }
    g.restore();
  }
  return {kit,ground,relief,ready,stamp,surface,decorations,prop,crown,ambient};
})();
