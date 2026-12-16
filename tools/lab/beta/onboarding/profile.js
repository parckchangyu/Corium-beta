// Use the same IndexedDB transaction and cloud revision stream as campaign
// rewards. Resolve queued edits against the persisted account, never a snapshot
// captured before another tab's claim, victory, or guide dismissal.
const TrainingProgress=(()=>{
  const pending=new WeakMap();
  const read=()=>TrainingLedger.clean(profileData?.rewardBook?.training);
  function get(){
    const book=read();
    for(const patch of pending.get(profileData)||[])TrainingLedger.advance(book,patch);
    return {completed:book.completed,cursor:book.cursor,checkpoints:book.checkpoints,claimed:book.claimed};
  }
  async function edit(action){
    const name=activeProfile,owner=profileData,epoch=owner?.rewardBook.epoch;
    if(!name||!owner)return false;
    const ok=await economicChange(name,epoch,data=>{
      if(name!==activeProfile||owner!==profileData)return false;
      const book=TrainingLedger.clean(data.rewardBook.training);
      const result=action(book,data);
      if(result)data.rewardBook.training=book;
      return result;
    });
    if(name!==activeProfile||owner!==profileData)return false;
    if(ok)globalThis.dispatchEvent?.(new Event('corium-training-saved'));
    return ok;
  }
  async function save(value){
    if(!profileData||!value)return false;
    const patch={};
    if(Array.isArray(value.completed))patch.completed=[...value.completed];
    if(Object.hasOwn(value,'cursor'))patch.cursor=value.cursor?{...value.cursor}:null;
    const owner=profileData,queue=pending.get(owner)||new Set();
    pending.set(owner,queue);
    queue.add(patch);
    try{
      const ok=await edit(book=>{TrainingLedger.advance(book,patch);return true});
      if(!ok&&owner===profileData)toast('훈련 기록을 저장하지 못했어요','error');
      return !!ok;
    }finally{queue.delete(patch)}
  }
  async function claim(){
    const owner=profileData,name=activeProfile;
    if(!owner||!name)return null;
    await waitForProfileWrites(name);
    if(owner!==profileData||name!==activeProfile)return null;
    return await edit((book,data)=>TrainingLedger.redeem(data,book,globalThis.Training?.ids))||null;
  }
  return {read,get,save,claim,edit};
})();
