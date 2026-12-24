// The saved deck stays a dense ID list with the captain first. Keep holes
// only in the editor, tied to that list so rollback restores the old seats.
const BoardingSeats=(()=>{
  const positions=new WeakMap();
  function row(ids){
    const current=positions.get(ids);
    if(current&&current.filter(Boolean).join('|')===ids.join('|'))return current.slice();
    return Array.from({length:DECK_SIZE},(_,i)=>ids[i]||null);
  }
  function edit(ids,id){
    const seats=row(ids),at=seats.indexOf(id);
    if(at<0){
      const empty=seats.indexOf(null);
      if(empty<0)return ids;
      seats[empty]=id;
    }else{
      seats[at]=null;
      if(at===0){
        // As before, the first remaining elite inherits command.
        const first=seats.findIndex(Boolean);
        if(first>0)[seats[0],seats[first]]=[seats[first],null];
      }
    }
    const next=seats.filter(Boolean);
    positions.set(next,seats);
    return next;
  }
  function promote(ids,id){
    const seats=row(ids),at=seats.indexOf(id);
    if(at<=0)return ids;
    [seats[0],seats[at]]=[seats[at],seats[0]];
    const next=seats.filter(Boolean);
    positions.set(next,seats);
    return next;
  }
  return {row,edit,promote};
})();
