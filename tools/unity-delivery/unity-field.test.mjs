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
test('the native standing surface follows deployment and elevation while the entire picking grid stays flat',()=>{
  const child={},body={side:0,id:'A09',live:true,faction:'astra'};
  const world={boardSize:10,teams:['astra','union'],captains:[body],troops:[],phase:'action'};
  const packet={side:0,id:'A09',member:-1,x:4.5,y:4.5,lift:.17};
  const drawing={setTransform(){},clearRect(){}};
  const input={getContext:()=>drawing},events=[];
  let displayed=false;
  const sandbox={document:{getElementById:id=>id==='corium-match'?{contentWindow:child}:null},
    queueMicrotask(){},CoriumNativePoses:()=>[packet],CoriumSkillFX:{
      draw(g,e,s,t,shots,i){events.push(i.stagePresented)}
    },
    CoriumPaintStage(i,e,s,t){
      assert.equal(i.stagePresented,false);
      sandbox.CoriumStage.poses(i,e,s,t,0);
      return displayed;
    }};
  sandbox.window=sandbox;
  runInNewContext(source,sandbox);
  const api=sandbox.CoriumStage,logical=api.surfaceAPI;
  assert.equal(logical.surface(11,10),null);
  const n=97,heights=new Float32Array(n*n);
  heights[48*n+48]=.21;
  child.coriumTerrainBed={stage:11,samples:n,heights};
  assert.equal(logical.surface(16,10),null);
  assert.equal(logical.surface(11,8),null);
  const bed=logical.surface(11,10);
  const rise=42*Math.SQRT2*Math.sqrt(1-(23/42)**2);
  assert.ok(Math.abs(bed.standingHeight(4.5,4.5)-.21*rise)<1e-5);
  assert.equal(bed.standingHeight(10,4.5),0);
  const plane=(x,y)=>({x:380+(x-y)*84,y:300+(x+y-9)*46});
  const env={stage:11,boardSize:10,scale:2,preview:true,point:plane,plane};
  assert.equal(api.begin(input,760,600,1,env,world,0,false,[]),null);
  assert.deepEqual(events,[]);
  displayed=true;
  assert.equal(api.begin(input,760,600,1,env,world,0,false,[]),drawing);
  assert.deepEqual(events,[true]);
  const hp=api.unitHud(body).bar;
  assert.ok(Math.abs(hp.y-(300-2*((.21+.17)*rise+52)))<1e-5);
  assert.equal(api.bodyHit(input,world,380,hp.y+12),body);
  const inverse=(x,y)=>({x:4.5+(x-380)/168+(y-300)/92,y:4.5-(x-380)/168+(y-300)/92});
  const grid=logical.regularGrid(plane,inverse,10);
  for(let y=0;y<10;y++)for(let x=0;x<10;x++){
    const pos=api.projected(x,y),hit=grid.pick(pos.x,pos.y);
    assert.equal(pos.y,plane(x,y).y);
    assert.equal(hit.x,x);assert.equal(hit.y,y);
  }
});

test('native coastal easing and both plateau triangles interpolate signed heights at fractional steps',()=>{
  const child={};
  const sandbox={queueMicrotask(){},document:{getElementById:()=>({contentWindow:child})}};
  runInNewContext(source,sandbox);
  const {surface}=sandbox.CoriumStage.surfaceAPI;
  const n=97,rise=42*Math.SQRT2*Math.sqrt(1-(23/42)**2);
  for(const stage of [1,5,6,11,20]){
    const heights=new Float32Array(n*n);
    const coast=stage<=5,stride=coast?12:1,index=coast?18:32,k=index*(n+1);
    heights[k]=.125;heights[k+stride]=-.125;heights[k+n*stride]=.25;heights[k+(n+1)*stride]=.125;
    child.coriumTerrainBed={stage,samples:n,heights};
    const bed=surface(stage);
    const point=t=>(index+stride*t)/9.6-.5;
    const at=(a,b)=>bed.standingHeight(point(a),point(b))/rise;
    assert.ok(Math.abs(at(.5,.5)-(coast?.09375:.0625))<1e-10);
    if(coast){
      assert.ok(Math.abs(at(.11,.11)-.125)<1e-10);
      assert.ok(Math.abs(at(.91,.11)+.125)<1e-10);
    }else{
      assert.ok(Math.abs(at(.25,.25)-.09375)<1e-10);
      assert.ok(Math.abs(at(.75,.75)-.09375)<1e-10);
    }
  }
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

test('a shared berth splits silhouettes, shadows and pick targets inside the tile across an orbit',()=>{
  const row={id:'B19',side:0,deployment:5,live:true,x:3,y:9};
  const miners={side:0,serial:11,role:'mining',tier:1,hp:3,x:3,y:9,
    members:[0,1,2].map(index=>({index,hp:1}))};
  const other={...miners,side:1};
  const view={captains:[row],troops:[miners,other],phase:'command'};
  const app={queueMicrotask(){},TerritosWorld:{pose:()=>({})},
    CombatArt:{position:u=>({x:u.x,y:u.y})},CoriumNativePoses:()=>[
      {member:-1,id:row.id,side:row.side,serial:row.deployment,x:row.x,y:row.y}
    ]};
  runInNewContext(source,app);
  const render=rotation=>{
    const rad=rotation*Math.PI/2,nx=Math.cos(rad)+Math.sin(rad),ny=Math.sin(rad)-Math.cos(rad);
    const point=(x,y)=>({x:42*(nx*x+ny*y),y:23*(-ny*x+nx*y)});
    const i={};
    const [actor]=app.CoriumStage.poses(i,{scale:1,point,rotation},view,1,1);
    assert.equal(i.hud.get(other).x,point(other.x,other.y).x);
    return [actor,i,point];
  };
  const original=JSON.stringify(view);
  for(let j=0;j<80;j++){
    const [pose,i,point]=render(j/20);
    const [offset]=i.crewOffsets;
    assert.equal(offset.serial,11);
    assert.equal(offset.side,0);
    for(const obj of i.contacts){
      assert.equal(Math.round(obj.x),3);assert.equal(Math.round(obj.y),9);
    }
    for(const dot of i.members.get(miners)){
      assert.ok(i.hud.get(row).x-dot.x>14);
    }
    assert.equal(i.hud.get(row).x,point(pose.x,pose.y).x);
    assert.equal(i.hud.get(miners).x,point(offset.x,offset.y).x);
  }
  assert.equal(JSON.stringify(view),original);
  let previous;
  for(let n=0;n<=100;n++){
    miners.x=3+n/100;
    const [pose,i]=render(0);
    const next=i.crewOffsets?.[0]?.x??miners.x;
    if(previous)assert.ok(Math.abs(next-previous)<.016);
    previous=next;
    if(n>=82){assert.equal(next,miners.x);assert.equal(pose.x,3)}
    if(n>82)assert.equal(i.crewOffsets,undefined);
  }
  miners.x=3;miners.hidden=true;
  assert.equal(render(0)[1].crewOffsets,undefined);
  miners.hidden=false;miners.hp=0;
  assert.equal(render(0)[1].crewOffsets,undefined);
});
