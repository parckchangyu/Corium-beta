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

test('camera and touch picking agree on every cell in all four orientations', () => {
  const getPoint = code('battle-v15.js').split('function localPoint')[1].split('function onCarrierHull')[0];
  const world = vm.runInNewContext(code('v16/world.js') +
    ';({env:TerritosWorld.envFor, pose:TerritosWorld.pose, picker:env=>{const viewEnv=()=>env;return function localPoint' + getPoint + '}})');
  for (const [w,h] of [[844,390],[1366,768]]) for(let turn=0;turn<4;turn++) {
    const state = {site:[turn,(turn+2)%4]};
    const env = world.env(w,h,state,1,false,{zoom:1.25,dx:14,dy:-23});
    const pick = world.picker(env);
    for(let x=0;x<8;x++)for(let y=0;y<8;y++){
      const p=env.point(x+.12,y-.15), hit=pick(p.x,p.y);
      assert.ok(hit.x===x && hit.y===y);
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
    CoastalIsland:{surf:noop},TerrainArt:{ocean:noop,base:noop,prop:noop},
    ShipArt:{draw:(_ctx,ship)=>hulls.push(ship.faction)},
    FigureArt:{draw:(_ctx,actor)=>figures.push(actor.faction)},
    ctx:{}, prefFaction:'union'
  });
  vm.runInContext(code('v17/combat-art.js')+';'+code('captains.js')+';const unitById=id=>UNITS.find(u=>u.id===id);'+code('v16/world.js'),context);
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
