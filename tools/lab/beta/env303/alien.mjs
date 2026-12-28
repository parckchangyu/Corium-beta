// Compiled into districtPlan. Paired vanes surround a floating split crystal.
export function quarry(){
  const light=[0x71ebef,0xffb7ea,0x9b9fff,0xffbf79,0xb0ffcb][variant];
  const stone=[0x513452,0x423452,0x352945,0x533344,0x312f42][variant];
  const spin=phase*.3,centers=variant===3?[-.22,.22]:[0];
  for(let j=0;j<7;j++){
    const a=spin+2*PI*j/7;
    facet303(.49*cos(a),.04,.26*sin(a),.32,.19+.07*cos(a*4),.24,
      j%2?stone:0x8c4843,-a,.28*sin(a),0,.62);
  }
  for(const sign of [-1,1]){
    const n=[4,3,5,3,4][variant];
    for(let j=0;j<n;j++){
      const f=j/(n-1),sweep=[.37,.16,.47,.12,.32][variant];
      const x=sign*(.57-sweep*f*f),y=.17+f*(variant===2?.51:.47);
      const z=.13*sin(spin+f*3)*sign,tilt=sign*(.1+f*1.12);
      facet303(x,y,z,.175,.215,.216,stone,spin,tilt,0,.39);
      facet303(x-sign*.038,y+.031,z-.093,.079,.13,.061,light,spin,tilt,0,.51,.47,f);
    }
  }
  for(const x of centers){
    const h=variant===1?.36:.228,w=variant===3?.182:.269;
    for(const sign of [-1,1])
      facet303(x,.442+sign*(.027+h/2),0,w,h,w,sign>0?light:0x875da1,spin,0,piston,.96*sign,.28);
    facet303(x,.442,0,w*.85,.028,w*.85,0xffeed9,spin,0,piston,0,.63);
  }
  for(let j=0;j<5;j++){
    const a=j*2.4+spin;
    facet303(.37*cos(a),.21+.10*sin(a),.23*sin(a),.057,.106,.055,light,-a,.6,rubble,.87,.34,j*1.38);
  }
}

// Compiled into makeScenery. Two sections per ridge, sculpted in local cells.
export function rift(k,mirror){
  const hue=[0x6afff4,0xffa9dc,0xbda6ff,0xffc790,0x9fffc1][variant];
  const slate=[0x251e36,0x493451,0x86516b,0xad7074];
  const arc=[1.09,.73,1.34,.95,1.17][variant],turn=variant*1.13+k*.73;
  const n=mirror?5:7;
  for(let j=0;j<n;j++){
    const f=j/(n-1),x=(f-.5)*2.16,z=.135*cos(turn+f*6);
    const rise=.48+.52*Math.abs(2*f-1)+.19*sin(turn+j*3);
    strata(x,-.44,z,.34,rise+.38,.38,slate,[[0,1],[.54,.84],[1,.35,-x*.47]],0,5,.13);
    rod([x,.01,z+.26],[x*.89,rise-.12,z+.18],.057,hue,VEIN,.018);
  }
  for(const sign of [-1,1]){
    const point=(j,r)=>[sign*r*cos(j*arc/5),.39+.94*r*sin(j*arc/5),sign*.18*sin(turn+j*.68)];
    for(let j=0;j<5;j++){
      const r=mirror?.72:1.04;
      rod(point(j,r),point(j+.89,r),.27-.018*j,slate[1+j%2],0,.19-.016*j);
      rod(point(j,r-.14),point(j+.78,r-.14),.046,hue,VEIN,.024);
    }
  }
  for(let j=0;j<(mirror?3:5);j++){
    station=j*2.4+turn;
    const r=j?.47:0,x=r*cos(station),z=.37*sin(station);
    const h=j?.15:.39,y=j?.77+.23*sin(station):.84;
    for(const sign of [-1,1])rod([x,y+.019*sign,z],[x,y+h*sign,z],h*.85,
      j?0xc28ca7:sign>0?hue:0x896bc1,j?SHARD:HEART,.012);
  }
  station=0;
}
