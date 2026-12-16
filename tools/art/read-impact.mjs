// Emitted only in the playable Three renderer. A cue is selected by the
// confirmed damage/retarget event, never by a shot passing through a cell.
export function createReadImpact(){
  const marks=[],leads=new Map();
  let enabled=false;
  function prepare(i,e,current,time,showcase){
    marks.length=0;leads.clear();
    enabled=i.input.id==='stage'&&!showcase&&!e.preview&&!e.reduced&&
      globalThis.CORIUM_VIEW?.particles!==false&&typeof BattleRead!=='undefined';
    if(!enabled)return;
    for(const source of current.captains||[]){
      const cue=BattleRead.get(source);
      if(!cue||!Number.isFinite(cue.x)||!Number.isFinite(cue.y))continue;
      const dt=time-cue.at;
      if(!(dt>=0&&dt<(cue.kind==='predicted'?.46:.235)))continue;
      if(cue.kind==='predicted')leads.set(source,cue);
      else if(cue.kind!=='relock')continue;
      marks.push(cue);
    }
  }
  // Several contact categories can share one receipt. Identify the opening
  // by target AND tick and leave every non-prediction contact untouched.
  function first(target,at){
    if(!enabled)return undefined;
    for(const cue of leads.values())if(cue.target===target&&cue.at===at)return true;
    return false;
  }
  function primary(source,shot){
    if(!enabled)return true;
    const cue=leads.get(source);
    return !!cue&&source.strike?.at===cue.at&&shot.tx===cue.x&&shot.ty===cue.y&&
      (shot.take==null||shot.take===source.strike.take);
  }
  // Close the same four corner marks used to order this attack. Align the
  // squares to the board even when the player has rotated the camera.
  function lock(i,paint,cue,dt,heavy){
    const close=smooth(dt/(heavy?.089:.12));
    const fade=1-smooth((dt-(heavy?.135:.11))/(heavy?.16:.125));
    if(fade<=0)return;
    const r=.455-(heavy?.138:.087)*close;
    const len=(heavy?.225:.181)-.035*close,w=(heavy?.052:.043)*(.65+.35*fade);
    const tone=heavy?(dt<.068?0xffdb76:0xff389b):0x60ffbb;
    for(const a of [-1,1])for(const b of [-1,1]){
      for(let j=0;j<2;j++){
        const bar=effect(i,box(),tone,.93*fade);if(!bar)return;
        const x=a*(r-(j?len:0)*.5),z=b*(r-(j?0:len)*.5);
        bar.position.copy(paint.point(cue.x+x,cue.y+z,.073));
        bar.scale.set(j?len+w:w,.034,j?w:len+w);
      }
    }
  }
  // Short ballistic slivers kick on the second audio transient. Travel
  // direction comes from the source at impact, not the moving actor.
  function shards(i,paint,cue,dt){
    const age=dt-.064;if(age<0||age>.27)return;
    const cx=cue.x-(cue.sx??cue.x),cz=cue.y-(cue.sy??cue.y);
    const angle=Math.atan2(cz,cx),root=paint.point(cue.x,cue.y,.48);
    const low=globalThis.CORIUM_VIEW?.quality==='low';
    for(let j=0;j<(low?4:8);j++){
      const span=.207+.021*(j%4),t=clamp(age/span);if(t>=1)continue;
      const a=angle+(j%2?1:-1)*(.28+.196*(j>>1));
      const dx=Math.cos(a),dz=Math.sin(a),dist=.49+.113*((j*7)%4);
      const path=q=>{
        const p=root.clone(),s=.105+dist*q*(1.78-.78*q);
        p.x+=dx*s;p.z+=dz*s;
        p.y+=(.76+.18*(j%3))*q-1.16*q*q;
        return p;
      };
      const tint=j%3===1?0xff4298:0xffcd63;
      const tail=Math.max(0,t-.24*(1-.62*t));
      if(t>0)paint.ribbon(f=>path(tail+(t-tail)*f),.043*(1-.58*t),tint,1-t*t,.54);
      if(j<4)spark(i,path(t),tint,.054*(1-t),1-t*t);
    }
  }
  function draw(i,paint,time){
    for(const cue of marks){
      const dt=time-cue.at,heavy=cue.kind==='predicted';
      lock(i,paint,cue,dt,heavy);
      if(heavy)shards(i,paint,cue,dt);
    }
  }
  return {prepare,primary,first,draw,info:()=>({predicted:leads.size,relock:marks.length-leads.size})};
}

export async function installReadImpact(patch,one){
  await patch('territos/v17/three-renderer.js',s=>{
    const start='  function fx(i,e,current,time,shots,showcase,low){';
    s=one(s,start,createReadImpact.toString()+'\n'+start);
    const actors='ships(i,e,current,time,showcase);actors(i,e,current,time,showcase);';
    s=one(s,actors,'(i.readImpact??=createReadImpact()).prepare(i,e,current,time,showcase);\n      '+actors);
    const draw='if(drawStrike(sh,t,i.actorsByUnit.get(owner),paint))continue;';
    s=one(s,draw,`paint.readLead=sh.result!=='predicted'||i.readImpact.primary(owner,sh);
        `+draw);
    s=one(s,"if(sh.result==='predicted'&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){",
      "if(sh.result==='predicted'&&paint.readLead&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){");
    const end='    i.trails.end();';
    s=one(s,end,'    i.readImpact.draw(i,paint,time);\n'+end);
    const key='begin,state,projected,release,dispose,';
    return one(s,key,key+'readImpactInfo:()=>last?.readImpact?.info(),firstRead:(unit,at)=>last?.readImpact?.first(unit,at),');
  });
  await patch('assets/three/strike-art.js',s=>{
    s=one(s,'pulse,particles,reduced,receipts,crowding}){','pulse,particles,reduced,receipts,crowding,readLead=true}){');
    s=one(s,"const key=sh.result==='predicted'||sh.result==='intercept';",
      "const key=sh.result==='predicted'&&readLead||sh.result==='intercept';");
    return one(s,"const heavy=sh.result==='predicted',accent=heavy?0xffc045:score.tint;",
      "const heavy=sh.result==='predicted'&&readLead,accent=sh.result==='predicted'?0xffc045:score.tint;");
  });
  await patch('assets/three/impact-art.js',s=>{
    // Re-time the additive hit layer only. The authored walk, cast, attack,
    // command clock and end of the .46 s contact all retain their timestamps.
    s=one(s,'const result=outcome(e.result),age=time-e.at,t=age/hitSpan(e);',
      `const result=outcome(e.result),age=time-e.at,duration=hitSpan(e);
  const reading=result==='predicted'?globalThis.CoriumThree?.firstRead?.(u,e.at):undefined;
  let reactionAge=age;
  if(reading===true){
    // Catch the extension peak for 50 ms, then rejoin the normal recovery.
    if(age<.035)reactionAge=age*(.055/.035);
    else if(age<.085)reactionAge=.055;
    else reactionAge=.055+(age-.085)*(duration-.055)/(duration-.085);
  }
  const t=reactionAge/duration;`);
    s=one(s,'const mass=1/Math.sqrt(weight);','const mass=(reading===false?.61:1)/Math.sqrt(weight);');
    const anchor='      if(!reduced&&particles)debris(unit,state,key,age,take,at,angle,size,put);';
    return one(s,anchor,`      if(key==='predicted'&&globalThis.CoriumThree?.firstRead?.(unit,event.at)===false){
        // Subsequent hits keep a pink receipt and a small amber chip.
        const f=1-age/.16;
        if(f>0){
          put(style.light,at(0,0),[.24*size,.145*size,.76*f]);
          if(particles&&!reduced)put('giltChip',at(.16*(1-f),.12*(1-f)),.046*f*size,angle,4*f);
        }
        continue;
      }
`+anchor);
  });
}
