// Combat events modulate music only. The board and its lighting are
// independent of attack timing, including when commands resume early.
globalThis.CoriumDirection=(()=>{
  'use strict';
  const tracks=new WeakMap();
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const ease=v=>clamp(v)**2*(3-2*clamp(v));
  const gate=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
  const visible=p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=7&&p.y<=7;
  const past=(now,at)=>Number.isFinite(at)?now-at:Infinity;
  function read(scene,now){
    let rank=0,incoming=0,peak=0;
    const accent=value=>{if(value>.005)rank=Math.max(rank,value)};
    for(const c of scene.ultimateCues||[]){
      const t=now-c.at;
      if(t<0||t>2.8)continue;
      if(c.faction==='union'&&c.tiles?.length===3){
        const lift=gate(t,.18,1.91,2.36),flight=gate(t,.68,2.02,2.29);
        const blast=gate(t,1.999,2.042,2.46);
        incoming=Math.max(incoming,lift);
        peak=Math.max(peak,blast);
        accent(gate(t,-.1,.52,2.82)*1.25+.56*lift+1.64*flight+1.8*blast);
      }else if(visible(c)){
        accent(1.56*gate(t,-.06,.25,1.34));
        peak=Math.max(peak,.51*gate(t,.16,.44,1.1));
      }
    }
    for(const f of scene.fallen||[]){
      const t=past(now,f.at);
      if(!f.id||f.id.startsWith('T-')||!visible(f)||t<0||t>1.08)continue;
      accent(2.10*gate(t,-.15,.47,1.08));
    }
    for(const u of scene.captains||[]){
      if(!u.live||!visible(u))continue;
      const wind=u.windup,t=past(now,wind?.at);
      if(wind&&t>=0&&t<(wind.duration||.45)){
        const f=t/(wind.duration||.45);
        accent(.42*ease(f+.25));
        incoming=Math.max(incoming,.38*f);
      }
      const h=u.impact,age=past(now,h?.at);
      if(age>=0&&age<.64&&h.result){
        const crit=h.result==='predicted',side=h.result==='intercept';
        const weight=crit?1.61:side?.68:h.result==='graze'?.49:.9;
        accent(weight*(1-ease((age-.10)/.54)));
        peak=Math.max(peak,gate(age,-.06,.035,crit?.38:.24)*(crit?.87:.30));
      }
    }
    for(const cue of scene.skillCues||[]){
      if(cue.side&&(cue.id==='SB02'||cue.effect==='trap'))continue;
      const t=now-cue.at;
      if(t<0||t>.61)continue;
      if(cue.phase==='cast'&&visible(cue.src))accent(.52*gate(t,-.03,.12,.46));
      if((cue.phase==='impact'||cue.phase==='release')&&(visible(cue)||visible(cue.src)))
        accent((cue.phase==='impact'?1.26:.73)*gate(t,-.09,.073,.61));
    }
    return {rank,peak,incoming};
  }
  function advance(scene,time,reduced,cinema){
    if(!scene||!Number.isFinite(time)||reduced||cinema||scene.phase!=='action'||scene.winner!=null){
      if(scene)tracks.delete(scene);
      return;
    }
    let s=tracks.get(scene);
    if(!s||s.round!==scene.round||time<s.time){
      s={time,round:scene.round,since:time,heat:0,decay:0};
      tracks.set(scene,s);
    }
    const dt=Math.min(.12,time-s.time);
    const {rank,peak,incoming}=read(scene,time);
    const start=gate(Math.max(time-s.since,scene.time||0),0,.23,.96);
    const target=clamp(start*.31+incoming*.81+peak*.56+rank*.32);
    s.heat+=(target-s.heat)*(1-Math.exp(-dt*(rank?10:3)));
    s.decay=Math.max(peak,s.decay*Math.exp(-dt*5));
    s.release=Number.isFinite(scene.left)?ease(scene.left/.79):1;
    s.time=time;s.peak=peak;s.incoming=incoming;
    if(typeof FieldMusic!=='undefined')FieldMusic.followAction?.(scene,time);
  }
  function frame(scene){return scene?.phase==='action'?tracks.get(scene):undefined}
  // Only small, direct hits on a surviving elite can recede early.
  // Keep all tactical outcomes, finishing blows and mixed receipts intact.
  function quietLoss(unit,hit){
    return !!(unit.id&&unit.live&&hit.amount>0&&hit.amount<unit.hp*.10&&
      !hit.critical&&!hit.protected&&hit.sacrifice==null&&hit.parts?.hit===hit.amount&&
      Object.keys(hit.parts).length===1);
  }
  // Text shares a single layout per paint. Reserve silhouettes, crowns,
  // health bars and the score area before placing a single point of damage.
  const placements=new WeakMap();
  function captions(scene,w,h,time,lookup){
    const blocked=[],reserved=[],gap=3;
    for(const group of [scene.captains,scene.troops])for(const u of group||[]){
      const hud=lookup(u);
      if(!hud||hud.hidden)continue;
      if(hud.rect)reserved.push(hud.rect);
      if(hud.body)blocked.push(hud.body);
    }
    const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))
                         *Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    const top=h>300?48:36;
    function place(key,cx,cy,width,height){
      const hw=Math.min(width/2+gap,w/2-1),hh=height/2+gap;
      const old=placements.get(key);
      const reuse=old&&old.w===w&&old.h===h&&time>=old.time&&time-old.time<=.28;
      let best=Infinity,pt;
      function tryAt(dx,dy){
        const x=clamp(cx+dx,hw+1,w-hw-1),y=clamp(cy+dy,top+hh,h-hh-2);
        const r={left:x-hw,right:x+hw,top:y-hh,bottom:y+hh};
        let cost=Math.abs(x-cx)+1.23*Math.abs(y-cy);
        if(reuse)cost+=.82*Math.hypot(x-old.x,y-old.y);
        for(const a of reserved)cost+=overlap(a,r)*3;
        for(const a of blocked)cost+=overlap(a,r)*.78;
        if(cost<best){pt={x,y,r};best=cost}
      }
      if(reuse)tryAt(old.dx,old.dy);
      tryAt(0,0);
      if(best>1){
        const dir=cx<w/2?-1:1;
        for(const d of [-1,0,1,2,-2]){
          const y=(height+6)*d;
          if(d)tryAt(0,y);
          for(const side of [dir,-dir]){
            tryAt(side*(hw+15),y);
            tryAt(side*(hw+35),y);
          }
        }
      }
      reserved.push(pt.r);
      placements.set(key,{x:pt.x,y:pt.y,dx:pt.x-cx,dy:pt.y-cy,w,h,time});
      return pt;
    }
    return {place};
  }
  return Object.freeze({advance,frame,read,captions,quietLoss});
})();
