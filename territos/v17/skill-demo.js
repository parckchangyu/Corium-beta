// Runs only inside the encyclopedia frame. The camera follows the demonstration on a full field.
const FieldSound={play:(kind,pan)=>SkillDemo.sound(kind,pan)};
globalThis.SkillDemo=(()=>{
  const activeTypes=new Set('snare backstep crossfire rescue heist strip bloom sap relay cleave standard breakthrough oath bell damage burst dash evade push bind heal shield boost mark cover pull bomb grove wall orbital evac overdrive trap drain swap'.split(' '));
  const passiveTypes=new Set('succession sacrifice pursuit splash ricochet suppression aid cooperation plunder resonance screen brace shell linked drill charge sight cargo finish lone mine rage medic workshop root'.split(' '));
  activeTypes.add('flash');activeTypes.add('fuse');
  const frames=new Map();
  let customTrigger=null,cycle=0,inView=true,observer=null;
  let spec,actor,ally,enemy,target,skill,phase='idle',raf=0,previous=0,remainder=0,releaseAt,end,events=[],result='',lastMessage='',attempted=false;
  const point=(x,y)=>({x,y});
  const hp=u=>u.id?u.curhp:u.hp;
  const describe=u=>u.name||(u.side?'적 트루퍼':'아군 트루퍼');
  const number=n=>Number(n.toFixed(1));
  const type=()=>spec.template;
  const all=()=>[...state.captains,...state.troops];
  const send=(p,msg)=>{if(phase!==p||msg!==lastMessage){phase=p;lastMessage=msg;spec.onStatus(p,msg,cycle)}};
  function unit(id,side,x,y){
    const u=makeCaptain(id,side,x,y);u.order={};state.captains.push(u);return u;
  }
  function crew(side,x,y){
    const u={side,x,y,hp:70,maxhp:100,variant:2,serial:1,lane:1,carry:0,mode:'to',faction:state.teams[side]};
    state.troops.push(u);return u;
  }
  function route(u,path){u.route=path;u.motion=motionPlan(u);u.walkSlots=[]}
  function schedule(at,fn){events.push({at,fn})}
  function strike(from,to){
    if(!targetAlive(from)||!targetAlive(to)||!basicAttackInRange(from,to,FieldAbilities.stat(from,'rng'))||!lineOfSight(from,to))return;
    const hits=[];from.order??={};orderedStrike(from,{result:'hit',target:to},tilePosition(to),hits,volleyPower(from,attackCount(from)));settleHits(hits);
  }
// SkillDemo runs in its own 10×10 scene. Drive it with the production order
// implementation, including the two-second flight and actual resource loss.
function captainScenario(){
  actor.x=2;actor.y=5;
  enemy=unit('U02',1,4,5);
  const faction=actor.faction;
  state.round=CaptainOrders.unlock;
  Object.assign(state,{squadIds:[[actor.id],[enemy.id]],boarders:[],hatchAt:[0,0],
    hand:[],enemyHand:[],library:[],enemyLibrary:[],redeployRound:[{},{}],ready:[false,false],
    corium:[100,1000],skillSides:[]});
  CaptainOrders.init();
  if(faction==='union'){
    target=point(4,5);crew(1,5,6);
    ally=unit(actor.id==='U03'?'U04':'U03',0,3,6);
  }
  if(faction==='astra'){
    unit('U03',1,3,4);crew(1,3,6);
    // The preview has no carrier. Give the local edge the enemy docking lane.
    state.site[1]=0;
  }
  if(faction==='monarch'){
    actor.curhp=actor.hp*.75;
    schedule(1.6,()=>strike(actor,enemy));
    for(let i=1;i<=3;i++)schedule(1+i*1.25,()=>{state.round++;CaptainOrders.newRound()});
  }
  customTrigger=()=>CaptainOrders.issue(actor,target);
  releaseAt=.85;end=faction==='union'?4.2:faction==='monarch'?5.2:3.15;
}
function captainResult(){
  if(!attempted)return spec.name+' · '+CaptainOrders.unlock+'라운드';
  const left=CaptainOrders.remaining(actor);
  switch(actor.faction){
    case 'union':return state.wings.length?'폭격까지 '+(state.wings[0].at-state.elapsed).toFixed(1)+'초':'V자 3칸 폭격 · 아군도 피해를 받습니다';
    case 'black_comet':return '적 코리움 1,000 → '+state.corium[1]+' · 아군 코리움 '+state.corium[0];
    case 'astra':return '적군 전원 귀환 · 다음 라운드부터 기본 비용으로 재출격';
    case 'monarch':return left?'강화 '+left+'R · 체력 '+actor.hp+' · 공격력 '+number(FieldAbilities.stat(actor,'atk'))+' · 방어력 '+number(100*FieldAbilities.stat(actor,'defense'))+'%':'강화 종료 · 체력 '+actor.hp;
  }
}
function drawCaptainDemo(g,e,project,badge){
  const age=state.elapsed-releaseAt;
  if(actor.faction==='union'){
    if(age<0||age<2)for(const p of CaptainOrders.wing(0,target))
      TerritosWorld.tileLine(g,e,p.x,p.y,'#ffd49b',age<0?'#ffc15e35':'#ff55205d');
    else if(age<2.55){
      g.save();g.globalAlpha=1-(age-2)/.55;
      for(const p of CaptainOrders.wing(0,target))TerritosWorld.tileLine(g,e,p.x,p.y,'#fff4ce','#ff982fdb');
      g.restore();
    }
    return;
  }
  if(actor.faction==='black_comet'){
    badge(enemy,age<0?'1,000':age<1?'−250':'750','#ecacff',Math.max(0,age),true);
    badge(actor,'100','#ecacff',0,true);
  }
  if(age<0)return;
  if(actor.faction==='monarch'){
    const n=CaptainOrders.remaining(actor);
    badge(actor,n?'M00.EXE · '+n+'R':'강화 종료','#ffdf90',age);
  }
  if(actor.faction==='astra'){
    const docks=border(state.site[1]),k=Math.min(1,age/.85);
    if(age<1.15)for(const [i,v] of state.ultimateCues[0].tiles.entries()){
      const a=project(v.x,v.y),b=project(docks[i].x,docks[i].y);
      g.save();g.strokeStyle='#9fffd6';g.lineWidth=2;g.globalAlpha=Math.max(.12,1-k);
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      g.globalAlpha=1;g.fillStyle='#bbffdc';g.beginPath();g.arc(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k-24*Math.sin(k*Math.PI),4,0,2*Math.PI);g.fill();g.restore();
    }
    badge(actor,'강제 귀환','#b2ffcf',age);
  }
}

  // Reuse the isolated miniature and its fixed timestep. The sequence is a
  // choice of real queued casts; no damage, shield or heal is scripted.
  function pairScenario(){
    const reverse=spec.reverse??(frameElement?.dataset.reverse==='1');
    const at=(when,caster,recipient)=>schedule(when,()=>{
      const id=CoriumEnergy.skill(caster),ability=FieldAbilities.skillFor(caster,id);
      const cast=ability&&FieldAbilities.request(0,caster,recipient,id);
      result=cast?ability.name:'시전 대상 없음';
    });
    const first=reverse?1.3:.5,second=reverse?.5:1.3;
    let subject;
    releaseAt=.4;end=2.55;
    customTrigger=()=>true;
    switch(actor.faction){
      case 'union':
        state.teams[1]='black_comet';
        ally=unit('U05',0,3,4);
        target=subject=enemy=unit('B01',1,3,5);
        at(first,actor,enemy);at(second,ally,enemy);
        break;
      case 'black_comet':
        actor.x=1;
        ally=unit('B16',0,3,6);
        target=subject=enemy=unit('U01',1,3,5);
        at(first,ally,enemy);at(second,actor,enemy);
        break;
      case 'astra':{
        actor.y=6;
        ally=unit('A11',0,2,5);
        const officer=unit('A02',0,4,6);
        officer.curhp-=145;
        subject=crew(0,3,6);subject.hp=35;
        target=enemy=unit('U01',1,3,5);
        unit('U04',1,4,5);
        at(first,actor,subject);at(second,ally,enemy);
        break;
      }
      case 'monarch':{
        actor.x=3;actor.y=4;
        ally=unit('M06',0,2,5);
        ally.curhp-=90;
        const guard=unit('M01',0,2,6);
        target=subject=enemy=unit('U01',1,4,5);
        at(.4,actor,ally);
        at(reverse?1.65:1,ally,enemy);
        at(reverse?1:1.65,guard,ally);
        end=2.95;
        break;
      }
      default:return false;
    }
    pairReading=()=>(result?result+'　':'')+describe(subject)+' · HP '+
      number(subject.initialHP)+' → '+number(Math.max(0,hp(subject)));
    return true;
  }
  let pairReading;

  function scenario(){
    const economy=structuredClone({...defaultTrooperEconomy(),...globalThis.CORIUM_RELEASE?.economy});
    state={boardSize:10,hand:[],enemyHand:[],library:[],enemyLibrary:[],captains:[],troops:[],teams:[unitById(spec.holder).faction,'union'],elapsed:0,time:0,round:1,phase:'action',winner:null,
      economy,factionBalance:economy.factions||FactionRegistry.defaults(),site:[0,2],voyages:[],mines:[],mineSelection:[[],[]],obstacles:[],
      castQueue:[],cooldowns:{},zones:[],wallCells:new Set(),skillCues:[],skillMetrics:{},passiveCues:[],passiveMetrics:{},fallen:[],motionCues:[],
      corium:[0,0],plundered:[0,0],lostCargo:0,lastPlunder:[null,null],damageCues:new Map(),upgrades:[[0,0,0],[0,0,0]],stepTime:.28,report:{moved:0,blocked:0,loot:0,kills:0,losses:0}};
    Object.assign(state,{matchMode:'skill-demo',stageId:1,carrierHP:[800,800],carrierMaxHP:800,ready:[false,false]});
    customTrigger=null;
    shots=[];particles=[];effectSeed=8542;events=[];result='';lastMessage='';attempted=false;remainder=0;previous=0;
    actor=unit(spec.holder,0,2,5);skill=spec.kind==='active'?FieldAbilities.skillFor(actor,spec.id):null;
    const t=type(),active=spec.kind==='active';
    const friend=()=>unit(t==='swap'?'A02':actor.id==='U06'?'U07':'U06',0,2,4);
    const foe=(x,y,id='U06')=>unit(id,1,x,y);
    ally=null;enemy=null;target=actor;
    if(spec.kind==='pair')return pairScenario();
    if(spec.kind==='ultimate'){captainScenario();return true}
    if(active){
      if(!skill||!activeTypes.has(t)&&!frames.has(t))return false;
      if(skill.target==='ally'||['grove','cover'].includes(t)){ally=friend();ally.curhp=Math.ceil(ally.hp*.35)}
      if(!['standard','breakthrough','oath','dash','evade','swap','evac','heal','grove','wall','overdrive'].includes(t)){
        if(t==='crossfire')state.teams[1]='black_comet';
        enemy=foe(t==='pull'||t==='trap'?4:3,5,t==='crossfire'?'B10':'U06');
      }
      if(['bell','burst','orbital','bomb'].includes(t))foe(4,4,'U07');
      if(t==='grove'||t==='drain')actor.curhp=Math.floor(actor.hp*.55);
      target={self:actor,enemy,ally,tile:point(t==='dash'?4:3,5),area:tilePosition(ally||enemy||actor)}[skill.target];
      
      if(t==='crossfire'){
        ally=unit('U16',0,3,4);
        foe(4,5,'B17');schedule(.2,()=>FieldAbilities.playerSkill(0,ally,enemy,'FU01'));
      }
      if(t==='rescue'){
        ally.y=3;enemy.y=3;
        ally.activeEffects={bind:{id:'C05',strength:0,until:4}};
        schedule(1,()=>strike(enemy,ally));
      }
      if(t==='heist'){
        state.captains.splice(state.captains.indexOf(enemy),1);
        target=enemy=crew(1,3,5);enemy.mode='back';enemy.carry=60;
      }
      if(t==='strip')enemy.activeEffects={shield:{id:'C07',strength:35,until:5}};
      if(t==='bloom')ally.activeEffects={bind:{id:'C05',strength:0,until:5},mark:{id:'FU01',strength:.2,until:4}};
      if(t==='sap'){
        ally=unit('A04',0,2,4);ally.curhp=ally.hp*.42;
        const other=unit('A08',0,1,5);other.curhp=other.hp*.64;
      }
      if(t==='relay'){
        state.captains.splice(state.captains.indexOf(ally),1);
        target=ally=unit('M06',0,3,4);
      }
      if(t==='cleave'){
        ally=unit('M03',0,2,4);
        Succession.mark(ally,actor,0);Succession.enter(actor,0);
      }
      if(t==='snare'){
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
      if(t==='standard'){
        ally=unit(actor.id==='M05'?'M07':'M05',0,3,4);
        route(ally,[point(3,5)]);schedule(1,()=>stepElites([ally]));
      }
      if(t==='pull'){
        ally=unit('B16',0,3,6);
        schedule(.2,()=>FieldAbilities.playerSkill(0,ally,point(3,5),'SB02'));
      }
      if(t==='swap'){
        const grower=unit('A19',0,1,6);
        ally.x=4;ally.y=5;
        schedule(.2,()=>FieldAbilities.playerSkill(0,grower,tilePosition(actor),'FA01'));
      }
      if(t==='breakthrough'){
        target=point(4,5);ally=unit('M06',0,4,5);enemy=foe(4,6);
        schedule(.2,()=>FieldAbilities.playerSkill(0,ally,point(4,3),'FM05'));
      }
      if(t==='oath'){
        state.captains.splice(state.captains.indexOf(ally),1);
        target=ally=unit('M05',0,3,4);enemy=foe(4,4);
        ally.inheritedAt=state.round;ally.inheritedSpeed=20;
        schedule(1,()=>strike(enemy,ally));
      }
      if(t==='evade'){
        enemy=foe(4,5,actor.id==='U10'?'U04':'U10');target=tilePosition(actor);
        enemy.order={kind:'attack',to:tilePosition(actor),occupied:true,
          originalId:actor.id,originalDeployment:actor.deployment};
        schedule(.78,()=>{
          const hits=[],outcome=resolveTile(enemy);
          orderedStrike(enemy,outcome,enemy.order.to,hits,volleyPower(enemy,attackCount(enemy)));
          settleHits(hits);
          result=outcome.result==='evade'?'회피 −0':tacticalLabel[outcome.result];
        });
      }
      if(t==='flash'){
        schedule(1.35,()=>strike(enemy,actor));
        schedule(2.15,()=>strike(enemy,actor));
        schedule(3.45,()=>strike(enemy,actor));
      }
      if(t==='fuse'){
        foe(5,5,'U07');
        schedule(1.05,()=>FieldAbilities.playerSkill(1,enemy,null,'C09'));
      }
      if(t==='trap'){route(enemy,[target]);schedule(1.1,()=>stepElites([enemy]))}
      if(t==='bind'){
        route(enemy,[point(enemy.x,enemy.y-1)]);schedule(.7,()=>stepElites([enemy]));schedule(skill.duration+skill.castTime+.7,()=>stepElites([enemy]));
      }
      if(t==='boost')schedule(.85,()=>strike(actor,enemy));
      if(t==='mark')schedule(.85,()=>strike(actor,enemy));
      if(t==='shield'||t==='cover')schedule(.85,()=>strike(enemy,t==='shield'?actor:ally));
      if(t==='flash'){releaseAt=.35;end=3.95;return true}
      if(t==='fuse'){releaseAt=.35;end=3.1;return true}
      releaseAt=skill.chainName?1:.35;end=releaseAt+skill.castTime+Math.max(1.4,t==='snare'?2.25:skill.duration||0)+(t==='bind'?.8:.25);
    }else{
      if(!passiveTypes.has(t)&&!frames.has(t))return false;
      if(['sacrifice','aid','linked','screen','cooperation','medic'].includes(t))ally=friend();
      if(t==='cooperation'||t==='linked'){
        ally.x=5;route(ally,[point(4,4),point(3,4)]);
        schedule(.42,()=>stepElites([ally]));schedule(.85,()=>stepElites([ally]));
      }
      if(t==='workshop')ally=crew(0,2,4);
      if(['mine','root'].includes(t))state.mines.push([1,5]);
      if(['aid','medic','resonance','root','rage'].includes(t)){const u=ally||actor;u.curhp=Math.floor(u.hp*.4)}
      
      if(t==='succession'){
        // Mark the two actual steps, advance a round, then inherit on one step.
        ally=unit(actor.id==='M02'?'M01':'M02',0,3,6);
        route(ally,[point(3,5),point(3,4)]);
        schedule(.45,()=>stepElites([ally]));
        schedule(.92,()=>stepElites([ally]));
        schedule(1.45,()=>{
          FieldAbilities.emit('actionEnd',ally);
          state.round++;
          route(actor,[point(3,5)]);
          result='다음 라운드 · 다른 기사가 밟을 때까지 유지';
        });
        schedule(2.16,()=>stepElites([actor]));
      }
      if(t==='ricochet'){
        state.obstacles.push([3,5]);
        foe(4,5);
        target=enemy=foe(5,5,'U17');
        actor.order={kind:'attack',to:tilePosition(enemy),occupied:true};
      }else if(!['succession','aid','medic','workshop','root','resonance','cooperation'].includes(t)){
        enemy=['plunder','cargo'].includes(t)?crew(1,3,5):foe(t==='sight'?actor.x+Math.min(3,actor.rng):t==='shell'?4:3,5,t==='drill'?(UNITS.find(u=>u.defense>=.28)?.id||'U01'):t==='shell'?'U10':'U06');
        // A guardian must be outside the attacker's reach to show screen instead of sacrifice.
        if(t==='screen'){enemy.x=3;enemy.y=3}
        target=enemy;
      }else target=ally||actor;
      if(t==='suppression'){
        enemy.y=4;
        actor.order={kind:'attack',to:point(3,5),occupied:false};
        route(enemy,[actor.order.to]);schedule(.65,()=>stepElites([enemy]));
      }
      if(t==='splash')foe(3,4,'U07');
      if(t==='pursuit')foe(actor.rng>=2?4:3,actor.rng>=2?5:4,'U07');
      if(t==='finish'||t==='pursuit')enemy.curhp=t==='pursuit'?1:Math.ceil(enemy.hp*.35);
      if(t==='plunder'||t==='cargo'){
        enemy.carry=40;enemy.mode='back';
        if(t==='plunder'){
          // Show a loaded crew surviving a first volley, then award only the confirmed kill.
          enemy.hp=enemy.maxhp=volleyPower(actor,attackCount(actor))*state.economy.tactics.hit*state.economy.trooperCombat.eliteDamageTakenPercent/100*1.35;
          schedule(.55,()=>strike(actor,enemy));
        }
      }
      if(t==='charge'){actor.x=1;actor.y=4;route(actor,[point(1,5),point(2,5)]);schedule(.3,()=>stepElites([actor]));schedule(.7,()=>stepElites([actor]))}
      releaseAt=1.25;end=2.75;
      if(t==='succession'){releaseAt=2.48;end=3.95}
    }
    if(frames.has(t)){
      const custom=frames.get(t)({state,actor,ally,enemy,skill,schedule,unit,crew,point})||{};
      target=custom.target??target;end=custom.end??end;releaseAt=custom.releaseAt??releaseAt;
      customTrigger=custom.trigger||null;
    }
    return true;
  }
  function trigger(){
    if(customTrigger){attempted=customTrigger()!==false;return}
    if(skill?.owner){
      if(skill.shape==='rim')enemy.x=4;
      if(skill.shape==='convoy')crew(0,3,4);
      actor.curhp=Math.min(actor.curhp,actor.hp*.8);
      target=SeasonActives.candidates(actor,skill)[0];
      attempted=!!target&&FieldAbilities.request(0,actor,target,spec.id);return;
    }
    if(skill&&FieldAbilities.isAutomatic(spec.id)){
      attempted=FieldAbilities.playerSkill(0,actor,null,spec.id);
      if(attempted&&spec.id==='C09')target=tilePosition(actor);
      return;
    }
    if(skill){attempted=FieldAbilities.request(0,actor,target,spec.id);return}
    const t=type();attempted=true;
    if(['aid','medic','workshop','resonance','root'].includes(t)){FieldAbilities.emit('actionEnd',actor);return}
    if(t==='succession'){
      result='표식 소모 · 이번 액션 속도 +'+Succession.speed(actor);
      return;
    }
    if(t==='cooperation'){
      FieldAbilities.emit('formation',actor);
      result='아군 1기 인접 · 공격력과 방어력 +'+number(100*actor.teamBonus)+'%';return;
    }
    if(['screen','sacrifice','brace','shell'].includes(t)){strike(enemy,ally||actor);return}
    if(t==='pursuit')actor.pursuitMark=enemy;
    if(t==='suppression'||t==='ricochet'){
      const hits=[];
      orderedStrike(actor,resolveTile(actor),actor.order.to,hits,volleyPower(actor,attackCount(actor)));
      settleHits(hits);
    }else strike(actor,enemy);
    if(t==='pursuit')schedule(state.elapsed+.4,()=>{RolePassives.pursuit(actor);if(actor.pursuitMark!==enemy)strike(actor,actor.pursuitMark)});
    if(t==='suppression'&&enemy.suppressedRound){
      schedule(state.elapsed+.55,()=>{state.round++;result='다음 액션 이동력 '+enemy.mov+' → '+FieldAbilities.stat(enemy,'mov')});
    }
  }
  function outcomes(){
    if(spec.kind==='pair')return pairReading();
    if(spec.kind==='ultimate')return captainResult();
    const t=type(),notes=[],metric=state.skillMetrics[spec.id];
    // A holder may also have other traits. Report only the selected passive's contribution.
    if(!skill){
      if(result)return result;
      const value=state.passiveMetrics[spec.id]?.total;
      if(!value)return '';
      if(t==='ricochet')return spec.name+' · 적 지원병에게 피해 '+number(enemy.initialHP-hp(enemy));
      if(t==='plunder')return '적 트루퍼 처치 · 코리움 +'+number(state.plundered[0]);
      if(t==='pursuit')return '연쇄 · 첫 대상 처치 후 다음 적에게 연속 타격';
      if(t==='suppression')return '예측 치명타 · 다음 액션 이동 불가';
      const label=['aid','medic','root','resonance','workshop'].includes(t)?'체력 +':
        ['brace','screen','shell'].includes(t)?'피해 감소 ':t==='sacrifice'?'대신 받은 피해 ':
        t==='splash'?'주변 피해 ':'추가 피해 +';
      return spec.name+' · '+label+number(value);
    }
    if(metric?.chains){
      if(t==='swap')return '즉시 개화 · 회복 '+number(metric.healing);
      if(t==='breakthrough')return '교대 참격 · 피해 '+number(metric.damage);
      if(t==='pull')return '지뢰 폭발 · 2초 속박';
      if(t==='crossfire')return '표식 전파 · 피해 '+number(metric.damage);
    }
    if(t==='oath'&&metric?.casts)return metric.ripostes?'반격 · 피해 '+number(metric.damage):'계승 · 보호막 ×1.5';
    if(t==='flash'&&metric?.casts){
      if(SeasonActives.current(enemy,'flash'))notes.push('실명 · 타격 차단 '+(metric.deniedShots||0)+'회');
      else if(metric.deniedShots)notes.push('타격 '+metric.deniedShots+'회 차단 · 실명 종료');
      else notes.push('섬광 예고');
    }
    if(t==='fuse'&&metric?.casts){
      const struck=all().filter(v=>v.side!==actor.side&&hp(v)<v.initialHP).length;
      notes.push(struck?'폭발 · 적 '+struck+'기 타격':FieldAbilities.status(enemy,'C09').remaining?'회피한 적을 따라 이동':'도화선 부착');
    }
    if(t==='standard'&&metric?.casts)notes.push(Succession.speed(ally)?'깃발 소모':'깃발 설치 · 밟을 때까지 유지');
    if(metric?.casts){
      if(t==='crossfire')notes.push(ally.name+' 조준 · 표식 연계');
      if(t==='rescue'&&ally.y===4&&!ally.activeEffects.bind)return metric.absorbed?'보호막 흡수 '+number(metric.absorbed):'속박 해제 · 1칸 구조 · 보호막';
      if(t==='heist'&&actor.x===1)return '코리움 +'+number(state.plundered[0])+' · 1칸 후퇴';
      if(t==='strip')notes.push('보호막 탈취 '+number(actor.activeEffects?.shield?.strength||0));
      if(t==='bloom'&&!ally.activeEffects.bind&&!ally.activeEffects.mark)return '속박·표식 해제 · 회복 '+number(metric.healing);
      if(t==='sap')return '총 회복 '+number(metric.healing);
      if(t==='relay')notes.push(ally.name+' 즉시 계승 · 이번 액션 속도 +'+Succession.speed(ally));
      if(t==='cleave'&&state.royalMarks.some(m=>m.round===state.round+1))notes.push('다음 라운드부터 밟을 때까지 유지');
    }
    if(t==='snare'&&metric?.casts)notes.push(SeasonActives.current(enemy,'bind')?'가시 덫 발동 · 속박 3초':'가시 덫 설치');
    if(t==='backstep'&&metric?.casts)return Succession.speed(ally)?'표식 소모 · 이번 액션 속도 +'+Succession.speed(ally):'출발 칸 표식 · 피해 '+number(metric.damage);
    const knight=t==='standard'||t==='backstep'?ally:actor;
    if(Succession.speed(knight))notes.push(knight.name+' 속도 '+knight.spd+' → '+FieldAbilities.stat(knight,'spd'));
    if(metric?.absorbed)notes.push('보호막 흡수 '+number(metric.absorbed));
    if(metric?.prevented)notes.push('피해 감소 '+number(metric.prevented));
    if(t==='evade'&&metric?.moves)notes.push(FieldAbilities.status(actor,spec.id).remaining+'라운드 대기',basicAttackInRange(enemy,actor,FieldAbilities.stat(enemy,'rng'))?'적 사거리 안':'적 사거리 밖');
    if(metric?.moves&&!['evade','backstep'].includes(t))notes.push(t==='swap'?'위치 교환':'이동 '+metric.moves+'기');
    if(state.plundered[0])notes.push('코리움 +'+number(state.plundered[0]));
    for(const u of all()){
      const diff=hp(u)-u.initialHP;if(Math.abs(diff)>.01)notes.push(describe(u)+' HP '+(diff>0?'+':'')+number(diff));
      if(u.activeEffects?.boost){const e=u.activeEffects.boost;notes.push('공격력 +'+number(100*e.strength)+'%')}
    }
    if(t==='mark'&&enemy.activeEffects?.mark)notes.push('표식 피해 +'+number(enemy.activeEffects.mark.strength*100)+'%');
    if(t==='bind'&&enemy.activeEffects?.bind)notes.push(SeasonActives.current(enemy,'bind')?'이동 제한':'속박 해제');
    if(t==='wall'&&metric?.casts)notes.push(state.wallCells.size?'장벽 생성 · 진입 차단':'장벽 소멸');
    if(t==='trap'&&state.zones.length)notes.push('지뢰 설치');
    return [result,...notes].filter(Boolean).join(' · ');
  }
  function step(){
    state.time=state.elapsed=Number((state.elapsed+BATTLE_STEP).toFixed(3));
    if(!attempted&&state.elapsed>=releaseAt){trigger();if(!attempted){send('unavailable','현재 배치에서 발동 조건을 충족하지 못했습니다');return}}
    for(const event of events)if(!event.done&&state.elapsed>=event.at){event.done=true;event.fn()}
    if(spec.kind==='ultimate')CaptainOrders.tick();
    const hits=[];FieldAbilities.flush(hits);SeasonActives.tickZones(hits);settleHits(hits);
    for(const items of [particles,shots])for(const item of items)item.life-=BATTLE_STEP;
    particles=particles.filter(p=>p.life>0);shots=shots.filter(p=>p.life>0);
    if(phase==='playing'){
      const text=outcomes();if(text)send('playing',text);
      if(state.elapsed>=end)send('done',text||'효과 적용 완료');
    }
  }
  function paint(){
    if(!visible())return;
    const width=c.clientWidth,height=c.clientHeight;if(!width||!height||!state)return;
    paintScene(width,height,Math.min(devicePixelRatio||1,2));
  }
  function projection(width,height){
    const mid=(state.boardSize-1)/2;
    const fit=Math.min(width/(84*state.boardSize+28),height/(46*state.boardSize+48));
    // Keep casters and impacts legible on phones. Include the far docking
    // row when showing a forced return or evacuation.
    const dock=type()==='evac'||spec.kind==='ultimate'&&actor.faction==='astra';
    const tall=['SU01','FA02','FB02','SB02'].includes(spec.id);
    const full=fit>=.55,scale=full?fit:Math.min(.72,width/(dock?564:462),height/(dock?382:tall?355:296));
    const cx=full?mid:dock?3.5:3,cy=full?mid:dock?6.2:5;
    const rise=full?12:tall?42:19;
    return {scale,project:(x,y)=>({x:width/2+((x-cx)-(y-cy))*42*scale,y:height/2+(rise+((x-cx)+(y-cy))*23)*scale})};
  }
  function audioPosition(position){
    const width=c.clientWidth,height=c.clientHeight;if(!spec||!width||!height)return 0;
    const p=projection(width,height).project(position.x,position.y);return {...p,width,height};
  }
  function paintScene(width,height,dpr){
    const {scale,project}=projection(width,height);
    const time=state.elapsed+(phase==='playing'||phase==='done'?Math.max(0,remainder):0);
    const e={preview:true,stage:0,boardSize:state.boardSize,point:project,plane:project,gridPoint:project,scale,rotation:0,time,state,reduced:globalThis.CORIUM_VIEW.reduceMotion};
    e.stage=state.stageId;
    const g=CoriumStage.begin(c,width,height,dpr,e,state,time,false,shots);if(!g)return;
    for(let y=0;y<state.boardSize;y++)for(let x=0;x<state.boardSize;x++){
      const p={x,y},aim=target&&x===target.x&&y===target.y,range=skill&&type()!=='evade'&&attackDistance(actor.demoDeparture||actor,p)<=skill.range;
      const evade=type()==='evade'&&attempted&&aim;
      const area=skill&&skill.radius&&attackDistance(actor.demoDeparture||target,p)<=skill.radius;
      const dock=type()==='evac'&&inHomeBerth(actor,p),mine=state.mines.some(([mx,my])=>mx===x&&my===y);
      TerritosWorld.tileLine(g,e,x,y,evade?'#c2efa1':aim?'#dfd598':'#39545d',evade?'#9ff9a64d':aim?'#e8da8450':dock||mine?'#bd98df33':area?'#93d99c40':range?'#76bbd025':'#1a303a00');
    }
    const objects=all().filter(targetAlive).map(u=>TerritosWorld.stampUnit(g,e,u,time,!u.id,false,...state.teams));
    // The 10×10 preview uses the same Unity model, motion and effect pipeline.
    for(const object of objects)object.drawOverlay?.();
    drawOutcome(g,project,time,scale,width,e);
    for(const [u,receipt] of state.damageCues){
      if(state.elapsed-receipt.at>.9)continue;
      if(type()==='plunder'&&state.plundered[0])continue;
      const at=project(u.x,u.y),lost=receipt.sacrifice??receipt.amount;
      g.textAlign='center';g.font='bold 12px system-ui';g.fillStyle='#ffa9a2';
      const y=globalThis.CoriumStage?.unitHud(u)?.bar?.y??at.y-54*scale;
      g.fillText((receipt.sacrifice?'희생 ':'')+(lost?'-'+number(lost):'0'),at.x,Math.max(12,y-4));
    }
  }
  function drawOutcome(g,project,time,scale,width,e){
    // Position feedback above the animated model's actual health bar, even for tall GLBs.
    const head=u=>{
      const bar=globalThis.CoriumStage?.unitHud(u)?.bar;
      const p=project(u.x,u.y);
      return bar?{x:bar.x+bar.width/2,y:bar.y}:{x:p.x,y:p.y-(u.id?52:30)*scale};
    };
    const reduced=globalThis.CORIUM_VIEW.reduceMotion;
    const badge=(u,text,color,age,ore=false)=>{
      const p=head(u),k=Math.min(1,age*2.6);
      g.save();g.font='bold '+Math.max(12,Math.round(15*scale))+'px system-ui';
      g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
      const r=g.measureText(text).width/2+(ore?8:0);
      const x=Math.max(r+6,Math.min(width-r-6,p.x)),y=Math.max(12,p.y-12-(reduced?0:k*7));
      g.strokeStyle='#0a202b';g.lineWidth=3.5;g.fillStyle=color;
      if(ore){
        g.beginPath();const left=x-r+6;
        g.moveTo(left,y-6);g.lineTo(left+6,y);g.lineTo(left,y+6);g.lineTo(left-6,y);g.closePath();
        g.stroke();g.fill();
      }
      g.strokeText(text,x+(ore?8:0),y);g.fillText(text,x+(ore?8:0),y);g.restore();
    };
    if(spec.kind==='ultimate')drawCaptainDemo(g,e,project,badge);
    if(type()==='succession'&&ally?.motion){
      // Keep the first accepted step visible once the vanguard has vacated it.
      const trail=ally.motion.actual[0];
      if(trail&&ally.motion.actual.length>1&&time>=ally.stepAt+ally.stepDuration&&actor.x!==trail.x){
        const p=project(trail.x,trail.y);
        g.save();g.translate(p.x,p.y);g.scale(scale,scale);
        g.strokeStyle='#ffe099';g.fillStyle='#f0b74642';g.lineWidth=2.6;
        g.beginPath();g.moveTo(-32,0);g.lineTo(0,-17);g.lineTo(32,0);g.lineTo(0,17);g.closePath();
        g.fill();g.stroke();g.restore();
      }
    }
    for(const cue of state.passiveCues){
      const age=time-cue.at;
      if(age<0||age>1.65||cue.type!==spec.id||cue.unit!==actor)continue;
      if(cue.type==='cooperation'){
        const a=project(actor.x,actor.y),b=project(ally.x,ally.y);
        const t=reduced?1:Math.min(1,age*3.5);
        g.save();g.lineCap='round';g.strokeStyle='#85f8f1';g.shadowColor='#50ddeb';g.shadowBlur=5;
        g.lineWidth=2.6;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);g.stroke();
        for(const p of [a,b]){
          g.beginPath();g.ellipse(p.x,p.y,19*scale,10*scale,0,0,Math.PI*2);g.stroke();
        }
        g.restore();badge(actor,'+'+number(cue.amount*100)+'%','#98fff0',age);
      }else if(cue.type==='succession'&&age>=.25){
        badge(actor,'속도 +'+number(cue.amount),'#ffdf88',age-.25);
      }else if(cue.type==='plunder'){
        badge(actor,'+'+number(cue.amount),'#ecacff',age,true);
      }else if(['aid','medic','root','resonance','workshop'].includes(cue.type)){
        const recipient=ally||actor;
        const bar=globalThis.CoriumStage?.unitHud(recipient)?.bar;
        if(bar&&age<1.1){
          const before=recipient.initialHP,delta=hp(recipient)-before;
          const unit=bar.width/(recipient.id?recipient.hp:recipient.maxhp);
          const t=reduced?1:Math.min(1,age/.45);
          g.save();g.fillStyle='#11212b';
          g.fillRect(bar.x+unit*before,bar.y,unit*delta,bar.height);
          g.fillStyle='#8dffb6';g.fillRect(bar.x+unit*before,bar.y,unit*delta*t,bar.height);
          g.restore();
        }
        badge(recipient,'+'+number(cue.amount),'#8dffb6',age);
      }
    }
  }
  const visible=()=>spec&&frameElement?.isConnected&&!document.hidden&&inView&&spec.landscape.matches;
  let rate=1,paused=false,warming=false;
  function holdFrame(){
    if(!visible()||warming)return;
    document.getElementById('corium-match')?.contentWindow?.CoriumPreviewIdle?.(paused);
  }
  function playback(action){
    if(!spec||!cycle||phase==='unavailable')return null;
    if(action==='rate')rate=rate===1?.5:1;
    if(action==='pause')paused=!paused;
    // Two ordinary engine ticks, including events and hit settlement. Hold the
    // last frame at the end instead of silently looping while studying a hit.
    if(action==='advance'){
      paused=true;remainder=0;
      for(let n=0;n<2&&phase==='playing';n++)step();
      paint();
    }
    if(action==='replay'){paused=false;play()}
    previous=0;
    holdFrame();
    if(!paused||warming)wake();
    return {rate,paused};
  }
  function loop(ms){
    raf=0;
    if(!visible()||paused&&!warming)return;
    if(globalThis.CoriumStage.fieldAvailability?.(c,state)==='failed'){
      send('unavailable','시연 전장을 불러오지 못했습니다');return;
    }
    if(warming){
      paint();
      if(CoriumStage.fieldAvailability(c,state)!=='painted'){wake();return}
      warming=false;
      if(paused){holdFrame();return}
    }
    if(phase==='loading'){
      const renderer=globalThis.CoriumStage,info=renderer.state();
      if(info.mode==='failed'){
        send('unavailable','시연 모델을 불러오지 못했습니다');return;
      }
      const models=renderer.actorInfo();
      if(info.mode==='unity'&&models.length>=all().filter(targetAlive).length)startCycle();
    }
    if(phase==='playing'||phase==='done'){
      remainder+=previous?rate*Math.min(.15,(ms-previous)/1000):0;previous=ms;
      while(remainder>=BATTLE_STEP&&['playing','done'].includes(phase)){remainder-=BATTLE_STEP;step()}
      if(phase==='done'&&state.elapsed>=end+.85){reset();return}
    }
    if(state)paint();
    if(phase!=='unavailable')wake();
  }
  function wake(){if(!raf&&visible())raf=requestAnimationFrame(loop)}
  function startCycle(){
    cycle++;
    send('playing',type()==='ricochet'?'장애물과 앞줄 너머의 지원병을 조준':
      type()==='succession'?'선봉 이동 · 기사별 색으로 표식 생성':type()==='plunder'?'적 트루퍼 · 코리움 '+enemy.carry:
      type()==='cooperation'?'아군 접근 중':actor.name+' · '+spec.name);
  }
  function reset(){
    cancelAnimationFrame(raf);raf=0;
    if(!spec.holder){send('unavailable','시연할 공개 엘리트가 없습니다');return}
    if(!scenario()){send('unavailable','이 효과는 위 발동 조건과 적용 수치를 참고하세요');return}
    for(const u of all()){u.initialHP=hp(u);if(u.id)u.displayhp=u.curhp}
    if(!globalThis.CoriumStage){send('unavailable','시연 전장을 불러오지 못했습니다');return}
    if(!cycle)send('loading','전장을 준비하는 중');
    else startCycle();
    paint();wake();
  }
  function play(){if(phase!=='unavailable')reset()}
  function mount(config){
    cycle=0;spec=config;globalThis.CORIUM_VIEW={...config.preferences,reduceMotion:config.preferences.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches};
    observer?.disconnect();
    inView=false;
    reset();
    if(!state||phase==='unavailable')return;
    observer={disconnect:parent.CoriumPlayers.observe(frameElement,enabled=>{
      inView=enabled;
      if(!enabled){
        cancelAnimationFrame(raf);raf=0;previous=0;
        globalThis.CoriumStage.dispose();
        return;
      }
      warming=cycle>0;
      resume();
    },config.landscape)};
  }
  function resume(){cancelAnimationFrame(raf);raf=0;previous=0;wake()}
  document.addEventListener('visibilitychange',resume);
  addEventListener('resize',()=>{if(spec&&state){paint();if(paused)holdFrame()}});
  addEventListener('corium-unity-ready',()=>{if(spec&&state)paint()});
  addEventListener('pagehide',()=>{observer?.disconnect();globalThis.CoriumStage?.dispose();cancelAnimationFrame(raf);raf=0;spec?.landscape.removeEventListener('change',resume);spec=null;state=null;events=[]});
  function pairOrder(reverse){
    if(spec?.kind!=='pair')return;
    spec.reverse=reverse;reset();
  }
  return {mount,play,reset,pairOrder,audioPosition,playback,sound:(kind,pan)=>spec?.sound(kind,pan),register:(id,setup)=>frames.set(id,setup)};
})();
