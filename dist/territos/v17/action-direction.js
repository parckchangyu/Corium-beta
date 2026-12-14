// The match clock is the only source of time. The director follows public
// events only. It never queues commands or changes the simulation camera.
globalThis.CoriumDirection=(()=>{
  'use strict';
  const shots=new WeakMap();
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const ease=v=>clamp(v)**2*(3-2*clamp(v));
  const gate=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
  const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p.y);
  const visible=p=>valid(p)&&p.x>=0&&p.y>=0&&p.x<=7&&p.y<=7;
  const mix=(a,b,t)=>a+(b-a)*t;
  const middle=(a,b,t=.5)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
  const past=(now,at)=>Number.isFinite(at)?now-at:Infinity;
  function read(scene,now){
    const list=[];
    let incoming=0,peak=0;
    function add(kind,p,rank,light=0,color=0){
      if(!visible(p)||!(rank>.005))return;
      list.push({kind,x:p.x,y:p.y,rank,light,color});
    }
    for(const c of scene.ultimateCues||[]){
      const t=now-c.at;
      if(t<0||t>2.8)continue;
      if(c.faction==='union'&&c.tiles?.length===3){
        const [tip,l,r]=c.tiles;
        const q=middle(tip,middle(l,r),.54);
        const lift=gate(t,.18,1.91,2.36);
        incoming=Math.max(incoming,lift);
        const blast=gate(t,1.999,2.042,2.46);
        peak=Math.max(peak,blast);
        add('arrival',q,gate(t,-.1,.52,2.82)*1.25+.56*lift+1.8*blast,.18*lift+blast,1);
      }else{
        const flash=gate(t,.16,.44,1.1);
        add(c.faction,c,1.56*gate(t,-.06,.25,1.34),flash*.73,c.faction==='astra'?-1:1);
        peak=Math.max(peak,.51*flash);
      }
    }
    for(const f of scene.fallen||[]){
      const t=past(now,f.at);
      if(!f.id||f.id.startsWith('T-')||t<0||t>1.08)continue;
      add('fall',f,1.44*gate(t,-.15,.14,1.08),.52*gate(t,-.04,.04,.31),1);
    }
    for(const u of scene.captains||[]){
      if(!u.live||!visible(u))continue;
      const wind=u.windup,t=past(now,wind?.at);
      if(wind&&t>=0&&t<(wind.duration||.45)){
        const f=t/(wind.duration||.45);
        // A visible preparatory pose is public. Never read an enemy's order.
        add('gather',u,.42*ease(f+.25));
        incoming=Math.max(incoming,.38*f);
      }
      const h=u.impact,age=past(now,h?.at);
      if(age>=0&&age<.64&&h.result){
        const crit=h.result==='predicted',side=h.result==='intercept';
        const rank=crit?1.61:side?.68:h.result==='graze'?.49:.9;
        const other={x:h.sx,y:h.sy},p=visible(other)?middle(u,other,.24):u;
        const flare=gate(age,-.06,.035,crit?.38:.24);
        add(crit?'critical':'exchange',p,rank*(1-ease((age-.10)/.54)),flare*(crit?.92:side?.42:.33),side?-1:crit?2:1);
        peak=Math.max(peak,flare*(crit?.87:.30));
      }
    }
    for(const cue of scene.skillCues||[]){
      if(cue.side&& (cue.id==='SB02'||cue.effect==='trap'))continue;
      const t=now-cue.at;
      if(t<0||t>.61)continue;
      if(cue.phase==='cast')add('cast',cue.src,.52*gate(t,-.03,.12,.46),0);
      if(cue.phase==='impact'||cue.phase==='release'){
        const strong=cue.phase==='impact',p=visible(cue)?cue:cue.src;
        add('skill',p,(strong?1.26:.73)*gate(t,-.09,.073,.61),gate(t,0,.075,.33)*(strong?.68:.26),cue.side?1:-1);
      }
    }
    list.sort((a,b)=>b.rank-a.rank||a.y-b.y||a.x-b.x);
    const lead=list[0];
    const second=lead&&list.find(x=>x.rank>=Math.max(.28,lead.rank*.46)&&near(x,lead)>1.65);
    return {lead,second,peak,incoming};
  }

  // Use two pools of light for simultaneous exchanges. Only the strongest
  // action can pull the framing. Interpolate the optical center separately
  // from its magnification to keep a new hit from snapping the board.
  function advance(scene,time,cam,w,h,locked,reduced,cinema){
    if(!scene||!Number.isFinite(time)||reduced||cinema||scene.phase!=='action'||scene.winner!=null){
      if(scene)shots.delete(scene);
      return;
    }
    let s=shots.get(scene);
    if(!s||s.round!==scene.round||time<s.time||s.camera!==cam||s.w!==w||s.h!==h){
      s={time,round:scene.round,camera:cam,w,h,scale:1,x:0,y:0,energy:0,heat:0,
         since:time,lock:false,manual:false,hold:0,lead:null,second:null};
      shots.set(scene,s);
    }
    const dt=clamp(time-s.time,0,.12);
    const {lead,second,peak,incoming}=read(scene,time);
    const approach=(v,b,k)=>mix(v,b,1-Math.exp(-dt*k));
    const age=Math.max(time-s.since,scene.time||0);
    const start=gate(age,0,.23,.96);
    const ending=Number.isFinite(scene.left)?ease(scene.left/.79):1;
    // A broad exchange needs a wider frame, especially across opposite
    // corners. Smooth the split as weaker flashes expire.
    const spread=lead&&second?clamp((near(lead,second)-1.65)/2.8):0;
    s.spread=approach(s.spread||0,spread,spread?12:4);
    s.release=ending;
    s.decay=Math.max(peak,(s.decay||0)*Math.exp(-dt*5));
    s.time=time;s.second=second;
    if(lead){
      const keep=s.lead&&time<s.hold&&near(lead,s.lead)>1.65&&lead.rank<s.lead.rank*1.27;
      if(!keep){
        if(!s.lead||near(lead,s.lead)>1.65)s.hold=time+.31;
        s.lead=lead;
      }else{
        s.lead={...s.lead,light:s.lead.light*Math.exp(-dt*15)};
        s.second=lead;
      }
    }else if(s.lead){
      s.lead={...s.lead,light:s.lead.light*Math.exp(-dt*14)};
    }
    s.peak=peak;s.incoming=incoming;
    s.energy=approach(s.energy,clamp(.31*start+(lead?.rank||0)*.87)*ending,lead?11:4.4);
    s.heat=approach(s.heat,clamp(start*.31+incoming*.81+peak*.56+(lead?.rank||0)*.32),lead?10:3);
    s.lock=locked;
    if(typeof FieldMusic!=='undefined')FieldMusic.followAction?.(scene,time);
    // User pans, pinch and orbit win for the rest of this action phase.
    if(cam.zoom!=null||cam.dx||cam.dy||cam.orbit)s.manual=true;
    if(locked||s.manual||dt===0)return;
    const flying=scene.voyages?.some(v=>v&&time>=v.at&&time-v.at<1.2);
    const cue=s.lead;
    const split=s.spread;
    const attention=cue&&s.second?middle(cue,s.second,.4):cue;
    const turn=(4-(scene.site?.[0]||0))*Math.PI/2;
    const a=Math.sin(turn),b=Math.cos(turn);
    const u=attention?attention.x-3.5:0,v=attention?attention.y-3.5:0;
    const fx=clamp((u*(b+a)+v*(a-b))/6,-1,1);
    const fy=clamp((u*(b-a)+v*(b+a))/6,-1,1);
    const effort=flying?0:s.energy*ending*(1-.74*split);
    const zoom=1+(.061+.046*incoming+.034*peak)*effort;
    const release=(1-ending)*9;
    s.scale=approach(s.scale,zoom,zoom>s.scale?6.2:4.2+release);
    s.x=approach(s.x,-fx*effort*Math.min(w*.047,h*.082),4.7+release);
    s.y=approach(s.y,-fy*effort*h*.049,4.7+release);
  }
  function view(scene,cam,base){
    const s=shots.get(scene);
    if(!s||s.camera!==cam||scene.phase!=='action'||(s.scale===1&&!s.x&&!s.y))return cam;
    return {...cam,zoom:Math.min(2.60,Math.max(base,cam.zoom||0)*s.scale),dx:(cam.dx||0)+s.x,dy:(cam.dy||0)+s.y};
  }
  function frame(scene){return scene?.phase==='action'?shots.get(scene):undefined}
  return Object.freeze({advance,frame,read,view});
})();
