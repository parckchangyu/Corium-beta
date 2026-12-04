// Visual resources use the operation number and sector ID. Simulation state is read-only here.
const DistrictArt=(()=>{
  const root='./territos/v17/terrain/regions/';
  const regions=new Map(),grounds=new Map();
  const profiles={
    quay:{ambient:'harbor',light:'#b1e9e5',edgeDepth:15},
    quarry:{ambient:'dust',light:'#d0a17c',edgeDepth:24},
    grove:{ambient:'spores',light:'#9fe3ba',edgeDepth:23},
    core:{ambient:'shards',light:'#caa6d7',edgeDepth:25}
  };
  function load(file){const image=new Image();image.src=root+file+'.webp';return image}
  const loaded=i=>i.complete&&i.naturalWidth>0;
  function kit(stage){
    const id=sectorFor(stage).terrain;
    if(!regions.has(id))regions.set(id,{...profiles[id],id,edge:load(id+'-edge'),objects:load(id+'-objects')});
    return regions.get(id);
  }
  function ground(stage){
    if(!grounds.has(stage)){
      if(grounds.size===3)grounds.delete(grounds.keys().next().value);
      grounds.set(stage,load('ground-'+String(stage).padStart(2,'0')));
    }
    return grounds.get(stage);
  }
  function ready(stage){const k=kit(stage);return loaded(ground(stage))&&loaded(k.edge)&&loaded(k.objects)}
  function stamp(stage){return Number(loaded(ground(stage)))+2*Number(loaded(kit(stage).edge))}
  function surface(g,pt,stage){
    const im=ground(stage);if(!loaded(im))return;
    const a=pt(-.5,-.5),b=pt(7.5,-.5),c=pt(-.5,7.5);
    g.save();g.transform((b.x-a.x)/640,(b.y-a.y)/640,(c.x-a.x)/640,(c.y-a.y)/640,a.x,a.y);
    g.drawImage(im,0,0,640,640);g.restore();
  }
  function edgePoint(side,t,d){return [[t,7.5+d],[7.5+d,7-t],[7-t,-.5-d],[-.5-d,t]][side]}
  function swatch(g,im,frame,a,b,c){
    g.save();g.transform((b.x-a.x)/96,(b.y-a.y)/96,(c.x-a.x)/96,(c.y-a.y)/96,a.x,a.y);
    g.drawImage(im,frame*96,0,96,96,0,0,96.15,96);g.restore();
  }
  function borders(g,pt,stage,pass){
    const k=kit(stage);if(!loaded(k.edge))return;
    for(let side=0;side<4;side++){
      const p=(t,d,z)=>pt(...edgePoint(side,t,d),z);
      if(pass!=='deck'&&k.id!=='quay'){
        for(let i=0;i<8;i++){
          const a=p(i-.5,0,-1),b=p(i+.5,0,-1);
          if(a.x>=b.x)continue;
          swatch(g,k.edge,(i+side+stage)%4,a,b,p(i-.5,0,-k.edgeDepth));
        }
      }
      if(pass==='foundation')continue;
      for(let berth=0;berth<4;berth++){
        const start=1.5+berth;
        swatch(g,k.edge,4,p(start,-.11,2),p(start+.99,-.11,2),p(start,.49,2));
      }
    }
  }
  function prop(g,e,x,y,kind,time,resonant,rock){
    const k=kit(e.stage);
    if(!loaded(k.objects))return false;
    const seed=(x*37+y*19+e.stage*7)>>>0;
    const mine=kind==='mine',frame=mine?4:(seed^(seed>>3))%4;
    const level=!rock?0:rock.hp<=rock.maxHP/3?2:rock.hp<=rock.maxHP*2/3?1:0;
    const size=(mine?72:58)*e.scale,p=e.point(x,y),lift=size*.87;
    g.save();
    g.fillStyle='rgba(8,11,16,.32)';g.beginPath();g.ellipse(p.x+2*e.scale,p.y+2*e.scale,size*.33,size*.116,0,0,Math.PI*2);g.fill();
    if(mine&&resonant){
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
      const glow=e.reduced ? .55 : .42+.23*Math.sin(time*1.9+seed);
      g.fillStyle=resonant?'#bbffdb':'#ffdafc';g.globalAlpha=glow;
      g.fillRect(p.x+size*.065,p.y-lift+size*.20,1.9*e.scale,2.6*e.scale);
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
    return {x:p.x,y:p.y-59*e.scale};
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
    g.save();g.fillStyle=light;g.strokeStyle=light;
    for(let i=0;i<9;i++){
      const phase=(time*(.085+(i%3)*.017)+i*.618+e.stage*.23)%1;
      const angle=i*2.4+e.stage*.31,off=e.point(3.5+Math.cos(angle)*(4.25+phase*.22),3.5+Math.sin(angle)*4.6);
      const at=(i+e.stage)%4;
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
  return {ground,ready,stamp,surface,borders,prop,crown,ambient};
})();
