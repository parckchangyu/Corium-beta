// Friendly games don't tick the local simulator. Render only contacts and
// releases already visible in this seat's projection. Never replay an order.
function friendEffects(){
  const heard=new Map(),trails=new Map();
  let latest=-Infinity;
  return function present(s,silent=false){
    const now=s.elapsed;
    if(!Number.isFinite(now)||now<latest)return [];
    latest=now;
    for(const [key,at] of heard)if(now-at>.35)heard.delete(key);
    function sound(key,at,kind,point){
      // More than one input can publish the same simulation tick. Mark even
      // silent frames so a reconnect or an unmute can't replay old events.
      if(!Number.isFinite(at)||at>now||now-at>.18||heard.get(key)===at)return;
      heard.set(key,at);
      if(!silent&&!s.pause&&s.winner==null)audio(kind,point);
    }
    const units=s.captains||[];
    // The renderer caches the original muzzle on the shot object. Preserve
    // it across replacement snapshots, even if the shooter has since fallen.
    for(const [key,shot] of trails){
      shot.life=shot.duration-(now-shot.friendAt);
      if(shot.life<=0||Array.isArray(s.shots))trails.delete(key);
    }
    function contact(u){
      const r=u.strike;
      if(!r||!Number.isFinite(r.at)||now<r.at||!(now-r.at<r.duration)||
        ![r.sx,r.sy,r.tx,r.ty].every(Number.isFinite)||
        ['miss','evade','blocked'].includes(r.result))return;
      const who=u.side+'/'+(u.id?'e'+u.deployment:'t'+u.serial);
      const kind=u.attack_type||(r.melee?'근접':'사격');
      const cue=weaponCue(u,u.id?(r.melee?'slash':'shot'):'rifle',r.result==='intercept');
      sound('fire/'+who,r.at,cue,{x:r.sx,y:r.sy});
      const key=who+'/'+r.at;
      if(!Array.isArray(s.shots)&&!trails.has(key)&&trails.size<96){
        // Some servers keep their shots array outside the state graph.
        // Use the saved endpoints, even if either actor has moved since.
        trails.set(key,{friendAt:r.at,life:r.duration-(now-r.at),duration:r.duration,
          x:r.sx,y:r.sy,tx:r.tx,ty:r.ty,eliteId:u.id,deployment:u.deployment,
          lane:u.id?null:(u.lane??u.variant),side:u.side,faction:u.faction||s.teams?.[u.side],
          kind,rng:u.rng,result:r.result,take:r.take,
          bypass:u.role==='저격'&&!!u.order?.bypassShown&&r.result!=='intercept'});
      }
    }
    for(const u of units)contact(u);
    for(const u of s.troops||[])contact(u);
    for(const [u,receipt] of s.damageCues||[]){
      // One reaction per damaged body. A muzzle flash is never evidence of
      // damage, and a blocked or zero-loss event gets no extra impact.
      const hit=u.impact;
      if(!hit||hit.at!==receipt.at||!(hit.loss>0)||
        !['intercept','graze','hit','predicted'].includes(hit.result))continue;
      const who=u.side+'/'+(u.id?'e'+u.deployment:'t'+u.serial);
      sound('hit/'+who,hit.at,'receive/'+hit.result,receipt);
    }
    for(const c of s.skillCues||[]){
      if(c.phase!=='release'&&c.phase!=='impact')continue;
      if(c.effect==='burst'&&c.phase==='release'||c.effect==='grove'&&c.phase==='impact')continue;
      if(c.side&&c.phase!=='impact'&&
        (c.id==='SB02'||c.id==='FA05'||c.effect==='snare'||c.effect==='trap'))continue;
      const key=['skill',c.side,c.caster,c.id,c.phase,c.x,c.y].join('/');
      let kind='cin/'+c.id+'/'+c.phase;
      if(c.id==='C09'){
        const actor=units.find(u=>u.deployment===c.caster&&u.side===c.side);
        if(!actor||c.phase!=='release')continue;
        kind='cin/C09/'+actor.faction+'/'+(actor.role==='수호'?'heavy':'light');
      }
      sound(key,c.at,kind,c);
    }
    for(const c of s.ultimateCues||[])
      sound('ultimate/'+c.side+'/'+c.caster,c.at,'ultimate/'+c.faction,c);
    return Array.isArray(s.shots)?s.shots:[...trails.values()];
  };
}
