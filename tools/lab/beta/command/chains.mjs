// Each follow-up uses the current board at release time. The inspector and AI
// call the same pure query, without consuming a mark, a seed or a mine.
const links={
  FU03:['표식 전파','표식이 남은 적과 인접한 다른 적 엘리트 하나에게 남은 시간만큼 전파'],
  FB01:['지뢰 속박','아군 지뢰로 끌어온 적은 폭발과 함께 2초 속박'],
  SA02:['즉시 개화','씨앗 범위 안으로 전이한 부상자를 즉시 한 번 추가 회복 · 구역당 1회'],
  FM02:['교대 참격','퇴로 각인으로 남긴 칸에 돌파 시 인접 적 엘리트 한 기에 공격력의 50%로 참격 · 각인당 1회']
};

function chainTarget(u,t,s){
  if(!u||!s||!t)return null;
  const adjacent=(at,unmarked=false)=>state.captains.filter(v=>v.live&&v.side!==u.side&&v!==at&&
    attackDistance(v,at)===1&&!baseImmune(v)&&(!unmarked||!current(v,'mark'))&&lineOfSight(at,v))
    .sort((a,b)=>a.curhp-b.curhp||a.deployment-b.deployment)[0];
  const field=(effect,p)=>state.zones.find(z=>z.effect===effect&&z.source.side===u.side&&
    z.until>state.elapsed+1e-8&&!z.followed&&(effect==='trap'?!dist(z,p):inArea(z,p,z.s.radius)));
  switch(s.id){
    case 'FU03':return current(t,'mark')&&adjacent(t,true);
    case 'FB01':{
      const p=shiftCell(u,t,true);
      // Returning a trooper to a docked carrier restores immunity on arrival.
      if(baseImmune(t)||(!t.id&&baseImmune({...p,side:t.side})))return null;
      return field('trap',p);
    }
    case 'SA02':return t!==u&&t.curhp<t.hp&&field('grove',u);
    case 'FM02':{
      const trail=state.royalMarks?.find(m=>m.follow&&m.owner!==u.id&&m.side===u.side&&
        !dist(m,t)&&m.round===state.round);
      const enemy=trail&&adjacent(t);
      return enemy?{trail,enemy}:null;
    }
  }
  return null;
}
function chainHint(u,t,s){
  return chainTarget(u,t,s)?s.chainName:'';
}
function followUp(u,t,s,chain,cue,hits){
  switch(s.id){
    case 'FU03':{
      const mark=current(t,'mark');
      status(chain,{...s,id:mark.id,effect:'mark',duration:mark.until-state.elapsed,power:mark.strength,source:u});
      cue.link=tilePosition(chain);
      break;
    }
    case 'FB01':{
      // Resolve the real mine now and remove it before the next zone sweep.
      // A longer active bind always wins.
      if(dist(chain,t)||baseImmune(t))return;
      state.zones.splice(state.zones.indexOf(chain),1);
      pulse(chain,hits);
      cue.snag=true;
      if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,chain);
      if((current(t,'bind')?.until||0)<state.elapsed+2)
        status(t,{...s,effect:'bind',duration:2,power:0,source:u});
      break;
    }
    case 'SA02':{
      const before=t.curhp;
      heal(chain.source,t,FieldAbilities.stat(chain.source,'atk')*chain.s.power,s,chain);
      if(t.curhp<=before)return;
      chain.followed=true;
      cue.bloom=t.curhp-before;
      break;
    }
    case 'FM02':{
      const {enemy,trail}=chain,n=hits.length,stamp=trail.follow;
      deal(u,enemy,{...s,power:.5},hits);
      if(hits.length===n)return;
      for(const m of state.royalMarks)if(m.follow===stamp&&m.owner===trail.owner&&m.side===u.side&&!dist(m,u))m.follow=0;
      cue.link=tilePosition(enemy);
      audio('slash',enemy);
      break;
    }
    default:return;
  }
  cue.label=s.chainName;
  const m=row(s);m.chains=(m.chains||0)+1;
}
export function engine(s,one){
  const anchor='  function activate(u,t,s,hits){';
  const setup=`  for(const [id,[chainName,chainText]] of Object.entries(${JSON.stringify(links)})){
    const rule=entries.get(id).rule;
    Object.assign(rule,{chainName,chainText,catalog:{...rule.catalog,revision:'1.600'}});
  }`;
  s=one(s,anchor,[setup,chainTarget,chainHint,followUp,anchor,'    const chain=chainTarget(u,t,s);'].join('\n'));
  s=one(s,'Succession.mark(u,from,0);Succession.mark(u,from,1);',`Succession.mark(u,from,0);Succession.mark(u,from,1);
        for(const m of state.royalMarks)if(m.side===u.side&&m.owner===u.id&&!dist(m,from)&&
          (m.round===state.round||m.round===state.round+1))m.follow=state.round+1;`);
  s=one(s,'  }\n  function removeWall(z){','    if(chain)followUp(u,t,s,chain,cue,hits);\n  }\n  function removeWall(z){');
  s=one(s,'return {entries,defaults,','return {entries,chainHint,chainTarget,defaults,');
  s=one(s,"case 'pull':return dist(u,t)>1?1+Number(t.carry>0):0;",
    "case 'pull':return chainTarget(u,t,s)?8:dist(u,t)>1?1+Number(t.carry>0):0;");
  s=one(s,"case 'breakthrough':return advanceValue(u,t,enemies);",
    "case 'breakthrough':return advanceValue(u,t,enemies)||(!warned(u,t)&&chainTarget(u,t,s)?2:0);");
  return s;
}

// The miniature stages show both casts, including the setup. No combat
// outcomes are injected, and a replay rebuilds all actors and zones.
export function demo(s,one){
  s=one(s,"    const friend=()=>unit(actor.id==='U06'?'U07':'U06',0,2,4);",
    "    const friend=()=>unit(t==='swap'?'A02':actor.id==='U06'?'U07':'U06',0,2,4);");
  s=one(s,"enemy=foe(t==='pull'||t==='trap'?4:3,5);",
    "if(t==='crossfire')state.teams[1]='black_comet';\n        enemy=foe(t==='pull'||t==='trap'?4:3,5,t==='crossfire'?'B10':'U06');");
  s=one(s,"enemy.activeEffects={mark:{id:'FU01',strength:FieldAbilities.skillFor(ally,'FU01').power,until:4}};",
    "foe(4,5,'B17');schedule(.2,()=>FieldAbilities.playerSkill(0,ally,enemy,'FU01'));");
  s=one(s,"      if(t==='breakthrough'){\n        target=point(4,5);state.round=2;\n        state.royalMarks=[{...target,owner:'M02',round:2,side:0}];",`      if(t==='pull'){
        ally=unit('B16',0,3,6);
        schedule(.2,()=>FieldAbilities.playerSkill(0,ally,point(3,5),'SB02'));
      }
      if(t==='swap'){
        const grower=unit('A19',0,1,6);
        ally.x=4;ally.y=5;
        schedule(.2,()=>FieldAbilities.playerSkill(0,grower,tilePosition(actor),'FA01'));
      }
      if(t==='breakthrough'){
        target=point(4,5);ally=unit('M06',0,4,5);enemy=foe(4,6);
        schedule(.2,()=>FieldAbilities.playerSkill(0,ally,point(4,3),'FM05'));`);
  s=one(s,"      releaseAt=.35;end=releaseAt+skill.castTime+","      releaseAt=skill.chainName?1:.35;end=releaseAt+skill.castTime+");
  return one(s,"    if(t==='oath'&&metric?.casts)",`    if(metric?.chains){
      if(t==='swap')return '즉시 개화 · 회복 '+number(metric.healing);
      if(t==='breakthrough')return '교대 참격 · 피해 '+number(metric.damage);
      if(t==='pull')return '지뢰 폭발 · 2초 속박';
      if(t==='crossfire')return '표식 전파 · 피해 '+number(metric.damage);
    }
    if(t==='oath'&&metric?.casts)`);
}

// The second endpoint is captured at resolution. Do not chase a unit that
// has already left the impact cell, or reveal a trap before detonation.
export function trails(s,one){
  const anchor=' // The 3D view supplies the physical prop, telegraph and impact. Keep only';
  return one(s,anchor,` if(c.phase==='release'&&(c.link||c.bloom||c.snag)){
   const target=c.link?point(c.link.x,c.link.y,.085):end;
   if(reduced){
     ring(target,.32,accent,.72);
   }else if(c.link&&key==='FU03'&&t>.21){
     const v=clamp((t-.21)*2.55),tip=off(target,0,.34);
     const head=middle.clone().lerp(tip,v);
     if(v<1){
       line(middle.clone().lerp(tip,clamp(v-.39)),head,.031,accent);
       dot(head,.089,white);
     }
     if(v>.67)for(let j=0;j<4;j++){
       const z=j*TAU/4;
       line(spoke(target,.49-.19*v,.014,z),spoke(target,.61-.19*v,.014,z),.042,red);
     }
   }else if(c.link&&key==='FM02'&&t>.18){
     const v=clamp((t-.18)*1.67),yaw=Math.atan2(target.z-b.z,target.x-b.x);
     const radius=Math.hypot(target.x-b.x,target.z-b.z);
     const cut=f=>spoke(b,radius*(.87+.21*Math.sin(Math.PI*f)),.57-.37*f,yaw+(f-.5)*1.57);
     if(v<1){
       if(ribbon&&particles)ribbon(f=>cut(Math.max(0,v-.34*(1-f))),.11*air,gold,alpha*air);
       line(cut(Math.max(0,v-.1)),cut(v),.036,white);
       dot(cut(v),.095,gold);
     }
   }else if(c.bloom&&age>.21){
     const v=clamp((age-.21)/.29);
     for(let j=0;j<5;j++){
       const z=j*TAU/5+.38*v,d=.21+.12*v;
       line(spoke(target,d-.085,.024,z),spoke(target,d,.065+.25*v,z+.24),.028,mint);
       dot(spoke(target,d,.095+.25*v,z+.24),.063,white);
     }
   }else if(c.snag&&t>.26){
     const d=.27+.2*(1-t);
     for(let j=0;j<6;j++){
       const z=j*TAU/6;
       line(spoke(target,d,j%2?.18:.06,z),spoke(target,d,j%2?.06:.18,z+TAU/6),.032,gold);
     }
   }
 }
`+anchor);
}
