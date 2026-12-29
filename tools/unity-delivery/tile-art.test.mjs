import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('./tile-art.js',import.meta.url),'utf8');

function rig(quality='high'){
  const buffers=[];
  class Surface {
    constructor(width,height){
      this.width=width;this.height=height;this.cuts=[];this.draws=[];
      buffers.push(this);
    }
    getContext(){return this}
    beginPath(){} closePath(){} moveTo(){} fill(){} stroke(){} fillRect(){}
    lineTo(x,y){this.cuts.push([x,y,this.fillStyle])}
    createRadialGradient(){return {addColorStop(){}}}
    drawImage(source,...coords){this.draws.push([this.globalCompositeOperation,...coords])}
  }
  const world={OffscreenCanvas:Surface,CORIUM_VIEW:{quality},CombatArt:{
    position(u,time){return {x:u.x+time,y:u.y}}
  }};
  vm.runInNewContext(source,world);
  const hud={
    globalAlpha:.75,images:[],stack:[],
    save(){this.stack.push(this.globalAlpha)},
    transform(...t){this.t=t},
    drawImage(source,...box){this.images.push({source,box,alpha:this.globalAlpha})},
    restore(){this.globalAlpha=this.stack.pop()}
  };
  const e={boardSize:10,stage:1,plane:(x,y)=>({x,y}),state:{},time:0};
  return {e,hud,buffers,paint:(mode='idle')=>world.CoriumTileArt.draw(hud,e,{mode})};
}

test('terrain uses the same projected datum as every grid corner through pan, fractional orbit and zoom',()=>{
  const {e,hud,paint,buffers}=rig();
  for(const n of [8,10]){
    e.boardSize=n;
    for(const turn of [0,.29,1,2.76])for(const scale of [.56,1.8]){
      const a=turn*Math.PI*.5,co=Math.cos(a),si=Math.sin(a);
      e.rotation=turn;
      e.plane=(x,y)=>({x:447+(x*(co+si)-y*(co-si))*42*scale,
        y:68+(x*(co-si)+y*(co+si))*23*scale});
      paint();
      assert.deepEqual(hud.images.at(-1).box,[0,0,n,n]);
      const [xx,xy,yx,yy,x0,y0]=hud.t;
      for(const x of [0,.5,n])for(const y of [0,.5,n]){
        const p=e.plane(x-.5,y-.5);
        assert.ok(Math.hypot(x0+x*xx+y*yx-p.x,y0+x*xy+y*yy-p.y)<1e-9);
      }
    }
  }
  assert.equal(buffers.length,4);
});

test('the four biomes have distinct stone, frond and ember palettes, with repeatable variations per stage',()=>{
  const {e,paint,buffers}=rig();
  const cuts=stage=>{e.stage=stage;paint();return buffers.at(-2).cuts};
  const coast=cuts(1);
  const material=points=>new Set(points.map(p=>p[2]));
  assert.ok(material(coast).has('#2d898a'));
  assert.ok(material(cuts(6)).has('#ae5842'));
  assert.ok(material(cuts(11)).has('#81b75e'));
  assert.ok(material(cuts(16)).has('#433653'));
  assert.notDeepEqual(cuts(2)[0],coast[0]);
  assert.deepEqual(cuts(1),coast);
});

test('unit movement refreshes the private mask only, with lower contrast behind targeting and no HUD erasure',()=>{
  const {e,hud,paint,buffers}=rig('low');
  e.state={mines:[[4,3]],obstacles:[[1,6]],troops:[{x:3,y:2,hp:5},{x:0,y:2,hp:0}],
    captains:[{x:4,y:2,live:true},{x:0,y:3,live:false}]};
  paint();
  const [stone,mask]=buffers;
  assert.equal(stone.width,560);
  assert.equal(mask.draws.length,5);
  assert.equal(mask.draws[0][0],'copy');
  assert.ok(mask.draws.slice(1).every(([blend])=>blend==='destination-out'));
  paint('targeting');
  assert.equal(mask.draws.length,5);
  assert.ok(hud.images[1].alpha<hud.images[0].alpha);
  e.time=.5;paint('action');
  assert.equal(mask.draws.length,10);
  assert.equal(mask.draws[9][1]-mask.draws[4][1],28);
  assert.equal(buffers.length,3);
  assert.equal(hud.globalAlpha,.75);
  assert.equal(hud.stack.length,0);
});

test('no terrain resources are allocated in previews or for a missing field',()=>{
  const {e,paint,buffers}=rig();
  e.preview=true;paint();e.preview=false;e.stage=0;paint();
  assert.equal(buffers.length,0);
});
