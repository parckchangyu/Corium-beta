// Registered inside SeasonActives. Reuse the same mitigation, initiative, board
// occupancy and feedback paths as basic combat. No DOM or random calls.
const archivedOrders=new Map(UNITS.map(u=>[u.id,Object.freeze(u.activeSkills.slice())]));
const intrinsic={
  B06:'적 엘리트 격파마다 공격력 +6% · 출격당 최대 5회',
  B01:'체력이 절반 아래일 때 기본 공격력 +20%',
  B08:'잃은 체력 10%마다 공격력 +3%',
  U09:'체력이 가득 찬 동안 공격력 +15%',
  U18:'보호막 유지 중 공격력 +18%',
  A05:'체력 30% 이하에서 공격력 +25%',
  A17:'자신이 받는 회복량 +25%',
  M08:'인접 아군이 없을 때 공격력 +15%',
  M12:'적 엘리트 격파마다 에너지 25 회수'
};
function innate(u){
  if(!u?.live||!u.skillId||u.skillId!=='P'+u.id)return 0;
  const life=u.curhp/u.hp;
  switch(u.id){
    case 'B06':return .06*Math.min(5,u.eliteKills||0);
    case 'B01':return life<.5?.2:0;
    case 'B08':return .03*Math.floor((1-life)*10+1e-8);
    case 'U09':return life>=1?.15:0;
    case 'U18':return current(u,'shield')?.strength>0?.18:0;
    case 'A05':return life<=.30?.25:0;
    case 'M08':return living().some(v=>v!==u&&v.side===u.side&&attackDistance(u,v)<=1)?0:.15;
    default:return 0;
  }
}
const proximity=(u,v)=>attackDistance(u,v);
const health=v=>hp(v)/maxHP(v);
const weakFirst=(a,b)=>health(a)-health(b);
const supply=new Set(['self','guard','patient','lead','battery','squad','duo','convoy']);
function candidates(u,s){
  const {shape,range}=s;
  if(shape==='self')return [u];
  const allies=supply.has(shape);
  const pool=living().filter(v=>(v.side===u.side)===allies&&(allies||!baseImmune(v))&&
    proximity(u,v)<=range&&(u===v||lineOfSight(u,v))&&
    (shape!=='rim'||proximity(u,v)===range)&&(shape!=='line'||u.x===v.x||u.y===v.y));
  const others=pool.filter(v=>v!==u&&v.id);
  const closest=(a,b)=>Number(!!b.id)-Number(!!a.id)||proximity(u,a)-proximity(u,b)||weakFirst(a,b);
  switch(shape){
    case 'guard':{
      const foes=living().filter(v=>v.side!==u.side).sort(closest),front=foes[0];
      return pool.filter(v=>!front||(v.x-u.x)*(front.x-u.x)+(v.y-u.y)*(front.y-u.y)<=0).sort((a,b)=>Number(b===u)-Number(a===u));
    }
    case 'convoy':return pool.some(v=>!v.id)?pool.filter(v=>!v.id):[u];
    case 'battery':return others.sort((a,b)=>(a.energy||0)-(b.energy||0));
    case 'lead':return (others.length?others:[u]).sort((a,b)=>Math.min(...border(orderSite(1-u.side)).map(p=>dist(p,a)))-Math.min(...border(orderSite(1-u.side)).map(p=>dist(p,b))));
    case 'patient':case 'duo':return pool.filter(v=>v.id).sort(weakFirst);
    case 'far':return pool.sort((a,b)=>Number(!!b.id)-Number(!!a.id)||proximity(u,b)-proximity(u,a));
    case 'charged':return pool.filter(v=>v.id).sort((a,b)=>(b.energy||0)-(a.energy||0));
    case 'cargo':return pool.sort((a,b)=>(b.carry||0)-(a.carry||0)||closest(a,b));
    case 'weak':return pool.sort(weakFirst);
    case 'blast':{
      const n=t=>pool.filter(v=>inArea(t,v,1)).length;
      return pool.sort((a,b)=>n(b)-n(a)||closest(a,b));
    }
    default:return pool.sort(closest);
  }
}
function targets784(u,t,s){
  const {shape}=s,rest=candidates(u,s).filter(v=>v!==t);
  const near=(p,v)=>v!==u&&v.side!==u.side&&!baseImmune(v)&&inArea(p,v,1);
  const dx=t.x-u.x,dy=t.y-u.y;
  switch(shape){
    case 'duo':case 'pair':return [t,...rest.slice(0,1)];
    case 'blast':return [t,...living().filter(v=>v!==t&&near(t,v))];
    case 'sweep':case 'guard':case 'squad':case 'rim':case 'convoy':return [t,...rest];
    case 'line':return [t,...rest.filter(v=>(v.x-u.x)*dx+(v.y-u.y)*dy>0)];
    case 'cone':return [t,...rest.filter(v=>{
      const x=v.x-u.x,y=v.y-u.y;return dx*x+dy*y>=Math.abs(dx*y-dy*x);
    })];
    case 'chain':{
      const chain=[t];
      while(chain.length<3){
        const next=living().find(v=>!chain.includes(v)&&near(chain.at(-1),v));
        if(!next)break;chain.push(next);
      }
      return chain;
    }
    default:return [t];
  }
}
function resolve784(u,t,s,hits){
  const group=targets784(u,t,s),cue=feedback(u,t,s,'release'),metric=row(s);
  metric.casts++;
  // Tier snapshots travel with the cue, even when the impact earns a level.
  const tier=cue.tier785??0,powerScale=1+tier*.15,controlScale=1+tier*.1;
  const ops=s.actions,atk=FieldAbilities.stat(u,'atk');
  const around=(p,side)=>living().filter(v=>v!==p&&v.side===side&&inArea(p,v,1));
  const affect=(v,effect,power,duration=4)=>status(v,{...s,effect,source:u,power:power*powerScale,duration});
  const shield=(v,n)=>affect(v,'shield',n/100);
  const step=(v,p)=>{
    if(v.id&&RolePassives.suppressed(v)||!vacancy(p,v)||!lineOfSight(v,p)||inHomeBerth(v,p)||inHomeBerth({side:1-v.side},p))return false;
    relocate(v,p);metric.moves++;return true;
  };
  const travel=(sign,n)=>{
    if(u.order?.kind==='guard'||u.order?.kind==='attack'&&!u.order.autoAdvance||RolePassives.suppressed(u)||current(u,'bind')||inHomeBerth(u))return 0;
    let moved=0;
    while(moved<n&&(u.autoMoveLeft??2)>0&&dist(u,t)>(sign===1?1:0)){
      const p=shiftCell(t,u,sign===1);
      if(!step(u,p))break;
      u.autoMoveLeft=Math.max(0,(u.autoMoveLeft??2)-1);moved++;
    }
    if(moved)cue.arrival=tilePosition(u);
    return moved;
  };
  const path=group.map(v=>tilePosition(v));
  cue.points=path;cue.shape=s.shape;cue.glyph=s.glyph;
  const moved=ops.includes('dash')?travel(1,s.range-1):ops.includes('join')?travel(1,1):0;
  const count=around(u,1-u.side).length;
  for(const [i,v] of group.entries()){
    const start=tilePosition(v),origin=s.shape==='chain'&&i?path[i-1]:s.shape==='blast'&&i?path[0]:u;
    let mult=s.shape==='chain'?.8**i:1,blocked=false,overflow=0,last=0;
    const hit=n=>{last=n;deal(u,v,{...s,power:n*mult*powerScale/100},hits,origin)};
    const tagged=current(v,'mark');
    if(ops.includes('burn'))mult+=.35*moved;
    if(ops.includes('alone')&&!around(u,u.side).length)mult*=1.8;
    if(ops.includes('inherit')&&around(u,u.side).length)mult*=1.6;
    if(ops.includes('reveal')&&tagged)mult*=2;
    for(const op of ops){
      const [,kind,value]=/^([a-z]+)(\d*)$/.exec(op),n=Number(value);
      switch(kind){
        case 'h':hit(n);break;
        case 'e':if(v!==u&&v.id)CoriumEnergy.gain(v,n*powerScale);break;
        case 'drain':if(v.id)v.energy=Math.max(0,(v.energy||0)-n*powerScale);break;
        case 'r':overflow=Math.max(0,n*mult-(maxHP(v)-hp(v))*100/(atk*powerScale));heal(u,v,atk*n*mult*powerScale/100,s);break;
        case 'stealguard':if(overflow)shield(v,overflow);break;
        case 'critical':if(health(v)<.5)mult*=2;break;
        case 's':shield(v,n+(ops.includes('count')?count*23:0));break;
        case 'c':affect(v,'cover',n/100);break;
        case 'm':affect(v,'mark',n/100);break;
        case 'w':affect(v,'weaken',n/100);break;
        case 'b':affect(v,'boost',n/100);break;
        case 'k':CoriumEnergy.stun(v,{...s,stunSeconds:s.stunSeconds*controlScale});break;
        case 'bind':affect(v,'bind',0,2*controlScale);break;
        case 'clean':if(v.activeEffects)for(const key of ['mark','weaken','bind'])delete v.activeEffects[key];break;
        case 'team':if(!i)for(const a of around(u,u.side))shield(a,n);break;
        case 'self':if(!i)shield(u,n);break;
        case 'leech':heal(u,u,atk*.35*powerScale,s);break;
        case 'nurse':heal(u,[u,...around(u,u.side)].sort(weakFirst)[0],atk*n*powerScale/100,s);break;
        case 'pull':case 'push':blocked=!step(v,shiftCell(u,v,kind==='pull'));break;
        case 'wall':if(blocked)mult*=2;break;
        case 'strip':case 'shatter':case 'steal':{
          const old=current(v,'shield');
          if(old?.strength>0){
            if(kind==='shatter')mult*=2;
            if(kind==='steal')shield(u,100*old.strength/atk);
            delete v.activeEffects.shield;
          }
          break;
        }
        case 'cross':if(tagged||CoriumEnergy.stunned(v))mult*=1.5;break;
        case 'close':if(proximity(u,v)===1)mult*=2;break;
        case 'distance':mult+=.4*proximity(u,v);break;
        case 'finish':if(health(v)<=.35)mult*=2;break;
        case 'echo':if(!around(v,v.side).length)hit(last);break;
        case 'spin':for(const a of around(u,1-u.side))if(a!==t&&!baseImmune(a)){
          deal(u,a,{...s,power:.62*powerScale},hits);path.push(tilePosition(a));
        }break;
        case 'retreat':if(!i)travel(-1,1);break;
      }
    }
    if(dist(v,start))path[i].end=tilePosition(v);
  }
}
for(const [owner,name,range,shape,sequence,brief] of signatures784){
  const unit=UNITS.find(v=>v.id===owner);
  const id='P'+owner,actions=sequence.split(' '),friendly=supply.has(shape);
  const glyph=actions.some(k=>k.startsWith('r')&&k!=='retreat')?'heal':friendly?actions.some(k=>/^b\d/.test(k))?'boost':'shield':
    actions.includes('dash')?'dash':actions.includes('pull')?'pull':actions.includes('push')?'push':actions.includes('bind')?'bind':
    actions.some(k=>k.startsWith('drain'))?'drain':unit.rng===3?'shot':unit.rng===2?'burst':'slash';
  const icon={heal:'FA01',boost:'C08',shield:'C07',dash:'C03',pull:'FB01',push:'C04',bind:'C05',drain:'FB04',shot:'FU03',burst:'SU01',slash:'C01'}[glyph];
  const tuning={range,radius:['blast','chain','sweep'].includes(shape)?1:0,power:0,duration:0,castTime:glyph==='shot'?.32:.25,cooldownRounds:shape==='blast'||shape==='squad'?3:2};
  const description=brief+(intrinsic[owner]?' · 상시 효과 — '+intrinsic[owner]:'');
  const rule={id,owner,hasIntrinsic:!!intrinsic[owner],name,shape,actions,glyph,brief:description,description,category:'고유',faction:unit.faction,
    target:shape==='self'?'self':friendly?'ally':'enemy',effect:friendly?'heal':'damage',sfx:friendly?'shield':unit.rng>1?'shot':'slash',
    ...tuning,policy:'충전 후 조건에 맞으면 발동',durationUnit:'second',stunSeconds:Number(actions.find(k=>k.startsWith('k'))?.slice(1)||0)/10,
    condition:(u,t)=>u.id===owner&&candidates(u,rule).includes(t),
    apply:(u,t,hits)=>resolve784(u,t,rule,hits)};
  rule.catalog={tags:[friendly?'지원':'공격',...(/기절|밀어|당기|묶|속박|차감|약화/.test(description)?['제어']:[]),
    ...(actions.some(a=>['dash','join','retreat'].includes(a))?['이동']:[]),...(intrinsic[owner]?['상시 효과']:[])]};
  entries.set(id,{rule,tuning});
  FieldAbilities.registerSkill(rule);rule.baseIcon='skill-'+icon;
  unit.personalPassives=[];unit.activeSkills=[id];unit.actionCommands=['evade','pursue'];unit.skillId=id;
}
