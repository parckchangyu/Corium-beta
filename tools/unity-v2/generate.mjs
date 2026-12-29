// Build from the published, local campaign worker. No evaluated source, web
// dependencies or command input strings participate in the generated program.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// The archived campaign owns the surrounding 1.796 rules. Pull troop decisions
// from the same module as web and friend play without copying a second AI here.
// A separately supplied worker is an independent comparison and stays untouched.
export async function readCampaign(worker){
  const source=await readFile(worker,'utf8');
  const file=worker instanceof URL?fileURLToPath(worker):resolve(worker);
  if(file!==fileURLToPath(new URL('reference.js',import.meta.url)))return source;
  const start=source.indexOf('// Each squad is one pathing and targeting participant.');
  const end=source.indexOf('function makeCaptain(id,side,x,y){',start);
  const marker='const TrooperCorps=globalThis.TrooperCorps=';
  const core=await readFile(new URL('../lab/beta/trooper/core-runtime.js',import.meta.url),'utf8');
  if(start<0||end<=start||source.slice(start,end).split(marker).length!==2||core.split(marker).length!==2)
    throw Error('Missing or duplicate troop engine in campaign source');
  return source.slice(0,start)+core+'\n'+source.slice(end);
}

function trimWorker(source){
  let code=source;
  const cut=(begin,end,replacement='')=>{
    const a=code.indexOf(begin);
    const b=a===-1?-1:code.indexOf(end,a+begin.length);
    if(a<0||b<=a)throw Error('Missing campaign boundaries '+begin+' / '+end);
    code=code.slice(0,a)+replacement+code.slice(b);
  };
  const swap=(from,to)=>{
    if(code.split(from).length!==2)throw Error('Unexpected campaign adapter anchor '+from);
    code=code.replace(from,()=>to);
  };
  const first=code.indexOf('function seeded('),last=code.indexOf('// The builder adds the exact runtime files');
  if(first<0||last<0)throw Error('Expected the campaign worker script');
  code=code.slice(first,last);
  cut('function driveMatch(options)', 'globalThis.CORIUM_RELEASE=Object.freeze(');
  // Keep the common pose interpolator. Unity owns models, sound and all UI.
  cut('const EliteWeapons=', '  const clamp = t =>', 'const CombatArt=(()=>{\n');
  cut('  function foot(e, x, y, lane)', 'function roundEliteCost(', '  return {position,miningContactPhase,miningCycles};\n})();\n');
  cut('const $=id=>document.getElementById', 'const BATTLE_STEP=');
  cut('let W=0,H=0,DPR=1', 'function initialCarrierSites(', `
let state,selection=null,popup='',drawer=false,particles=[],shots=[],frameRemainder=0;
function hidePanels(){selection=null;popup='';drawer=false}
function toast(){}
function updateHUD(){}
function uiSound(){}
function audio(){}
function rejectAction(){}
`);
  swap("$('pauseBtn').textContent='일시정지';", '');
  cut("  if(typeof SignatureFX!=='undefined')SignatureFX.ready()", 'function fieldSize(', '  hidePanels();\n}\n');
  cut('function cssPortrait(', 'function canManageField(',"let lastSlots='';\n");
  cut('function phasePanels(){','function motionPlan(', 'function phasePanels(){hidePanels()}\n');
  cut('  resultStarted=performance.now();','function neighbors(', '  hidePanels();\n}\n');
  cut('let effectSeed=', 'const roundAttackFactor=', 'function vfx(){}\n');
  cut('// Normal quality uses a denser world', 'const StoryOrders=');
  // Keep the exact participant that fell, even when its lane is reused.
  swap("  vfx('death',pos.x,pos.y,unit.side);", "  fallenActors.set(state.fallen[state.fallen.length-1],unit);");
  swap("    if(s.id==='C09'){\n      state.castQueue=", "    if(s.id==='C09'){\n      u.evadedAt=state.elapsed;\n      state.castQueue=");
  // Mirror confirmed events into a local, bounded presentation queue. Do not
  // read or write the simulation's random streams, orders or damage here.
  const after=(anchor,action)=>swap(anchor,anchor+'\n'+action);
  after('    metric(type,u,amount);', `
    if(type==='aid'&&from.members){
      for(const m of from.members)if(m.strike?.at===state.elapsed)aidStrokes.add(m.strike);
    }`);
  after('  target.impact={at:now,sx:a.x,sy:a.y};', `
    if(!spread&&(source.id||source.role==='carrier'))
      emitField(kind==='근접'?'slash':'shot',source,b);`);
  after('    const lost=hpBefore-(target.id?target.curhp:target.hp);', `
    if(lost>0){
      const hit=group.reduce((a,b)=>b.damage>a.damage?b:a);
      const how=hit.result==='predicted'&&!target.id?'hit':hit.result;
      emitField(how==='graze'||how==='predicted'||how==='intercept'?how:'hit',target,hit.source);
    }`);
  after('  state.hullHits[side]=hit;', `
    emitField('hull',home(side,state.elapsed),source,side);`);
  after('  cp.order.result=result;', `
    if(result==='miss'||result==='blocked'||result==='evade')emitField(result,cp,to);`);
  after("    audio('ultimate/'+u.faction,u);", "    emitField('ultimate',u,tiles[0]||u);");
  after("    u.energyPulse=['trap','snare'].includes(s.effect)?{at:state.elapsed,id:s.id}:{at:state.elapsed,id:s.id,x:t.x,y:t.y};",
    "    emitField('skill',u,u.energyPulse.x==null?u:t);");
  after('  unit.fell=true;', "  emitField('fall',unit,source);");
  // These optional presentation hooks do not exist in the command authority.
  if(/\b(?:document|requestAnimationFrame|performance|setTimeout|clearTimeout|require|eval|importScripts|Worker|fetch)\s*[.(]|\bnew\s+Function\b|\$\(['"]/.test(code))
    throw Error('Campaign has a new browser dependency');
  return code;
}

// The study worker omits the mission-specific five-card rosters from shell.js.
// Accept a standalone worker using the checked-in data from that same release.
async function missionData(worker){
  let data;
  try{
    const shell=await readFile(join(dirname(worker),'territos/v17/shell.js'),'utf8');
    const a=shell.indexOf('  const squads={',shell.indexOf('const CampaignMissions='));
    const text=shell.slice(a,shell.indexOf('  };',a));
    data=Object.fromEntries([...text.matchAll(/([a-z_]+):\[([^\]]+)\]/g)].map(([,team,body])=>[
      team,[...body.matchAll(/'([A-Z][0-9][^']+)'/g)].map(m=>m[1])
    ]));
  }catch(e){
    if(e.code!=='ENOENT')throw e;
    data=JSON.parse(await readFile(new URL('missions.json',import.meta.url),'utf8'));
  }
  if(Object.keys(data).length!==4||Object.values(data).some(d=>d.length!==20||d.some(ids=>ids.split(' ').length!==5)))
    throw Error('Incomplete campaign lineups');
  return data;
}

export async function generate(worker,destination){
  if(!worker||!destination)throw Error('Usage: node generate.mjs campaign-study.js CoriumGame.js');
  const [source,runtime,missions]=await Promise.all([
    readCampaign(worker),readFile(new URL('./runtime.js',import.meta.url),'utf8'),missionData(worker)
  ]);
  const result=`// CORIUM campaign rules / offline Unity bridge. Generated by generate.mjs.
globalThis.CoriumGame=(function(nativeMath){
  'use strict';
  function fresh(){
    // Match-local RNG and optional game hooks, never the host's singleton state.
    const Math=Object.create(nativeMath),globalThis={};
    const missionDecks=${JSON.stringify(missions)},fallenActors=new WeakMap();
${trimWorker(source)}
${runtime}
  }
  let current=fresh();
  return Object.freeze({
    Start(configJson){
      const next=fresh(),frame=next.Start(configJson);
      current=next;
      return frame;
    },
    Tick(seconds){current.Tick(seconds)},
    Order(commandJson){return current.Order(commandJson)},
    Snapshot(){return current.Snapshot()},
    Preview(id){return current.Preview(id)},
    Lobby(){return current.Lobby()}
  });
})(Math);
`;
  await mkdir(dirname(destination),{recursive:true});
  await writeFile(destination,result);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await generate(process.argv[2],process.argv[3]);
