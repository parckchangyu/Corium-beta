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
  function cargoShare(t,s){return !t.id&&!t.raided?Math.min(t.carry||0,Math.floor((t.carry||0)*s.power)):0}
  const harmful=t=>current(t,'bind')||current(t,'mark');
  const shieldLeft=t=>current(t,'shield')?.strength||0;`);
  before("      case 'evade':return attackDistance",`      case 'crossfire':return !!spotter(u,t);
      case 'linkGuard':return !!t.id&&t.id!==u.id;
      case 'raid':return cargoShare(t,s)>0;
      case 'strip':case 'cleave':return true;
      case 'bloom':return !!harmful(t)||hp(t)<maxHP(t);
      case 'sap':return u.curhp>u.hp*.10&&patients(u,s).length>0;
      case 'relay':return !!t.id&&t.id!==u.id&&t.faction==='monarch'&&Succession.speed(t)<FieldAbilities.settings(t).inherit;`);
  before("      case 'damage':case 'drain':",`      case 'crossfire':{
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
        break;`);
  before("      case 'heal':return FieldAbilities.recoveryAmount",`      case 'crossfire':return 2+injury+(current(t,'mark')?5:0);
      case 'linkGuard':return [u,t].reduce((n,v)=>n+(shieldLeft(v)?0:risk(v)),0);
      case 'raid':return cargoShare(t,s);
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
    if(s.effect==='raid'){
      const loaded=v=>v&&v.side!==u.side&&v.hp>0&&cargoShare(v,s)>0;
      return loaded(body)?body:state.troops.find(v=>loaded(v)&&!dist(v,p));
    }`);
  return source;
}
