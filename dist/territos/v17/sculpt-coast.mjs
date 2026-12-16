// The lantern sits on the northeast stack. Across the island, prevailing
// offshore winds have trained the pines into flat, asymmetric crowns.
const {sin,cos,PI}=Math,turn=2*PI;
export function coast(s){
  const {tri,quad,beam,rand,corner}=s;
  // Dark wet sandstone below a crumbly, wind-scoured cap. Use the same
  // broken outline through the section to carry cracks across the strata.
  function crag(x,z,y,w,d){
    const points=Array.from({length:8},(_,j)=>{
      const a=j*PI/4+.15,r=.77+.21*rand();
      return [w*r*cos(a),d*r*sin(a),rand()-.5,.82+.31*rand()];
    });
    let last;
    for(const [h,scale,color] of [[-1.12,1.07],[-.72,1,0x354952],[-.39,.91,0x5c5447],
        [y-.13,.83,0x937052],[y-.115,.91,0xdebd8a],[y-.04,.89,0xb59066],[y,.7,0xd8b783]]){
      const row=points.map(([u,v,t])=>[x+u*scale,h+.09*t-.13*u,z+v*scale]);
      if(last)for(let j=0;j<8;j++){
        const k=(j+1)%8;
        quad(last[j],last[k],row[k],row[j],color,points[j][3]);
      }
      last=row;
    }
    for(let j=0;j<8;j++)tri(last[j],last[(j+1)%8],[x,y+.03,z],0xd0b280);
  }
  function beacon(){
    const x=3.58,z=5.73,iron=0x26373f,flax=0xf5e5bc,red=0xb3422d;
    crag(x,z,.16,.245,.29);
    crag(3.29,5.32,-.04,.175,.24);
    crag(3.90,5.99,.045,.24,.32);
    const point=(j,y,r)=>{
      const a=(j-.5)*turn/12-PI/4;
      return [x+r*cos(a),y,z+r*sin(a)];
    };
    // Batter the masonry shell toward the lamp. Break the whitewash with
    // two red oxide bands and shade the cornice from underneath.
    let prev;
    for(const [h,r,c,light=0] of [
      [.06,.193],[.189,.191,0x6c6150],[.21,.171,0x9b8c71],
      [.236,.168,iron],[.375,.149,flax],[.489,.139,red],[.601,.125,flax],
      [.65,.121,red],[.67,.17,iron],[.69,.183,0x506169],[.706,.183,0xc69d63],
      [.708,.105,iron],[.733,.105,0x795030],[.764,.105,0xffb344,.75],
      [.839,.105,0xfff4a9,1],[.867,.105,0xffc35e,.84],[.884,.139,iron],
      [.901,.139,0x71332b],[.965,.065,red],[.977,.032,0xdd7648]
    ]){
      const ring=Array.from({length:12},(_,j)=>point(j,h,r));
      if(prev)for(let j=0;j<12;j++){
        const k=(j+1)%12;
        quad(prev[j],prev[k],ring[k],ring[j],c,.9+.18*rand(),light);
      }
      prev=ring;
    }
    beam([x,.97,z],[x,.996,z],.038,.014,iron,8);
    beam([x,.99,z],[x,1.006,z],.022,.016,0xd69f59,6);
    // Raised reveals sit just proud of a single sloping wall panel.
    for(let j=0;j<12;j+=3){
      const panel=(t,y)=>point(j+t,y,.168-.113*(y-.236));
      const stripe=(w,l,h,c)=>quad(panel(.5-w,l),panel(.5+w,l),panel(.5+w,h),panel(.5-w,h),c);
      stripe(.29,.51,.587,iron);
      stripe(.39,.492,.508,0x8f7661);
      stripe(.38,.305,.37,0x2c454c);
    }
    for(let j=0;j<12;j++){
      // Lantern mullions and a thin brass handrail on wrought iron uprights.
      if(j%2===0){
        beam(point(j,.728,.108),point(j,.884,.108),.011,.009,iron,4);
        beam(point(j,.701,.172),point(j,.79,.172),.009,.008,iron,4);
      }
      beam(point(j,.787,.172),point(j+1,.787,.172),.009,.009,0x886d4b,4);
    }
  }
  // A bent trunk with separate tiered sprays. Dropped needles form dark
  // shelves; the top breaks into lighter, sunlit fans and little split tips.
  function pine(x,z,y,scale){
    const local=(u,h,v)=>[x+scale*u,y+scale*h,z+scale*v];
    function branch(a,b,d,t,wood=0x62483b){
      beam(local(...a),local(...b),d*scale,t*scale,wood,5);
    }
    const root=[0,-.07,0],knee=[.034,.28,.019],bend=[.22,.48,.074],fork=[.24,.63,.12];
    branch(root,knee,.095,.069,0x4a3a34);
    branch(knee,bend,.073,.052);
    branch(bend,fork,.056,.041);
    for(const [u,h,v] of [[.23,-.14,.079],[-.16,-.18,.073],[-.036,-.25,-.21]]){
      branch([.01,.11,0],[u,h,v],.055,.019,0x604333);
    }
    function spray(u,h,v,r,tone){
      const skirt=[],crown=[],tip=local(u+r*.19,h+r*.39,v);
      const core=local(u,h-r*.32,v);
      for(let k=0;k<10;k++){
        const a=k*turn/10+.31,w=r*(.67+.33*rand());
        const dx=w*cos(a),dz=w*.72*sin(a);
        skirt.push(local(u+dx,h-w*(.12+.24*rand()),v+dz));
        crown.push(local(u+dx*.67,h+r*(.1+.21*rand()),v+dz*.67));
      }
      for(let k=0;k<10;k++){
        const n=(k+1)%10;
        tri(core,skirt[k],skirt[n],0x173d38);
        quad(skirt[k],skirt[n],crown[n],crown[k],0x2c674d,.76+.47*rand());
        tri(crown[k],crown[n],tip,tone,.83+.31*rand());
        if(k%2===0){
          const a=k*turn/10+.6;
          const needle=(b,f)=>local(u+r*f*cos(b),h+r*(.24-.31*f),v+r*f*.68*sin(b));
          tri(needle(a-.37,.65),needle(a,1.12),needle(a+.26,.66),0x679b56);
        }
      }
    }
    const sprays=[
      [knee,.26,.39,-.13,.25],[knee,-.085,.47,.02,.22],
      [bend,.47,.55,.14,.29],[bend,.32,.63,-.061,.204],
      [fork,.114,.706,.124,.267],[fork,.51,.77,.208,.23],
      [fork,.30,.82,.15,.256],[bend,.53,.538,-.025,.155]
    ];
    for(const [base,u,h,v,r] of sprays){
      const mid=[base[0]+(u-base[0])*.68,h-.117,v];
      branch(base,mid,.033,.02);
      branch(mid,[u,h,v],.022,.011);
      spray(u,h,v,r,h>.69?0x80a858:0x548453);
    }
  }
  if(corner===0)beacon();
  else if(corner===2){
    crag(3.928,5.824,.284,.394,.42);
    crag(4.272,5.971,.073,.296,.348);
    pine(3.925,5.816,.262,.931);
  }else if(corner===1){
    crag(3.638,5.819,.479,.259,.324);
    crag(3.983,5.984,.319,.313,.33);
    crag(4.165,6.32,-.065,.29,.187);
    pine(3.701,5.813,.435,.584);
  }else{
    crag(4.286,5.86,.432,.287,.34);
    crag(4.547,6.06,.26,.333,.261);
  }
}
