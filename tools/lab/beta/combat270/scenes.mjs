// Use the same four materials as the approved world-space miniature props.
// Each recipe describes movement, number of pieces, spread, lift and duration.
// The verbs refer to visual paths only. No power, radius or timing is written
// back to the rule registry.
export const relief={
  union:['alloyChip','frost'],black_comet:['cinderChip','sunburst'],
  astra:['leafChip','pollen'],monarch:['giltChip','gilt']
};
export const cuts={
  C01:['cut',3,.32,.46,.32], C03:['rush',3,.16,.14,.29], C04:['push',4,.21,.17,.31],
  C05:['snare',4,.49,.54,.47], C07:['wall',4,.36,.51,.52], C08:['rise',3,.23,.74,.48],
  C09:['rush',2,.24,.08,.22],
  FU01:['snare',3,.52,.12,.37], FU02:['wall',5,.51,.33,.54], FU03:['cross',4,.11,.41,.29],
  FU04:['push',4,.16,.33,.33], FU05:['shock',4,.41,.32,.30],
  SU01:['burst',5,.56,.68,.44], SU02:['push',3,.13,.48,.34],
  FB01:['push',4,.09,.26,.35], FB02:['burst',5,.54,.54,.42],
  FB03:['rush',3,.21,.23,.32], FB04:['take',3,.17,.32,.42], FB05:['burst',5,.43,.69,.52],
  SB01:['rise',4,.32,.56,.41], SB02:['burst',4,.38,.4,.36],
  FA01:['bloom',4,.47,.45,.56], FA02:['wall',5,.29,.57,.46], FA03:['bloom',3,.32,.68,.49],
  FA04:['give',4,.11,.34,.52], FA05:['snare',5,.47,.34,.41],
  SA01:['take',4,.13,.46,.54], SA02:['swap',4,.33,.22,.32],
  FM01:['rise',4,.19,.86,.52], FM02:['rush',4,.22,.22,.32], FM03:['give',3,.21,.31,.39],
  FM04:['cut',4,.38,.36,.39], FM05:['rush',3,.31,.19,.33],
  SM01:['wall',4,.34,.49,.46], SM02:['shock',5,.51,.48,.56]
};

export function skillRelief(state,time,paint,put,materials,recipes){
  const list=state.skillCues;
  if(!list?.length)return;
  const xy=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
  const {sin,cos,PI}=Math;
  let left=3;
  for(let k=list.length-1;k>=0&&left;k--){
    const c=list[k],id=c.id;
    if(!Object.hasOwn(recipes,id)||!xy(c)||paint.crowding?.get(c)>.32)continue;
    const [path,n,riseWidth,height,span]=recipes[id],age=time-c.at;
    if(!(age>=0&&age<span))continue;
    // Do not paint planned, armed, hidden, or cancelled effects. A moving
    // fuse, a sprung trap and a healing grove use their actual pulse point.
    const late=path==='shock'||path==='burst'||id==='FA01'||id==='FA05';
    if(c.phase!==(late?'impact':'release')||
        !late&&(c.effect==='snare'||c.effect==='trap'))continue;
    const material=materials[state.teams?.[c.side]];
    if(!material)continue;
    const [chip,light]=material,t=age/span;
    const forced=path==='push',movement=forced||path==='rush'||path==='swap';
    const to=movement?(c.landing??(forced?c.arrival:c)):c;
    if(!xy(to)||movement&&!forced&&!xy(c.src))continue;
    const root=paint.point(c.x,c.y,.057);
    const src=xy(c.src)?paint.point(c.src.x,c.src.y,.057):root;
    const origin=forced?root:src,dest=movement?paint.point(to.x,to.y,.057):root;
    if(movement&&dest.x===origin.x&&dest.z===origin.z)continue;
    const yaw=Math.atan2(dest.x-origin.x,dest.z-origin.z);
    for(let j=0;j<n;j++){
      const f=(t-j*.043)/(1-j*.043);
      if(!(f>0&&f<1))continue;
      const q=1-(1-f)**3,fade=sin(f*PI)**.64;
      const s=j%2?-1:1,a=yaw+j*2*PI/n;
      let p=root.clone(),angle=a,tilt=0,roll=0;
      const move=(b,r,y)=>{p.x+=sin(b)*r;p.z+=cos(b)*r;p.y+=y};
      if(movement){
        const reverse=path==='swap'&&s<0;
        p=(reverse?dest:origin).clone().lerp(reverse?origin:dest,f);
        move(yaw+PI/2,s*riseWidth*fade,height*fade);
        angle=yaw;tilt=.54*(1-2*f);roll=s*1.32;
      }else if(path==='cross'||path==='give'||path==='take'){
        let start=src,end=root;
        if(path==='cross'&&s<0){
          if(!xy(c.partner))continue;
          start=paint.point(c.partner.x,c.partner.y,.057);
        }else if(id==='FA04'){
          const target=c.links?.[j%2];
          if(!xy(target))continue;
          end=paint.point(target.x,target.y,.057);
        }else if(path==='take'){
          if(id==='FB04'&&!(c.salvage>0))continue;
          start=root;end=src;
        }
        angle=Math.atan2(end.x-start.x,end.z-start.z);
        p=start.clone().lerp(end,f);
        move(angle+PI/2,s*riseWidth*fade,.27+height*fade*(path==='cross'?.23:1));
        tilt=1.1-2*f;roll=s*4*f;
      }else if(path==='cut'){
        move(yaw+PI/2,riseWidth*(2*q-1),.12+height*(1-q)+j*.061);
        angle=yaw+PI/2;tilt=.68;roll=f*3;
      }else if(path==='burst'||path==='shock'){
        const vertical=path==='burst';
        move(a,riseWidth*(.19+.81*q),.021+height*4*f*(1-f)*(vertical?1:.32));
        tilt=vertical?j+6*f:.5*fade;roll=vertical?s*5*f:0;
      }else if(path==='wall'){
        move(a,riseWidth*(.63+.37*q),height*q);tilt=PI*.5;roll=.44*(1-q);
      }else if(path==='rise'){
        angle=a+2.2*f;move(angle,riseWidth*(1-.55*q),height*f);tilt=-1.14;
      }else if(path==='snare'){
        move(a,riseWidth*(1-.63*q),.075+height*(1-q));tilt=-1.26*q;
      }else if(path==='bloom'){
        angle=a+f;move(angle,riseWidth*fade,height*q);tilt=1.52*(1-q);
      }
      put(chip,p,.116*fade,angle,tilt,roll);
      put(light,p,[.127*fade,.122*fade,.64*fade]);
    }
    left--;
  }
}

// Score the existing ultimate, never promote a decorative trail to a target.
// Union > resolved V, Comet > inward hull clamp, Astra > gate, Monarch > crown.
export function commandRelief(state,time,paint,actors,put,materials){
  let left=2;
  for(const c of state.ultimateCues||[]){
    const age=time-c.at,faction=c.faction;
    if(!materials[faction]||!(age>=0&&age<2.48))continue;
    const [chip,light]=materials[faction];
    const {sin,cos,PI}=Math;
    let pivot,t;
    if(faction==='union'){
      if(c.tiles?.length!==3)continue;
      t=(age-2)/.48;
    }else if(faction==='monarch'){
      t=(age-.495)/.6;
      if(!(t>0&&t<1))continue;
      for(const [u,row] of actors){
        if(u.id&&u.ascended&&u.live!==false&&!u.hidden&&row.g.visible&&!row.exit&&
          u.side===c.side&&u.deployment===c.caster){pivot=row.g.position;break}
      }
      if(!pivot)continue;
    }else{
      if(faction==='astra'&&!c.tiles?.length)continue;
      const bay=paint.hull?.(1-c.side);
      if(!bay)continue;
      t=faction==='astra'?(age-.56)/.66:(age-.34)/.64;
      pivot=bay.clone();
      if(faction==='black_comet')pivot.lerp(paint.point(3.5,3.5,.54),.38);
    }
    if(!(t>0&&t<1))continue;
    const q=1-(1-t)**3,k=sin(t*PI);
    for(let j=0;j<6;j++){
      const s=j%2?-1:1,a=PI*j/3;
      let p,b=a,tilt,scale;
      if(faction==='union'){
        const tile=c.tiles[j>>1];
        if(!Number.isFinite(tile?.x)||!Number.isFinite(tile?.y))continue;
        p=paint.point(tile.x,tile.y,.074);
        p.x+=s*q*.28;p.z+=s*q*(j<2?-.21:.18);
        p.y+=.64*t*(1-t);tilt=5*t;scale=.11;
      }else{
        p=pivot.clone();
        if(faction==='black_comet'){
          p.x+=sin(a)*(.21+.58*q);p.z+=cos(a)*(.24+.6*q);
          p.y+=.43+2.6*t*(1-t);tilt=6*t;scale=.136;
        }else if(faction==='astra'){
          b=a+2.7*q;const r=.58*(1-q)+.1;
          p.x+=cos(b)*r;p.z+=sin(b)*r;p.y+=.32+.51*t+.22*sin(b);
          tilt=PI*.35;scale=.139;
        }else{
          b=a+.24*q;const r=.25+.19*k;
          p.x+=cos(b)*r;p.z+=sin(b)*r;p.y+=.94-.74*q;
          tilt=(1-q)*.73;scale=.121;
        }
      }
      put(chip,p,scale*k,b,tilt,s*t*4);
      put(light,p,[.158*k,.126*k,.69*k]);
    }
    if(!--left)return;
  }
}

// Per-instance exit and entry clocks only. A return gathers into the live bay.
// On defeat the same material drops under gravity, never toward the bay.
export function transitionRelief(state,time,paint,actors,put,materials){
  const {sin,cos,PI}=Math;
  let left=4;
  for(const [u,row] of actors){
    if(!u.id||u.hidden||!row.g.visible)continue;
    const exit=row.exit,dead=exit?.name==='death',boarding=exit?.name==='retreat';
    const key=boarding&&u.recalledAt===exit.at?'astra':u.faction??state.teams?.[u.side];
    const material=materials[key];
    if(!material)continue;
    let t,bay,again=false;
    if(dead)t=(time-exit.at-.18)/.59;
    else if(boarding)t=(time-exit.at-.055)/.51;
    else{
      if(exit||!row.spawnFacing?.ground||row.spawnFacing.at!==u.entryAt||
        u.live===false||u.stepAt!=null)continue;
      t=(time-u.entryAt-(key==='monarch'?.38:.58))/.34;
    }
    if(!(t>0&&t<1))continue;
    if(boarding){
      bay=paint.bay?.(u.side);
      if(!bay)continue;
    }else if(!dead){
      again=state.captains?.some(old=>old!==u&&old.side===u.side&&old.id===u.id&&
        old.deployment<u.deployment&&old.live===false);
    }
    const [chip,light]=material,k=sin(PI*t),q=1-(1-t)**3;
    for(let j=0;j<(again?6:4);j++){
      const b=j*PI*(again?1/3:.5)+(row.g.rotation?.y||0);
      const p=(exit?row.g.position:row.spawnFacing.ground).clone();
      let r,h,spin;
      if(dead){
        r=.14+.24*q;h=.032+.42*(1-t*t)+.071*k;spin=4*t+j;
      }else if(boarding){
        p.lerp(bay,t*.51);r=.28*(1-q);h=.22+.20*k;spin=t*2;
      }else{
        r=.44-.28*q;h=.055+(again?.43:.19)*q;spin=-1.36*q;
      }
      p.x+=r*cos(b);p.z+=r*sin(b);p.y+=h;
      put(chip,p,.105*k,b,spin,t*3);
      if(!dead)put(light,p,[.141*k,.114*k,.68*k]);
    }
    if(!--left)return;
  }
}
