const MonarchRoster=UNITS.filter(u=>u.faction==='monarch');
FactionRegistry.register({
  id:'monarch',n:'모나크',english:'Monarch',lore:'테리토스 외부에서 온 자율 지능 기계 기사단',
  archive:['왕실의 기사들은 기체가 바뀌어도 이름과 기동 기록을 물려받는다. 천공성채에서 출격한 시종은 코리움을 운반한다.','선봉의 이동을 기억해 후속 기사가 한발 앞서 진입한다. 길목이 막히면 교대가 끊어진다.'],
  color:'#e3cea0',obj:'왕관',kind:'crown',token:'왕실 문장',active:true,released:true,recruitable:true,
  carrier:{art:'monarch'},trooper:{art:'monarch'},visuals:{rig:'M',heights:MonarchRoster.map(()=>49),back:'monarch-back.webp',hull:'monarch-hulls.webp'},
  audio:{flip:'metal',passive:'succession'},passives:['succession'],ai:{},balance:{stride:10,inherit:20},elites:MonarchRoster.map(u=>u.id)
});
// The catalog preview adds Monarch here. The BETA adapter registers it as a playable faction.
const reviewFactions=()=>FactionRegistry.active();
const Succession=(()=>{
  const same=(a,b)=>a.x===b.x&&a.y===b.y;
  const marks=()=>state.royalMarks??=[];
  const active=(u,p)=>marks().some(m=>m.side===u.side&&m.owner!==u.id&&same(m,p)&&m.round===state.round);
  function mark(u,p,delay){
    state.royalMarks=marks().filter(m=>m.round>=state.round);
    const round=state.round+delay;
    if(!marks().some(m=>m.round===round&&m.side===u.side&&m.owner===u.id&&same(m,p)))
      marks().push({x:p.x,y:p.y,side:u.side,owner:u.id,round});
  }
  function speed(u){
    return state?.phase==='action'&&u.inheritedAt===state.round?u.inheritedSpeed||0:0;
  }
  function enter(u,steps){
    if(state.phase!=='action'||!u.live||u.faction!=='monarch')return;
    const rules=FieldAbilities.settings(u),old=speed(u);
    const gain=active(u,u)?rules.inherit:steps>=2?rules.stride:0;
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
  return {active,mark,speed,enter,step};
})();
FieldAbilities.registerPassive({
  id:'succession',name:'계승',english:'Succession',icon:'speed',
  catalog:{tags:['이동','강화'],tactic:'선봉의 지난 경로를 후속 기사가 이어 밟으세요. 홀로 출격해도 두 칸 이동하면 효과가 납니다.'},
  describe:s=>'일반 이동 2칸부터 속도 +'+s.stride+'입니다. 다른 아군의 지난 라운드 기동 기록이나 왕의 깃발에 진입하면 +'+s.inherit+'입니다. 큰 값 하나만 이번 액션 종료까지 유지합니다.',
  modify:(u,key)=>key==='spd'?Succession.speed(u):0,
  events:{acceptedStep:Succession.step,actionEnd(u){delete u.inheritedSpeed;delete u.inheritedAt}}
});
