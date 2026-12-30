// Planning stops battle time. The last contacts of the action still have
// visible tails. Age only those contacts, including when a friend projection
// refreshes the same timestamp or a player resumes part way through planning.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function effectClock(){
  const clocks=new WeakMap();
  const elapsed=(event,time)=>event==null?Infinity:time-(event.at??event);
  const live={age:elapsed,offset:()=>0,stamp:t=>t,nativeClock:t=>t,
    cue:e=>e,scene:s=>s,unit:u=>u};
  function cycle(){
    let edge,extra=0,remote=false,command=false;
    const old=new WeakSet();
    function offset(event){
      const object=event!=null&&typeof event==='object';
      const at=object?event.at??event.friendAt:event;
      if(command&&object)old.add(event);
      if(at>edge)return 0;
      // Local damage can be reported on the very first frame of the next
      // action, at exactly the same clock as the last hit. Online snapshots
      // replace object identities, but keep their public event timestamps.
      return command||remote&&at===edge||!object||at<edge||old.has(event)?extra:0;
    }
    const stamp=at=>at==null?at:at-offset(at);
    const age=(event,time)=>elapsed(event,time)+offset(event);
    // BattleEffects.Present caches its line mesh and skips rebuilding it
    // when BattleFrame.clock is unchanged. Already emitted lines have
    // their own start time, so shifting subsequent actor cues is not enough.
    // The longest mark lives .67 s. Give that batch up to .7 s to finish.
    // On resume, converge over one second without rewinding the pool.
    function nativeClock(t){
      if(!(extra>0&&edge>0&&t>=edge))return t;
      return t+Math.min(.7,extra)*Math.max(0,1-(t-edge));
    }
    function cue(e){
      const shift=e&&offset(e);
      return shift?{...e,at:e.at-shift}:e;
    }
    function unit(u){
      if(!u)return u;
      const strike=cue(u.strike),impact=cue(u.impact),energyPulse=cue(u.energyPulse);
      if(!extra)return u;
      const v={...u,strike,impact,energyPulse};
      for(const k of ['fellAt','chippedAt','healedAt','evadedAt','boardAt'])if(u[k]!=null)v[k]=stamp(u[k]);
      if(u.members)v.members=u.members.map(unit);
      return v;
    }
    function casualty(b){
      if(!b)return b;
      // An earlier casualty can be halfway through its fall when the
      // last soldier goes down. Keep each death's original separation.
      const shown=cue(b),lastHit=cue(b.lastHit);
      if(!extra)return b;
      if(!b.members&&lastHit===b.lastHit)return shown;
      const v={...shown};
      if(lastHit)v.lastHit=lastHit;
      if(Array.isArray(b.members))v.members=b.members.map(unit);
      return v;
    }
    function scene(s,listsOnly=false){
      // Preserve unit identity for the renderer, the aura map and controls.
      // Only the short-lived draw lists have their timestamps rebased.
      // The iframe only consumes the public cue lists and must never walk
      // private, possibly getter-backed properties on the account graph.
      const v=extra?(listsOnly?{}:{...s}):s;
      for(const k of ['skillCues','passiveCues','ultimateCues','fallen','hullHits']){
        const a=s[k];
        if(!Array.isArray(a)||!a.length)continue;
        const shift=k==='fallen'?casualty:cue;
        if(extra)v[k]=a.map(shift);else a.forEach(shift);
      }
      return v;
    }
    const row={offset,stamp,age,cue,scene,unit,nativeClock,
      update(s){
        command=s.phase==='command';
        remote=s.matchMode==='friend'||s.matchMode==='duel';
        edge=s.elapsed;
        const span=typeof CFG==='undefined'?30:CFG.command;
        extra=Math.max(extra,Math.min(span,span-s.left));
      },
      resume(){command=false}
    };
    return row;
  }
  function forScene(s){
    if(!s||!Number.isFinite(s.elapsed)||!Number.isFinite(s.left)||globalThis.CORIUM_SKILL_PREVIEW)return live;
    let record=clocks.get(s);
    if(record&&(s.elapsed<record.edge||s.round<record.round)){clocks.delete(s);record=null}
    if(s.phase==='command'){
      if(!record||s.round!==record.round){
        record={clock:cycle(),edge:s.elapsed,round:s.round};
        clocks.set(s,record);
      }
      record.clock.update(s);
    }else if(record){
      // After all tails have also aged out on the action clock, drop the
      // wrapper. Never advance a weapon, voyage, skill cooldown or step.
      if(s.elapsed>record.edge+5){clocks.delete(s);return live}
      record.clock.resume();
    }
    return record?.clock||live;
  }
  return {forScene};
}

export function installEffects(root){
  const patches=[];
  function edit(file,edits){
    const path=join(root,file);
    let body=readFileSync(path,'utf8');
    for(const [from,to] of edits){
      const count=body.split(to).length-1;
      if(count===1)continue;
      if(count||body.split(from).length!==2)throw Error('Unexpected visual-clock anchor '+file+' '+from.slice(0,75));
      body=body.replace(from,()=>to);
    }
    patches.push([path,body]);
  }
  edit('online.js',[
    ['  function push(w){\n    return w.CoriumGame.BindField(sample.view,sample.time,sample.camera);',
     '  function push(w){\n    return w.CoriumGame.BindField(sample.view,sample.time,sample.camera,globalThis.CoriumEffects.forScene(sample.view));'],
    ['  window.CoriumStageWait=view=>{',
      '  globalThis.CoriumEffects=('+effectClock.toString()+')();\n  window.CoriumStageWait=view=>{']
  ]);
  edit('territos/v16/stage-view.js',[
    ['const age=time-event.at;\n        if(age>=life',
     'const age=globalThis.CoriumEffects.forScene(scene).age(event,time);\n        if(age>=life'],
    ['const age=now-u.boardAt-.62;',
     'const age=globalThis.CoriumEffects.forScene(e.state).age(u.boardAt,now)-.62;']
  ]);
  edit('territos/v17/tactics.js',[
    ['const visible=(event,life)=>event&&state.elapsed>=event.at&&state.elapsed-event.at<life;',
     'const visualAge=event=>globalThis.CoriumEffects.forScene(state).age(event,state.elapsed);\n  const visible=(event,life)=>event&&state.elapsed>=event.at&&visualAge(event)<life;'],
    ['u.evadedAt!=null&&state.elapsed-u.evadedAt<.58','u.evadedAt!=null&&visualAge(u.evadedAt)<.58'],
    ['if(!feed.current||state.elapsed-feed.since>=duration){',
     'if(!feed.current||visualAge(feed.current)+(feed.current.at-feed.since)>=duration){'],
    ['const age=clock-cue.at,color=cue.side?',
     'const age=globalThis.CoriumEffects.forScene(scene).age(cue,clock),color=cue.side?']
  ]);
  edit('territos/v17/stage-renderer.js',[
    ['props(i,e,current,time);fx(i,e,current,time,shots,showcase,low);',
     'props(i,e,current,time);fx(i,e,globalThis.CoriumEffects.forScene(current).scene(current),time,shots,showcase,low);'],
    ['const chip=(time-(u.chippedAt??-10))/.27;',
     'const chip=globalThis.CoriumEffects.forScene(e.state).age(u.chippedAt??-10,time)/.27;'],
    ['time-u.at>=0&&time-u.at<Math.min(u.hold??1.05,1.2)',
     'time-u.at>=0&&globalThis.CoriumEffects.forScene(current).age(u,time)<Math.min(u.hold??1.05,1.2)'],
    ["terminal.set(u,{name:'death',at:u.at});live.push(u);",
     "terminal.set(u,{name:'death',at:globalThis.CoriumEffects.forScene(current).stamp(u.at)});live.push(u);"],
    ['time-u.boardAt>=0&&time-u.boardAt<.58&&!live.includes(u)',
     'time-u.boardAt>=0&&globalThis.CoriumEffects.forScene(current).age(u.boardAt,time)<.58&&!live.includes(u)'],
    ["terminal.set(u,{name:'retreat',at:u.boardAt});live.push(u)}",
     "terminal.set(u,{name:'retreat',at:globalThis.CoriumEffects.forScene(current).stamp(u.boardAt)});live.push(u)}"]
  ]);
  for(const [path,body] of patches)writeFileSync(path,body);
}
