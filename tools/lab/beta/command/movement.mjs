// Tuning shares the season registry with the playable build and the study worker.
const rootSeconds=3;
export const rows=[
  ['FA05',['A06','A15'],'가시 덫','Briar Snare','snare','tile',3,0,.65,8,.15,3,
   '덫을 처음 밟은 적 한 기에게 피해를 주고 '+rootSeconds+'초 동안 속박합니다. 시전자는 적이 잃은 체력만큼 회복합니다',
   '퇴로를 예측해 덫을 깔거나, 적을 덫 위로 밀어내세요','resonance','설치 제어 공격 회복',
   'M3 4l4 5-4 1 6 5-4 1 7 5 7-5-4-1 6-5-4-1 4-5M12 3l-3 7 3 4 3-4-3-7ZM12 14v7'],
  ['FM05',['M06','M16'],'퇴로 각인','Royal Reversal','backstep','tile',2,1,.55,0,.15,3,
   '출발 칸 주변을 타격하고 상하좌우로 빠져나옵니다. 다음 라운드가 끝나기 전에 다른 아군 기사가 출발 칸을 밟으면 계승합니다',
   '적이 선봉을 에워싸면 길을 열고 후속 기사를 진입시키세요','thrust','이동 공격 강화',
   'M2 6l4 3 3-5 3 5 4-3-2 8H4L2 6ZM5 17h7m2 3 7-5-4-3M2 21h6']
];
export function engine(s,one){
  const before=(anchor,code)=>{s=one(s,anchor,code+'\n'+anchor)};
  before('  function legal(u,t,s){',`  // Both ends of the dash and the whole corridor must be clear of docks.
  const atDock=p=>inOrderBerth({side:0},p)||inOrderBerth({side:1},p);
  function departureLane(u,t){
    if(atDock(u)||current(u,'bind')||RolePassives.suppressed(u)||!dashPath(u,t))return false;
    for(let i=1;i<=dist(u,t);i++){
      if(atDock({x:u.x+Math.sign(t.x-u.x)*i,y:u.y+Math.sign(t.y-u.y)*i}))return false;
    }
    return true;
  }`);
  before("      case 'standard':return vacantFor",`      // Invisible enemy snares must not change placement legality or leak via AI.
      case 'snare':return !atDock(u)&&!atDock(t)&&vacantFor(u,t)&&
        !state.zones.some(z=>z.effect==='snare'&&z.source.side===u.side&&!dist(z,t));
      case 'backstep':return departureLane(u,t);`);
  before("      case 'standard':Succession.mark",`      case 'backstep':{
        const from=tilePosition(u);
        for(const foe of living()){
          if(foe.side!==u.side&&inArea(u,foe,s.radius))deal(u,foe,s,hits);
        }
        Succession.mark(u,from,0);Succession.mark(u,from,1);
        relocate(u,t);Succession.enter(u,0);row(s).moves++;
        break;
      }`);
  // A hidden snare must not act as a wall placement detector.
  s=one(s,'&&!state.zones.some(z=>!dist(z,t));',
    "&&!state.zones.some(z=>!dist(z,t)&&(z.effect!=='snare'||z.source.side===u.side));");
  before("      if(z.effect==='grove'&&state.elapsed",`      if(z.effect==='snare'&&!expired){
        const intruder=living().find(t=>t.side!==z.source.side&&!dist(t,z)&&!baseImmune(t));
        if(!intruder)return true;
        const cue=feedback(z.source,intruder,z.s,'impact');
        cue.drain=!!(z.source.live&&state.captains.includes(z.source));
        const old=current(intruder,'bind');
        if(!old||old.until<state.elapsed+${rootSeconds})
          status(intruder,{...z.s,effect:'bind',duration:${rootSeconds},power:0,source:z.source});
        deal(z.source,intruder,z.s,hits,z);
        if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
        return false;
      }`);
  // The confirmed amount already accounts for armor, shields, sacrifice and overkill.
  before("    if(s.effect==='drain')heal",`    if(s.effect==='snare'&&actual>0&&hit.source.live&&state.captains.includes(hit.source))
      heal(hit.source,hit.source,actual,s,hit.target);`);
  before("      case 'standard':return state.captains",`      case 'snare':{
        let value=0;
        for(const e of enemies){
          if(dist(e,t)!==1||current(e,'bind'))continue;
          const inbound=dist(u,t)<dist(u,e);
          const hauling=e.carry>0&&border(state.site[e.side]).some(p=>dist(t,p)<dist(e,p));
          value=Math.max(value,hauling?4:inbound&&e.motion?.status==='moving'?3:inbound?1:0);
        }
        return value;
      }
      case 'backstep':{
        const nearby=enemies.filter(e=>!baseImmune(e)&&inArea(u,e,s.radius));
        if(!nearby.length)return 0;
        const safer=risk(u)-risk(t),gap=nearest(t)-nearest(u);
        return Math.max(0,nearby.length+2*safer+gap+(Succession.active(u,t)?2:0));
      }`);
  // Score from the same origin that validation uses for a queued post-move cast.
  before("        const targets=s.target==='self'",`        const future=(s.effect==='backstep'||s.effect==='snare')?plannedOrigin(u,'skill/'+s.id):u;
        const position=future===u?u:{...u,...tilePosition(future),planningUnit:u};`);
  s=one(s,'?attackCells(u,s.range):living();','?attackCells(position,s.range):living();');
  return one(s,'const n=score(u,s,t,enemies);','const n=score(position,s,t,enemies);');
}

export function abilities(s,one){
  const anchor='    if((planning?inOrderBerth(u,origin):inHomeBerth(u,origin))';
  s=one(s,anchor,`    if(s.effect==='backstep'&&(RolePassives.suppressed(u)||SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    if((s.effect==='snare'||s.effect==='backstep')&&(inOrderBerth(u,origin)||inOrderBerth({side:1-u.side},origin)))return {name:'BASE LOCKED'};
${anchor}`);
  return one(s,"if(cellKey(unit)!==startCell&&['dash','evade','swap','breakthrough'].includes(s.effect))",
    "if(cellKey(unit)!==startCell&&(s.effect==='backstep'||['dash','evade','swap','breakthrough'].includes(s.effect)))");
}

export function battle(s,one){
  s=one(s,"return effect==='dash'||effect==='swap'","return effect==='backstep'||effect==='dash'||effect==='swap'");
  // A caster preparing to leave is not an idle swap partner. Otherwise an
  // adjacent follower swaps at tick 1 and invalidates the caster's whole lane.
  const exchange='    ally.route=[tilePosition(mover)];';
  s=one(s,exchange,`    if(['skill/FM05','skill/FB03'].includes(ally.commands?.[0]))continue;
${exchange}`);
  const claim='    const key=cellKey(next),intent={cp,next,key};';
  s=one(s,claim,`${claim}
    const departing=occupied.get(key);
    if(departing?.side===cp.side&&state.castQueue?.some(r=>r.unit===departing&&(r.id==='FM05'||r.id==='FB03'))){
      m.status='waiting';motionNote(cp,'이동 대기');continue;
    }`);
  const anchor="(['wall','standard','evac'].includes(skill?.effect)";
  return one(s,anchor,`(['backstep','snare'].includes(skill?.effect)&&
         (inOrderBerth(cp,cp.skillTargets[key])||inOrderBerth({side:1-cp.side},cp.skillTargets[key])))||
        ${anchor}`);
}

export function demo(s,one){
  const active="  const activeTypes=new Set('";
  s=one(s,active,active+'snare backstep ');
  const start="      if(t==='standard'){";
  s=one(s,start,`      if(t==='snare'){
        actor.curhp=Math.floor(actor.hp*.42);
        enemy.x=4;target=point(3,5);
        route(enemy,[target]);
        schedule(.95,()=>stepElites([enemy]));
      }
      if(t==='backstep'){
        enemy.x=2;enemy.y=4;target=point(4,5);
        actor.demoDeparture=tilePosition(actor);
        ally=unit('M03',0,2,6);
        route(ally,[tilePosition(actor)]);
        schedule(1.05,()=>stepElites([ally]));
      }
${start}`);
  s=one(s,"Math.max(1.4,skill.duration||0)","Math.max(1.4,t==='snare'?2.25:skill.duration||0)");
  // Keep the footprint on the departure square even after the knight dashes.
  s=one(s,'range=skill&&attackDistance(actor,p)<=skill.range;',
    'range=skill&&attackDistance(actor.demoDeparture||actor,p)<=skill.range;');
  s=one(s,'const area=skill&&skill.radius&&attackDistance(target,p)<=skill.radius;',
    'const area=skill&&skill.radius&&attackDistance(actor.demoDeparture||target,p)<=skill.radius;');
  const outcome="    const knight=t==='standard'?ally:actor;";
  return one(s,outcome,`    if(t==='snare'&&metric?.casts)notes.push(SeasonActives.current(enemy,'bind')?'가시 덫 발동 · 속박 ${rootSeconds}초':'가시 덫 설치');
    if(t==='backstep'&&metric?.casts)return Succession.speed(ally)?'계승 · 속도 '+ally.spd+' → '+FieldAbilities.stat(ally,'spd'):'출발 칸 각인 · 피해 '+number(metric.damage);
    const knight=t==='standard'||t==='backstep'?ally:actor;`);
}

export function catalog(s,one){
  s=one(s,'  const conditions={',`  const conditions={snare:'정박 칸 밖의 빈칸에 설치합니다. 적에게는 발동 전까지 보이지 않습니다',
    backstep:'정박 칸과 장애물, 유닛을 지나갈 수 없습니다. 속박 또는 제압 중에는 사용할 수 없습니다',`);
  return one(s,"if(s.radius)list.push(['효과 반경',s.radius+'칸']);",
    "if(s.radius)list.push([s.effect==='backstep'?'출발 칸 반경':'효과 반경',s.radius+'칸']);");
}
