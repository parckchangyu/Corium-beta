// Measure either release with the same observer and commander in a temporary LAB engine copy.
import {cpSync,mkdtempSync,rmSync,appendFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {engineFiles,readDeckSize,readRoster,scenarioFor,simulate} from './sim.mjs';

function observe(){
  const counts={byUnit:{},planned:0,legal:0,moves:0,started:0,arrived:0,contacts:0,interrupted:0,reroutes:0,reroutedArrivals:0,repairedMoves:0,orders:0,
    landed:0,outside:0,actions:0,silent:0,silentAny:0,melee:0,ranged:0,allMelee:0,allRanged:0};
  let orders,engaging=false;
  const begin=phaseAction,step=stepElites,fire=engagement,enqueue=queueHit,settle=settleHits,command=commandStart,finish=end;
  const issue=orderEliteAI;
  orderEliteAI=function(c,...args){
    issue(c,...args);if(!c.route.length)return;
    counts.planned++;
    let at=c,ok=c.route.length<=FieldAbilities.stat(c,'mov');
    for(const p of c.route){
      ok=ok&&valid(p.x,p.y)&&dist(at,p)===1&&!state.captains.some(e=>e.live&&e.side!==c.side&&cellKey(e)===cellKey(p));at=p;
    }
    if(ok)counts.legal++;
  };
  phaseAction=function(){
    begin();
    orders=new Map(state.captains.filter(c=>c.live).map(c=>[c,{goal:c.route.at(-1),start:cellKey(c),
      moved:false,armed:!!c.order&&c.order.kind!=='guard',landed:false,outside:false,contacts:0,lastBlock:false}]));
    counts.actions++;
    state.passiveMetrics.tacticsSample=counts;
  };
  stepElites=function(){
    const positions=new Map([...orders.keys()].map(c=>[c,cellKey(c)]));
    step();
    for(const [c,r] of orders){
      if(!r.goal)continue;
      if(cellKey(c)!==positions.get(c))r.moved=true;
      if(!c.motion&&c.feedback?.at===state.elapsed&&!r.lastBlock&&['이동 충돌','경로 차단','아군 칸 점유'].includes(c.feedback.text)){
        r.contacts++;r.lastBlock=true;
      }
    }
  };
  engagement=function(hits){
    engaging=true;
    try{return fire(hits)}finally{engaging=false}
  };
  queueHit=function(hits,source,target,damage,cue,counter){
    const n=hits?.length;enqueue(hits,source,target,damage,cue,counter);
    if(engaging&&hits?.length>n)hits.at(-1).measuredOrder=source;
  };
  settleHits=function(hits){
    const before=new Map(),credit=new Map();
    for(const h of hits){
      if(!before.has(h.target))before.set(h.target,h.target.id?h.target.curhp:h.target.hp);
      credit.set(h.target,(credit.get(h.target)||0)+h.damage);
    }
    settle(hits);
    for(const h of hits){
      if(!h.source.id)continue;
      const c=h.source,r=orders?.get(c);
      const loss=before.get(h.target)-(h.target.id?h.target.curhp:h.target.hp);
      if(loss<=0)continue;
      const damage=loss*h.damage/credit.get(h.target),melee=c.attack_type==='근접';
      counts[melee?'allMelee':'allRanged']+=damage;if(r)r.any=true;
      if(h.measuredOrder&&r){r.landed=true;counts[melee?'melee':'ranged']+=damage}
    }
  };
  if(typeof attackMissReason==='function'){
    const miss=attackMissReason;
    attackMissReason=function(c,o){const reason=miss(c,o);if(reason==='사거리 이탈'&&orders?.has(c))orders.get(c).outside=true;return reason};
  }else{
    const resolve=resolveTile;
    resolveTile=function(c){const out=resolve(c);if(out.result==='outside'&&orders?.has(c))orders.get(c).outside=true;return out};
  }
  function record(){
    if(!orders)return;
    let landed=false;
    for(const [c,r] of orders){
      if(r.goal){
        counts.moves++;if(r.moved)counts.started++;
        const arrived=cellKey(c)===cellKey(r.goal)||c.motion?.arrived;
        if(arrived)counts.arrived++;
        const contacts=c.motion?.contacts??r.contacts;
        counts.contacts+=contacts;if(contacts)counts.interrupted++;
        if(c.motion?.repairedSteps)counts.repairedMoves++;
        if(c.motion?.replans){counts.reroutes++;if(arrived)counts.reroutedArrivals++}
      }
      if(r.armed){const u=counts.byUnit[c.id]??={orders:0,landed:0};u.orders++;if(r.landed)u.landed++;counts.orders++;if(r.outside)counts.outside++;if(r.landed){counts.landed++;landed=true}}
    }
    if(!landed)counts.silent++;
    if(![...orders.values()].some(r=>r.any))counts.silentAny++;
    orders=null;
  }
  commandStart=function(){record();command()};
  end=function(){record();finish()};
}
const [dir,version,pairs='6']=process.argv.slice(2);
if(!dir||!version)throw Error('Usage: node tools/lab/measure-tactics.mjs DIST VERSION [PAIRS]');
const tmp=mkdtempSync(path.join(tmpdir(),'corium-measure-'));
try{
  for(const file of ['index.html','territos/captains.js',...engineFiles]){
    mkdirSync(path.dirname(path.join(tmp,file)),{recursive:true});cpSync(path.join(dir,file),path.join(tmp,file));
  }
  appendFileSync(path.join(tmp,'territos/battle-v15.js'),'\n;('+observe.toString()+')();\n');
  const units=readRoster(tmp),deckSize=readDeckSize(tmp);
  for(let pair=0;pair<Number(pairs);pair++)for(const leg of [0,1]){
    const scenario=scenarioFor({seed:79089,units,deckSize,stage:[4,7,10,7,10,4][pair%6],engineVersion:version},pair,leg,'holdout');
    const r=simulate({units,scenario,engineDir:tmp});
    console.log(JSON.stringify({version,pair,leg,teams:r.teams,winner:r.winner,reason:r.reason,round:r.round,seconds:r.seconds,...r.passives.tacticsSample}));
  }
}finally{rmSync(tmp,{recursive:true,force:true})}
