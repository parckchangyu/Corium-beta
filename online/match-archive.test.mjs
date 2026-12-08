import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleSession} from './battle-session.mjs';
import {makeArchive,createArchiveStore} from './match-archive.mjs';
import {readLiveSummary} from '../tools/lab/live-data.mjs';
const base={mode:'friend_match',seed:17319,stage:1,teams:['union','black_comet'],decks:[['U01','U06','U10','U15','U17'],['B01','B06','B12','B15','B17']],sites:[0,2]};
test('native completed QA archive has accepted events and deterministic telemetry, no identity',async()=>{
 const b=createBattleSession(base);assert.throws(()=>makeArchive(b,{source:'qa'}),/incomplete_match/);
 assert.equal(b.apply(0,1,{type:'deploy',eliteId:'U01',cell:{x:2,y:7}}).ok,true);
 while(!b.result().complete&&b.result().tick<50000)b.advance(1200);
 const r=makeArchive(b,{source:'qa'});assert.equal(r.outcome.complete,true);assert.equal(r.events[0].round,1);assert.equal(r.events[0].phase,'command');
 assert.equal(r.participants[0].userId,null);assert.ok(r.participants[0].metrics.deployed.includes('U01'));
 assert.ok(r.checkpoint.data.telemetry.timeline.length>1);
 assert.throws(()=>makeArchive(b,{source:'live'}),/missing_verified_participant/);
 const matchId='33333333-0ca1-4a00-8000-333333333333';
 const store=createArchiveStore({url:'https://example.supabase.co',secret:'sb_secret_test'},async(url,options)=>{
  assert.equal(options.headers.apikey,'sb_secret_test');assert.equal(url,'https://example.supabase.co/rest/v1/rpc/corium_archive_match');assert.equal(JSON.parse(options.body).p_record.source,'qa');return Response.json({ok:true,match_id:matchId});
 });
 assert.equal((await store.save(matchId,r)).ok,true);
});
test('LAB source separation and read-only reporting configuration',async()=>{
 const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test'};
 await assert.rejects(readLiveSummary({},{}),/연결 설정/);
 await assert.rejects(readLiveSummary({source:'all'},env),/필터/);
 const result=await readLiveSummary({},env,async(url,o)=>{
  assert.equal(JSON.parse(o.body).p_source,'live');assert.equal(o.headers.apikey,env.SUPABASE_SECRET_KEY);
  return Response.json({source:'live',matches:0,distinct_players:0,groups:[],factions:[],units:[],maps:[],commands:[]});
 });
 assert.equal(result.matches,0);
});
