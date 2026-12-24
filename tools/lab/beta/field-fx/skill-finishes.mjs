// Last pass over the same depth-tested ribbon batch as the weapons. No
// objects are attached to the scene, and nothing persists across snapshots.
export function skillFinishPass(i,s,time,paint){
  const cues=s.skillCues,orders=s.ultimateCues;
  if((!cues?.length&&!orders?.length)||!paint.particles||paint.low||paint.reduced||
      !paint.ribbon||i.used>=196||!Number.isFinite(time))return;
  const {point,ribbon,spark}=paint;
  const {sin,cos,PI}=Math,tau=2*PI,ice=0x61ceff,fire=0xff8535,leaf=0x67ffc2,gold=0xffcb66;
  const sat=x=>Math.min(1,Math.max(0,x)),ease=x=>1-(1-sat(x))**3;
  const fade=x=>x<=0||x>=1?0:Math.min(1,x*9)*(1-x*x)**2;
  const xy=v=>Number.isFinite(v?.x)&&Number.isFinite(v?.y);
  const axis=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
  const offset=(p,a,d,h=0,w=0)=>{
    const r=p.clone();
    r.x+=cos(a)*d-sin(a)*w;r.z+=sin(a)*d+cos(a)*w;r.y+=h;
    return r;
  };
  const arc=(a,b,t,lift)=>{
    const p=a.clone().lerp(b,t);p.y+=4*lift*t*(1-t);return p;
  };
  // This runs after the original warnings, hits, and all critical strips.
  // No more than 16 extra strips in one batch and four existing pool slots.
  let left=16,tips=Math.min(4,196-i.used);
  function stroke(path,width,hue,power,core=.67){
    if(left<=0||!(power>.025&&width>.001))return;
    left--;ribbon(path,width,hue,Math.min(.96,power),core);
  }
  function tip(p,hue,size,power){
    if(tips<=0||!(power>.04)||!spark)return;
    tips--;spark(p,hue,size,power);
  }
  function tracks(p,a,t,hue,radius=.51,skew=0){
    // Opposing open arcs. Their gap leaves the central aim mark visible.
    if(!(t>0&&t<1))return;
    const q=ease(t),k=fade(t);
    for(let n=0;n<2;n++){
      const start=a+n*PI-.98+skew*q;
      stroke(f=>offset(p,start+1.94*f,radius*(.46+.54*q),.025+.07*(1-q)*sin(PI*f)),
        .031+.036*(1-t),hue,.86*k);
    }
  }
  function thread(a,b,t,hue,lift,width=.047){
    if(!(t>0&&t<1))return;
    const head=sat(1.43*t),tail=sat(1.43*t-.43),k=sin(PI*t);
    stroke(f=>arc(a,b,tail+(head-tail)*f,lift),width,hue,k);
  }
  function scatter(p,a,t,hue,count,size){
    // Wide base, short hot tips, ballistic falloff. Vary the parabolas
    // deterministically, including on paused frames and network snapshots.
    if(!(t>0&&t<1))return;
    for(let j=0;j<count&&left;j++){
      const angle=a+j*tau/count,h=(.19+.092*(j%3))*size;
      stroke(f=>{
        const v=t*(.69+.31*f);
        return offset(p,angle,(.13+.54*v)*size,.026+4*h*v*(1-v));
      },.036+.022*(1-t),j%2?0xffdc8f:hue,fade(t));
    }
  }
  function bloom(p,a,t,hue,count=3){
    if(!(t>0&&t<1))return;
    const q=ease(t);
    for(let n=0;n<count&&left;n++){
      const d=a+n*tau/count;
      stroke(f=>offset(p,d+.91*f+.7*q,.08+(.18+.16*q)*sin(f*PI),.04+(.36+.28*q)*f),
        .055,hue,.86*fade(t),.47);
    }
  }
  function flash(p,a,t,hue,weight=1){
    if(!(t>0&&t<1))return;
    const q=ease(t),power=fade(t);
    for(const sign of [-1,1]){
      stroke(f=>offset(p,a,(f-.51)*(.38+.54*q),.3+(.5-f)*.42*sign,.11*sign*sin(f*PI)),
        .069*weight,hue,power);
    }
    tip(offset(p,a,0,.31),hue,.097*weight,power);
  }
  function living(c){
    if(c.caster==null)return null;
    const owner=s.captains?.find(u=>u.live&&u.side===c.side&&u.deployment===c.caster);
    const row=owner&&i.actorsByUnit?.get(owner);
    return row?.g?.visible&&!row.exit?row.g:null;
  }
  // Keep the existing ship, shell and crown animation in charge of timing.
  // Each finisher has a different silhouette, even without colour.
  for(const c of orders||[]){
    const age=time-c.at;
    if(!(age>=0&&age<2.8)||!xy(c)||!left)continue;
    if(c.faction==='union'&&c.tiles?.length===3&&c.tiles.every(xy)){
      const [front,l,r]=c.tiles;
      const a=Math.atan2(front.y-(l.y+r.y)/2,front.x-(l.x+r.x)/2);
      const origin=point(front.x,front.y,.032);
      if(age<2){
        // Two condensation streaks track the actual bomber pass.
        const fly=(age-.91)/1.23;
        if(fly>0&&fly<1){
          for(const sign of [-1,1])stroke(f=>{
            const v=Math.max(0,fly-(1-f)*.26);
            return offset(origin,a,(v-.55)*6-.32,1.24+.19*cos(PI*v),sign*(.26+.11*(1-f)));
          },.063,ice,.75*sin(PI*fly),.4);
        }
        for(let n=0;n<3;n++){
          const p=c.tiles[n],t=(age-1.47-.039*n)/(.53-.039*n);
          if(t>0&&t<1){
            const from=offset(origin,a,-.27+n*.08,1.32),to=point(p.x,p.y,.032);
            stroke(f=>arc(from,to,t*(.7+.3*f),.15),.052,0xffb057,.9*sin(t*PI));
          }
        }
      }else for(const cell of c.tiles){
        // Stay on the three designated cells, even if the targets moved.
        const p=point(cell.x,cell.y,.061),t=(age-2)/.68;
        tracks(p,a,t,fire,.63);
        scatter(p,a+.2,t,fire,3,.91);
      }
    }else if(c.faction==='black_comet'&&age<1.28){
      const hull=paint.hull?.(1-c.side);
      const at=hull?offset(hull,0,0,.39).lerp(point(3.5,3.5,.54),.38):
        point(c.bank?.x??c.x,c.bank?.y??c.y,.89);
      const lock=sat(age/.37);
      if(lock<1)for(const sign of [-1,1]){
        stroke(f=>offset(at,.53,sign*(.96-.68*lock),(.5-f)*.53,.12*sin(PI*f)),
          .064,fire,.84*sin(PI*lock));
      }
      flash(at,.53,(age-.34)/.36,0xffc25c,1.36);
      scatter(at,1.17,(age-.37)/.84,fire,6,1.2);
    }else if(c.faction==='astra'&&age<1.24){
      const root=point(c.x,c.y,.055);
      bloom(root,.23,age/.9,leaf,4);
      // One return gate at the receiving carrier. The original individual
      // leaves still show which positions were recalled.
      const dock=paint.hull?.(1-c.side);
      if(dock&&c.tiles?.length){
        const v=(age-.58)/.65;
        if(v>0&&v<1){
          const at=offset(dock,0,0,.49);
          for(const d of [-1,1])stroke(f=>offset(at,d*f*PI,.13+.56*(1-v),.42*sin(f*PI)*d),
            .064,leaf,sin(PI*v));
        }
      }
    }else if(c.faction==='monarch'&&age<1.19){
      const model=living(c);
      if(!model)continue;
      const base=model.position,yaw=PI/2-model.rotation.y;
      const q=sat(age/.495);
      if(q<1)for(const d of [-1,1]){
        stroke(f=>offset(base,yaw+d*(.4+1.6*f),.48-.24*q,.065+.91*f*q),
          .052,gold,sin(q*PI));
      }
      tracks(base,yaw,(age-.45)/.68,gold,.62,.26);
      const glow=fade((age-.46)/.41);
      if(glow)tip(offset(base,yaw,0,1.02),gold,.12,glow);
    }
  }
  function skill(c){
    const id=c.id,age=time-c.at,hit=c.phase==='impact';
    if(!(age>=0&&age<.8)||!xy(c)||typeof id!=='string'||paint.crowding?.get(c)>.46)return;
    if(!hit&&c.side&&(id==='SB02'||id==='FA05'||c.effect==='trap'||c.effect==='snare'))return;
    const hue=id[1]==='U'?ice:id[1]==='B'?fire:id[1]==='A'?leaf:id[1]==='M'?gold:
      id==='C08'?0xff6e45:c.side?0xffa578:0x9deaff;
    // A queued cast can be cancelled. An instant cast has no wind-up and
    // must not play the same animation twice on its release tick.
    if(c.phase==='cast'){
      const pending=s.castQueue?.find(v=>v.id===id&&v.at>time&&v.unit?.side===c.side&&
        v.unit.live&&v.unit.deployment===c.caster);
      if(!pending)return;
      const src=living(c)?.position||(xy(c.src)&&point(c.src.x,c.src.y,.05));
      if(!src)return;
      const q=age/(pending.at-c.at),yaw=.31+q*.72;
      for(const sign of [-1,1])stroke(f=>offset(src,yaw+sign*(.3+f*1.64),
        .24+.22*(1-q),.12+.29*q*f),.042,hue,.77*sin(PI*q));
      return;
    }
    if(!hit&&c.phase!=='release')return;
    const b=point(c.x,c.y,.06),src=xy(c.src)?point(c.src.x,c.src.y,.06):b;
    const a=axis(src,b),top=offset(b,a,0,.34),hand=offset(src,a,0,.43);
    if(hit){
      // The impact carries the resolved position, especially for a moving fuse.
      switch(id){
        case 'SU01':tracks(b,0,age/.56,ice,.78);scatter(b,.78,age/.42,ice,4,1.06);break;
        case 'FU05':flash(b,0,age/.33,ice,1.3);break;
        case 'FB02':scatter(b,.4,age/.48,fire,5,1.12);break;
        case 'FB05':scatter(b,a,age/.6,fire,4,.86);tracks(b,a,age/.47,gold,.62);break;
        case 'SB02':scatter(b,a,age/.33,fire,3,.74);break;
        case 'FA01':bloom(b,0,age/.61,leaf);break;
        case 'FA05':bloom(b,a,age/.37,leaf,4);break;
        case 'SM01':if(c.riposte)flash(b,a,(age-.162)/.24,c.inherited?0xfff2ce:gold);break;
        case 'SM02':
          for(let n=0;n<3;n++)tracks(b,a+n*.63,(age-.097*n)/.53,gold,.48+.19*n);
          break;
      }
      return;
    }
    switch(id){
      case 'C01':case 'FM04':
        flash(b,a,age/.29,hue,id==='C01'?1.28:.89);
        tracks(b,a,(age-.046)/.37,hue,.49,id==='FM04'?.91:0);
        break;
      case 'C03':case 'C04':case 'C09':case 'FU04':case 'FB01':case 'FB03':
      case 'SU02':case 'SA02':case 'FM02':case 'FM05':{
        const pushed=id==='C04'||id==='FB01'||id==='FU04'||id==='SU02';
        const from=pushed?b:src;
        const dest=xy(c.landing)?c.landing:pushed?c.arrival:c;
        if(!xy(dest))break;
        const to=point(dest.x,dest.y,.06),yaw=axis(from,to);
        const dodge=id==='C09',swap=id==='SA02',span=dodge?.19:.28;
        const t=sat(age/span),q=t<.09?t*t/.1638:t>.91?1-(1-t)**2/.1638:(t-.045)/.91;
        // Follow the recorded displacement; do not chase a subsequent move.
        if(q>0&&q<1)for(const d of [-1,1]){
          const bank=swap?d*.456:id==='FB03'?.173:id==='FM05'?.078:0;
          stroke(f=>{
            const v=q*(.24+.76*f),at=swap&&d<0?arc(to,from,v,.12):arc(from,to,v,dodge?.04:.1);
            return offset(at,yaw,0,.035+.14*f,d*(dodge?.102:.14)+bank*sin(PI*v));
          },dodge?.031:.049,hue,.78*sin(PI*q));
        }
        tracks(to,yaw,(age-span+.044)/.27,hue,dodge?.33:.43);
        if(swap)tracks(src,yaw,(age-span+.044)/.27,gold,.39);
        // Follow-ups use the additional points written by the resolver.
        if(id==='FM02'&&xy(c.link))flash(point(c.link.x,c.link.y,.06),a,(age-.23)/.26,gold);
        if(id==='FB01'&&c.snag)scatter(to,yaw,(age-.25)/.32,fire,3,.68);
        if(swap&&c.bloom>0)bloom(src,a,(age-.232)/.43,leaf);
        break;
      }
      case 'C05':case 'FU01':{
        const q=ease(age/.28);
        for(let n=0;n<3;n++){
          const d=a+n*tau/3;
          stroke(f=>offset(b,d,.65-.39*q+.17*f,id==='C05'?.53*(1-f):.04),.044,hue,fade(age/.48));
        }
        break;
      }
      case 'C07':case 'FU02':case 'SM01':case 'FA02':case 'FM01':{
        const v=age/.57,r=id==='FU02'?.67:id==='FA02'?.27:.39;
        for(const d of [-1,1])stroke(f=>offset(b,a+d*(.22+2.62*f),r,
          .026+ease(v)*sin(f*PI)*(id==='FM01'?.76:.46)),.047,hue,fade(v));
        break;
      }
      case 'SB01':case 'C08':{
        const q=ease(age/.48);
        for(const d of [-1,1])stroke(f=>offset(b,a+d*(.43+1.2*f),.38-.21*f,
          .04+f*q*(id==='SB01'?.54:.89)),.067,hue,fade(age/.52));
        break;
      }
      case 'FU03':
        thread(hand,top,age/.182,ice,.029);
        if(xy(c.partner))thread(point(c.partner.x,c.partner.y,.5),top,age/.19,ice,.036);
        if(xy(c.link))tracks(point(c.link.x,c.link.y,.06),a,(age-.162)/.36,ice,.39);
        break;
      case 'FA03':bloom(b,a,age/.62,leaf);break;
      case 'FA04':
        for(const target of c.links||[])if(xy(target)&&left)thread(hand,point(target.x,target.y,.33),age/.51,leaf,.35);
        break;
      case 'SA01':case 'FB04':
        flash(b,a,age/.31,hue,.77);
        if(id==='SA01'||c.salvage>0)thread(top,hand,(age-.11)/.41,hue,.24,.058);
        break;
      case 'FM03':thread(hand,top,age/.36,gold,.42);tracks(b,a,(age-.19)/.38,gold,.44,.76);break;
      case 'FB02':case 'FU05':case 'FB05':case 'FA01':case 'SB02':case 'FA05':
        // A flag for arming, not a second explosion. In particular, never
        // draw a persistent line to the old cell of an attached fuse.
        tracks(b,a,age/.34,hue,.31,-.59);
        break;
      case 'SU01':case 'SM02':tracks(b,a,age/.55,hue,.64,.78);break;
    }
  }
  // Prefer a delayed impact or confirmed chain over ordinary launches.
  for(let priority=1;priority>=0&&left;priority--){
    for(let j=(cues?.length||0)-1;j>=0&&left;j--){
      const c=cues[j];
      if(+(c.phase==='impact'||!!c.link||!!c.bloom||!!c.snag)===priority)skill(c);
    }
  }
}
export function skillFinishes(s,one){
  const hook='    if(!showcase)impactStrokes(i,current,time,paint);';
  const head='function impactStrokes(i,s,time,paint){';
  s=one(s,head,skillFinishPass.toString()+'\n'+head);
  return one(s,hook,hook+'\n    if(!showcase)skillFinishPass(i,current,time,paint);');
}
