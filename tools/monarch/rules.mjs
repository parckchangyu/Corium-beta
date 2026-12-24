// Extend the shared player and the 5×5 frame together. Fail closed on an upstream change.
export function one(src,key,replacement){
  const parts=src.split(key);
  if(parts.length!==2)throw Error('Expected one anchor: '+key);
  return parts.join(replacement);
}
export function movement(src){
  src=one(src,'hand.splice(index,1);state.captains.push(cp);',
    "hand.splice(index,1);state.captains.push(cp);if(cp.faction==='monarch')Succession.deployed(cp);");
  src=one(src,'holder.nextMoveAt=clock+interval;',
    "holder.nextMoveAt=clock+interval;if(holder.faction==='monarch')Succession.enter(holder,0);");
  const key='m.actual.push(next);m.remaining--;m.path.shift();m.waits=0;';
  return one(src,key,key+"\n    if(cp.faction==='monarch')FieldAbilities.emit('acceptedStep',cp);");
}
export function abilities(src){
  // U11 has a two-cell basic attack. Do not extend the bonus to the other holders at two cells.
  src=one(src,"'3칸 이상 떨어진 적에게 피해가 18% 증가합니다',.18,(u,t)=>attackDistance(u,t)>=3",
    "'3칸 이상 떨어진 적에게 피해가 18% 증가합니다. 린 메이전은 2칸에서 적용됩니다',.18,(u,t)=>u.id==='U11'?attackDistance(u,t)===2:attackDistance(u,t)>=3");
  src=one(src,"['evade','dash','swap']","['evade','dash','swap','breakthrough']");
  return one(src,"['burst','bomb','orbital','trap']","['burst','bomb','orbital','trap','bell']");
}
export function actives(src){
  src=one(src,'t.x=p.x;t.y=p.y;t.stepAt=state.elapsed;', "t.x=p.x;t.y=p.y;if(t.id&&t.faction==='monarch')Succession.enter(t,0);t.stepAt=state.elapsed;");
  src=one(src,'u.locomotion=null;u.x=t.x;u.y=t.y;', "u.locomotion=null;u.x=t.x;u.y=t.y;if(u.faction==='monarch')Succession.enter(u,0);");
  src=one(src,"A:'astra'}[id[1]]","A:'astra',M:'monarch'}[id[1]]");
  src=one(src,"['C08','FA02']","['C08','FA02','FM01']");
  src=one(src,'  function defaults()',`
  define('FM01','왕의 깃발','Royal Standard','standard','tile',3,0,0,1,.15,2,'빈칸에 깃발 설치 · 다른 아군 기사가 밟을 때까지 유지','후속대가 들어갈 빈칸','pin','skill');
  define('FM02','기사단 돌파','Knightly Advance','breakthrough','tile',3,0,0,0,.1,2,'직선상의 빈 아군 기동 기록 또는 깃발까지 돌파해 계승합니다. 속박 중에는 쓸 수 없습니다.','막히지 않은 직선 경로','speed','thrust');
  define('SM01','서약의 방패','Oath Shield','oath','ally',2,0,.75,4,.15,2,'다른 아군 엘리트에게 보호막을 줍니다. 대상이 계승 중이면 흡수량이 1.5배가 됩니다.','먼저 진입한 아군','guard','guard');
  define('SM02','심판의 종','Judgment Bell','bell','area',3,1,.70,1,.25,3,'지정 구역에 공진 신호를 예고합니다. 지연 후 중심의 적에게는 1.5배 피해를 줍니다.','이동 경로가 제한된 적','strike','impact');
  function defaults()`);
  src=one(src,"['swap','evade','dash']","['swap','evade','dash','breakthrough']");
  src=one(src,"      case 'dash':return dashPath(u,t);",`
      case 'dash':return dashPath(u,t);
      case 'standard':return vacancy(t)&&!inHomeBerth(u,t)&&!inHomeBerth({side:1-u.side},t)&&!Succession.active(u,t);
      case 'breakthrough':return !current(u,'bind')&&dashPath(u,t)&&Succession.active(u,t);
      case 'oath':return !!t.id&&t.id!==u.id&&t.side===u.side;`);
  src=one(src,"      case 'dash':relocate(u,t);row(s).moves++;break;",`
      case 'dash':relocate(u,t);row(s).moves++;break;
      case 'standard':Succession.mark(u,t,0,'standard');break;
      case 'breakthrough':relocate(u,t);row(s).moves++;break;
      case 'oath':status(t,{...s,effect:'shield',source:u,power:s.power*(Succession.speed(t)?1.5:1)});break;`);
  src=one(src,"['orbital','bomb'].includes(z.effect)","['orbital','bomb','bell'].includes(z.effect)");
  src=one(src,'else if(t.side!==u.side)deal(u,t,s,hits,z);',"else if(t.side!==u.side)deal(u,t,s.effect==='bell'&&!dist(t,z)?{...s,power:s.power*1.5}:s,hits,z);");
  src=one(src,"case 'shield':return current(t,'shield')","case 'oath':case 'shield':return current(t,'shield')");
  src=one(src,"case 'dash':return Math.max","case 'standard':return state.captains.some(v=>v.live&&v.side===u.side&&v!==u&&v.route?.some(p=>!dist(p,t)))?2:0;\n      case 'breakthrough':case 'dash':return Math.max");
  return one(src,"case 'bomb':case 'orbital':case 'burst':return","case 'bell':case 'bomb':case 'orbital':case 'burst':return");
}
