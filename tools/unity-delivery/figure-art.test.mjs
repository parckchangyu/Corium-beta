import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {buildFigureArt} from './figure-art.mjs';

const root=join(process.env.CORIUM_PLAYER||'.','unity-beta');
const {source,run}=JSON.parse(readFileSync(join(root,'revision.json')));
const originals=join(root,'r-'+source+'-'+run,'StreamingAssets','Corium');
const boot=readFileSync(join(root,'index.html'),'utf8');
const path=boot.match(/streamingAssetsUrl:\s*['"](art-[a-f0-9]{12})['"]/);
assert.ok(path,'Unity must request the versioned model directory');
const figures=join(root,path[1],'Corium');

function parse(dir,name){
  const b=readFileSync(join(dir,name)),s=b.readUInt32LE(12);
  assert.equal(b.readUInt32LE(0),0x46546c67);
  assert.equal(b.readUInt32LE(8),b.length);
  assert.equal(s%4,0);
  assert.equal(b.readUInt32LE(24+s),0x004e4942);
  assert.equal(b.readUInt32LE(20+s)+28+s,b.length);
  const doc=JSON.parse(b.subarray(20,20+s));
  const parts=doc.bufferViews.map(v=>{
    const i=28+s+(v.byteOffset||0);
    assert.ok(i+v.byteLength<=b.length,name);
    return b.subarray(i,i+v.byteLength);
  });
  const prim=doc.meshes[0].primitives[0],attrs=prim.attributes;
  const view=i=>doc.accessors[i].bufferView;
  function typed(i){
    const a=doc.accessors[i],part=parts[view(i)];
    const T=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
    return new T(part.buffer,part.byteOffset+(a.byteOffset||0),a.count*({VEC3:3,VEC4:4,MAT4:16,SCALAR:1})[a.type]);
  }
  return {doc,parts,attrs,p:typed(attrs.POSITION),n:typed(attrs.NORMAL),idx:typed(prim.indices),
    skin:doc.skins?[view(attrs.JOINTS_0),view(attrs.WEIGHTS_0)]:[],
    joints:doc.skins?typed(attrs.JOINTS_0):null,weights:doc.skins?typed(attrs.WEIGHTS_0):null,
    bind:doc.skins?typed(doc.skins[0].inverseBindMatrices):null,
    editable:[view(attrs.POSITION),view(attrs.NORMAL),doc.images[0].bufferView]};
}

function face(p,a,b,c,out){
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
  const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
  out[0]=y*w-z*v;out[1]=z*u-x*w;out[2]=x*v-y*u;
}

test('the supporting foot counter-travels with the fitted model at every infantry rank',()=>{
  const roster=JSON.parse(readFileSync(join(root,'../assets/three/squads/manifest.json'))).models;
  // Execute the scalar reach from the injected shader on the shipped mesh
  // bounds, including the independent depth cap applied by ActorArt.
  const src=readFileSync(new URL('ground-material.js',import.meta.url),'utf8');
  const formula=src.match(/float rank=clamp\(\(fittedHeight[\s\S]+?float reach=[^;]+;/)[0];
  const reach=runInNewContext(`(fittedHeight,fittedDepth,_Step)=>{
    const {max,sqrt}=Math,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
    ${formula.replaceAll('float ','const ')}
    return reach;
  }`);
  for(const tier of [1,2,3]){
    let count=0,error=0;
    for(const m of roster.filter(m=>m.tier===tier&&m.locomotion==='foot')){
      const {doc,attrs}=parse(figures,m.file),acc=doc.accessors[attrs.POSITION];
      const height=m.height||[0,.6696,.9576,1.2744][tier];
      const depth=Math.min([0,.432,.767,.95][tier],
        height*(acc.max[2]-acc.min[2])/(acc.max[1]-acc.min[1]));
      const weight=({guard:1.21,rush:.84,fire:1.24,sniper:1.08,control:.94,support:.98})[m.role]||1.05;
      for(const w of m.role==='mining'?[0,1]:[0]){
        const mass=weight*(.87+.13*tier)*(1+.1*w);
        const amplitude=depth*reach(height,depth,{w});
        for(let n=90;n<=110;n++){
          const cadence=2.34*(n/100)/Math.sqrt(mass);
          error+=Math.abs(4*amplitude*cadence-1);
          count++;
        }
      }
    }
    assert.ok(count&&error/count<.09,'rank '+tier+' support drift '+error/count);
  }
});

test('source exports and rendered files cannot be finished in place',()=>{
  const same=mkdtempSync(join(tmpdir(),'corium-art-'));
  try {
    assert.throws(()=>buildFigureArt(same,same),/Separate art output/);
    assert.throws(()=>buildFigureArt(figures,same),/Expected original Corium body/);
  } finally {rmdirSync(same)}
});

test('all 164 equipped figures retain rigs, grips, contact, winding, UVs and albedo colour tables',()=>{
  let elites=0,troopers=0;
  const oldFace=[0,0,0],newFace=[0,0,0];
  for(const name of readdirSync(originals)){
    if(!name.endsWith('.glb')||name.startsWith('carrier-'))continue;
    const a=parse(originals,name),b=parse(figures,name);
    assert.equal(b.doc.asset.extras.coriumFinish,1);
    if(a.bind)elites++;else troopers++;
    for(const key of ['nodes','skins','meshes','animations','materials','bufferViews','textures','images'])
      assert.deepEqual(b.doc[key],a.doc[key],name+' '+key);
    for(let i=0;i<a.parts.length;i++){
      if(a.skin.includes(i))continue;
      const same=a.parts[i].equals(b.parts[i]);
      assert.equal(same,!a.editable.includes(i),name+' buffer '+i);
    }
    // The two exports have the same luminance DC, chroma, and JPEG stream.
    const image=a.editable[2],jpg=a.parts[image],other=b.parts[image];
    const q=jpg.indexOf(Buffer.from([255,219,0,67,0]));
    assert.ok(q>=0,name);
    assert.ok(jpg.subarray(0,q+6).equals(other.subarray(0,q+6)),name);
    assert.ok(jpg.subarray(q+69).equals(other.subarray(q+69)),name);
    const acc=b.doc.accessors[b.attrs.POSITION],before=a.doc.accessors[a.attrs.POSITION];
    assert.equal(acc.min[1],before.min[1],name);
    assert.equal(acc.max[1],before.max[1],name);
    const h=acc.max[1]-acc.min[1],{idx,bind}=a;
    if(bind){
      const {weights,joints}=b;
      assert.equal(weights.length,b.p.length/3*4);
      assert.equal(joints.length,weights.length);
      for(let k=0;k<weights.length;k+=4){
        let sum=0;
        for(let j=k;j<k+4;j++){
          if(joints[j]>=bind.length/16||!(weights[j]>=0&&weights[j]<=1))
            assert.fail(name+' invalid skin data at '+j);
          sum+=weights[j];
        }
        if(Math.abs(sum-1)>1e-6)assert.fail(name+' unnormalized skin at '+k/4);
      }
    }
    for(let i=0;i<a.p.length;i+=3){
      const x=a.p[i],y=a.p[i+1],z=a.p[i+2];
      const move=Math.hypot(b.p[i]-x,b.p[i+1]-y,b.p[i+2]-z);
      const norm=Math.hypot(b.n[i],b.n[i+1],b.n[i+2]);
      if(!(move<.09*h&&Math.abs(norm-1)<1e-5))assert.fail(name+' invalid vertex '+i);
      if(y-acc.min[1]<=.12*h&&move!==0)assert.fail(name+' changed foot contact');
      if(bind&&move!==0){
        for(const k of [5*16+12,8*16+12]){
          if(Math.hypot(x+bind[k],y+bind[k+1],z+bind[k+2])<.035)assert.fail(name+' displaced grip');
        }
      }
    }
    for(let i=0;i<idx.length;i+=3){
      const x=idx[i]*3,y=idx[i+1]*3,z=idx[i+2]*3;
      face(a.p,x,y,z,oldFace);face(b.p,x,y,z,newFace);
      const dot=oldFace[0]*newFace[0]+oldFace[1]*newFace[1]+oldFace[2]*newFace[2];
      if(dot<0||!Number.isFinite(dot))assert.fail(name+' reversed triangle '+i/3);
    }
  }
  assert.deepEqual({elites,troopers},{elites:80,troopers:84});
});
