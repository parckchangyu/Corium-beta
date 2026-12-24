const MonarchRoster=UNITS.filter(u=>u.faction==='monarch');
FactionRegistry.register({
  id:'monarch',n:'모나크',english:'Monarch',lore:'테리토스 외부에서 온 자율 지능 기계 기사단',
  archive:['왕실의 기사들은 기체가 바뀌어도 이름과 기동 기록을 물려받는다. 천공성채에서 출격한 시종은 코리움을 운반한다.','선봉의 이동을 기억해 후속 기사가 한발 앞서 진입한다. 길목이 막히면 교대가 끊어진다.'],
  color:'#e3cea0',obj:'인장',kind:'crown',token:'인장',active:true,released:true,recruitable:true,
  carrier:{art:'monarch'},trooper:{art:'monarch'},visuals:{rig:'M',heights:MonarchRoster.map(()=>49),back:'monarch-back.webp',hull:'monarch-hulls.webp'},
  audio:{flip:'metal',passive:'succession'},passives:['succession'],ai:{},balance:{stride:10,inherit:20},elites:MonarchRoster.map(u=>u.id)
});
// The catalog preview adds Monarch here. The BETA adapter registers it as a playable faction.
const reviewFactions=()=>FactionRegistry.active();
const Succession=(()=>{
  const same=(a,b)=>a.x===b.x&&a.y===b.y;
  const marks=()=>state.royalMarks??=[];
  // round is the first usable round, never an expiry. A record is local
  // to the issuing side, knight and square. Repeated passes do not stack.
  const eligible=(u,p,m)=>m.side===u.side&&m.owner!==u.id&&same(m,p)&&m.round<=state.round;
  const active=(u,p)=>marks().some(m=>eligible(u,p,m));
  function tint(u){
    if(u.royalTint!=null)return u.royalTint;
    // Fallback for isolated previews with no real deployment event.
    const peers=(state?.captains||[]).filter(v=>v.side===u.side&&v.live&&v.faction==='monarch');
    const used=peers.filter(v=>v.royalTint!=null).map(v=>v.royalTint);
    const free=[0,1,2].filter(i=>!used.includes(i));
    const i=peers.filter(v=>v.royalTint==null).indexOf(u);
    return free[Math.max(0,i)]??0;
  }
  function deployed(u){
    const used=new Set(state.captains.filter(v=>v!==u&&v.live&&v.side===u.side).map(v=>v.royalTint));
    const prior=marks().find(m=>m.side===u.side&&m.owner===u.id)?.tint;
    u.royalTint=prior!=null&&!used.has(prior)?prior:tint(u);
    // A returning knight may need a new slot. Keep their entire path
    // paired to the portrait without changing the identity check.
    for(const m of marks())if(m.owner===u.id&&m.side===u.side)m.tint=u.royalTint;
  }
  function mark(u,p,delay,kind='move'){
    const round=state.round+delay;
    const m=marks().find(m=>m.side===u.side&&m.owner===u.id&&same(m,p));
    if(m){
      m.round=Math.min(m.round,round);
      if(kind!=='move')m.kind=kind;
      return m;
    }
    const fresh={x:p.x,y:p.y,side:u.side,owner:u.id,round,kind,tint:tint(u)};
    marks().push(fresh);
    return fresh;
  }
  function speed(u){
    return state?.phase==='action'&&u.inheritedAt===state.round?u.inheritedSpeed||0:0;
  }
  function enter(u,steps,edict=false){
    if(state.phase!=='action'||!u.live||u.faction!=='monarch')return;
    const rules=FieldAbilities.settings(u),old=speed(u);
    // Consume on arrival even if a previous mark already granted max speed.
    // An edict applies directly to its recipient without stepping on the floor.
    const inherited=edict||active(u,u);
    if(inherited&&!edict)state.royalMarks=marks().filter(m=>!eligible(u,u,m));
    const gain=inherited?rules.inherit:steps>=2?rules.stride:0;
    if(gain<=old)return;
    u.inheritedAt=state.round;u.inheritedSpeed=gain;
    // One attack budget per order, fixed as soon as its first shot has fired.
    const order=u.order;
    if(order?.kind==='attack'&&!u.shotsFired&&!u.attackClosed)order.remaining=order.budget=attackCount(u);
    if(order?.kind==='guard'&&!u.intercepts)order.volleys=attackCount(u);
    FieldAbilities.cue('succession',u,gain-old);
  }
  function step(u){
    enter(u,u.motion.actual.length);
    mark(u,u,1);
  }
  return {active,mark,speed,enter,step,tint,deployed};
})();
FieldAbilities.registerPassive({
  id:'succession',name:'계승',english:'Succession',icon:'speed',
  catalog:{tags:['이동','강화'],tactic:'출격 초상화와 같은 색이 해당 기사의 표식입니다. 다른 아군 기사가 밟을 때까지 남습니다'},
  describe:s=>'일반 이동 2칸부터 속도 +'+s.stride+' · 다른 아군 표식을 밟으면 +'+s.inherit+'\n이동 표식은 다음 라운드부터 밟을 때까지 유지\n이번 액션에 가장 큰 효과만 적용',
  modify:(u,key)=>key==='spd'?Succession.speed(u):0,
  events:{acceptedStep:Succession.step,actionEnd(u){delete u.inheritedSpeed;delete u.inheritedAt}}
});
