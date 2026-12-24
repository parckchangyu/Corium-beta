// Usage: node check.mjs <assembled Pages directory>
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {edgeLight,impactStrokes} from './accents.mjs';

const art=name=>import(pathToFileURL(resolve(process.argv[2],'assets/three',name+'.js')));
const {planMotion,motionMemory}=await art('union-action-polish');
const {attackFitting}=await art('armament');
const {drawSkill}=await art('skill-art');

function plan(id,{dt=.06,name='attack',hp=100,done=false,reduced=false}={}){
  const u={id,side:0,deployment:1,x:2,y:3,curhp:hp,hp:100,rng:attackFitting(id,0).range,
    strike:{at:1,beat:0},live:true,role:'전사',commandComplete:done};
  const p={field:true,x:2,y:3,yaw:0};
  if(name==='walk'){
    Object.assign(u,{stepDuration:.42,stepAt:1});
    Object.assign(p,{travel:dt/.42,progress:dt/.42,moving:true});
  }
  const battle={elapsed:1+dt,captains:[u],troops:[],phase:'action',skillCues:[],shots:[],
    passiveCues:[],left:8,site:[0,2],teams:['union','black_comet']};
  const before=JSON.stringify(battle);
  const result=planMotion(id,u,p,1+dt,battle,{name,time:dt},{attack:.45,idle:1,walk:.42},motionMemory(),{reduced});
  assert.equal(JSON.stringify(battle),before);
  return result;
}
for(const [id,style] of [['U06','brake'],['B10','snap'],['U09','shoulder'],['U01','push'],
    ['B02','withdraw'],['M06','withdraw'],['A09','string'],['A03','release'],['U11','release']]){
  const impact=plan(id);
  assert.equal(impact.impulse,style);
  assert.equal(impact.phase,'impact');
  assert(impact.offsets.chest.every(Number.isFinite));
  assert.equal(plan(id,{reduced:true}).impulse,undefined);
  assert.equal(plan(id,{name:'idle',dt:1.3,hp:15}).impulse,'wounded');
  assert.equal(plan(id,{name:'idle',dt:.53,done:true}).impulse,'restow');
  assert.equal(plan(id,{name:'idle',dt:1.3,done:true}).impulse,undefined);
}
assert.equal(plan('U01',{dt:.15,name:'walk'}).impulse,'carry');
assert.equal(plan('U01',{dt:.15,name:'walk',reduced:true}).impulse,undefined);
assert.equal(plan('U03',{dt:.15,name:'walk'}).impulse,undefined);
class Point{
  constructor(x,z,y){Object.assign(this,{x,y,z})}
  clone(){return new Point(this.x,this.z,this.y)}
  lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
function paint(id,release,age,options={}){
  const marks=[],point=(...a)=>new Point(...a);
  const draw=name=>(...args)=>marks.push([name,...args]);
  const cue={id,x:2,y:2,src:{x:1,y:2},arrival:{x:1,y:2},side:0,phase:'release',...release};
  const before=JSON.stringify(cue);
  drawSkill(cue,age,{point,particles:true,color:0xffffff,physical:true,
    pulse:draw('ring'),beam:draw('line'),spark:draw('tip'),ribbon:draw('edge'),...options});
  assert.equal(before,JSON.stringify(cue));
  return marks;
}
for(const [id,release,age] of [
  ['FU03',{link:{x:3,y:2}},.12],['FB01',{snag:true},.28],
  ['SA02',{bloom:26},.32],['FM02',{link:{x:3,y:2}},.19]
]){
  const marks=paint(id,release,age),base=paint(id,{},age);
  assert(marks.length>base.length,id+' release cue');
  assert.equal(paint(id,release,2).length,0);
  assert(paint(id,release,age,{low:true}).length<=marks.length);
  assert.equal(paint(id,release,age,{reduced:true})[0][0],'ring');
  if(id==='FU03')assert(marks[0][1].x<marks[0][2].x);
  if(id==='FB01'||id==='SA02')assert(Math.abs(marks[0][1].x-1)<.5);
  if(id==='FM02')assert(marks.some(m=>m[0]==='edge'));
}
function strokes(id,phase='impact',options={},used=0){
  const beams=[],pool={used};
  const event=Object.freeze({id,phase,x:1,y:2,at:1,radius:1});
  impactStrokes(pool,{phase:'action',skillCues:[event]},1.15,{
    particles:true,point:(...a)=>new Point(...a),
    beam(...v){beams.push(v);pool.used++},...options
  });
  return beams;
}
const colors=new Set();
for(const id of ['SU01','FB02','FA01','SM02']){
  const beams=strokes(id);
  assert.equal(beams.length,4);colors.add(beams[0][2]);
  assert.equal(strokes(id,'cast').length,0);
  assert.equal(strokes(id,'release').length,0);
  for(const flag of [{particles:false},{reduced:true},{low:true},{crowding:{get:()=>1}}])
    assert.equal(strokes(id,'impact',flag).length,0);
  assert.equal(strokes(id,'impact',{},193).length,0);
}
assert.equal(colors.size,4);
const unit={id:'U01',live:true,side:0},hit={at:1,x:2,y:3,amount:50,critical:true};
const state={phase:'action',damageCues:new Map([[unit,hit]])},env={point:()=>({x:175,y:80})};
const flashes=[],canvas={save(){},restore(){},fillRect(){},createRadialGradient(x,y){
  flashes.push([x,y]);return {addColorStop(){}};
}};
for(const time of [.95,1.06,1.4])edgeLight(canvas,env,state,time,250,160);
edgeLight(canvas,{...env,reduced:true},state,1.06,250,160);
hit.critical=false;edgeLight(canvas,env,state,1.06,250,160);
hit.amount=0;unit.live=false;edgeLight(canvas,env,state,1.06,250,160);
assert.deepEqual(flashes,[[250,80]]);
console.log('PASS weapon contacts, carriage, reduced motion, recovery, injury, chain and impact effects, edge light');

// Check the shipped mesh against warning and landing times, including the
// static reduced-motion path and rocks that existed at deployment.
{
  const {animateProps}=await import(pathToFileURL(resolve(process.argv[2],'assets/three/region-art.mjs')));
  const {createFieldSignals,fallLead,fallTravel}=await import('./signals.mjs');
  const rock=Object.freeze({x:2,y:3,at:1,hp:1,maxHP:1});
  const body={position:{},rotation:{set(){}},scale:{}};
  const group={children:[{userData:{rock:{body,x:2,y:3}}}]};
  const match={environment:{kind:'rockfall',rocks:[rock]},captains:[],phase:'command'};
  const landing=fallLead+fallTravel;
  animateProps(group,match,{},rock.at+fallLead/2);
  assert.equal(body.visible,false);
  animateProps(group,match,{},rock.at+fallLead+fallTravel/2);
  assert(body.visible&&body.position.y>0&&body.position.y<2.2);
  animateProps(group,match,{},rock.at+landing+.01);
  assert(body.visible&&body.position.y===0);
  animateProps(group,match,{reduced:true},rock.at);
  assert(body.visible&&body.position.y===0);
  const signals=createFieldSignals(landing);
  const ink=new Proxy({},{get:()=>()=>{}});
  const selected={live:true,side:0,mode:'move'};
  const route=[{x:2,y:2},{x:3,y:2}];
  const surface={scale:1,reduced:true,plannedMoves:new Map([[selected,route]]),gridPoint:(x,y)=>({x,y}),
    tileOutline:(x,y)=>[{x,y},{x:x+1,y},{x:x+1,y:y+1},{x,y:y+1}]};
  globalThis.cellKey=p=>p.x+p.y*8;
  try{
    signals.draw(ink,surface,match,rock.at+.05,selected,568,320);
    assert.deepEqual(signals.info().falling,[26]);
    signals.draw(ink,surface,match,rock.at+landing+.05,selected,568,320);
    assert.deepEqual(signals.info().falling,[]);
    match.environment={kind:'pulse',warning:{x:2,y:2,size:2}};
    signals.draw(ink,surface,match,2,selected,568,320);
    assert.deepEqual(signals.info(),{exposed:[18,19],exposedEnd:19});
    route.push({x:4,y:2});
    signals.draw(ink,surface,match,2,selected,568,320);
    assert.deepEqual(signals.info(),{exposed:[18,19]});
  }finally{delete globalThis.cellKey}
  console.log('PASS rock warning, descent, landing, reduced motion and pulse route endpoints');
}
