// These functions are compiled into the local districtPlan scope. A positive
// cut narrows the upper end, a negative one the root. Vertices always remain
// within the original box, including when the tapered faces catch the light.
export function facet303(x,y,z,w,h,d,color,yaw,tilt,motion,cut,glow=0,offset=0){
  block(x,y,z,w,h,d,color,motion,yaw,tilt,offset);
  const b=blocks[blocks.length-1];
  b.cut=cut;b.glow=glow;
}

// Shells made of concentric fans. The inner rib rises through the outer
// carapace and ends in a luminous pearl. Leave gaps between individual fans.
export function shore(small){
  const shell=[0x3478ac,0x4261a9,0x287c91,0x614b9e,0x456798][variant];
  const light=[0x50f1d3,0x89ddff,0x92f6c3,0x86d5ff,0x71ffeb][variant];
  const fruit=[0xff926b,0xf8ac6e,0xff7799,0xffae82,0xff7192][variant];
  const count=small?4:7,size=small?.74:1,spin=.34*variant+.61*side;
  for(let j=0;j<count;j++){
    const a=spin+j*2*PI/count,c=cos(a),s=.66*sin(a);
    const h=size*(.48+.13*sin(j*2.4+phase)+.05*(variant%2));
    const r=size*(.277+.035*cos(j*1.7));
    facet303(r*c,.12,r*s,.31,.35,.27,j%2?0x253255:0x1f4869,-a,-.55,0,.47);
    facet303(r*c,.16+h*.37,r*s,.135,h,.23,shell,-a,-.49,sea,.67);
    facet303((r+.135*size)*c,.177+h*.73,(r+.135*size)*s,.098,.17,.173,
      j%3?light:fruit,-a,-.43,sea,.89,.62,j*1.19);
  }
  const h=size*(.74+.078*cos(phase+variant));
  facet303(0,.17,0,.44,.41,.45,0x213655,spin,0,0,.42);
  facet303(0,h*.58,0,.26,h*.63,.25,0x407188,spin,0,sea,.7);
  facet303(0,h-.042,0,.275,.24,.27,fruit,spin,0,sea,-.81,.21);
  facet303(0,h+.142,0,.275,.14,.27,0xffddac,spin,0,lamp,.91,.6);
  for(let j=0;j<8;j++){
    const a=spin+j*PI/4,r=(small?.437:.64)+.025*sin(j*5);
    facet303(r*cos(a),.027,r*sin(a)*.77,.27+.13*sin(j),.026,.053,
      j%3?0x479ba5:light,-a-PI/2,0,foam,.64,.21,j*1.9);
  }
  for(let j=0;j<3;j++){
    const a=j*2.4+spin;
    facet303(.36*cos(a),h*.66+.10*j,.33*sin(a),.053,.073,.056,light,
      -a,.41,pollen,.68,0,j*2.27);
  }
}

// The secondary outcrops take the place of the small duplicate in each
// corner. The principal mining machine, flower or volcanic vent remains.
export function satellite303(){
  const turn=side*.66+variant*.93;
  if(region===1){
    // A floating split nodule, captured between two opposite magnetic arcs.
    const copper=[0xf9a34b,0xff9473,0xf1c16a,0xff9e68,0xffbd65][variant];
    for(let j=0;j<4;j++){
      const a=turn+j*PI/2,h=.17+.09*cos(a*4);
      facet303(.29*cos(a),.035,.21*sin(a),.36,h+.13,.23,j%2?0x763837:0x483043,-a,-.34,0,.45);
    }
    for(const s of [-1,1]){
      const yaw=.23*cos(turn),c=cos(yaw),z=-sin(yaw);
      for(let j=0;j<4;j++){
        const a=-1.03+j*.58,r=.435;
        facet303(s*c*r*cos(a),.373+r*sin(a),s*z*r*cos(a),.086,.267,.104,
          j%2?0x76394a:0xb85b32,yaw,s*a,0,.25);
        facet303(s*c*(r-.048)*cos(a),.373+(r-.048)*sin(a),s*z*(r-.048)*cos(a),
          .033,.214,.075,copper,yaw,s*a,0,.12,.59,j*1.31+s);
      }
    }
    facet303(0,.301,0,.337,.231,.318,0x31516a,turn,0,slag,-.85);
    facet303(0,.446,0,.338,.058,.319,0x8efbff,turn,0,slag,.05,.81);
    facet303(0,.578,0,.332,.208,.314,0x478ba5,turn,0,slag,.89);
  }else if(region===2){
    // A two-layer, offset corolla. Warm nectar and pale anthers above
    // folded turquoise leaves, with the existing pollen and bloom clocks.
    const petal=[0xff936b,0xe67faa,0xffad70,0xec797d,0xf08ab8][variant];
    for(let j=0;j<8;j++){
      const a=turn+j*PI*.25,c=cos(a),s=sin(a),r=.275+.042*sin(j*3.72);
      facet303(r*c,.126,r*s,.169,.612,.221,j%2?0x22675c:0x359587,-a,-1.07,bud,.89);
      facet303(r*.79*c,.302+.042*sin(a*5),r*.79*s,.137,.491,.192,
        j%2?petal:0xeb637e,-a,-.74,bud,.79,.22,j*1.78);
      facet303(r*.41*c,.462,r*.41*s,.078,.34,.119,
        j%2?0xffd193:petal,-a,-.433,bud,.86,.34,j*.63);
    }
    facet303(0,.435,0,.21,.30,.212,0xbd4d59,turn,0,bud,-.53);
    facet303(0,.591,0,.215,.115,.217,0xffebb5,turn,0,bud,.65,.48);
  }else{
    // Tilted plates over a hot fissure. The skin on either side is
    // separated by a thinner molten band sharing the rock's vertical drift.
    for(let j=0;j<7;j++){
      const a=turn+j*2.4,c=cos(a),s=sin(a),r=.30+.035*cos(j*4);
      const h=.277+.114*sin(a*2.5),tilt=-.43-.13*cos(j*3),v=sin(-tilt),w=cos(tilt);
      const segment=(y,length,width,hex,cut,glow=0)=>{
        facet303((r+y*v)*c,y*w-.023,(r+y*v)*s,width,length,width,hex,
          -a,tilt,0,cut,glow,j*1.83);
      };
      segment(.5*h,h,.211,j%2?0x382640:0x4c394c,-.23);
      segment(h+.029,.060,.215,j%2?0xff7d42:0xffad55,.06,.84);
      segment(h+.121,.135,.205,0x7e4452,.76);
    }
    facet303(0,.11,0,.42,.24,.433,0xa73937,turn,0,0,.25);
    facet303(0,.265,0,.337,.176,.33,0xff9932,turn,0,melt,.61,.37);
    facet303(0,.542,0,.22,.248,.226,0x582535,turn,.57,slag,.37);
    facet303(0,.678,0,.119,.106,.133,0xffce71,turn,.57,slag,.68,.56);
  }
  const count=region===1?0:5;
  for(let j=0;j<count;j++){
    const a=turn+j*2.4;
    facet303(.387*cos(a),.32+.045*sin(a),.311*sin(a),.05,.093,.055,
      region===2?0xffe291:0xff9037,-a,.55,region===2?pollen:cinder,.81,.26,j*1.37);
  }
}
