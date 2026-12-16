// Broken lava tube and a breached scoria cone. Each silhouette runs along
// the corner diagonal so its opening faces the first camera head-on.
export function core({corner,stage,rand,tri,quad,animate}){
  const {cos,sin,PI}=Math,turn=2*PI,heat=(stage-16)/4;
  const obsidian=[0x211e33,0x32283e,0x443753,0x67546b,0x40324c];
  const hot=[0xff4a21,0xff862e,0xffd46d,0xffa132,0xf63b1d];
  // u runs out along the diagonal, v points towards the viewer. Fit
  // every section to the fan left open by the four carrier approaches.
  function at(u,y,v){
    const d=corner===0?-v:v;
    const z=5.56+.65*u+.76*d;
    return [Math.max(3.78+.76*u-.65*d,2.87,.56*z+.042),
      Math.min(y,(z-4.04)*.608),z];
  }
  function loop(n,f){return Array.from({length:n},(_,j)=>f(turn*j/n,j))}
  function join(a,b,color,glow=0){
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      quad(a[j],a[k],b[k],b[j],typeof color==='number'?color:color[j%color.length],1,glow);
    }
  }
  // A chipped glassy blade with a red reflecting face and a cool bevel.
  function blade(u,v,base,h,r,lean){
    const spin=rand(),p=loop(5,a=>{
      const w=r*(.72+.34*rand());
      return [w*cos(a+spin),w*sin(a+spin),.13*rand()];
    });
    const root=p.map(([x,z])=>at(u+x,base,v+z));
    const shoulder=p.map(([x,z,k])=>at(u+lean*.62+x*.7,base+h*(.49+k),v+z*.7));
    const tip=at(u+lean,base+h,v+.15*r);
    join(root,shoulder,[0x251f35,0x75303f,0xba3d2c,0x312337,0x272338]);
    for(let j=0;j<5;j++)tri(shoulder[j],shoulder[(j+1)%5],tip,obsidian[j],1.18);
  }
  // A convex stream: cooler red margins and a thin yellow heart.
  function spill(points){
    animate(3);
    let prev;
    for(const [u,h,v,w] of points){
      const row=[-1,-.64,-.14,.20,.61,1].map(k=>
        at(u+w*k,h+.13*w*(1-k*k),v+.31*w*(1-k*k)));
      if(prev)for(let j=0;j<5;j++)
        quad(prev[j],prev[j+1],row[j+1],row[j],hot[j],1.25,.9);
      prev=row;
    }
    animate(0);
  }
  function tongue(){
    // Sweep a craggy overhang. The inner faces are still hot
    // while the projecting outer facets have cooled into purple glass.
    const path=[[-.66,-.14,.04,.26],[-.64,.30,.025,.205],[-.54,.49,.105,.176],
      [-.36,.67,.165,.13],[-.15,.735,.19,.108],[.05,.80,.19,.135],
      [.19,.795,.15,.129],[.33,.76,.11,.157],[.49,.59,.06,.21],
      [.54,.39,.015,.248],[.63,-.14,-.04,.37]];
    let prev;
    const face=[0x61526b,0x423750,0x251f33,0x9e3533,0xff6321,
      0xffad43,0xbd3124,0x2e2338,0x271f36,0x594659];
    for(let i=0;i<path.length;i++){
      const [u,y,v,r]=path[i],a=path[i-1]||path[i],b=path[i+1]||path[i];
      const t=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const row=loop(10,angle=>{
        const q=r*(.8+.34*rand()),normal=q*cos(angle);
        return at(u-sin(t)*normal,y+cos(t)*normal,v+q*1.31*sin(angle));
      });
      if(prev)for(let j=0;j<10;j++){
        const k=(j+1)%10,glow=j===4||j===5;
        quad(prev[j],prev[k],row[k],row[j],face[j],.73+.54*rand(),glow?.94:0);
      }
      prev=row;
    }
    for(const [u,y,v,h,r] of [[-.68,.17,.09,.36,.17],[-.56,.32,-.02,.24,.13],
      [-.32,.62,.175,.21,.1],[-.19,.67,.14,.22,.085],[.04,.75,.18,.34,.115],
      [.21,.73,.14,.29,.12],[.41,.59,.11,.62,.154],[.54,.46,.23,.60,.159],
      [.73,.31,-.07,.49,.22],[.77,.24,.20,.46,.18]])
      blade(u,v,y,h*(.84+.16*rand()),r,.14*u-.04);
    // Slag spilling through a joint, pooling on the lip of the shelf.
    const basin=loop(13,a=>[cos(a)*(.41+.16*rand()),sin(a)*(.20+.07*rand())]);
    const band=(s,h)=>basin.map(([x,z])=>at(x*s-.045,h,z*s+.26));
    const foot=band(1.15,-.15),rim=band(1,.185),melt=band(.8,.208),heart=band(.4,.216);
    join(foot,rim,obsidian);join(rim,melt,0x9e3135);join(melt,heart,0xff5a21,.85);
    for(let j=0;j<13;j++)tri(heart[j],heart[(j+1)%13],at(-.045,.23,.26),hot[2],1,.96);
    spill([[.18,.856,.18,.084],[.156,.81,.335,.081],[.11,.67,.345,.061],
      [.105,.445,.345,.043],[.096,.256,.34,.055],[.055,.221,.36,.13]]);
    spill([[-.327,.678,.24,.048],[-.324,.58,.30,.037],[-.317,.44,.294,.015],
      [-.312,.39,.293,.004]]);
  }
  function cone(){
    // Share fractures across the six successive rings. A gap in the
    // near lip lowers all the way to the melt line for the overflow.
    const n=18,p=loop(n,(a,j)=>{
      const r=.91+.16*rand(),gap=j===0||j===1||j===n-1;
      return [sin(a)*r,cos(a)*r,gap?.526:.64+.165*rand()-.108*cos(a)];
    });
    const band=(r,h,top=0)=>p.map(([x,z,y])=>at(-.015+x*r,h+y*top,z*r*.78-.13));
    const foot=band(.95,-.14),base=band(.78,.13),lip=band(.50,0,1),
      crest=band(.42,.044,1),inside=band(.357,-.015,1),lake=band(.31,.528),heart=band(.19,.539);
    join(foot,base,obsidian);join(base,lip,[0x75283b,0x36243b,0x231d33,0x523751]);
    join(lip,crest,[0x433951,0x5e5265,0x7c6471,0x342b47]);
    join(crest,inside,0x933746);join(inside,lake,0xf5441b,.59);
    join(lake,heart,0xff8620,.97);
    for(let j=0;j<n;j++)tri(heart[j],heart[(j+1)%n],at(-.015,.552,-.13),hot[2],1.25,1);
    spill([[-.024,.549,.043,.097],[-.006,.588,.196,.126],[.014,.54,.304,.133],
      [.056,.445,.37,.113],[.044,.287,.452,.102],[-.023,.205,.49,.127],
      [-.06,.149,.618,.194],[-.11,.12,.75,.15],[-.156,.052,.928,.022]]);
    for(let j=0;j<17;j++){
      const a=.41+(turn-.82)*j/16,u=sin(a),v=cos(a);
      const h=(.50-.17*v+.21*rand())*(j%3===1?1.25:.84);
      blade(.555*u,.416*v-.13,.09,h,.14+.085*rand(),.14*u);
    }
    for(let j=0;j<9;j++){
      const a=rand()*turn,r=.15+.23*rand();
      blade(r*sin(a),r*cos(a)-.14,.54,.07+rand()*.19,.041+rand()*.056,.02);
    }
  }
  if(corner===2)tongue();
  if(corner===0)cone();
  // A broken fan of smaller shards continues around the two far corners.
  const flank=corner===0||corner===2;
  for(let j=0;j<(flank?12:19);j++){
    const u=flank?(j%2===1?-1:1)*(.64+.33*rand()):-.86+.105*j;
    const v=flank?-.27+rand()*.51:.05+.33*sin(u*6);
    const h=.27+.17*rand()+(flank?.08:.58)*(.5+.5*sin(u*8+corner));
    blade(u,v,-.14,h*(.91+.22*heat),.09+.145*rand(),u*.135);
  }
}
