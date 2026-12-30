// terrain/sculpt.py bakes these four meshes with Blender. Each vertex has
// 12 fractional position bits and an ambient occlusion value. Each triangle
// has a flat sRGB brush colour, motion type and a detail-group index.
;globalThis.CoriumLandmarks=(()=>{
  'use strict';
  const source='__LANDMARK_DATA__';
  let view;
  function decode(){
    if(source[0]==='_')return null;
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const bytes=new Uint8Array(Math.floor(source.length*3/4));
    let a=0,n=0,bits=0;
    for(let i=0;i<source.length&&source[i]!=='=';i++){
      a=(a<<6)|alphabet.indexOf(source[i]);
      bits+=6;
      if(bits>=8)bytes[n++]=a>>>(bits-=8);
    }
    const data=new DataView(bytes.buffer,0,n);
    if(data.getUint32(0)!==0x52494d31)throw Error('Unrecognized rim mesh');
    return data;
  }
  return function landmarks(stage,low,points,tones,motion){
    if(!Number.isInteger(stage)||stage<1||stage>20)return;
    const data=view??=decode();
    if(!data)return;
    const region=Math.floor((stage-1)/5),v=(stage-1)%5;
    const u16=i=>data.getUint16(i,true);
    const pos=i=>data.getInt16(i,true)/4096;
    let first=4;
    for(let k=0;k<region;k++)first+=4+u16(first)*7+u16(first+2)*10;
    const vertices=first+4,faces=vertices+u16(first)*7,end=faces+u16(first+2)*10;

    // Set the outward side of the rock just beyond the level landing. Do
    // not wrap a triangle across the corner, even on the two low headlands.
    function place(sx,sz,swap,small,along,depth,size,height,slope,mirror,light){
      for(let f=faces;f<end;f+=10){
        const tag=data.getUint8(f+9),kind=tag&3,group=tag>>2;
        if(group>>1!==small||low&&(group&1))continue;
        const r=data.getUint8(f+6),g=data.getUint8(f+7),b=data.getUint8(f+8);
        for(let j=0;j<6;j+=2){
          const p=vertices+7*u16(f+j);
          const u=pos(p)*size*mirror,w=pos(p+2)*size;
          const a=Math.max(2.38,along+u-w*slope);
          const y=pos(p+4)*height-.038;
          // Low promontories can fit entirely beyond the pick plane.
          // Fan their crowns outward at bake time so a foreground leaf
          // or crystal tip never hits the tactical clipping plane on orbit.
          const profile=small?5.19+1.54*Math.max(0,y):5.08;
          const d=Math.max(profile,depth+w+u*slope);
          points.push(sx*(swap?a:d),y,sz*(swap?d:a));
          const k=(kind>=2?1:light*data.getUint8(p+6)/218)/255;
          tones.push(Math.min(1,r*k),Math.min(1,g*k),Math.min(1,b*k));
          motion.push(kind);
        }
      }
    }

    // Alternate the outward slope, bank and aspect while keeping tall
    // silhouettes off the combat log in the opening camera position.
    const side=v===3||v===1?-1:1,tilt=[.13,-.21,.19,-.09,.08][v];
    const stretch=[1.03,.94,1.075,.96,1.04][v];
    const height=[.98,.88,.94,1.02,1][v];
    place(-1,1,false,0,4.61+.087*v,5.81,stretch,height,tilt,side,.97);
    place(1,-1,true,1,4.91-.13*v,5.71,1.29,1.03,.18,-side,.96);
    place(1,-1,false,1,4.14+.08*v,5.64,.86,.81,-.17,side,.9);
    place(-1,-1,v===3,1,4.73,5.64,.96,.69,tilt,1,.91);
    place(1,1,v!==2,1,4.77,5.58,1.08,.6,-tilt,-1,.85);
    if(!low&&v>1)place(-1,1,true,1,4.63,5.54,.91,.63,-.06,side,.91);
    return true;
  };
})();
