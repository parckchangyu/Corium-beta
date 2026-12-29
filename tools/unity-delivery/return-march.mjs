// Runs on the same 50ms clock as combat, including network rooms. A post is
// the last tile reached by an explicit order, never a free step or a knockback.
function marchToPosts(){
  if(!CoriumEnergy.enabled())return;
  const clock=state.elapsed,live=state.captains.filter(u=>u.live);
  const moving=u=>u.stepAt!=null&&u.stepAt+u.stepDuration>clock+1e-8;
  const walkers=[];
  for(const u of live){
    if(!u.post785||moving(u))continue;
    if(!dist(u,u.post785)){
      if(u.rejoining){
        u.rejoining=false;
        if(state.phase==='command')delete u.post785;
      }
      continue;
    }
    if(state.phase==='action'){
      if(CoriumEnergy.stunned(u)||SeasonActives.current(u,'bind')||
         state.castQueue.some(r=>r.unit===u)||u.windup||clock-(u.strike?.at??-Infinity)<.32)continue;
      if(!u.rejoining){
        const cmd=currentCommand(u),spent=u.autoShotsLeft<=0;
        if(cmd&&!(spent&&(cmd==='attack'||cmd==='guard')))continue;
        const idle=!u.order&&!u.chase786&&(!u.autoMoveLeft||u.motion?.didEngage||u.motion?.freeAimCancelled);
        if(!spent&&!idle){delete u.idlePostAt;continue}
        if(!spent&&clock-(u.idlePostAt??=clock)<.32)continue;
        u.rejoining=true;
        u.autoMoveLeft=0;
        if(u.order?.autoAdvance)u.order=null;
        u.chase786=u.windup=u.pursuitAim=null;
      }
    }
    if(u.rejoining)walkers.push(u);
  }
  if(!walkers.length)return;
  // Use grid paths rather than straight-line tweens through rocks and mines.
  // Plan together, permit advancing columns and reciprocal crossings, and
  // reject any chain whose first member did not actually vacate its tile.
  const at=new Map(live.map(u=>[cellKey(u),u])),claims=new Set(),steps=new Map();
  const fixed=new Set(live.filter(u=>!walkers.includes(u)).map(cellKey));
  walkers.sort((a,b)=>(a.deployment-b.deployment)||a.side-b.side);
  for(const u of walkers){
    const goal=cellKey(u.post785);
    if(fixed.has(goal))continue;
    const queue=[{p:u,first:null}],seen=new Set(fixed);
    seen.add(cellKey(u));
    search:for(let n=0;n<queue.length;n++){
      const {p,first}=queue[n];
      for(const q of neighbors(p.x,p.y)){
        const key=cellKey(q);
        if(seen.has(key)||!valid(q.x,q.y)||(!first&&claims.has(key)))continue;
        if(key===goal){
          const to=first||q;
          steps.set(u,to);claims.add(cellKey(to));break search;
        }
        seen.add(key);queue.push({p:q,first:first||q});
      }
    }
  }
  let changed;
  do{
    changed=false;
    for(const [u,p] of steps){
      const other=at.get(cellKey(p));
      if(other&&!steps.has(other)){steps.delete(u);changed=true}
    }
  }while(changed);
  const swaps=new Set();
  for(const [u,to] of steps){
    const other=at.get(cellKey(to));
    if(other&&steps.has(other)&&!dist(steps.get(other),u))swaps.add(u);
  }
  for(const [u,to] of steps){
    const prior=u.locomotion;
    const entry=!!prior?.exit&&prior.at===u.stepAt&&Math.abs(clock-u.stepAt-u.stepDuration)<=BATTLE_STEP+1e-8;
    u.sx=u.x;u.sy=u.y;u.x=to.x;u.y=to.y;
    u.stepAt=clock;u.stepDuration=FIELD_STEP_SECONDS;u.nextMoveAt=clock+u.stepDuration;
    u.passing=swaps.has(u);
    u.locomotion={at:clock,entry,exit:!!dist(u,u.post785),index:entry?prior.index+1:0,regroup:true};
    state.formationDirty=true;
    queueEliteStep(u);
  }
}

export function installReturnMarch(s){
  if(s.includes('function marchToPosts(){'))return s;
  function update(from,to){
    if(s.split(from).length!==2)throw Error('March anchor changed '+from.slice(0,70));
    s=s.replace(from,()=>to);
  }
  const a=s.indexOf('  for(const [u,p] of dest){',s.indexOf('function regroup785(){'));
  const b=s.indexOf('// Each squad is one pathing',a);
  if(a<0||b<=a||!s.slice(a,b).includes('u.x=u.sx=p.x;'))throw Error('Unknown post resolution');
  update(s.slice(a,b),`  for(const [u,p] of dest){
    u.windup=null;
    if(!dist(u,p)){delete u.post785;u.rejoining=false;continue}
    // Leave a last-second push or unfinished stride intact across the phase
    // boundary. Next-round orders can be planned immediately from this post.
    u.post785=p;u.rejoining=true;
  }
  state.formationDirty=true;
}

`+marchToPosts.toString()+'\n\n');
  update('if(CoriumEnergy.enabled())cp.post785=tilePosition(cp);',
    'if(CoriumEnergy.enabled()){cp.post785=tilePosition(cp);cp.rejoining=false;delete cp.idlePostAt}');
  update("if(CoriumEnergy.enabled()&&state.phase==='command'&&key!=='withdraw')return cp;",
    "if(CoriumEnergy.enabled()&&state.phase==='command'&&key!=='withdraw')return cp.rejoining&&cp.post785?{...cp.post785,planningUnit:cp}:cp;");
  update("if(!u.live||!m||state.phase!=='action'||state.time>CFG.action+1e-8||",
    "if(u.rejoining||!u.live||!m||state.phase!=='action'||state.time>CFG.action+1e-8||");
  update('  u.chase786=foeRef786(v);','  u.rejoining=false;delete u.idlePostAt;u.chase786=foeRef786(v);');
  update('  resolveQueuedWithdrawals();\n  if(state.phase===', '  resolveQueuedWithdrawals();\n  marchToPosts();\n  if(state.phase===');
  return s;
}
