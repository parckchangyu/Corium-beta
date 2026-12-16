// Only account-owned, portable fields live here. No UI flags on the roster,
// master draft, active match, or individual battle receipts.
const TrainingLedger=(()=>{
  const ids=['01','02','03','04','05','06','07','08A','08B','08C','09A','09B','09C','09D','09E','10A','10B','10C','11'];
  const hints=['stages','archive','deck','elites','skills','shop','win','loss','captain','duplicate',
    'commander','up','promote','quarry','grove','core'];
  function cursor(value){
    if(!ids.includes(value?.id))return null;
    const step=value.step;
    if(Number.isInteger(step)&&step>=0&&step<=999||
        typeof step==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(step))return {id:value.id,step};
    return null;
  }
  const known=(source,allowed)=>Array.isArray(source)?allowed.filter(id=>source.includes(id)):[];
  function clean(raw){
    return {completed:known(raw?.completed,ids),cursor:cursor(raw?.cursor),claimed:raw?.claimed===true,
      guides:raw?.guides===true,seen:known(raw?.seen,hints)};
  }
  function advance(book,patch){
    if(Array.isArray(patch?.completed))
      book.completed=ids.filter(id=>book.completed.includes(id)||patch.completed.includes(id));
    if(patch&&Object.hasOwn(patch,'cursor'))book.cursor=cursor(patch.cursor);
  }
  function redeem(data,book,course){
    if(book.claimed||course?.length!==ids.length||!ids.every(id=>course.includes(id)&&book.completed.includes(id)))return null;
    const pool=Supply.pools(data).find(p=>p.id==='mixed');
    if(!pool?.units.length)return null;
    // Free price, normal ownership and fragment rules, even in a master session.
    const results=drawPack(data,{...pool,unitCost:0},1,false);
    if(!results)return null;
    book.claimed=true;
    return results;
  }
  return {clean,advance,redeem};
})();
