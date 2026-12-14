// Independent five-action elite test on the same terrain. No income, production or replacements.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readRoster,seeded} from '../sim.mjs';
import {scheduled} from './schedule.mjs';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
const [root,out,index='0',count='1',workers='4',amount='20520']=process.argv.slice(2);
const begin=Math.floor(+amount*+index/+count),end=Math.floor(+amount*(+index+1)/+count);
const spec={units:readRoster(root),seed:7439026,deckSize:5,stage:1,stageCount:20,factionIds:['union','black_comet','astra','monarch']};
function duel(q,near){
  stage=1;deck=q.decks[0].slice();prefFaction=q.teams[0];mute=true;
  const backup=Math.random;
  Math.random=seeded(q.seed);
  try{
    start({teams:q.teams,enemyDeck:q.decks[1],sites:[0,2],skillSides:[0,1],campaignDifficulty:false,environmentSeed:q.seed,
      deckRandom:q.deckSeeds.map(seeded),openingFunds:[1500,1500]});
    state.troops=[];carrierAim=()=>null; // Disable structure targeting in the isolated host only.
    for(const side of [0,1]){
      const hand=side?state.enemyHand:state.hand,lib=side?state.enemyLibrary:state.library;
      hand.splice(0,hand.length,...q.decks[side].slice(0,3));
      lib.splice(0,lib.length,...q.decks[side].slice(3));
      for(let i=0;i<3;i++){
        if(!deployElite(side,q.decks[side][i],border(state.site[side])[i]))throw Error('deployment');
        const u=state.captains.at(-1);
        u.x=near?[4,5,4][i]:2+i*2;u.y=near?(side?[3,3,2][i]:[4,4,5][i]):(side?1:6);
        if(!valid(u.x,u.y))throw Error('invalid spot');
      }
    }
    state.corium=[0,0];state.formationDirty=true;const carriers=state.carrierHP.slice();
    for(const u of state.captains)if(u.faction==='union'&&cooperationBonus(u)!==(near?.5:0))throw Error('formation');
    const sideStats=side=>{
      const units=state.captains.filter(u=>u.side===side&&u.live);
      return [units.reduce((r,u)=>r+Math.max(0,u.curhp/u.hp),0)/3,units.length];
    };
    const series=[];
    for(let round=1;round<=5;round++){
      if([0,1].every(side=>sideStats(side)[1])){
        for(const side of [q.firstSide,1-q.firstSide])for(const u of state.captains)
          if(u.live&&u.side===side)orderEliteAI(u,true,{mode:'elite',route:[],profile:{level:1}});
        phaseAction();
        let i=0;
        while(state.phase==='action'&&i++<2000)tick(BATTLE_STEP);
        if(state.phase!=='command'||state.round!==round+1||state.troops.length||state.captains.length!==6||state.corium.some(Boolean)||state.carrierHP.some((hp,side)=>carriers[side]!==hp))throw Error(JSON.stringify({i,phase:state.phase,r:state.round,crew:state.troops.length,units:state.captains.length,ore:state.corium,hp:state.carrierHP,carriers}));
      }
      if(round===1||round===3||round===5)series.push([sideStats(0),sideStats(1)]);
    }
    return series;
  }finally{Math.random=backup}
}
if(isMainThread){
  const combined={};
  const parts=await Promise.all(Array.from({length:+workers},(_,i)=>new Promise((ok,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)});
    w.once('message',ok);w.once('error',fail);w.once('exit',code=>{if(code)fail(Error('worker exit '+code))});
  })));
  for(const part of parts)for(const [key,values] of Object.entries(part)){
    const target=combined[key]??=values.map(()=>0);
    values.forEach((x,i)=>target[i]+=x);
  }
  assert.equal(Object.values(combined).reduce((v,r)=>v+r[0],0),8*(end-begin));
  fs.writeFileSync(out,JSON.stringify({begin,end,balance:JSON.parse(fs.readFileSync(path.join(root,'beta-build.json'))).balance,combined}));
  console.log('5 actions per scenario or hold at elimination',4*(end-begin));
}else{
  const read=f=>fs.readFileSync(path.join(root,f),'utf8');
  const files=['territos/captains.js',...[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]),'territos/v17/season.js','territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'];
  const setup='const e={style:{},classList:{add(){},remove(){}},getContext(){return {}},addEventListener(){}};const document={getElementById:()=>e},window={},globalThis={CORIUM_VIEW:{particles:false}};function setTimeout(){} function renderMenu(){} function updateHUD(){} function uiSound(){}';
  const run=Function([setup,seeded,...files.map(read),'return '+duel].join('\n;\n'))();
  const result={};
  for(let i=begin+workerData;i<end;i+=+workers)for(const leg of [0,1]){
    const q=scheduled(spec,i,leg,'holdout',0);
    for(const near of [true,false]){
      const series=run(q,near);
      for(const side of [0,1]){
        const key=q.decks[side].slice(0,3).sort().join('+')+'/'+(near?'near':'far');
        const row=result[key]??=Array(10).fill(0);row[0]++;
        for(const [j,p] of series.entries()){
          row[j+1]+=p[side][0]-p[1-side][0];row[j+4]+=p[side][0];row[j+7]+=p[side][1];
        }
      }
    }
  }
  parentPort.postMessage(result);
}
