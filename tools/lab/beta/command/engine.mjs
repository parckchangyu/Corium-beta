import {orders} from './skills.mjs';

export function expandActives(source,one){
  const defs=orders.map(({id,definition,catalog})=>
    '  define(...'+JSON.stringify(definition)+');\n  entries.get("'+id+'").rule.catalog='+JSON.stringify(catalog)+';').join('\n');
  function before(anchor,fragment){source=one(source,anchor,fragment+'\n'+anchor)}
  before('  function defaults()',defs);
  before('  function legal(u,t,s){',`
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
  const shieldLeft=t=>current(t,'shield')?.strength||0;`);
  before("      case 'evade':return attackDistance",`      case 'crossfire':return !!spotter(u,t);
      case 'rescue':return !!t.id&&t.id!==u.id&&!inOrderBerth(t)&&!RolePassives.suppressed(t)&&attackDistance(u,t)>=2&&freeStep(s.effect,u,t);
      case 'heist':return (!!t.id||haulable(t))&&!current(u,'bind')&&!RolePassives.suppressed(u)&&freeStep(s.effect,u,t);
      case 'strip':case 'cleave':return true;
      case 'bloom':return !!harmful(t)||hp(t)<maxHP(t);
      case 'sap':return u.curhp>u.hp*.10&&patients(u,s).length>0;
      case 'relay':return !!t.id&&t.id!==u.id&&t.faction==='monarch'&&Succession.speed(t)<FieldAbilities.settings(t).inherit;`);
  before("      case 'damage':case 'drain':",`      case 'crossfire':{
        cue.partner=tilePosition(spotter(u,t));
        deal(u,t,{...s,power:s.power*(current(t,'mark')?1.5:1)},hits);
        break;
      }
      case 'rescue':{
        cue.landing=landing(s.effect,u,t);cue.displaced=t.deployment;
        if(t.activeEffects)delete t.activeEffects.bind;
        relocate(t,cue.landing);row(s).moves++;
        status(t,{...s,effect:'shield',source:u});
        cue.label='구조 성공';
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
          row(s).cargoLost+=n;cue.amount=n;cue.label='약탈 +'+n;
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
      case 'relay':Succession.mark(u,t,0);Succession.enter(t,0);break;
      case 'cleave':
        Succession.mark(u,t,1);
        deal(u,t,{...s,power:s.power*(Succession.speed(u)?1.5:1)},hits);
        break;`);
  before("      case 'heal':return FieldAbilities.recoveryAmount",`      case 'crossfire':return 2+injury+(current(t,'mark')?5:0);
      case 'rescue':{
        const escape=risk(t)-risk(landing(s.effect,u,t));
        return current(t,'bind')?7:escape>0?3+escape:injury>.55&&risk(t)&&escape>=0?2:0;
      }
      case 'heist':{
        if(!t.id)return 10+Math.min(20,t.carry);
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
      case 'cleave':return 1+injury+Number(t.carry>0);`);
  before("    return [body,...living()",`    if(s.effect==='bloom'){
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
    }`);
  return one(source,'return {entries,defaults,configured,feedback,row,','return {entries,defaults,configured,feedback,landing,row,');
}
