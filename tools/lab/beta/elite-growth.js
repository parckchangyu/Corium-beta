// A duplicate is credited inside the same transaction as the draw. Check
// the persisted level again on UP so a stale screen cannot spend twice.
const EliteGrowth=(()=>{
  const cap=30;
  const required=level=>level<cap?level:null;
  function status(data,id){
    const {tier=1,level=1,fragments=0}=data.growth[id]||{};
    const cost=required(level);
    return {tier,level,maxLevel:cap,fragments,cost,ready:cost!==null&&fragments>=cost};
  }
  function credit(data,id){
    const {tier,level,fragments}=status(data,id);
    data.growth[id]={tier,level,fragments:fragments+1};
  }
  function advance(data,unit,expected){
    const {tier,level,fragments,cost,ready}=status(data,unit.id);
    if(!ready||expected!==level||!data.owned[unit.faction]?.includes(unit.id))return false;
    data.growth[unit.id]={tier,level:level+1,fragments:fragments-cost};
    return true;
  }
  return {status,credit,advance};
})();
