import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {fieldStrain} from '../dist/territos/v17/field-strain.js';

const elite=(id='U01',x=3,y=3,side=0)=>({id,x,y,side,live:true,curhp:100,hp:100,
  entryAt:0,deployedAt:0,deployment:1});
const enemy=(id,x,y)=>elite(id,x,y,1);
const east=enemy('B01',4,3),west=enemy('B02',2,3);
function sample(u,others=[],now=16,battle={},p={}){
 const pose={};
 const cue=fieldStrain(u.id,u,p,now,{phase:'command',round:1,captains:[u,...others],...battle},
   (key,x,y,z)=>{pose[key]=[x,y,z]});
 if(!cue)assert.deepEqual(pose,{});
 else return {...cue,pose};
}

test('time in this deployment and battle progression both matter, even after a late redeployment',()=>{
 const u=elite(),at=(round,patch={})=>sample({...u,...patch},[],120,{round});
 assert.equal(at(1),undefined);
 assert.ok(at(8).service>0&&at(8).service<at(15).service);
 assert.equal(at(15).service,1);
 assert.equal(at(15).kind,'weathered');
 assert.equal(at(15,{entryAt:115}),undefined);
 assert.equal(at(15,{deployedAt:115}),undefined);
 assert.ok(at(15,{entryAt:80}).service<at(15).service);
 assert.ok(at(15,{curhp:15}).pose.chest[0]>at(15).pose.chest[0]);
 assert.deepEqual(at(15,{curhp:100}),at(15,{curhp:200,hp:200}));
});

test('only losing the last teammate during this deployment leaves a survivor alone',()=>{
 const u={...elite(),entryAt:7},ally=elite('U02',6,6);
 const gone={...ally,live:false,removedAt:10,boardAt:10};
 const loss={...ally,live:false,removedAt:10,curhp:0,fell:true};
 for(const group of [[],[ally],[{...gone,id:u.id}],[{...loss,removedAt:5}],
   [{...loss,removedAt:22}],[{...gone,hidden:true}],[loss,elite('U03',7,7)]]){
   assert.equal(sample(u,group),undefined);
 }
 assert.equal(sample(u,[gone]).kind,'alone');
 assert.equal(sample(u,[loss]).kind,'alone');
 assert.equal(sample(u,[loss],10),undefined);
 assert.ok(sample(u,[loss],10.6).alone<sample(u,[loss],12).alone);
 assert.equal(sample(u,[loss,west,east]).kind,'surrounded');
});

test('a pincer needs close, exposed opponents on opposing bearings and follows public step travel',t=>{
 const u=elite(),scene={phase:'action'};
 const read=(v,now=16)=>sample(u,[east,v],now,scene);
 for(const v of [enemy('B03',4,4),enemy('B03',3,4),enemy('B03',0,3),
   {...west,hidden:true},{...west,live:false},{...west,curhp:0},{...west,entryAt:17}]){
   assert.equal(read(v),undefined);
 }
 assert.equal(read(west).kind,'surrounded');
 assert.equal(read(west).flanks,1);
 assert.ok(read(enemy('B03',1,3)).flanks<read(west).flanks);
 const source=readFileSync(new URL('../dist/territos/v17/combat-art.js',import.meta.url),'utf8');
 globalThis.CombatArt=runInNewContext(source+'\nCombatArt');
 t.after(()=>{delete globalThis.CombatArt});
 const arriving={...west,sx:0,sy:3,x:1,stepAt:16,stepDuration:.5};
 assert.equal(read(arriving),undefined);
 assert.ok(read(arriving,16.4).flanks<read(arriving,16.5).flanks);
 assert.deepEqual(read(arriving,16.5),read(enemy('B02',1,3),16.5));
});

test('private commands stay unread and neither actor order nor replay sampling changes a pose',()=>{
 const protect=v=>Object.freeze({...v,
   get order(){assert.fail('order')},get commands(){assert.fail('commands')},
   get route(){assert.fail('route')},get windup(){assert.fail('windup')}});
 const u=protect(elite()),group=[east,west,enemy('B03',2,4)].map(protect);
 const at=t=>sample(u,group,t,{phase:'action',round:21});
 const saved=at(182.44);
 at(186);at(23);
 assert.deepEqual(at(182.44),saved);
 assert.deepEqual(sample(u,group.toReversed(),182.44,{phase:'action',round:21}),saved);
 assert.equal(sample(u,group,15,{phase:'ended'}),undefined);
 assert.equal(sample(u,group,15,{winner:0}),undefined);
 assert.equal(sample(u,group,15,{}, {moving:true}),undefined);
 for(const patch of [{hidden:true},{live:false},{curhp:0},{entryAt:16.1}])
   assert.equal(sample({...elite(),...patch},group),undefined);
});

test('80 elites keep feet and equipment intact, vary their checks, and ease through cycle seams',()=>{
 for(const f of 'UBAM')for(let i=1;i<=20;i++){
   const u=elite(f+String(i).padStart(2,'0')),takes=new Set();
   let min=0,max=0,last;
   for(let frame=0;frame<=500;frame++){
     const cue=sample(u,[east,west],105+frame/20,{round:15});
     takes.add(cue.take);
     assert.deepEqual(Object.keys(cue.pose),['chest','head']);
     const {chest,head}=cue.pose;
     assert.ok(chest.every(v=>Math.abs(v)<=12)&&head.every(v=>Math.abs(v)<=28),u.id);
     if(last!==undefined)assert.ok(Math.abs(head[1]-last)<9,u.id);
     last=head[1];
     min=Math.min(min,head[1]);max=Math.max(max,head[1]);
     if(f==='M')assert.equal(head[2],0);
   }
   assert.equal(takes.size,4,u.id);
   assert.ok(min< -10&&max>10,u.id);
 }
});
