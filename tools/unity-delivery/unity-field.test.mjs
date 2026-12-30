import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';

const text=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const source=text('unity-field.js');
const app={queueMicrotask(){},CoriumNativePoses:()=>[],TerritosWorld:{pose(e,k){return e.hulls[k]}}};
app.window=app;
runInNewContext(source,app);
const stage=app.CoriumStage;
test('the Unity player owns all bodies, the HUD sends no joint array, mesh, camera renderer or fallback',()=>{
  assert.doesNotMatch(source+text('native-poses.js'),/WebGLRenderer|\bTHREE\.|CoriumThree|matrixWorld|\.joints|webgl2?/i);
  assert.equal(typeof stage.bodyHit,'function');
  assert.equal(stage.ghostHit(0,0,[]),null);
});
test('carrier tap targets and the Unity packet share the same 10x10 berth and heading through every rotation',()=>{
  for(const faction of ['union','black_comet','astra','monarch'])for(let j=0;j<16;j++)for(let k=0;k<32;k++){
    const phase=k*Math.PI/16,a=j*Math.PI/8,c=Math.cos(a),s=Math.sin(a);
    const view={teams:[faction,faction],carrierHP:[800,800],captains:[],troops:[]};
    const e={boardSize:10,time:1,rotation:j/4,scale:1,state:view,
      plane:(x,y)=>({x:42*(x*(c+s)+y*(s-c)),y:23*(x*(c-s)+y*(s+c))})};
    e.hulls=[1,-1].map((sign,side)=>{
      const wx=4.5+sign*6.15*Math.sin(phase),wy=4.5+sign*6.15*Math.cos(phase);
      const q=e.plane(wx,wy);
      const p=stage.carrierVisual(e,side,{wx,wy,x:q.x,y:q.y-32,lift:0});
      assert.ok(p.visual.clearance>=.12-1e-8);
      assert.ok(stage.carrierHit(p,p.x,p.y));
      assert.equal(stage.carrierHit(p,0,0),false);
      return p;
    });
    const packet=stage.poses({},e,view,1,1);
    assert.equal(packet.length,2);
    for(const v of packet){
      assert.equal(v.member,-2);
      assert.equal(v.x,e.hulls[v.side].wx);
      assert.equal(v.y,e.hulls[v.side].wy);
      assert.ok(v.lift>.36);
      assert.ok(Math.abs(Math.cos(v.yaw*Math.PI/180-phase))<1e-7);
    }
  }
});
