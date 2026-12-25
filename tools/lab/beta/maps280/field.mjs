// The existing light-space projection also drives the actor silhouettes on the
// ground. Aim both from the same seasonal sun and preserve the depth budget.
export function districtSun(stage){
  const region=Math.max(0,Math.min(3,Math.floor((stage-1)/5)));
  const shift=[-.7,.35,0,.64,-.26][(stage-1)%5]||0;
  const [y,z,gain]=[[9.95,2.12,.83],[8.83,-.84,.91],[11.42,3.65,.72],[9.16,-2.76,.86]][region];
  return {x:-11.5,y:y+shift,z:z+.47*shift,gain};
}

// One trace per resolved public event. The warning queue and pre-impact
// animation do not imply new debris. Reuse the renderer's bounded trace pool.
export function recordFalls(state,logical,seen,add){
  for(const c of state.environment?.cues||[]){
    if(seen.has(c)||!(c.type==='fall'||c.type==='break'))continue;
    const at=c.at+(c.type==='fall'?.74:0);
    if(!(at<=logical))continue;
    add('talus',c,at,{broken:c.type==='break'});
    seen.add(c);
  }
}

// Terrain-conforming fragments use the existing ground buffer. Air shares
// the existing effect budget. The leading edge of each skid faces the hit.
export function mineralScar(mark,round,t,region,stain,lift,air){
  const {kind,x,y,seed}=mark;
  const fade=[1,.58,.23][round-mark.round]||0;
  const elapsed=t-(mark.contactAt??mark.at);
  if(!fade||elapsed<0)return;
  if(kind==='talus'){
    for(let j=0;j<9;j++){
      const a=seed+j*2.4,d=.21+.202*Math.abs(Math.cos(j*1.86));
      const u=x+d*Math.cos(a),v=y+d*Math.sin(a);
      stain(u,v,.062,.035,a,0x502e36,.47*fade);
      stain(u-.013,v-.011,.031,.02,a,j%2?0xe19154:0xa96149,.71*fade);
      if(air&&elapsed<.69&&j%2===0){
        const f=elapsed/.69,r=.063+.116*f;
        lift(u+.11*f,v+.04*f,.075+.254*f,r,r*.57,0xe4a372,.52*(1-f),a);
      }
    }
    return;
  }
  if(kind!=='wear')return;
  const hue=[0xebc384,0xc37847,0x89a773,0xc57d61][region];
  const scale=.7+mark.count*.1;
  for(let j=0;j<mark.count;j++){
    const a=(mark.bearing??seed)+.39*Math.sin(seed+j*1.17);
    const dx=Math.cos(a),dy=Math.sin(a),distance=.21+.039*j;
    const u=x+dx*distance-dy*.123*Math.sin(j*2.4);
    const v=y+dy*distance+dx*.123*Math.sin(j*2.4);
    stain(u,v,.077*scale,.034*scale,a,0x282431,fade*.62);
    stain(u+.086*dx,v+.086*dy,.033,.02,a,hue,.57*fade);
    if(air&&j===0&&elapsed<.33){
      const q=elapsed/.33;
      lift(u+.17*q*dx,v+.17*q*dy,.027+.164*Math.sin(q*Math.PI),.037,.023,hue,.86*(1-q),4*q+a);
    }
  }
}

// The ambient layer runs last. Wind, silhouettes, footsteps and resolved
// impacts get first use of the particle pool, including during battle.
export function marginWeather(region,stage,t,wind,fleck){
  const {sin,cos,PI}=Math;
  const fract=x=>x-Math.floor(x);
  for(let j=0;j<16;j++){
    const phase=j*.618+stage*.37,q=fract(t*(.23+.052*sin(j))+phase);
    const drift=.42*(q-.5)*wind.power;
    const a=(j%4)*PI*.5,d=4.62+.79*fract(phase*7.12);
    const u=(j%2?1:-1)*(2.69+1.253*fract(j*.789+stage*.23));
    const x=d*cos(a)-u*sin(a)+drift,z=d*sin(a)+u*cos(a)+drift*.46;
    const alpha=sin(PI*q)*(.46+wind.power*.38);
    if(region===0){
      fleck(x,-.85+.38*sin(PI*q),z,.021,.064,0xccf6ef,alpha*.85,.83+.21*q);
    }else if(region===1){
      const r=.057+.113*q;
      fleck(x,.14+.246*q,z,r,r*.48,0xf2a771,alpha*.47,.22+.16*sin(phase));
    }else if(region===2){
      fleck(x,.52+.237*sin(2*PI*q),z,.045,.024,j%3?0x9ce3ce:0xddabef,alpha,phase+3*q);
    }else{
      fleck(x,.133+.58*q,z,.021,.043,j%3?0xff9952:0xffcf76,alpha,.34*sin(phase+t));
    }
  }
}

// The hull effect is a short-lived disturbance under the actual carrier.
// Mine dust uses the confirmed chip and the immutable mine coordinates.
export function activityWeather(i,s,t,region,stain,lift,wind){
  const {sin,cos,PI}=Math;
  const color=[0xe5c08e,0xe5915e,0x80c78c,0xfa9754][region];
  for(let side=0;side<2;side++){
    const ship=i.ships[side];
    if(!ship?.g?.visible||!(s.carrierHP?.[side]>0))continue;
    const thrust=ship.visual?.flight?.thrust||ship.thrust||0;
    const age=t-(s.hullHits?.[side]?.at??-100);
    const pulse=age>=0&&age<.56?1-age/.56:0;
    const power=Math.min(1,thrust+pulse*.76);
    if(!(power>.08))continue;
    const p=ship.g.position;
    for(let j=0;j<5;j++){
      const q=(t*1.69+.41*j)%1,d=.48+q*.45,a=2.4*j+side;
      const x=p.x+3.5+cos(a)*d,y=p.z+3.5+sin(a)*d;
      // The coastal sea plane is lower than a cell. Skip off-field samples.
      if(x<-.46||y<-.46||x>7.46||y>7.46)continue;
      lift(x,y,.07+.19*q,.084,.043,color,power*.65*sin(q*PI),a+.25);
    }
  }
  for(const u of s.troops||[]){
    const age=t-u.chippedAt,tile=s.mines?.[u.mine];
    if(!(u.hp>0&&age>=.19&&age<.88&&tile)||u.hidden)continue;
    const q=(age-.19)/.69;
    const start=Math.atan2(u.y-tile[1],u.x-tile[0]);
    for(let j=0;j<3;j++){
      const a=start+(j-1)*.46,d=.22+.183*q;
      const x=tile[0]+d*cos(a),y=tile[1]+d*sin(a);
      stain(x,y,.051,.021,a,j===1?0xe2bbff:color,.53*(1-q));
      lift(x+q*.086*wind.x,y+q*.086*wind.z,.037+.097*sin(q*PI),.035,.021,
        j===1?0xd8a1ef:color,.65*(1-q),a+q*3);
    }
  }
}
