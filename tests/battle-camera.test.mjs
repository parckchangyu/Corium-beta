import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const input=readFileSync(new URL('../tools/lab/beta/battle-camera.js',import.meta.url),'utf8');

function field(){
  const cam={zoom:1.5},events={},pointer={active:true,preview:{x:2,y:2}};
  const listen={addEventListener:(name,fn)=>{events[name]=fn}};
  const ctx=vm.createContext({cam,down:{},pointer,c:listen,document:listen,window:listen,
    setZoom:()=>assert.fail("field input changed the scale")});
  vm.runInContext(input,ctx);
  const touch=(type,id,deg=0,r=100)=>{
    const a=deg*Math.PI/180;
    return ctx.fieldGesture({pointerType:'touch',pointerId:id,type:'pointer'+type,
      clientX:id===1?0:r*Math.cos(a),clientY:id===1?0:r*Math.sin(a)});
  };
  return {cam,events,touch,ctx};
}

test('two-finger rotation crosses the angle wrap while scale stays fixed',()=>{
  const {cam,touch,ctx}=field();
  assert.equal(touch('down',1),false);
  assert.equal(touch('down',2,160),true);
  assert.equal(ctx.down,null);
  assert.equal(ctx.pointer.preview,null);
  touch('move',2,161,120);
  assert.equal(cam.zoom,1.5);
  assert.equal(cam.orbit,undefined);
  for(const degrees of [175,-160,-70,20,110,160,180])touch('move',2,degrees,120);
  assert.ok(Math.abs(cam.orbit+20/90)<1e-8);
  const angle=cam.orbit;
  assert.ok(touch('up',2));
  assert.ok(touch('move',1));
  assert.ok(touch('up',1));
  assert.equal(cam.orbit,angle);
  assert.equal(touch('down',1),false);
  touch('down',2);
  touch('move',2,-45,80);
  assert.ok(Math.abs(cam.orbit-(angle+.5))<1e-8);
  assert.equal(cam.zoom,1.5);
});

test('spreading and closing without twisting cannot move the camera or commit a tap',()=>{
  const {cam,touch,ctx}=field();
  Object.assign(cam,{dx:17,dy:-9,orbit:.75});
  const before={...cam};
  touch('down',1);touch('down',2,0,45);
  for(const r of [200,32,195,15,100]){
    assert.ok(touch('move',2,0,r));
    assert.deepEqual(cam,before);
  }
  assert.ok(touch('up',1));assert.ok(touch('up',2));
  assert.equal(ctx.down,null);
  assert.equal(ctx.pointer.active,false);
});

test('a finger crossing cannot flip the board or bypass the rotation threshold',()=>{
  const {cam,touch}=field();
  touch('down',1);touch('down',2);touch('move',2,45,160);
  touch('move',2,45,5);touch('move',2,-135,72);touch('move',2,-134,200);
  assert.ok(Math.abs(cam.orbit+.5)<1e-8);
  touch('move',2,-90,46);
  assert.ok(Math.abs(cam.orbit+1)<1e-8);
  assert.equal(cam.zoom,1.5);
});

test('a third finger, cancellation and blur do not convert the gesture into a tap',()=>{
  const {cam,touch,events,ctx}=field();
  touch('down',1);touch('down',2);touch('move',2,45);
  assert.ok(touch('down',3));
  assert.ok(touch('move',2,90,180));
  assert.ok(touch('cancel',3));
  assert.ok(touch('up',1));assert.ok(touch('up',2));
  assert.ok(Math.abs(cam.orbit+.5)<1e-8);
  assert.equal(cam.zoom,1.5);
  touch('down',1);touch('down',2);events.blur();
  assert.equal(ctx.down,null);
  assert.equal(ctx.pointer.active,false);
  assert.equal(touch('down',1),false);
});
