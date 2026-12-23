import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cutHeadlands,mountHeadlands} from '../dist/territos/v17/coast-relief.js';

test('Sandstone stays offshore and clear of the full carrier beam on every side',()=>{
  const shapes=new Set();
  for(let n=1;n<=5;n++){
    const out=cutHeadlands(n),{positions:p,colors,foliage}=out;
    assert.deepEqual(out,cutHeadlands(n));
    assert.equal(p.length,colors.length);
    assert.equal(foliage.length*3,p.length);
    assert.ok(p.length/9<=7500);
    assert.ok(colors.every(x=>Number.isFinite(x)&&x>=0));
    assert.equal(p.length,out.bounds.length);
    const corners=new Set(),limits=new Map();
    for(let j=0;j<p.length;j+=3){
      const x=p[j],z=p[j+2],wind=.039*foliage[j/3];
      assert.ok(Math.max(Math.abs(x)-wind,Math.abs(z))>4.03);
      assert.ok(Math.min(Math.abs(x)-wind,Math.abs(z))>2.18);
      assert.ok(Number.isFinite(p[j+1])&&p[j+1]<1.7);
      corners.add(Math.sign(x)*2+Math.sign(z));
      const [u,v,top]=out.bounds.slice(j,j+3);
      assert.ok(Math.abs(x)>=Math.abs(u)+wind-1e-7&&Math.abs(z)>=Math.abs(v)-1e-7);
      assert.ok(p[j+1]<=top);
      limits.set(u+' '+v,[u,v,top]);
    }
    // At each heading at least one edge remains completely outside the
    // tactical square when projected. Buried faces are under the native bank.
    for(const [x,z,top] of limits.values())for(let j=0;j<72;j++){
      const angle=j*Math.PI/36,q=1/Math.tan(Math.asin(23/42));
      const a=Math.sign(x)*q*Math.sin(angle),b=Math.sign(z)*q*Math.cos(angle);
      const safe=(w,k)=>Math.max(0,Math.abs(w)-4.043)/Math.max(.002,k);
      const y=Math.min(top,Math.max(safe(x,a),safe(z,b)));
      assert.ok(Math.max(Math.abs(x)-y*a,Math.abs(z)-y*b)>=4.0429);
    }
    assert.equal(corners.size,4);
    shapes.add(p.slice(0,54).join(','));
  }
  assert.equal(shapes.size,5);
  for(const n of [0,6,1.5])assert.throws(()=>cutHeadlands(n),RangeError);
});

test('Relief is a single disposable batch and its wash reuses the base water samples',()=>{
  const T={
    BufferGeometry:class{setAttribute(k,v){this[k]=v}},
    Float32BufferAttribute:class{constructor(a,num){this.length=a.length/num}},
    ShaderMaterial:class{constructor(m){Object.assign(this,m)}}
  };
  const water={uniforms:{coastTime:{value:0}},fragmentShader:'base\n#include <colorspace_fragment>'};
  let mesh,count=0;
  const bank=mountHeadlands(T,{ground:{},water},1,{},(_g,geo,m)=>{count++;return mesh={geo,m}});
  assert.equal(count,1);
  assert.equal(mesh.geo.position.length,mesh.geo.rockTone.length);
  assert.equal(mesh.geo.position.length,mesh.geo.leaf.length);
  assert.match(mesh.m.vertexShader,/p.y-=excess/);
  assert.equal(mesh.geo.shelfBox.length,mesh.geo.position.length);
  assert.equal((water.fragmentShader.match(/colorspace_fragment/g)||[]).length,1);
  assert.doesNotMatch(water.fragmentShader,/texture2D\(/);
  bank.step(44.2,false,false);
  assert.ok(mesh.visible&&mesh.m.uniforms.wind.value>44);
  bank.step(44.8,false,true);
  assert.equal(mesh.m.uniforms.wind.value,0);
  assert.equal(water.uniforms.duskStrength.value,1);
  bank.step(55,true,false);
  assert.equal(mesh.visible,false);
  assert.equal(water.uniforms.duskStrength.value,0);
  bank.step(56,false,false);
  assert.ok(mesh.visible);
});
