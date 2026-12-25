// Local space within the existing 112-instance hull effects batch. Spend
// spare slots only after both sides' damage and sinking have been drawn.
export function hullWake(house,points,phase,delta,sunk,block){
  if(!(phase>0&&phase<1))return;
  const {sin,cos,PI}=Math,dir=Math.sign(delta)||1;
  const comet=house==='black_comet',leaf=house==='astra',royal=house==='monarch';
  const glow=comet?0xff8e47:leaf?0x96f8af:royal?0xffcb66:0x89e6ff;
  if(!sunk){
    // Acceleration leaves a broken pair of light trails at the stern.
    // In the brake interval the rails split outward and roll off the sides.
    const power=sin(PI*phase),brake=Math.max(0,(phase-.63)/.37);
    const spread=leaf?.83:royal?.53:comet?.44:.59;
    const z0=leaf?1.06:royal?1.14:comet?1.26:1.42;
    for(const s of [-1,1])for(let j=0;j<4;j++){
      const t=(phase*(comet?3.6:leaf?1.67:2.7)+j*.25)%1;
      const w=.098*power*sin(PI*t);
      const spin=leaf?PI*2*t:0;
      const x=s*(spread+t*(.10+.31*brake))+dir*t*power*.13;
      const y=-.13-.16*brake+(leaf?.114*sin(spin*2):royal?.083*(j%2):0);
      const z=-dir*(z0+t*(comet?.81:.60));
      block(x,y,z,w*(royal?1.8:1),w*.79,w*(leaf?1.64:2.68),glow,s*brake*.65,spin,1.72);
    }
    return;
  }
  // Vent, then separation. Hot metal falls in a short parabola. Tree
  // fragments flutter, mechanical petals lock, exhaust vents longitudinally.
  const anchor=points[2],start=comet?.24:leaf?.08:royal?.41:.17;
  const q=(phase-start)/(1-start);
  if(!(q>0&&q<1))return;
  for(let j=0;j<10;j++){
    const t=(q-(j%3)*.061)/(1-(j%3)*.061);
    if(!(t>0&&t<1))continue;
    const a=PI*.2*j+(leaf?t*1.21:0);
    const r=.17+(royal?.79:1.04)*t*(2-t);
    const h=leaf?.91:comet?.72:royal?.48:.64;
    const x=anchor[0]+r*cos(a),z=anchor[2]+r*(comet?.91:1.34)*sin(a);
    const y=anchor[1]+.14+h*4*t*(1-t)-t*.25;
    const scale=.104*sin(t*PI)**.62;
    block(x,y,z,scale*(royal?1.53:.94),scale*(leaf?.27:.6),scale*(leaf?1.9:1.25),
      t<.4||j%2?glow:0x635b63,a,royal?.28:leaf?9*t:5*t,t<.36?2.03:1.17);
  }
}

// Spatialise existing licensed tails independently of the dry transient.
// Same voice, same mixer, same cancellation, no second sound event.
export function roomResponse(kind,sp,density,tail,bank){
  if(!sp.world||!Number.isFinite(sp.distance)||!Number.isFinite(sp.pan))return;
  const arm=kind.startsWith('weapon/')||kind.startsWith('guard/');
  const hit=kind.startsWith('receive/'),command=kind.startsWith('ultimate/');
  if(!arm&&!hit&&!command&&!kind.startsWith('fall/')&&!kind.startsWith('return/')&&
    !kind.startsWith('cin/'))return;
  const depth=Math.min(1,sp.distance/1.55),load=Math.min(1,Math.max(0,density));
  if(tail){
    const width=hit?.84:command?.43:arm?.66:.78;
    tail.pan=sp.pan*(width-.17*depth);
    tail.level*=(1-.26*depth)*(1-load*(command?.14:.36));
    tail.delay+=Math.round((command?19:12)*depth);
  }
  // Very near, sparse engagements get a separate mechanical action or
  // material release. Never schedule distant or congested extra layers.
  if(!bank||depth>=.77||load>=.36)return;
  let sprite,rate,delay;
  switch(kind){
    case 'weapon/rifle':case 'weapon/scope':[sprite,rate,delay]=['bolt',1.21,126];break;
    case 'weapon/auto':case 'weapon/optic':[sprite,rate,delay]=['lock',1.35,144];break;
    case 'weapon/cannon':[sprite,rate,delay]=['bolt',.81,156];break;
    case 'weapon/hammer':[sprite,rate,delay]=['edge',.76,84];break;
    case 'weapon/bow':[sprite,rate,delay]=['gust',1.21,52];break;
    case 'receive/intercept':[sprite,rate,delay]=['lock',1.14,61];break;
    case 'ultimate/impact':[sprite,rate,delay]=['gust',.76,153];break;
    default:return;
  }
  return {howl:bank,sprite,speed:rate,delay:delay+Math.round(depth*17),
    level:(command?.098:.061)*(1-depth*.71)*(1-load),pan:sp.pan*.47,optional:true};
}
