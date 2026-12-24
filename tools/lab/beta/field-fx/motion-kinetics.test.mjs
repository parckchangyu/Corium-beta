// CORIUM_PLAYER=/path/to/assembled/player node --test motion-kinetics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';

const player=process.env.CORIUM_PLAYER;
const field=name=>pathToFileURL(resolve(player,'assets/three',name+'.js'));
const art=player&&await import(field('union-action-polish'));
const gear=player&&await import(field('armament'));
const ids=[...'UBAM'].flatMap(prefix=>Array.from({length:20},(_,i)=>prefix+String(i+1).padStart(2,'0')));

function sample(id,age,params={}){
  const {name='attack',take=1,options={},skillId,windup,impact,phase='action'}=params;
  const strike={at:2,take,interval:.41,beat:take,result:'hit',duration:.26,sx:2,sy:3,tx:2,ty:4};
  const u={id,x:2,y:3,side:0,hp:220,curhp:200,live:true,deployment:2,entryAt:0,
    rng:gear.attackFitting(id,0).range,role:'전사',strike:windup||name==='hit'?null:strike,windup,impact};
  const battle={elapsed:2+age,phase,skillCues:[],captains:[u],troops:[],passiveCues:[],shots:[],
    left:8,site:[0,2],teams:['union','black_comet']};
  const motion={name,skillId,time:age,startedAt:2};
  const p={field:true,x:2,y:3,yaw:0};
  const before=JSON.stringify([battle,motion,p]);
  const plan=art.planMotion(id,u,p,2+age,battle,motion,
    {attack:.45,critical:.54,cast:.33,skill:.5,hit:.3,idle:1},art.motionMemory(),options);
  assert.equal(JSON.stringify([battle,motion,p]),before);
  for(const joint of Object.values(plan.offsets))assert(joint.every(Number.isFinite),id);
  return plan;
}

test('Public attack contacts stay fixed. All 80 rigs recover and retain coupled or independent grips',{skip:!player},()=>{
  assert.match(readFileSync(field('armament'),'utf8'),/v\.kineticGrip/);
  for(const id of ids){
    for(let take=0;take<6;take++){
      const contact=sample(id,0,{take}),early=sample(id,.091,{take}),rest=sample(id,.4,{take});
      assert.equal(contact.delivery.kineticGrip,undefined,id);
      assert.equal(rest.delivery.kineticGrip,undefined,id);
      const q=early.delivery.kineticGrip;
      if(gear.joinedArms(id))assert.equal(q,undefined,id);
      else{
        assert.ok(q,id);
        for(const v of [q.lead,q.other]){
          assert.ok(v.every(Number.isFinite),id);
          assert.ok(Math.hypot(...v.slice(0,3))<.16,id);
        }
      }
    }
  }
});

test('Stable windup, alternating follow-through, bow draw, spells and physical skills',{skip:!player},()=>{
  const wind=sample('B04',.08,{name:'idle',windup:{at:2,duration:.2}});
  assert.equal(wind.phase,'windup');
  assert.ok(wind.delivery.kineticGrip);
  const fists=[0,1].map(take=>sample('B04',.1,{take}).delivery.kineticGrip.lead[0]);
  assert.ok(fists[0]*fists[1]<0);
  for(const id of ['A09','A03','B10','U09','U01']){
    assert.deepEqual(sample(id,.083),sample(id,.083));
    assert.equal(sample(id,.083,{phase:'command'}).delivery?.kineticGrip,undefined);
    for(const options of [{reduced:true},{showcase:true},{terminal:true}])
      assert.equal(sample(id,.083,{options}).delivery?.kineticGrip,undefined);
  }
  for(const [id,skillId] of [['B04','C01'],['A03','SA02'],['U01','FU02']])
    for(const name of ['cast','skill'])assert.ok(sample(id,.11,{name,skillId}).delivery.kineticGrip);
});

test('Resolved flank response changes sides without borrowing a firing gesture',{skip:!player},()=>{
  for(const result of ['graze','intercept','hit','predicted']){
    const pair=[1,3].map(sx=>sample('B04',.046,{name:'hit',impact:{at:2,x:2,y:3,sx,sy:3,result}}));
    assert.ok(pair.every(p=>p.reaction===result&&!p.delivery?.kineticGrip));
    assert.notDeepEqual(pair[0].offsets.chest,pair[1].offsets.chest);
  }
});
