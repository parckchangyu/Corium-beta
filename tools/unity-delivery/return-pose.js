// Field presentation only. The simulation owns the route, clock and arrival.
;globalThis.CoriumFieldPolish=(()=>{
  'use strict';
  const ease=q=>q<=0?0:q>=1?1:q*q*(3-2*q);
  function returning(u,p){
    return u.locomotion?.regroup&&u.locomotion.at===u.stepAt&&u.stepDuration>0&&
      p.field&&!p.relock&&!p.forced&&!p.backStep&&!u.passing;
  }
  function turn(u,p){
    if(!p.moving||!returning(u,p)||!Number.isFinite(p.progress)||!Number.isFinite(p.turn))return;
    // A half-turn needs a longer plant than a small correction. The travel
    // clock is untouched, including both acceleration ramps at route ends.
    const weight=ease((Math.abs(p.turn)-.24)/(Math.PI-.24));
    p.rejoinSpan=.32+weight*(u.id[0]==='A'?.16:u.id[0]==='M'?.115:.14);
    return ease(p.progress/p.rejoinSpan);
  }
  function body(plan,u,p,now){
    if(!returning(u,p))return;
    const span=p.rejoinSpan,gait=plan.gait;
    if(span&&gait?.bend){
      const start=u.locomotion.entry?0:.045,end=u.locomotion.exit?0:.045;
      const strike=start+gait.beats.front*(1-start-end);
      gait.bend.turned=p.turn*ease(p.progress/span);
      gait.bend.atHeel=p.turn*(1-ease(strike/span));
    }
    if((plan.name!=='walk'&&plan.name!=='idle')||plan.contact||u.windup||p.miss||
       now-(u.impact?.at??-Infinity)<.32||now-(u.strike?.at??-Infinity)<.32)return;
    // The eyes find the post first. The shoulders follow the gaze, while the
    // opposite hip holds the supporting leg. Settle across walk -> idle.
    const arc=span?p.turn/Math.PI:0;
    const lead=span?arc*ease(p.progress/(span*.34))*(1-ease((p.progress/span-.34)/.66)):0;
    const end=now-u.stepAt-u.stepDuration;
    const stop=u.locomotion.exit?0:ease((end+.11)/.11)*(1-ease(end/.17));
    if(!lead&&!stop)return;
    const add=(name,x,y,z)=>{
      const v=plan.offsets[name]??=[0,0,0];
      v[0]+=x;v[1]+=y;v[2]+=z;
    };
    add('head',-1.45*stop,11*lead,.8*lead);
    add('chest',2.2*stop,6*lead,-3.1*lead);
    add('pelvis',-.75*stop,-2.5*lead,1.35*lead);
  }

  // Unity replaces the opaque terrain pass. Reproject only fresh contacts,
  // never the whole trail, and cap the cost during a dense exchange.
  function tracks(g,e,i,time,contact,low){
    const marks=i.stageSteps,region=Math.max(0,Math.min(3,Math.floor((e.stage-1)/5)));
    if(!marks?.length||!i.stageWind||!e.point||e.reduced||globalThis.CORIUM_VIEW?.particles===false)return;
    const k=e.scale||1;
    let left=low?6:14;
    function fleck(x,y,z,w,h,c,o){
      if(o<.055||!left)return;
      const p=e.point(x,y),a=Math.max(1,Math.round(w*46*k)),b=Math.max(1,Math.round(h*46*k));
      const px=Math.round(p.x-a*.5),py=Math.round(p.y-b*.5-z*45*k);
      if(px>i.w||py>i.h||px+a<0||py+b<0)return;
      g.fillStyle='#'+c.toString(16).padStart(6,'0');
      g.globalAlpha=o*.84;
      g.fillRect(px,py,a,b);left--;
    }
    function ground(x,y,w,h,a,c,o){fleck(x,y,0,w,h,c,o*.78)}
    g.save();
    try{
      for(let n=marks.length-1;n>=0&&left;n--){
        const m=marks[n],age=time-m.at;
        if(age>=0&&age<.55)contact(m,age,region,i.stageWind,ground,fleck,low);
      }
    }finally{g.restore()}
  }
  return {turn,body,tracks};
})();
