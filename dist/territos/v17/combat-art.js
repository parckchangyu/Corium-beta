// Combat effects use the match clock and world coordinates, including when the camera turns.
const CombatArt = (() => {
  const colors = {
    union:['#77dafb','#e4f8ff'], black_comet:['#ff9455','#fff0a5'], astra:['#7ee4b5','#f3ffd0']
  };
  const troopSize=.7;
  // A stable berth inside the tile follows each miner through movement, impacts and death.
  const lanes=Array.from({length:64},(_,i)=>{
    const angle=i*2.39996323,r=Math.sqrt(((i*23+9)%64+.5)/64);
    return [Math.cos(angle)*22*r,Math.sin(angle)*10*r];
  });
  const clamp = t => Math.max(0,Math.min(1,t));
  const smooth = t => {t=clamp(t);return t*t*(3-2*t)};
  // Every unit uses the same contact pose as its audio cue; offsets stagger a working crew.
  const miningContactPhase=.64;
  const miningCycles=(progress,variant)=>progress+((variant||0)%3)*.12;
  function position(unit, now) {
    const troop = !unit.id;
    if(unit.stepAt==null)return {x:unit.x,y:unit.y,moving:false};
    const t = clamp((now-unit.stepAt)/(unit.stepDuration || (troop ? .47 : .48)));
    if (!Number.isFinite(t) || t>=1) return {x:unit.x,y:unit.y,moving:false};
    const x = troop ? unit.ix : unit.sx, y = troop ? unit.iy : unit.sy;
    // A short acceleration at each end keeps successive tiles at a walking pace.
    const ramp=.09;
    const f=t<ramp?t*t/(2*ramp*(1-ramp)):t>1-ramp?1-(1-t)**2/(2*ramp*(1-ramp)):(t-ramp/2)/(1-ramp);
    const dx=unit.x-x,dy=unit.y-y;
    const lane=!troop&&unit.passing ? .22*Math.sin(Math.PI*f):0;
    return {x:x+dx*f-dy*lane,y:y+dy*f+dx*lane,moving:true,progress:t,travel:f};
  }
  function foot(e, x, y, lane) {
    const p=e.point(x,y);
    if(lane!=null){const offset=lanes[lane%lanes.length],a=(e.rotation||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);p.x+=(c*offset[0]+s*offset[1]*42/23)*e.scale;p.y+=(c*offset[1]-s*offset[0]*23/42)*e.scale}
    return p;
  }
  function motion(unit,e,now) {
    const beat=unit.strike;
    let dx=0,dy=0,tilt=0,facing=0;
    if(unit.windup){
      const aim=unit.windup,a=e.point(unit.x,unit.y),b=e.point(aim.tx,aim.ty);
      const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
      const pull=smooth(clamp((now-aim.at)/aim.duration))*(unit.attack_type==='근접'?4:2);
      facing=Math.sign(vx)||1;dx-=vx/len*pull;dy-=vy/len*pull;tilt-=facing*pull*.018;
    }
    if(beat){
      const t=clamp((now-beat.at)/beat.duration);
      if(t<1){
        const a=e.point(unit.x,unit.y),b=e.point(beat.tx,beat.ty);
        const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
        facing=Math.sign(vx)||1;
        const drive=beat.melee ? Math.sin(t*Math.PI*1.3)*(1-t)*11 : -Math.sin(Math.min(1,t*2.4)*Math.PI)*(1-t)*4;
        dx=vx/len*drive;dy=vy/len*drive;tilt=facing*(beat.melee?.15:-.09)*Math.sin(t*Math.PI*2)*(1-t);
      }
    }
    if(unit.impact){
      const t=clamp((now-unit.impact.at)/.22);
      if(t<1){
        const a=e.point(unit.impact.sx,unit.impact.sy),b=e.point(unit.x,unit.y);
        const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
        const kick=Math.sin(t*Math.PI)*(1-t)*5;
        dx+=vx/len*kick;dy+=vy/len*kick;tilt+=Math.sign(vx)*kick*.024;
      }
    }
    return {dx:dx*e.scale,dy:dy*e.scale,tilt,facing};
  }
  const facingMemory=new WeakMap();
  function bodyPose(unit,now,moving,progress,settle,facing,travel=progress){
    let heading=facingMemory.get(unit);
    if(!heading){heading={from:facing,to:facing,at:-Infinity};facingMemory.set(unit,heading)}
    const shown=now-heading.at<.08?heading.from:heading.to;
    if(heading.to!==facing){heading.from=shown;heading.to=facing;heading.at=shown===facing?-Infinity:now}
    const turnTime=clamp((now-heading.at)/.16);
    const hitAge=now-unit.impact?.at,attackAge=now-unit.strike?.at;
    const recoil=clamp(attackAge/(unit.strike?.duration||.25));
    const walk=moving?Math.min(1,.12+progress*10,.12+(1-progress)*10):0;
    const phase=unit.id?travel:1.5*travel+.5*((unit.ix+unit.iy)&1);
    return {phase,walk,facing:turnTime<.5?heading.from:heading.to,turn:turnTime<1?Math.sin(Math.PI*turnTime):0,settle,
      wind:unit.windup?smooth((now-unit.windup.at)/unit.windup.duration):0,
      strike:attackAge>=0&&recoil<1?(1-recoil)**2*Math.cos(3.7*recoil):0,
      hit:hitAge>=0&&hitAge<.23?(1-hitAge/.23)**2:0,
      knee:settle*.25+(moving?Math.max(0,1-progress*8)*.24:0),
      attackAge,hitAge,deposit:(now-unit.unloadedAt)/.40};
  }
  function fallen(g,e,body,now) {
    const age=now-body.at,fall=clamp(age/.54);
    const p=foot(e,body.x,body.y,body.lane),source=e.point(body.sx,body.sy);
    const direction=Math.sign(p.x-source.x)|| (body.side?-1:1),s=e.scale*(body.id?(body.boss?1.13:1):troopSize);
    return {depth:p.y-.1*s,draw(){
      const alpha=1-smooth(clamp((age-body.hold)/(body.duration-body.hold)));
      if(alpha<=0)return;
      const ease=1-(1-fall)**2, bounce=fall<1?Math.sin(fall*Math.PI):0;
      g.save();g.globalAlpha=alpha;
      g.translate(p.x+direction*ease*4*s,p.y+ease*2*s);
      g.fillStyle='#0b1c236e';g.beginPath();g.ellipse(direction*ease*6*s,1.3*s,(body.id?12:7)*s,(body.id?3:2)*s,0,0,Math.PI*2);g.fill();
      g.translate(0,-bounce*2*s);g.scale(1,1-.32*ease);
      g.rotate(direction*(.76*ease+.035*Math.sin(fall*Math.PI*2)));
      FigureArt.draw(g,{x:0,y:0,scale:s,unit:body.id?body:null,faction:body.faction,trooper:!body.id,
        variant:body.variant,side:body.side,facing:-direction,time:body.at,pose:{fall:ease,hit:(1-fall)*.8,knee:Math.sin(fall*Math.PI)},groundShadow:false});
      g.restore();
    }};
  }
  function stroke(g,x,y,tx,ty,color,width) {
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();
  }
  function drawStrike(g,e,sh,subtick=0) {
    const s=e.scale, t=clamp(1-(sh.life-subtick)/sh.duration), melee=sh.kind==='근접';
    const [color,light]=colors[sh.faction]||colors.union;
    const a=foot(e,sh.x,sh.y,sh.lane),b=foot(e,sh.tx,sh.ty,sh.targetLane);
    a.y-=(sh.lane==null?26:17*troopSize)*s;b.y-=(sh.targetLane==null?25:16*troopSize)*s;
    const vx=b.x-a.x,vy=b.y-a.y,distance=Math.max(s,Math.hypot(vx,vy));
    const nx=vx/distance,ny=vy/distance, weight=sh.lane==null?1:.66;
    const instant=!melee&&sh.lane==null;
    g.save();g.lineCap='round';
    if(melee){
      // A tapered blade ribbon sweeps across the space between the attacker and target.
      const reach=Math.min(distance*.55,22*s),cx=b.x-nx*reach*.55,cy=b.y-ny*reach*.55;
      const angle=Math.atan2(vy,vx),sweep=-1.22+2.35*t;
      g.translate(cx,cy);g.rotate(angle);g.scale(1,.77);
      g.globalAlpha=Math.min(1,(1-t)*2.2);g.fillStyle=color;
      g.beginPath();g.arc(0,0,reach+4*s,-1.5,sweep);g.arc(0,0,Math.max(0,reach-s),sweep,-1.5,true);g.closePath();g.fill();
      g.strokeStyle=light;g.lineWidth=2.2*s;g.beginPath();g.arc(0,0,reach+4*s,Math.max(-1.5,sweep-.78),sweep);g.stroke();
    }else{
      const travel=instant?1:clamp(t/.63),tail=instant?clamp(t*2):Math.max(0,travel-.33);
      const sx=a.x+vx*tail,sy=a.y+vy*tail;
      const tx=a.x+vx*travel,ty=a.y+vy*travel;
      g.globalAlpha=clamp((1-t)*2.7);
      stroke(g,sx,sy,tx,ty,color,4.2*s*weight);stroke(g,sx,sy,tx,ty,light,1.5*s*weight);
      if(t<.40){
        const flash=(1-t/.40)*8*s*weight,ox=a.x+nx*4*s,oy=a.y+ny*4*s;
        g.fillStyle=light;g.beginPath();g.moveTo(ox+nx*flash*2,oy+ny*flash*2);
        g.lineTo(ox-ny*flash*.49,oy+nx*flash*.49);g.lineTo(ox-nx*flash*.4,oy-ny*flash*.4);
        g.lineTo(ox+ny*flash*.49,oy-nx*flash*.49);g.closePath();g.fill();
      }
    }
    g.restore();
    if(instant||t>.40){
      const f=instant?t:(t-.40)/.60,r=(2+f*10)*s*weight;
      g.save();g.globalAlpha=(1-f)*.9;g.strokeStyle=light;g.lineWidth=(2-f)*s;
      g.beginPath();g.arc(b.x,b.y,r,0,Math.PI*2);g.stroke();
      for(let i=0;i<4;i++){
        const angle=i*1.571+.55;stroke(g,b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r,b.x+Math.cos(angle)*r*1.55,b.y+Math.sin(angle)*r*1.55,color,1.5*s);
      }g.restore();
    }
  }
  function drawParticles(g,e,list,subtick=0){
    const s=e.scale;
    g.save();
    for(const v of list){
      const t=clamp(1-(v.life-subtick)/v.max), p=foot(e,v.x,v.y,v.lane),z=v.lift*t-20*t*t;
      const x=p.x+v.vx*t*s, y=p.y+(v.vy*t-z-v.height)*s;
      g.globalAlpha=Math.min(1,(1-t)*2);
      if(v.type==='deploy'&&v.ring){
        g.strokeStyle=v.color;g.lineWidth=(2-t)*s;g.beginPath();g.ellipse(p.x,p.y,(5+28*t)*s,(3+12*t)*s,0,0,Math.PI*2);g.stroke();
      }else if(v.type==='hit'){
        stroke(g,x,y,x-v.vx*.09*s,y-(v.vy-v.lift+40*t)*.09*s,v.color,Math.max(1,v.size*s));
      }else{
        g.fillStyle=v.color;g.fillRect(x,y,v.size*s,v.size*s);
      }
    }
    g.restore();
  }
  return {troopSize,bodyPose,position,foot,motion,fallen,drawStrike,drawParticles,miningCycles,miningContactPhase};
})();
