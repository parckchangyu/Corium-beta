// Only account-owned, portable fields live here. No UI flags on the roster,
// master draft, active match, or individual battle receipts.
const TrainingLedger=(()=>{
  const ids=['01','02','03','04','05','06','07','08A','08B','08C','09A','09B','09C','09D','09E','10A','10B','10C','11'];
  const hints=['stages','archive','deck','elites','skills','shop','win','loss','captain','duplicate',
    'commander','up','promote','quarry','grove','core'];
  const validIndex=step=>Number.isInteger(step)&&step>=0&&step<=999;
  function cursor(value){
    if(!ids.includes(value?.id))return null;
    const step=value.step;
    if(validIndex(step)||
        typeof step==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(step))return {id:value.id,step};
    return null;
  }
  const known=(source,allowed)=>Array.isArray(source)?allowed.filter(id=>source.includes(id)):[];
  function syncCursor(book){
    const {cursor:current,completed,checkpoints}=book;
    for(const id of completed)delete checkpoints[id];
    if(!current)return;
    if(completed.includes(current.id))book.cursor=null;
    else if(validIndex(current.step))checkpoints[current.id]=current.step;
  }
  function clean(raw){
    const checkpoints={};
    for(const id of ids){
      const step=raw?.checkpoints?.[id];
      if(validIndex(step))checkpoints[id]=step;
    }
    const book={completed:known(raw?.completed,ids),cursor:cursor(raw?.cursor),checkpoints,claimed:raw?.claimed===true,
      guides:raw?.guides===true,seen:known(raw?.seen,hints)};
    // Older saves held just the last visited lesson. Zero is a valid start.
    syncCursor(book);
    return book;
  }
  function advance(book,patch){
    if(Array.isArray(patch?.completed))
      book.completed=ids.filter(id=>book.completed.includes(id)||patch.completed.includes(id));
    if(patch&&Object.hasOwn(patch,'cursor'))book.cursor=cursor(patch.cursor);
    syncCursor(book);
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
