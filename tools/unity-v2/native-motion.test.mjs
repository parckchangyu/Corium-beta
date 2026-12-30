import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const source=file=>readFileSync(new URL('../../unity/Corium/Assets/Corium/'+file,import.meta.url),'utf8');
const shader=source('Actors/Resources/Corium/ActorTroop.shader');
const base=fileURLToPath(new URL('../../source-assets/three/squads/',import.meta.url));
test('one continuous motion for surfaces and shadows, with an opaque atlas and stationary cover',()=>{
  assert.equal(shader.match(/poseVertex\(v.vertex.xyz,v.color.a\)/g)?.length,2);
  assert.doesNotMatch(shader,/sign\(q\.x\)|_Badge|_Sign/);
  assert.match(shader,/float radius=clamp\(\.1768\*sqrt\(dot\(u,u\)\+dot\(v,v\)\),\.42,1\.68\);/);
  assert.match(shader,/float2 pixel=radius\*abs\(_MainTex_TexelSize.xy\)/);
  assert.equal(shader.match(/tex2Dlod\(_MainTex/g)?.length,7);
  assert.match(shader,/o\.surface=lerp\(half3\(1,0,0\),v\.color\.rgb,_CrewSurface\)/);
  assert.match(source('Actors/ActorArt.cs'),/mesh\.HasVertexAttribute\(VertexAttribute\.Color\)/);
  const world=source('World/Battlefield.cs');
  assert.match(world,/if\(reload\) PopulateScenery\(\);/);
  const sites=source('World/FieldLandmarks.cs');
  assert.doesNotMatch(world+sites,/Reveal\(frame\)|\.root\.localScale/);
  assert.match(sites,/if\(region==2 \|\| region==0\)scenery.Tuft/);
  assert.match(sites,/Mesh\("District margins"\),detail,land/);
  assert.doesNotMatch(source('Runtime/Models.cs'),/root.SetActive\(true\)/);
});

// Evaluate just the scalar displacement equations from the authored shader.
// The native Unity QA still exercises GPU precision, skinning and materials.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function smoothstep(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);}
function kernel(){
  const body=shader.split('float3 q=normalizedPoint(p);')[1].split('return p+_Size.xyz*d;')[0]
    .replace('float3 d=0;','const d={x:0,y:0,z:0};')
    .replace(/\bfloat\s/g,'let ')
    .replace(/d\*=([^;]+);/g,'{const w=$1;d.x*=w;d.y*=w;d.z*=w;}');
  const {abs,min,max,sqrt,sign}=Math;
  return runInNewContext('((_Gait,_Style,_Fitted,_Step,_Travel,_Action,_Duty,q,supportChannel=0,_CrewSurface=0)=>{'+body+'return d;})',
    {abs,min,max,sign,sqrt,rsqrt:x=>1/sqrt(x),lerp:(x,y,w)=>x+w*(y-x),clamp,smoothstep,saturate:x=>clamp(x,0,1)});
}

test('a boot remains rigid through toe-off while the grounded drill and wheels ignore the stride',()=>{
  const pose=kernel(),fit={x:.45,y:.67,z:.432,w:0};
  const style={x:0,y:0,z:0,w:1},zero={x:0,y:0,z:0,w:0};
  for(let frame=0;frame<24;frame++){
    const angle=frame*Math.PI/12;
    const step={...zero,x:Math.cos(angle)},travel={...zero,x:Math.sin(angle)};
    const ankle=(q,byte,gait=0)=>pose(gait,style,fit,step,travel,zero,zero,q,byte/255,1);
    for(const foot of [1,255]){
      const toe=ankle({x:-.07,y:.035,z:.15},foot);
      const heel=ankle({x:-.22,y:.02,z:-.13},foot);
      for(const k of ['x','y','z'])assert.ok(Math.abs(toe[k]-heel[k])<1e-7);
    }
    const tool=ankle({x:.34,y:.06,z:.38},128);
    const wheel=ankle({x:-.44,y:.49,z:.31},255,3);
    for(const k of ['x','y','z']){
      assert.equal(Math.abs(tool[k]),0);
      assert.equal(Math.abs(wheel[k]),0);
    }
  }
});
function geometry(entry){
  const buf=readFileSync(join(base,entry.file));
  assert.equal(createHash('sha256').update(buf).digest('hex'),entry.sha256);
  const end=20+buf.readUInt32LE(12),doc=JSON.parse(buf.toString('utf8',20,end));
  const prim=doc.meshes[0].primitives[0];
  const read=(index,count)=>{
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
    const type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
    const offset=buf.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0);
    assert.ok(!v.byteStride||v.byteStride===count*type.BYTES_PER_ELEMENT);
    return new type(buf.buffer,offset,a.count*count);
  };
  const positions=read(prim.attributes.POSITION,3),indices=read(prim.indices,1);
  const attr=doc.accessors[prim.attributes.POSITION],size=attr.max.map((v,k)=>v-attr.min[k]);
  const rank=entry.tier;
  const height=entry.height||.72*[0,.93,1.33,1.77][rank];
  const fit={x:Math.min(size[0]*height/size[1],[0,.453,.497,.951][rank]),y:height,
    z:Math.min(size[2]*height/size[1],[0,.432,.767,.95][rank]),w:rank-1};
  const points=[];
  for(let i=0;i<positions.length;i+=3){
    points.push({x:.5-(positions[i]-attr.min[0])/size[0],y:(positions[i+1]-attr.min[1])/size[1],z:(positions[i+2]-attr.min[2])/size[2]-.5});
  }
  return {points,indices,fit};
}
function edge2(a,b,f){
  const x=(a.x-b.x)*f.x,y=(a.y-b.y)*f.y,z=(a.z-b.z)*f.z;
  return x*x+y*y+z*z;
}

test('every GLB keeps its seams closed under stride, recoil, hit, carrying and tool use',()=>{
  const {models}=JSON.parse(readFileSync(join(base,'manifest.json')));
  assert.equal(models.length,84);
  const pose=kernel();
  let worst=0,smallest=1,checked=0,worstFile='';
  for(const entry of models){
    const {points,indices,fit}=geometry(entry);
    const gait=({hover:2,wheel:3,track:3,beast:1,foot:0})[entry.locomotion];
    assert.ok(Number.isInteger(gait));
    const style={x:+(entry.faction==='astra'),y:+(entry.faction==='monarch'),z:+(entry.faction==='black_comet'),w:+(entry.faction==='union')};
    const edges=new Float64Array(indices.length);
    const next=k=>k%3===2?k-2:k+1;
    for(let k=0;k<indices.length;k++)edges[k]=edge2(points[indices[k]],points[indices[next(k)]],fit);
    const placed=points.map(()=>({x:0,y:0,z:0}));
    for(let frame=0;frame<16;frame++){
      const phase=frame/16,angle=phase*2*Math.PI;
      const step={x:1-4*Math.abs(phase-.5),y:Math.cos(angle),z:Math.sin(angle),w:frame%2};
      const travel={x:Math.sin(angle),y:Math.sin(angle-.69),z:Math.cos(angle),w:Math.abs(Math.sin(angle))};
      const action={x:+(frame%4===0),y:+(frame%4===1),z:Math.cos(angle),w:+(frame%4===3)};
      const duty={x:1,y:+(frame%4===2),z:frame%2?1:-1,w:0};
      for(let i=0;i<points.length;i++){
        const q=points[i],delta=pose(gait,style,fit,step,travel,action,duty,q);
        const p=placed[i];p.x=q.x+delta.x;p.y=q.y+delta.y;p.z=q.z+delta.z;
      }
      for(let k=0;k<indices.length;k++){
        const d=edge2(placed[indices[k]],placed[indices[next(k)]],fit);
        if(!Number.isFinite(d))assert.fail(entry.file+' non-finite deformation');
        if(edges[k]<1e-14){if(d>1e-12)assert.fail(entry.file+' open seam');continue;}
        const ratio=d/edges[k];
        if(ratio>worst){worst=ratio;worstFile=entry.file;}
        if(ratio<smallest)smallest=ratio;
        checked++;
      }
    }
  }
  console.log({checked,worstFile,maxStretch:Math.sqrt(worst),minStretch:Math.sqrt(smallest)});
  assert.ok(checked>1e7 && worst<4 && smallest>.09, 'deformation exceeds its fitted envelope');
});
