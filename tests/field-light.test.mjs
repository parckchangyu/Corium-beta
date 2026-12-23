import test from 'node:test';
import assert from 'node:assert/strict';
import {actorResolution,fitRunningLights} from '../dist/territos/v17/field-light.js';

test('Miniatures follow the device ratio within the field budget, and previews keep their sample cap',()=>{
  assert.equal(actorResolution(844,390,2,false,false),1.44);
  assert.equal(actorResolution(844,390,1,false,false),1);
  assert.equal(actorResolution(844,390,3,true,false),.96);
  assert.equal(actorResolution(844,390,2,false,true),.96);
  assert.equal(actorResolution(1440,900,2,false,false),1);
});

// The real meshes are tested with check-field-art.py and the deployment
// checks. A tapered hull exercises the bracket, damage and remount logic.
class Vector {
  constructor(...a){this.set(...a)}
  set(x,y,z){Object.assign(this,{x,y,z});return this}
  addScaledVector(v,k){return this.set(this.x+v.x*k,this.y+v.y*k,this.z+v.z*k)}
}
class Raycaster {
  set(origin,direction){this.ray={origin,direction}}
  intersectObject(){
    const p=this.ray.origin;
    return [{point:new Vector(Math.sign(p.x)*(p.z<-.25?.76:.49),p.y,p.z*.5)}];
  }
}
class Geometry {
  attributes={normal:{count:0}};
  setAttribute(k,v){this.attributes[k]=v}
  addEventListener(k,fn){this[k]=fn}
}
class Mesh {
  userData={};instanceMatrix={setUsage(){}};
  transforms=[];colors=[];
  constructor(geometry,material,count){Object.assign(this,{geometry,material,count})}
  setMatrixAt(i,a){this.transforms[i]=a}
  setColorAt(i,c){this.instanceColor??={};this.colors[i]=c.hex}
  dispose(){this.freed=true}
}
class Object3D {
  position=new Vector();rotation=new Vector();scale=new Vector();
  updateMatrix(){this.matrix=[this.position,this.rotation,this.scale].flatMap(v=>[v.x,v.y,v.z])}
}
const T={Vector3:Vector,Raycaster,BufferGeometry:Geometry,BoxGeometry:Geometry,InstancedMesh:Mesh,Points:Mesh,
  Float32BufferAttribute:class{},ShaderMaterial:class{},MeshBasicMaterial:class{},Object3D,
  Color:class {
    setHex(v){this.hex=v;return this}
    toArray(){return [0,0,0]}
    multiplyScalar(k){this.hex*=k;return this}
  }};
for(const faction of ['union','black_comet','astra','monarch']){
  test(faction+' hardware follows the hull through power loss and honours low detail and reduced motion',()=>{
    const children=[],g={userData:{externalCarrier:true},scale:{x:1},updateMatrixWorld(){},add:o=>children.push(o)};
    const row={faction,g,size:{x:1.75,y:1.65,z:3}};
    fitRunningLights(T,row);
    assert.equal(children.length,2);
    const [drive,light]=children;
    const render=(time,hp=800,reduced=false)=>row.runLights(time,reduced,60,hp,800,.65);
    render(0);
    assert.equal(drive.transforms.length,drive.count);
    assert.ok(drive.count<=32&&drive.count>0&&drive.transforms.flat().every(Number.isFinite));
    assert.ok(drive.userData.noCast&&light.userData.noCast);
    const rest=structuredClone(drive.transforms);
    render(1.1);
    assert.notDeepEqual(drive.transforms,rest);
    render(2,800,true);
    const quiet=structuredClone(drive.transforms);
    render(3,800,true);
    assert.deepEqual(drive.transforms,quiet);
    render(4,0);
    const sunk=structuredClone(drive.transforms);
    render(5,0);
    assert.deepEqual(drive.transforms,sunk);
    assert.ok(!light.visible&&drive.visible);
    const old=globalThis.CORIUM_VIEW;
    try{
      globalThis.CORIUM_VIEW={quality:'low'};
      render(6);
      assert.ok(light.visible&&!drive.visible);
    }finally{
      if(old===undefined)delete globalThis.CORIUM_VIEW;
      else globalThis.CORIUM_VIEW=old;
    }
    render(7);
    assert.ok(light.visible&&drive.visible);
    drive.geometry.dispose();
    assert.ok(drive.freed);
  });
}
