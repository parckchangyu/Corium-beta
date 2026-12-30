// Profiles describe the equipment in each portrait. Timing comes from the resolved strike.
const EliteWeapons=(()=>{
  // Pelvis, shoulder, wrist, off hand, knee, muzzle height, hand reach; art pixels are at battlefield scale 1.
  const types={
    shield:[.30,-.38,.19,-.91,.78,20,10],field:[-.19,-.44,.35,.62,.30,22,12],
    baton:[.30,-1.02,.80,.32,.48,20,12],optic:[-.26,-.44,.40,.30,.33,26,17],
    fist:[.48,-.84,-.34,-.59,.72,21,11],twin:[.22,-1.04,.90,.86,.47,23,12],
    hammer:[.53,-1.18,.71,-.64,.88,24,13],spear:[.39,-.72,-.54,.55,.61,22,21],
    scope:[-.30,-.28,.18,.38,.56,29,23],auto:[-.21,-.40,.27,.51,.73,24,19],
    cannon:[-.44,-.31,.28,.71,.86,33,12],aim:[-.12,-.42,.25,.24,.24,27,14],
    coil:[-.25,-.68,.53,.47,.45,24,13],rifle:[-.16,-.32,.26,.38,.50,24,17],
    tool:[.16,-.45,.41,.27,.43,20,11],pistol:[-.14,-.57,.39,.11,.31,22,12],
    hook:[.39,-.89,.74,-.53,.64,22,15],dart:[-.13,-.50,.30,.18,.31,21,12],
    living:[.29,-.51,.46,-.49,.48,25,14],blade:[.36,-.93,.76,.27,.57,23,16],
    bow:[-.29,-.61,-.24,.83,.49,28,16],disc:[.28,-.91,.69,.37,.47,23,15],
    vine:[.34,-.73,.82,-.55,.55,23,17]
  };
  const names=new Map([["U01","shield"],["U02","shield"],["U03","fist"],["U04","optic"],["U05","fist"],["U06","blade"],["U07","hammer"],["U08","spear"],["U09","scope"],["U10","auto"],["U11","cannon"],["U12","scope"],["U13","optic"],["U14","auto"],["U15","field"],["U16","hammer"],["U17","pistol"],["U18","fist"],["U19","hammer"],["U20","fist"],["B01","shield"],["B02","spear"],["B03","spear"],["B04","fist"],["B05","fist"],["B06","hook"],["B07","spear"],["B08","fist"],["B09","scope"],["B10","pistol"],["B11","cannon"],["B12","fist"],["B13","hook"],["B14","fist"],["B15","baton"],["B16","baton"],["B17","fist"],["B18","field"],["B19","optic"],["B20","hook"],["A01","shield"],["A02","fist"],["A03","vine"],["A04","hammer"],["A05","twin"],["A06","spear"],["A07","fist"],["A08","spear"],["A09","bow"],["A10","cannon"],["A11","twin"],["A12","scope"],["A13","vine"],["A14","vine"],["A15","vine"],["A16","spear"],["A17","vine"],["A18","fist"],["A19","vine"],["A20","vine"],["M01","shield"],["M02","shield"],["M03","shield"],["M04","fist"],["M05","spear"],["M06","blade"],["M07","blade"],["M08","blade"],["M09","hammer"],["M10","fist"],["M11","blade"],["M12","scope"],["M13","pistol"],["M14","hammer"],["M15","shield"],["M16","shield"],["M17","fist"],["M18","fist"],["M19","spear"],["M20","fist"]]);
  function trace(g,type,s,t,weight,color,edge){
    g.strokeStyle=color;g.fillStyle=edge;g.lineWidth=s*weight*(1-t)+s*.7;
    const r=s*(6+11*t),a=1-t;
    if(type==='shield'||type==='fist'||type==='hammer'||type==='baton'){
      g.beginPath();g.ellipse(0,0,r*.65,r*(type==='hammer'?1.24:.83),0,-1.35,1.35);g.stroke();
      if(type==='hammer'||type==='fist')for(let i=-1;i<2;i++)g.fillRect(r*(.7-Math.abs(i)*.23),i*r*.77,3*s*a,2*s);
    }else if(type==='spear'||type==='dart'||type==='bow'){
      g.beginPath();g.moveTo(-r*1.9,-s*2);g.lineTo(r*.48,0);g.lineTo(-r*1.9,s*2);g.fill();
    }else if(['twin','blade','hook','disc'].includes(type)){
      g.beginPath();g.arc(-2*s,0,r,-1.32,.85);g.stroke();
      if(type==='twin'){g.beginPath();g.arc(-6*s,4*s,r*.78,-1.10,.76);g.stroke()}
    }else if(['field','optic','coil','living','tool','vine'].includes(type)){
      g.beginPath();g.moveTo(-r,0);g.bezierCurveTo(-r*.3,-r*.8,r*.2,r*.7,r*.62,0);g.stroke();
    }else{
      g.beginPath();g.moveTo(-r,0);g.lineTo(r*(type==='scope'?1.5:.6),0);g.stroke();
      if(type==='cannon'){g.beginPath();g.ellipse(0,0,r*.5,r,0,0,2*Math.PI);g.stroke()}
    }
  }
  return {type:id=>names.get(id),types,trace};
})();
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
    const chain=!troop&&unit.locomotion?.at===unit.stepAt?unit.locomotion:null;
    if(!Number.isFinite(t))return {x:unit.x,y:unit.y,moving:false};
    if(t>=1){
      // A sub-tick handoff keeps the gait alive, without changing tile occupancy.
      const continuing=chain?.exit&&unit.motion?.status==='moving'&&now<unit.stepAt+unit.stepDuration+.051;
      return {x:unit.x,y:unit.y,moving:!!continuing,progress:1,travel:1};
    }
    const x = troop ? unit.ix : unit.sx, y = troop ? unit.iy : unit.sy;
    // Brake only at a real stop, not at every intervening tile center.
    const rampIn=chain?.entry?0:.09,rampOut=chain?.exit?0:.09;
    const length=1-(rampIn+rampOut)/2;
    const f=troop||unit.motion?.autoMove&&chain&&!chain.regroup?t:t<rampIn?t*t/(2*rampIn*length):t>1-rampOut?1-(1-t)**2/(2*rampOut*length):(t-rampIn/2)/length;
    const dx=unit.x-x,dy=unit.y-y;
    const lane=!troop&&unit.passing ? .22*Math.sin(Math.PI*f):0;
    return {x:x+dx*f-dy*lane,y:y+dy*f+dx*lane,moving:true,progress:t,travel:f};
  }
  function foot(e, x, y, lane) {
    if(lane!=null&&e.surface){
      // Lane offsets are projected from their real world positions, so a
      // trooper at either edge of a slope still stands on the surface.
      const [a,b]=lanes[lane%lanes.length];
      return e.point(x+a/84+b/46,y-a/84+b/46);
    }
    const p=e.point(x,y);
    if(lane!=null){const offset=lanes[lane%lanes.length],a=(e.rotation||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);p.x+=(c*offset[0]+s*offset[1]*42/23)*e.scale;p.y+=(c*offset[1]-s*offset[0]*23/42)*e.scale}
    return p;
  }
  function motion(unit,e,now) {
    const beat=unit.strike,travel=position(unit,now);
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
        // Keep recoil in the original shot direction even if the next command
        // already moved the logical actor to another tile.
        const a=e.point(beat.sx??unit.x,beat.sy??unit.y),b=e.point(beat.tx,beat.ty);
        const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
        const dir=Math.sign(vx)||1;
        const followingMove=unit.stepAt!=null&&unit.stepAt+1e-8>=beat.at;
        const weight=followingMove?(travel.moving?1-smooth(travel.progress/.62):0):1;
        if(!followingMove)facing=dir;
        const drive=(beat.melee ? Math.sin(t*Math.PI*1.3)*(1-t)*11 : -Math.sin(Math.min(1,t*2.4)*Math.PI)*(1-t)*4)*weight;
        dx+=vx/len*drive;dy+=vy/len*drive;tilt+=dir*(beat.melee?.15:-.09)*Math.sin(t*Math.PI*2)*(1-t)*weight;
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
  // Screen-space heading contract for future directional rigs. 0=S (towards
  // camera), 4=E, 8=N, 12=W. Existing mirrored art remains unchanged.
  function heading16(dx,dy,fallback=0){
    const safe=Number.isFinite(fallback)?((Math.round(fallback)%16)+16)%16:0;
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<1e-6)return safe;
    return (Math.round(Math.atan2(dx,dy)*8/Math.PI)+16)%16;
  }
  const directionMemory=new WeakMap();
  function visualHeading(unit,e,{moving=false,target=null,defaultFacing=1,showcase=false}={}){
    let vector=directionMemory.get(unit);
    const choose=(x,y,fromX=unit.x,fromY=unit.y)=>{
      if(![x,y,fromX,fromY].every(Number.isFinite))return false;
      const dx=x-fromX,dy=y-fromY;
      if(Math.hypot(dx,dy)<1e-6)return false;
      vector={dx,dy};return true;
    };
    const startX=unit.id?unit.sx:unit.ix,startY=unit.id?unit.sy:unit.iy;
    if(!showcase){
      if(moving)choose(unit.x,unit.y,startX,startY);
      else if(unit.windup&&choose(unit.windup.tx,unit.windup.ty)){}
      else if(target&&choose(target.x,target.y)){}
      else if(unit.strike&&unit.strike.at>=(unit.stepAt??-Infinity))choose(unit.strike.tx,unit.strike.ty);
      else if(unit.stepAt!=null)choose(unit.x,unit.y,startX,startY);
    }
    if(!vector)return defaultFacing<0?12:4;
    directionMemory.set(unit,vector);
    const project=e.plane||e.point,a=project(unit.x,unit.y),b=project(unit.x+vector.dx,unit.y+vector.dy);
    return heading16(b.x-a.x,b.y-a.y,defaultFacing<0?12:4);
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
    const chain=unit.id&&unit.locomotion?.at===unit.stepAt?unit.locomotion:null;
    const walk=moving?Math.min(1,chain?.entry?1:.12+progress*10,chain?.exit?1:.12+(1-progress)*10):0;
    if(chain){
      // Smoothly plant the last foot across the endpoint instead of starting a
      // separate, abrupt idle/landing pose after the movement has finished.
      const age=now-unit.stepAt-unit.stepDuration;
      settle=chain.exit?0:.38*(age<0?smooth((age+.10)/.10):1-smooth(age/.15));
    }
    const phase=unit.id?travel:1.5*travel+.5*((unit.ix+unit.iy)&1);
    const next=unit.commands?.[(unit.actionIndex||0)+1];
    const prep=moving&&chain&&!chain.exit&&unit.motion?.arrived&&next==='attack'?.30*smooth((progress-.70)/.30):0;
    const followMove=moving&&unit.stepAt!=null&&unit.strike&&unit.stepAt+1e-8>=unit.strike.at?1-smooth(progress/.72):1;
    return {phase,walk,facing:turnTime<.5?heading.from:heading.to,turn:turnTime<1?Math.sin(Math.PI*turnTime):0,settle,
      wind:Math.max(prep,unit.windup?smooth((now-unit.windup.at)/unit.windup.duration):0),
      strike:attackAge>=0&&recoil<1?(1-recoil)**2*Math.cos(3.7*recoil)*followMove:0,
      hit:hitAge>=0&&hitAge<.23?(1-hitAge/.23)**2:0,
      knee:settle*.25+(moving?Math.max(0,1-progress*8)*.24:0),
      attackAge,hitAge,deposit:(now-unit.unloadedAt)/.40};
  }
  function fallen(g,e,body,now) {
    const age=now-body.at,fall=clamp(age/.54);
    const p=foot(e,body.x,body.y,body.lane),source=e.point(body.sx,body.sy);
    const direction=Math.sign(p.x-source.x)|| (body.side?-1:1),s=e.scale*(body.id?1:troopSize);
    return {depth:p.y-.1*s,draw(){
      const alpha=1-smooth(clamp((age-body.hold)/(body.duration-body.hold)));
      if(alpha<=0)return;
      const ease=1-(1-fall)**2, bounce=fall<1?Math.sin(fall*Math.PI):0;
      g.save();g.globalAlpha=alpha;
      g.translate(p.x+direction*ease*4*s,p.y+ease*2*s);
      g.fillStyle='#0b1c236e';g.beginPath();g.ellipse(direction*ease*6*s,1.3*s,(body.id?12:7)*s,(body.id?3:2)*s,0,0,Math.PI*2);g.fill();
      if(age<1.12&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
        const t=clamp(age/1.12),fleet=body.faction;
        g.save();g.scale(s,s);g.globalAlpha*=1-t;
        const count=body.id?8:3;
        if(!globalThis.CoriumPixi?.drawLocalVfx(g,'death-fragments',{t,faction:fleet,elite:!!body.id,direction,reduced:e.reduced,seed:body.at*1000},now))for(let i=0;i<count;i++){
          const a=i*2.4,dx=Math.cos(a)*(4+t*(body.id?21:9)),dy=Math.sin(a)*t*9;
          const rise=Math.sin(t*Math.PI)*(6+(i%4)*6),x=dx+direction*t*6,y=dy-rise;
          g.fillStyle=(colors[fleet]||colors.union)[i%2];
          if(fleet==='astra'){g.beginPath();g.moveTo(x-3,y);g.quadraticCurveTo(x,y-6,x+4,y-3);g.quadraticCurveTo(x+2,y,x-3,y);g.fill()}
          else if(fleet==='black_comet'){stroke(g,x,y,x-4*Math.cos(a),y-3*Math.sin(a),'#ffb168',1.8);g.fillRect(x,y,2.5,2)}
          else{g.save();g.translate(x,y);g.rotate(a*t);g.fillRect(-2,-1,4,2);g.restore()}
        }g.restore();
      }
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
    const [color,light]=sh.result==='predicted'?['#ffbf5c','#fff5c6']:(colors[sh.faction]||colors.union);
    const type=EliteWeapons.type(sh.eliteId),weapon=EliteWeapons.types[type];
    const a=foot(e,sh.x,sh.y,sh.lane),b=foot(e,sh.tx,sh.ty,sh.targetLane);
    if(weapon)a.x+=Math.sign(b.x-a.x)*weapon[6]*s;
    a.y-=(weapon?weapon[5]:sh.lane==null?26:17*troopSize)*s;b.y-=(sh.targetLane==null?25:16*troopSize)*s;
    const vx=b.x-a.x,vy=b.y-a.y,distance=Math.max(s,Math.hypot(vx,vy));
    const nx=vx/distance,ny=vy/distance, weight=(sh.lane==null?1:.56)*(sh.result==='intercept'?.66:sh.result==='graze'?.55:1);
    const instant=!melee&&sh.lane==null;
    g.save();g.lineCap='round';
    if(weapon){
      const contact=melee?b:a;
      g.save();g.translate(contact.x,contact.y);g.rotate(Math.atan2(vy,vx));
      g.globalAlpha*=1-t;EliteWeapons.trace(g,type,s,t,weight,color,light);g.restore();
    }
    if(melee&&(!weapon||['twin','blade','baton','hook'].includes(type))){
      // A tapered blade ribbon sweeps across the space between the attacker and target.
      const reach=Math.min(distance*.55,22*s),cx=b.x-nx*reach*.55,cy=b.y-ny*reach*.55;
      const angle=Math.atan2(vy,vx),sweep=-1.22+2.35*t;
      g.translate(cx,cy);g.rotate(angle);g.scale(1,.77);
      g.globalAlpha=Math.min(1,(1-t)*2.2);g.fillStyle=color;
      g.beginPath();g.arc(0,0,reach+4*s*weight,-1.5,sweep);g.arc(0,0,Math.max(0,reach-s),sweep,-1.5,true);g.closePath();g.fill();
      g.strokeStyle=light;g.lineWidth=2.2*s;g.beginPath();g.arc(0,0,reach+4*s*weight,Math.max(-1.5,sweep-.78),sweep);g.stroke();
    }else if(!melee){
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
  // Glyphs use native art pixels at the target's reprojected world contact.
  function drawSkill(g,e,cue,time){
    const age=time-cue.at;
    if(age<0||age>=.74||cue.effect==='trap'&&cue.side&&cue.phase!=='impact')return;
    const t=clamp(age/.74),cast=cue.phase==='cast',s=e.scale;
    const moving=['dash','push','evac','swap','pull'].includes(cue.effect);
    const a=e.point(cue.src.x,cue.src.y),b=e.point(cue.x,cue.y);
    const target=cue.arrival?e.point(cue.arrival.x,cue.arrival.y):b;
    const at=cast?a:b,ink=cue.side?'#ffc2a0':'#b9eaff';
    g.save();g.translate(at.x,at.y);g.scale(s,s);g.globalAlpha=(1-t)*.95;
    g.lineWidth=1.7;g.strokeStyle=ink;g.fillStyle=ink;
    const line=(x,y,dx,dy)=>{g.beginPath();g.moveTo(x,y);g.lineTo(dx,dy);g.stroke()};
    const oval=(x,y,rx,ry)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.stroke()};
    const r=6+(e.reduced?3:11*t);
    if(cast){
      for(const sign of [-1,1]){
        const x=sign*(13-6*t);line(x,-15,x,-10);line(x,-10,x-sign*4,-10);
      }
    }else if(moving){
      const start=cue.effect==='dash'||cue.effect==='swap'?a:b;
      const x=(start.x-at.x)/s,y=(start.y-at.y)/s,dx=(target.x-start.x)/s,dy=(target.y-start.y)/s;
      const f=e.reduced?1:Math.min(1,t*3);
      if(cue.effect==='pull'){g.setLineDash([3,2]);line((a.x-at.x)/s,(a.y-at.y)/s-12,dx*f,-12+dy*f);g.setLineDash([])}
      for(const k of [-3,2])line(x+dx*Math.max(0,f-.4),y-9+k+dy*Math.max(0,f-.4),x+dx*f,y-9+k+dy*f);
      oval(x+dx,y+dy,r,4);
      if(cue.effect==='swap'||cue.effect==='evac')oval(x,y,r,4);
    }else if(['heal','grove','drain'].includes(cue.effect)){
      g.strokeStyle=cue.effect==='drain'?'#d7a5f3':'#a1efb8';
      if(cue.effect==='drain'){
        const dx=(a.x-b.x)/s,dy=(a.y-b.y)/s;
        for(let i=0;i<3;i++){const f=(t*1.7+i/3)%1;oval(dx*f,dy*f-17-4*Math.sin(Math.PI*f),2,2)}
      }else if(cue.effect==='heal'){
        line(-5,-16-t*6,5,-16-t*6);line(0,-21-t*6,0,-11-t*6);
      }else for(const sign of [-1,1]){line(0,0,sign*r,-r);line(sign*r,-r,sign*(r-4),-r)}
    }else if(['shield','cover','bind','wall'].includes(cue.effect)){
      if(cue.effect==='shield'){
        g.strokeStyle='#a3edf5';g.beginPath();g.moveTo(-9,-23);g.lineTo(9,-23);g.lineTo(7,-12);g.lineTo(0,-7);g.lineTo(-7,-12);g.closePath();g.stroke();
      }else if(cue.effect==='cover'){for(const x of [-14,0,14]){line(x-4,-4,x,-12);line(x,-12,x+4,-4)}}
      else if(cue.effect==='bind'){for(const y of [-7,-13,-19])oval(0,y,8,3)}
      else for(const x of [-9,0,9]){line(x,0,x+3,-r);line(x+3,-r,x,-r-5)}
    }else if(['boost','overdrive','mark'].includes(cue.effect)){
      if(cue.effect==='mark'){
        for(const k of [-1,1]){line(k*r,-23,k*(r-4),-23);line(k*r,-23,k*r,-18);line(k*r,-8,k*(r-4),-8)}
      }else for(const x of [-6,0,6]){
        const y=-9-r+(cue.effect==='overdrive'?Math.abs(x):0);
        line(x, y+8,x,y);line(x,y,x-2,y+3);
      }
    }else if(['bomb','orbital','trap'].includes(cue.effect)&&cue.phase!=='impact'){
      if(cue.effect==='bomb'){
        const f=Math.min(1,t*2.6);
        g.fillRect((a.x-b.x)/s*(1-f)-2,(a.y-b.y)/s*(1-f)-19*Math.sin(f*Math.PI)-3,5,4);
      }else if(cue.effect==='orbital'){oval(0,0,10,5);line(-13,0,-7,0);line(13,0,7,0)}
      else g.fillRect(-4,-3,8,3);
    }else if(cue.effect==='damage'){
      line(-11+t*8,-28,5+t*5,-9);line(-8,-25,8,-9);
    }else{
      if(cue.effect==='orbital'){line(7,-65,0,-2);line(11,-56,2,-3)}
      oval(0,0,4+23*t,3+10*t);
      for(let i=0;i<6;i++){
        const theta=i*Math.PI/3,reach=r*(cue.effect==='burst'?1.5:1);
        const x=Math.cos(theta)*reach,y=Math.sin(theta)*reach*.5;
        line(x,y,x*1.4,y*1.4-(cue.effect==='burst'?0:4));
      }
    }
    g.restore();
  }
  function drawParticles(g,e,list,subtick=0){
    const s=e.scale;
    g.save();
    const angle=(e.rotation||0)*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle);
    for(const v of list){
      const t=clamp(1-(v.life-subtick)/v.max), p=foot(e,v.x,v.y,v.lane),z=v.lift*t-20*t*t;
      const vx=v.vx*cs+v.vy*sn*42/23,vy=v.vy*cs-v.vx*sn*23/42;
      const x=p.x+vx*t*s, y=p.y+(vy*t-z-v.height)*s;
      g.globalAlpha=Math.min(1,(1-t)*2);
      if(v.type==='deploy'&&v.ring){
        g.strokeStyle=v.color;g.lineWidth=(2-t)*s;g.beginPath();g.ellipse(p.x,p.y,(5+28*t)*s,(3+12*t)*s,0,0,Math.PI*2);g.stroke();
      }else if(v.type==='hit'){
        stroke(g,x,y,x-vx*.09*s,y-(vy-v.lift+40*t)*.09*s,v.color,Math.max(1,v.size*s));
      }else{
        g.fillStyle=v.color;g.fillRect(x,y,v.size*s,v.size*s);
      }
    }
    g.restore();
  }
  return {troopSize,bodyPose,position,foot,motion,heading16,visualHeading,fallen,drawStrike,drawSkill,drawParticles,miningCycles,miningContactPhase};
})();
