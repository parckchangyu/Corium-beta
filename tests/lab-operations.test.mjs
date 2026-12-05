import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {LabStore} from '../tools/lab/store.mjs';
import {shippedDist} from '../tools/lab/sim.mjs';

test('immutable battle data, optimistic edits, locks, cumulative caps, restore and approval invalidation',t=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'corium-ops-')),store=new LabStore(root,shippedDist,null);
 t.after(()=>{store.db.close();rmSync(root,{force:true,recursive:true})});
 const current=()=>store.get(),act=(k,p={})=>store.action(k,{rev:current().rev,...p});
 const first=current(),u=store.units(first.lab)[0],delta=current().rules[u.id].hp.step;
 const modify=n=>act('edit',{id:u.id,stat:'hp',value:n});
 act('validate',{build:first.build,version:first.beta,note:'fixture device'});
 const originalRev=current().rev;
 modify(u.hp+delta);
 assert.equal(current().beta,first.beta);assert.ok(current().validation);
 assert.equal(store.units(first.beta)[0].hp,u.hp);
 assert.throws(()=>store.action('reset',{rev:originalRev}),/버전/);
 assert.throws(()=>modify(u.hp+3*delta),/범위/);
 act('save',{label:'experiment-one'});
 const changed=current().lab;
 act('lock-unit',{id:u.id,locked:true});assert.throws(()=>modify(u.hp),/잠금/);
 act('lock-unit',{id:u.id,locked:false});
 act('rule',{id:u.id,stat:'hp',rule:{locked:false,min:1,max:20000,step:delta,cap:delta}});
 assert.throws(()=>modify(u.hp+2*delta),/범위/);
 act('apply-beta',{version:changed});assert.equal(current().beta,changed);assert.equal(current().validation,null);
 act('reset');assert.equal(current().lab,first.lab);assert.equal(current().beta,changed);
 act('restore',{id:changed});act('clone',{channel:'BETA'});assert.equal(current().anchor,changed);
 const {epoch,lab,engine}=current();const dir=path.join(root,'jobs','fixture');mkdirSync(dir,{recursive:true});
 store.db.prepare('INSERT INTO jobs VALUES(?,?,?,?)').run('fixture',JSON.stringify({balanceVersion:lab,engineVersion:engine}),epoch,'2026-01-01');
 const candidate=store.units(lab);candidate[0].hp=u.hp;writeFileSync(path.join(dir,'results.json'),JSON.stringify({candidate}));
 act('result',{id:'fixture'});assert.equal(current().lab,first.lab);assert.throws(()=>act('result',{id:'fixture'}),/이후/);
});

test('carrier economy travels with LAB edits, promotion, restore and clone',t=>{
  const root=mkdtempSync(path.join(os.tmpdir(),'corium-economy-')),store=new LabStore(root,shippedDist,null);
  t.after(()=>{store.db.close();rmSync(root,{force:true,recursive:true})});
  const act=(kind,data={})=>store.action(kind,{rev:store.get().rev,...data});
  const old=store.get().beta,edited=structuredClone(store.defaultEconomy);
  edited.factions.union.perAlly=.065;edited.factions.astra.healRate=.05;
  edited.trooperCombat.attackPercent=55;edited.trooperCombat.hpPerLevel=7;edited.deliveryHealPercent=22;edited.mineCrowdingPercent=12;edited.recruitCost=55;edited.expansionCost[0]=170;edited.capacity[1]=6;
  act('economy',{economy:edited});
  const v=store.get().lab;
  assert.notEqual(v,old);assert.equal(store.get().beta,old);assert.deepEqual(store.economy(v),edited);
  const badRate=structuredClone(edited);badRate.factions.astra.healRate=-1;
  assert.throws(()=>act('economy',{economy:badRate}),/패시브/);
  assert.throws(()=>act('economy',{economy:{...edited,deliveryHealPercent:101}}),/회복률/);
  assert.throws(()=>act('economy',{economy:{...edited,trooperCombat:{...edited.trooperCombat,hpPerLevel:-1}}}),/트루퍼 전투/);
  assert.throws(()=>act('economy',{economy:{...edited,trooperCombat:{...edited.trooperCombat,attackPercent:0}}}),/트루퍼 전투/);
  const invalid={...edited,capacity:Array(10).fill(3)};
  assert.throws(()=>act('economy',{economy:invalid}),/수용량/);
  assert.equal(store.get().lab,v);
  const u=store.units(v)[0];act('edit',{id:u.id,stat:'hp',value:u.hp+1});
  assert.deepEqual(store.economy(store.get().lab),edited);
  act('apply-beta',{version:store.get().lab});act('reset');
  assert.equal(store.get().lab,old);assert.deepEqual(store.economy(store.get().beta),edited);
  act('clone',{channel:'BETA'});assert.deepEqual(store.economy(store.get().lab),edited);
  act('restore',{id:old});assert.deepEqual(store.economy(old),store.defaultEconomy);
});

test('a roster redesign pins the new design and keeps the pre-migration experiment recoverable',t=>{
  const root=mkdtempSync(path.join(os.tmpdir(),'corium-roster-'));
  let store=new LabStore(root,shippedDist,null);
  t.after(()=>{store.db.close();rmSync(root,{force:true,recursive:true})});
  const before=store.get(),old=store.units(before.beta);
  for(const u of old){delete u.activeSkills;delete u.personalPassives}
  const legacy=store.snap(old,store.defaultEconomy);
  store.write({...before,lab:legacy,anchor:legacy,beta:legacy,build:'old',validation:{note:'legacy'}});
  store.db.close();store=new LabStore(root,shippedDist,null);
  const after=store.get();
  assert.equal(after.beta,before.beta);assert.equal(after.lab,before.beta);assert.equal(after.validation,null);
  assert.deepEqual(store.units(legacy),old);
  assert.throws(()=>store.action('restore',{rev:after.rev,id:legacy}),/이전 로스터/);
});

test('a new tuning snapshot is selectable on an existing LAB without moving either pinned channel',t=>{
  const root=mkdtempSync(path.join(os.tmpdir(),'corium-shipped-tuning-'));
  let store=new LabStore(root,shippedDist,null);
  t.after(()=>{store.db.close();rmSync(root,{force:true,recursive:true})});
  const original=store.get(),units=store.units(original.beta);
  units[0].hp+=5;
  const oldBeta=store.snap(units,store.defaultEconomy);
  units[0].hp+=3;
  const experiment=store.snap(units,store.defaultEconomy);
  store.write({...original,build:'prior',beta:oldBeta,anchor:oldBeta,lab:experiment});
  store.db.prepare('DELETE FROM history WHERE version=?').run(original.beta);
  store.db.close();
  store=new LabStore(root,shippedDist,null);
  assert.equal(store.get().beta,oldBeta);assert.equal(store.get().lab,experiment);
  assert.ok(store.db.prepare("SELECT 1 FROM history WHERE kind='저장' AND version=?").get(original.beta));
  store.action('restore',{rev:store.get().rev,id:original.beta});
  assert.equal(store.get().lab,original.beta);assert.equal(store.get().beta,oldBeta);
});

test('V2 tile ratios and guard limits are validated, pinned to LAB, and explicitly promoted to BETA',()=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'corium-tactics-'));
 const store=new LabStore(root,shippedDist,null);
 try{
  const s=()=>store.get(),old=s().beta,apply=(k,p)=>store.action(k,{...p,rev:s().rev});
  const economy=structuredClone(store.defaultEconomy);
  economy.tactics.guardUses=0;
  assert.throws(()=>apply('economy',{economy}),/경계/);
  economy.tactics.guardUses=2;economy.tactics.predicted=2.01;
  assert.throws(()=>apply('economy',{economy}),/예측/);
  economy.tactics.predicted=2;economy.tactics.graze=.4;apply('economy',{economy});
  assert.equal(s().beta,old);assert.equal(store.economy(s().lab).tactics.graze,.4);assert.equal(store.economy(s().lab).tactics.predicted,2);
  apply('apply-beta',{version:s().lab});assert.equal(store.economy(s().beta).tactics.guardUses,2);
 }finally{store.db.close();rmSync(root,{recursive:true,force:true})}
});
