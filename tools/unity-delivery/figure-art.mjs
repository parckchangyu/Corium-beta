// Offline finishing pass for the approved single-primitive Corium exports.
// Preserve the approved skeleton, clips, topology, UVs and bind transforms.
// Correct detached skin weights in the delivery copy before fitting gear.
import {mkdirSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {repairEliteSkin} from './elite-skin.mjs';
import {finishCrewSurface} from './crew-surface.mjs';

const factions={U:'union',B:'black_comet',A:'astra',M:'monarch'};
// Width at the belt, shoulders and crown, then reach, rear volume and lift.
// These are envelopes on the original surfaces, never separate attachments.
const profiles={
  mining:  [ .05, .04, .01, .067, .114, -.012],
  guard:   [ .08, .12, .04, .085, .018,  .007],
  rush:    [-.04, .02,-.02, .116, .043, -.023],
  fire:    [ .02, .07, .02, .106, .078,  .009],
  control: [-.05, .01, .13, .035, .062,  .025],
  support: [-.02, .04, .09, .024, .083,  .032],
  sniper:  [-.05,-.01, .02, .146, .045,  .013]
};
const shields=new Set('U01 U02 B01 A01 M01 M02 M03 M15 M16'.split(' '));
const longArms=new Set('U04 U06 U08 U09 U10 U12 U13 U14 B02 B03 B07 B09 B10 B19 A03 A06 A08 A09 A13 A14 A15 A16 A17 A20 M05 M06 M07 M08 M11 M13'.split(' '));

function smooth(lo,hi,v){
  const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  return t*t*(3-2*t);
}
function bounds(a,p){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){
    const j=i%3;
    if(p[i]<min[j])min[j]=p[i];
    if(p[i]>max[j])max[j]=p[i];
  }
  a.min=min;a.max=max;
}

// The shipped elite skeleton is translation-only at rest. Protect the
// handle around both wrists, including a longer region on vertical staves.
const poles=new Set('U08 B02 B03 B07 A03 A06 A08 A13 A14 A15 A16 A17 A20 M05'.split(' '));
function gripWeight(p,i,matrices,slot,pole){
  const k=slot*16+12;
  const x=p[i]+matrices[k],y=(p[i+1]+matrices[k+1])*(pole? .14:1),z=p[i+2]+matrices[k+2];
  return smooth(.035,.162,Math.sqrt(x*x+y*y+z*z));
}

function shape(p,accessor,faction,id,role,tier,bind){
  const {min,max}=accessor,H=max[1]-min[1],W=(max[0]-min[0])/2,D=(max[2]-min[2])/2;
  const cx=id?0:max[0]-W,cz=max[2]-D;
  const shield=shields.has(id),long=longArms.has(id);
  const profile=profiles[role],pole=poles.has(id);
  const treatment=new Float32Array(p.length/3);
  for(let i=0;i<p.length;i+=3){
    const y=(p[i+1]-min[1])/H,x=(p[i]-cx)/W,z=(p[i+2]-cz)/D;
    const side=Math.abs(x),out=smooth(.16,.78,side);
    const rise=smooth(.12,.39,y),waist=rise*(1-smooth(.43,.64,y));
    const shoulder=smooth(.45,.71,y)*(1-smooth(.76,.94,y));
    const crown=smooth(.64,.94,y),back=smooth(.05,.72,-z),front=smooth(.05,.72,z);
    // Keep the centre of a rig still at the grip, protect faces and feet.
    // Use a continuous spatial mask so duplicated UV vertices move together.
    const away=id?smooth(.176,.329,Math.abs(p[i])):out;
    const mask=id?rise*(1-smooth(.705,.819,p[i+1])*(1-away))*
      gripWeight(p,i,bind,5,pole)*gripWeight(p,i,bind,8,pole):rise;
    let width=0,depth=0,lift=0,bias=0;
    if(id){
      const edge=away*(shield? .108:long? .082:.069);
      width=edge-.034*waist*(1-away);
      depth=(shield? .096:long? .083:.055)*Math.max(front,back)*(.31+away);
      lift=shoulder*away*(shield? .014:.007);
    }else{
      const [belt,mantle,tip,reach,pack,raise]=profile;
      const grade=.86+.07*tier;
      width=grade*(belt*waist+mantle*shoulder+tip*crown);
      depth=grade*(reach*front+pack*back);
      lift=grade*raise*shoulder*(.42+.58*out);
      if(role==='rush')bias=.031*shoulder;
    }
    if(faction==='union'){
      width+=.067*shoulder-.018*waist;
      depth+=.042*shoulder;
      lift+=.012*shoulder*out;
    }else if(faction==='black_comet'){
      // Offset load on the scavenged pack, with a tighter, uneven waist.
      width+=.073*shoulder*smooth(-.6,.62,x)-.036*waist;
      depth+=.095*back*shoulder;
      lift+=.018*shoulder*Math.max(-1,Math.min(1,x));
    }else if(faction==='astra'){
      width+=.065*crown+.048*shoulder-.038*waist;
      depth+=.049*front*shoulder;
      lift+=.024*shoulder*back;
    }else {
      width+=.065*waist+.056*shoulder;
      depth+=.06*back*waist;
      lift-=.012*waist*out;
    }
    // Limit displacement on the extremely wide siege engines and staves.
    p[i]+=(p[i]-cx)*width*mask*Math.min(1,.39*H/W);
    p[i+1]+=H*lift*mask;
    p[i+2]+=((p[i+2]-cz)*depth+D*bias)*mask*Math.min(1,.42*H/D);
    treatment[i/3]=mask*(.28+.37*shoulder+.25*away+.10*front);
  }
  bounds(accessor,p);
  return treatment;
}

function finishNormals(p,n,index,mask,faction,trooper){
  // Area-weighted facets retain the broad planes of plates and tool blades.
  // Keep the authored smooth normal dominant at UV seams and organic folds.
  const sum=new Float32Array(n.length);
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    for(let j=i;j<i+3;j++){
      const k=index[j]*3;
      sum[k]+=nx;sum[k+1]+=ny;sum[k+2]+=nz;
    }
  }
  const bevel=trooper?.065:{union:.43,monarch:.54,black_comet:.28,astra:.10}[faction];
  for(let i=0;i<n.length;i+=3){
    const k=mask[i/3];if(!k)continue;
    let x=n[i],y=n[i+1],z=n[i+2];
    const len=Math.hypot(sum[i],sum[i+1],sum[i+2])||1;
    const a=sum[i]/len,b=sum[i+1]/len,c=sum[i+2]/len;
    const blend=k*smooth(.12,.65,a*x+b*y+c*z)*(.34+.4*bevel);
    x+=blend*(a-x);y+=blend*(b-y);z+=blend*(c-z);
    const hard=k*bevel;
    x*=1+hard*x*x;y*=1+hard*y*y;z*=1+hard*z*z;
    // Tilt highlights slightly upward over the upper break of a surface.
    y+=.104*k*(1-Math.min(1,y*y));
    const scale=1/(Math.hypot(x,y,z)||1);
    n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale;
  }
}

// Remap only the luminance AC steps of our baseline JPEG exports. Boost
// mid-scale trim and suppress high-frequency flecks at tactical zoom. Leave
// colour tables, mean luminance, UVs and entropy-coded scans byte-identical.
function finishAlbedo(jpg,trooper){
  if(jpg.readUInt16BE(0)!==0xffd8)throw Error('Expected JPEG albedo');
  for(let i=2;i<jpg.length&&jpg[i]===255;){
    const marker=jpg[i+1],end=i+2+jpg.readUInt16BE(i+2);
    if(marker===0xda||end<=i+3||end>jpg.length)break;
    if(marker===0xdb&&jpg[i+4]===0&&end>=i+69){
      for(let k=1;k<64;k++){
        // At squad size the atlas islands can be narrower than a pixel.
        // Do not amplify the discontinuity at each island boundary.
        const gain=trooper?.91-.33*smooth(8,41,k):
          1+.161*(1-smooth(21,37,k))-.24*smooth(31,58,k);
        const q=i+5+k;
        jpg[q]=Math.min(255,Math.max(1,Math.round(jpg[q]*gain)));
      }
      return;
    }
    i=end;
  }
  throw Error('Expected Corium luma table');
}

function finish(file,faction,id,role,tier){
  const bytes=readFileSync(file),s=bytes.readUInt32LE(12);
  if(bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(4)!==2||
    bytes.readUInt32LE(8)!==bytes.length||bytes.readUInt32LE(24+s)!==0x004e4942)
    throw Error('Invalid GLB '+file);
  const doc=JSON.parse(bytes.subarray(20,20+s)),bin=bytes.subarray(28+s);
  if(doc.meshes.length!==1||doc.meshes[0].primitives.length!==1||doc.asset.extras?.coriumFinish)
    throw Error('Expected original Corium body '+file);
  const prim=doc.meshes[0].primitives[0],attrs=prim.attributes;
  function buffer(idx){
    const v=doc.bufferViews[idx],offset=v.byteOffset||0;
    if(v.buffer||v.byteStride||offset+v.byteLength>bin.length)throw Error('Unexpected buffer view '+file);
    return bin.subarray(offset,offset+v.byteLength);
  }
  function read(key,type,component){
    const a=doc.accessors[key],v=buffer(a.bufferView),off=a.byteOffset||0;
    const T=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
    const count=a.count*({SCALAR:1,VEC3:3,VEC4:4,MAT4:16})[type];
    const valid=type==='SCALAR'?T===Uint16Array||T===Uint32Array:T===(component||Float32Array);
    if(!valid||type!==a.type||a.sparse||a.normalized||off+count*T.BYTES_PER_ELEMENT>v.length)
      throw Error('Unexpected accessor '+file);
    return new T(v.buffer,v.byteOffset+off,count);
  }
  const p=read(attrs.POSITION,'VEC3'),n=read(attrs.NORMAL,'VEC3'),idx=read(prim.indices,'SCALAR');
  const bind=id?read(doc.skins[0].inverseBindMatrices,'MAT4'):null;
  if(id){
    const joints=read(attrs.JOINTS_0,'VEC4',Uint16Array),weights=read(attrs.WEIGHTS_0,'VEC4');
    if(joints.length!==p.length/3*4||weights.length!==joints.length||bind.length!==15*16)
      throw Error('Unexpected elite rig '+id);
    repairEliteSkin(p,idx,bind,joints,weights,id);
  }
  const mask=shape(p,doc.accessors[attrs.POSITION],faction,id,role,tier,bind);
  finishNormals(p,n,idx,mask,faction,!id);
  let shading;
  if(!id){
    if(attrs.COLOR_0!==undefined||doc.buffers.length!==1||bin.length%4)
      throw Error('Unexpected crew vertex format '+file);
    shading=finishCrewSurface(p,n,idx);
    // glTFast imports normalized COLOR_0 as a mesh vertex stream. Keep the
    // original views (including the JPEG and both UV axes) byte aligned.
    const view=doc.bufferViews.length;
    doc.bufferViews.push({buffer:0,byteOffset:bin.length,byteLength:shading.length,target:34962});
    attrs.COLOR_0=doc.accessors.length;
    doc.accessors.push({bufferView:view,componentType:5121,normalized:true,type:'VEC4',count:p.length/3});
    doc.buffers[0].byteLength=bin.length+shading.length;
  }
  if(doc.accessors[attrs.NORMAL].min)bounds(doc.accessors[attrs.NORMAL],n);
  const material=doc.materials[prim.material??0].pbrMetallicRoughness;
  const image=doc.images[doc.textures[material.baseColorTexture.index].source];
  finishAlbedo(buffer(image.bufferView),!!role);
  doc.asset.extras={...doc.asset.extras,coriumFinish:1};
  const json=Buffer.from(JSON.stringify(doc)),length=(json.length+3)&~3;
  const result=Buffer.alloc(20+length+8+bin.length+(shading?.length||0),32);
  bytes.copy(result,0,0,20);
  result.writeUInt32LE(result.length,8);
  result.writeUInt32LE(length,12);
  json.copy(result,20);
  bytes.copy(result,20+length,20+s);
  if(shading){
    result.writeUInt32LE(bin.length+shading.length,20+length);
    shading.copy(result,28+length+bin.length);
  }
  return result;
}

export function buildFigureArt(sourceDirectory,outputDirectory){
  mkdirSync(outputDirectory,{recursive:true});
  if(realpathSync(sourceDirectory)===realpathSync(outputDirectory))throw Error('Separate art output required');
  let elites=0,troopers=0;
  for(const [prefix,faction] of Object.entries(factions)){
    for(let i=1;i<=20;i++){
      const id=prefix+String(i).padStart(2,'0'),name=id+'.glb';
      writeFileSync(join(outputDirectory,name),finish(join(sourceDirectory,name),faction,id));
      elites++;
    }
    for(const role of Object.keys(profiles))for(let tier=1;tier<=3;tier++){
      const name=faction+'-'+role+'-'+tier+'.glb';
      writeFileSync(join(outputDirectory,name),finish(join(sourceDirectory,name),faction,null,role,tier));
      troopers++;
    }
  }
  return {elites,troopers};
}
