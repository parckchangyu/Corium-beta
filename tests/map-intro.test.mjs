import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {adaptThreeHealth} from '../tools/art/three-picking.mjs';
import {adaptMapIntro} from '../tools/lab/beta/map-intro.mjs';

const world=readFileSync(new URL('../dist/territos/v16/world.js',import.meta.url),'utf8');
// Include the relative yaw installed by build-three-pages in both projections.
const base=adaptThreeHealth(world).replace('const a=rotation*Math.PI/2,',
  'if(!showcase&&Number.isFinite(cam.orbit))rotation+=cam.orbit;const a=rotation*Math.PI/2,');
const patched=adaptMapIntro(base);
const reel=age=>Object.freeze({kind:'launch',age,span:2.35});
function camera(code){
  const view={reduceMotion:false};
  const {envFor}=vm.runInNewContext(code+';TerritosWorld',{
    TerrainRelief:{forStage:()=>({height:()=>0,max:0})},
    BattleCinema:{at:s=>s.reel},CORIUM_VIEW:view
  });
  return (stage,site,sequence,controls={},reduced=false,w=844,h=390)=>{
    view.reduceMotion=reduced;
    const cam=Object.freeze({zoom:null,dx:0,dy:0,pixelRatio:1.83,...controls});
    return envFor(w,h,{site:[site,(site+2)%4],reel:sequence},stage,false,cam);
  };
}
const framing=e=>[e.zoom,e.rotation,e.scale,e.plane(3.5,3.5).x,e.plane(3.5,3.5).y];

test('all launch tracks stay on one atlas view, preserve picking and settle on the command camera',()=>{
  const field=camera(patched),original=camera(base),tracks=new Set();
  for(const [w,h] of [[667,308],[844,390]])for(let n=1;n<=20;n++)for(let site=0;site<4;site++){
    const shot=t=>field(n,site,reel(t),{},false,w,h);
    const end=original(n,site,null,{},false,w,h);
    assert.deepEqual(framing(shot(2.35)),framing(end));
    assert.equal(shot(0).zoom,1);
    assert.ok(shot(.55).zoom>=.94&&shot(.55).zoom<1);
    tracks.add(shot(.55).zoom);
    let previous=Infinity;
    for(const t of [0,.25,.55,1.1,1.8,2.35]){
      const env=shot(t),error=Math.abs(env.rotation-end.rotation);
      assert.ok(error<.12&&error<=previous);
      previous=error;
      for(let x=0;x<8;x++)for(let y=0;y<8;y++){
        const p=env.gridPoint(x,y),q=env.pickGrid(p.x,p.y);
        assert.ok(q.x===x&&q.y===y);
      }
    }
  }
  assert.equal(tracks.size,4);
});

test('skip, reduced motion, manual controls and results always retain the live view',()=>{
  const field=camera(patched),original=camera(base);
  for(const stage of [1,6,11,16]){
    for(const overrides of [{zoom:2.22},{dx:15,dy:-9},{orbit:-.27},{orbit:0}]){
      const launch=field(stage,2,reel(.31),overrides);
      assert.deepEqual(framing(launch),framing(original(stage,2,null,overrides)));
      assert.equal(launch.sequence.kind,'launch');
    }
    const settled=framing(original(stage,2,null));
    assert.deepEqual(framing(field(stage,2,reel(.4),{},true)),settled);
    assert.deepEqual(framing(field(stage,2,null)),settled);
    assert.deepEqual(framing(field(stage,2,{kind:'result',age:.7,span:1.25})),settled);
  }
  assert.throws(()=>adaptMapIntro(patched),/ambiguous/);
  assert.throws(()=>adaptMapIntro(base+base),/ambiguous/);
});
