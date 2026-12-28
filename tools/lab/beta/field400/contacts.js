// Store every direction in a simultaneous batch without altering the turn snapshot.
const contact400=new WeakMap();
globalThis.CoriumContact400=contact400;
function receipt400(s,target,hit,loss){
  if(!(loss>0)||!target.id||!hit.source?.id||hit.source.side===target.side||
      s.phase!=='action'||globalThis.CORIUM_SKILL_PREVIEW||globalThis.CORIUM_VIEW?.reduceMotion)return;
  const origin=CombatArt.position(hit.source,s.elapsed),to=CombatArt.position(target,s.elapsed);
  const x=origin.x-to.x,y=origin.y-to.y,len=Math.hypot(x,y);
  if(!(len>.001))return;
  let rows=contact400.get(target);
  if(!rows)contact400.set(target,rows=[]);
  while(rows.length&&(rows.length>=10||s.elapsed-rows[0].at>.65||s.elapsed<rows[0].at))rows.shift();
  rows.push({at:s.elapsed,kind:hit.result,dx:x/len,dy:y/len,loss,near:len<1.6,serial:hit.source.deployment});
}
