// One 40-texel-per-cell stamp for the full board. Compute geology once at
// stage load. The ground shader only has to read one packed RGBA texel.
// No borders, per-cell tiling or simulation RNG. Y runs towards world +Z.
import {land} from './diorama-land.mjs';
export const size=320;
const {floor,round,min,max,abs,sin,imul}=Math;
const clamp=v=>min(1,max(0,v));
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function grain(x,z,seed){
  let a=imul(x,0x7589ac35)^imul(z,0x9263df4d)^seed;
  a=imul(a^(a>>>15),0x175eb32d);
  return ((a^(a>>>16))>>>0)/4294967296;
}
function noise(x,z,seed){
  const i=floor(x),j=floor(z),u=ease(x-i),v=ease(z-j);
  return (1-v)*((1-u)*grain(i,j,seed)+u*grain(i+1,j,seed))
       +v*((1-u)*grain(i,j+1,seed)+u*grain(i+1,j+1,seed));
}
// Nearest two grains determine a fractured plate. A change of aspect makes
// narrow plates on the quarry face and broader blocks of chilled basalt.
function gap(x,z,seed){
  const i=floor(x),j=floor(z);
  let a=10,b=10;
  for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
    const dx=x-u-.15-.7*grain(u,v,seed),dz=z-v-.15-.7*grain(u,v,seed^0xba235);
    const d=dx*dx+dz*dz;
    if(d<a){b=a;a=d}else if(d<b)b=d;
  }
  return Math.sqrt(b)-Math.sqrt(a);
}
export function inlay(stage){
  const data=new Uint8Array(size*size*4),surface=land(stage);
  const zone=floor((stage-1)/5),seed=imul(stage,0x98c63427);
  const h=surface.height;
  // Heights below and above a sample along the key light. The two rays
  // give relief to the lee side of an escarpment without a shadow map.
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=8*(i+.5)/size-.5,z=8*(j+.5)/size-.5;
    const px=x-3.5,pz=z-3.5;
    const t=4*size*j+4*i,y=h(x,z);
    const sand=grain(i,j,seed),l=grain(i>>1,j>>1,seed);
    const swirl=noise(x*1.3,z*1.3,seed);
    const n=noise(x*4.6,z*4.6,seed),f=noise(x*11.3,z*11.3,seed);
    const g=.51*swirl+.32*n+.17*f;
    const back=h(x-.24,z+.30)-y,far=h(x-.53,z+.7)-y;
    const front=h(x+.13,z-.18)-y;
    const shadow=ease(max((back-.6)/4.6,(far-2.1)/6.1));
    const rim=ease((.44*back+front-.1)/1.2);
    let tone=1-.42*shadow-.22*rim+.33*(g-.5)+.13*(sand-.5);
    let paint=0,light=0,accent=0;
    // Give the tactical centres some visual rest. The remaining detail
    // crosses shared edges continuously without tracing a square.
    const q=(x-round(x))**2+(z-round(z))**2;
    const calm=.31+.69*ease(q/.14);
    if(zone===0){
      // Thin films of brine collect in hollows. A broken lip of dry salt
      // catches the light around each pool. Raised dunes keep their ripples.
      const tide=.68-1.95*swirl+.38*(n-.5)+.23*(f-.5)-y*.25;
      const film=ease((tide-.05)/.47);
      const salt=1-ease(abs(tide-.12)/.112);
      const line=sin(px*29+pz*17+swirl*6+n*1.21+y*.95);
      tone*=1+.10*line*ease((g-.3)/.25)-.14*salt;
      paint=film*(.46+.31*swirl+.07*sand);
      light=clamp(.39*salt*(.25+n)+film*(.07+.43*(line>.9&&l>.46)));
      accent=ease((g-.52)/.22)*ease((y+.3)/4);
    }else if(zone===1){
      const cut=gap(.98*x-.55*z+.39*n,1.07*x+1.84*z+.22*f,seed);
      const ridge=ease((Math.max(y,back*1.62)+.6)/6);
      const stratum=sin(y*1.36+x*2.7+z*1.84+swirl*4.1+n+.63*f);
      const fault=1-ease(cut/.18);
      const band=ease((stratum-.3)/.67)*(.14+.86*ridge);
      tone*=1-fault*(.1+.39*ease((g-.37)/.21))+.07*stratum;
      paint=band*.75;
      light=(1-ease(abs(cut-.073)/.055))*ease((g-.47)/.21)*(.18+.69*l);
      accent=ease((.48-g)/.18)*(.35+.65*ridge);
    }else if(zone===2){
      // Moss stipple, leaf litter and a shallow cyan spring between banks.
      const moss=.28*g+.24*f+.27*n+.21*l;
      const pools=ease((-y+2.15*(swirl-.56)+1.35*(n-.6)+.61*(f-.5)-.68)/2.6);
      tone*=.82+.31*ease((moss-.33)/.3)+.22*(l-.5);
      paint=.86*pools;
      light=ease((moss-.622)/.105)*(.16+.75*grain(i>>1,j>>1,seed^0x18))
        +pools*(.083+.37*(sand>.91));
      accent=ease((moss-.41)/.28)*(.46+.54*ease((y+1)/4));
    }else{
      const cut=gap(1.13*x+.34*n+.095*f,1.12*z+.32*swirl+.11*f,seed);
      const channel=ease((g-.322)/.275)*(.45+.55*ease((3-y)/5));
      tone*=1-.51*(1-ease(cut/.115))+.22*(f-.5);
      paint=channel*(1-ease(cut/.255));
      light=channel*(1-ease(cut/.058))*(.61+.46*l);
      accent=(1-ease(abs(cut-.09)/.056))*(1-channel)*.75;
    }
    const edge=ease((4-max(abs(px),abs(pz)))/.49);
    data[t]=round(clamp(.5+(tone-1)*edge*.5)*255);
    data[t+1]=round(clamp(paint*edge)*255);
    data[t+2]=round(clamp(light*edge*calm)*255);
    data[t+3]=round(clamp(accent*edge)*255);
  }
  return data;
}
