// The two timers share the action clock. Flash threatens a location. Fuse
// threatens a unit, so an evasive step carries the danger to a new tile.
const blindSeconds=2;
export const rows=[
  ['FU05',['U08','U15'],'섬광탄','Flashbang','flash','area',3,1,0,.6,.20,3,
   '섬광이 터질 때 반경 안에 있는 적 엘리트는 '+blindSeconds+'초간 기본 공격과 경계 타격을 놓칩니다. 이동과 스킬은 가능합니다',
   '경계 중인 적의 발밑을 노린 뒤 섬광이 터지면 돌입하세요','blast','제어 설치',
   'M3 4l3 3m6-5v4m9-2-3 3M2 11h4m12 0h4M5 18l3-3m11 3-3-3M12 7l-1 3-3 1 3 1 1 4 1-4 3-1-3-1zM12 19v3'],
  ['FB05',['B03','B18'],'도화선','Live Fuse','fuse','enemy',3,1,.60,1.5,.25,3,
   '회피해도 따라가는 폭탄을 붙입니다. 폭발 범위 안의 적 엘리트만 타격하며 한 명만 남으면 피해가 절반으로 줄어듭니다',
   '합류 직전의 적에게 붙이세요. 폭탄이 붙었다면 동료에게서 떨어지세요','blast','공격 설치',
   'M13 7a7 7 0 1 0 4 4l2-2-4-4zM17 7c2-1-1-4 3-4m0 3 2 1M8 11l3 3-2 1 3 3M13 7l4 4']
];

// Insert these fragments at the same hooks in the player and frozen study
// worker. A detached charge never attaches to a fresh deployment with the
// same roster ID. Dropping the charge also cannot cancel it by withdrawing.
export function engine(source,one){
  const before=(anchor,code)=>{source=one(source,anchor,code+'\n'+anchor)};
  before("      case 'overdrive':return u.curhp>",`      case 'fuse':return !!t.id&&!state.zones.some(z=>z.effect==='fuse'&&z.host===t);`);
  before("      case 'burst':pulse(",`      case 'flash':case 'fuse':{
        const z={source:u,s,effect:s.effect,x:t.x,y:t.y,createdAt:state.elapsed,until:state.elapsed+s.duration};
        if(s.effect==='fuse')z.host=t;
        state.zones.push(z);
        break;
      }`);
  before('      const expired=z.expiresRound!=null?',`      if(z.effect==='fuse'&&z.host){
        z.x=z.host.x;z.y=z.host.y;
        if(!z.host.live||!state.captains.includes(z.host))z.host=null;
      }`);
  // Count at detonation so moving apart actually mitigates the hit. A nearby
  // worker must neither amplify the charge nor take collateral damage.
  before("        if(['orbital','bomb','bell'].includes(z.effect))pulse",`        if(z.effect==='fuse'){
          const targets=areaTargets(z.source,z.s,z).filter(v=>v.id&&v.side!==z.source.side);
          const charge=targets.length===1?{...z.s,power:z.s.power/2}:z.s;
          feedback(z.source,z,charge,'impact');
          for(const v of targets)deal(z.source,v,charge,hits,z);
        }
        if(z.effect==='flash'){
          const cue=feedback(z.source,z,z.s,'impact');
          cue.links=[];
          for(const v of state.captains){
            if(!v.live||v.side===z.source.side||!inArea(z,v,z.s.radius))continue;
            status(v,{...z.s,duration:${blindSeconds},source:z.source});
            v.windup=null;
            cue.links.push(tilePosition(v));
          }
        }`);
  before("      case 'grove':return areaTargets",`      case 'flash':return areaTargets(u,s,t).reduce((n,v)=>{
        if(!v.id||v.side===u.side||current(v,'flash'))return n;
        return n+(v.order?.kind==='attack'||v.order?.kind==='guard'?4:1)+(dist(t,v)===0 ? .25 : 0);
      },0);
      case 'fuse':return 1+injury+2*areaTargets(u,s,t).filter(v=>v.id&&v!==t&&v.side!==u.side).length;`);
  before("    return [body,...living()",`    if(s.effect==='fuse'){
      const enemy=v=>v?.id&&v.live&&v.side!==u.side;
      return enemy(body)?body:state.captains.find(v=>enemy(v)&&!dist(v,p));
    }`);
  before("    for(const z of state.zones)if(z.source.side!==u.side&&['bomb','orbital']",`    for(const z of state.zones){
      if(z.source.side===u.side)continue;
      if(z.effect==='flash'&&inArea(z,p,z.s.radius))danger+=4;
      if(z.effect==='fuse'){
        if(z.host===u)danger+=4*living().filter(v=>v.id&&v!==u&&v.side===u.side&&inArea(p,v,z.s.radius)).length;
        else if(inArea(z,p,z.s.radius))danger+=4;
      }
    }`);
  return source;
}
export function abilities(source,one){
  // Area fire needs the same home-berth lock as a direct hostile target.
  return one(source,"s.target==='enemy'||['burst','bomb','orbital','trap','bell']", "s.target==='enemy'||s.effect==='flash'||['burst','bomb','orbital','trap','bell']");
}
export function battle(source,one){
  // Consume each due volley slot on its normal cadence. No queue delay,
  // catch-up burst or movement restriction, including guard and hull fire.
  source=one(source,'function orderedStrike(cp,outcome,to,hits,power){',`function flashDenies(cp){
  const blind=SeasonActives.current(cp,'flash');
  if(!blind)return false;
  const metric=SeasonActives.row(blind);
  metric.deniedShots=(metric.deniedShots||0)+1;
  cp.windup=null;
  cp.feedback={at:state.elapsed,text:'실명',color:'#ffedad'};
  return true;
}
function orderedStrike(cp,outcome,to,hits,power){
  if(power>0&&outcome.target&&outcome.result!=='evade'&&flashDenies(cp))return;`);
  source=one(source,"    if(remaining>1e-8){\n      if(outcome.result==='evade')",`    if(remaining>1e-8){
      if(SeasonActives.current(cp,'flash')){cp.windup=null;continue}
      if(outcome.result==='evade')`);
  source=one(source,'      const target={...aim,side:1-cp.side};',`      if(flashDenies(cp))continue;
      const target={...aim,side:1-cp.side};`);
  source=one(source,'    const bind=SeasonActives.current(u,\'bind\');if(bind&&targetAlive(u))',`    const blind=u.live&&SeasonActives.current(u,'flash');
    if(blind&&state.phase==='action')SeasonActives.row(blind).controlSeconds+=dt;
    const bind=SeasonActives.current(u,'bind');if(bind&&targetAlive(u))`);
  return one(source,'function eliteActionsPending(){',`function eliteActionsPending(){
  // Keep the visible countdown on the action clock, including skill-only turns.
  if(state.zones?.some(z=>z.effect==='flash'||z.effect==='fuse'))return true;`);
}

export function demo(source,one){
  source=one(source,'  const frames=new Map();',`  activeTypes.add('flash');activeTypes.add('fuse');
  const frames=new Map();`);
  source=one(source,"      if(t==='trap'){route(enemy,[target]);",`      if(t==='flash'){
        schedule(1.35,()=>strike(enemy,actor));
        schedule(2.15,()=>strike(enemy,actor));
        schedule(3.45,()=>strike(enemy,actor));
      }
      if(t==='fuse'){
        foe(5,5,'U07');
        schedule(1.05,()=>FieldAbilities.playerSkill(1,enemy,point(4,5),'C09'));
      }
      if(t==='trap'){route(enemy,[target]);`);
  source=one(source,"      releaseAt=.35;end=releaseAt+",`      if(t==='flash'){releaseAt=.35;end=3.95;return true}
      if(t==='fuse'){releaseAt=.35;end=3.1;return true}
      releaseAt=.35;end=releaseAt+`);
  return one(source,"    if(t==='standard'&&metric?.casts)",`    if(t==='flash'&&metric?.casts){
      if(SeasonActives.current(enemy,'flash'))notes.push('실명 · 타격 차단 '+(metric.deniedShots||0)+'회');
      else if(metric.deniedShots)notes.push('타격 '+metric.deniedShots+'회 차단 · 실명 종료');
      else notes.push('섬광 예고');
    }
    if(t==='fuse'&&metric?.casts){
      const struck=all().filter(v=>v.side!==actor.side&&hp(v)<v.initialHP).length;
      notes.push(struck?'폭발 · 적 '+struck+'기 타격':enemy.x===4?'회피한 적을 따라 이동':'도화선 부착');
    }
    if(t==='standard'&&metric?.casts)`);
}
export function catalog(source,one){
  source=one(source,'const powerLabel={',"const powerLabel={fuse:'2명 이상일 때 피해',");
  source=one(source,"const conditions={",`const conditions={flash:'폭발 전에 범위를 벗어나면 실명하지 않습니다',fuse:'다른 폭탄이 붙어 있으면 지정할 수 없습니다. 대상이 쓰러지거나 철수하면 그 자리에 폭탄이 남습니다',`);
  source=one(source,"['대상',targetNames[s.target]||s.target]",`['대상',s.effect==='fuse'?'적 엘리트':targetNames[s.target]||s.target]`);
  return one(source,"    if(s.duration)list.push([['orbital','bomb','bell']",`    if(s.effect==='flash')list.push(['실명','${blindSeconds}초']);
    if(s.duration)list.push([['flash','fuse','orbital','bomb','bell']`);
}
