// S1 exterior kit. All positions use the renderer's x/y(up)/z cell units.
// No scene RNG, picking data, camera movement, textures or physics colliders.
// One lit geometry batch per landscape, shared clocks and no per-frame baking.
const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos;
const clamp=x=>Math.max(0,Math.min(1,x));
const names=['quay','quarry','grove','core'];
// A five-mission light sequence, composed with each district's own palette.
const grades=[
  {sun:[1.11,.985,.87],wind:.72,deep:0x093456,shore:0x2598a1},
  {sun:[.94,1.01,1.08],wind:1.23,deep:0x0b3451,shore:0x2e869d},
  {sun:[1.02,1.06,.95],wind:.9,deep:0x0a4050,shore:0x38afa2},
  {sun:[1.16,.94,.82],wind:1.55,deep:0x133959,shore:0x368b8c},
  {sun:[1.02,.90,1.05],wind:1.08,deep:0x182c59,shore:0x437f9b}
];
const SWELL=1,LEAF=2,SAP=3,EMBER=4,SLATE=5,LANTERN=6,KELP=7;
// Rigid local motions are encoded once in the same batch as their supports.
// A turbine's hub, a bucket's cable station or the base of a lava jet never
// depend on frame count. The simulation only supplies an event timestamp.
const WHEEL=8,TUB=9,NECKLACE=10,MAGMA=11,VENT=12,BRASS=13,HOOK=14,ORCHID=15;
const rgbCache=new Map();
function rgb(hex){
  if(!rgbCache.has(hex)){
    rgbCache.set(hex,[16,8,0].map(k=>{
      const v=((hex>>k)&255)/255;
      return v<.04045?v/12.92:((v+.055)/1.055)**2.4;
    }));
  }
  return rgbCache.get(hex);
}
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);

// Each side's outer landmarks sit on a separate reef / distant escarpment.
// Keep at least three cells of empty water or natural ground past a site.
// The outer perimeter is independent of the baked terrain and its props.
export function makeScenery(stage){
  if(!Number.isInteger(stage)||stage<1||stage>20)throw new RangeError('Expected S1 stage 1–20');
  const zone=Math.floor((stage-1)/5),variant=(stage-1)%5,grade=grades[variant];
  let seed=(2467923+stage*21177)>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const position=[],color=[],motion=[],sections=[],linkage=[];
  let drive=0,station=0;
  let side=0,distance=8,shift=0;
  function place(k,radial,offset,label){
    side=k;distance=radial;shift=offset;
    sections.push({label,side,first:position.length/3});
  }
  // Local horizontal u runs along the escarpment. Positive v faces the island.
  function world([u,y,v]){
    // Leave the underlying plate's continuous near slopes in place. The
    // distant silhouettes sink into its natural fog / forest / shadow.
    if(zone===0)y=(y+1.08)*.87-1.08;
    if(zone===1){y=y*.82-.43;v*=.76}
    if(zone===2){y=y*.695;v*=.84}
    if(zone===3)y=y*.83-.06;
    const x=v-distance,z=u+shift;
    switch(side){
      case 0:return [x,y,z];
      case 1:return [-z,y,x];
      case 2:return [-x,y,-z];
      default:return [z,y,-x];
    }
  }
  function face(a,b,c,hex,movement=0,shade=1,d=null){
    if(drive)movement=drive;
    const A=world(a),B=world(b),C=world(c),D=d&&world(d);
    const n=norm(cross(diff(B,A),diff(C,A)));
    // Warm left key, cool sky, a narrow highlight on upward-facing edges.
    const lit=clamp(-n[0]*.709+n[1]*.699+n[2]*.102);
    const bounce=Math.max(0,n[1]),self=movement===SAP||movement===EMBER||movement===LANTERN||
      movement===MAGMA||movement===NECKLACE||movement===VENT;
    const [r,g,bl]=rgb(hex),t=(self?1:.46+.33*bounce+.73*lit)*shade;
    const red=r*t*(self?1:grade.sun[0]*(.81+.30*lit));
    const green=g*t*(self?1:grade.sun[1]*(.91+.12*lit));
    const blue=bl*t*(self?1:grade.sun[2]*(1.22-.31*lit));
    const put=p=>{
      position.push(p[0],p[1],p[2]);color.push(red,green,blue);motion.push(movement);
      if(zone===1)linkage.push(station);
    };
    put(A);put(B);put(C);
    if(D){put(A);put(C);put(D)}
  }
  const quad=(a,b,c,d,h,m,s)=>face(a,b,c,h,m,s,d);
  function connect(a,b,h,m=0,roughness=0){
    for(let k=0;k<a.length;k++){
      const j=(k+1)%a.length;
      quad(a[k],b[k],b[j],a[j],h,m,1-roughness*random());
    }
  }
  function lid(points,h,m,shade=1){
    for(let k=2;k<points.length;k++)face(points[0],points[k],points[k-1],h,m,shade);
  }
  function block(x,y,z,w,h,d,hex,m=0){
    const loop=t=>[[x-w,t,z-d],[x+w,t,z-d],[x+w,t,z+d],[x-w,t,z+d]];
    w*=.5;d*=.5;
    const a=loop(y-h*.5),b=loop(y+h*.5);
    connect(a,b,hex,m);lid(b,hex,m);
  }
  function rod(a,b,width,hex,m=0,end=width){
    const axis=norm(diff(b,a)),i=norm(cross(axis,Math.abs(axis[1])>.93?[1,0,0]:[0,1,0])),j=cross(i,axis);
    const ring=(p,r)=>[i,j,i.map(t=>-t),j.map(t=>-t)].map(v=>v.map((x,k)=>p[k]+x*r*.71));
    const from=ring(a,width),to=ring(b,end);
    connect(from,to,hex,m);
    if(end>.06)lid(to,hex,m);
  }
  function strata(x,y,z,rx,h,rz,palette,profile,m=0,sides=6,rough=.13){
    const phi=random()*TAU;
    const basis=Array.from({length:sides},(_,k)=>{
      const a=phi+TAU*(k+.15*random())/sides,scale=1-rough*random();
      return [cos(a)*scale*rx,sin(a)*scale*rz,rough*(random()-.5)];
    });
    let old;
    for(let l=0;l<profile.length;l++){
      const [height,fat,lean=0]=profile[l];
      const row=basis.map(([a,b,c])=>[x+a*fat+lean*rx,y+(height+c*(l?1:0))*h,z+b*fat]);
      if(old)connect(old,row,palette[(l-1)%(palette.length-1)],m,.22);
      old=row;
    }
    lid(old,palette.at(-1),m);
  }
  const rockProfile=[[0,.93],[.63,1,.06],[1,.62,.17]];
  const chunk=(x,y,z,rx,h,rz,p,m=0)=>strata(x,y,z,rx,h,rz,p,rockProfile,m,6,.23);

  function crane(reverse){
    const iron=0x514041,paint=0xbe6634,edge=0xf8b664,tie=0x38373f;
    const dir=reverse?1:-1;
    // Fallen masonry has swallowed the four feet of the old salvage crane.
    for(const x of [-1,1])for(const z of [-1,1]){
      rod([x*.25,-.87,z*.15],[x*.115,-.31,z*.095],.08,paint);
      rod([-x*.22,-.76,z*.14],[x*.115,-.35,z*.095],.036,iron);
    }
    block(0,-.35,0,.42,.12,.34,iron);
    block(-dir*.16,-.215,0,.71,.19,.35,paint);
    block(-dir*.16,-.133,0,.73,.038,.36,edge);
    block(-dir*.40,-.16,0,.30,.31,.38,iron);
    block(.03,-.023,0,.32,.22,.30,0xe29252);
    for(const t of [-1,1])block(.03,.002,.151*t,.27,.106,.017,0x20506c);
    block(.03,.09,0,.36,.05,.32,edge);
    const tip=[dir*1.16,.255+.025*variant,.80],top=[0,.395,0];
    const start=[0,-.13,0],end=tip.map((v,j)=>v+(j===1?.10:0));
    rod([-.10,-.19,0],top,.052,paint);
    rod([.10,-.19,0],top,.052,paint);
    rod([-dir*.49,-.06,0],top,.025,tie);
    rod(top,end,.022,tie);
    rod(start,tip,.095,iron);
    const upper=[0,.027,0];
    rod(upper,end,.063,edge);
    for(let j=0;j<8;j++){
      const p=mix(start,tip,j/8),q=mix(upper,end,j/8);
      rod(j%2?p:q,j%2?mix(upper,end,(j+1)/8):mix(start,tip,(j+1)/8),.05,paint);
    }
    // Catwalk, ladder rails, the winding drum and striped counterweight.
    for(let j=0;j<6;j++){
      const y=-.78+.072*j;
      rod([-.091,y,.166],[.091,y,.166],.021,edge);
    }
    for(const sign of [-1,1]){
      rod([sign*.086,-.85,.168],[sign*.086,-.33,.168],.024,iron);
      rod([-.50,.012,sign*.205],[-.13,.012,sign*.205],.026,edge);
      for(let j=0;j<3;j++){
        const x=-.48+.15*j;
        rod([x,-.12,sign*.202],[x,.022,sign*.202],.025,iron);
        block(-dir*(.47-.084*j),-.092,sign*.20,.023,.122,.03,paint);
      }
    }
    rod([-.15,-.20,.26],[.10,-.20,.26],.094,edge);
    const hook=[tip[0],-.28+.10*reverse,tip[2]];
    rod(tip,hook,.024,tie,HOOK);block(...hook,.112,.127,.105,0xf4a44b,HOOK);
    const joint=[hook[0],hook[1]-.11,hook[2]];
    rod(hook,joint,.043,iron,HOOK);
    rod(joint,[joint[0]+dir*.065,joint[1]-.04,joint[2]],.049,iron,HOOK);
    block(...end,.089,.091,.084,0xffc56c,LANTERN);
  }
  function shipwreck(reverse){
    const rust=0x935439,gunmetal=0x465268,belt=0xdb904f,trim=0xc0b7a3;
    const angle=(reverse?-.17:.17)+.016*variant;
    const list=(x,y,z)=>[x,-.92+y+x*angle+.23*z,z];
    const shell=[[-1.18,.09],[-.84,.34],[-.33,.38],[.52,.37],[.99,.22],[1.19,.035]];
    for(let j=1;j<shell.length;j++){
      const [x,w]=shell[j-1],[u,d]=shell[j];
      const ridge=j===shell.length-1?.28:.15,start=j===1?.23:.15;
      for(const v of [-1,1]){
        const a=list(x,start,v*w),b=list(u,ridge,v*d);
        quad(list(x,-.46,v*w*.62),a,b,list(u,-.46,v*d*.62),j%2?gunmetal:0x344657);
        rod(a,b,.054,trim);
        rod(list(x,start-.12,v*w*.95),list(u,ridge-.12,v*d*.95),.035,belt);
      }
      quad(list(x,start,w),list(u,ridge,d),list(u,ridge,-d),list(x,start,-w),rust);
    }
    // Ruptured gunwales, portholes and twisted railings.
    for(const t of [-1,1]){
      for(let j=0;j<8;j++){
        const x=-.76+j*.199,r=.37-.07*Math.abs(x);
        rod(list(x,.14,r*t),list(x,.25,r*t),.018,trim);
        rod(list(x,.25,r*t),list(x+.19,.25,r*t),.022,trim);
        block(...list(x,.065,.378*t),.063,.064,.019,0x201e32);
      }
    }
    for(let j=0;j<4;j++)block(...list(.18+j*.127,.207,.052),.105,.105,.26,0x714138);
    const mast=list(-.48,1.1,0);
    rod(list(-.48,.05,0),mast,.06,gunmetal);
    rod(list(-.72,.91,0),list(-.22,.91,0),.043,trim);
    rod(mast,list(1.06,.22,0),.017,gunmetal);
    rod(mast,list(-1.12,.24,0),.021,gunmetal);
    const p=list(-.37,.33,0);block(...p,.55,.39,.51,trim);
    for(const sign of [-1,1])for(let k=0;k<3;k++){
      block(p[0]-.18+k*.16,p[1]+.06,p[2]+sign*.255,.11,.11,.018,0x273a45);
    }
    block(p[0],p[1]+.2,p[2],.62,.057,.56,gunmetal);
    rod(list(.07,.16,0),list(.02,.61,0),.18,rust);
    rod(list(.02,.61,0),list(.015,.715,0),.20,0x24243a);
    rod(list(.77,.23,0),list(.83,.57,0),.04,gunmetal);
    rod(list(.83,.57,0),list(1.16,.31,0),.028,trim);
  }
  function quay(k){
    const stone=[0x343c51,0x685552,0xa28267];
    place(k,8.2+(k>1?.13:0),((k%2)?-.08:.08)*(variant+1),'reef');
    // Worn reefs are separated from the native cliff and sit at sea level.
    for(let j=0;j<10;j++){
      const x=(j-4.5)*.338,z=(random()-.5)*.78;
      const r=.18+.28*random(),height=.18+(.51-.18*Math.abs(x))*random();
      strata(x,-1.22,z,r,height,.22+random()*.24,[0x26354b,0x404050,0x635558,0xb4896c],
        [[0,.87],[.42,1],[.78,.83],[1,.54]],0,7,.23);
      chunk(x+.1,-1.20,z+.24,.13,.16+r*.42,.17,stone);
      chunk(x-.21,-1.14,z-.26,.16,.12+r*.33,.15,stone);
    }
    for(let j=0;j<26;j++){
      const a=j*TAU/26,r=1.65+random()*.23,u=r*cos(a),v=.78*sin(a);
      const d=.15+random()*.26;
      const p=[u,-1.047,v],q=[u-d*sin(a),-1.047,v+.44*d*cos(a)];
      quad(p,q,[q[0]+.053*cos(a),q[1],q[2]+.037*sin(a)],[u+.053*cos(a),p[1],v+.037*sin(a)],0x9bddd7,SWELL);
    }
    // The roots stay fixed just below the tide while the tips bend in
    // the gusts. Spread a few distinct tufts along each waterline.
    for(const [u,v] of [[-1.34,.36],[.83,.46],[1.41,-.29],[-.6,-.55]]){
      for(let j=0;j<7;j++){
        const a=j*2.4+k,h=.16+.17*(1+cos(a*2))*.5;
        const x=u+.09*cos(a),z=v+.06*sin(a);
        const p=[x,-1.11,z],m=[x+.051*cos(a),-1.11+h*.61,z+.07*sin(a)];
        const tip=[m[0]+.08*cos(a),-1.11+h,m[2]+.054*sin(a)];
        const w=[m[0]+.053,m[1],m[2]+.025];
        face(p,w,m,0x285450,KELP);
        face(m,w,tip,j%3?0x5e8860:0x9ea65e,KELP);
      }
    }
    if(k%2===0)crane(k>1);
    else shipwreck(k>1);
  }

  // Red, stepped cuts and core-drill marks visible along the silhouette.
  const ironBands=[0x593446,0x84423c,0xb05b39,0xd98046,0xe39763];
  const basalt=[0x241f33,0x2f2841,0x523b53,0x855962];
  function digger(k){
    const bed=0x342938,frame=0x874337,brass=0xd48532,edge=0xffcf83;
    const x0=.58,y0=.59,rad=.55,arc=(a,r,z=.29)=>[x0+cos(a)*r,y0+sin(a)*r/.82,z];
    // A counterweighted bucket-wheel excavator. Both tracks bite into a
    // ledge; the rear truss feeds the cable bins on the adjacent wall.
    for(const s of [-1,1]){
      block(-.50,.036,.21*s,1.08,.24,.18,bed);
      for(let p=0;p<6;p++)block(-.95+.18*p,.041,.32*s,.094,.14,.04,frame);
    }
    block(-.47,.20,0,1.15,.17,.66,frame);
    block(-.66,.39,0,.58,.33,.53,brass);
    block(-.66,.45,.28,.45,.151,.04,0x202637);
    block(-.66,.57,0,.65,.052,.62,edge);
    block(-.13,.41,-.14,.22,.45,.36,bed);
    for(const v of [-.16,.10]){
      const beam0=[-1.46,.54,v],beam1=[x0,y0,v];
      rod(beam0,beam1,.095,bed);
      rod([-1.46,.73,v],[x0,y0+.19,v],.062,brass);
      rod([-.95,.24,v],[-.55,1.18,v],.087,frame);
      rod([-.14,.24,v],[-.55,1.18,v],.087,frame);
      rod([-.55,1.18,v],[x0,y0+.17,v],.022,bed);
      for(let n=0;n<8;n++){
        const p=mix(beam0,beam1,n/8),q=mix(beam0,beam1,(n+1)/8);
        (n%2?p:q)[1]+=.19;
        rod(p,q,.038,brass);
      }
    }
    station=x0+shift;drive=WHEEL;
    for(let n=0;n<16;n++){
      const a=n*TAU/16,b=a+TAU/16;
      rod(arc(a,rad),arc(b,rad),.104,frame);
      if(n%2===0){
        rod(arc(a,.07),arc(a,rad),.072,brass);
        rod(arc(a,rad),arc(a+.11,rad+.113),.133,bed);
        rod(arc(a+.11,rad+.113),arc(a+.26,rad+.109),.078,edge);
      }
    }
    station=0;drive=BRASS;
    rod(arc(0,0,-.25),arc(0,0,.38),.29,brass);
    rod(arc(0,0,.38),arc(0,0,.43),.13,bed);
    block(-1.37,.53,0,.33,.42,.42,bed);
    for(let j=0;j<3;j++)rod([-1.48+.11*j,.49,.22],[-1.43+.11*j,.66,.22],.046,brass);
    block(-.55,1.18,0,.095,.09,.10,k>1?0xffb75e:0xffedac,LANTERN);
  }
  function ropeway(){
    const ochre=0xd77c39,iron=0x443545,bevel=0xfab761;
    const cable=x=>.81+.135*x;
    for(const u of [-1.37,1.37]){
      const y=cable(u);
      for(const sign of [-1,1]){
        rod([u+sign*.23,-.24,0],[u+sign*.10,y+.15,0],.118,iron);
        rod([u+sign*.22,-.10,0],[u-sign*.11,y,0],.048,ochre);
      }
      block(u,y+.04,0,.49,.12,.49,ochre);
      block(u,y+.16,.04,.43,.15,.29,iron);
      block(u,y+.25,.04,.5,.045,.37,bevel);
      block(u,y+.17,.205,.32,.069,.029,0xffca77,LANTERN);
    }
    for(const v of [-.13,.23]){
      rod([-1.4,cable(-1.4),v],[1.4,cable(1.4),v],.04,iron);
      rod([-1.4,cable(-1.4)+.095,v],[1.4,cable(1.4)+.095,v],.018,bevel);
    }
    for(let j=0;j<3;j++){
      const x=-1.35+.9*j,y=cable(x);
      station=j/3;drive=TUB;
      rod([x,y,.23],[x,y-.21,.23],.04,iron);
      block(x,y-.30,.23,.35,.19,.30,ochre);
      block(x,y-.205,.23,.39,.048,.33,bevel);
      block(x,y-.181,.23,.30,.07,.27,iron);
      drive=BRASS;station=0;
    }
  }
  function quarry(k){
    const u=1.35+.075*((variant+2*k)%4);
    place(k,7.77,0,'mineworks');
    for(let j=-5;j<=5;j++){
      const x=j*.72,z=-.39+(random()-.5)*.39;
      const cap=(Math.abs(j)===5?.52:j<0?-.23:.075)+.18*random();
      strata(x,-1.32,z,1.02,1.32+cap,1.19,ironBands,[[0,1],[.34,.97],[.68,.84],[.83,.81],[1,.62]],0,6,.05);
      const r=.30+.22*random();
      strata(x+.18,-1.35,.41,r,1.20+cap-random()*.15,.43,ironBands,
        [[0,1],[.44,.89],[.87,.72],[1,.46]],0,5,.098);
    }
    // Cables return on the other side of every ridge. In the diagonal
    // framing one cut shows the working wheel and the other the loaded bins.
    place(k,7.69,u,'excavator');
    drive=BRASS;digger(k);drive=0;
    place(k,7.68,-1.62-.065*(variant%3),'cableway');
    drive=BRASS;ropeway();drive=0;
  }

  const bark=[0x302638,0x4e3842,0x674144,0xa37562];
  const iris=[0x302a63,0x594493,0x9168d2,0xd7b8ff];
  const periwinkle=[0x192a43,0x236871,0x408eb1,0x92cfef];
  // The old trees leak honey-coloured sap. It collects in the translucent
  // calyx of each bell. Short folded petals keep the highlights directional.
  function bell(x,y,z,r){
    const base=[x,y,z],toe=[x,y-r*1.67,z];
    for(let i=0;i<6;i++){
      const a=i*TAU/6,b=a+TAU/6;
      const edge=t=>[x+r*cos(t),y-r*.67,z+r*sin(t)];
      face(base,edge(a),edge(b),i%2?0xca772c:0xf59f43,NECKLACE);
      face(edge(b),edge(a),toe,i%2?0xffe592:0xffbc54,NECKLACE);
      const p=[x+.9*r*cos(a),y+.91*r,z+.9*r*sin(a)];
      face(base,p,edge(b),0x60b8aa,LEAF);
    }
  }
  function rootArch(k){
    const lean=(variant+k)%3*.11;
    place(k,7.95,-1.76-lean,'resin-arch');
    const bow=[[-1.61,-.24,.12],[-1.27,.8,.42],[-.72,1.28,.58],[.04,1.46,.56],[.78,1.14,.41],[1.09,.48,.14],[1.49,-.19,.04]];
    for(let i=1;i<bow.length;i++){
      const a=bow[i-1],b=bow[i],n=Math.abs(3.5-i);
      const inner=([x,y,z])=>[x*.98,y-.074,z+.135];
      rod(a,b,.28+.09*n,bark[1],0,.25+.12*n);
      rod(inner(a),inner(b),.042,0xde7e2d,SAP);
      const upper=([x,y,z])=>[x,y+.095,z+.015];
      rod(upper(a),upper(b),.16,0x24514b);
      if(i>1&&i<6){
        const hue=i%2?iris:periwinkle;
        chunk(a[0],a[1]+.01,a[2],.47,.32,.41,hue,LEAF);
        for(let f=0;f<7;f++){
          const t=TAU*f/7,stem=mix(a,b,.36);
          const tip=[stem[0]+.54*cos(t),stem[1]+random()*.28,stem[2]+.37*sin(t)];
          const fold=[stem[0]+.29*cos(t-.4),stem[1]+.27,stem[2]+.24*sin(t-.4)];
          face(stem,tip,fold,0x75c1a3,LEAF);
          face(stem,fold,[tip[0]-.10,tip[1]+.09,tip[2]-.04],0x368998,LEAF);
        }
      }
    }
    // An off-centre hanging chain of seed pods under the arch.
    for(let j=0;j<5;j++){
      const p=mix(bow[2+j%2],bow[3+j%2],j===4?.46:.15+.49*Math.floor(j/2));
      const h=.42+.18*((j+variant)%3);
      rod(p,[p[0],p[1]-h,p[2]],.033,0x785365);
      bell(p[0],p[1]-h,p[2],.071+.029*(j%3));
    }
    for(const s of [-1,1]){
      const root=bow[s<0?1:5];
      rod(root,[1.76*s,.24,.47],.25,bark[1],0,.079);
      rod(root,[1.49*s,.01,.70],.188,bark[2],0,.046);
    }
  }
  function orchids(k){
    // Unlike a tall tree, these low flowers can also be seen in the near
    // corners. Their roots remain well outside the four approach corridors.
    for(const sign of [-1,1]){
      place(k,7.69,sign*(3.04+.43*random()),'night-orchid');
      const petal=sign>0?0x945ecb:0x547dbc;
      const y=.63+.19*random(),a=.16*random(),h=(k%2?.13:.20)+.108*random();
      const pollen=[a,y,.08],root=[0,.19,0];
      rod(root,pollen,.047,0x417c65,ORCHID,.027);
      for(let i=0;i<7;i++){
        const b=i*TAU/7+.68*k;
        const spread=h*(.67+.32*random());
        const tip=[a+spread*cos(b),y+.23*random(),.08+spread*sin(b)];
        const shoulder=[a+h*.75*cos(b+.46),y+.08,.08+h*.75*sin(b+.46)];
        const fold=mix(shoulder,pollen,.58);
        fold[1]+=.078;
        face(pollen,tip,fold,petal,ORCHID);
        face(fold,tip,shoulder,0xb592e3,ORCHID);
        face(pollen,fold,[a+.08*cos(b-.74),y+.09,.08+.08*sin(b-.74)],0xffcf73,ORCHID);
        const leaf=[.63*cos(b+.19),.35+.11*random(),.57*sin(b+.19)];
        const mid=[.33*cos(b+.66),.54,.32*sin(b+.66)];
        face(root,mid,leaf,0x1b655e,ORCHID);
        face(mid,leaf,[leaf[0]-.09,.29,leaf[2]],0x45acc1,ORCHID);
      }
    }
  }
  function grove(k){
    place(k,7.91,1.93+.109*((variant+k)%3),'amberwood');
    const shift=k%2?-1:1;
    const stem=[[0,-.22,0],[shift*.08,.25,0],[shift*-.15,.6,.04],[shift*-.31,1.01,.06],[0,1.47,0]];
    for(let j=1;j<stem.length;j++)rod(stem[j-1],stem[j],.95-.12*j,bark[j%3],0,.83-.12*j);
    // Spiral bark flutes wind along the change in centreline. Amber sap
    // follows a narrow fissure to the massive folded roots below.
    for(let j=0;j<7;j++){
      const a=j*TAU/7;
      const points=stem.map(([x,y,z],l)=>{
        const d=.40-.061*l,t=a+.24*l;
        return [x+d*cos(t),y,z+d*sin(t)];
      });
      for(let l=1;l<points.length;l++){
        rod(points[l-1],points[l],.185-.028*l,bark[(j*7+l)%3],0,.14-.025*l);
        if(j===1||j===3){
          const out=([x,y,z])=>[x,y,z+.095];
          rod(out(points[l-1]),out(points[l]),.082,0xffa032,SAP,.053);
        }
      }
    }
    for(const s of [-1,1]){
      const root=[s*.81,.32,.54],crown=[s*1.0,1.18,0],tip=[s*1.76,1.37,.20];
      rod([0,.09,0],root,.56,bark[1],0,.35);
      rod(root,[s*1.84,-.06,.87],.33,bark[2],0,.062);
      rod(root,[s*1.28,-.11,.03],.21,bark[2],0,.046);
      rod([s*.37,.24,.48],[s*1.1,.24,.80],.11,0xfc9728,SAP,.035);
      rod(stem[2],crown,.44,bark[1],0,.28);
      rod(crown,tip,.268,bark[2],0,.11);
      for(let l=0;l<4;l++){
        const x=s*(.29+l*.51),y=1.21+random()*.41,z=(random()-.5)*.24;
        const tone=(l+k+variant)%3?iris:periwinkle;
        // Overlapping clusters leave space for the old-growth silhouette
        // behind them. Avoid one continuous low-poly crown.
        chunk(x,y-.14,z,.45,.46,.46,tone,LEAF);
        chunk(x+s*.14,y-.28,z+.36,.32,.27,.28,periwinkle,LEAF);
        {
          const a=TAU*random(),u=x+.43*cos(a),w=z+.19+.36*sin(a);
          strata(u,y-.27+random()*.32,w,.34,.36,.29,tone,
            [[0,.47],[.58,1],[1,.55]],LEAF,5,.29);
        }
        for(let m=0;m<8;m++){
          const r=.10+random()*.14,off=(m-3.5)*.168;
          const pt=[x+off,y-.21+random()*.31,z+.54+.19*random()];
          const hue=tone[m%3+1];
          face(pt,[pt[0]+r,pt[1]-.18,pt[2]+.04],[pt[0]-.095,pt[1]-.24,pt[2]+.095],hue,LEAF);
        }
        for(let j=0;j<2;j++){
          const u=x+(random()-.5)*.5,w=z+.34+.21*random(),len=.51+.56*random();
          const hue=tone[(l+j)%2+2];
          // Tapered hanging racemes with individual pairs of leaves.
          const a=[u,y,w],b=[u+s*.09,y-len,w+.13];
          rod(a,b,.038,0x684f8b,LEAF,.02);
          if(!j&&l%2)bell(...b,.126);
          for(let p=0;p<4;p++){
            const t=p*.245,point=mix(a,b,t),size=.095-.05*t;
            const tip=mix(a,b,t+.26);
            tip[0]+=size*(p%2?1:-1);
            const flank=[point[0]+size,point[1]-.076,point[2]-.03];
            face(point,flank,tip,hue,LEAF,1.27);
            face(point,tip,[flank[0]-size*1.66,flank[1],flank[2]+.02],tone[1],LEAF,1.13);
          }
        }
      }
    }
    rootArch(k);
    orchids(k);
  }
  function caldera(k){
    place(k,7.93,2.22+.064*((k+variant)%4),'fissure');
    // Slumped chimney. The high back shelters the fiery throat. The low
    // front lip exposes it to the board without creating a walkable bridge.
    for(let i=0;i<11;i++){
      const a=i*TAU/11,x=.81*cos(a),z=.57*sin(a);
      const h=.75-.43*sin(a)+.26*random(),r=.24+.12*random();
      strata(x,-.29,z,r,h+.22,r,basalt,[[0,1],[.69,.92],[.84,.87],[1,.71,.1]],0,6,.084);
      if(i%2)rod([x-.055,.23,z+.11],[x,h-.22,z+.093],.063,0xf94b1a,EMBER,.026);
    }
    strata(0,.18,.05,.72,.28,.56,[0xc93316,0xff7813,0xffae46],[[0,1],[.74,.86],[1,.61]],MAGMA,10,.12);
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      const v=[.19*cos(a),.42,.19*sin(a)],h=i?1.2-.32*random():1.56;
      const w=[.26*cos(a),h*.74,.26*sin(a)];
      rod(v,w,.13,i%2?0xff6a20:0xffb329,VENT,.097);
      rod(w,[.39*cos(a),h,.39*sin(a)],.101,0xffcc57,VENT,.012);
      const p=[.58*cos(a),h+.052,.47*sin(a)];
      face(p,[p[0]+.064,p[1]-.09,p[2]],[p[0]-.054,p[1]-.075,p[2]+.03],0xffca53,VENT);
    }
  }
  function moltenFall(k){
    place(k,8.06,-1.99-.074*(variant%3),'molten-fall');
    // A magma curtain drops over a broken basalt shelf. Use separate
    // widths for the dark clinker, bright meniscus and incandescent core.
    for(let n=0;n<5;n++){
      const x=(n-2)*.42,z=.1+Math.abs(n-2)*.21;
      const h=1.13+Math.abs(n-2)*.28;
      strata(x,-.25,z,.39,h,.35,basalt,[[0,1],[.71,.98],[.91,.89],[1,.68]],0,6,.054);
      if(n===0||n===4)continue;
      const lip=h-.24;
      const track=[[x,lip,.11],[x,lip+.02,z+.3],[x+.042,.55,z+.43],[x+.02,.22,z+.61]];
      strata(x,.09,z+.52,.34,.33,.17,[0x572138,0xe54b19,0xff921f],
        [[0,1],[.65,.98],[1,.62]],MAGMA,6,.12);
      for(let j=1;j<track.length;j++){
        const p=track[j-1],q=track[j];
        const displaced=([u,y,v],off)=>[u+off,y+.02,v+.025];
        quad(displaced(p,-.146),displaced(p,.11),displaced(q,.14),displaced(q,-.158),0xff5517,MAGMA);
        rod(p,q,.13,0xff9229,MAGMA,.094);
      }
      for(let j=0;j<3;j++){
        const y=.21+.033*j;
        rod([x-.1,y,.84],[x+.10,y,.8],.016+.027*random(),0xffc365,EMBER);
      }
    }
    for(let i=0;i<3;i++){
      const x=1.02+.28*i;
      strata(x,-.28,.40,.34,.99-i*.19,.31,basalt,[[0,1],[.84,.86],[1,.75]],0,5,.068);
    }
  }
  function basin(k){
    place(k,8.35,0,'basalt');
    for(let l=0;l<7;l++){
      const x=(l-3)*.55,y=.23+random()*.63,z=.15+random()*.48;
      const r=.25+.26*random();
      strata(x,-.4,z,r,y+.38,r,basalt,[[0,1],[.79,.95],[.93,.87],[1,.76]],0,6,.09);
      const a=[x+r*.09,y*.85,z+r*.81],b=[x-r*.09,y*.41,z+r*.86];
      rod(a,b,.038,0xff682c,EMBER,.068);
      rod(b,[x+.07,.08,z+r*.88],.055,0xff9a37,EMBER);
    }
    // Fragments lifted by the thermal column have glassy, glowing bases.
    for(let n=0;n<3;n++){
      const x=(n-1)*1.26,r=.18+.14*random(),z=-.38;
      strata(x,.50+.13*random(),z,r,.58+random()*.35,r*.89,
        [0xe26232,0x5f3542,0x27243b,0x353045,0x65546a],
        [[0,.12],[.18,.73],[.24,.88],[.94,.97,.1],[1,.77,.1]],SLATE,6,.1);
      chunk(x+.44,.54,z+.07,.12,.24,.115,basalt,SLATE);
      chunk(x-.50,.85,z+.04,.064,.12,.073,basalt,SLATE);
    }
    caldera(k);
    moltenFall(k);
  }

  for(let k=0;k<4;k++)[quay,quarry,grove,basin][zone](k);
  for(let j=0;j<sections.length;j++)sections[j].count=(sections[j+1]?.first??position.length/3)-sections[j].first;
  return {position,color,motion,sections,zone,variant,linkage};
}

// Quantised time on foliage and water; rigid fragments move as one piece.
// Non-essential motion stops on reduced-motion and low-power settings.
const landmarkVertex=`
  attribute vec3 stoneTone;
  attribute float drift;
  #if BIO_REGION == 1
    attribute float station;
  #endif
  varying vec3 lithicPos;
  varying float profileMode,visibility;
  uniform float coastTime,quietCore,currentWind,sapWave,rimPulse;
  varying vec3 sceneryColor;
  void main(){
    float t=coastTime;
    vec3 p=position;
    vec3 tint=stoneTone;
    vec2 outside=abs(p.x)>abs(p.z)?vec2(sign(p.x),0.):vec2(0.,sign(p.z));
    float covered=1.;
    if(drift==1.){
      float crest=sin(t*2.3+p.z*4.7-p.x*3.);
      p.y+=.047*crest;
      tint*=.79+crest*.21;
    }else if(drift==2.){
      p.x+=.044*currentWind*sin(t*1.43+p.z*.86+p.y*1.2);
      p.z+=.023*sin(t*.96+p.x);
    }else if(drift==3.){
      float glint=sin(t*2.25+position.y*8.+position.x*.63);
      tint=mix(tint,vec3(1.,.84,.36),.66*smoothstep(.53,.97,glint));
      float wave=1.-smoothstep(.03,.23,abs(position.y-sapWave));
      tint+=vec3(.71,.55,.18)*wave;
    }else if(drift==4.){
      tint*=quietCore*(.99+.25*sin(t*1.36+p.z*6.));
    }else if(drift==5.){
      p.y+=.14*sin(t*.87);
      tint*=.82+.18*quietCore;
    }else if(drift==6.){
      tint*=.88+.21*cos(2.6*t)+.94*rimPulse;
    }else if(drift==7.){
      float tip=smoothstep(-1.08,-.81,p.y);
      p.x+=.058*tip*currentWind*sin(t*2.12+p.x*3.+p.z);
      p.z+=.039*tip*cos(t*1.86+p.z*5.);
    }
    #if BIO_REGION == 0
      if(drift==14.){
        // The top of the hoist cable is pinned. Displace only along the
        // shoreline tangent so the hanging hook cannot enter a ship lane.
        float weight=1.-smoothstep(-.2,.04,p.y);
        p.xz+=vec2(outside.y,-outside.x)*weight*.082*sin(1.53*t)*currentWind;
      }
    #elif BIO_REGION == 1
      vec2 tangent=vec2(outside.y,-outside.x);
      if(drift==8.){
        // The whole wheel turns around the axle in the vertical plane.
        // Reaction changes phase briefly without integrating any deltas.
        float a=-.69*t-.072*rimPulse;
        vec2 spoke=vec2(dot(p.xz,tangent)-station,p.y-(.59*.82-.43));
        vec2 delta=mat2(cos(a),sin(a),-sin(a),cos(a))*spoke-spoke;
        p.xz+=delta.x*tangent;
        p.y+=delta.y;
      }else if(drift==9.){
        float u=fract(station+t*.097);
        float travel=2.7*(u-station);
        p.xz+=travel*tangent;
        p.y+=travel*.135*.82;
        covered=smoothstep(0.,.06,u)*(1.-smoothstep(.94,1.,u));
      }
    #elif BIO_REGION == 2
      if(drift==10.){
        float light=.5+.5*sin(1.82*t+dot(outside,p.zx)*3.);
        tint*=.81+.33*light+rimPulse;
        tint+=vec3(.04,.22,.16)*rimPulse;
      }else if(drift==15.){
        float bend=.035*smoothstep(.16,.58,p.y)*sin(1.32*t+p.x+.16*p.z);
        p.xz+=vec2(outside.y,-outside.x)*bend;
        tint*=1.28+.86*rimPulse;
      }
    #elif BIO_REGION == 3
      if(drift==11.){
        tint*=quietCore*(.88+.12*cos(t*2.3)+.49*rimPulse);
      }else if(drift==12.){
        float wave=.5+.5*sin(t*1.86+outside.x+outside.y*2.);
        float h=.25+.57*wave*wave+.54*rimPulse;
        p.y=.29+max(p.y-.29,0.)*h;
        tint*=quietCore*(.74+.46*wave+.71*rimPulse);
      }
    #endif
    // Retain world-space placement. Cull the *near* backdrop where it
    // would be between the player and a hull. The far rim eases in as a
    // whole while rotating and stays still when the camera is stationary.
    float facing=dot(normalize(cameraPosition.xz),outside);
    visibility=(1.-smoothstep(-.38,.21,facing))*covered;
    if(drift==15.)visibility=.87;
    profileMode=drift;
    lithicPos=position;
    sceneryColor=tint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const landmarkFragment=`
  varying vec3 sceneryColor,lithicPos;
  varying float profileMode,visibility;
  uniform float coastTime,rimPulse;
  float fleck(vec2 cell){
    vec3 v=fract(cell.xyx*vec3(.1739,.1993,.2137));
    v+=dot(v,v.yzx+13.73);
    return fract((v.x+v.y)*v.z);
  }
  void main(){
    if(visibility<.005)discard;
    vec3 p=lithicPos;
    float height=p.y;
    vec2 local=abs(p.x)>abs(p.z)?p.zx:p.xz;
    // Cluster flecks into larger mineral faces. This stays locked to the
    // physical sculpt while tilting and zooming, like the original atlas.
    vec2 faceUV=local*vec2(1.,.89)+height*vec2(.217,1.13);
    float grit=fleck(floor(faceUV*43.));
    float grain=fleck(floor(faceUV*13.));
    float patchTone=fleck(floor(faceUV*6.));
    vec3 mist;
    float haze;
    float fade=visibility;
    vec3 col=sceneryColor*(.65+.39*grit+.31*grain);
    #if BIO_REGION == 0
      float wet=1.-smoothstep(-1.,-.55,height);
      mist=vec3(.019,.082,.124);
      haze=.095+.26*wet;
      float fissure=step(.93,fract((height+local.x*.12)*12.5+.22*grain));
      col+=wet*fissure*vec3(.086,.081,.062);
      col+=smoothstep(.93,.99,grit)*vec3(.15,.12,.059)*(.56+.44*grain);
      col*=.84+.35*patchTone;
      // Reflected whitewater on the waterline only.
      col+=vec3(.20,.27,.26)*step(height,-1.011)*smoothstep(.34,.96,grain);
    #elif BIO_REGION == 1
      mist=vec3(.203,.081,.076);
      haze=.13+.67*(1.-smoothstep(-.61,-.27,height));
      float seam=fract(8.*(height+.035*local.x)+.15*grain);
      if(profileMode>5.5){
        // Painted, abraded tool steel. No rock strata on rotating parts.
        haze*=.45;
        col=sceneryColor*(.75+.36*grain);
        col+=vec3(.104,.069,.046)*step(.94,grit);
        col+=vec3(.29,.12,.025)*rimPulse*step(.7,patchTone);
      }else{
        col*=vec3(1.09,.69,.74)*(.73+.21*patchTone+.33*seam);
        col+=vec3(.138,.051,.021)*step(.914,seam);
      }
      // Match the continuous shell's falloff here. The camera sees
      // an outcrop receding into the iron dust, never a cutaway bottom.
      float radius=max(abs(local.x),abs(local.y));
      float slope=-.98*smoothstep(5.75,9.75,radius);
      float above=height-slope;
      fade*=smoothstep(-.043,.11,above);
      if(profileMode<.5){
        fade*=smoothstep(-.57,-.24,height+.044*grain);
        col*=.52+.20*patchTone;
      }
      col*=mix(vec3(.68,.51,.58),vec3(1.),smoothstep(-.43,-.26,height));
    #elif BIO_REGION == 2
      mist=vec3(.036,.051,.092);
      haze=.16+.14*(1.-smoothstep(.06,.84,height));
      if(profileMode>1.5&&profileMode<2.5){
        if(.54*grain+.46*patchTone<.30)discard;
        fade*=.54+.37*grain;
        float flower=step(.76,grit)*step(.39,grain);
        float leaf=step(.77,grain)*patchTone;
        col*=.46+.28*patchTone+.34*grain;
        col+=vec3(.17,.098,.27)*(flower*.56+leaf*.63);
      }else if(profileMode<.5){
        float bark=fleck(floor(local*vec2(32.,21.)+height*vec2(6.,4.)));
        col*=.71+.63*bark;
      }else if(profileMode>14.5){
        haze=.12;
        col*=.84+.30*patchTone;
      }else if(profileMode>9.5){
        haze=.053;
        col+=vec3(.16,.13,.07)*step(.53,grain);
      }
      fade*=smoothstep(.09,.29,height);
    #else
      mist=vec3(.070,.044,.094);
      haze=.17;
      col*=.73+.58*patchTone;
      float fissure=step(.962,fract(9.*(height+.035*local.x)+.06*grain));
      col+=vec3(.32,.048,.009)*fissure*smoothstep(.41,.92,grain);
      col+=vec3(.33,.036,.003)*(1.-smoothstep(.05,.40,height));
      if(profileMode>10.5){
        float channel=fract(height*3.8+coastTime*1.31+.25*grain);
        col*=.68+.45*channel;
        col+=vec3(.55,.26,.049)*smoothstep(.61,1.,channel);
        haze=.048;
      }
      fade*=smoothstep(.11,.30,height);
    #endif
    if(fade<.01)discard;
    gl_FragColor=vec4(mix(col,mist,haze),fade);
    #include <colorspace_fragment>
  }
`;

// Compose with the existing floor label shader before its conversion to
// display color. New shadows stay beneath the mine digits and warning marks.
function finishSurface(material,kind,uniforms,preamble,operation){
  const old=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 biotopePos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n biotopePos=position;');
    shader.fragmentShader='varying vec3 biotopePos;\n'+preamble+'\n'+shader.fragmentShader.replace(
      '#include <colorspace_fragment>',operation+'\n#include <colorspace_fragment>');
  };
  material.customProgramCacheKey=()=>priorKey+'-biotope-'+kind;
}

// Keep the height field unchanged. The diffuse treatment is a function of
// continuous world coordinates, across all 112 interior terrain boundaries.
// Use one sand ramp on both sides of the imported terrain boundary.
// The flat part of the shore blend samples the same field UVs as the board.
const sandProgram=`
  uniform vec3 operationTint;
  vec3 gradeSand(vec3 c,vec2 p,float edge){
      float outer=smoothstep(3.45,5.2,edge);
      vec3 paint=c*operationTint;
      // A warm edge to the sand, greener grass. Cut the highest-frequency
      // contrast in the centre, keeping the natural contact with the cliff.
      float grass=smoothstep(-.105,.028,c.g-c.r);
      vec3 base=mix(vec3(.51,.325,.136),vec3(.195,.256,.064),grass);
      paint=mix(paint,base,(1.-outer)*.29);
      paint*=mix(vec3(1.035,.968,.86),vec3(.88,1.045,.74),grass);
      float coastSun=smoothstep(-3.7,3.4,p.x-.15*p.y);
      paint*=mix(vec3(1.06,.98,.80),vec3(.89,.86,.98),coastSun);
      float lee=smoothstep(3.2,4.35,edge);
      paint*=mix(vec3(1.),vec3(.865,.895,.976),lee);
      return paint;
  }
`;
const floorProgram=sandProgram+`
  uniform float coastTime,quietCore,ridgeDetail,rimPulse;
  uniform vec4 mineral[3];
  uniform vec4 coverRock[7];
  uniform int liveRocks;
  #if BIO_REGION > 0
  float ridgeHash(vec2 p){
    vec3 cell=fract(p.xyx*vec3(.133,.177,.198));
    cell+=dot(cell,cell.yzx+14.08);
    return fract((cell.x+cell.y)*cell.z);
  }
  // Lithic chips, exposed bark and broken slag are part of the existing
  // sloping shell. Snap the grain to physical texels, never to the display.
  // No new sampling of the diffuse atlases or extra pass over the board.
  vec3 rimMaterial(vec3 c,vec2 p,float edge,float outer){
    vec2 q=floor(p*36.)/36.;
    vec2 wind=mat2(.81,.586,-.586,.81)*q;
    float chip=ridgeHash(floor(wind*vec2(8.,13.)));
    float grit=ridgeHash(floor(wind*31.));
    float shard=ridgeHash(floor(wind*vec2(2.,5.)));
    float seam=sin(2.37*q.x+1.48*q.y)+.37*sin(4.43*q.y-3.2*q.x);
    float shade=.43*chip+.36*grit+.21*shard;
    float quiet=smoothstep(1.04,4.8,edge);
    c*=1.+(shade-.5)*(.112+.215*outer);
    #if BIO_REGION == 1
      // Wind-cut strata in the escarpment. Small sun-facing chips peel
      // away from the main seam and dissolve into iron-coloured dust.
      float cut=edge+.29*seam+.15*shard+.07*chip;
      float stratum=fract(cut*2.13);
      float slope=smoothstep(3.7,4.75,cut);
      float edgeLight=smoothstep(.82,.98,stratum);
      float shadow=1.-smoothstep(.02,.44,stratum);
      float ledge=slope*smoothstep(-.72,.94,seam+.51*shard);
      c*=1.-ledge*(.27*shadow+.11);
      c+=vec3(.12,.041,.018)*ledge*edgeLight*shade;
      float scar=fract(wind.x*1.37+.29*seam+.078*chip);
      float gritBand=smoothstep(.84,.992,scar)*smoothstep(.51,.83,shade);
      c+=vec3(.112,.071,.028)*gritBand*(.24+.76*quiet);
      vec2 faceDir=abs(p.x)>abs(p.y)?vec2(sign(p.x),0.):vec2(0.,sign(p.y));
      float side=dot(p,vec2(faceDir.y,-faceDir.x));
      float rim=1.-smoothstep(-.38,.21,dot(normalize(cameraPosition.xz),faceDir));
      float crest=smoothstep(6.31,7.63,cut+.27*shard)*rim;
      float wet=step(.8,fract(cut*4.8+.19*chip));
      vec3 wall=vec3(.098,.031,.036)*(.54+.37*stratum+.69*shade);
      wall+=vec3(.056,.023,.009)*(wet+.34*chip);
      c=mix(c,wall,crest*(1.-smoothstep(3.2,5.76,abs(side))));
      float billow=smoothstep(.54,.97,sin(wind.x*2.2+seam*.87-coastTime*.76));
      c+=vec3(.105,.044,.021)*outer*billow*(.74+rimPulse);
    #elif BIO_REGION == 2
      // Openings in the violet canopy cast cold, shifting shadows between
      // warm bands of light. Thin amber tributaries follow the outer roots.
      float beam=wind.y*2.06+.17*seam+.24*sin(.69*coastTime+q.x);
      float sun=smoothstep(.26,.98,sin(beam+.27*shard));
      float leaf=smoothstep(.49,.89,shade);
      c*=vec3(.76,.88,1.)+sun*vec3(.34,.26,.12);
      c+=vec3(.068,.086,.036)*(.32+.68*leaf)*sun*(.56+.44*quiet);
      float border=smoothstep(4.06,5.5,edge);
      float shaft=smoothstep(.77,.995,sin(beam+.28*chip));
      c+=vec3(.029,.051,.063)*border*shaft*(.22+.78*leaf);
      // Filter the glow through the colour of the existing blossoms.
      // Keep open moss banks and dark bark free of scattered sparks.
      float bloom=smoothstep(.064,.31,c.b-c.g);
      float sap=.68+.22*sin(1.79*coastTime-wind.x*3.2)+.91*rimPulse;
      c+=vec3(.26,.088,.23)*bloom*border*sap*(.38+.62*leaf);
      c+=vec3(.169,.21,.18)*step(.847,shade)*border*(sun+rimPulse);
    #else
      // A dark clinker crust rafts over the existing lava beds. Veins of
      // liquid between the islands run at a different pace from the slag.
      float heat=smoothstep(.17,.55,c.r-c.b)*smoothstep(3.85,4.62,edge);
      float vein=wind.x*1.78+wind.y*.64+.46*seam+.12*chip;
      float crust=sin(vein*3.23+coastTime*.44)*sin(3.5*q.y+seam*.94-coastTime*.31);
      float plate=smoothstep(.43,.88,crust+.21*shard);
      float lip=1.-smoothstep(.007,.093,abs(crust+.23*shard-.52));
      float fire=.81+.28*sin(vein*3.1+coastTime*2.5)+.45*rimPulse;
      c=mix(c,vec3(.108,.021,.032)*(.7+shade),plate*heat*.70);
      c+=heat*quietCore*vec3(.46,.279,.076)*fire*(lip+.46*shade);
      float fissure=1.-smoothstep(.012,.043,abs(fract(vein*.53)-.5));
      float bank=smoothstep(2.96,4.57,edge+.25*seam);
      c+=vec3(.134,.026,.007)*fissure*bank*step(.53,shard)*quietCore*fire;
      c+=vec3(.09,.015,.003)*bank*rimPulse;
    #endif
    return c;
  }
  #endif
  float propShadow(vec2 d,float lengthX,float widthZ){
    // Project along the same (-10,10,1.5) directional light as the actors.
    vec2 ray=vec2(dot(d,vec2(.989,-.148)),dot(d,vec2(.148,.989)));
    vec2 rel=vec2(abs(ray.x-lengthX*.29)/(lengthX*.76),abs(ray.y)/widthZ);
    float shape=max(rel.x,rel.y)+.26*min(rel.x,rel.y)+.14*ray.x;
    return 1.-smoothstep(.76,1.,shape);
  }
  vec3 lightDistrict(vec3 c,vec2 p){
    float edge=max(abs(p.x),abs(p.y));
    float outer=smoothstep(3.45,5.2,edge);
    vec3 paint=c*operationTint;
    #if BIO_REGION == 0
      paint=gradeSand(c,p,edge);
    #elif BIO_REGION == 1
      paint=mix(paint,vec3(.53,.244,.103),.17*(1.-outer));
      paint*=mix(vec3(1.05,.989,.87),vec3(1.098,.922,.874),outer);
    #elif BIO_REGION == 2
      float slope=p.x-.68*p.y;
      float breakUp=sin(2.16*p.y+.68*sin(p.x+coastTime*.31));
      float shaft=smoothstep(.39,.96,sin(slope*2.1+breakUp*.49));
      paint+=vec3(.059,.057,.018)*shaft*ridgeDetail*(1.-outer);
      float leaves=smoothstep(.006,.128,c.b-.58*c.g);
      paint=mix(paint,paint*vec3(1.37,.87,1.27),leaves*outer);
    #else
      float fire=smoothstep(.09,.54,c.r-c.b);
      vec3 slate=vec3(.81,.94,1.03)*c;
      paint=mix(slate,paint,outer);
      paint+=fire*vec3(.24,.038,.004)*outer*quietCore;
      paint*=1.-.33*(1.-quietCore)*outer*fire;
    #endif
    #if BIO_REGION > 0
      if(ridgeDetail>.5)paint=rimMaterial(paint,p,edge,outer);
    #endif
    if(edge>4.24)return paint;
    float castAmount=0.;
    vec3 glow=vec3(0.);
    for(int j=0;j<3;++j){
      vec2 d=p-mineral[j].xy;
      float big=j==0?1.:0.;
      castAmount=max(castAmount,propShadow(d,.42+.44*big,.19+.13*big)*mineral[j].z);
      float light=max(0.,1.-dot(d,d)*mix(3.2,1.64,big));
      glow+=light*light*mineral[j].z*mineral[j].w*vec3(.32,.075,.54);
    }
    for(int j=0;j<7;++j){
      if(j>=liveRocks)break;
      vec2 d=p-coverRock[j].xy;
      castAmount=max(castAmount,propShadow(d,.60,.33)*coverRock[j].z);
      if(coverRock[j].w>0.){
        float radius=max(abs(d.x),abs(d.y));
        float edgeLight=1.-smoothstep(.014,.048,abs(radius-.418));
        glow+=edgeLight*vec3(.87,.31,.03)*coverRock[j].w;
      }
    }
    return paint*mix(vec3(1.),vec3(.45,.50,.73),castAmount)+glow;
  }
`;

const wetProgram=sandProgram+`
  uniform float coastTime;
  vec3 strataLight(vec3 c,vec3 p){
    float wet=1.-smoothstep(-.92,-.37,p.y);
    float layer=p.y+.12*p.z+.04*sin(4.*p.x+1.3*p.z);
    float seam=smoothstep(.86,.96,fract(layer*7.));
    float shine=smoothstep(.55,.96,sin(2.2*p.x+6.*p.z-coastTime*1.21));
    vec3 stone=c*mix(vec3(1.10,.995,.945),vec3(.56,.77,.90),wet);
    // Use the visible facet of the original terrain. Its dusk-facing
    // shelves catch sky blue while the other side carries the last sunlight.
    vec3 surface=cross(dFdx(p),dFdy(p));
    vec3 n=surface*inversesqrt(max(dot(surface,surface),1.e-14));
    float key=dot(n,vec3(-.782,.612,.117));
    float cliff=1.-smoothstep(.72,.99,n.y);
    float sun=smoothstep(.10,.88,key);
    vec3 arc=mix(vec3(.49,.59,.91),vec3(1.54,1.06,.69),sun);
    stone*=mix(vec3(1.),arc,.96*cliff);
    stone+=wet*shine*vec3(.024,.079,.092);
    stone+=cliff*sun*sun*vec3(.149,.058,.017)*(.50+.78*seam);
    float edge=max(abs(p.x),abs(p.z));
    float toSand=(1.-smoothstep(4.,4.78,edge))*smoothstep(.5,.88,n.y);
    return mix(stone*(1.+(.18*seam-.022)),gradeSand(c,p.xz,edge),toSand);
  }
`;

function tide(water,grade,uniforms,variant){
  if(!water?.uniforms?.coastShore)return;
  water.uniforms.deep.value.setHex(grade.deep);
  water.uniforms.shallow.value.setHex(grade.shore);
  water.uniforms.foam.value.setHex(0xfff5db);
  water.uniforms.currentWind=uniforms.currentWind;
  water.uniforms.reefShift={value:.08*(variant+1)};
  water.uniforms.coastTime=uniforms.coastTime;
  // Reuse the original 512px signed-distance shore and both original wave
  // samples. Short foam streaks break at the wet edge; distant glints run
  // diagonally and diminish on the far side of the screen.
  water.fragmentShader='uniform float currentWind,coastTime,reefShift;\n'+water.fragmentShader.replace(
    '#include <colorspace_fragment>',`
    float promenade=dot(p,vec2(.68,.76));
    float ripple=sin(27.*promenade+coastTime*currentWind*1.9+9.3*spray);
    float sun=smoothstep(.98,.998,ripple)*smoothstep(.52,.90,wave);
    float edge=smoothstep(-.04,.01,d)*(1.-smoothstep(.10,.46,d));
    float bubbles=step(.76,spray*.72+wave*.48);
    vec3 surface=gl_FragColor.rgb;
    // Foam bends around the distant rock shelves, independently of the
    // coastline's signed-distance map. Hull approaches remain open water.
    vec2 outward=abs(p.x)>abs(p.y)?vec2(sign(p.x),0.):vec2(0.,sign(p.y));
    vec2 tanAxis=vec2(outward.y,-outward.x);
    float shelf=dot(p,outward);
    float along=dot(p,tanAxis)-reefShift*(abs(outward.x)>.5?1.:-1.);
    float dReef=length(vec2((shelf-8.28)*1.47,along*.58));
    float laceReef=1.-smoothstep(.03,.14,abs(dReef-(1.+.21*spray+.12*ripple)));
    float reef=1.-smoothstep(-.38,.21,dot(normalize(cameraPosition.xz),outward));
    surface=mix(surface,shallow,.60*reef*(1.-smoothstep(.75,1.48,dReef)));
    surface=mix(surface,foam,reef*laceReef*(.23+.62*wave));
    float lane=1.-smoothstep(.37,2.8,abs(.48*p.x-.87*p.y+1.2));
    float glitter=smoothstep(.76,.99,ripple)*smoothstep(.57,.85,spray);
    surface+=sun*vec3(.52,.396,.197)*smoothstep(.08,.76,d);
    surface+=vec3(.44,.199,.081)*lane*lane*glitter;
    surface=mix(surface,vec3(.72,.96,.95),edge*(.15+.58*bubbles));
    gl_FragColor.rgb=surface;
    #include <colorspace_fragment>
  `);
}

// Prism coordinates are before non-uniform scaling. The reflected bands
// stay on the six facets throughout camera turns, with a pale hot crown
// and a low violet absorption band. The renderer still owns mine pulses.
const finishedCrystals=new WeakSet();
export function finishPrism(material){
  if(!material||finishedCrystals.has(material))return;
  const old=material.onBeforeCompile,prior=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    shader.vertexShader='varying vec3 veinFacet;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nveinFacet=position;');
    shader.fragmentShader='varying vec3 veinFacet;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec2 veinXY=veinFacet.xz;
        float zCrystal=veinFacet.y;
        float veinAngle=atan(veinXY.y,veinXY.x+.0001)*.954929659;
        float lines=1.-smoothstep(.022,.104,abs(fract(veinAngle+.5)-.5));
        float veinGlow=smoothstep(.081,.38,zCrystal);
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        float head=smoothstep(.742,.784,zCrystal);
        float band=1.-smoothstep(.007,.036,abs(zCrystal-.76));
        outgoingLight*=mix(vec3(.48,.34,.66),vec3(.93,.68,1.16),veinGlow);
        outgoingLight+=vec3(.54,.25,.79)*veinGlow*(.70*lines+.86*rim*rim+.57*band);
        outgoingLight+=vec3(.92,.57,.99)*head*(.41+.47*lines+.34*normal.y);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey=()=>prior+'-ore-edges-v1';
  material.needsUpdate=true;
  finishedCrystals.add(material);
}

export function mountScenery(T,i,e,ownMesh){
  const stage=e.stage,art=makeScenery(stage),grade=grades[art.variant];
  const shared={coastTime:{value:0},quietCore:{value:1},currentWind:{value:grade.wind},sapWave:{value:-1},rimPulse:{value:0}};
  const minerals=Array.from({length:3},()=>new T.Vector4(0,0,0,0));
  const cover=Array.from({length:7},()=>new T.Vector4(0,0,0,0));
  const floor={...shared,ridgeDetail:{value:1},operationTint:{value:new T.Vector3().fromArray(grade.sun).lerp(new T.Vector3(1,1,1),.47)},
    mineral:{value:minerals},coverRock:{value:cover},liveRocks:{value:0}};
  for(const o of i.ground.children){
    const m=o.material;
    if(!o.isMesh||!m||Array.isArray(m))continue;
    const key=m.customProgramCacheKey();
    if(key==='corium-mine-floor-v2'){
      finishSurface(m,'field-'+art.zone,floor,'#define BIO_REGION '+art.zone+'\n'+floorProgram,
        'gl_FragColor.rgb=lightDistrict(gl_FragColor.rgb,biotopePos.xz);');
    }else if(key.startsWith('coast-pixel-v1306-')){
      finishSurface(m,'wet',floor,wetProgram,'gl_FragColor.rgb=strataLight(gl_FragColor.rgb,biotopePos);');
    }
  }
  tide(i.water,grade,shared,art.variant);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(art.position,3));
  geo.setAttribute('stoneTone',new T.Float32BufferAttribute(art.color,3));
  geo.setAttribute('drift',new T.Float32BufferAttribute(art.motion,1));
  if(art.zone===1)geo.setAttribute('station',new T.Float32BufferAttribute(art.linkage,1));
  const mat=new T.ShaderMaterial({
    vertexShader:landmarkVertex,fragmentShader:landmarkFragment,uniforms:shared,
    defines:{BIO_REGION:art.zone},side:T.DoubleSide,toneMapped:false,
    // Use the scene depth buffer for terrain intersections. Keeping this
    // backdrop out of the miniature depth rerender also prevents invisible
    // foreground geometry from clipping a carrier during a turn.
    transparent:true,depthWrite:true,forceSinglePass:true
  });
  const mesh=ownMesh(i.ground,geo,mat);
  mesh.name='S1 '+names[art.zone]+' / outer escarpment';
  // ClearGroup owns both GPU resources. Retain only the profile and counters.
  const zone=art.zone,variant=art.variant,triangles=art.position.length/9;
  const sections=art.sections.map(s=>s.label);
  function step(view,scene,time){
    const low=globalThis.CORIUM_VIEW?.quality==='low';
    const moving=!view.reduced&&!low;
    shared.coastTime.value=moving?Math.floor(time*18)/18:0;
    floor.ridgeDetail.value=low?0:1;
    const env=scene.environment;
    let response=0;
    if(moving&&zone&&env?.cues){
      const effect=zone===1?'fall':zone===2?'bloom':'pulse';
      for(const cue of env.cues){
        const age=time-cue.at;
        if(cue.type===effect&&age>=0&&age<1.14){
          const fade=clamp((1.14-age)/.94);
          response=Math.max(response,clamp(age/.2)*fade*fade*(3-2*fade));
        }
      }
    }
    shared.rimPulse.value=response;
    shared.quietCore.value=zone===3&&env?.warning?(scene.phase==='action'?.40:.73):1;
    const bloom=zone===2&&moving&&env?.cues?.find(c=>c.type==='bloom'&&time>=c.at&&time-c.at<.87);
    shared.sapWave.value=bloom?1.18-1.4*(time-bloom.at)/.87:-1;
    const deposits=scene.mines||[];
    for(let j=0;j<3;j++){
      const pos=deposits[j],active=env?.kind==='vein'&&env.current===j;
      const level=(j===0?.96:.68)+(active?.52:0)+(moving?.07*sin(time*1.7+j):0);
      minerals[j].set((pos?.[0]??0)-3.5,(pos?.[1]??0)-3.5,pos?1:0,level);
    }
    const obstacles=scene.obstacles||[];
    let count=0;
    for(const pos of obstacles){
      if(count>=cover.length)break;
      const rock=env?.kind==='rockfall'?env.rocks?.find(r=>r.x===pos[0]&&r.y===pos[1]):null;
      const landed=rock?.at!=null&&!view.reduced?clamp((time-rock.at-0.42)/0.32):1;
      const strength=rock?.maxHP ? .78+.22*clamp(rock.hp/rock.maxHP):1;
      cover[count++].set(pos[0]-3.5,pos[1]-3.5,landed*strength,landed<1?1:0);
    }
    floor.liveRocks.value=count;
  }
  return {step,info:()=>({key:names[zone],zone:names[zone],variant:variant+1,triangles,sections:sections.slice(),batches:1})};
}
