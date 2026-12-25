import {readFile,writeFile} from 'node:fs/promises';
import {mobile300} from './mobile.mjs';
import {join} from 'node:path';
function at(s,from,to){
  if(s.split(from).length!==2)throw Error('BETA 300 anchor '+from);
  return s.replace(from,()=>to);
}
export async function installRelease300(root){
  async function patch(name,fn){
    const file=join(root,name);
    await writeFile(file,fn(await readFile(file,'utf8')));
  }
  for(const file of ['assets/three/elite-glb-loader-v1.js','territos/v17/three-renderer.js']){
    await patch(file,s=>{
      mobile300(file,(a,b)=>{s=at(s,a,b)});
      return s;
    });
  }
  await patch('territos/commander.js',s=>{
    s=at(s,`function replaceCurrentProfile(raw){
  const name=activeProfile;if(!name)return false;
  return profileWrite(name,()=>{
    const data=profileShape(raw);data.rewardBook.epoch=receiptId();`,`function replaceCurrentProfile(raw,expectedEpoch){
  const name=activeProfile;if(!name)return false;
  return profileWrite(name,prior=>{
    const restoring=expectedEpoch!==undefined;
    if(restoring&&(prior.rewardBook.epoch!==expectedEpoch||activeProfile!==name))
      return {data:prior,result:false,replay:true};
    const data=profileShape(raw),book=data.rewardBook;
    book.epoch=receiptId();
    if(restoring){
      book.expedition300=prior.rewardBook.expedition300||prior.rewardBook.epoch;
      if(book.history300?.profile===name)book.history300.epoch=book.epoch;
      else delete book.history300;
    }else{
      delete book.expedition300;delete book.history300;
    }`);
    // Save the optional record in the very same transaction as the
    // settlement. A duplicate receipt never invokes this callback.
    s=at(s,`function payAttempt(attempt){
  return economicChange(attempt.profile,attempt.epoch,data=>CampaignRewards.settle(data,attempt),attempt.id);
}`,`function payAttempt(attempt,observation){
  return economicChange(attempt.profile,attempt.epoch,data=>{
    const receipt=CampaignRewards.settle(data,attempt);
    if(receipt&&!receipt.fragmentsOnly)globalThis.CoriumLog250?.archive?.(data.rewardBook,attempt,observation);
    return receipt;
  },attempt.id);
}`);
    s=at(s,'await payAttempt(attempt);','await payAttempt(attempt,log250);');
    return at(s,'await payAttempt(resume);','await payAttempt(resume,log250);');
  });
  await patch('territos/v17/rewards.js',s=>at(s,'  function normalize(data){',`  function normalize(data){
    const raw=data.rewardBook?.history300,expedition=data.rewardBook?.expedition300;
    const result=normalizeRewards300(data);
    if(typeof expedition==='string'&&/^[A-Za-z0-9-]{1,100}$/.test(expedition))
      result.rewardBook.expedition300=expedition;
    if(raw&&typeof raw.profile==='string'&&raw.profile.length<=150&&raw.epoch===result.rewardBook.epoch&&Array.isArray(raw.games)){
      try{
        const games=globalThis.CoriumLog250?.verified?.(result.rewardBook,raw);
        if(games?.length)result.rewardBook.history300={profile:raw.profile,epoch:raw.epoch,games};
      }catch{/* Damaged optional rows cannot invalidate the campaign. */}
    }
    return result;
  }
  function normalizeRewards300(data){`));
  await patch('beta-portal.js',s=>at(s,
    "confirm('전투 기록을 삭제할까요? 캠페인 진행은 유지됩니다')",
    "confirm('AI 분석용 전투 기록을 삭제할까요? 진행도와 시즌 전적은 유지됩니다')"));
}
