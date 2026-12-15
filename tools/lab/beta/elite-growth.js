// The BETA account owns progression. Never mutate UNITS, even for mirrored teams.
const EliteGrowth=(()=>{
  const cap=30,duplicate=10;
  const required=level=>level<cap?15+5*Math.floor(level/5):null;
  const spent=[0,0];
  for(let lv=1;lv<cap;lv++)spent.push(spent[lv]+required(lv));

  function clean(v){
    const {level,tier}=v;
    const fragments=Number.isSafeInteger(v.fragments)&&v.fragments>=0?v.fragments:0;
    // v1.419 charged 1, 2, ... per level. Keep the old level and only
    // refund the actual investment, including any later full-price levels.
    const invested=Number.isInteger(v.invested)&&v.invested>=0&&v.invested<=spent[level]
      ?v.invested:level*(level-1)/2;
    return {tier,level,fragments,invested,promoted:v.promoted===true};
  }
  function status(data,id){
    const entry=clean(data.growth?.[id]||{tier:1,level:1});
    const cost=required(entry.level);
    return {...entry,maxLevel:cap,cost,ready:cost!==null&&entry.fragments>=cost};
  }
  function credit(data,id,amount){
    const entry=clean(data.growth?.[id]||{tier:1,level:1});
    entry.fragments+=amount;
    (data.growth??={})[id]=entry;
  }
  function change(data,unit,expected,action,master=false){
    if(!master&&!data.owned[unit.faction]?.includes(unit.id))return false;
    const entry=clean(data.growth?.[unit.id]||{tier:1,level:1});
    if(expected!==entry.level)return false;
    if(action==='up'){
      const cost=required(entry.level);
      if(cost===null||entry.fragments<cost)return false;
      entry.fragments-=cost;entry.invested+=cost;entry.level++;
    }else if(action==='reset'&&entry.level>1){
      entry.fragments+=entry.invested;entry.invested=0;entry.level=1;
    }else if(action==='promote'&&entry.level===cap&&!entry.promoted){
      entry.promoted=true;
    }else return false;
    data.growth[unit.id]=entry;
    return true;
  }
  const advance=(data,u,level)=>change(data,u,level,'up');
  function stats(u,entry){
    const steps=entry.level===cap?cap:entry.level-1;
    // Round once, after applying the entire bonus to the original value.
    const scale=n=>Math.round(n*(100+steps)/100);
    return {...u,hp:scale(u.hp),atk:scale(u.atk),
      defense:(Math.round(u.defense*10000)+steps*10)/10000,promoted:entry.promoted};
  }
  function squad(data,ids){
    return Object.fromEntries(ids.map(id=>[id,stats(unitById(id),status(data,id))]));
  }
  return {status,clean,credit,duplicate,change,advance,stats,squad};
})();
