import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {installFight303} from './install.mjs';

const root=process.env.CORIUM_PLAYER;
const check=(title,fn)=>test(title,{skip:!root},fn);
const load=name=>root&&import(pathToFileURL(resolve(root,'assets/three',name+'.js')));
const art=await load('union-action-polish');
const events=await load('elite-motion-events');
const gear=await load('armament');
const lengths={idle:1,walk:.5,attack:.45,hit:.31,guard:.36,critical:.56,skill:.5,death:.89};
const strike={at:2,beat:0,take:0,result:'hit',sx:2,sy:3,tx:2,ty:4,duration:.31};
const impact={at:2,take:0,sx:2,sy:4,x:2,y:3,weaponId:'U06',stroke:0,result:'hit',loss:22};
const windup={at:1.83,duration:.17,tx:2,ty:4};
const tilt=(plan,i=0)=>(plan.offsets.pelvis?.[i]??0)+(plan.offsets.chest?.[i]??0);

function pose(id,t,{unit={},point={},scene={},options={},memory,gesture}={}){
  const now=2+t;
  const u={id,x:2,y:3,side:0,hp:100,curhp:78,live:true,deployment:2,entryAt:0,
    rng:gear.attackFitting(id,0).range,role:'전사',...unit};
  const battle={elapsed:now,phase:'action',skillCues:[],captains:[u],troops:[],passiveCues:[],
    shots:[],left:8,site:[0,2],teams:['union','black_comet'],...scene};
  const p={field:true,x:2,y:3,yaw:0,...point};
  const motion=gesture??events.selectEliteMotion(u,p,now,battle,lengths,options);
  const before=JSON.stringify([battle,p,motion]);
  const plan=art.planMotion(id,u,p,now,battle,motion,lengths,memory??art.motionMemory(),options);
  assert.equal(JSON.stringify([battle,p,motion]),before);
  return plan;
}

check('303 · all 80 actors load, strike on the receipt and recover across the 11 fitted attack kinds',async()=>{
  const ids=Object.keys(art.ROSTER_MOTION),kinds=new Set();
  assert.equal(ids.length,80);
  for(const id of ids){
    const prep=pose(id,-.085,{unit:{windup}});
    assert.equal(prep.stroke303,'gather',id);
    const type=prep.delivery.kind;
    if(!prep.delivery.shot||type==='spell')assert.ok(tilt(prep)<-8,id);
    if(['shot','aim','lob'].includes(type))assert.ok(tilt(prep)>4,id);
    for(let take=0;take<6;take++){
      const {kind,shot}=gear.attackFitting(id,gear.attackPose(id,2,take));
      const unit={strike:{...strike,take,beat:take,duration:shot?.26:.31}};
      const contact=pose(id,0,{unit}),carry=pose(id,.06,{unit});
      assert.equal(contact.phase,'impact');
      assert.equal(contact.stroke303,kind);
      assert.equal(contact.delivery.drive,1);
      assert.equal(carry.stroke303,kind);
      assert.ok(carry.delivery.drive>=0&&carry.delivery.drive<=1);
      assert.ok(shot&&kind!=='spell'?tilt(carry)<0:tilt(carry)>10,id+' '+kind);
      assert.equal(pose(id,.39,{unit}).stroke303,undefined);
      for(const plan of [contact,carry]){
        for(const [i,max] of [44,60,34].entries())assert.ok(Math.abs(tilt(plan,i))<max+.001);
        for(const joint of Object.values(plan.offsets))assert.ok(joint.every(Number.isFinite));
        if(gear.joinedArms(id))assert.equal(plan.delivery.kineticGrip,undefined);
      }
      kinds.add(kind);
    }
  }
  assert.equal(kinds.size,11);
  await assert.rejects(installFight303(root),/already mounted/);
});

check('303 · directional contact, absorption and return follow damage time, even when seeking',()=>{
  for(const id of ['U03','B01','A07','M06']){
    const memory=art.motionMemory();
    const sample=(t,event={},yaw=0)=>pose(id,t,{unit:{impact:{...impact,...event}},point:{yaw},memory});
    const front=sample(.066);
    assert.equal(front.recoil303,'hit');
    assert.ok(tilt(front)<-18&&tilt(sample(.16))>6);
    assert.equal(sample(.32).recoil303,undefined);
    assert.deepEqual(sample(.066).offsets,front.offsets);
    assert.ok(tilt(sample(.066,{sy:2}))>18);
    assert.ok(tilt(sample(.066,{sx:1,sy:3}),2)<-15);
    assert.ok(tilt(sample(.066,{sx:3,sy:3}),2)>15);
    assert.ok(tilt(sample(.066,{},Math.PI/2),2)<-15);
    assert.ok(tilt(sample(.105,{result:'predicted'}))<tilt(front));
    const skim=sample(.04,{result:'graze'});
    assert.equal(skim.recoil303,'graze');
    assert.ok(Math.abs(tilt(skim,1))>Math.abs(tilt(skim)));
  }
});

check('303 · guard, skills, movement, suppressed or stale events keep their original pose owners',()=>{
  for(const detail of [
    {point:{field:false}},{point:{moving:true}},{point:{forced:true}},{point:{miss:true}},
    {scene:{phase:'command'}},{scene:{winner:1}},{options:{showcase:true}},{options:{reduced:true}},
    {options:{terminal:{name:'death',at:2}}},{gesture:{name:'skill',time:.1,skillId:'FU03'}},
    {unit:{hidden:true}},{unit:{live:false}},{unit:{curhp:0}},{unit:{entryAt:2.01}},
    {unit:{commands:['guard'],actionIndex:0}}
  ]){
    for(const event of [{strike},{impact}]){
      const plan=pose('U06',.06,{...detail,unit:{...event,...detail.unit}});
      assert.equal(plan.stroke303,undefined,JSON.stringify(detail));
      assert.equal(plan.recoil303,undefined,JSON.stringify(detail));
    }
  }
  for(const result of ['blocked','miss','evade','intercept'])
    assert.equal(pose('B04',.06,{unit:{strike:{...strike,result}}}).stroke303,undefined);
  for(const override of [{loss:0},{sy:3},{result:'intercept'},{at:3}])
    assert.equal(pose('M06',.06,{unit:{impact:{...impact,...override}}}).recoil303,undefined);
});

check('303 · trading blows preserves the firing stance, support foot and original weapon stroke',()=>{
  for(const id of ['U04','A09','B04','M09']){
    const contact=pose(id,.055,{unit:{strike}}),trade=pose(id,.055,{unit:{strike,impact}});
    assert.equal(contact.stroke303,trade.stroke303);
    assert.equal(trade.recoil303,'hit');
    assert.notDeepEqual(contact.offsets.chest,trade.offsets.chest);
    assert.deepEqual(trade.balance,contact.balance);
    assert.deepEqual(trade.shift,contact.shift);
    assert.equal(trade.t,contact.t);
    assert.equal(trade.delivery.hand,contact.delivery.hand);
  }
});
