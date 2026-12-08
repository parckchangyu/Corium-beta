import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMON_CLIPS,selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
const d=Object.fromEntries(COMMON_CLIPS.map(n=>[n,1]));
const u={id:'U01',side:0,deployment:10},battle={phase:'action',time:2,economy:{tactics:{predicted:2}},skillCues:[],castQueue:[]};
const at=10;
function name(unit={},p={},b={},options={}){return selectEliteMotion({...u,...unit},p,at,{...battle,...b},d,options).name}
test('all 13 common presentation clips selected from their authoritative cues',()=>{
 assert.equal(name(),'idle');assert.equal(name({}, {moving:true}),'walk');
 assert.equal(name({strike:{at:9.9,result:'hit'}}),'attack');
 assert.equal(name({commands:['guard'],actionIndex:0}),'guard');
 assert.equal(name({impact:{at:9.9}}),'hit');
 assert.equal(name({strike:{at:9.9,result:'predicted'}}),'critical');
 assert.equal(name({healedAt:9.9}),'heal');assert.equal(name({entryAt:9.9}),'deploy');
 for(const n of ['death','retreat'])assert.equal(name({}, {}, {}, {terminal:{name:n,at:9.9}}),n);
 for(const [effect,n] of [['evade','dodge'],['shield','skill']])assert.equal(name({}, {}, {skillCues:[{caster:10,side:0,at:9.9,phase:'release',effect}]}),n);
 const caster={...u},c={caster:10,side:0,at:9.8,phase:'cast',id:'C07'};
 assert.equal(selectEliteMotion(caster,{},at,{...battle,skillCues:[c],castQueue:[{unit:caster,id:'C07',at:10.2}]},d).name,'cast');
});
test('isolated deployments, expired cues, reduced motion and critical multiplier',()=>{
 assert.equal(name({}, {}, {skillCues:[{caster:11,side:0,at:9.9,phase:'release',effect:'evade'},{caster:10,side:1,at:9.9,phase:'release',effect:'evade'}]}),'idle');
 assert.equal(name({strike:{at:8}}),'idle');
 assert.equal(name({strike:{at:9.9,result:'predicted'}},{},{economy:{tactics:{predicted:1}}}),'attack');
 assert.equal(name({strike:{at:9.9}},{},{},{reduced:true}),'idle');
 assert.equal(name({entryAt:9.9},{moving:true}),'walk');
 assert.equal(name({commands:['guard'],actionIndex:0},{},{},{showcase:true}),'idle');
 assert.equal(name({}, {}, {skillCues:[{caster:10,side:0,at:11,phase:'release',effect:'evade'}]}),'idle');
});
