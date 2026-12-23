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
  const position=[],color=[],motion=[],sections=[];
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
    if(zone===1){y=y*.62-.44;v*=.76}
    if(zone===2){y=y*.56;v*=.84}
    if(zone===3)y=y*.72-.06;
    const x=v-distance,z=u+shift;
    switch(side){
      case 0:return [x,y,z];
      case 1:return [-z,y,x];
      case 2:return [-x,y,-z];
      default:return [z,y,-x];
    }
  }
  function face(a,b,c,hex,movement=0,shade=1,d=null){
    const A=world(a),B=world(b),C=world(c),D=d&&world(d);
    const n=norm(cross(diff(B,A),diff(C,A)));
    // Warm left key, cool sky, a narrow highlight on upward-facing edges.
    const lit=clamp(-n[0]*.709+n[1]*.699+n[2]*.102);
    const bounce=Math.max(0,n[1]),self=movement===SAP||movement===EMBER||movement===LANTERN;
    const [r,g,bl]=rgb(hex),t=(self?1:.46+.33*bounce+.73*lit)*shade;
    const red=r*t*(self?1:grade.sun[0]*(.81+.30*lit));
    const green=g*t*(self?1:grade.sun[1]*(.91+.12*lit));
    const blue=bl*t*(self?1:grade.sun[2]*(1.22-.31*lit));
    const put=p=>{position.push(p[0],p[1],p[2]);color.push(red,green,blue);motion.push(movement)};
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
    rod(tip,hook,.021,tie);block(...hook,.10,.13,.10,0xf4a44b);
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
    const bed=0x3c3037,frame=0x734136,brass=0xe8974f,edge=0xffc174;
    const x0=.53,y0=.49,rad=.49,arc=(a,r,z=.17)=>[x0+cos(a)*r,y0+sin(a)*r,z];
    block(-.57,.08,0,.78,.16,.43,bed);
    block(-.64,.19,0,.50,.26,.38,brass);
    block(-.64,.225,.20,.37,.13,.02,bed);
    block(-.70,.35,0,.52,.058,.40,frame);
    for(const v of [-.16,.10]){
      rod([-1.56,.78,v],[x0,y0,v],.10,bed);
      rod([-1.56,.92,v],[x0,y0+.12,v],.05,brass);
      rod([-.92,.13,v],[-.65,1.09,v],.08,frame);
      rod([-.24,.17,v],[-.65,1.09,v],.08,frame);
      rod([-.65,1.09,v],[x0,y0,v],.019,bed);
      for(let n=0;n<10;n++){
        const c=n/10;
        rod([-1.56+c*2.1,.78-c*.29,v],[-1.46+c*2.1,.92-c*.29,v],.027,brass);
      }
    }
    for(let n=0;n<16;n++){
      const a=n*TAU/16,b=a+TAU/16;
      rod(arc(a,rad),arc(b,rad),.099,frame);
      if(n%2===0){
        rod(arc(a,.075),arc(a,rad),.058,bed);
        rod(arc(a,rad),arc(a+.10,rad+.09),.115,brass);
        rod(arc(a+.10,rad+.09),arc(a+.26,rad+.09),.062,edge);
      }
    }
    rod(arc(0,0,-.22),arc(0,0,.24),.28,brass);
    block(-1.47,.63,0,.34,.38,.40,bed);
    for(let j=0;j<3;j++)rod([-1.59+.11*j,.54,.21],[-1.54+.11*j,.65,.21],.047,brass);
    block(-.65,1.10,0,.075,.081,.08,k>1?0xffb75e:0xffedac,LANTERN);
  }
  function quarry(k){
    place(k,7.98,(k%2?-1:1)*(.04+.041*variant),'mineworks');
    for(let j=0;j<7;j++){
      const x=(j-3)*.58,z=(random()-.5)*.36;
      const h=2.18+random()*.16-Math.pow(Math.abs(j-3)/3,3)*.23;
      strata(x,-1.47,z,.77,h-.63,.84,ironBands,[[0,1],[.33,.92],[.63,.85],[.77,.74],[1,.59]],0,7,.043);
      for(let l=0;l<2;l++){
        const dx=x-.19+l*.37,r=.13+.19*random();
        const cap=h-2.24-random()*.25;
        strata(dx,-1.40,.70+(random()-.5)*.21,r,1.40+cap,.35,ironBands,
          [[0,1],[.39,.96],[.63,.92],[.83,.77],[1,.72]],0,5,.11);
        chunk(dx+.04,cap-.10,.62,r*.54,.16,r*.69,ironBands);
      }
    }
    if(!(k%2))digger(k);
    else{
      // Conveyor truss on the opposite rim. No conveyors meet the playfield.
      for(let n=0;n<3;n++){
        const x=-1.1+n*1.1,y=.7+.17*n;
        for(const j of [-1,1]){
          rod([x+j*.18,-.15,0],[x+j*.12,y,0],.075,0x693b30);
          rod([x+j*.17,.04,0],[x-j*.12,y,0],.043,0xb56942);
        }
      }
      rod([-1.66,.58,0],[1.6,1.13,0],.18,0x563638);
      rod([-1.66,.69,0],[1.6,1.24,0],.068,0xec9d54);
      block(.75,1.03,0,.32,.4,.36,0x6a4033);
      block(.75,1.22,0,.37,.072,.40,0xffbe6e);
    }
  }

  const bark=[0x302638,0x4e3842,0x674144,0xa37562];
  const iris=[0x302a63,0x68469a,0x9168d2,0xbc9aec];
  const periwinkle=[0x192343,0x264972,0x556fae,0x8da5df];
  function grove(k){
    place(k,7.94,(k%2?-.75:.75)*(variant*.07+.23),'amberwood');
    const shift=k%2?-1:1;
    const stem=[[0,-.22,0],[shift*.08,.25,0],[shift*-.15,.6,.04],[shift*-.31,1.01,.06],[0,1.47,0]];
    for(let j=1;j<stem.length;j++)rod(stem[j-1],stem[j],.95-.12*j,bark[j%3],0,.83-.12*j);
    // Spiral bark flutes wind along the change in centreline. Amber sap
    // follows a narrow fissure to the massive folded roots below.
    for(let j=0;j<10;j++){
      const a=j*TAU/10;
      const points=stem.map(([x,y,z],l)=>{
        const d=.40-.061*l,t=a+.24*l;
        return [x+d*cos(t),y,z+d*sin(t)];
      });
      for(let l=1;l<points.length;l++){
        rod(points[l-1],points[l],.185-.028*l,bark[(j*7+l)%3],0,.14-.025*l);
        if(j===1||j===3||j===8){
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
        for(let j=0;j<2;j++){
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
        for(let j=0;j<4;j++){
          const u=x+(random()-.5)*.5,w=z+.34+.21*random(),len=.51+.56*random();
          const hue=tone[(l+j)%2+2];
          // Tapered hanging racemes with individual pairs of leaves.
          const a=[u,y,w],b=[u+s*.09,y-len,w+.13];
          rod(a,b,.038,0x684f8b,LEAF,.02);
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
  }
  function basin(k){
    place(k,8.43,(k%2?-.29:.29),'basalt');
    for(let l=0;l<8;l++){
      const x=(l-3.5)*.55,y=.14+random()*1.18,z=.15+random()*.48;
      for(let j=0;j<3;j++){
        const dx=x+(j-1)*.18,dz=z+.33+random()*.14;
        strata(dx,-.45,dz,.17,.45+y*random()*.68,.19,basalt,[[0,1],[.76,.88],[.94,.84],[1,.67]],0,5,.16);
      }
      const r=.25+.26*random();
      strata(x,-.4,z,r,y+.38,r,basalt,[[0,1],[.79,.95],[.93,.87],[1,.76]],0,6,.09);
      const a=[x+r*.09,y*.85,z+r*.81],b=[x-r*.09,y*.41,z+r*.86];
      rod(a,b,.038,0xff682c,EMBER,.068);
      rod(b,[x+.07,.08,z+r*.88],.055,0xff9a37,EMBER);
      if(!(l%2))rod([x-.21,.12,z+r*.83],[x+.24,.11,z+r*.8],.053,0xff7a22,EMBER);
    }
    // Broken floating shards have a lit underside and dark top. The very
    // same displacement is used for every vertex of a shard.
    for(let n=0;n<3;n++){
      const x=(n-1)*1.46,r=.31+.15*random(),z=-.38;
      strata(x,.50+.19*random(),z,r,.78+random()*.40,r*.89,
        [0xe26232,0x5f3542,0x27243b,0x353045,0x65546a],
        [[0,.12],[.18,.73],[.24,.88],[.94,.97,.1],[1,.77,.1]],SLATE,6,.1);
      chunk(x+.44,.54,z+.07,.12,.24,.115,basalt,SLATE);
      chunk(x-.50,.85,z+.04,.064,.12,.073,basalt,SLATE);
    }
  }
  for(let k=0;k<4;k++)[quay,quarry,grove,basin][zone](k);
  for(let j=0;j<sections.length;j++)sections[j].count=(sections[j+1]?.first??position.length/3)-sections[j].first;
  return {position,color,motion,sections,zone,variant};
}

// Quantised time on foliage and water; rigid fragments move as one piece.
// Non-essential motion stops on reduced-motion and low-power settings.
const landmarkVertex=`
  attribute vec3 stoneTone;
  attribute float drift;
  varying vec3 lithicPos;
  varying float profileMode,visibility;
  uniform float coastTime,quietCore,currentWind,sapWave;
  varying vec3 sceneryColor;
  void main(){
    float t=coastTime;
    vec3 p=position;
    vec3 tint=stoneTone;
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
      tint*=.88+.21*cos(2.6*t);
    }else if(drift==7.){
      float tip=smoothstep(-1.08,-.81,p.y);
      p.x+=.058*tip*currentWind*sin(t*2.12+p.x*3.+p.z);
      p.z+=.039*tip*cos(t*1.86+p.z*5.);
    }
    // Retain world-space placement. Cull the *near* backdrop where it
    // would be between the player and a hull. The far rim eases in as a
    // whole while rotating and stays still when the camera is stationary.
    vec2 outside=abs(p.x)>abs(p.z)?vec2(sign(p.x),0.):vec2(0.,sign(p.z));
    float facing=dot(normalize(cameraPosition.xz),outside);
    visibility=1.-smoothstep(-.38,.21,facing);
    profileMode=drift;
    lithicPos=position;
    sceneryColor=tint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const landmarkFragment=`
  varying vec3 sceneryColor,lithicPos;
  varying float profileMode,visibility;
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
      float seam=fract(11.*(height+.035*local.x)+.26*grain);
      col*=vec3(1.09,.69,.74)*(.73+.21*patchTone+.33*seam);
      col+=vec3(.138,.051,.021)*step(.914,seam);
      // Match the continuous shell's falloff here. The camera sees
      // an outcrop receding into the iron dust, never a cutaway bottom.
      float radius=max(abs(local.x),abs(local.y));
      float slope=-.98*smoothstep(5.75,9.75,radius);
      float above=height-slope;
      fade*=smoothstep(-.012,.18,above)*smoothstep(-.62,-.39,height);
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
      }
      fade*=smoothstep(.09,.28,height);
    #else
      mist=vec3(.070,.044,.094);
      haze=.17;
      col*=.73+.58*patchTone;
      float fissure=step(.944,fract(13.*(local.x+height*.18)+.11*grain));
      col+=vec3(.40,.069,.01)*fissure*smoothstep(.41,.92,grain);
      col+=vec3(.33,.036,.003)*(1.-smoothstep(.05,.40,height));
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
  uniform float coastTime,quietCore,ridgeDetail;
  uniform vec4 mineral[3];
  uniform vec4 coverRock[7];
  uniform int liveRocks;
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
      if(edge>6.6){
        // Slow, uneven shelves beneath the digger. These stay on the
        // existing background, avoiding an isolated floating dais.
        vec2 faceDir=abs(p.x)>abs(p.y)?vec2(sign(p.x),0.):vec2(0.,sign(p.y));
        float u=dot(p,vec2(faceDir.y,-faceDir.x));
        float away=1.-smoothstep(-.38,.21,dot(normalize(cameraPosition.xz),faceDir));
        float reach=(edge-8.07)+.088*sin(u*2.8)+.055*sin(u*6.2);
        float dust=1.-smoothstep(.16,1.18,abs(reach));
        float strata=.5+.5*sin(reach*18.+.67*sin(u*1.23));
        float bench=away*(1.-smoothstep(1.19,3.85,abs(u)))*dust;
        paint=mix(paint,vec3(.166,.062,.062)*(.71+.49*strata),bench*.73);
      }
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
  const shared={coastTime:{value:0},quietCore:{value:1},currentWind:{value:grade.wind},sapWave:{value:-1}};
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
      const landed=rock?.at!=null&&!view.reduced?clamp((time-rock.at)/.32):1;
      const strength=rock?.maxHP ? .78+.22*clamp(rock.hp/rock.maxHP):1;
      cover[count++].set(pos[0]-3.5,pos[1]-3.5,landed*strength,landed<1?1:0);
    }
    floor.liveRocks.value=count;
  }
  return {step,info:()=>({key:names[zone],zone:names[zone],variant:variant+1,triangles,sections:sections.slice(),batches:1})};
}
