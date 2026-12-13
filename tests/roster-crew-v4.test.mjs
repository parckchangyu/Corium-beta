import test from 'node:test';
import assert from 'node:assert/strict';
import {crewEntries,poseCrew} from '../dist/territos/v17/crew-motion.js';

const crew=['T-union','T-black_comet','T-astra'].map(id=>({id,sha256:id}));
const catalog={troopers:crew};
const manifest={style:'miniature-5',models:[{id:'U01',sha256:'u1'}],troopers:crew};

test('the new crew is all or nothing and cannot borrow an elite mesh',()=>{
 assert.deepEqual(crewEntries({style:'miniature-3.5'},catalog),[]);
 assert.deepEqual(crewEntries(manifest,catalog),crew);
 for(const troopers of [crew.slice(0,2),[...crew.slice(0,2),crew[1]],crew.map((v,i)=>i?v:{...v,sha256:'u1'})])
   assert.throws(()=>crewEntries({...manifest,troopers},catalog));
 assert.throws(()=>crewEntries({...manifest,style:'miniature-3.5'},catalog));
});
test('worker motion reads the actual action, preserves cargo and stays still with reduced motion',()=>{
 for(const u of crew){
   const row={art:{u},external:{durations:{walk:.6,idle:2.4,attack:.57,death:.8}},body:{rotation:{}},cargo:{position:{set(){}},rotation:{}},g:{userData:{unitArt:{}}}};
   const run=(state,moving=false,reduced=false,terminal=null)=>{
     let clip;
     poseCrew(row,Object.freeze(state),{moving},2.1,reduced,terminal,(_,name,t)=>{assert(Number.isFinite(t));clip=name});
     return [row.g.userData.unitArt.motion,clip,row.cargo.visible];
   };
   assert.deepEqual(run({}),['idle','idle',false]);
   assert.deepEqual(run({},true),['walk','walk',false]);
   assert.deepEqual(run({mode:'mining'}),['mine','attack',false]);
   assert.deepEqual(run({carry:1},true),['haul','walk',true]);
   assert.deepEqual(run({carry:1},true,true),['haul','idle',true]);
   assert.equal(row.body.rotation.x,0);
   assert.deepEqual(run({carry:1},true,false,{name:'death',at:2}),['death','death',false]);
 }
});
