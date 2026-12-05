import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const code = path => readFileSync(new URL('territos/' + path, dist), 'utf8');

test('each playable captain has a distinct name, design and portrait', () => {
  const catalog = vm.runInNewContext(code('captains.js') + code('v16/portraits.js') +
    ';UNITS.map(u => ({...u, portrait:PortraitArt.url(u.id)}))');
  const names = new Set(), designs = new Set(), portraits = new Set();
  for (const {id, name, portrait, faction, ...design} of catalog) {
    names.add(name.normalize('NFKC').replace(/\s/g,'').toLowerCase());
    designs.add(JSON.stringify(design));
    assert.ok(portrait.endsWith('/' + id + '.webp'));
    const data = readFileSync(new URL(portrait, dist));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    portraits.add(createHash('sha256').update(data).digest('hex'));
  }
  for (const set of [names,designs,portraits]) assert.equal(set.size, 60);
});

test('settled elites keep a stable silhouette and the head moves continuously at 60 Hz',()=>{
  const sandbox=vm.createContext({Image:class{complete=true;naturalWidth=640}});
  const {art,rig,catalog,data}=vm.runInContext(['captains.js','factions/registry.js','factions/abilities.js','factions/actives.js','factions/roles.js','factions/union.js','factions/black_comet.js','factions/astra.js'].map(code).join('\n')+';'+code('v17/combat-art.js')+
    code('v17/figures/rig.js')+code('v17/elite-motion.js')+';({art:CombatArt,rig:EliteMotion,catalog:UNITS,data:EliteRigData})',sandbox);
  for(const unit of catalog){
    let width,angle,head;
    const [, ,sx,sy]=data[unit.id][2];
    const g={save(){},restore(){},translate(){},scale(x){width=x},
      transform(a,b){angle=Math.atan2(b,a)},drawImage(_image,x,y){if(x===sx&&y===sy)head=angle}};
    for(const start of [0,3600]){
      let lastHead;
      for(let i=0;i<120;i++){
        const now=start+i/60,p=art.bodyPose(unit,now,false,1,0,1);
        assert.equal(p.turn,0);head=undefined;
        rig.draw(g,unit,120,now,1,p);
        assert.equal(width,1);
        assert.ok(Number.isFinite(head));
        if(i)assert.ok(Math.abs(head-lastHead)<.01,unit.id);
        lastHead=head;
      }
    }
    const left=art.bodyPose(unit,4000,true,0,0,-1);
    assert.equal(left.facing,1);
    assert.equal(art.bodyPose(unit,4000.09,true,.1,0,-1).facing,-1);
    assert.equal(art.bodyPose(unit,4000.17,false,1,0,-1).turn,0);
  }
});

test('the displayed footfall follows distance across tile handoffs',()=>{
  const art=vm.runInNewContext(code('v17/combat-art.js')+';CombatArt');
  const troop={x:2,y:1,ix:1,iy:1,stepAt:0,stepDuration:.72};
  const at=t=>art.position(troop,.72*t);
  const gait=t=>{const p=at(t);return art.bodyPose(troop,.72*t,true,t,0,1,p.travel).phase};
  assert.ok(Math.abs((at(.6).x-at(.4).x)/.2-1)<.12);
  assert.ok(Math.abs(gait(.9)-1.5*(at(.9).x-1))<1e-9);
  const previous=gait(.99999)%1;
  troop.ix++;troop.x++;
  assert.ok(Math.abs(previous-gait(0)%1)<1e-6);
});

test('camera and touch picking agree on every cell in all four orientations', () => {
  const getPoint = code('battle-v15.js').split('function localPoint')[1].split('function onCarrierHull')[0];
  const world = vm.runInNewContext(code('v17/terrain/relief-data.js')+code('v17/terrain-relief.js')+code('v16/world.js') +
    ';({env:TerritosWorld.envFor, pose:TerritosWorld.pose, picker:(env,selection=null,selectedTag=null)=>{const viewEnv=()=>env;return function localPoint' + getPoint + '}})',{atob});
  for (const [w,h] of [[844,390],[1366,768]]) for(let turn=0;turn<4;turn++) {
    const state = {site:[turn,(turn+2)%4]};
    const env = world.env(w,h,state,1,false,{zoom:1.25,dx:14,dy:-23});
    const pick = world.picker(env);
    const planning=[world.picker(env,{mode:"move"}),world.picker(env,null,"U01")];
    for(let x=0;x<8;x++)for(let y=0;y<8;y++){
      const p=env.point(x+.12,y-.15), hit=pick(p.x,p.y);
      assert.ok(hit.x===x && hit.y===y);
      const tile=env.gridPoint(x+.20,y-.20);
      for(const choose of planning){
        const cell=choose(tile.x,tile.y);
        assert.equal(cell.x,x);assert.equal(cell.y,y);
      }
    }
    const own=world.pose(env,0), enemy=world.pose(env,1);
    assert.ok(own.y > enemy.y);
  }
});

test('rotation blocks and restores each build without advancing the battle', () => {
  const orientation = {matches:true};
  const window = {addEventListener(){}}; window.top=window;
  const document = {documentElement:{classList:{toggle(){}}},getElementById(){},addEventListener(){}};
  const context = {window,document,HTMLElement:class {},screen:{},matchMedia:q=>q.includes('orientation')?orientation:{matches:false}};
  const gate=vm.runInNewContext(code('v16/landscape.js')+';LandscapeGate',context);
  assert.equal(gate.blocked(),true);
  orientation.matches=false;
  assert.equal(gate.blocked(),false);
  for(const html of ['index.html','v14.html','v13.html']){
    const entry=readFileSync(new URL(html,dist),'utf8');
    assert.match(entry,/v16\/landscape\.js/);assert.match(entry,/id="orientationGate"/);
  }
});

test('the login scene and every faction preview can draw before and after account restoration', () => {
  const factions = ['union','black_comet','astra'];
  let loggedIn = false;
  const hulls=[], figures=[];
  const noop=()=>{};
  const context = vm.createContext({
    $:()=>({classList:{contains:()=>loggedIn}}),
    makeStage:()=>({mines:[[2,2],[3,5],[5,3]],obstacles:[[1,1],[6,6]]}),
    TerrainRelief:{forStage:()=>({height:()=>0,max:0})},Landform:{foam:noop,shallows:noop},TerrainArt:{ocean:noop,base:noop,prop:noop,ambient:noop},
    ShipArt:{draw:(_ctx,ship)=>hulls.push(ship.faction)},
    FigureArt:{draw:(_ctx,actor)=>figures.push(actor.faction)},
    ctx:{}, prefFaction:'union'
  });
  vm.runInContext(code('v17/combat-art.js')+';'+['v17/season.js','v17/rewards.js','v17/environment.js','captains.js', 'factions/registry.js','factions/abilities.js','factions/actives.js','factions/roles.js', 'factions/union.js', 'factions/black_comet.js', 'factions/astra.js'].map(code).join('\n')+';const unitById=id=>UNITS.find(u=>u.id===id);'+code('v16/world.js'),context);
  function render(stage) {
    hulls.length=0;figures.length=0;
    vm.runInContext('TerritosWorld.render(ctx,844,390,null,'+stage+',{zoom:1,dx:0,dy:0},1,true)',context);
    assert.equal(figures.length,10);
  }
  render(1);assert.deepEqual(hulls.sort(),['black_comet','union']);
  loggedIn=true;
  for(const own of factions)for(let stage=1;stage<=3;stage++){
    context.prefFaction=own;
    render(stage);
    assert.deepEqual(hulls.sort(),[own,factions[(stage+1)%3]].sort());
  }
});

test('continuous orbit keeps projected taps invertible in both directions and settles exactly at each berth',()=>{
  const preference={matches:false},ctx=vm.createContext({atob,matchMedia:()=>preference});
  const w=vm.runInContext(code('v17/terrain/relief-data.js')+code('v17/terrain-relief.js')+code('v16/world.js')+';TerritosWorld',ctx);
  const cam={zoom:1.42,dx:21,dy:-12};
  for(let from=0;from<4;from++)for(const delta of [-1,1]){
    const to=(from+delta+4)%4,scene={site:[to,(from+2)%4],voyages:[{from,delta,at:10},null]};
    const rest=w.envFor(844,390,{site:scene.site},1,false,cam);
    for(let i=0;i<=24;i++){
      const env=w.envFor(844,390,scene,1,false,cam,10+i*.05);
      const carrier=w.pose(env,0);
      assert.ok(Math.max(Math.abs(carrier.wx-3.5),Math.abs(carrier.wy-3.5))>4.45);
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const p=env.point(x,y),hit=env.pick(p.x,p.y);
        assert.equal(hit.x,x);assert.equal(hit.y,y);
      }
    }
    const end=w.envFor(844,390,scene,1,false,cam,11.25);
    assert.deepEqual(end.point(0,0),rest.point(0,0));
    preference.matches=true;
    const reduced=w.envFor(844,390,scene,1,false,cam,10.5);
    assert.deepEqual(reduced.point(3,5),rest.point(3,5));
    preference.matches=false;
  }
});

test('each of 60 miniature rigs has its own source pivots and nonempty atlas regions; all hull headings are packed',()=>{
  const rigs=vm.runInNewContext(code('v17/figures/rig.js')+';EliteRigData');
  assert.equal(Object.keys(rigs).length,60);
  for(const [id,bones] of Object.entries(rigs)){
    assert.equal(bones.length,17,id);
    assert.ok(bones.filter(b=>b.length===8&&b[4]>0&&b[5]>0).length>=12,id);
  }
  const views=vm.runInNewContext(code('v17/figures/hulls.js')+';HullViews');
  for(const frames of Object.values(views)){
    assert.equal(frames.length,64);
    for(const [x,y,w,h,l,t] of frames)assert.ok(x>=0&&y>=0&&w>0&&h>0&&l>=0&&t>=0&&l+w<=312&&t+h<=214);
  }
});

test('close battle camera centers horizontally without changing the zoom or fit scale',()=>{
  const world=vm.runInNewContext(code('v17/terrain/relief-data.js')+code('v17/terrain-relief.js')+code('v16/world.js')+';TerritosWorld',{atob});
  for(const [w,h] of [[844,390],[667,375],[1280,720]]){
    const camera=world.camera(w,h),scene={site:[0,2]};
    const top=h<535?34:55,bottom=h<535?30:48,left=w<900?60:110,right=w<900?9:23;
    assert.equal(camera.defaultZoom,1.42);
    assert.equal(camera.scale,Math.max(.15,Math.min((w-left-right)/960,(h-top-bottom)/520)));
    const e=world.envFor(w,h,scene,1,false,{zoom:null,dx:0,dy:0,pixelRatio:2});
    const center=e.gridPoint(3.5,3.5);
    assert.ok(Math.abs(center.x-w/2)<=.5);
    assert.ok(center.y>h*.35&&center.y<h*.6);
    assert.equal(e.zoom,1.42);
    for(const zoom of [1.42,1.85,2.25]){
      const view=world.envFor(w,h,scene,1,false,{zoom,dx:0,dy:0});
      const p=view.gridPoint(3.5,3.5);
      assert.ok(Math.abs(p.x-w/2)<=.5);
      assert.equal(view.zoom,zoom);
    }
  }
});

test('rigid terrain keeps tile geometry, centre picking, and smooth moving feet at every heading',()=>{
  const {w,field,art}=vm.runInNewContext(code('v17/terrain/relief-data.js')+code('v17/terrain-relief.js')+code('v16/world.js')+code('v17/combat-art.js')+';({w:TerritosWorld,field:TerrainRelief,art:CombatArt})',{atob});
  for(let stage=1;stage<=20;stage++){
    const f=field.visualSurface(stage);
    assert.ok(f.terraceRange>=6);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      if(x===0||x===7||y===0||y===7)assert.equal(f.tileHeight(x,y),f.base);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<8&&y+dy>=0&&y+dy<8)
        assert.ok(Math.abs(f.tileHeight(x,y)-f.tileHeight(x+dx,y+dy))<=6);
    }
    for(let site=0;site<4;site++)for(const delta of [-1,1])for(const age of [0,.23,.55,.91,1.2])for(const zoom of [1.42,2.60]){
      const scene={site:[(site+delta+4)%4,(site+2)%4],voyages:[{from:site,delta,at:0}]};
      const e=w.envFor(844,390,scene,stage,false,{zoom,dx:12,dy:-8,pixelRatio:2},age),t=w.tacticalView(e);
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const outline=e.tileOutline(x,y),corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
        assert.equal(outline.length,4);
        for(let i=0;i<4;i++){
          const p=e.plane(x+corners[i][0],y+corners[i][1]);
          assert.ok(Math.abs(outline[i].x-p.x)<1e-8);
          assert.ok(Math.abs(outline[i].y-p.y+f.tileHeight(x,y)*e.scale)<1e-8);
        }
        // A terrace can hide a lower outer corner; the visible centre and
        // inner tile must remain selectable, not the hidden pixel.
        for(const [dx,dy] of [[0,0],[-.20,-.20],[-.20,.20],[.20,-.20],[.20,.20]]){
          const p=e.gridPoint(x+dx,y+dy),q=e.pickGrid(p.x,p.y),h=t.pick(p.x,p.y);
          assert.equal(q.x,x);assert.equal(q.y,y);assert.equal(h.x,x);assert.equal(h.y,y);
        }
        assert.deepEqual(t.point(x,y),e.gridPoint(x,y));
        for(const [a,b] of e.gridSegments(x,y)){
          assert.ok(Number.isFinite(a.x+a.y+b.x+b.y));
          assert.ok(Math.hypot(b.x-a.x,b.y-a.y)>0);
        }
      }
      const walk=Array.from({length:41},(_,i)=>art.foot(t,1+i/20,2.35,null));
      assert.ok(Math.abs((walk[20].y-e.plane(2,2.35).y)/e.scale+f.standingHeight(2,2.35))<1e-8);
      for(let i=1;i<walk.length;i++)assert.ok(Math.hypot(walk[i].x-walk[i-1].x,walk[i].y-walk[i-1].y)<10);
    }
  }
});

test('all 20 playable heightfields and nonplayable highlands share four permanent level sites',()=>{
  const {w,f}=vm.runInNewContext(code('v17/terrain/relief-data.js')+code('v17/terrain-relief.js')+code('v16/world.js')+';({w:TerritosWorld,f:TerrainRelief})',{atob});
  const signatures=new Set();
  for(let stage=1;stage<=20;stage++){
    const surface=f.visualSurface(stage),rim=f.perimeter(stage);
    assert.ok(rim.peak>surface.max-surface.base+12);
    assert.equal(rim.outer.length,64);assert.equal(rim.indices.length/3,768);assert.ok(rim.maxSlope<=30.5+1e-8);
    signatures.add(JSON.stringify(rim.points.map(p=>p.z)));
    for(const p of rim.points){
      const d=Math.max(Math.abs(p.x-3.5),Math.abs(p.y-3.5))-4;
      assert.ok(d>=-1e-8);
      assert.ok(p.z-surface.base<=27*d+1e-7);
      if(p.t>=.25&&p.t<=.75)assert.equal(p.z,surface.base);
      if(p.r===0)assert.equal(p.z,surface.height(p.x,p.y));
    }
    for(let side=0;side<4;side++)for(let j=0;j<=rim.radials;j++){
      const a=rim.points[side*rim.perSide+j*17+16],b=rim.points[((side+1)%4)*rim.perSide+j*17];
      for(const k of ['x','y','z'])assert.equal(a[k],b[k]);
    }
    for(let site=0;site<4;site++)for(const rotation of [site,site+.37,site+.78]){
      const scene={site:[site,(site+2)%4],voyages:[]};
      const e=w.envFor(844,390,scene,stage,false,{zoom:2.60,dx:10,dy:-9});
      // Exact orthographic sample at intermediate orbit headings.
      const plane=(x,y)=>w.anglePoint(x,y,rotation);
      for(const p of rim.points){
        if(p.r===0)continue;
        const projected=plane(p.x,p.y),z=p.z-surface.base;
        const a=rotation*Math.PI/2,ux=(Math.cos(a)-Math.sin(a))/46,uy=(Math.cos(a)+Math.sin(a))/46;
        const x=p.x-z*ux,y=p.y-z*uy;
        assert.ok(x<-.5||x>7.5||y<-.5||y>7.5,'external surface projects over playable plane');
        assert.ok(Number.isFinite(projected.x));
        const at=e.plane(p.x,p.y),hit=e.pickGrid(at.x,at.y-p.z*e.scale);
        assert.ok(hit.x<0||hit.x>7||hit.y<0||hit.y>7);
      }
      for(let y=0;y<8;y++)for(let x=0;x<8;x++)for(const [dx,dy] of [[0,0],[-.20,-.20],[.20,.20]]){
        const at=e.gridPoint(x+dx,y+dy),hit=e.pickGrid(at.x,at.y);
        assert.equal(hit.x,x);assert.equal(hit.y,y);
      }
      const ship=w.pose(e,0),p=e.plane(ship.wx,ship.wy);
      assert.ok(ship.siteGround);
      assert.ok(Math.abs((p.y-ship.y)/e.scale-surface.base-16)<1e-8);
    }
  }
  assert.equal(signatures.size,20);
});


test('consecutive elite steps do not brake at tile handoffs and the final landing blends into attack',()=>{
  const art=vm.runInNewContext(code('v17/combat-art.js')+';CombatArt');
  const unit={id:'U01',x:2,y:3,sx:1,sy:3,stepAt:0,stepDuration:.5,
    locomotion:{at:0,entry:false,exit:true},motion:{status:'moving',arrived:false},commands:['move','attack'],actionIndex:0};
  const p=art.position(unit,.499);
  const end=art.position(unit,.5);
  assert.ok(p.x>1.99&&end.x===2&&end.moving);
  assert.ok(art.bodyPose(unit,.499,true,p.progress,0,1,p.travel).walk>.99);
  Object.assign(unit,{x:3,sx:2,stepAt:.5,locomotion:{at:.5,entry:true,exit:false},motion:{status:'done',arrived:true}});
  const next=art.position(unit,.501);
  assert.ok(next.x>2&&next.x<2.01&&art.bodyPose(unit,.501,true,next.progress,0,1,next.travel).walk>.99);
  const late=art.position(unit,.98),landing=art.bodyPose(unit,.98,true,late.progress,0,1,late.travel);
  assert.ok(landing.wind>0&&landing.settle>0);
  const atEnd=art.bodyPose(unit,1,false,1,1,1);
  assert.ok(Math.abs(atEnd.settle-landing.settle)<.1);
});

test('attack recoil keeps its original direction while the following walk blends it out',()=>{
  const art=vm.runInNewContext(code('v17/combat-art.js')+';CombatArt');
  const env={point:(x,y)=>({x,y}),scale:1};
  const unit={id:'U01',x:2,y:3,sx:1,sy:3,stepAt:1,stepDuration:.5,
    strike:{at:1,sx:1,sy:3,tx:1,ty:4,duration:.31,melee:true}};
  const a=art.motion(unit,env,1.04),b=art.motion(unit,env,1.30);
  assert.ok(Math.abs(a.dx)<1e-9&&a.dy>0&&a.facing===0);
  assert.ok(Math.abs(b.dy)<Math.abs(a.dy));
});
