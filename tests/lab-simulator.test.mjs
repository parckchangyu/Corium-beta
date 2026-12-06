import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdirSync,copyFileSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,statSync,readdirSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {shippedDist,engineSignature,engineFiles,readRoster,scenarioFor,simulate,summarize} from '../tools/lab/sim.mjs';
import {evaluateCandidates,proposals,runJob} from '../tools/lab/worker.mjs';

const units=readRoster();
const spec={mode:'simulate',units,seed:17319,pairs:5};
const read=file=>JSON.parse(readFileSync(file,'utf8'));

test('paired starts reverse decks, seats and command initiative while held-out samples use independent seeds',()=>{
  for(let i=0;i<18;i++){
    const a=scenarioFor(spec,i,0),b=scenarioFor(spec,i,1);
    assert.deepEqual(a.teams,[...b.teams].reverse());
    assert.deepEqual(a.decks,[...b.decks].reverse());
    assert.deepEqual(a.deckSeeds,[...b.deckSeeds].reverse());
    assert.equal(a.stage,b.stage);assert.equal(a.commandSeconds,30);assert.equal(b.commandSeconds,30);assert.deepEqual(a.sites,b.sites);assert.equal(a.firstSide,b.firstSide);
    assert.notEqual(a.teams[a.firstSide],b.teams[b.firstSide]);
    assert.notEqual(a.seed,scenarioFor(spec,i,0,'holdout').seed);
  }
});

test('real complete battle freezes versions, resolves a legal victory and reproduces every probe',()=>{
  const scenario=scenarioFor({...spec,stage:1,engineVersion:'frozen-source',balanceVersion:'frozen-stats'},0,0);
  const first=simulate({scenario,units}),second=simulate({scenario,units});
  assert.deepEqual(first,second);assert.ok(['ore-goal','round-score','round-score-tie','simultaneous-equal-goal','carrier-destroyed','both-carriers-lost'].includes(first.reason));assert.equal(first.engineVersion,'frozen-source');
  assert.equal(first.balanceVersion,'frozen-stats');assert.equal(first.commandSeconds,30);assert.ok(first.commandWindows.completed>0);assert.equal(first.commandWindows.minSeconds,30);assert.equal(first.commandWindows.maxSeconds,30);if(first.reason==='ore-goal')assert.ok(first.corium[first.winner]>=3500);
  if(first.reason==='round-score')assert.ok(first.round===50&&first.corium[first.winner]>first.corium[1-first.winner]);
  assert.deepEqual(first.snapshots.slice(0,3).map(s=>s[0]),[0,120,600]);assert.ok(first.deployed.length>=2);
  assert.equal(simulate({scenario:{...scenario,maxSeconds:.05},units}).outcome,'timeout');
});

test('matchup estimates count pairs once, preserve abnormal outcomes and separate the scripted boss',()=>{
  const records=[
    {...scenarioFor({...spec,stage:1},0,0),outcome:'win'},
    {...scenarioFor({...spec,stage:1},0,1),outcome:'loss'},
    {...scenarioFor({...spec,stage:1},3,0),outcome:'timeout'},
    {...scenarioFor({...spec,stage:1},3,1),outcome:'error'},
    {...scenarioFor({...spec,stage:20},6,0),outcome:'draw'},
  ];
  const result=summarize(records),g=result.matchups['union/black_comet'];
  assert.deepEqual(result.counts,{win:1,loss:1,draw:1,timeout:1,error:1});
  assert.equal(g.n,4);assert.equal(g.pairs,1);assert.equal(g.pairedRate,1);
  assert.ok(g.ci95[0]>0&&g.ci95[1]>=.99999);assert.equal(g.pairedCI95[1],1);
  assert.equal(result.bossMatchups['union/black_comet'].draws,1);
  assert.equal(result.byInitiative.first.n,5);assert.equal(result.byInitiative.second.n,5);
});

test('new final-stage games without a scripted defender are included in ordinary faction results',()=>{
  const records=[0,1].map(leg=>({...scenarioFor({...spec,stage:20},0,leg),scriptedGuardian:false,outcome:'draw'}));
  const result=summarize(records);
  assert.equal(result.matchups['union/black_comet'].pairs,1);
  assert.deepEqual(result.bossMatchups,{});
});

test('search uses only observed unlocked stats in range and respects single-step and original limits',()=>{
  const u=units.find(u=>u.faction==='union'),other=units.find(u=>u.faction==='black_comet');
  const base=units.map(v=>v===u?{...u,hp:u.hp-9}:v);
  const rule={min:1,max:5000,step:5,cap:10,locked:false};
  const config={...spec,baseline:base,rules:{[u.id]:{hp:rule,atk:{...rule,locked:true}},[other.id]:{locked:true,atk:rule}}};
  const summary={duelDeployed:{[u.id]:2,[other.id]:3},matchups:{'union/black_comet':{pairs:80,pairedRate:.2,pairedCI95:[.05,.35]}}};
  assert.deepEqual(proposals(config,summary),[{id:u.id,stat:'hp',from:u.hp,value:u.hp+1,matchup:'union/black_comet'}]);
  assert.deepEqual(proposals({...config,rules:{}},summary),[]);
  assert.deepEqual(proposals({...config,targets:{'union/black_comet':.3}},summary),[]);
  assert.deepEqual(proposals(config,{...summary,duelDeployed:{}}),[]);
});

test('independent worker checkpoints on pause and hard exit, excludes a second owner, restores without rewriting results',async t=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'corium-job-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=f=>path.join(dir,f);
  writeFileSync(file('spec.json'),JSON.stringify({...spec,stage:3,pairs:3,maxSeconds:10}));
  writeFileSync(file('pause'),'');runJob(dir);assert.equal(read(file('progress.json')).status,'paused');
  const lock=new DatabaseSync(file('worker.lock.sqlite'));
  lock.exec('BEGIN IMMEDIATE');assert.throws(()=>runJob(dir),/worker already active/);lock.close();
  rmSync(file('pause'));
  const worker=spawn(process.execPath,[new URL('../tools/lab/worker.mjs',import.meta.url).pathname,dir],{stdio:'ignore'});
  t.after(()=>worker.kill());
  const exit=once(worker,'exit');
  const first=file('matches/train-base/0-0.json');
  const deadline=Date.now()+10000;
  while(!existsSync(first)&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,4));
  assert.ok(existsSync(first));
  worker.kill('SIGKILL');await exit;
  const saved=statSync(first).mtimeMs;
  writeFileSync(file('pause'),'');runJob(dir);assert.equal(read(file('progress.json')).status,'paused');
  rmSync(file('pause'));runJob(dir);
  assert.equal(statSync(first).mtimeMs,saved);assert.equal(read(file('progress.json')).status,'completed');
  const results=read(file('results.json'));assert.equal(results.completedMatches,6);assert.equal(results.summary.counts.timeout,6);
  assert.equal(readdirSync(file('matches/train-base')).filter(f=>f.endsWith('.json')).length,6);
  assert.deepEqual(runJob(dir),results);
  writeFileSync(file('spec.json'),JSON.stringify({...spec,seed:7}));assert.throws(()=>runJob(dir),/inputs or simulator changed/);
  assert.deepEqual(read(file('results.json')),results);
});

test('archived operational jobs resume from a moved backup and verify the archived engine before using checkpoints',t=>{
  const root=mkdtempSync(path.join(os.tmpdir(),'corium-relocated-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const build='a'.repeat(64);
  const engineArchive=path.join(root,'builds',build),job=path.join(root,'jobs','simulation');
  mkdirSync(job,{recursive:true});
  for(const file of engineFiles){
    mkdirSync(path.dirname(path.join(engineArchive,file)),{recursive:true});
    copyFileSync(path.join(shippedDist,file),path.join(engineArchive,file));
  }
  const portable={...spec,stage:3,pairs:1,maxSeconds:.05,engineVersion:engineSignature(engineArchive),buildVersion:build};
  const config=path.join(job,'spec.json');
  writeFileSync(config,JSON.stringify({...portable,engineDir:'/old-computer/corium/builds/'+build}));
  const results=runJob(job);
  assert.equal(results.completedMatches,2);assert.equal(results.summary.counts.error,0);
  writeFileSync(config,JSON.stringify({...portable,engineDir:'/other-computer/unused-location'}));
  assert.deepEqual(runJob(job),results);
  writeFileSync(path.join(engineArchive,engineFiles[0]),'// damaged archive');
  assert.throws(()=>runJob(job),/pinned engine signature mismatch/);
  writeFileSync(config,JSON.stringify({...portable,buildVersion:'../wrong'}));
  assert.throws(()=>runJob(job),/invalid pinned build/);
});

test('choose one candidate on training evidence, validate once on unseen scenarios, and discard a holdout regression',()=>{
  const u=units.find(u=>u.faction==='union'),key='union/black_comet';
  const sample=(rate)=>({counts:{win:40,loss:40,error:0,timeout:0},duelDeployed:{[u.id]:80},matchups:{[key]:{pairs:40,pairedRate:rate,pairedCI95:[0,.3]}}});
  const rule={min:1,max:20000,cap:30,step:10,locked:false};
  const config={...spec,mode:'optimize',pairs:40,trials:2,rules:{[u.id]:{atk:rule,hp:rule}}};
  for(const finalRate of [.4,.05]){
    const partitions=[];
    const runSeries=(phase,roster,count,partition)=>{
      partitions.push(partition);
      if(phase==='train-trial-1')return sample(.3);
      if(phase==='train-trial-2')return sample(.35);
      if(phase==='holdout-base')return sample(.15);
      assert.equal(phase,'holdout-selected');
      assert.equal(roster.find(r=>r.id===u.id).hp,u.hp+10);
      assert.equal(count,20);
      return sample(finalRate);
    };
    let budget=0;
    const result=evaluateCandidates(config,sample(.1),runSeries,n=>budget+=n);
    assert.deepEqual(partitions,['train','train','holdout','holdout']);
    assert.equal(budget,240);assert.equal(result.experiments.length,2);assert.ok(result.holdout);
    if(finalRate>.15){
      assert.equal(result.candidate.find(r=>r.id===u.id).hp,u.hp+10);
      assert.equal(result.reason,'held-out-improvement-requires-operator-selection');
    }else{
      assert.equal(result.candidate,null);assert.equal(result.reason,'not-confirmed-on-holdout');
    }
  }
  assert.equal(config.units.find(r=>r.id===u.id).hp,u.hp);
});

test('the registry schedules every duel and mirror with four and five unequal faction pools',()=>{
  for(const n of [4,5]){
    const factionIds=Array.from({length:n},(_,i)=>'fleet'+i);
    const units=factionIds.flatMap((f,i)=>Array.from({length:8+i},(_,j)=>({id:f+j,faction:f})));
    const seen=new Set();
    for(let i=0;i<n*(n+1)/2;i++){
      const options={units,factionIds,mirrors:true,seed:9};
      const a=scenarioFor(options,i,0),b=scenarioFor(options,i,1);
      seen.add(a.teams.slice().sort().join('/'));
      if(a.teams[0]===a.teams[1]){assert.notDeepEqual(a.decks[0],a.decks[1]);assert.deepEqual(a.decks,b.decks.slice().reverse())}
      assert.deepEqual(b.teams,a.teams.slice().reverse());assert.deepEqual(a.decks.map(d=>d.length),[5,5]);
    }
    assert.equal(seen.size,n*(n+1)/2);
  }
});


test('LAB waits the full thirty command seconds before either side enters action, preserving explicit legacy timing',()=>{
  const scenario=scenarioFor({...spec,stage:1},0,0);
  const before=simulate({scenario:{...scenario,maxSeconds:29.9},units});
  assert.equal(before.commandWindows.completed,0);assert.equal(before.outcome,'timeout');
  const boundary=simulate({scenario:{...scenario,maxSeconds:30},units});
  assert.deepEqual(boundary.commandWindows,{completed:1,minSeconds:30,maxSeconds:30});
  const legacy=simulate({scenario:{...scenario,commandSeconds:4,maxSeconds:5},units});
  assert.equal(legacy.commandSeconds,4);assert.ok(legacy.commandWindows.completed>=1&&legacy.commandWindows.maxSeconds<=4.1);
  assert.throws(()=>simulate({scenario:{...scenario,commandSeconds:31,maxSeconds:1},units}),/Invalid LAB command duration/);
});
