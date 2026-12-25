// The muzzle snapshots, projectors and point pool all belong to this draw.
// Weight, width, side velocity, apex velocity, tumble speed, light.
export const chambers={
  U04:[.90,.17,.45,.67,12,'sunburst'],U09:[1.20,.24,.54,.72,8,'ivoryFlash'],
  U10:[1.07,.22,.49,.61,10,'sunburst'],U12:[1.15,.21,.51,.81,9,'ivoryFlash'],
  U13:[.84,.16,.41,.66,13,'sunburst'],U14:[1.09,.24,.56,.59,11,'sunburst'],
  U17:[.96,.19,.46,.74,11,'frost'],B09:[1.24,.25,.56,.74,9,'gilt'],
  B10:[.79,.15,.40,.76,14,'sunburst'],B19:[.88,.18,.48,.69,12,'gilt'],
  M13:[.83,.17,.45,.6,13,'gilt']
};

export function firearm(style,start,fit,step,count,ax,az,age,paint,put){
  const {hand,kind,family}=fit;
  const mount=family==='mount',aim=kind==='aim';
  const light=style?.[5]??(mount?'sunburst':'frost');
  const width=style?.[1]??(mount?.29:.18);
  const shift=(forward,side,up)=>{
    const p=start.clone();
    p.x+=ax*forward-az*side;p.y+=up;p.z+=az*forward+ax*side;return p;
  };
  // One low-opacity plume over a burst. The sub-shot clock drives the
  // individual ports, not the preview FPS or an extra combat event.
  put('veil',shift(.04+.20*age,hand*.033*age,.026+.22*age),
    [width*(.45+.99*age),.06+.092*age,(mount?.54:.34)*(1-age)]);
  for(let j=0;j<count;j++){
    const delay=j*step;
    if(delay>=1||delay>age)break;
    const t=(age-delay)/(1-delay);
    const flash=1-t/(mount?.36:aim?.27:count===1?.24:.19);
    if(flash>0){
      const widthNow=width*(.7+.3*flash);
      put(light,shift(.045,0,0),[widthNow,widthNow*(aim?.49:.84),.78*flash]);
      if(aim||mount){
        put('ivoryFlash',shift(.07+.12*(1-flash),0,0),[widthNow*.65,.076,.66*flash]);
      }else if(style){
        for(const k of [-1,1])put(light,shift(.037,.083*k,.056*k*hand),
          [.072,.047,.44*flash]);
      }
    }
    if(!style)continue; // Energy emitters and carrier mounts have no brass.
    const [weight,,speed,up,spin]=style;
    const side=hand*(.04+(speed-.046*j)*t),back=.137+(.088+.023*j)*t;
    const q=shift(-back,side,0);
    const floor=paint.point(q.x+3.5,q.z+3.5,.029).y;
    const gravity=1.53,drop=Math.max(0,q.y-floor);
    const landing=(up+Math.sqrt(up*up+4*gravity*drop))/(2*gravity);
    const since=t-landing;
    // Analytic first ground contact and a single short, damped bounce.
    q.y=since<=0?Math.max(floor,q.y+up*t-gravity*t*t):
      floor+Math.max(0,since*(.33-gravity*since));
    const widthCase=weight*Math.min(1,Math.max(0,(1-t)/.21));
    const turn=Math.min(t,landing+.16)*spin;
    put('spentBrass',q,widthCase,Math.atan2(ax,az)+.33*j,1.05+turn,hand*(.42+.61*turn));
    if(t>.14&&t<.53)put('gilt',q,[.085,.058,.51*Math.sin(Math.PI*(t-.14)/.39)]);
  }
}

// The leading boot, not the model origin, drives grit away from a confirmed
// close strike. No impact fragments for a miss, evasion or intercepted attack.
export function bootScatter(actors,time,paint,put){
  let left=3;
  for(const [u,row] of actors){
    const hit=u.strike;
    if(!u.id||!hit?.melee||!(hit.result==='hit'||hit.result==='predicted')||
      u.hidden||u.live===false||row.exit||!row.g.visible||hit.at<(u.entryAt??0))continue;
    const t=(time-hit.at)/.26;
    if(!(t>=0&&t<1))continue;
    const dx=hit.tx-hit.sx,dz=hit.ty-hit.sy,r=Math.hypot(dx,dz);
    if(!(r>0&&Number.isFinite(r)))continue;
    const kind=row.g.userData?.unitArt?.motionPolish?.delivery;
    if(!kind)continue;
    const heavy=kind==='slam'||kind==='shield',sweep=kind==='sweep';
    const p=paint.point(hit.sx,hit.sy,.048);
    const k=1-t,drift=t*(2-t),sign=hit.take%2?-1:1;
    for(const side of [-1,1]){
      const lateral=side*(.16+drift*(heavy?.27:.15))+(sweep?sign*.14*drift:0);
      const back=.09-(heavy?.33:.24)*drift;
      const q=p.clone();
      q.x+=(dx*back-dz*lateral)/r;q.z+=(dz*back+dx*lateral)/r;
      q.y+=.061*drift;
      put('veil',q,[(heavy?.23:.15)*(.69+drift),.083+.074*t,.53*k]);
      q.y+=Math.sin(t*Math.PI)*(heavy?.15:.073);
      put('rock',q,(heavy?.061:.044)*k,side*t*4,sign*t*6);
    }
    if(!--left)break;
  }
}

// Finish the regular hit flash with a short camera-facing cut. Reuse the
// existing quiet engraving when motion or particles are disabled.
export function contactMarks(state,time,paint,tints){
  if(!paint.ribbon?.face||!paint.ribbon.extra||paint.low)return;
  let left=3;
  for(const [u,receipt] of state.damageCues||[]){
    if(!u.id||u.hidden||!(receipt.amount>0||receipt.sacrifice>0))continue;
    const age=time-receipt.at;
    if(!(age>=.045&&age<.30))continue;
    const x=receipt.x??u.x,z=receipt.y??u.y;
    if(!Number.isFinite(x)||!Number.isFinite(z))continue;
    const parts=receipt.contacts?Object.values(receipt.contacts):u.impact?.at===receipt.at?[u.impact]:[];
    for(const part of parts){
      const key=part.result;
      if(key!=='graze'&&key!=='intercept'&&key!=='hit')continue;
      const t=(age-.045)/.255,q=1-(1-t)**3;
      const root=paint.point(x,z,.53);
      const bearing=Math.atan2((part.sx??x)-x,(part.sy??z+1)-z);
      root.x+=.25*Math.sin(bearing);root.z+=.25*Math.cos(bearing);
      const line=(x,y,u,v,width=.055)=>paint.ribbon.extra(
        f=>paint.ribbon.face(root,x+(u-x)*f,y+(v-y)*f,.38),width,tints[key],.89*(1-t*t));
      if(key==='intercept'){
        for(const s of [-1,1])line(0,-.13+.07*q,s*.21,.095+.07*q,.073);
      }else if(key==='graze'){
        const slide=(q-.5)*.19;
        line(-.21+slide,-.108,.21+slide,.115,.043);
      }else{
        const d=.11+.082*q;
        for(const s of [-1,1])line(-d,s*d,d,-s*d);
      }
      if(!--left)return;
    }
  }
}
