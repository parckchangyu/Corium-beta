// All changes run inside economicChange against the last persisted account.
// A voucher number binds the selection to the next *unspent* choice so a
// second tab cannot accidentally redeem the same choice for a different ID.
const Recruitment=(()=>{
  function status(data,team){
    const {draws=0,used=0}=data.rewardBook.recruitment?.[team]||{};
    return {progress:draws%10,available:Math.floor(draws/10)-used,serial:used+1};
  }
  function count(data,pool,quantity){
    if(pool.id==='mixed'||!SeasonRoutes[pool.id]||pool.unitCost<=0)return;
    const journal=data.rewardBook.recruitment??={};
    const row=journal[pool.id]??={draws:0,used:0};
    row.draws+=quantity;
  }
  function choose(data,team,id,serial){
    if(!Object.hasOwn(SeasonRoutes,team)||data.master)return null;
    const ticket=status(data,team);
    if(ticket.available<1||ticket.serial!==serial)return null;
    const pool=Supply.pools(data).find(p=>p.id===team);
    const owned=data.owned[team];
    if(!pool?.units.some(u=>u.id===id)||owned.includes(id))return null;
    owned.push(id);
    data.rewardBook.recruitment[team].used++;
    return {id,duplicate:false,fragments:0,practice:false,chosen:true};
  }
  return {status,count,choose};
})();
