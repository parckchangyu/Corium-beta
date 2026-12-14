// Auxiliary contact tests, never pooled with the LAB victory sample.
// Each side starts on the field. Only measure net HP after a single action.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {readRoster,seeded} from '../sim.mjs';
const [root,out,kind='one',n='2',limit='0',part='0',parts='1']=process.argv.slice(2);
const units=readRoster(root),ids=['union','black_comet','astra','monarch'];
const teams=ids.map(id=>units.filter(u=>u.faction===id).map(u=>u.id));
const options=teams.map(t=>kind==='one'?t.map(u=>[u]):t.flatMap((u,i)=>t.slice(i+1).map(v=>[u,v])));
const total=+limit||6*options[0].length**2;
const first=Math.floor(total*(+part)/(+parts)),last=Math.floor(total*(+part+1)/(+parts));
assert(first>=0&&last>first&&last<=total);
const pairs=ids.flatMap((f,i)=>ids.slice(i+1).map((v,j)=>[i,i+j+1]));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const files=['territos/captains.js',...[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]),'territos/v17/season.js','territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'];
function engage(squads,decks,teams,seed,far){
  stage=1;deck=decks[0].slice();prefFaction=teams[0];mute=true;
  const random=Math.random;Math.random=seeded(seed);
  try{
    start({teams,enemyDeck:decks[1],sites:[0,2],skillSides:[0,1],campaignDifficulty:false,environmentSeed:seed,
      deckRandom:[seeded(seed),seeded(seed+1)],openingFunds:[1500,1500]});
    state.troops=[];
    for(const side of [0,1]){
      const cards=side?state.enemyHand:state.hand;
      cards.splice(0,cards.length,...squads[side]);
      for(const [i,id] of squads[side].entries()){
        const berth=border(state.site[side])[i];
        if(!deployElite(side,id,berth))throw Error('deployment');
        const u=state.captains.at(-1);
        u.x=far?2+2*i:4+i;u.y=far?(side?1:6):(side?3:4);
        if(!valid(u.x,u.y))throw Error('blocked test position');
      }
    }
    for(const u of state.captains)orderEliteAI(u,true);
    phaseAction();
    let ticks=0;
    while(state.phase==='action'&&ticks++<2000)tick(BATTLE_STEP);
    if(state.phase!=='command')throw Error('action incomplete');
    return state.captains.map(u=>[u.id,u.curhp/u.hp,u.damageDealt||0,u.damageTaken||0,u.live?1:0]);
  }finally{Math.random=random}
}
if(isMainThread){
  const all={};
  const results=await Promise.all(Array.from({length:+n},(_,i)=>new Promise((ok,fail)=>{
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:i});
    w.once('error',fail);w.on('message',ok);w.on('exit',code=>{if(code)fail(Error('exit '+code))});
  })));
  for(const r of results)for(const [key,d] of Object.entries(r)){
    const x=all[key]??={};
    for(const [k,v] of Object.entries(d))x[k]=(x[k]||0)+v;
  }
  assert.equal(Object.values(all).reduce((sum,row)=>sum+row.n,0),(last-first)*8);
  fs.writeFileSync(out,JSON.stringify({kind,first,last,pairs:last-first,actions:(last-first)*4,rows:all}));
  console.log('contact',kind,(last-first)*4);
}else{
  const setup='const e={style:{},classList:{add(){},remove(){}},getContext(){return {}},addEventListener(){}};const document={getElementById:()=>e},window={},globalThis={CORIUM_VIEW:{particles:false}};function setTimeout(){}function renderMenu(){}function updateHUD(){} function uiSound(){}';
  const run=Function([setup,seeded,...files.map(read),'return '+engage].join('\n;\n'))();
  const stats={};
  for(let index=first+workerData;index<last;index+=+n){
    const match=pairs[index%6],j=Math.floor(index/6),m=options[0].length;
    const lineup=match.map((f,i)=>options[f][i?j%m:Math.floor(j/m)]);
    for(const far of [false,true])for(const leg of [0,1]){
      const sides=[leg,1-leg],squads=sides.map(i=>lineup[i]);
      const decks=sides.map(i=>lineup[i].concat(teams[match[i]].filter(x=>!lineup[i].includes(x))).slice(0,5));
      const rows=run(squads,decks,sides.map(i=>ids[match[i]]),31417+index,far);
      for(const side of [0,1]){
        const d=stats[squads[side].join('+')+'/'+ids[match[1-sides[side]]]+'/'+(far?'far':'near')]??={n:0,hp:0,other:0,damage:0,taken:0,alive:0};
        d.n++;
        for(const [id,hp,dealt,taken,live] of rows){
          if(!squads[side].includes(id)){d.other+=hp/squads[side].length;continue}
          d.hp+=hp/squads[side].length;d.damage+=dealt;d.taken+=taken;d.alive+=live;
        }
      }
    }
  }
  parentPort.postMessage(stats);
}
