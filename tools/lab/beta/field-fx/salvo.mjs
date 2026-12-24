// All motion is evaluated analytically within the life of a recorded strike.
// Never schedule a projectile, replay a contact or read the live target pose.
export function salvoSpacing(id){
  if(id==='U10'||id==='U14')return .055;
  if(id==='U04'||id==='U13'||id==='B19')return .074;
  return 0;
}

function drawSalvo(sh,t,fit,start,b,flip,accent,offset,track,spacing,stroke){
  const age=t*(sh.duration||.26),fade=1-t;
  const block=sh.result==='intercept',graze=sh.result==='graze';
  const heavy=fit.kind==='lob'||fit.family==='hammer'||fit.family==='club';
  const rim=block?0xa3ebff:0xffbb64;
  if(fit.shot){
    // Sliding hot segments follow the very same parabola or bank as the
    // original tracer. Trails spread at midflight and meet at the snapshot.
    const shots=spacing===.055?3:spacing?2:1;
    const span=heavy?.15:fit.kind==='aim'?.072:.095;
    for(let j=0;j<shots;j++){
      const u=(age-spacing*j)/span;
      if(u<0||u>=1)continue;
      const sign=j===1?-flip:flip;
      const head=Math.min(1,u*1.48+.07),tail=Math.max(0,u*1.48-.48);
      stroke(f=>{
        const v=tail+(head-tail)*f,swell=v*(1-v)*4;
        const p=track(v);
        return j?offset(p,0,sign*.064*swell,.053*swell):p;
      },heavy?.088:spacing?.047:.035,j?0xffdc90:accent,1-u*u);
      if(j&&u<.55){
        const flash=1-u/.55;
        stroke(f=>offset(start,.23*flash*f,.068*sign*f,.04*f),.069,0xffcc72,flash);
      }
    }
  }else if(!block&&!graze&&!fit.thrust&&
      ['blade','claw','twin'].includes(fit.family)&&t>.19&&t<.91){
    // Curving reverse edge on recovery. No second flash at the victim.
    const u=(t-.19)/.72,lead=1-(1-u)**2;
    stroke(f=>{
      const v=lead*(.31+.69*f);
      return offset(b,-.09-.27*v*v,flip*(.32-.68*v),.22*Math.sin(v*Math.PI)-.19*v);
    },.065*(1-.58*u),accent,Math.sin(Math.PI*u)*.96);
  }
  if(block||graze||heavy||(!fit.shot&&fit.family==='shield')){
    // Braced and glancing blows break sideways. Weighty impacts kick a
    // low pair of hot fragments out, skip once, then cool on the ground.
    for(const side of [-1,1]){
      if(graze&&side!==flip)continue;
      const v0=Math.max(0,t-.17*fade);
      stroke(f=>{
        const u=v0+f*(t-v0),h=u<.65?1.6*u*(.65-u):2*(u-.65)*(1-u);
        return offset(b,(block?-.49:graze?.12:.24)*u,side*(heavy?.56:.39)*u,
          h*(side>0?1.7:1.1)-Math.min(u/.65,1)*.31);
      },heavy?.049:.035,rim,.95*(1-t*t));
    }
  }
}

export function salvo(s,one){
  const at='export function drawStrike(';
  s=one(s,at,salvoSpacing.toString()+'\n'+drawSalvo.toString()+'\n'+at);
  // Leave room for the existing tactical strips, even with many troops.
  s=one(s,'ribbon.face=',`const volleys=new Set();
 ribbon.volley=key=>{if(volleys.has(key)||used>=96)return false;volleys.add(key);return true};
 ribbon.extra=(path,w,col,o)=>{if(remaining<=0||used>=112)return false;remaining--;ribbon(path,w,col,o);return true};
 let remaining=0;
 ribbon.face=`);
  s=one(s,'used=0;camera.getWorldDirection','remaining=22;volleys.clear();used=0;camera.getWorldDirection');
  const anchor='const block=sh.result===\'intercept\';';
  s=one(s,anchor,anchor+`
 const detailed=!low&&readLead&&overlap<.39&&(!crowding||crowding.size<=6)&&
    !['miss','evade','blocked'].includes(sh.result)&&
    strip.volley?.(sh.side+'/'+sh.eliteId+'/'+sh.deployment+'/'+sh.take);
 const spacing=detailed&&fit.shot?salvoSpacing(sh.eliteId):0;
 if(detailed&&!fit.shot)drawSalvo(sh,t,fit,start,b,flip,accent,offset,null,0,strip.extra);`);
  s=one(s,'const path=f=>{\n     const u=t*.88+(1-t*.88)*f;', 'const track=u=>{');
  const tracer='ribbon(path,thick*(sh.bypass?.74:aim?.48:bow?.54:.74),accent,fade);';
  s=one(s,tracer,`const path=f=>track(t*.88+(1-t*.88)*f);
   ribbon(path,thick*(sh.bypass?.74:aim?.48:bow?.54:.74),accent,fade*(spacing?.58:1));
   if(detailed)drawSalvo(sh,t,fit,start,b,flip,accent,offset,track,spacing,strip.extra);`);
  s=one(s,'globalThis.CoriumBattleArt?.shot(point,sh','if(!strip.volley||detailed)globalThis.CoriumBattleArt?.shot(point,sh');
  return one(s,"rhythm==='finish',ribbon);","rhythm==='finish',ribbon,spacing);");
}

export function salvoRenderer(s,one){
  s=one(s,'function shot(point,sh,t,start,b,fit,variant,finish,ribbon){',
    'function shot(point,sh,t,start,b,fit,variant,finish,ribbon,spacing=0){');
  s=one(s,'items.push({start,t,ax,az,fit,sign});',
    'items.push({start,t,ax,az,fit,sign,step:spacing/(sh.duration||.26),count:spacing===.055?3:spacing?2:1});');
  s=one(s,'for(const {start,t,ax,az,fit,sign} of list){','for(const {start,t,ax,az,fit,sign,step,count} of list){');
  s=one(s,'const side=hand*(.043+.48*t),back=.146+.087*t;', `for(let j=0;j<count;j++){
        if(t<step*j)break;
        eject((t-step*j)/(1-step*j),j);
      }
      function eject(t,j){
      const side=hand*(.043+(.48-.057*j)*t),back=.146+.087*t;`);
  const flash="if(t>.14&&t<.53)put('gilt',q,[.085,.058,.54*sin(PI*(t-.14)/.39)]);";
  s=one(s,flash,flash+'\n      }');
  const crew='const a=point(sh.x,sh.y,.48),b=point(sh.tx,sh.ty,.40);';
  s=one(s,crew,`const a=!sh.eliteId&&sh.lane!=null?lanePoint(sh.x,sh.y,sh.lane):point(sh.x,sh.y,.48);
      const b=sh.targetLane!=null?lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.40);
      let tracer=false;
      if(!low&&!sh.eliteId&&!paint.reduced&&paint.particles&&t<.78&&!sh.bypass&&
        !['miss','evade','blocked'].includes(sh.result)&&(!paint.crowding||paint.crowding.size<=6)){
        const arc=sh.kind==='근접',side=sh.side?-1:1;
        tracer=paint.ribbon.extra(f=>{
          const u=arc?f:Math.min(1,.14+1.21*t+.39*f),p=a.clone().lerp(b,u);
          const h=Math.sin(Math.PI*u);
          p.y+=h*(arc?.13:.06);
          if(arc)p.x+=h*side*.14;
          return p;
        },arc?.041:.028,color,.82*(1-t/.78));
      }`);
  s=one(s,"else {const end=a.clone().lerp(b,clamp(t*3));beam(i,", "else if(!tracer){const end=a.clone().lerp(b,clamp(t*3));beam(i,");
  // drawStrike already reaches the hull. Keep just the local incandescent
  // fragments here so the old rigid second ray can't cross an obstacle.
  return one(s,"if(hit?.from)beam(i,point(hit.from.x,hit.from.y,.42),p,0xffcb8e,.025,(1-age)*.7)",`
        if(hit?.from&&!low&&paint.particles&&!paint.reduced&&age<.68){
          const from=point(hit.from.x,hit.from.y,.42),bay=paint.bay(side)??p;
          const angle=Math.atan2(from.z-bay.z,from.x-bay.x);
          for(const sign of [-1,1])paint.ribbon.extra(f=>{
            const u=age*(.8+.6*f),dist=.11+.48*u;
            const q=bay.clone();
            q.x+=Math.cos(angle+sign*.63)*dist;
            q.z+=Math.sin(angle+sign*.63)*dist;
            q.y+=.84*u-.89*u*u;
            return q;
          },.046,0xffbd76,.96*(1-age/.68));
        }
      `);
}
