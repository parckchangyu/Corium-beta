import test from 'node:test';
import assert from 'node:assert/strict';
import {createGestures} from '../dist/controls.js';
import {attackPlan,attackRange} from '../dist/commands.js';
import {Game} from '../dist/engine.js';
import {CAPTAINS,gates,distance} from '../dist/config.js';

function fixture(){
 const calls=[],game=new Game({seed:42,ai:false});game.start();
 const player=game.state.players[0],tag=player.hand.find(id=>game.canDeploy(0,id)),gate=gates(0).find(t=>game.canDeploy(0,tag,t.x,t.y));
 assert.ok(gate);
 const out=Object.fromEntries(['clear','pan','zoom','tap','tag','preview','invalid'].map(name=>[name,(...args)=>calls.push([name,...args])]));
 out.drop=(id,p)=>{const tile=p.tile??gate;calls.push(['drop',game.queueDeploy(0,id,tile.x,tile.y).ok]);};
 return {g:createGestures(out),game,player,calls,p:(id,source,x,extra={})=>({id,source,surface:source,x,y:10,tag,...extra}),
 names:()=>calls.map(c=>c[0]),snapshot:()=>[player.money,player.reserved,[...player.hand],structuredClone(player.deployments)]};
}
test('tap produces a single command; its physical click is suppressed but keyboard survives',()=>{
 const {g,p,names}=fixture();g.down(p(1,'canvas',10));g.up(p(1,'canvas',13));g.up(p(1,'canvas',13));
 assert.deepEqual(names(),['tap']);assert.equal(g.suppressClick({pointerId:1,detail:1}),true);assert.equal(g.suppressClick({pointerId:1,detail:0}),false);
});
test('pan on a captain cannot select it, including slop crossed only at release',()=>{
 const {g,p,calls}=fixture();g.down(p(1,'canvas',10,{hit:{kind:'captain',id:'c1'}}));g.up(p(1,'canvas',18));assert.deepEqual(calls,[['pan',8,0]]);
});
test('a tag tap arms placement without spending or reserving resources',()=>{
 const {g,p,names,snapshot}=fixture(),before=snapshot();g.down(p(1,'tag',10));g.up(p(1,'tag',10));assert.deepEqual(names(),['tag']);assert.deepEqual(snapshot(),before);
});
test('valid drag reserves exactly once and keeps current balance until action',()=>{
 const {g,p,calls,player}=fixture(),before=player.money;g.down(p(1,'tag',10));g.up(p(1,'canvas',30));g.up(p(1,'canvas',30));
 assert.deepEqual(calls.filter(c=>c[0]==='drop'),[['drop',true]]);assert.equal(player.money,before);assert.equal(player.deployments.length,1);assert.equal(player.reserved,player.deployments[0].cost);
});
test('invalid tile and UI overlay drops cannot change money, hand or reservations',()=>{
 const {g,p,calls,names,snapshot}=fixture(),before=snapshot();g.down(p(1,'tag',10));g.up(p(1,'canvas',30,{tile:{x:-1,y:-1}}));g.down(p(2,'tag',10));g.up(p(2,'ui',30));
 assert.deepEqual(calls.filter(c=>c[0]==='drop'),[['drop',false]]);assert.ok(names().includes('invalid'));assert.deepEqual(snapshot(),before);
});
test('second finger cancels tag drag; pinch zoom/pan and all subsequent releases make no orders',()=>{
 const {g,p,names,snapshot}=fixture(),before=snapshot();g.down(p(1,'tag',10));g.move(p(1,'canvas',30));g.down(p(2,'canvas',60));g.move(p(2,'canvas',80));g.up(p(2,'canvas',80));g.move(p(1,'canvas',50));g.up(p(1,'canvas',50));
 assert.deepEqual(names(),['preview','clear','zoom','pan']);assert.deepEqual(snapshot(),before);assert.equal(g.held,false);
});
test('a third pointer blocks pinch and taps until all fingers are released',()=>{
 const {g,p,names}=fixture();for(const id of [1,2,3])g.down(p(id,'canvas',20*id));g.move(p(1,'canvas',40));for(const id of [2,3,1])g.up(p(id,'canvas',20*id));
 assert.ok(!names().some(n=>['tap','pan','zoom','drop'].includes(n)));g.down(p(4,'canvas',10));g.up(p(4,'canvas',10));assert.equal(names().at(-1),'tap');
});
test('pointercancel blocks remaining finger; coincident fingers never create nonfinite zoom',()=>{
 const {g,p,calls,names}=fixture();g.down(p(1,'canvas',10));g.down(p(2,'canvas',10));g.move(p(2,'canvas',50));g.lost(1);g.up(p(1,'canvas',10));g.up(p(2,'canvas',50));
 assert.ok(!names().includes('tap'));assert.ok(calls.filter(c=>c[0]==='zoom').every(c=>Number.isFinite(c[1])));assert.equal(g.held,false);
});
test('focus/visibility loss forgets abandoned pointers and permits the next gesture',()=>{
 const {g,p,names}=fixture();g.down(p(1,'tag',10));g.move(p(1,'canvas',30));g.cancel({forget:true});assert.equal(g.held,false);g.down(p(2,'canvas',50));g.up(p(1,'canvas',30));g.up(p(2,'canvas',50));assert.deepEqual(names(),['preview','clear','tap']);
});
test('multitouch suppresses physical UI clicks and a fresh UI press works normally',()=>{
 const {g,p}=fixture();g.down(p(1,'ui',10));g.down(p(2,'canvas',50));g.up(p(1,'ui',10));g.up(p(2,'canvas',50));for(const pointerId of [1,2])assert.equal(g.suppressClick({detail:1,pointerId}),true);
 g.down(p(1,'ui',10));g.up(p(1,'ui',10));assert.equal(g.suppressClick({detail:1,pointerId:1}),false);
});
test('phase/modal cancellation ignores late release and preserves existing reservations',()=>{
 const {g,p,game,player,names,snapshot}=fixture(),id=player.hand.find(id=>game.canDeploy(0,id)),tile=gates(0).find(t=>game.canDeploy(0,id,t.x,t.y));game.queueDeploy(0,id,tile.x,tile.y);const before=snapshot();
 g.down(p(1,'tag',10));g.move(p(1,'canvas',30));game.state.phase='action';g.cancel();g.up(p(1,'canvas',30));assert.deepEqual(names(),['preview','clear']);assert.deepEqual(snapshot(),before);
});
function combat(){
 const game=new Game({ai:false,config:{trooperInitial:0,startMoney:10000}});game.start();const id=CAPTAINS.find(c=>c.rng===1)?.id??CAPTAINS[0].id;
 const own={id:'c100',kind:'captain',captainId:id,team:0,x:2,y:4,hp:100,order:null};
 const enemy={id:'c101',kind:'captain',captainId:CAPTAINS[1].id,team:1,x:5,y:4,hp:100,order:null};game.state.units=[own,enemy];return {game,own,enemy};
}
test('enemy tap finds shortest legal approach but never changes an explicit move destination',()=>{
 const {game,own,enemy}=combat(),planned=attackPlan(game,own,enemy);assert.ok(planned);assert.ok(distance(planned,enemy)<=game.getCaptain(own.id).rng);assert.equal(game.orderAttack(0,own.id,enemy.id,planned).ok,true);
 const explicit={x:1,y:4};assert.equal(attackPlan(game,own,enemy,explicit),null);assert.deepEqual(attackPlan(game,own,enemy,planned),planned);
});
test('range follows the reserved destination and returns to current tile after cancellation',()=>{
 const {game,own}=combat();own.order={type:'move',dest:{x:2,y:7}};let range=attackRange(game,own);assert.deepEqual(range.origin,{x:2,y:7});assert.ok(range.tiles.every(p=>distance(p,range.origin)<=game.getCaptain(own.id).rng));
 own.order=null;range=attackRange(game,own);assert.deepEqual(range.origin,{x:2,y:4});
});
