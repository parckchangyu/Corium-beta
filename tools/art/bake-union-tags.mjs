// Re-strike the portrait in the full inner face of the existing 448 px dog tag.
// Run with Node and ImageMagick from any working directory.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const art=fileURLToPath(new URL('../../dist/territos/',import.meta.url));
const tagDir=path.join(art,'v17/tokens'), size=448;
const left=122,top=106,width=204,height=279;
const palette=[[16,29,45],[49,77,99],[103,138,159],[176,204,210],[227,237,230]];
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const rgb=(file,options)=>execFileSync('convert',[file,...options,'-depth','8','rgba:-'],{maxBuffer:4_000_000});
const plate=rgb(path.join(tagDir,'union-back.webp'),['-flop']);
function edgeMask(x,y){
  // Clipped corners, chain eyelet, vent and side rails stay above the engraving.
  const edge=Math.min(x-124,321-x,y-106,383-y,x+y-257,188-x+y,
    x-y+224,673-x-y,Math.hypot(x-165,y-117)-24);
  return clamp(edge/3);
}
function luminance(buf,offset){return (.27*buf[offset]+.54*buf[offset+1]+.19*buf[offset+2])/255}
for(let n=1;n<=20;n++){
  const id='U'+String(n).padStart(2,'0');
  const source=rgb(path.join(art,'v16/portraits',id+'.webp'),['-resize',width+'x'+height+'^','-gravity','center','-extent',width+'x'+height]);
  const out=Buffer.from(plate);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const px=x+left,py=y+top,index=4*(y*width+x),dest=4*(py*size+px);
    const coverage=edgeMask(px,py);
    if(!coverage)continue;
    const v=luminance(source,index),low=luminance(source,4*(clamp(y-1,0,height-1)*width+clamp(x-1,0,width-1)));
    const high=luminance(source,4*(clamp(y+1,0,height-1)*width+clamp(x+1,0,width-1)));
    const grain=(luminance(plate,dest)-.14)*.12+((px+2*py)%5===0?.012:0);
    const level=clamp(.12+Math.pow(clamp((v-.055)/.85),.77)*.79+(high-low)*.60+grain)*(palette.length-1);
    const band=Math.min(palette.length-2,Math.floor(level)),t=level-band;
    for(let k=0;k<3;k++){
      const metal=palette[band][k]*(1-t)+palette[band+1][k]*t;
      out[dest+k]=Math.round(plate[dest+k]*(1-coverage)+metal*coverage);
    }
  }
  execFileSync('convert',['-size',size+'x'+size,'-depth','8','rgba:-','-define','webp:method=5','-quality','88',path.join(tagDir,id+'.webp')],{input:out});
}
