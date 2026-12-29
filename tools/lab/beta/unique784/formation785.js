// Combat ranks are scoped to this match and keyed by seat, not by deployment.
function rank785(u,level){
  u.battleLevel=level;
  u.baseHealth785??=u.hp;
  u.baseAttack785??=u.atk;
  const factor=1+.03*(level-1);
  u.hp=Math.round(u.baseHealth785*factor)*(u.ascended?3:1);
  u.atk=u.baseAttack785*factor;
}
function credit785(source,target){
  if(!CoriumEnergy.enabled()||!source.id||source.side===target.side||!source.battleLevel)return;
  const books=state.ranks785??=[{},{}],book=books[source.side];
  const level=book[source.id]??source.battleLevel;
  if(level>=10)return;
  book[source.id]=level+1;
  const missing=source.hp-source.curhp;
  rank785(source,level+1);
  if(!source.live||source.curhp<=0)return;
  source.curhp=source.hp-missing;
  source.feedback={at:state.elapsed,text:'Lv.'+(level+1)+((level%3===0)?' · 스킬 강화':''),color:'#ffe089'};
}
// Reserve all valid positions together, including exchanged cells. Never let a
// fallback take another unit's post. Only explicit steps update the post.
function regroup785(){
  if(!CoriumEnergy.enabled())return;
  const units=state.captains.filter(u=>u.live&&u.post785).sort((a,b)=>
    Number(!!b.motion?.arrived)-Number(!!a.motion?.arrived)||a.deployment-b.deployment);
  const used=new Set(state.captains.filter(u=>u.live&&!u.post785).map(cellKey)),dest=new Map();
  function claim(u,p){
    if(!p||!valid(p.x,p.y)||used.has(cellKey(p)))return false;
    used.add(cellKey(p));dest.set(u,p);return true;
  }
  for(const u of units)claim(u,u.post785);
  for(const u of units)if(!dest.has(u)){
    const cells=Array.from({length:64},(_,i)=>({x:i%8,y:i>>3}));
    cells.sort((a,b)=>dist(a,u.post785)-dist(b,u.post785)||dist(a,u)-dist(b,u));
    for(const p of cells)if(claim(u,p))break;
  }
  for(const [u,p] of dest){
    if(dist(u,p))u.feedback={at:state.elapsed,text:'복귀',color:'#9fede2'};
    u.x=u.sx=p.x;u.y=u.sy=p.y;
    u.stepAt=null;u.stepDuration=0;u.locomotion=null;u.windup=null;u.passing=false;
    delete u.post785;
  }
  state.formationDirty=true;
}
