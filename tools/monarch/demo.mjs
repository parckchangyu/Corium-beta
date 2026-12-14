import {one} from './rules.mjs';

// Until approved GLBs exist the review frame draws a board with real deployment IDs.
// Coordinates, movement, effects and health are taken from the running demo engine.
function paintOrders(w,h,dpr){
  const size=Math.min(h,w)/5.55,l=(w-size*5)/2,top=(h-size*5)/2;
  const X=x=>l+(x-.5)*size,Y=y=>top+(y-2.5)*size;
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){
    c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
  }
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  g.fillStyle='#0b202b';g.fillRect(0,0,w,h);
  g.textAlign='center';g.textBaseline='middle';
  if(type()==='evade')pickDirection=(x,y)=>{
    const p=point(1+Math.floor((x-l)/size),3+Math.floor((y-top)/size));
    return FieldAbilities.valid(0,actor,p,'C09')?p:null;
  };
  for(let y=3;y<=7;y++)for(let x=1;x<=5;x++){
    const p=point(x,y),mark=state.royalMarks?.some(m=>m.round===state.round&&m.x===x&&m.y===y);
    const valid=type()==='evade'&&FieldAbilities.valid(0,actor,p,'C09');
    const warning=state.zones.some(z=>z.effect==='bell'&&attackDistance(p,z)<=z.s.radius);
    const focus=target&&target.x===x&&target.y===y&&target!==actor;
    g.fillStyle=mark?'#665330':warning?'#693a33':valid?'#296769':focus?'#334957':(x+y)%2?'#17303d':'#1a3542';
    g.fillRect(X(x)-size*.48,Y(y)-size*.48,size*.96,size*.96);
    if(mark){g.fillStyle='#ffe0a3';g.font='bold '+size*.55+'px sans-serif';g.fillText('◆',X(x),Y(y))}
  }
  for(const u of all()){
    const pos=CombatArt.position(u,state.elapsed),x=X(pos.x),y=Y(pos.y),r=size*.37;
    g.fillStyle=u.side?'#963e42':u===actor?'#e6cca0':'#337c8d';
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
    if(SeasonActives.current(u,'shield')||Succession.speed(u)){
      g.strokeStyle=SeasonActives.current(u,'shield')?'#70dafa':'#fff1a8';g.lineWidth=2;g.stroke();
    }
    g.fillStyle=u===actor?'#101e2c':'#f1f7fc';g.font='bold '+Math.min(13,size*.28)+'px sans-serif';
    g.fillText(u.id||'T',x,y);
    g.fillStyle='#091922';g.fillRect(x-r,y+r,2*r,3);
    g.fillStyle=u.side?'#ff8678':'#8fe1b4';g.fillRect(x-r,y+r,2*r*Math.max(0,hp(u)/(u.id?u.hp:u.maxhp)),3);
  }
}
export function demo(src,withModels=false){
  src=one(src,"'damage burst dash","'standard breakthrough oath bell damage burst dash");
  src=one(src,"'sacrifice pursuit splash","'succession sacrifice pursuit splash");
  src=one(src,"'dash','evade','swap','evac'","'standard','breakthrough','oath','dash','evade','swap','evac'");
  src=one(src,"if(['burst','orbital','bomb'].includes(t))","if(['bell','burst','orbital','bomb'].includes(t))");
  src=one(src,"if(t==='evade'){enemy=foe",`
      if(t==='standard'){
        ally=unit(actor.id==='M05'?'M07':'M05',0,3,4);
        route(ally,[point(3,5)]);schedule(1,()=>stepElites([ally]));
      }
      if(t==='breakthrough'){
        target=point(4,5);state.round=2;
        state.royalMarks=[{...target,owner:'M02',round:2,side:0}];
      }
      if(t==='oath'){
        state.captains.splice(state.captains.indexOf(ally),1);
        target=ally=unit('M05',0,3,4);enemy=foe(4,4);
        ally.inheritedAt=state.round;ally.inheritedSpeed=20;
        schedule(1,()=>strike(enemy,ally));
      }
      if(t==='evade'){enemy=foe`);
  src=one(src,"if(!['aid','medic','workshop','root','resonance','cooperation'].includes(t))",`
      if(t==='succession'){
        state.round=2;
        state.royalMarks=[{x:4,y:5,owner:actor.id==='M02'?'M01':'M02',round:2,side:0}];
        route(actor,[point(3,5),point(4,5)]);
        schedule(.4,()=>stepElites([actor]));schedule(.95,()=>stepElites([actor]));
      }
      if(!['succession','aid','medic','workshop','root','resonance','cooperation'].includes(t))`);
  src=one(src,"if(t==='cooperation'){","if(t==='succession')return;\n    if(t==='cooperation'){");
  src=one(src,'if(metric?.absorbed)',`if(t==='standard'&&metric?.casts)notes.push('왕실 표식 설치');
    const knight=t==='standard'?ally:actor;
    if(Succession.speed(knight))notes.push(knight.name+' 속도 '+knight.spd+' → '+FieldAbilities.stat(knight,'spd'));
    if(metric?.absorbed)`);
  // The independent roster review uses flat tokens. The Three.js BETA ships
  // all 20 royal GLBs, so stay in the same 5x5 renderer as the other houses.
  if(withModels)return src;
  return one(src,'  function paintScene(width,height,dpr){',paintOrders.toString()+"\n  function paintScene(width,height,dpr){\n    if(actor.faction==='monarch')return paintOrders(width,height,dpr);");
}
