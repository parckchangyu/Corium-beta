import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import './poses.js';

const root=process.env.CORIUM_PLAYER||'.';
const read=name=>readFileSync(join(root,name),'utf8');
const T=await import(pathToFileURL(join(root,'assets/three/three.core.min.js')));
const world=read('territos/v16/stage-view.js'),renderer=read('territos/v17/stage-renderer.js');
const {models}=JSON.parse(read('assets/three/carrier-glb-manifest.json'));
const rad=Math.PI/180,HEIGHT=42*Math.SQRT2*Math.cos(Math.asin(23/42));
const ships=new Map();
for(const m of models){
  // Read the same rigid mesh bounds and orientation as the packaged loader.
  const bytes=readFileSync(join(root,'assets/three',m.file));
  const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const a=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  const extent=new T.Vector3(...a.max).sub(new T.Vector3(...a.min))
    .applyAxisAngle(new T.Vector3(0,1,0),m.yaw);
  const size=new T.Vector3(...extent.toArray().map(Math.abs));
  assert.ok(size.z>size.x,m.id);
  size.multiplyScalar(m.length/size.z);
  ships.set(m.id,{bounds:new T.Box3().setFromCenterAndSize(new T.Vector3(),size)});
}
function part(text,a,b){
  const i=text.indexOf(a),j=text.indexOf(b,i);
  assert.ok(i>=0&&j>i,a);
  return text.slice(i,j);
}
// Execute the actual berth, path, clearance and picking functions without a GPU.
const {pose,carrierHit}=runInNewContext(`
  const fieldSize=s=>s.boardSize,fieldSpan=e=>e.boardSize,fieldMid=e=>(e.boardSize-1)/2;
  const TerrainRelief={perimeter:()=>({base:16,peak:47})},unionFlight=null,smooth=t=>clamp(t)**2*(3-2*clamp(t));
  ${part(world,'const clamp=t=>Math.max(0,Math.min(1,t));','function camera(')}
  ${part(world,'function pose(env,side)','function hatchPoint(')}
  ${part(renderer,'function unprojectDelta(','function bindSoles(')}
  ${part(renderer,'const carrierBounds=new Map()','function finaleStrokes(')}
  ${part(renderer,'function carrierVisual(','function ships(')}
  globalThis.CoriumStage=globalThis.CoriumThree={carrierVisual};
  ({pose,carrierHit})
`,{T,externalCarriers:ships,HEIGHT});

function sample(id,site,turn,boardSize=10,leg=null,time=0){
  const mid=(boardSize-1)*.5,c=Math.cos(turn*Math.PI/2),s=Math.sin(turn*Math.PI/2);
  const plane=(x,y)=>({x:42*((x-mid)*(c+s)+(y-mid)*(s-c)),y:23*((x-mid)*(c-s)+(y-mid)*(c+s))});
  const state={boardSize,site:[site],teams:[id],voyages:[leg],carrierHP:[800]};
  const e={stage:1,time,boardSize,plane,master:true,rotation:turn,scale:1,state};
  const p=pose(e,0),v=p.visual;
  const g={position:v,rotation:new T.Euler(...v.rotation)};
  const size=ships.get(id).bounds.getSize(new T.Vector3());
  const [row]=CoriumStagePoses({actorsByUnit:[],ships:[{g,size}]},e);
  assert.equal(row.member,-2);
  assert.ok(v.clearance>=.12-1e-8);
  // StageMotion.cs uses yaw = 180 - p.yaw. World Z is the inverse of grid Y.
  const worldYaw=(180-row.yaw)*rad;
  const axis={x:Math.sin(worldYaw),y:-Math.cos(worldYaw)};
  if(!leg){
    assert.ok(row.lift>.363);
    const center=plane(row.x,row.y);
    assert.ok(carrierHit(p,center.x,center.y-(row.lift+size.y/2)*HEIGHT));
  }
  for(const d of [-.38,0,.38]){
    const k=d*ships.get(id).bounds.max.z*2;
    const q=plane(row.x+k*axis.x,row.y+k*axis.y);
    assert.ok(carrierHit(p,q.x,q.y-v.y*HEIGHT),id+' hull tap');
  }
  return axis;
}

test('all four carrier broadsides follow their berth under camera rotation on both maps',()=>{
  assert.equal(ships.size,4);
  for(const id of ships.keys())for(const size of [8,10])for(let site=0;site<4;site++)for(const turn of [0,.31,1,2,3]){
    const axis=sample(id,site,turn,size);
    assert.ok(Math.abs(axis.x*Math.sin(site*Math.PI/2)+axis.y*Math.cos(site*Math.PI/2))<1e-8,id);
  }
});
test('heading turns continuously through the last berth and across both wrap directions',()=>{
  for(const delta of [-1,1,2]){
    const from=delta>0?3:0,site=(from+delta+4)%4;
    let prev=sample('black_comet',from,0);
    for(let i=0;i<=60;i++){
      const cur=sample('black_comet',site,.25,10,{at:0,from,delta},i/50);
      assert.ok(prev.x*cur.x+prev.y*cur.y>.99);
      prev=cur;
    }
    assert.deepEqual(prev,sample('black_comet',site,.25));
  }
});
