import {shoals} from './shoals.mjs';
import {shoreworks} from './shoreworks.mjs';
// Unity import step. The sculptors work only on numeric arrays. No WebGL
// renderer, browser or game state participates in a bake or in the player.
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import {inflateRawSync} from 'node:zlib';

const root=fileURLToPath(new URL('../../unity/Corium/Assets/Corium/World/Resources/Corium/V2Field/',import.meta.url));
const source=name=>readFileSync(new URL('district/'+name,import.meta.url),'utf8');
function geometry(){
  const sculpts=source('landmarks.js');
  if(sculpts.includes('__LANDMARK_DATA__'))throw Error('Missing baked district geometry');
  return runInNewContext(sculpts+'\n;\n'+source('frontier.js')+'\n;CoriumFrontier');
}
const art=geometry();
export function sculpt(stage,low){
  if(!Number.isInteger(stage)||stage<1||stage>20)throw RangeError('District index');
  const mesh=art.escarpment(stage,low,art.sculpt(stage,low),art.outflows);
  shoals(mesh,stage,low);
  shoreworks(mesh,stage,low);
  // Sixty-four small catch lights run on the same native clock and
  // use billboard UVs. The fragment shader masks ships and orders.
  if(!low)for(let j=0;j<64;j++){
    const id=j+stage*7,delta=id*2.39996;
    const a=6.05+.72*Math.cos(delta*4.17),b=5.63+Math.sin(delta*3.41)*1.68;
    const x=(j%2?-1:1)*(j%8<4?a:b),z=(j%4<2?-1:1)*(j%8<4?b:a);
    for(const corner of [0,1,3,0,3,2]){
      mesh.points.push(x,0,z);
      mesh.tones.push(corner%2,corner>>1,.5);
      mesh.motion.push(20+j/64);
    }
  }
  return mesh;
}

// CORIUM_FRONTIER_1. Little endian. Positions are shared at the exact
// 1/4096 cell precision of the authored rocks. Keep a separate colour per
// triangle corner, so the flat shading and smooth waterfalls both survive.
export function encode(stage,low){
  const {points,tones,motion}=sculpt(stage,low);
  const count=points.length/3;
  if(!count||count%3||count>180000||points.length!==tones.length||count!==motion.length)
    throw Error('Incomplete district');
  const ids=new Map(),positions=[],faces=Buffer.alloc(count*5+count/3*2);
  let at=0;
  for(let i=0;i<count;i++){
    if(i%3===0){
      const tag=motion[i];
      if(!Number.isFinite(tag)||tag!==motion[i+1]||tag!==motion[i+2])throw Error('Invalid material');
      faces.writeInt16LE(Math.round(tag*1024),at);at+=2;
    }
    const j=i*3,x=Math.round(points[j]*4096),y=Math.round(points[j+1]*4096),z=-Math.round(points[j+2]*4096);
    if(!Number.isFinite(x+y+z)||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>32767)
      throw RangeError('Outlying vertex');
    const key=x*4294967296+y*65536+z;
    let n=ids.get(key);
    if(n===undefined){n=ids.size;ids.set(key,n);positions.push(x,y,z)}
    faces.writeUInt16LE(n,at);at+=2;
    for(let k=0;k<3;k++){
      const c=tones[j+k];
      if(!(c>=0&&c<=1))throw RangeError('Pigment');
      faces[at++]=Math.round(c*255);
    }
  }
  const index=Buffer.alloc(12+positions.length*2);
  index.write('RIM2');
  index[4]=stage;index[5]=Number(low);
  index.writeUInt16LE(ids.size,6);index.writeUInt32LE(count,8);
  for(let i=0;i<positions.length;i++)index.writeInt16LE(positions[i],12+i*2);
  return Buffer.concat([index,faces]);
}

export function stone(){
  // Only linear green was sampled from the game's 256x256 coastal
  // cliff paint. Stored bottom-up for direct Unity R8 texture upload.
  const bytes=inflateRawSync(Buffer.from(source('mineral.txt').trim(),'base64'));
  if(bytes.length!==256*256)throw Error('Mineral map size');
  return bytes;
}
export function bake(destination=root){
  mkdirSync(destination,{recursive:true});
  let total=0;
  const put=(name,data)=>{
    total+=data.length;
    const path=join(destination,name+'.bytes');
    if(!existsSync(path)||!readFileSync(path).equals(data))writeFileSync(path,data);
  };
  put('FrontierStone',stone());
  for(let stage=1;stage<=20;stage++)for(const low of [false,true])
    put('Frontier'+String(stage).padStart(2,'0')+(low?'Low':''),encode(stage,low));
  return total;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  console.log('CORIUM_FRONTIER_1, 20 stages × 2 quality settings, bytes:',bake());
