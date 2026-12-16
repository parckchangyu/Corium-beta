import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../tools/art/finale-carriers.js',import.meta.url),'utf8');
const create=new Function(source+'\nreturn createFinaleCarriers;')();

function exercise(T,create){
  const source=new T.MeshStandardMaterial({color:0xadc7ff}),initial=source.color.clone();
  const ships=['union','astra'].map(faction=>{
    const g=new T.Group();g.userData.externalCarrier=true;
    g.add(new T.Mesh(new T.BoxGeometry(),source));
    return {g,faction};
  });
  const i={fx:new T.Group(),ships},art=create(T);
  const s={carrierMaxHP:900,carrierHP:[900,451],phase:'action',elapsed:3};
  const draw=(age=0,e={},showcase=false)=>{
    const before=JSON.stringify(s);
    art.update(i,e,s,s.elapsed+age,showcase);
    assert.equal(JSON.stringify(s),before);
    assert.deepEqual(source.color,initial);
    const sample=art.info();
    if(sample.count){
      const mesh=i.fx.children[0];assert.equal(i.fx.children.length,1);
      assert.equal(mesh.count,sample.count);
      assert(mesh.visible&&mesh.count<=mesh.instanceMatrix.array.length/16);
      assert(mesh.instanceMatrix.array.every(Number.isFinite));
      assert(mesh.instanceColor.array.every(Number.isFinite));
    }
    return sample;
  };
  assert.deepEqual(draw(),{count:0,tiers:[0,0]});assert.equal(i.fx.children.length,0);
  s.carrierHP=[450,225];assert.deepEqual(draw().tiers,[1,2]);
  const batch=i.fx.children[0],high=batch.count;
  s.carrierHP=[90,91];assert.deepEqual(draw().tiers,[3,2]);assert(batch.count>high);
  for(const args of [[0,{preview:true}],[0,{reduced:true}],[0,{},true]]){
    assert.equal(draw(...args).count,0);assert.equal(batch.visible,false);
  }
  const stamps=new Set(),hull=ships[0].g.children[0];
  for(const faction of ['union','black_comet','astra','monarch']){
    ships[0].faction=faction;s.phase='ended';s.carrierHP=[0,900];
    assert.deepEqual(draw(.38).tiers,[4,0]);assert(batch.count>0);
    const stamp=JSON.stringify(Array.from(batch.instanceMatrix.array.slice(0,batch.count*16)));
    stamps.add(stamp);
    draw(.38);
    assert.equal(JSON.stringify(Array.from(batch.instanceMatrix.array.slice(0,batch.count*16))),stamp);
    assert.notEqual(hull.material,source);
    assert.equal(ships[1].g.children[0].material,source);
    assert.equal(draw(1.25).count,0);assert.notDeepEqual(hull.material.color,initial);
    s.phase='command';s.carrierHP=[900,900];assert.equal(draw().count,0);
    assert.equal(hull.material,source);
  }
  assert.equal(stamps.size,4);
  s.phase='ended';s.carrierHP=[0,0];draw(.44);
  assert.deepEqual(art.info().tiers,[4,4]);assert.equal(i.fx.children[0],batch);
  art.dispose();assert.equal(i.fx.children.length,0);assert.equal(hull.material,source);
}

// Minimal geometry recorder for offline node --test, before the pinned Three package is staged.
class Color {
  constructor(c=1){this.c=c}
  setHex(c){this.c=c;return this}
  multiplyScalar(n){this.c*=n;return this}
  clone(){return new Color(this.c)}
  copy(c){this.c=c.c;return this}
}
class Node {
  constructor(){this.children=[];this.userData={};this.position={set:(...p)=>this.p=p};
    this.scale={set:(...p)=>this.s=p};this.rotation={set:(...p)=>this.r=p}}
  add(node){this.children.push(node);node.parent=this}
  traverse(f){f(this);for(const child of this.children)child.traverse(f)}
  updateMatrix(){this.matrix=[...this.p,...this.s,...this.r]}
  updateWorldMatrix(){}
  removeFromParent(){this.parent.children=this.parent.children.filter(o=>o!==this)}
  dispose(){}
}
class Material {
  constructor(){this.color=new Color()}
  clone(){return new Material()}
  dispose(){}
}
const T={Color,MeshBasicMaterial:Material,MeshStandardMaterial:Material,Group:Node,Object3D:Node,
  Mesh:class extends Node{constructor(_,material){super();this.isMesh=true;this.material=material}},
  BoxGeometry:class{getAttribute(){return {count:0}}setAttribute(){}dispose(){}},
  Float32BufferAttribute:class{},Matrix4:class{multiplyMatrices(_,m){this.data=m}},
  InstancedMesh:class extends Node{
    constructor(geometry,material,n){
      super();this.geometry=geometry;this.material=material;
      this.instanceMatrix={array:new Float32Array(n*16),setUsage(){}};
      this.instanceColor={array:new Float32Array(n*3),setUsage(){}};
    }
    setColorAt(n,color){this.instanceColor.array[3*n]=color.c}
    setMatrixAt(n,matrix){this.instanceMatrix.array.set(matrix.data,n*16)}
  }};
test('carrier damage respects health, scene switches, deterministic sinking and shared GLB resources',()=>exercise(T,create));
