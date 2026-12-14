// Run against the built player to include its approved faction and balance patches.
// node tools/lab/verify-ready-tempo.mjs path/to/three-player
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded,shippedDist} from './sim.mjs';

const root=process.argv[2]||shippedDist;
const read=file=>readFileSync(join(root,file),'utf8');
const factions=[...read('index.html').matchAll(/<script src="\.\/(territos\/factions\/[a-z0-9_]+\.js)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
assert.ok(factions.length);
const code=['territos/captains.js',...factions,'territos/v17/season.js',
  'territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');

// Execute in a separate VM, changing only the time of the human's ready input.
function campaign(seed,site,stageId,team,rush,readyAt){
  Math.random=seeded(seed);
  mute=true;prefFaction=team;deck=SQUAD_STARTERS[team].slice();stage=stageId;
  start({mode:'campaign',sites:[site,(site+2)%4]});
  let round=0;
  for(let n=0;n<50000&&state.winner===null;n++){
    if(state.phase==='command'&&state.round>round){
      round=state.round;
      AIplan(0);
      state.ready[0]=false;
      if(rush)for(const cp of state.captains.filter(a=>a.live&&a.side===0)){
        for(const key of [...(cp.commands||[])])cancelCommand(cp,key);
        const options=[...movementRoutes(cp,false).values()].map(path=>{
          const tile=path.at(-1)||cp;
          const distance=carrierAim(cp,1,tile)?-100:Math.min(...border(state.site[1]).map(q=>dist(q,tile)));
          return {tile,path,score:distance+path.length*.01};
        }).sort((a,b)=>a.score-b.score);
        if(options[0]?.path.length)planMove(cp,options[0].tile);
        planHullAttack(cp);
      }
    }
    if(state.phase==='command'&&CFG.command-state.left>=readyAt-1e-6&&canToggleReady())state.ready[0]=true;
    tick(BATTLE_STEP,COMMAND_PLAYBACK);
  }
  if(state.winner===null)throw Error('Unfinished match');
  return {winner:state.winner,reason:state.endReason,round,ore:state.corium,spent:state.coriumSpent,
    delivered:state.deposits,central:state.richDeposits,hp:state.carrierHP};
}
const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
const script=new vm.Script(`(function(){
  function updateHUD(){} function renderMenu(){} function uiSound(){}
  ${seeded}
  ${code}
  return ${campaign}
})()`);
const play=script.runInNewContext({document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
for(const rush of [false,true]){
  const outcomes={};
  let pairs=0;
  for(const level of rush?[1,10,20]:[1,5,10,15,20]){
    for(const team of rush?['union','astra','black_comet']:['union']){
      const count=rush?2:level===1?5:3;
      for(let seed=101;seed<101+count;seed++)for(let site=0;site<4;site++){
        const args=[seed,site,level,team,rush];
        const early=play(...args,4),late=play(...args,20);
        assert.deepEqual(early,late,'Ready timing changed the outcome for '+JSON.stringify(args));
        outcomes[early.reason]=(outcomes[early.reason]||0)+1;
        pairs++;
      }
    }
  }
  console.log(JSON.stringify({rush,pairs,outcomes}));
}
