// Only the visible field owns an arrival. An order can be confirmed in the
// command phase, where battle seconds are stationary and entryAt is in the
// past. Each live deployment gets a single presentation clock across ready.
;globalThis.CoriumIngress=(()=>{
  const books=new WeakMap();
  const {cos,sin,PI,sqrt,min,max}=Math,rad=PI/180,TAU=2*PI;
  const height=42*Math.SQRT2*sqrt(1-(23/42)**2);
  const unitKey=u=>u.side+'/'+u.id+'/'+(u.deployment??u.serial);
  const clamp=x=>min(1,max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const craft={
    union:       {touch:.81,open:.52,end:1.14,brace:.75,sound:'boarding',cue:.53,ink:'#69dfff',hot:'#e2fbff'},
    black_comet: {touch:.76,open:.51,end:1.08,brace:.48,sound:'thrust',cue:.21,ink:'#ff7738',hot:'#fff4b4'},
    astra:       {touch:.86,open:.16,end:.89, brace:.71,sound:'resonance',cue:.24,ink:'#54ecbc',hot:'#daffda'},
    monarch:     {touch:.67,open:.64,end:1.00,brace:.58,sound:'docking',cue:.81,ink:'#f2af4e',hot:'#fff4cd'}
  };

  function travel(r,a,p){
    const f=clamp(a/r.model.touch),arc=f===1?0:sin(PI*f),smooth=ease(f);
    const angle=r.yaw*rad;
    let lean=0,ahead=0;
    p.x=r.x;p.y=r.y;p.lift=0;p.scale=1;p.roll=0;p.yaw=r.yaw;
    switch(r.faction){
      case 'union':{
        // The winch crosses a little past the mark before the boots plant.
        const brake=ease((f-.12)/.88);
        p.lift=1.47*(1-brake)+.08*arc;
        lean=-.19*arc;ahead=-.65*(1-smooth)+.10*sin(PI*f*1.8)*arc;
        p.roll=8*sin(f*TAU)*arc;
        break;
      }
      case 'black_comet':{
        const flight=.80*ease(min(1,f*1.18))+.20*smooth;
        p.x+=(r.origin.x-r.x)*(1-flight);p.y+=(r.origin.y-r.y)*(1-flight);
        p.lift=.52*(1-smooth)+.88*arc;lean=.24*arc;
        p.roll=13*sin(f*TAU-.6)*arc;
        break;
      }
      case 'astra':
        // Unfurl inside the 3D sepals, lift, then lower at full scale.
        p.scale=max(.001,ease((f-.09)/.37));
        p.lift=.34*ease(f/.52)*(1-ease((f-.52)/.48));
        p.yaw-=25*(1-ease(f/.82));
        break;
      case 'monarch':
        p.lift=2.12*(1-f**2.15);ahead=-.22*(1-smooth);
        p.roll=-5*arc;
        break;
    }
    p.x+=lean*cos(angle)+ahead*sin(angle);
    p.y+=ahead*cos(angle)-lean*sin(angle);
    return p;
  }

  function begin(view,time,air,reduced,env){
    if(env?.preview||view.matchMode==='skill-demo')return;
    let b=books.get(view);
    if(!b||view.elapsed<b.elapsed||view.round<b.round||b.stage!==view.stageId)
      books.set(view,b={units:new Map(),stage:view.stageId});
    b.elapsed=view.elapsed;b.round=view.round;
    for(const [id,r] of b.units)if(r.seen===false)b.units.delete(id);else r.seen=false;
    return function sample(u,p,origin,yaw,faction){
      if(u.hidden)return;
      const id=unitKey(u);
      let r=b.units.get(id);
      if(!r){
        const command=u.awaitLaunch===true;
        // A newly revealed public seat need not disclose a purchase cost.
        const revealed=view.matchMode==='friend'&&view.phase==='action';
        const liveDrop=Number.isFinite(u.entryAt)&&time-u.entryAt>=-.05&&time-u.entryAt<.65&&
          (revealed||Number.isFinite(u.deploymentCost)||u.waitingRound===view.round&&u.waitingRound!=null);
        if(!craft[faction]||(!command&&!liveDrop))return;
        r={model:craft[faction],faction,x:u.x,y:u.y,origin:{x:origin.x,y:origin.y},yaw,
          age:0,air,wait:0,serial:p.serial,shown:false,landed:false};
        b.units.set(id,r);
      }
      r.seen=true;
      p.ingress=-1;
      if(r.done)return r;
      // Never delay combat, and never move an actor back to its launch cell.
      if(reduced||view.winner!=null||u.stepAt!=null||u.impact||u.strike||u.windup||
        u.boardAt!=null||u.x!==r.x||u.y!==r.y||view.castQueue?.some(q=>q?.unit===u)||
        view.skillCues?.some(c=>c?.side===u.side&&c.caster===p.serial&&c.phase==='release')){
        r.done=true;
        return r;
      }
      const dt=view.pause||globalThis.document?.hidden?0:clamp(air-r.air);
      r.air=air;
      // A new GLB can finish streaming after a pointer-up. Keep the
      // fittings closed briefly while it loads. A missing asset elsewhere
      // on the board cannot strand an unrelated deployment in mid-air.
      const child=globalThis.document?.getElementById?.('corium-match')?.contentWindow;
      const loading=child?.coriumLoaded<child?.coriumExpected;
      if(loading&&r.age<.18&&r.wait<1.3)r.wait+=dt;
      else if(!child||r.shown)r.age+=dt;
      const a=r.age,m=r.model,f=clamp(a/m.touch),after=a-m.touch;
      if(after>.62){r.done=true;return r}
      if(after>.36)return r;
      // These are fractions of the original hand-authored deploy score,
      // not offsets added to individual bones. Hold the brace at contact.
      const brace=m.brace;
      p.ingress=max(.0001,brace*f+(1-brace)*ease(after/.36));
      p.shellRelease=clamp((a-m.open)/(m.end-m.open));
      travel(r,a,p);
      p.contact=p.scale*(1-.8*clamp(p.lift/.8));
      return r;
    };
  }
  function owns(view,u){return !!u&&!!books.get(view)?.units.has(unitKey(u))}
  function hud(view,u){
    const r=books.get(view)?.units.get(unitKey(u));
    if(r)return r.done?1:ease((r.age-r.model.touch-.03)/.17);
  }

  // These are projected particles only. The unit, its equipment, the
  // carrier and every moving part of the transport remain native meshes.
  function mist(g,x,y,size,color,alpha){
    if(!(size>0&&alpha>0))return;
    g.globalAlpha=alpha;
    const plume=g.createRadialGradient(x,y,0,x,y,size);
    plume.addColorStop(0,color);plume.addColorStop(1,color+'00');
    g.fillStyle=plume;g.fillRect(x-size,y-size,size*2,size*2);
  }
  function dash(g,x,y,u,v,width,color,alpha){
    g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  // Project the two nozzles from the same port/starboard pivots and
  // launch path as the native model. The trails survive an orbit change.
  function engine(e,r,x,y,side,age){
    const p=travel(r,max(0,age),{}),a=p.yaw*rad,m=r.model;
    const k=clamp((age-m.open)/(m.end-m.open));
    const open=ease(k/.68),away=ease((k-.32)/.68),size=1-ease((k-.48)/.52);
    const crane=r.faction==='union';
    const dx=side*(crane?.13+.32*open+.13*size:.28+.34*open);
    const dz=crane?-.08-.45*away-.08*size:-.10-.58*away;
    const lift=crane?.85+.76*away-.2*size:.45+.08*open+.35*away-.30*size;
    const q=e.point(p.x+cos(a)*dx+sin(a)*dz,p.y-sin(a)*dx+cos(a)*dz);
    return {x:(q.x-x)/e.scale,y:(q.y-y)/e.scale-height*(p.lift+lift)};
  }
  function thrusters(g,e,r,x,y){
    const a=r.age,{end,hot,ink}=r.model,crane=r.faction==='union';
    const intensity=(1-ease((a-end+.24)/.21))*(.88+.12*sin(a*58));
    if(intensity<=0)return;
    for(const side of [-1,1]){
      const p=engine(e,r,x,y,side,a);
      let tail=p;
      for(let i=1;i<=5;i++){
        const s=i*.2,prev=engine(e,r,x,y,side,a-s*(crane?.08:.135));
        prev.y+=s*(crane?23:15);
        dash(g,tail.x,tail.y,prev.x,prev.y,7-5*s,ink,.60*intensity*(1-s));
        if(i<3)dash(g,tail.x,tail.y,prev.x,prev.y,3.6-4*s,hot,.95*intensity);
        tail=prev;
      }
      mist(g,p.x,p.y+2,9,ink,.59*intensity);
      dash(g,p.x,p.y,p.x,p.y+2,3,hot,intensity);
    }
  }
  function petals(g,r){
    const k=clamp(r.age/.99),glow=ease(k/.3)*(1-ease((k-.63)/.37));
    for(let j=0;j<14;j++){
      const f=(j*.379+k*.7)%1,a=j*2.4+k*3.7;
      const ring=14+7*sin(PI*f);
      const x=ring*cos(a),y=-f*46+ring*.43*sin(a);
      dash(g,x,y,x-sin(a)*3,y-2.4,2,j%3?r.model.ink:r.model.hot,glow*sin(PI*f));
    }
    mist(g,0,-2,22,r.model.ink,glow*.55);
  }
  function descent(g,r,p){
    const t=clamp(r.age/r.model.touch),f=1-ease((t-.81)/.19);
    for(let j=0;j<7;j++){
      const x=sin(j*2.37)*15,y=-height*p.lift-18+cos(j*3.73)*6;
      const d=(10+15*t)*(.72+.28*sin(r.age*37+j));
      dash(g,x,y-5,x+2,y-5-d,j%2?2:1.2,j%3?'#ffe3a0':'#bb9aff',.78*f*t);
    }
  }

  function impact(g,e,r,d){
    // Dust picks up a little of the local ground colour. Use a fixed seed
    // per deployment, ballistic grit and fast horizontal dissipation.
    const dirt=['#e0c28d','#af8e76','#92b281','#9d8290'][Math.floor((e.stage-1)/5)]||'#c3ab95';
    const strength=r.faction==='monarch'?1.17:r.faction==='astra'?.77:1;
    const n=e.low?10:15,m=r.model;
    const shock=clamp(d/.33),ring=6+32*(1-(1-shock)**3)*strength;
    g.globalAlpha=.8*(1-shock)**2;g.strokeStyle=m.hot;g.lineWidth=2.6-2*shock;
    g.beginPath();g.ellipse(0,0,ring,ring*.54,0,0,PI);g.stroke();
    mist(g,0,-3,25,m.ink,.68*(1-shock)**3);
    for(let j=0;j<n;j++){
      const a=j*2.4+r.serial*.317;
      const t=clamp(d/(.4+.21*(.5+.5*sin(j*3.79))));
      const radius=(6+(1-(1-t)**3)*(18+8*sin(j*7.2))*strength);
      const x=cos(a)*radius,y=sin(a)*radius*.55,fade=(1-t)**1.7;
      if(!(j%2))mist(g,x,y-7*t,7+10*t,dirt,.72*fade);
      const lift=(9+3*cos(j*8.3))*4*t*(1-t);
      dash(g,x,y-lift,x+cos(a)*3,y-lift+2*t-1,j%3?1.5:2.3,j%4?m.hot:m.ink,fade);
    }
  }

  function draw(g,e,view,i){
    const book=books.get(view);
    if(!book?.units.size||e.reduced)return;
    for(const u of view.captains){
      const r=book.units.get(unitKey(u));
      if(!r||r.done||!u.live||u.hidden||!r.seen)continue;
      const p=i.poses.find(p=>p.member===-1&&p.serial===r.serial&&p.side===u.side&&p.id===u.id);
      if(!p)continue;
      r.shown=true;
      const mark=p.slotX||p.slotY?{...r,x:r.x+p.slotX,y:r.y+p.slotY}:r;
      const {x,y}=e.point(mark.x,mark.y),d=r.age-r.model.touch;
      if(d>=0&&!r.landed){
        r.landed=true;
        if(typeof audio==='function')audio('landing',u);
      }
      if(r.age>=r.model.cue&&!r.sounded){
        r.sounded=true;
        if(typeof audio==='function')audio(r.model.sound,u);
      }
      g.save();
      g.translate(x,y);g.scale(e.scale,e.scale);
      g.lineCap='round';
      if(d<0){
        const weight=ease(1+d/r.model.touch);
        g.globalAlpha=.10+.27*weight;g.fillStyle='#25252d';
        g.beginPath();g.ellipse(0,0,16-5*weight,8-2*weight,0,0,TAU);g.fill();
        if(r.faction==='monarch')descent(g,r,p);
      }
      if(r.faction==='union'||r.faction==='black_comet')thrusters(g,e,mark,x,y);
      else if(r.faction==='astra')petals(g,r);
      if(d>=0)impact(g,e,r,d);
      g.restore();
    }
  }
  return {begin,owns,hud,draw};
})();
