// Season-one definitions are shared by the collection, player, AI and archived LAB engines.
const SeasonActives=(()=>{
  const entries=new Map();
  function define(id,name,english,effect,target,range,radius,power,duration,castTime,cooldownRounds,description,policy,icon,sfx){
    const faction={U:'union',B:'black_comet',A:'astra',M:'monarch'}[id[1]];
    const tuning={range,radius,power,duration,castTime,cooldownRounds};
    const rule={id,name,english,effect,target,...tuning,description,policy,icon,sfx,faction,
      durationUnit:['C08','FA02','FM01'].includes(id)?'turn':'second',
      // Retain S-prefixed keys for saved cooldowns, tuning, sound and animation.
      category:faction?'세력 전용':'공통',
      condition:(u,t)=>legal(u,t,configured(rule)),apply:(u,t,hits)=>activate(u,t,configured(rule),hits)};
    entries.set(id,{rule,tuning});FieldAbilities.registerSkill(rule);
  }
  define('C01','강타','Heavy Strike','damage','enemy',1,0,1.20,0,.25,3,'적 한 기에 공격력 비례 피해를 줍니다','낮은 체력의 적','strike','slash');
  define('C03','돌진','Dash','dash','tile',2,0,0,0,.10,2,'빈칸까지 직선으로 돌진합니다','교전 거리 확보','speed','thrust');
  define('C04','넉백','Knockback','push','enemy',1,0,0,0,.15,2,'적을 반대 방향의 빈칸으로 한 칸 밀어냅니다','아군 주변의 적','move','impact');
  define('C05','속박','Bind','bind','enemy',3,0,0,5,.15,2,'대상의 이동을 제한합니다. 공격은 가능합니다','이동 중인 적과 운반병','lock','mineHit');
  define('C07','보호막','Barrier','shield','self',0,0,.85,4,.15,2,'자신에게 피해를 먼저 흡수하는 보호막을 부여합니다','피격 직전의 자신','guard','shield');
  define('C08','격노','Enrage','boost','self',0,0,.50,1,.15,2,'이번 라운드가 끝날 때까지 자신의 공격력을 높입니다','공격을 시작하기 직전의 자신','spark','recharge');
  define('C09','긴급 회피','Evasive Step','evade','tile',1,0,0,0,0,3,'액션 중 선택한 주변 8방향 빈칸으로 즉시 한 칸 이동합니다','공격 범위나 예고된 위험 구역에서 벗어날 때','speed','withdraw');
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
  define('SA01','생명 흡수','Life Drain','drain','enemy',2,0,.80,0,.25,2,'실제 가한 피해의 절반만큼 자신을 회복합니다','부상 시 가까운 적','drain','resonance');
  define('SA02','공명 전이','Resonance Shift','swap','ally',3,0,0,0,.20,2,'다른 아군 엘리트와 위치를 교환합니다','위험한 아군을 안전한 칸으로','swap','recharge');

  define('FM01','왕의 깃발','Royal Standard','standard','tile',3,0,0,1,.15,2,'이번 라운드 빈칸에 왕실 표식을 남깁니다. 다른 아군 기사가 진입하면 계승이 발동합니다.','후속대가 들어갈 빈칸','pin','skill');
  define('FM02','기사단 돌파','Knightly Advance','breakthrough','tile',3,0,0,0,.1,2,'직선상의 빈 아군 기동 기록 또는 깃발까지 돌파해 계승합니다. 속박 중에는 쓸 수 없습니다.','막히지 않은 직선 경로','speed','thrust');
  define('SM01','서약의 방패','Oath Shield','oath','ally',2,0,.75,4,.15,2,'다른 아군 엘리트에게 보호막을 줍니다. 대상이 계승 중이면 흡수량이 1.5배가 됩니다.','먼저 진입한 아군','guard','guard');
  define('SM02','심판의 종','Judgment Bell','bell','area',3,1,.70,1,.25,3,'지정 구역에 공진 신호를 예고합니다. 지연 후 중심의 적에게는 1.5배 피해를 줍니다.','이동 경로가 제한된 적','strike','impact');
  define(...["FU03","교차 포화","Crossfire","crossfire","enemy",3,0,0.85,0,0.22,2,"다른 아군 엘리트도 기본 공격할 수 있는 적을 함께 조준합니다. 집중 사격 표식이 남아 있으면 위력이 1.5배가 됩니다","먼저 아군의 사거리를 겹치고 표식을 남기세요","skill-FU03","shot"]);
  entries.get("FU03").rule.catalog={"tags":["공격","강화"],"revision":"1.570"};
  define(...["FU04","방패 결속","Shield Link","linkGuard","ally",2,0,0.52,4,0.15,3,"다른 아군 엘리트와 자신에게 각각 보호막을 씌웁니다. 기존 보호막과 겹치면 강한 쪽만 남습니다","돌입할 동료를 지정하고 함께 전진하세요","skill-FU04","shield"]);
  entries.get("FU04").rule.catalog={"tags":["방어"],"revision":"1.570"};
  define(...["FB03","반타작","Cut the Load","raid","enemy",2,0,0.5,0,0.2,3,"적 트루퍼가 실은 코리움의 절반을 즉시 빼앗습니다. 소수점 이하는 버리며 한 화물은 한 번만 털 수 있습니다","광산에서 떠난 직후를 노리세요. 빈손이거나 정박 칸에 있는 트루퍼는 털 수 없습니다","skill-FB03","haul"]);
  entries.get("FB03").rule.catalog={"tags":["제어","약탈"],"revision":"1.570"};
  define(...["FB04","부품 뜯기","Salvage","strip","enemy",1,0,0.68,4,0.2,2,"적을 타격하기 전에 남은 보호막을 위력 한도까지 뜯어 자신의 보호막으로 사용합니다. 보호막이 없는 적도 타격합니다","상대가 보호막을 두른 직후 접근하세요. 내 보호막이 더 강하면 그대로 유지됩니다","skill-FB04","impact"]);
  entries.get("FB04").rule.catalog={"tags":["공격","방어"],"revision":"1.570"};
  define(...["FA03","이슬 정화","Dewfall","bloom","ally",3,0,0.56,0,0.18,2,"자신 또는 아군 한 기의 속박과 집중 사격 표식을 지우고 체력을 회복합니다. 병과의 제압은 해제되지 않습니다","속박된 선봉이나 운반병을 풀어 주세요. 부상만 입은 아군도 회복합니다","skill-FA03","resonance"]);
  entries.get("FA03").rule.catalog={"tags":["회복","방어"],"revision":"1.570"};
  define(...["FA04","수액 나눔","Sap Exchange","sap","self",0,2,0.68,0,0.25,3,"자신의 최대 체력 10%를 써서 주변의 다른 아군 중 체력 비율이 낮은 두 기까지 회복합니다","반경 안에 부상자가 있어야 합니다. 두 명이 다쳤을 때 효율이 높습니다","skill-FA04","resonance"]);
  entries.get("FA04").rule.catalog={"tags":["회복"],"revision":"1.570"};
  define(...["FM03","계승 칙령","Royal Writ","relay","ally",3,0,0,0,0.18,3,"다른 아군 모나크 엘리트 발밑에 왕실 표식을 새겨 이번 라운드의 계승 속도를 즉시 최대로 높입니다","첫 타격 전에 전달하세요. 이미 발사한 공격의 횟수는 늘지 않습니다","skill-FM03","recharge"]);
  entries.get("FM03").rule.catalog={"tags":["이동","강화"],"revision":"1.570"};
  define(...["FM04","왕로 개척","Crown Trail","cleave","enemy",1,0,0.76,0,0.16,2,"적을 베고 그 칸에 다음 라운드의 기동 기록을 남깁니다. 자신이 계승으로 가속 중이면 위력이 1.5배가 됩니다","먼저 계승을 받고 길을 여세요. 다음 라운드에 후속 기사가 빈칸을 이어 밟을 수 있습니다","skill-FM04","slash"]);
  entries.get("FM04").rule.catalog={"tags":["공격","이동"],"revision":"1.570"};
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
  function cargoShare(t,s){return !t.id&&!t.raided?Math.min(t.carry||0,Math.floor((t.carry||0)*s.power)):0}
  const harmful=t=>current(t,'bind')||current(t,'mark');
  const shieldLeft=t=>current(t,'shield')?.strength||0;
  function legal(u,t,s){
    if(s.faction&&s.faction!==u.faction)return false;
    if(!lineOfSight(u,t)||s.target==='enemy'&&baseImmune(t))return false;
    if(['swap','evac','push','pull'].includes(s.effect)&&RolePassives.suppressed(t))return false;
    if(['swap','evade','dash','breakthrough'].includes(s.effect)&&RolePassives.suppressed(u))return false;
    switch(s.effect){
      case 'crossfire':return !!spotter(u,t);
      case 'linkGuard':return !!t.id&&t.id!==u.id;
      case 'raid':return cargoShare(t,s)>0;
      case 'strip':case 'cleave':return true;
      case 'bloom':return !!harmful(t)||hp(t)<maxHP(t);
      case 'sap':return u.curhp>u.hp*.10&&patients(u,s).length>0;
      case 'relay':return !!t.id&&t.id!==u.id&&t.faction==='monarch'&&Succession.speed(t)<FieldAbilities.settings(t).inherit;
      case 'evade':return attackDistance(u,t)===1&&!current(u,'bind')&&vacancy(t);

      case 'dash':return dashPath(u,t);
      case 'standard':return vacantFor(u,t)&&!inOrderBerth(u,t)&&!inHomeBerth({side:1-u.side},t)&&!Succession.active(u,t);
      case 'breakthrough':return !current(u,'bind')&&dashPath(u,t)&&Succession.active(u,t);
      case 'oath':return !!t.id&&t.id!==u.id&&t.side===u.side;
      case 'wall':return vacantFor(u,t)&&!border(orderSite(u.side)).concat(border(state.site[1-u.side])).some(p=>!dist(p,t))&&!state.zones.some(z=>!dist(z,t));
      case 'trap':return vacantFor(u,t)&&!state.zones.some(z=>z.effect==='trap'&&!dist(z,t));
      case 'push':case 'pull':return dist(u,t)>0&&vacantFor(u,shiftCell(u,t,s.effect==='pull'));
      case 'swap':return t!==u&&!!t.id&&vacancy(t,t)&&vacancy(u,u);
      case 'evac':return !!t.id&&!inOrderBerth(t)&&!!dock(t);

      case 'shield':case 'boost':return u===t;
      case 'overdrive':return u.curhp>u.hp*.12;
      default:return true;
    }
  }
  function row(s){return state.skillMetrics[s.id]??={casts:0,failed:0,damage:0,healing:0,absorbed:0,prevented:0,controlSeconds:0,moves:0,crewKills:0,cargoLost:0}}
  function feedback(u,t,s,phase,instant=false){
    const cues=state.skillCues;if(cues.length>=30)cues.shift();
    const cue={...(phase==='release'?{label:s.name}:{}),caster:u.deployment,id:s.id,effect:s.effect,phase,at:state.elapsed,src:{x:u.x,y:u.y},x:t.x,y:t.y,side:u.side,radius:s.radius};
    cues.push(cue);
    if(['FM01','FM02','SM01','SM02'].includes(s.id)){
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
  function heal(u,t,amount,s,origin=u){if(!targetAlive(t))return;const n=FieldAbilities.recoveryAmount(t,amount);if(t.id)t.curhp+=n;else t.hp+=n;row(s).healing+=n;if(n){t.healedAt=state.elapsed;if(typeof DeploymentHUD!=='undefined')DeploymentHUD.heal(t,n);if(typeof SignatureFX!=='undefined')SignatureFX.heal(state,s.id,origin,t,n)}}
  function relocate(t,p){const from=CombatArt.position(t,state.elapsed);if(t.id){
      t.sx=from.x;t.sy=from.y;t.locomotion=null;if(t.motion&&currentCommand(t)==='move')stopMotion(t);
      if(!t.commands?.slice(t.actionIndex||0).includes('move'))t.route=[];t.passing=false;t.walkSlots=[];
    }else{t.ix=from.x;t.iy=from.y;if(t.mode==='mining'){t.mode='to';t.progress=0}}
    t.x=p.x;t.y=p.y;t.stepAt=state.elapsed;t.stepDuration=.28;state.formationDirty=true;
  }
  function evade(u,t,cue){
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
    u.locomotion=null;u.x=t.x;u.y=t.y;u.sx=from.x;u.sy=from.y;u.stepAt=state.elapsed;u.stepDuration=.19;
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
      else if(t.side!==u.side)deal(u,t,s.effect==='bell'&&!dist(t,z)?{...s,power:s.power*1.5}:s,hits,z);
    }
  }
  function activate(u,t,s,hits){
    row(s).casts++;const cue=feedback(u,t,s,'release');
    const friends=living().filter(v=>v.side===u.side&&inArea(t,v,s.radius));
    switch(s.effect){
      case 'crossfire':{
        cue.partner=tilePosition(spotter(u,t));
        deal(u,t,{...s,power:s.power*(current(t,'mark')?1.5:1)},hits);
        break;
      }
      case 'linkGuard':
        for(const v of [u,t])status(v,{...s,effect:'shield',source:u});
        break;
      case 'raid':{
        const n=cargoShare(t,s);
        t.carry-=n;t.raided=true;
        state.corium[u.side]+=n;state.plundered[u.side]+=n;
        if(!u.side&&state.report)state.report.loot+=n;
        row(s).cargoLost+=n;cue.amount=n;
        FieldAbilities.cue('plunder',u,n,t);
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
      case 'relay':Succession.mark(u,t,0);Succession.enter(t,0);break;
      case 'cleave':
        Succession.mark(u,t,1);
        deal(u,t,{...s,power:s.power*(Succession.speed(u)?1.5:1)},hits);
        break;
      case 'damage':case 'drain':deal(u,t,s,hits);break;
      case 'burst':pulse({source:u,s,x:t.x,y:t.y},hits);break;
      case 'heal':heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s);break;
      case 'cover':for(const v of friends)status(v,{...s,source:u});break;
      case 'push':case 'pull':cue.displaced=t.id?t.deployment:null;relocate(t,shiftCell(u,t,s.effect==='pull'));cue.arrival=tilePosition(t);row(s).moves++;break;
      case 'evac':relocate(t,dock(t));cue.arrival=tilePosition(t);row(s).moves++;break;
      case 'evade':evade(u,t,cue);row(s).moves++;break;

      case 'dash':relocate(u,t);if(u.faction==='monarch')Succession.enter(u,0);row(s).moves++;break;
      case 'standard':Succession.mark(u,t,0);break;
      case 'breakthrough':relocate(u,t);Succession.enter(u,0);row(s).moves++;break;
      case 'oath':status(t,{...s,effect:'shield',source:u,power:s.power*(Succession.speed(t)?1.5:1)});break;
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
      const expired=z.expiresRound!=null?state.round>=z.expiresRound:state.elapsed+1e-8>=z.until;
      if(z.effect==='grove'&&state.elapsed+1e-8>=z.next){pulse(z,hits);z.next++}
      if(z.effect==='trap'&&!expired&&living().some(t=>t.side!==z.source.side&&!dist(t,z)&&!baseImmune(t))){pulse(z,hits);return false}
      if(expired){
        if(z.effect==='wall')removeWall(z);
        else if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
        if(['orbital','bomb','bell'].includes(z.effect))pulse(z,hits);
      }
      return !expired;
    });
  }
  function mitigation(hit){
    const mark=current(hit.target,'mark'),cover=current(hit.target,'cover'),shield=current(hit.target,'shield');
    if(mark){hit.damage*=1+mark.strength;hit.potential*=1+mark.strength}
    if(cover){const n=hit.damage*cover.strength;hit.damage-=n;row(cover).prevented+=n;if(typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,cover.id,hit.target,hit.source,n)}
    if(shield){const n=Math.min(hit.damage,shield.strength);hit.damage-=n;shield.strength-=n;row(shield).absorbed+=n;if(n>0){if(shield.strength===0)globalThis.CoriumThree?.recordShieldBreak?.(hit.target,shield,state.elapsed,hit.source);vfx('shield',hit.target.x,hit.target.y,hit.target.side);if(typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,shield.id,hit.target,hit.source,n);else audio('absorb',hit.target)}}
  }
  function confirmed(hit,actual){
    const mark=current(hit.target,'mark');if(mark&&typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,mark.id,hit.target,hit.source,actual);
    if(!hit.skill)return;const s=entries.get(hit.skill).rule;row(s).damage+=actual;
    if(actual>0&&typeof SignatureFX!=='undefined')SignatureFX.directHit?.(state,s.id,hit.source,hit.target,actual);
    if(s.effect==='drain')heal(hit.source,hit.source,actual*.5,s,hit.target);
  }
  function areaTargets(u,s,t){return living().filter(v=>inArea(t,v,s.radius)&&(s.effect==='grove'||!baseImmune(v)))}
  function score(u,s,t,enemies){
    const nearest=p=>Math.min(8,...enemies.map(v=>attackDistance(p,v)));
    const risk=p=>enemies.filter(v=>v.id?basicAttackInRange(v,p,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,p):trooperCanReach(v,p)).length;
    const injury=t.id||t.serial!=null?1-hp(t)/maxHP(t):0;
    switch(s.effect){
      case 'crossfire':return 2+injury+(current(t,'mark')?5:0);
      case 'linkGuard':return [u,t].reduce((n,v)=>n+(shieldLeft(v)?0:risk(v)),0);
      case 'raid':return cargoShare(t,s);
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
      case 'swap':return injury>.35&&risk(t)>risk(u)?8:0;
      case 'grove':return areaTargets(u,s,t).filter(v=>v.side===u.side).reduce((n,v)=>n+Math.min(50,maxHP(v)-hp(v)),0)/10;
      case 'cover':return areaTargets(u,s,t).filter(v=>v.side===u.side&&risk(v)).length;
      case 'oath':case 'shield':return current(t,'shield')?0:risk(t)*(1+injury);
      case 'boost':return current(u,'boost')?0:Number(u.order?.kind==='attack'||u.order?.kind==='guard'||enemies.some(v=>basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,v)));
      case 'overdrive':return Number(u.curhp>u.hp*.4&&enemies.some(v=>basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,v))&&!current(u,'boost'));
      case 'standard':return state.captains.some(v=>v.live&&v.side===u.side&&v!==u&&v.route?.some(p=>!dist(p,t)))?2:0;
      case 'breakthrough':case 'dash':return Math.max(0,nearest(u)-Math.max(u.rng,nearest(t)));
      case 'trap':case 'wall':return enemies.reduce((n,e)=>n+Number(attackDistance(e,t)===1&&(e.motion?.path?.some(p=>!dist(p,t))||e.carry>0)),0);
      case 'bell':case 'bomb':case 'orbital':case 'burst':return areaTargets(u,s,t).filter(v=>v.side!==u.side).reduce((n,e)=>n+1+(e.carry>0?.25:0),0);
      case 'bind':return current(t,'bind')?0:Number(t.carry>0||t.motion?.status==='moving');
      case 'mark':return current(t,'mark')?0:1+risk(u);
      case 'pull':return dist(u,t)>1?1+Number(t.carry>0):0;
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
    if(s.effect==='raid'){
      const loaded=v=>v&&v.side!==u.side&&v.hp>0&&cargoShare(v,s)>0;
      return loaded(body)?body:state.troops.find(v=>loaded(v)&&!dist(v,p));
    }
    return [body,...living().filter(v=>!dist(v,p))].find(v=>v&&((v.side===u.side)===(s.target==='ally')));
  }
  function evadeDanger(u,p,enemies){
    let danger=state.environment?.warning&&RegionEnvironment.inside(p,state.environment.warning)?5:0;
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
    if(best&&risk-lowest>=1)FieldAbilities.playerSkill(u.side,u,best,'C09');
  }
  function ai(){
    if(state.elapsed<(state.nextSkillThink||0))return;state.nextSkillThink=state.elapsed+.65;
    for(const u of state.captains){
      if(!u.live||!state.skillSides.includes(u.side)||!u.activeSkills?.length)continue;
      const enemies=living().filter(v=>v.side!==u.side);
      if(u.activeSkills.includes('C09'))react(u,enemies);
      if(u.commandComplete)continue;
      // Slot order is for display. Check a situational faction skill before a repeatable self buff.
      for(const base of FieldAbilities.activeList(u).sort((a,b)=>Number(!!b.faction)-Number(!!a.faction))){
        if(FieldAbilities.status(u,base.id,true).name!=='READY')continue;
        const s=configured(base);
        const targets=s.target==='self'?[u]:s.target==='area'||s.target==='tile'?attackCells(u,s.range):living();
        let best=null,value=0;
        for(const t of targets){if(!FieldAbilities.valid(u.side,u,t,s.id,true))continue;const n=score(u,s,t,enemies);if(n>value){value=n;best=t}}
        if(best){FieldAbilities.orderSkill(u.side,u,best,s.id);break}
      }
    }
  }
  return {entries,defaults,configured,feedback,row,active,current,mitigation,confirmed,tickZones,expireRoundZones,ai,targetAt,evasionCells};
})();
