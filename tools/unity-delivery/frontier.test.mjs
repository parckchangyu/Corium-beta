import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const binary=readFileSync(new URL('terrain/landmarks.bin',import.meta.url)).toString('base64');
const assets=src('landmarks.js').replace('__LANDMARK_DATA__',binary);
const {sculpt,mount}=runInNewContext(assets+'\n'+src('frontier.js')+'\n;CoriumFrontier');

test('shore details keep distinct materials, compact geometry and room for wind on both quality tiers',()=>{
  // Isolate procedural growth from the larger Blender meshes.
  const details=runInNewContext(src('frontier.js')+'\n;CoriumFrontier.sculpt');
  for(const low of [false,true])for(let stage=1;stage<=20;stage++){
    const {points,tones,motion}=details(stage,low);
    const region=Math.floor((stage-1)/5);
    assert.ok(points.length/9<=(low?360:900));
    assert.equal(points.length,motion.length*3);
    assert.equal(points.length,tones.length);
    assert.ok(tones.every(c=>c>=0&&c<=1));
    assert.equal(motion.includes(4),region===0);
    assert.equal(motion.includes(1),region===0||region===2);
    assert.equal(motion.includes(2),region===1||region===3);
    assert.equal(motion.some(k=>k>=6),region===3);
    for(let i=0;i<points.length;i+=3){
      const x=Math.abs(points[i]),z=Math.abs(points[i+2]);
      const drift=motion[i/3];
      // Bound both horizontal components of the vertex shader displacement.
      const margin=drift>=6?.204:drift===4?.058:drift===1?.065:0;
      assert.ok(Math.max(x,z)>5+margin&&Math.min(x,z)>2.3+margin);
      assert.ok(points[i+1]>=-.5&&points[i+1]<=1);
      assert.equal(drift,motion[Math.floor(i/9)*3]);
    }
  }
});

test('the twenty district silhouettes are finite, seeded and clear all four docking corridors',()=>{
  const keys=new Set();
  for(let stage=1;stage<=20;stage++){
    const {points,tones,motion}=sculpt(stage);
    assert.equal(points.length,tones.length);
    assert.equal(points.length,motion.length*3);
    assert.equal(points.length%9,0);
    assert.ok(points.length/9<65000&&points.length/9>1000);
    assert.ok(tones.every(Number.isFinite));
    for(let i=0;i<points.length;i+=3){
      const x=Math.abs(points[i]),z=Math.abs(points[i+2]);
      if(!(Math.max(x,z)>5&&Math.min(x,z)>=2.3&&Number.isFinite(points[i+1])))
        assert.fail('outside art envelope '+[stage,x,points[i+1],z]);
    }
    keys.add(points.slice(0,24).join(','));
  }
  assert.equal(keys.size,20);
  const a=sculpt(13),b=sculpt(13);
  assert.deepEqual(a.points,b.points);
  assert.ok(sculpt(13,true).points.length<a.points.length);
});

test('one disposable mesh shares the pick projection, ship clearances and reduced-motion clock',()=>{
  class V{set(...v){this.args=v}}
  const T={BufferGeometry:class{setAttribute(){}},Float32BufferAttribute:class{},
    Vector2:V,Vector4:V,ShaderMaterial:class{constructor(o){Object.assign(this,o)}}};
  const ground={scale:{x:1.25,z:1.25}},hull=[{x:22,y:31},{x:63,y:60}];
  const i={ground,ships:[{visual:{hull}},{}]};
  const e={stage:2,rotation:.32,scale:1,time:2,plane:()=>({x:100,y:200})};
  const rim=mount(T,i,e,(parent,g,m)=>{
    assert.equal(parent,ground);
    return {material:m,geometry:g,userData:{},scale:new V()};
  });
  const u=rim.mesh.material.uniforms;
  assert.deepEqual(rim.mesh.scale.args,[.8,1,.8]);
  assert.equal(rim.mesh.visible,false);
  rim.step(e);
  assert.equal(u.clock.value,2);
  assert.ok(u.hullA.value.args.every(Number.isFinite));
  assert.deepEqual(u.hullB.value.args,[100,100,1,1]);
  const [x,y]=u.parallax.value.args;
  assert.ok(Math.abs(Math.hypot(x,y)-Math.sqrt((42/23)**2-1))<1e-6);
  rim.step({...e,time:5,reduced:true});
  assert.equal(u.clock.value,0);
});

test('only the known Unity ground material receives the albedo before illumination and tactical marks',()=>{
  const patch=runInNewContext(src('biome-surface.js')+'\n'+src('ground-material.js')+'\n;coriumGroundSource');
  const light='u_xlat0.xyz = u_xlat1.xyz * vec3(vs_TEXCOORD2);';
  const s='uniform mediump sampler2D _MainTex; // _StageGrid _ShadowMapTexture _Cells _ViewA _ViewB vs_TEXCOORD4\nvoid main(){'+light+'}';
  assert.equal(patch('void main(){}'),'void main(){}');
  for(const field of ['_Cells','_ShadowMapTexture','_StageGrid',light])
    assert.equal(patch(s.replace(field,'')),s.replace(field,''));
  const material=patch(s);
  assert.ok(material.includes('texture(coriumBed'));
  assert.ok(material.indexOf('texture(coriumBed')<material.indexOf(light));
});
