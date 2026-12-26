// Season-one definitions are shared by the collection, player, AI and archived LAB engines.
const SeasonActives=(()=>{
  const entries=new Map(),briefs={"C01":"남은 체력이 가장 적은 엘리트 우선 타격","C03":"빈칸까지 직선 돌진","C04":"적을 뒤로 한 칸 밀기","C05":"이동 봉쇄 · 공격은 가능","C07":"받는 피해를 보호막으로 흡수","C08":"이번 라운드 공격력 증가","C09":"직접 사용 · 적 사거리 밖 한 칸 우선","FU01":"표식이 찍힌 적에게 추가 피해","FU02":"주변 아군과 트루퍼 피해 감소","FU03":"아군과 사거리가 겹친 적 타격","FU04":"아군 속박 해제 후 한 칸 당겨 보호막 부여","FU05":"적 엘리트의 기본 공격과 경계를 2초간 무력화","SU01":"예고한 구역을 위성으로 폭격","SU02":"아군 엘리트를 베이스로 후송","FB01":"적을 내 쪽으로 한 칸 당기기","FB02":"잠시 후 폭발하는 폭탄 투척","FB03":"화물 탈취 또는 엘리트 사격 후 한 칸 후퇴","FB04":"가장 많이 뺏을 수 있는 보호막 우선","FB05":"적을 따라가며 폭발 · 한 명만 맞으면 피해 절반","SB01":"최대 체력 12%를 소모해 공격력 증가","SB02":"적이 밟으면 폭발하는 지뢰 설치","FA01":"구역 안 아군을 매초 회복","FA02":"장벽으로 양쪽의 이동 차단","FA03":"정화·회복 · 해로운 효과, 낮은 체력 비율 순","FA04":"최대 체력 10%를 써서 부상자 최대 2기 회복","FA05":"첫 적을 3초 속박 · 준 피해만큼 회복","SA01":"예상 회복량이 가장 큰 적 우선 타격","SA02":"다른 아군 엘리트와 자리 교환","FM01":"다른 아군 기사가 깃발을 밟으면 계승","FM02":"다른 아군의 표식까지 직선 돌파 후 계승","FM03":"다른 아군 기사 즉시 계승 · 이번 액션만","FM04":"참격 · 다음 라운드부터 표식 활성 · 계승 시 ×1.5","FM05":"주변 타격 후 후퇴 · 출발 칸에 즉시 표식","SM01":"아군 보호막과 반격 1회 · 계승 시 보호막 ×1.5","SM02":"예고한 구역을 타격 · 중심 피해 ×1.5"};
  function define(id,name,english,effect,target,range,radius,power,duration,castTime,cooldownRounds,description,policy,icon,sfx){
    const faction={U:'union',B:'black_comet',A:'astra',M:'monarch'}[id[1]];
    const tuning={range,radius,power,duration,castTime,cooldownRounds};
    const rule={id,name,english,effect,target,...tuning,description,policy,icon,sfx,faction,
      durationUnit:['C08','FA02','FM01'].includes(id)?'turn':'second',
      // Retain S-prefixed keys for saved cooldowns, tuning, sound and animation.
      category:faction?'세력 전용':'공통',
      condition:(u,t)=>legal(u,t,configured(rule)),apply:(u,t,hits)=>activate(u,t,configured(rule),hits)};
    rule.brief=briefs[id];entries.set(id,{rule,tuning});FieldAbilities.registerSkill(rule);
  }
  define('C01','강타','Heavy Strike','damage','enemy',1,0,1.20,0,.25,3,'사거리 안에서 남은 체력이 가장 적은 적 엘리트를 공격합니다. 없으면 트루퍼를 노립니다','낮은 체력의 적','strike','slash');
  define('C03','돌진','Dash','dash','tile',2,0,0,0,.10,2,'빈칸까지 직선으로 돌진합니다','교전 거리 확보','speed','thrust');
  define('C04','넉백','Knockback','push','enemy',1,0,0,0,.15,2,'적을 반대 방향의 빈칸으로 한 칸 밀어냅니다','아군 주변의 적','move','impact');
  define('C05','속박','Bind','bind','enemy',3,0,0,5,.15,2,'대상의 이동을 제한합니다. 공격은 가능합니다','이동 중인 적과 운반병','lock','mineHit');
  define('C07','보호막','Barrier','shield','self',0,0,.85,4,.15,2,'자신에게 피해를 먼저 흡수하는 보호막을 부여합니다','피격 직전의 자신','guard','shield');
  define('C08','격노','Enrage','boost','self',0,0,.50,1,.15,2,'이번 라운드가 끝날 때까지 자신의 공격력을 높입니다','공격을 시작하기 직전의 자신','spark','recharge');
  define('C09','긴급 회피','Evasive Step','evade','tile',1,0,0,0,0,3,'액션 중 누르면 주변 8칸 중 적 사거리 밖의 빈칸으로 우선 이동합니다','공격 범위나 예고된 위험 구역에서 벗어날 때','speed','withdraw');
  define('FU01','집중 사격','Focus Fire','mark','enemy',3,0,.20,4,.25,2,'표식이 있는 적에게 가하는 피해가 증가합니다','아군 화망 안의 적','pin','shot');
  define('FU02','전술 엄호','Tactical Cover','cover','self',0,1,.22,4,.15,2,'주변 아군 엘리트와 트루퍼가 받는 피해를 줄입니다','교전 중인 호송대','cover','shield');
  define('FB01','고철 갈고리','Scrap Hook','pull','enemy',3,0,0,0,.25,2,'적을 자신 쪽의 빈칸으로 한 칸 끌어옵니다','적 운반병과 후열','hook','haul');
  define('FB02','고철 폭탄','Scrap Bomb','bomb','area',3,1,.85,.8,.20,2,'투척한 폭탄이 지연 후 주변에서 폭발합니다','광산 주변의 적 밀집','bomb','blast');
  define('FA01','생명의 씨앗','Seed of Life','grove','area',3,1,.27,3,.25,2,'지정 구역의 아군을 매초 회복합니다','부상자가 모인 칸','sprout','resonance');
  define('FA02','뿌리 장벽','Root Barrier','wall','tile',3,0,0,2,.25,2,'빈칸에 장벽을 세워 시전 라운드와 다음 라운드 종료까지 양측의 이동을 막습니다','적의 다음 진입 칸','wall','mineHit');
  define('SU01','위성 포격','Orbital Strike','orbital','area',5,1,1.25,1.1,.35,3,'표적을 예고한 뒤 궤도에서 폭격합니다','원거리 적 집결지','orbital','blast');
  define('SU02','긴급 후송','Emergency Evacuation','evac','ally',3,0,0,0,.30,3,'아군 엘리트를 아군 베이스의 빈칸으로 후송합니다','빈사 상태의 아군 엘리트','withdraw','departure');
  define('SB01','엔진 과부하','Engine Overdrive','overdrive','self',0,0,.55,4,.15,2,'최대 체력의 12%를 소모해 잠시 공격력을 높입니다','체력 여유가 있는 교전','engine','thrust');
  define('SB02','고물 지뢰','Scrap Mine','trap','tile',2,0,1.30,8,.25,2,'빈칸에 적이 진입하면 폭발하는 지뢰를 설치합니다','적 채굴·운반 동선','trap','blast');
  define('SA01','생명 흡수','Life Drain','drain','enemy',2,0,.80,0,.25,2,'예상 회복량이 가장 큰 적을 타격합니다. 실제 가한 피해의 절반만큼 자신을 회복합니다','부상 시 가까운 적','drain','resonance');
  define('SA02','공명 전이','Resonance Shift','swap','ally',3,0,0,0,.20,2,'다른 아군 엘리트와 위치를 교환합니다','위험한 아군을 안전한 칸으로','swap','recharge');

  define('FM01','왕의 깃발','Royal Standard','standard','tile',3,0,0,1,.15,2,'빈칸에 깃발 설치 · 다른 아군 기사가 밟을 때까지 유지','후속대가 들어갈 빈칸','pin','skill');
  define('FM02','기사단 돌파','Knightly Advance','breakthrough','tile',3,0,0,0,.1,2,'직선상의 빈 아군 기동 기록 또는 깃발까지 돌파해 계승합니다. 속박 중에는 쓸 수 없습니다.','막히지 않은 직선 경로','speed','thrust');
  define('SM01','왕실 호위','Royal Escort','oath','ally',2,0,.75,4,.15,2,'아군 엘리트에게 보호막 부여 · 계승 중 흡수량 ×1.5. 보호막으로 기본 공격이나 경계를 막으면 한 번 반격. 호위 기사 생존과 아군의 시야 필요','먼저 진입한 아군','guard','guard');
  define('SM02','심판의 종','Judgment Bell','bell','area',3,1,.70,1,.25,3,'지정 구역에 공진 신호를 예고합니다. 지연 후 중심의 적에게는 1.5배 피해를 줍니다.','이동 경로가 제한된 적','strike','impact');
  define(...["FU03","교차 포화","Crossfire","crossfire","enemy",3,0,0.85,0,0.22,2,"다른 아군 엘리트도 기본 공격할 수 있는 적을 함께 조준합니다","먼저 아군의 사거리를 겹치고 표식을 남기세요","skill-FU03","shot"]);
  entries.get("FU03").rule.catalog={"tags":["공격","강화"],"revision":"1.570"};
  define(...["FU04","구조 와이어","Rescue Line","rescue","ally",3,0,0.54,3,0.15,3,"2~3칸 떨어진 아군 엘리트의 속박을 풀고 내 쪽으로 한 칸 당깁니다. 구조한 아군에게 보호막을 줍니다","아군이 끌려올 칸을 비우세요. 속박은 풀 수 있지만 제압된 아군은 당길 수 없습니다","skill-FU04","shield"]);
  entries.get("FU04").rule.catalog={"tags":["방어","이동"],"revision":"1.580"};
  define(...["FB03","털고 튀기","Hit and Run","heist","enemy",2,0,0.5,0,0.2,3,"적 트루퍼의 화물을 전부 빼앗거나 적 엘리트를 사격한 뒤 적 반대편으로 한 칸 빠집니다","등 뒤에 빈칸을 남기세요. 빈손인 트루퍼나 정박한 운반병은 노릴 수 없습니다","skill-FB03","haul"]);
  entries.get("FB03").rule.catalog={"tags":["공격","이동","약탈"],"revision":"1.580"};
  define(...["FB04","부품 뜯기","Salvage","strip","enemy",1,0,0.68,4,0.2,2,"위력 한도 안에서 빼앗을 수 있는 보호막이 가장 큰 적을 노립니다. 같으면 남은 체력이 적은 적을 우선합니다. 보호막을 가져온 뒤 타격합니다","상대가 보호막을 두른 직후 접근하세요. 내 보호막이 더 강하면 그대로 유지됩니다","skill-FB04","impact"]);
  entries.get("FB04").rule.catalog={"tags":["공격","방어"],"revision":"1.570"};
  define(...["FA03","이슬 정화","Dewfall","bloom","ally",3,0,0.56,0,0.18,2,"자신을 포함해 해로운 효과가 걸린 아군을 우선하고, 다음은 남은 체력 비율이 낮은 순입니다. 속박과 집중 사격 표식을 지우고 회복합니다. 제압은 유지됩니다","속박된 선봉이나 운반병을 풀어 주세요. 부상만 입은 아군도 회복합니다","skill-FA03","resonance"]);
  entries.get("FA03").rule.catalog={"tags":["회복","방어"],"revision":"1.570"};
  define(...["FA04","수액 나눔","Sap Exchange","sap","self",0,2,0.68,0,0.25,3,"자신의 최대 체력 10%를 써서 주변의 다른 아군 중 체력 비율이 낮은 두 기까지 회복합니다","반경 안에 부상자가 있어야 합니다. 두 명이 다쳤을 때 효율이 높습니다","skill-FA04","resonance"]);
  entries.get("FA04").rule.catalog={"tags":["회복"],"revision":"1.570"};
  define(...["FM03","계승 칙령","Royal Writ","relay","ally",3,0,0,0,0.18,3,"다른 아군 기사에게 즉시 최대 계승 속도 부여 · 이번 액션까지","첫 타격 전에 전달하세요. 이미 발사한 공격의 횟수는 늘지 않습니다","skill-FM03","recharge"]);
  entries.get("FM03").rule.catalog={"tags":["이동","강화"],"revision":"1.570"};
  define(...["FM04","왕로 개척","Crown Trail","cleave","enemy",1,0,0.76,0,0.16,2,"적을 베고 그 칸에 표식 생성 · 다음 라운드부터 다른 아군이 밟을 때까지 유지 · 계승 중 위력 ×1.5","먼저 계승을 받고 길을 여세요","skill-FM04","slash"]);
  entries.get("FM04").rule.catalog={"tags":["공격","이동"],"revision":"1.570"};
  define(...["FU05","섬광탄","Flashbang","flash","area",3,1,0,0.6,0.2,3,"섬광이 터질 때 반경 안에 있는 적 엘리트는 2초간 기본 공격과 경계 타격을 놓칩니다. 이동과 스킬은 가능합니다","경계 중인 적의 발밑을 노린 뒤 섬광이 터지면 돌입하세요","skill-FU05","blast"]);
  entries.get("FU05").rule.catalog={"tags":["제어","설치"],"revision":"1.580"};
  define(...["FB05","도화선","Live Fuse","fuse","enemy",3,1,0.6,1.5,0.25,3,"회피해도 따라가는 폭탄을 붙입니다. 폭발 범위 안의 적 엘리트만 타격하며 한 명만 남으면 피해가 절반으로 줄어듭니다","합류 직전의 적에게 붙이세요. 폭탄이 붙었다면 동료에게서 떨어지세요","skill-FB05","blast"]);
  entries.get("FB05").rule.catalog={"tags":["공격","설치"],"revision":"1.580"};
  define(...["FA05","가시 덫","Briar Snare","snare","tile",3,0,0.65,8,0.15,3,"덫을 처음 밟은 적 한 기에게 피해를 주고 3초 동안 속박합니다. 시전자는 적이 잃은 체력만큼 회복합니다","퇴로를 예측해 덫을 깔거나, 적을 덫 위로 밀어내세요","skill-FA05","resonance"]);
  entries.get("FA05").rule.catalog={"tags":["설치","제어","공격","회복"],"revision":"1.580"};
  define(...["FM05","퇴로 각인","Royal Reversal","backstep","tile",2,1,0.55,0,0.15,3,"주변 타격 후 직선 이탈 · 출발 칸에 다른 아군 기사가 밟을 때까지 표식 유지","적이 선봉을 에워싸면 길을 열고 후속 기사를 진입시키세요","skill-FM05","thrust"]);
  entries.get("FM05").rule.catalog={"tags":["이동","공격","강화"],"revision":"1.580"};
  entries.get('SM01').rule.catalog={tags:['방어','공격'],revision:'1.590'};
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
  function defaults(){return Object.fromEntries([...entries].map(([id,e])=>[id,{...e.tuning}]))}
  function configured(rule,table=state?.economy?.skills||globalThis.CORIUM_RELEASE?.economy?.skills){
    const s={...rule,...table?.[rule.id]};
    // Historical seconds-based snapshots keep their archived engine; a legacy decimal duration on the new engine uses the new default.
    if(s.id==='FA02'&&s.durationUnit==='turn'&&(!Number.isInteger(s.duration)||s.duration<1))s.duration=rule.duration;
    return s;
  }
  const living=()=>[...state.captains.filter(u=>u.live),...state.troops.filter(u=>u.hp>0)];
  const hp=u=>u.id?u.curhp:u.hp,maxHP=u=>u.id?u.hp:u.maxhp;
  function vacancy(p,ignore){return valid(p.x,p.y)&&!living().some(v=>v!==ignore&&v.x===p.x&&v.y===p.y)}
  function shiftCell(u,t,pull){
    const a=pull?-1:1,dx=t.x-u.x,dy=t.y-u.y;
    const step=Math.abs(dx)>=Math.abs(dy)?{x:Math.sign(dx)*a,y:0}:{x:0,y:Math.sign(dy)*a};
    return {x:t.x+step.x,y:t.y+step.y};
  }
  const inArea=(p,t,n)=>attackDistance(p,t)<=n&&lineOfSight(p,t);
  function dock(t){return border(orderSite(t.side)).filter(p=>vacancy(p,t)).sort((a,b)=>dist(t,a)-dist(t,b)||cellKey(a)-cellKey(b))[0]}
  function vacantFor(u,p){return dist(u,p)>0&&vacancy(p,u.planningUnit)}
  function dashPath(u,t){if(u.x!==t.x&&u.y!==t.y||!dist(u,t))return false;
    for(let i=1;i<=dist(u,t);i++)if(!vacantFor(u,{x:u.x+Math.sign(t.x-u.x)*i,y:u.y+Math.sign(t.y-u.y)*i}))return false;
    return true;
  }

  function spotter(u,t){
    // A second, live elite with a clear basic shot. Preview shadows must not count as allies.
    return state.captains.find(v=>v.side===u.side&&v.live&&v.id!==u.id&&!inOrderBerth(v)&&
      basicAttackInRange(v,t,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,t,false,null,v,t));
  }
  function patients(u,s){
    return living().filter(v=>v.side===u.side&&v.id!==u.id&&hp(v)<maxHP(v)&&inArea(u,v,s.radius))
      .sort((a,b)=>hp(a)/maxHP(a)-hp(b)/maxHP(b)||FieldAbilities.key(a).localeCompare(FieldAbilities.key(b))).slice(0,2);
  }
  // Prediction and resolution use the same cell. Never pull an ally through
  // a sealed diagonal or let a planned step build a retreat through a body.
  function landing(effect,u,t){
    const start=effect==='rescue'?t:u;
    const dx=Math.sign(u.x-t.x),dy=Math.sign(u.y-t.y);
    return {x:start.x+dx,y:start.y+dy};
  }
  function freeStep(effect,u,t){
    const from=effect==='rescue'?t:u,p=landing(effect,u,t);
    return !!dist(from,p)&&vacancy(p,u.planningUnit)&&lineOfSight(from,p)&&
      !inOrderBerth(u,p)&&!inOrderBerth({side:1-u.side},p);
  }
  function haulable(t){return !t.id&&t.carry>0&&!t.raided&&!inOrderBerth(t)}
  const harmful=t=>current(t,'bind')||current(t,'mark');
  const shieldLeft=t=>current(t,'shield')?.strength||0;
  // Both ends of the dash and the whole corridor must be clear of docks.
  const atDock=p=>inOrderBerth({side:0},p)||inOrderBerth({side:1},p);
  function departureLane(u,t){
    if(atDock(u)||current(u,'bind')||RolePassives.suppressed(u)||!dashPath(u,t))return false;
    for(let i=1;i<=dist(u,t);i++){
      if(atDock({x:u.x+Math.sign(t.x-u.x)*i,y:u.y+Math.sign(t.y-u.y)*i}))return false;
    }
    return true;
  }
  function legal(u,t,s){
    if(s.faction&&s.faction!==u.faction)return false;
    if(!lineOfSight(u,t)||s.target==='enemy'&&baseImmune(t))return false;
    if(['swap','evac','push','pull'].includes(s.effect)&&RolePassives.suppressed(t))return false;
    if(['swap','evade','dash','breakthrough'].includes(s.effect)&&RolePassives.suppressed(u))return false;
    switch(s.effect){
      case 'crossfire':return !!spotter(u,t);
      case 'rescue':return !!t.id&&t.id!==u.id&&!inOrderBerth(t)&&!RolePassives.suppressed(t)&&attackDistance(u,t)>=2&&freeStep(s.effect,u,t);
      case 'heist':return (!!t.id||haulable(t))&&!current(u,'bind')&&!RolePassives.suppressed(u)&&freeStep(s.effect,u,t);
      case 'strip':case 'cleave':return true;
      case 'bloom':return !!harmful(t)||hp(t)<maxHP(t);
      case 'sap':return u.curhp>u.hp*.10&&patients(u,s).length>0;
      case 'relay':return !!t.id&&t.id!==u.id&&t.faction==='monarch'&&Succession.speed(t)<FieldAbilities.settings(t).inherit;
      case 'evade':return attackDistance(u,t)===1&&!current(u,'bind')&&vacancy(t);

      case 'dash':return dashPath(u,t);
      // Invisible enemy snares must not change placement legality or leak via AI.
      case 'snare':return !atDock(u)&&!atDock(t)&&vacantFor(u,t)&&
        !state.zones.some(z=>z.effect==='snare'&&z.source.side===u.side&&!dist(z,t));
      case 'backstep':return departureLane(u,t);
      case 'standard':return vacantFor(u,t)&&!inOrderBerth(u,t)&&!inHomeBerth({side:1-u.side},t)&&!Succession.active(u,t);
      case 'breakthrough':return !current(u,'bind')&&dashPath(u,t)&&Succession.active(u,t);
      case 'oath':return canEscort(u,t,s);
      case 'wall':return vacantFor(u,t)&&!border(orderSite(u.side)).concat(border(state.site[1-u.side])).some(p=>!dist(p,t))&&!state.zones.some(z=>!dist(z,t)&&(z.effect!=='snare'||z.source.side===u.side));
      case 'trap':return vacantFor(u,t)&&!state.zones.some(z=>z.effect==='trap'&&!dist(z,t));
      case 'push':case 'pull':return dist(u,t)>0&&vacantFor(u,shiftCell(u,t,s.effect==='pull'));
      case 'swap':return t!==u&&!!t.id&&vacancy(t,t)&&vacancy(u,u);
      case 'evac':return !!t.id&&!inOrderBerth(t)&&!!dock(t);

      case 'shield':case 'boost':return u===t;
      case 'fuse':return !!t.id&&!state.zones.some(z=>z.effect==='fuse'&&z.host===t);
      case 'overdrive':return u.curhp>u.hp*.12;
      default:return true;
    }
  }
  function row(s){return state.skillMetrics[s.id]??={casts:0,failed:0,damage:0,healing:0,absorbed:0,prevented:0,controlSeconds:0,moves:0,crewKills:0,cargoLost:0}}
  function feedback(u,t,s,phase,instant=false){
    const cues=state.skillCues;
    const cue={...(phase==='release'?{label:s.name}:{}),caster:u.deployment,id:s.id,effect:s.effect,phase,at:state.elapsed,src:{x:u.x,y:u.y},x:t.x,y:t.y,side:u.side,radius:s.radius};
    // A concealed trap must not rotate a visible rig, displace a public cue or play audio.
    if(s.id==='FA05'&&u.side&&phase!=='impact')return cue;
    if(s.id==='SA02'&&phase==='release')cue.displaced=t.deployment;
    if(cues.length>=30)cues.shift();
    cues.push(cue);
    if(['FM01','FM02','SM01','SM02','FU04','FU05','FB03','FB05','FA05','FM05','FU03','FB04','FA03','FA04','FM03','FM04'].includes(s.id)){
      if(!(instant&&phase==='cast'))audio('cin/'+s.id+'/'+phase,phase==='cast'?u:t);
      return cue;
    }
    if(typeof SignatureFX!=='undefined'&&SignatureFX.observe(state,cue,s,u,t,instant))return cue;
    if(!(s.effect==='trap'&&u.side&&phase!=='impact')){
      const delayed=['burst','orbital','bomb','trap','grove'].includes(s.effect);
      if(phase!=='release'||!delayed||s.effect!=='burst')audio(phase==='cast'?'skill':delayed&&phase==='release'?'arming':s.sfx,t);
    }
    return cue;
  }
  function heal(u,t,amount,s,origin=u){if(!targetAlive(t))return;const n=FieldAbilities.recoveryAmount(t,amount);if(t.id)t.curhp+=n;else t.hp+=n;globalThis.CoriumVitals?.add(state,t,n);row(s).healing+=n;if(u!==t&&u.side===t.side)globalThis.CoriumFieldUX?.credit(state,u,'healed',n);if(n){t.healedAt=state.elapsed;if(typeof DeploymentHUD!=='undefined')DeploymentHUD.heal(t,n);if(typeof SignatureFX!=='undefined')SignatureFX.heal(state,s.id,origin,t,n)}}
  function relocate(t,p){const from=CombatArt.position(t,state.elapsed);if(t.id){
      t.sx=from.x;t.sy=from.y;t.locomotion=null;if(t.motion&&currentCommand(t)==='move')stopMotion(t);
      if(!t.commands?.slice(t.actionIndex||0).includes('move'))t.route=[];t.passing=false;t.walkSlots=[];
    }else{t.ix=from.x;t.iy=from.y;if(t.mode==='mining'){t.mode='to';t.progress=0}}
    t.x=p.x;t.y=p.y;if(t.id&&t.faction==='monarch')Succession.enter(t,0);t.stepAt=state.elapsed;t.stepDuration=.28;state.formationDirty=true;
  }
  function evade(u,t,cue){
    if(CoriumEnergy.enabled())cancelFreeAim305(u);
    const from=CombatArt.position(u,state.elapsed),aim=u.order?.to||u.guardFocus;
    cue.src={x:from.x,y:from.y};
    cue.heading=aim&&dist(u,aim)?{x:aim.x-u.x,y:aim.y-u.y}:{x:0,y:u.side?1:-1};
    const first=u.actionIndex||0;
    if(currentCommand(u)==='move')u.actionAt=null;
    if(u.commands)u.commands=u.commands.filter((cmd,i)=>i<first||cmd!=='move');
    for(const ally of state.captains){
      if(ally!==u&&ally.exchangeLeader!==u)continue;
      ally.exchangeLeader=null;ally.exchangeAt=null;ally.route=[];ally.walkSlots=[];ally.walkIndex=0;ally.passing=false;
      if(ally.motion){stopMotion(ally);ally.motion.goal=null;ally.motion.arrived=false;ally.motion.remaining=0}
    }
    if(u.order)delete u.order.forecastUntil;
    u.locomotion=null;u.x=t.x;u.y=t.y;if(u.faction==='monarch')Succession.enter(u,0);u.sx=from.x;u.sy=from.y;u.stepAt=state.elapsed;u.stepDuration=.19;
    state.formationDirty=true;
  }
  function status(t,s){
    const effects=t.activeEffects??={};const old=effects[s.effect];
    const strength=s.effect==='shield'?s.power*FieldAbilities.stat(s.source,'atk'):s.power;
    if(old&&active(old)&&old.strength>strength)return;
    effects[s.effect]={id:s.id,strength,...(s.durationUnit==='turn'?{expiresRound:state.round+s.duration}:{until:state.elapsed+s.duration})};
    if(typeof SignatureFX!=='undefined')SignatureFX.applied(effects[s.effect]);
    globalThis.CoriumThree?.recordStatusStart?.(effects[s.effect],state.elapsed);
  }
  function active(effect,scene=state,time=scene.elapsed){
    return effect.expiresRound!=null?scene.round<effect.expiresRound:effect.until>time;
  }
  function current(t,kind){const e=t.activeEffects?.[kind];return e&&active(e)?e:null}
  function deal(u,t,s,hits,origin=u){
    if(baseImmune(t)||!lineOfSight(origin,t))return;
    const raw=FieldAbilities.stat(u,'atk')*s.power,armor=t.id?FieldAbilities.defenseOnHit(t):Math.min(.6,state.upgrades[t.side][0]*.02);
    const power=raw*(1-armor)*(t.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
    const hit={source:u,target:t,potential:raw,cue:s.sfx,skill:s.id};
    hit.damage=FieldAbilities.impact(u,t,power,hit);hits.push(hit);
  }
  function pulse(z,hits){
    const {source:u,s}=z;
    feedback(u,z,s,'impact');
    for(const t of living().filter(t=>inArea(z,t,s.radius))){
      if(s.effect==='grove'){if(t.side===u.side)heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s,z)}
      else if(t.side!==u.side){
        const before=hits.length;
        deal(u,t,s.effect==='bell'&&!dist(t,z)?{...s,power:s.power*1.5}:s,hits,z);
        if(hits.length>before)CoriumEnergy.stun(t,s,z);
      }
    }
  }
  for(const [id,[chainName,chainText]] of Object.entries({"FU03":["표식 전파","표식이 남은 적과 인접한 다른 적 엘리트 하나에게 남은 시간만큼 전파"],"FB01":["지뢰 속박","아군 지뢰로 끌어온 적은 폭발과 함께 2초 속박"],"SA02":["즉시 개화","씨앗 범위 안으로 전이한 부상자를 즉시 한 번 추가 회복 · 구역당 1회"],"FM02":["교대 참격","퇴로 각인으로 남긴 칸에 돌파 시 인접 적 엘리트 한 기에 공격력의 50%로 참격 · 각인당 1회"]})){
    const rule=entries.get(id).rule;
    Object.assign(rule,{chainName,chainText,catalog:{...rule.catalog,revision:'1.600'}});
  }
function chainTarget(u,t,s){
  if(!u||!s||!t)return null;
  const adjacent=(at,unmarked=false)=>state.captains.filter(v=>v.live&&v.side!==u.side&&v!==at&&
    attackDistance(v,at)===1&&!baseImmune(v)&&(!unmarked||!current(v,'mark'))&&lineOfSight(at,v))
    .sort((a,b)=>a.curhp-b.curhp||a.deployment-b.deployment)[0];
  const field=(effect,p)=>state.zones.find(z=>z.effect===effect&&z.source.side===u.side&&
    z.until>state.elapsed+1e-8&&!z.followed&&(effect==='trap'?!dist(z,p):inArea(z,p,z.s.radius)));
  switch(s.id){
    case 'FU03':return current(t,'mark')&&adjacent(t,true);
    case 'FB01':{
      const p=shiftCell(u,t,true);
      // Returning a trooper to a docked carrier restores immunity on arrival.
      if(baseImmune(t)||(!t.id&&baseImmune({...p,side:t.side})))return null;
      return field('trap',p);
    }
    case 'SA02':return t!==u&&t.curhp<t.hp&&field('grove',u);
    case 'FM02':{
      const trail=state.royalMarks?.find(m=>m.follow&&m.owner!==u.id&&m.side===u.side&&
        !dist(m,t)&&m.round<=state.round);
      const enemy=trail&&adjacent(t);
      return enemy?{trail,enemy}:null;
    }
  }
  return null;
}
function chainHint(u,t,s){
  return chainTarget(u,t,s)?s.chainName:'';
}
function followUp(u,t,s,chain,cue,hits){
  switch(s.id){
    case 'FU03':{
      const mark=current(t,'mark');
      status(chain,{...s,id:mark.id,effect:'mark',duration:mark.until-state.elapsed,power:mark.strength,source:u});
      cue.link=tilePosition(chain);
      break;
    }
    case 'FB01':{
      // Resolve the real mine now and remove it before the next zone sweep.
      // A longer active bind always wins.
      if(dist(chain,t)||baseImmune(t))return;
      state.zones.splice(state.zones.indexOf(chain),1);
      pulse(chain,hits);
      cue.snag=true;
      if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,chain);
      if((current(t,'bind')?.until||0)<state.elapsed+2)
        status(t,{...s,effect:'bind',duration:2,power:0,source:u});
      break;
    }
    case 'SA02':{
      const before=t.curhp;
      heal(chain.source,t,FieldAbilities.stat(chain.source,'atk')*chain.s.power,s,chain);
      if(t.curhp<=before)return;
      chain.followed=true;
      cue.bloom=t.curhp-before;
      break;
    }
    case 'FM02':{
      const {enemy}=chain,n=hits.length;
      deal(u,enemy,{...s,power:.5},hits);
      if(hits.length===n)return;
      cue.link=tilePosition(enemy);
      audio('slash',enemy);
      break;
    }
    default:return;
  }
  cue.label=s.chainName;
  const m=row(s);m.chains=(m.chains||0)+1;
}
  function activate(u,t,s,hits){
    const chain=chainTarget(u,t,s);
    row(s).casts++;const cue=feedback(u,t,s,'release');
    const friends=living().filter(v=>v.side===u.side&&inArea(t,v,s.radius));
    switch(s.effect){
      case 'crossfire':{
        cue.partner=tilePosition(spotter(u,t));
        deal(u,t,{...s,power:s.power*(current(t,'mark')||CoriumEnergy.stunned(t)?1.5:1)},hits);
        break;
      }
      case 'rescue':{
        cue.landing=landing(s.effect,u,t);cue.displaced=t.deployment;
        if(t.activeEffects)delete t.activeEffects.bind;
        relocate(t,cue.landing);row(s).moves++;
        status(t,{...s,effect:'shield',source:u});
        cue.label='구조 성공';globalThis.CoriumFieldUX?.credit(state,u,'rescued',1);
        break;
      }
      case 'heist':{
        cue.landing=landing(s.effect,u,t);
        if(t.id){
          deal(u,t,s,hits);
          cue.label='이탈 사격';
        }else{
          const n=t.carry;
          t.carry=0;t.raided=true;t.cargoOrigin=null;
          state.corium[u.side]+=n;state.plundered[u.side]+=n;
          if(!u.side&&state.report)state.report.loot+=n;
          row(s).cargoLost+=n;cue.amount=n;cue.label='약탈 +'+n;globalThis.CoriumFieldUX?.credit(state,u,'stopped',n);
          FieldAbilities.cue('plunder',u,n,t);
        }
        relocate(u,cue.landing);row(s).moves++;
        break;
      }
      case 'strip':{
        const atk=FieldAbilities.stat(u,'atk'),n=Math.min(shieldLeft(t),atk*s.power);
        if(n>0){
          const old=t.activeEffects.shield;
          old.strength-=n;cue.salvage=n;
          if(old.strength===0)globalThis.CoriumThree?.recordShieldBreak?.(t,old,state.elapsed,u);
          status(u,{...s,effect:'shield',source:u,power:n/atk});
        }
        deal(u,t,s,hits);
        break;
      }
      case 'bloom':
        if(t.activeEffects){delete t.activeEffects.bind;delete t.activeEffects.mark}
        heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s);
        break;
      case 'sap':{
        const group=patients(u,s),amount=FieldAbilities.stat(u,'atk')*s.power;
        u.curhp-=u.hp*.10;
        cue.links=group.map(v=>tilePosition(v));
        for(const v of group)heal(u,v,amount,s);
        break;
      }
      case 'relay':Succession.enter(t,0,true);break;
      case 'cleave':
        Succession.mark(u,t,1,'cleave');
        deal(u,t,{...s,power:s.power*(Succession.speed(u)?1.5:1)},hits);
        break;
      case 'damage':case 'drain':deal(u,t,s,hits);break;
      case 'flash':case 'fuse':{
        const z={source:u,s,effect:s.effect,x:t.x,y:t.y,createdAt:state.elapsed,until:state.elapsed+s.duration};
        if(s.effect==='fuse')z.host=t;
        state.zones.push(z);
        break;
      }
      case 'burst':pulse({source:u,s,x:t.x,y:t.y},hits);break;
      case 'heal':heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s);break;
      case 'cover':for(const v of friends)status(v,{...s,source:u});break;
      case 'push':case 'pull':cue.displaced=t.id?t.deployment:null;relocate(t,shiftCell(u,t,s.effect==='pull'));cue.arrival=tilePosition(t);row(s).moves++;break;
      case 'evac':relocate(t,dock(t));cue.arrival=tilePosition(t);row(s).moves++;break;
      case 'evade':evade(u,t,cue);row(s).moves++;break;

      case 'dash':relocate(u,t);row(s).moves++;break;
      case 'backstep':{
        const from=tilePosition(u);
        for(const foe of living()){
          if(foe.side!==u.side&&inArea(u,foe,s.radius))deal(u,foe,s,hits);
        }
        Succession.mark(u,from,0,'backstep').follow=state.round+1;
        relocate(u,t);row(s).moves++;
        break;
      }
      case 'standard':Succession.mark(u,t,0,'standard');break;
      case 'breakthrough':relocate(u,t);row(s).moves++;break;
      case 'oath':{
        const inherited=!!Succession.speed(t),old=current(t,'shield');
        status(t,{...s,effect:'shield',source:u,power:s.power*(inherited?1.5:1)});
        const shield=current(t,'shield');
        if(shield&&shield!==old)escorts.set(shield,{guard:u,deployment:u.deployment,inherited,s});
        break;
      }
      case 'swap':{const from={x:u.x,y:u.y};relocate(u,t);relocate(t,from);cue.arrival=from;row(s).moves+=2;break}
      case 'overdrive':u.curhp-=u.hp*.12;status(u,{...s,effect:'boost',source:u});break;
      case 'shield':case 'mark':case 'boost':case 'bind':status(t,{...s,source:u});break;
      default:{
        const z={source:u,s,x:t.x,y:t.y,effect:s.effect,until:state.elapsed+s.duration,next:state.elapsed+1};
        if(s.effect==='wall'&&s.durationUnit==='turn'){z.createdAt=state.elapsed;z.expiresRound=state.round+s.duration}
        state.zones.push(z);
        if(s.effect==='wall'){state.wallCells.add(cellKey(z));orePaths.delete(state)}
      }
    }
    if(chain)followUp(u,t,s,chain,cue,hits);
  }
  function removeWall(z){
    if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
    state.wallCells.delete(cellKey(z));orePaths.delete(state);
  }
  function expireRoundZones(){
    state.zones=state.zones.filter(z=>{
      if(z.effect!=='wall'||z.expiresRound==null||state.round<z.expiresRound)return true;
      removeWall(z);return false;
    });
  }
  function tickZones(hits){
    if(typeof SignatureFX!=='undefined')SignatureFX.clock(state);
    if(!state.zones.length)return;
    state.zones=state.zones.filter(z=>{
      if(z.effect==='fuse'&&z.host){
        z.x=z.host.x;z.y=z.host.y;
        if(!z.host.live||!state.captains.includes(z.host))z.host=null;
      }
      const expired=z.expiresRound!=null?state.round>=z.expiresRound:state.elapsed+1e-8>=z.until;
      if(z.effect==='snare'&&!expired){
        const intruder=living().find(t=>t.side!==z.source.side&&!dist(t,z)&&!baseImmune(t));
        if(!intruder)return true;
        const cue=feedback(z.source,intruder,z.s,'impact');
        cue.drain=!!(z.source.live&&state.captains.includes(z.source));
        const old=current(intruder,'bind');
        if(!old||old.until<state.elapsed+3)
          status(intruder,{...z.s,effect:'bind',duration:3,power:0,source:z.source});
        deal(z.source,intruder,z.s,hits,z);
        if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
        return false;
      }
      if(z.effect==='grove'&&state.elapsed+1e-8>=z.next){pulse(z,hits);z.next++}
      if(z.effect==='trap'&&!expired&&living().some(t=>t.side!==z.source.side&&!dist(t,z)&&!baseImmune(t))){pulse(z,hits);return false}
      if(expired){
        if(z.effect==='wall')removeWall(z);
        else if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
        if(z.effect==='fuse'){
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
            status(v,{...z.s,duration:2,source:z.source});
            v.windup=null;
            cue.links.push(tilePosition(v));
          }
        }
        if(['orbital','bomb','bell'].includes(z.effect))pulse(z,hits);
      }
      return !expired;
    });
  }
  function mitigation(hit,hits){
    const mark=current(hit.target,'mark'),cover=current(hit.target,'cover'),shield=current(hit.target,'shield');
    if(mark){hit.damage*=1+mark.strength;hit.potential*=1+mark.strength}
    if(cover){const n=hit.damage*cover.strength;hit.damage-=n;row(cover).prevented+=n;if(typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,cover.id,hit.target,hit.source,n)}
    if(shield){const n=Math.min(hit.damage,shield.strength);hit.damage-=n;shield.strength-=n;row(shield).absorbed+=n;if(n>0){riposte(hit,shield,hits);if(shield.strength===0)globalThis.CoriumThree?.recordShieldBreak?.(hit.target,shield,state.elapsed,hit.source);vfx('shield',hit.target.x,hit.target.y,hit.target.side);if(typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,shield.id,hit.target,hit.source,n);else audio('absorb',hit.target)}}
  }
  function confirmed(hit,actual){
    const mark=current(hit.target,'mark');if(mark&&typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,mark.id,hit.target,hit.source,actual);
    if(!hit.skill)return;const s=entries.get(hit.skill).rule;row(s).damage+=actual;
    if(actual>0&&typeof SignatureFX!=='undefined')SignatureFX.directHit?.(state,s.id,hit.source,hit.target,actual);
    if(s.effect==='snare'&&actual>0&&hit.source.live&&state.captains.includes(hit.source))
      heal(hit.source,hit.source,actual,s,hit.target);
    if(s.effect==='drain')heal(hit.source,hit.source,actual*.5,s,hit.target);
  }
  function areaTargets(u,s,t){return living().filter(v=>inArea(t,v,s.radius)&&(s.effect==='grove'||!baseImmune(v)))}
  // Only public, stationary warnings. A fuse travels with its host.
  function warned(u,p){
    return state.environment?.warning&&RegionEnvironment.inside(p,state.environment.warning)||
      state.zones.some(z=>z.source.side!==u.side&&['bomb','orbital','bell'].includes(z.effect)&&inArea(z,p,z.s.radius));
  }
  function rescueValue(u,t,risk){
    if(t.id===u.id||warned(u,u))return 0;
    const here=risk(u),there=risk(t),hazard=warned(u,t);
    const patient=t.curhp+shieldLeft(t),reserve=u.curhp+shieldLeft(u);
    if(here>there||reserve<patient*1.2||reserve<u.hp*.45)return 0;
    if(!hazard&&(here===there||patient>t.hp*.72))return 0;
    // Do not cancel an ally's own escape from a pulse.
    if(t.motion?.status==='moving'&&t.motion.path.length&&!warned(u,t.motion.path[0])&&risk(t.motion.path[0])<=here)return 0;
    return (hazard?6:0)+there-here+4*(1-patient/t.hp);
  }
  function advanceValue(u,t,enemies){
    if(warned(u,t))return 0;
    const goal=u.motion?.status==='moving'&&u.motion.goal;
    if(goal&&dist(goal,t))return 0;
    const aim=u.order?.kind==='attack'&&!u.attackClosed&&u.order.to;
    const range=FieldAbilities.stat(u,'rng');
    const reaches=(p,v)=>basicAttackInRange(p,v,range)&&basicAttackSight(p,v);
    if(aim&&reaches(u,aim)&&!reaches(t,aim))return 0;
    if(aim&&reaches(t,aim)&&!u.shotsFired)return 6;
    if(goal)return 4;
    const nearest=p=>Math.min(8,...enemies.map(v=>attackDistance(p,v)));
    return Math.max(0,nearest(u)-Math.max(range,nearest(t)));
  }
  function flagValue(u,t,enemies,departure=false){
    if(warned(u,t))return 0;
    let best=0;
    for(const v of state.captains){
      if(!v.live||v.side!==u.side||v.id===u.id||v.faction!=='monarch'||
        Succession.speed(v)>=FieldAbilities.settings(v).inherit||Succession.active(v,t))continue;
      const step=v.motion?.status==='moving'?v.motion.path.findIndex(p=>!dist(p,t)):-1;
      if(step>=0)best=Math.max(best,5-step+(v.order?.kind==='attack'&&!v.shotsFired?2:0));
      // On a backstep the old square becomes empty before the knight enters.
      if(!v.activeSkills?.includes('FM02')||current(v,'bind')||
        !dashPath(departure?{...v,planningUnit:u}:v,t))continue;
      const dash=FieldAbilities.skillFor(v,'FM02');
      if(attackDistance(v,t)<=dash.range&&FieldAbilities.status(v,dash.id).name==='READY')
        best=Math.max(best,advanceValue(v,t,enemies));
    }
    return best;
  }
  function reactToOpening(u,enemies){
    const id=u.activeSkills.find(k=>['FB03','SA02','FM01','FM02','FM05'].includes(k));
    if(!id||state.phase!=='action'||state.castQueue.some(q=>q.unit===u)||
      FieldAbilities.status(u,id).name!=='READY')return false;
    const cmd=currentCommand(u);
    // Idle raiders can steal with their usual order. Only pre-empt a queue
    // for cargo about to leave range, a rescue or a timely knight combo.
    if(id==='FB03'&&(!cmd||cmd.startsWith('skill/')))return false;
    if(id==='FM05'&&(!cmd||cmd==='move'||cmd.startsWith('skill/')||
      !warned(u,u)&&!flagValue(u,u,enemies,true)))return false;
    const skill=FieldAbilities.skillFor(u,id);
    const options=id==='FB03'?enemies.filter(haulable):id==='SA02'?state.captains:attackCells(u,skill.range);
    let best=null,value=0;
    for(const t of options){
      if(!FieldAbilities.valid(u.side,u,t,id))continue;
      const n=score(u,skill,t,enemies);
      if(n>value){best=t;value=n}
    }
    return best&&FieldAbilities.playerSkill(u.side,u,best,id);
  }
  function score(u,s,t,enemies){
    const nearest=p=>Math.min(8,...enemies.map(v=>attackDistance(p,v)));
    const risk=p=>enemies.filter(v=>v.id?basicAttackInRange(v,p,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,p):trooperCanReach(v,p)).length;
    const injury=t.id||t.serial!=null?1-hp(t)/maxHP(t):0;
    switch(s.effect){
      case 'crossfire':return 2+injury+(current(t,'mark')?5:0);
      case 'rescue':{
        const escape=risk(t)-risk(landing(s.effect,u,t));
        return current(t,'bind')?7:escape>0?3+escape:injury>.55&&risk(t)&&escape>=0?2:0;
      }
      case 'heist':{
        if(warned(u,landing(s.effect,u,t)))return 0;
        if(!t.id)return 10+Math.min(20,t.carry);
        // Give nearby miners a chance to load. Still take a finishing shot or retreat when hurt.
        if(t.curhp>FieldAbilities.stat(u,'atk')*s.power&&u.curhp>u.hp*.4&&
          enemies.some(v=>!v.id&&!v.raided&&(haulable(v)||v.mode==='mining')&&attackDistance(u,v)<=s.range+1))return 0;
        const relief=risk(u)-risk(landing(s.effect,u,t));
        return relief<0?0:1+relief+injury;
      }
      case 'strip':return 1+injury+(shieldLeft(t)?4:0);
      case 'bloom':return (harmful(t)?6:0)+injury*5;
      case 'sap':{
        const worth=patients(u,s).reduce((n,v)=>n+FieldAbilities.recoveryAmount(v,FieldAbilities.stat(u,'atk')*s.power),0);
        return u.curhp>u.hp*.32&&worth>u.hp*.1?worth:0;
      }
      case 'relay':return t.shotsFired?0:(t.order?.kind==='attack'?5:0)+risk(t);
      case 'cleave':return 1+injury+Number(t.carry>0);
      case 'heal':return FieldAbilities.recoveryAmount(t,FieldAbilities.stat(u,'atk')*s.power)/10;
      case 'evac':return injury>.57&&risk(t)?injury*10:0;
      case 'swap':{
        // A wounded caster can also rotate behind a fresh frontline ally.
        const rotate=t.rng===1&&!t.shotsFired&&!u.shotsFired&&u.curhp<u.hp*.4;
        return rescueValue(u,t,risk)||(rotate?rescueValue(t,u,risk):0)||flowerValue(u,t,s,risk);
      }
      case 'flash':return areaTargets(u,s,t).reduce((n,v)=>{
        if(!v.id||v.side===u.side||current(v,'flash'))return n;
        return n+(basicAttackInRange(v,u,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,u)?4:1)+(dist(t,v)===0 ? .25 : 0);
      },0);
      case 'fuse':return 1+injury+2*areaTargets(u,s,t).filter(v=>v.id&&v!==t&&v.side!==u.side).length;
      case 'grove':return areaTargets(u,s,t).filter(v=>v.side===u.side).reduce((n,v)=>n+Math.min(50,maxHP(v)-hp(v)),0)/10;
      case 'cover':return areaTargets(u,s,t).filter(v=>v.side===u.side&&risk(v)).length;
      case 'oath':return shieldLeft(t)?0:risk(t)*(1+injury+(Succession.speed(t)?0.5:0));
      case 'shield':return current(t,'shield')?0:risk(t)*(1+injury);
      case 'boost':return current(u,'boost')?0:Number(u.order?.kind==='attack'||u.order?.kind==='guard'||enemies.some(v=>basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,v)));
      case 'overdrive':return Number(u.curhp>u.hp*.4&&enemies.some(v=>basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,v))&&!current(u,'boost'));
      case 'snare':{
        let value=0;
        for(const e of enemies){
          if(dist(e,t)!==1||current(e,'bind'))continue;
          const inbound=dist(u,t)<dist(u,e);
          const hauling=e.carry>0&&border(state.site[e.side]).some(p=>dist(t,p)<dist(e,p));
          value=Math.max(value,hauling?4:inbound&&state.elapsed-e.stepAt<.7?3:inbound?1:0);
        }
        return value;
      }
      case 'backstep':{
        const nearby=enemies.filter(e=>!baseImmune(e)&&inArea(u,e,s.radius));
        if(!nearby.length||warned(u,t))return 0;
        const safer=risk(u)-risk(t),gap=nearest(t)-nearest(u);
        const counter=Succession.active(u,t)?2:0;
        const opening=flagValue(u,u,enemies,true);
        // Give a following knight room to enter. Avoid stepping into the
        // lane between the knight and the mark when alternatives exist.
        const blocks=opening&&state.captains.some(v=>v.live&&v.side===u.side&&v.id!==u.id&&
          v.activeSkills?.includes('FM02')&&dist(v,t)+dist(t,u)===dist(v,u));
        return Math.max(0,nearby.length+2*safer+gap+counter+(opening?(blocks?-2:2):0));
      }
      case 'standard':return flagValue(u,t,enemies);
      case 'breakthrough':return advanceValue(u,t,enemies)||(!warned(u,t)&&chainTarget(u,t,s)?2:0);
      case 'dash':return Math.max(0,nearest(u)-Math.max(u.rng,nearest(t)));
      case 'trap':return mineLine(u,t,enemies);
      case 'wall':return enemies.reduce((n,e)=>n+Number(attackDistance(e,t)===1&&(state.elapsed-e.stepAt<.7||e.carry>0)),0);
      case 'bell':case 'bomb':case 'orbital':case 'burst':return areaTargets(u,s,t).filter(v=>v.side!==u.side).reduce((n,e)=>n+1+(e.carry>0?.25:0),0);
      case 'bind':return current(t,'bind')?0:Number(t.carry>0||state.elapsed-t.stepAt<.7);
      case 'mark':return current(t,'mark')?0:1+risk(u);
      case 'pull':return chainTarget(u,t,s)?8:dist(u,t)>1?1+Number(t.carry>0):0;
      case 'drain':return (1-u.curhp/u.hp)*5;
      default:return 1+injury+Number(t.carry>0);
    }
  }
  function targetAt(u,s,p,body){
    if(s.target==='self')return u;
    if(s.target==='area'||s.target==='tile')return p;
    if(s.effect==='bloom'){
      const eligible=v=>v&&v.side===u.side&&targetAlive(v)&&(harmful(v)||hp(v)<maxHP(v));
      return eligible(body)?body:living().find(v=>eligible(v)&&!dist(v,p));
    }
    if(s.effect==='heist'){
      const loaded=v=>v&&v.side!==u.side&&v.hp>0&&haulable(v);
      // Explicit body tap on a different tile still selects that body.
      const tile=body?.side!==u.side&&body?body:p;
      if(loaded(body))return body;
      const victim=state.troops.find(v=>loaded(v)&&!dist(v,tile));
      if(victim)return victim;
      const eligible=v=>v?.id&&v.live&&v.side!==u.side;
      return eligible(body)?body:state.captains.find(v=>eligible(v)&&!dist(v,tile));
    }
    if(s.effect==='rescue'){
      const friend=v=>v?.id&&v.id!==u.id&&v.live&&v.side===u.side;
      return friend(body)?body:state.captains.find(v=>friend(v)&&!dist(v,p));
    }
    if(s.effect==='fuse'){
      const enemy=v=>v?.id&&v.live&&v.side!==u.side;
      return enemy(body)?body:state.captains.find(v=>enemy(v)&&!dist(v,p));
    }
    return [body,...living().filter(v=>!dist(v,p))].find(v=>v&&((v.side===u.side)===(s.target==='ally')));
  }
  function evadeDanger(u,p,enemies){
    let danger=state.environment?.warning&&RegionEnvironment.inside(p,state.environment.warning)?5:0;
    for(const z of state.zones){
      if(z.source.side===u.side)continue;
      if(z.effect==='flash'&&inArea(z,p,z.s.radius))danger+=4;
      if(z.effect==='fuse'){
        if(z.host===u)danger+=4*living().filter(v=>v.id&&v!==u&&v.side===u.side&&inArea(p,v,z.s.radius)).length;
        else if(inArea(z,p,z.s.radius))danger+=4;
      }
    }
    for(const z of state.zones)if(z.source.side!==u.side&&['bomb','orbital'].includes(z.effect)&&inArea(z,p,z.s.radius))danger+=4;
    for(const foe of enemies){
      if(inHomeBerth(foe)||!basicAttackSight(foe,p))continue;
      if(foe.id&&basicAttackInRange(foe,p,FieldAbilities.stat(foe,'rng')))danger+=attackDistance(foe,p)<=1?2:1;
      else if(!foe.id&&dist(foe,p)===1)danger+=.5;
    }
    return danger;
  }
  function evasionCells(u){
    // Preserve cardinal ordering when risks tie; diagonal destinations are also legal candidates.
    return [...neighbors(u.x,u.y),...[-1,1].flatMap(dx=>[-1,1].map(dy=>({x:u.x+dx,y:u.y+dy})))].filter(p=>p.x>=0&&p.x<8&&p.y>=0&&p.y<8);
  }
  function react(u,enemies,roundStage=stage){const stage=state.matchMode==='training-mock'?state.stageId:roundStage;
    if(state.phase!=='action'||state.elapsed<(u.nextEvasionThink||0)||FieldAbilities.status(u,'C09').name!=='READY')return;
    u.nextEvasionThink=state.elapsed+(stage<6?1.65:stage<16?1.15:.82)+(u.id.charCodeAt(2)%4)*.10;
    const risk=evadeDanger(u,u,enemies);if(risk<(stage<6?2.5:2))return;
    let best=null,lowest=risk;
    for(const t of evasionCells(u)){
      if(!FieldAbilities.valid(u.side,u,t,'C09'))continue;
      const value=evadeDanger(u,t,enemies);
      if(value<lowest){best=t;lowest=value}
    }
    if(best&&risk-lowest>=1)FieldAbilities.playerSkill(u.side,u,null,'C09');
  }
function reactToFollowUp(u,enemies){
  const id=u.activeSkills.find(key=>key==='FU03'||key==='FB01');
  if(!id||state.phase!=='action'||state.castQueue.some(c=>c.unit===u)||
    FieldAbilities.status(u,id).name!=='READY')return false;
  const skill=FieldAbilities.skillFor(u,id);
  let best=null,value=-1;
  for(const t of enemies){
    if(!FieldAbilities.valid(u.side,u,t,id)||!chainTarget(u,t,skill))continue;
    // A loaded carrier or a wounded target beats an empty runner. Skip this
    // interrupt entirely without an actual second mark / armed friendly mine.
    const n=(t.carry||0)>0?3:t.id?2-hp(t)/maxHP(t):0;
    if(n>value){best=t;value=n}
  }
  // Consume a later reservation for just this skill. The ongoing volley and
  // all unrelated commands keep their original order and costs.
  return !!best&&FieldAbilities.playerSkill(u.side,u,best,id);
}
function flowerValue(u,t,s,risk){
  const grove=chainTarget(u,t,s);
  if(!grove||warned(u,u)||warned(u,t)||inHomeBerth(t)||inHomeBerth(u))return 0;
  // Ordinary emergency rescues still take precedence. A discretionary heal
  // must not cancel an escape, interrupt a cast, or worsen the patient's cover.
  if(u.motion?.status==='moving'||t.motion?.status==='moving'||
    state.castQueue.some(c=>c.unit===t)||u.curhp+shieldLeft(u)<u.hp*.5)return 0;
  const here=risk(u),there=risk(t);
  if(here>there||there>1||here&&t.curhp<t.hp*.25)return 0;
  const raw=FieldAbilities.stat(grove.source,'atk')*grove.s.power;
  const amount=FieldAbilities.recoveryAmount(t,raw);
  if(amount<=0||amount<Math.min(raw*.5,t.hp*.05))return 0;
  if(there&&u.curhp+shieldLeft(u)<t.curhp+shieldLeft(t))return 0;
  return 1+amount/t.hp+there-here;
}
function mineLine(u,t,enemies){
  let value=0;
  for(const e of enemies){
    if(attackDistance(e,t)!==1||baseImmune(e))continue;
    const inward=e.carry>0&&border(state.site[e.side]).some(p=>dist(t,p)<dist(e,p));
    value+=inward?2:e.carry>0?1:0;
    // Only consult an allied hook carrier. The opponent's private route
    // cannot be used to decide where to plant a mine.
    if(state.captains.some(v=>v.side===u.side&&v.live&&v.activeSkills?.includes('FB01')&&
        !dist(t,shiftCell(v,e,true))&&FieldAbilities.valid(v.side,v,e,'FB01')))value+=4;
  }
  return value;
}
  function ai(){
    if(state.matchMode==='friend')return;
    if(state.elapsed<(state.nextSkillThink||0))return;state.nextSkillThink=state.elapsed+.65;
    for(const u of state.captains){
      if(!u.live||!state.skillSides.includes(u.side)||!u.activeSkills?.length)continue;
      const enemies=living().filter(v=>v.side!==u.side);
      if(CoriumEnergy.enabled()){
        if(state.phase==='action'&&u.activeSkills.includes('C09')&&!CoriumEnergy.stunned(u))react(u,enemies);
        continue;
      }
      if(reactToFollowUp(u,enemies)||reactToOpening(u,enemies))continue;
      if(u.activeSkills.includes('C09'))react(u,enemies);
      if(u.commandComplete&&(state.phase!=='action'||
        !u.activeSkills.some(id=>id!=='C09'&&FieldAbilities.isAutomatic(id))))continue;
      // Slot order is for display. Check a situational faction skill before a repeatable self buff.
      for(const base of FieldAbilities.activeList(u).sort((a,b)=>Number(!!b.faction)-Number(!!a.faction))){
        if(FieldAbilities.isAutomatic(base.id)){
          if(base.id!=='C09'&&state.phase==='action'&&FieldAbilities.playerSkill(u.side,u,null,base.id))break;
          continue;
        }
        if(u.commandComplete)continue;
        if(FieldAbilities.status(u,base.id,true).name!=='READY')continue;
        const s=configured(base);
        if(state.phase==='action'&&['swap','standard','breakthrough'].includes(s.effect))continue;
        const future=['heist','backstep','snare'].includes(s.effect)?plannedOrigin(u,'skill/'+s.id):u;
        const position=future===u?u:{...u,...tilePosition(future),planningUnit:u};
        const targets=s.target==='self'?[u]:s.target==='area'||s.target==='tile'?attackCells(position,s.range):living();
        let best=null,value=0;
        for(const t of targets){if(!FieldAbilities.valid(u.side,u,t,s.id,true))continue;const n=score(position,s,t,enemies);if(n>value){value=n;best=t}}
        if(best){FieldAbilities.orderSkill(u.side,u,best,s.id);break}
      }
    }
  }
  return {entries,chainHint,chainTarget,score,defaults,configured,feedback,landing,shiftCell,dock,spotter,patients,row,active,current,mitigation,confirmed,tickZones,expireRoundZones,ai,targetAt,evasionCells,evadeDanger};
})();
