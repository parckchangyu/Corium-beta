// Rarity is cosmetic. Neither the roster nor the battle attributes change.
const EliteGrowth=(()=>{
  const duplicate=10;
  const ranks=Object.freeze(['커먼','언커먼','레어','에픽','레전더리','울트라','인피니티']);
  const costs=Object.freeze([15,30,75,115,200,375]);
  const maxRank=ranks.length-1;
  // Stable wire values for older account saves and friend-room clients only.
  const slots=[1,2,4,8,13,20,30],cap=slots[maxRank];
  const spent=[0,0];
  for(let lv=1;lv<cap;lv++)spent.push(spent[lv]+15+5*Math.floor(lv/5));

  function clean(v={}){
    const tier=Number.isInteger(v.tier)&&v.tier>=1&&v.tier<=5?v.tier:1;
    const old=Number.isInteger(v.level)&&v.level>=1&&v.level<=cap?v.level:1;
    const rank=slots.findLastIndex(n=>n<=old),level=slots[rank];
    const fragments=Number.isSafeInteger(v.fragments)&&v.fragments>=0?v.fragments:0;
    // Pre-1.420 saves spent 1, 2, ... shards. Preserve discounted investments.
    // Return any progress between two tiers once, on normalization.
    const paid=Number.isInteger(v.invested)&&v.invested>=0&&v.invested<=spent[old]
      ?v.invested:old*(old-1)/2;
    const invested=Math.min(paid,spent[level]);
    return {tier,level,rarity:ranks[rank],fragments:fragments+(paid-invested),
      invested,promoted:v.promoted===true||rank===maxRank};
  }
  function status(data,id){
    const entry=clean(data?.growth?.[id]||{});
    const rank=ranks.indexOf(entry.rarity),cost=costs[rank]??null;
    return {...entry,rank,maxRank,next:ranks[rank+1]??null,maxLevel:cap,cost,
      ready:cost!==null&&entry.fragments>=cost};
  }
  function credit(data,id,amount){
    const entry=clean(data.growth?.[id]||{});
    if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(entry.fragments+amount))return;
    entry.fragments+=amount;
    (data.growth??={})[id]=entry;
  }
  function change(data,unit,expected,action,master=false){
    if(!master&&!data.owned?.[unit.faction]?.includes(unit.id))return false;
    const entry=clean(data.growth?.[unit.id]||{});
    if(expected!==entry.level&&expected!==entry.rarity)return false;
    let rank=ranks.indexOf(entry.rarity);
    if(action==='up'){
      const cost=costs[rank];
      if(cost==null||entry.fragments<cost)return false;
      entry.fragments-=cost;entry.invested+=cost;rank++;
      if(rank===maxRank)entry.promoted=true;
    }else if(action==='reset'&&rank>0){
      entry.fragments+=entry.invested;entry.invested=0;rank=0;
    }else return false;
    entry.rarity=ranks[rank];entry.level=slots[rank];
    (data.growth??={})[unit.id]=entry;
    return true;
  }
  const advance=(data,u,expected)=>change(data,u,expected,'up');
  const stats=(u,entry)=>({...u,promoted:entry?.promoted===true});
  function squad(data,ids){
    return Object.fromEntries(ids.map(id=>[id,stats(unitById(id),status(data,id))]));
  }
  return {status,clean,credit,duplicate,change,advance,stats,squad,ranks,costs};
})();
