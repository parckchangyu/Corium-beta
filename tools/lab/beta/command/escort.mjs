// Keep the old key for saved rosters, cooldowns, sound and LAB tuning.
export function engine(source,one){
  const edit=(a,b)=>{source=one(source,a,b)};
  edit("'서약의 방패','Oath Shield'","'왕실 호위','Royal Escort'");
  edit('다른 아군 엘리트에게 보호막을 줍니다. 대상이 계승 중이면 흡수량이 1.5배가 됩니다.',
    '아군 엘리트에게 보호막 부여 · 계승 중 흡수량 ×1.5. 보호막으로 기본 공격이나 경계를 막으면 한 번 반격. 호위 기사 생존과 아군의 시야 필요');
  const defs='  function defaults(){return Object.fromEntries([...entries]';
  edit(defs,`  entries.get('SM01').rule.catalog={tags:['방어','공격'],revision:'1.590'};
  // Bind a single reaction to this exact shield, never to a unit's next shield.
  const escorts=new WeakMap();
  function canEscort(u,t,s){
    if(!t.id||t.id===u.id||t.side!==u.side)return false;
    const old=current(t,'shield');
    return !old||old.strength<=0||(!escorts.has(old)&&old.strength<=s.power*FieldAbilities.stat(u,'atk')*(Succession.speed(t)?1.5:1));
  }
  function riposte(hit,shield,hits){
    const escort=escorts.get(shield),enemy=hit.source,ally=hit.target;
    if(!escort||!hits||hit.skill||hit.spread||hit.protecting||!enemy?.id||enemy.side===ally.side)return;
    const {guard,deployment,inherited,s}=escort;
    if(!guard.live||guard.deployment!==deployment||!state.captains.includes(guard)||!targetAlive(enemy))return;
    const n=hits.length;
    // Use the protected tile's line of fire, and resolve in the same damage batch.
    deal(guard,enemy,s,hits,ally);
    if(hits.length===n)return;
    escorts.delete(shield);
    const cue=feedback(guard,enemy,s,'impact'),m=row(s);
    Object.assign(cue,{src:tilePosition(ally),riposte:true,inherited,label:'호위 반격'});
    m.ripostes=(m.ripostes||0)+1;
  }
`+defs);
  edit("case 'oath':return !!t.id&&t.id!==u.id&&t.side===u.side;","case 'oath':return canEscort(u,t,s);");
  edit("case 'oath':status(t,{...s,effect:'shield',source:u,power:s.power*(Succession.speed(t)?1.5:1)});break;",`case 'oath':{
        const inherited=!!Succession.speed(t),old=current(t,'shield');
        status(t,{...s,effect:'shield',source:u,power:s.power*(inherited?1.5:1)});
        const shield=current(t,'shield');
        if(shield&&shield!==old)escorts.set(shield,{guard:u,deployment:u.deployment,inherited,s});
        break;
      }`);
  edit('  function mitigation(hit){','  function mitigation(hit,hits){');
  edit('row(shield).absorbed+=n;if(n>0){','row(shield).absorbed+=n;if(n>0){riposte(hit,shield,hits);');
  edit("case 'oath':case 'shield':return current(t,'shield')?0:risk(t)*(1+injury);",
    "case 'oath':return shieldLeft(t)?0:risk(t)*(1+injury+(Succession.speed(t)?0.5:0));\n      case 'shield':return current(t,'shield')?0:risk(t)*(1+injury);");
  return source;
}
export function battle(s,one){
  return one(s,'SeasonActives.mitigation(hit);group.push(hit);','SeasonActives.mitigation(hit,hits);group.push(hit);');
}
export function demo(s,one){
  const anchor="    if(t==='flash'&&metric?.casts){";
  return one(s,anchor,"    if(t==='oath'&&metric?.casts)return metric.ripostes?'반격 · 피해 '+number(metric.damage):'계승 · 보호막 ×1.5';\n"+anchor);
}
