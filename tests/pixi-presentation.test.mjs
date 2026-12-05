import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const root=new URL('../dist/territos/v17/',import.meta.url);
const code=p=>readFileSync(new URL(p,root),'utf8');
test('presentation snapshots contain immutable copies and each cue is observed once',()=>{
  const b=vm.runInNewContext(code('presentation-bridge.js')+';PresentationBridge');
  const u={id:'U01',side:0,x:1,y:2,curhp:100,live:true};
  const t={side:0,x:2,y:2,hp:50,carry:0};
  const s={round:1,phase:'command',elapsed:0,captains:[u],troops:[t],corium:[300,300],site:[0,2],skillCues:[],damageCues:new Map()};
  const before=JSON.stringify(s),first=b.sync(s,1);assert.equal(JSON.stringify(s),before);
  assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.units)&&Object.isFrozen(first.units[0].position));
  assert.equal(first.events.filter(e=>e.type==='UNIT_APPEARED').length,2);
  const keys=first.units.map(u=>u.key);
  s.elapsed=.05;s.phase='action';u.x=2;u.strike={at:.05,tx:4,ty:2};t.carry=10;
  s.skillCues.push({id:'C01',at:.05,phase:'cast',src:{x:2,y:2},x:4,y:2,side:0});
  s.damageCues.set(u,{at:.05,amount:12,x:2,y:2});
  const next=b.sync(s,1),types=next.events.map(e=>e.type);
  for(const type of ['PHASE_CHANGED','UNIT_MOVED','ATTACK','CARGO_INCREASED','SKILL_CUE','DAMAGE'])assert.ok(types.includes(type),type);
  assert.equal(next.units[0].key,keys[0]);assert.equal(first.units[0].position.x,1);
  assert.equal(b.sync(s,1).events.length,0);
  s.troops=[];s.fallen=[{at:.1,x:2,y:2,side:0}];s.elapsed=.1;
  const end=b.sync(s,1);assert.equal(end.events.filter(e=>e.type==='UNIT_REMOVED').length,1);assert.equal(end.events.filter(e=>e.type==='UNIT_DEATH').length,1);
  assert.notEqual(b.sync({...s},2).match,first.match);
});
test('presentation listeners can unsubscribe without changing simulation state',()=>{
  const b=vm.runInNewContext(code('presentation-bridge.js')+';PresentationBridge',{console});
  const s={elapsed:0,captains:[],troops:[]},before=JSON.stringify(s);
  let count=0;const off=b.subscribe(()=>count++);b.sync(s,1);off();b.sync(s,1);
  assert.equal(count,1);assert.equal(JSON.stringify(s),before);
});
test('GPU sprite geometry accepts all three Canvas drawImage signatures and affine projection',()=>{
  const gpu=vm.runInNewContext(code('pixi-compositor.js')+';CoriumGpuDraw');
  const im={naturalWidth:64,naturalHeight:32};
  assert.equal(JSON.stringify(gpu.imageArgs(im,[5,6])),JSON.stringify([0,0,64,32,5,6,64,32]));
  assert.equal(JSON.stringify(gpu.imageArgs(im,[5,6,10,12])),JSON.stringify([0,0,64,32,5,6,10,12]));
  assert.equal(JSON.stringify(gpu.imageArgs(im,[2,3,4,5,6,7,8,9])),JSON.stringify([2,3,4,5,6,7,8,9]));
  assert.equal(JSON.stringify(gpu.rect({a:0,b:2,c:-2,d:0,e:20,f:10},1,2,3,4)),JSON.stringify([8,12,16,18]));
});

test('presentation journal retains inter-frame events independently for each consumer and bounds history',()=>{
  const b=vm.runInNewContext(code('presentation-bridge.js')+';PresentationBridge');
  const u={id:'U01',live:true,side:0,x:0,y:0,curhp:10,hp:10};
  const state={stageId:1,round:1,phase:'command',captains:[u],troops:[],elapsed:0,site:[0,2],mines:[[2,3]],obstacles:[[3,4]],wallCells:new Set([9]),environment:{current:0,rocks:[{x:3,y:4,hp:2,maxHP:3,at:0}],cues:[]},deliveryCues:[]};
  const first=b.sync(state,1),cursor=first.cursor;
  assert.ok(Object.isFrozen(first.map.mines[0]));assert.equal(first.map.rocks[0].hp,2);
  u.x=1;state.elapsed=.05;state.environment.rocks[0].hp=1;state.site[0]=1;state.deliveryCues.push({x:1,y:1,at:.05,amount:10,lane:2});
  const next=b.sync(state,1);b.sync(state,1);
  const a=b.readSince(cursor),c=b.readSince(cursor);
  assert.equal(JSON.stringify(a),JSON.stringify(c));
  assert.ok(a.events.some(e=>e.type==='UNIT_MOVED'));assert.ok(a.events.some(e=>e.type==='RESOURCE_DELIVERED'));assert.ok(a.events.some(e=>e.type==='CARRIER_MOVED'));
  assert.equal(b.readSince(a.cursor).events.length,0);
  assert.equal(first.map.rocks[0].hp,2);assert.equal(next.map.rocks[0].hp,1);assert.equal(next.deliveryCues[0].lane,2);
  for(let i=0;i<1030;i++){u.x=(u.x+1)%8;state.elapsed+=.05;b.sync(state,1)}
  const capped=b.readSince(cursor);assert.equal(capped.truncated,true);assert.equal(capped.events.length,1024);assert.ok(capped.events.every((e,i)=>!i||e.seq===capped.events[i-1].seq+1));
  b.sync({...state,captains:[]},2);assert.equal(b.readSince(capped.cursor).reset,true);
});
test('GPU solid colors preserve CSS alpha and only convex single-winding polygons are accepted',()=>{
  const gpu=vm.runInNewContext(code('pixi-compositor.js')+';CoriumGpuDraw');
  assert.equal(gpu.solidColor('#abcf').color,0xaabbcc);assert.equal(gpu.solidColor('#abcf').alpha,1);
  assert.equal(gpu.solidColor('rgba(12, 34, 56, .25)').alpha,.25);
  assert.equal(gpu.solidColor('#12345680').alpha,128/255);
  assert.equal(gpu.solidColor({}),null);
  assert.equal(gpu.convex([[0,0],[3,0],[3,2],[0,2]]),true);
  assert.equal(gpu.convex([[0,0],[3,0],[1,1],[3,2],[0,2]]),false);
  assert.equal(gpu.convex([[0,0],[3,2],[3,0],[0,2]]),false);
});

test('native stroke handles uniform camera transforms and directional arc sweeps',()=>{
  const gpu=vm.runInNewContext(code('pixi-compositor.js')+';CoriumGpuDraw');
  assert.equal(gpu.uniformScale({a:0,b:2,c:-2,d:0}),2);
  assert.equal(gpu.uniformScale({a:2,b:0,c:0,d:1}),0);
  const m={a:1,b:0,c:0,d:1,e:0,f:0},q=gpu.arcPoints(m,0,0,10,5,0,0,Math.PI/2,false);
  assert.ok(Math.abs(q[0][0]-10)<1e-8&&Math.abs(q.at(-1)[1]-5)<1e-8);
  const reverse=gpu.arcPoints(m,0,0,10,10,0,0,-Math.PI/2,true);assert.ok(reverse[1][1]<0);
});
test('native VFX recipe coverage, particle budget and enemy trap visibility',()=>{
  class Graphics{clear(){return this}poly(){return this}ellipse(){return this}moveTo(){return this}lineTo(){return this}stroke(){return this}fill(){return this}destroy(){}}
  class Container{constructor(){this.children=[]}setFromMatrix(){}addChild(...children){this.children.push(...children)}destroy(){}}
  class ParticleContainer{constructor(){this.particleChildren=[]}addParticle(p){this.particleChildren.push(p)}removeParticles(a,b){this.particleChildren.splice(a,b-a)}}
  class Particle{constructor(o){Object.assign(this,o)}}
  const P={Graphics,Container,ParticleContainer,Particle,Matrix:class{},Texture:{WHITE:{width:16,height:16}}},V=vm.runInNewContext(code('pixi-vfx.js')+';CoriumPixiVfx');
  const v=V.create(P),point=(x,y)=>({x:150+(x-y)*34,y:50+(x+y)*18}),e={scale:1,point,gridPoint:point,reduced:false};
  const item=id=>({id,phase:['C02','FB02','SU01','SB02'].includes(id)?'impact':'release',at:0,life:1,rank:id[0]==='S'?3:id[0]==='F'?2:1,faction:'union',cue:{src:{x:2,y:3},x:4,y:3,arrival:{x:5,y:3}}});
  assert.equal(Object.keys(V.profiles).length,21);
  for(const id of Object.keys(V.profiles)){v.reset();assert.ok(v.draw('skills',e,[item(id)],.32),id);assert.ok(v.stats().vfxSkills.includes(id),id)}
  v.reset({quality:'low'});v.draw('skills',e,Array(20).fill(item('SU01')),.3);assert.equal(v.stats().vfxParticles,320);
  v.reset({particles:false});v.draw('skills',e,[item('SU01')],.3);assert.equal(v.stats().vfxParticles,0);assert.ok(v.stats().vfxDraws>0);
  v.reset();assert.equal(v.draw('zone',e,{id:'SB02',effect:'trap',side:1,x:2,y:2,until:8,duration:8},.3),null);
});


test('GPU presentation reclaims unused vector pools without destroying active nodes',()=>{
  const destroyed=[];
  class Graphics {
    clear(){return this} poly(){return this} fill(){return this}
    destroy(){destroyed.push(this)}
  }
  const stage={children:[],removeChildren(){this.children=[]},addChild(node){this.children.push(node)}};
  const app={stage,renderer:{render(){}}};
  const transform={a:1,b:0,c:0,d:1,e:0,f:0};
  const g={canvas:{width:128,height:128},getTransform(){return transform},save(){},restore(){},setTransform(){},clearRect(){},globalAlpha:1,globalCompositeOperation:'source-over',filter:'none',fillStyle:'#ffffff',shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0,fillRect(){}};
  const gpu=vm.runInNewContext(code('pixi-compositor.js')+';CoriumGpuDraw');
  const renderer=gpu.create({Graphics},app);
  let first=renderer.begin(g,128,128);first.ctx.fillRect(0,0,12,12);first.append({});first.ctx.fillRect(20,20,12,12);first.finish();
  for(let i=2;i<=360;i++){const f=renderer.begin(g,128,128);f.ctx.fillRect(0,0,12,12);f.finish()}
  assert.equal(destroyed.length,1);
  assert.equal(stage.children.length,1);
  assert.notEqual(stage.children[0],destroyed[0]);
  renderer.destroy();assert.equal(destroyed.length,2);
});


test('native Bezier sampling preserves endpoints and rejects invalid coordinates',()=>{
  const gpu=vm.runInNewContext(code('pixi-compositor.js')+';CoriumGpuDraw');
  const quadratic=gpu.curvePoints([0,0],[[16,32]],[32,0]);
  assert.deepEqual(Array.from(quadratic.at(-1)),[32,0]);
  assert.ok(quadratic.some(p=>p[1]>15));
  const cubic=gpu.curvePoints([0,0],[[0,32],[32,32]],[32,0]);
  assert.deepEqual(Array.from(cubic.at(-1)),[32,0]);
  assert.ok(cubic.some(p=>p[1]>23));
  assert.ok(cubic.length<=48);
  assert.equal(gpu.curvePoints(null,[[0,0]],[1,1]),null);
  assert.equal(gpu.curvePoints([0,0],[[Infinity,0]],[1,1]),null);
});


test('sixteen-direction rig heading is stable, camera-relative and read-only',()=>{
  const art=vm.runInNewContext(code('combat-art.js')+';CombatArt');
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    assert.equal(art.heading16(Math.sin(a),Math.cos(a)),i);
  }
  assert.equal(art.heading16(0,0,12),12);
  assert.equal(art.heading16(NaN,0,4),4);
  const unit={id:'U01',x:3,y:3,sx:2,sy:3,stepAt:1},before=JSON.stringify(unit);
  const straight={plane:(x,y)=>({x,y})},rotated={plane:(x,y)=>({x:-y,y:x})};
  assert.equal(art.visualHeading(unit,straight,{moving:true}),4);
  assert.equal(art.visualHeading(unit,rotated),0);
  unit.stepAt=null;
  assert.equal(art.visualHeading(unit,rotated),0);
  unit.stepAt=1;assert.equal(JSON.stringify(unit),before);
  assert.equal(art.visualHeading(unit,straight,{target:{x:3,y:2}}),8);
  assert.equal(JSON.stringify(unit),before);
});
test('elite forward kinematics preserves bind pose, parent rotation and reusable buffers',()=>{
  const rig=vm.runInNewContext(code('elite-motion.js')+';EliteMotion');
  const bones=Array.from({length:17},(_,i)=>[i,i*2]),angles=Array(17).fill(0);
  const input=JSON.stringify([bones,angles]),out=rig.solveRig(bones,angles);
  for(let i=0;i<17;i++){
    assert.equal(out[0][i],1);assert.equal(out[1][i],0);
    assert.equal(out[2][i],bones[i][0]);assert.equal(out[3][i],bones[i][1]);
  }
  assert.equal(JSON.stringify([bones,angles]),input);
  angles[0]=Math.PI/2;
  assert.equal(rig.solveRig(bones,angles,{},out),out);
  for(let i=0;i<17;i++){
    assert.ok(Math.abs(out[0][i])<1e-8);assert.ok(Math.abs(out[1][i]-1)<1e-8);
    assert.ok(Math.abs(out[2][i]+bones[i][1])<1e-8);
    assert.ok(Math.abs(out[3][i]-bones[i][0])<1e-8);
  }
});


test('directional rig registration rejects incomplete or invalid atlases and preserves legacy draw fallback',()=>{
  const bones=Array.from({length:17},(_,i)=>[i,i,i*2,0,2,2,0,0]);
  const paint=Array.from({length:17},(_,i)=>16-i);
  const views=Array.from({length:16},(_,i)=>({sheet:i===6?'missing':'U01-view-'+i,bones,paint,mirrorX:false}));
  class Image {
    set src(url){this.url=url;this.complete=!url.includes('missing');this.naturalWidth=64;this.naturalHeight=64}
  }
  const globals={Image,EliteRigData:{U01:bones},FactionRegistry:{get:()=>({visuals:{rig:'U'},trooper:{art:'union'}}),index:()=>0}};
  const rig=vm.runInNewContext(code('elite-motion.js')+';EliteMotion',globals);
  assert.equal(rig.registerDirectionalRig('U01',views.slice(0,15)),false);
  assert.equal(rig.directionalRig('U01',4),null);
  assert.equal(rig.registerDirectionalRig('U01',views),true);
  const variant=rig.directionalRig('U01',4);
  assert.equal(variant.sheet,'U01-view-4');assert.ok(Object.isFrozen(variant.bones[0]));
  assert.equal(rig.fitsRigAtlas(variant,64,64),true);assert.equal(rig.fitsRigAtlas(variant,16,16),false);
  assert.equal(rig.registerDirectionalRig('U01',views.map(v=>({...v,paint:Array(17).fill(0)}))),false);
  assert.equal(rig.directionalRig('U01',4),variant);
  const drawn=[],g={save(){},restore(){},scale(){},translate(){},transform(){},drawImage(image,...a){drawn.push({url:image.url,sx:a[0]})}};
  const unit={id:'U01',faction:'union',side:0,role:'화력'};
  assert.equal(rig.draw(g,unit,44,0,1,{heading16:4}),true);
  assert.equal(drawn.length,17);assert.ok(drawn.every(d=>d.url.includes('U01-view-4-rig.webp')));
  assert.equal(drawn[0].sx,32);
  drawn.length=0;
  assert.equal(rig.draw(g,unit,44,0,-1,{heading16:6}),true);
  assert.ok(drawn.every(d=>d.url.endsWith('/U-rig.webp')));
  const invalid=views.map(v=>({...v,bones:v.bones.map((b,i)=>i===0?[...b.slice(0,4),2,0,...b.slice(6)]:b)}));
  assert.equal(rig.registerDirectionalRig('U02',invalid),false);
  assert.equal(rig.registerDirectionalRig('U02',views.map((v,i)=>({...v,sheet:'U02-view-'+i}))),true);
  for(let i=0;i<16;i++){
    assert.equal(rig.draw(g,unit,44,0,1,{heading16:i}),true);
    assert.equal(rig.draw(g,{...unit,id:'U02'},44,0,1,{heading16:i}),true);
  }
  assert.equal(rig.directionalCacheSize(),24);
});

test('coastal orthographic art keeps a full 8x8 top and four unobstructed berth margins',()=>{
  const map=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  for(let stage=1;stage<=5;stage++){
    const sides=map.coastalOutline(stage,12);
    assert.equal(sides.length,4);
    for(let i=0;i<4;i++){
      assert.equal(sides[i].length,13);
      assert.deepEqual(Array.from(sides[i].at(-1)),Array.from(sides[(i+1)%4][0]));
      for(const [x,y] of sides[i]){
        assert.ok(Math.max(Math.abs(x-3.5),Math.abs(y-3.5))>=4.22-1e-9);
        assert.ok(Math.max(Math.abs(x-3.5),Math.abs(y-3.5))<=4.52);
      }
      // The central four tiles' dock access is not narrowed by coastline relief.
      for(const [x,y] of sides[i].slice(4,9))assert.ok(Math.abs(Math.max(Math.abs(x-3.5),Math.abs(y-3.5))-4.22)<1e-8);
    }
  }
});
test('world-projected coastal water has a stable tile origin and covers the viewport at every camera angle',()=>{
  const {waterLayout}=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  for(const rotation of [0,.37,1,1.68,2,3,3.91])for(const scale of [.15,.62,1.8]){
    const a=rotation*Math.PI/2,c=Math.cos(a),s=Math.sin(a),e={scale,plane(x,y){return {x:447+32+42*scale*((x-3.5)*(c+s)+(y-3.5)*(s-c)),y:178-49+23*scale*((x-3.5)*(c-s)+(y-3.5)*(c+s))}}};
    const q=waterLayout(e,844,390,54),det=q.a*q.d-q.b*q.c;
    assert.ok(det>0);
    assert.ok(q.left%8===0&&q.top%8===0);
    for(const [x,y] of [[0,0],[844,0],[844,390],[0,390]]){
      const u=x-q.origin.x,v=y-q.origin.y,wx=(q.d*u-q.c*v)/det,wy=(q.a*v-q.b*u)/det;
      assert.ok(wx>=0&&wx<=q.right-q.left&&wy>=0&&wy<=q.bottom-q.top);
    }
  }
});

test('coastal water scrolls independently and all four regions omit artificial carrier ramps',()=>{
  const {waterMotion,berthRamps}=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  const a=waterMotion(0,384,384),b=waterMotion(2,384,384);
  const hi=waterMotion(2,768,768);assert.equal(hi.x,b.x*2);assert.equal(hi.y,b.y*2);
  assert.notEqual(a.x,b.x);assert.notEqual(a.y,b.y);assert.notEqual(a.foamAlpha,b.foamAlpha);
  for(const t of [-5,0,1,5000]){
    const q=waterMotion(t,384,384);assert.ok(q.x>=0&&q.x<384&&q.y>=0&&q.y<384);
    assert.deepEqual(Object.values(waterMotion(t,384,384,true)),[0,0,0]);
  }
  assert.equal(berthRamps('quay').length,0);
  for(const region of ['quarry','grove','core'])assert.equal(berthRamps(region).length,0);
});

test('coastal micro relief is deterministic, small, nonblocking and clear of every berth',()=>{
  const {microReliefPlan,microOutline,reliefBlocked}=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  for(let stage=1;stage<=5;stage++){
    const state={mines:[[2,2],[5,3],[3,5]],obstacles:[[1,3],[6,4]],wallCells:new Set([4*8+4])};
    const before=JSON.stringify({mines:state.mines,obstacles:state.obstacles,walls:[...state.wallCells]});
    const blocked=reliefBlocked(state),items=microReliefPlan(stage,blocked);
    assert.ok(items.length>=10&&items.length<=30);
    assert.equal(JSON.stringify(items),JSON.stringify(microReliefPlan(stage,blocked)));
    for(const p of items){
      assert.ok(p.x>=1&&p.x<=6&&p.y>=1&&p.y<=6);
      assert.ok(!blocked.has(p.y*8+p.x));assert.ok(p.height>0&&p.height<=6);
      assert.ok(Math.abs(p.u-p.x)>.25&&Math.abs(p.v-p.y)>.25);
      for(const [u,v] of microOutline(p))assert.ok(Math.abs(u-p.x)<.49&&Math.abs(v-p.y)<.49);
    }
    assert.equal(JSON.stringify({mines:state.mines,obstacles:state.obstacles,walls:[...state.wallCells]}),before);
  }
  assert.equal(microReliefPlan(6).length,0);
  assert.equal(microReliefPlan(20).length,0);
});

test('coastal production atlas validates all shared corner seams and selects 32 orthographic sprite views',()=>{
  const {validateCoastalCatalog,detailHeading,detailFrame,grainAssets}=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  const c=JSON.parse(readFileSync(new URL('../dist/assets/native-renderer/quay-tileset.json',import.meta.url),'utf8'));
  assert.ok(validateCoastalCatalog(c));
  assert.equal(c.tile.size,192);assert.deepEqual(c.tile.grains,[2,4,6,8]);assert.equal(c.artDirection,'unit-matched-coast-v1');assert.equal(c.detail.cell,128);assert.equal(c.detail.pages,2);
  const invalidGrain=JSON.parse(JSON.stringify(c));invalidGrain.tile.grains=[4,5,8];
  assert.throws(()=>validateCoastalCatalog(invalidGrain),/Invalid coastal game art catalog/);
  assert.equal(new Set(c.tile.layouts.map(row=>row.join('/'))).size,5);
  assert.ok(c.tile.layouts.every(row=>new Set(row).size>12));
  const wrong=JSON.parse(JSON.stringify(c));wrong.tile.layouts[0][0]=63;
  assert.throws(()=>validateCoastalCatalog(wrong),/seam/);
  for(const [rotation,heading] of [[0,0],[1,8],[2,16],[3,24],[4,0],[-1,24],[.5,4]])assert.equal(detailHeading(rotation),heading);
  for(const type of c.detail.kinds)for(let seed=0;seed<3;seed++)for(let h=0;h<32;h++){
    const f=detailFrame({type,seed},c.detail,h);
    assert.ok(f.page===Math.floor(h/16)&&f.x>=0&&f.x+128<=2048&&f.y>=0&&f.y+128<=1536);
  }
});

test('coastal grain banks use explicit bounded asset names, and each of the five boards ships all comparison styles',()=>{
  const pixi=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}});
  const {grainAssets}=pixi.artGeometry;
  assert.equal(pixi.setCoastalGrain(99),false);
  assert.equal(pixi.grainStatus().requested,2);
  const seen=new Set();
  for(let stage=1;stage<=5;stage++)for(const grain of [2,4,6,8]){
    const assets=grainAssets(stage,grain),suffix=grain===2?'':'-p'+grain;
    assert.equal(assets.boardName,'board-'+String(stage).padStart(2,'0')+suffix);
    assert.equal(assets.tileName,'quay-tiles'+suffix);
    for(const name of [assets.boardName,assets.tileName]){
      const url=new URL('../dist/assets/native-renderer/'+name+'.webp',import.meta.url);
      const data=readFileSync(url);assert.equal(data.toString('ascii',8,12),'WEBP');
      if(name.startsWith('board-'))seen.add(name);
    }
  }
  assert.equal(seen.size,20);
  assert.equal(grainAssets(6,8).boardName,'board-06');
  assert.equal(grainAssets(6,8).tileName,null);
  assert.throws(()=>grainAssets(1,5),/Invalid coastal grain size/);
});

test('legacy terrain contains no separate carrier landing surface',()=>{
  const src=readFileSync(new URL('../dist/territos/v17/coastal-island.js',import.meta.url),'utf8');
  assert.doesNotMatch(src,/function docks\(|\bdocks\(g,/);
});

test('pilot tile mesh uses the same diagonal split and continuous world-space boundaries',()=>{
  const {tileGeometry}=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  const c=JSON.parse(readFileSync(new URL('../dist/assets/native-renderer/quay-tileset.json',import.meta.url),'utf8'));
  const g=tileGeometry(c.tile,1,4);
  assert.equal(g.points.length,1600);assert.equal(g.triangleCount,2048);
  assert.deepEqual(Array.from(g.indices.slice(0,6)),[0,1,5,1,6,5]);
  assert.ok(Array.from(g.indices).every(i=>i>=0&&i<1600));
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const start=(y*8+x)*25;
    if(x<7)for(let j=0;j<5;j++)assert.deepEqual(Array.from(g.points[start+j*5+4]),Array.from(g.points[start+25+j*5]));
    if(y<7)for(let i=0;i<5;i++)assert.deepEqual(Array.from(g.points[start+20+i]),Array.from(g.points[start+200+i]));
  }
  const flat=tileGeometry(c.tile,2,1);assert.equal(flat.triangleCount,128);
});

test('every region has a subdivided playable board and separate exterior materials',()=>{
  const {tileGeometry}=vm.runInNewContext(code('pixi-map.js')+';CoriumPixi',{URLSearchParams,location:{search:''}}).artGeometry;
  for(const stage of [6,11,16,20]){
    const g=tileGeometry(null,stage,4);
    assert.equal(g.points.length,1600);assert.equal(g.triangleCount,2048);
    assert.ok(Array.from(g.uvs).every(v=>v>=0&&v<=1));
  }
  for(const id of ['quay','quarry','grove','core'])for(const name of [id+'-ridge',id+'-relief-light']){
    const data=readFileSync(new URL('../dist/assets/native-renderer/'+name+'.webp',import.meta.url));
    assert.equal(data.toString('ascii',8,12),'WEBP');
  }
});
