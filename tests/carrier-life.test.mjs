import test from 'node:test';
import assert from 'node:assert/strict';
import {finishField} from '../dist/territos/v17/field-finish.js';

class Point {
 constructor(x,y,z){this.set(x,y,z)}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 clone(){return new Point(this.x,this.y,this.z)}
 applyMatrix4({yaw,origin,scale}){
   const c=Math.cos(yaw),s=Math.sin(yaw);
   return this.set(origin.x+scale*(this.x*c+this.z*s),origin.y+scale*this.y,origin.z+scale*(this.z*c-this.x*s));
 }
}
const hulls={
 union:['alloyChip','mantlet'],black_comet:['cinderChip','ratchet'],
 astra:['leafChip','petal'],monarch:['giltChip','vane']
};
const boarding=Object.freeze({id:'U01',side:1,boardAt:5,live:false,
 get commands(){assert.fail('private orders')},get ultimatePlan(){assert.fail('private ultimate')}});
const impact=Object.freeze({at:5.42,amount:48,from:{x:0,y:1}});
function frame(faction,t,{boarders=[],unload,hit,hp=800,yaw=0,external=true,visible=true,...options}={}){
 const origin=Object.freeze(new Point(0,.51,0)),scale=.86;
 const g=Object.freeze({position:origin,rotation:{y:yaw},scale:{x:scale},visible,userData:{externalCarrier:external},
   updateWorldMatrix(){},matrixWorld:{origin,yaw,scale}});
 const ships=[null,Object.freeze({faction,g,unload,size:{x:1.4,y:1,z:3}})];
 const paint={ships,particles:true,point:(x,z,y)=>new Point(x,y,z),...options};
 const state=Object.freeze({boarders:Object.freeze(boarders),carrierHP:[800,hp],hullHits:[null,hit],
   get events(){assert.fail('queued actions')},get carrierOrder(){assert.fail('carrier reservation')},
   get captains(){assert.fail('live or planned troops')}});
 const marks=[];
 finishField(state,t,paint,[],(kind,p,size,...angles)=>marks.push({kind,p,size,angles}));
 return marks;
}

test('Each hull sheds its own material and opens one pair of fittings for a whole boarding party',()=>{
 for(const [key,[chip,gate]] of Object.entries(hulls)){
   const opts={hit:impact,boarders:[boarding,boarding],unload:5};
   const marks=frame(key,5.58,opts);
   assert.deepEqual(marks.map(m=>m.kind),[chip,chip,chip,gate,gate]);
   assert.ok(marks.every(({p})=>Object.values(p).every(Number.isFinite)));
   assert.equal(marks[3].p.x,-marks[4].p.x);
   assert.deepEqual(frame(key,5.58,{...opts,low:true}).map(m=>m.kind),[chip,gate]);
   assert.deepEqual(frame(key,6.1,opts),[]);
   assert.deepEqual(frame(key,5.58,opts),marks);
 }
});
test('Contact follows the attacker along the hull as the ship turns',()=>{
 const chip=yaw=>frame('union',5.53,{hit:impact,yaw})[0].p;
 const nose=chip(0),stern=chip(Math.PI),waist=chip(Math.PI/2);
 assert.ok(nose.z>.5&&stern.z>.5&&nose.x>0&&stern.x<0);
 assert.ok(Math.abs(waist.x)<.4);
 assert.deepEqual(frame('union',5.6,{hit:{...impact,amount:0}}),[]);
});
test('A real unload moves one hinge. Forced boarding closes later than withdrawal and only on its own side',()=>{
 const recall=Object.freeze({id:'U01',side:1,live:false,boardAt:5,recalledAt:5});
 const render=(t,u)=>frame('union',t,{boarders:[u]});
 assert.equal(frame('union',5.3,{unload:5}).length,0);
 assert.equal(frame('union',5.53,{unload:5}).length,1);
 assert.equal(frame('union',5.83,{unload:5}).length,0);
 assert.equal(render(5.55,boarding).length,2);
 assert.equal(render(5.55,recall).length,0);
 assert.equal(render(5.95,boarding).length,0);
 assert.equal(render(5.95,recall).length,2);
 for(const override of [{side:0},{live:true},{hidden:true},{boardAt:6}])
   assert.deepEqual(render(5.95,{...recall,...override}),[]);
});
test('No early, sunk, preview, hidden, reduced, fallback or disabled detail. No duplicate cargo or cue',()=>{
 const opts={hit:impact,boarders:[boarding],unload:5};
 assert.deepEqual(frame('astra',4.98,opts),[]);
 for(const override of [{hp:0},{ships:null},{visible:false},{external:false},{reduced:true},{particles:false}])
   assert.deepEqual(frame('astra',5.55,{...opts,...override}),[]);
});
