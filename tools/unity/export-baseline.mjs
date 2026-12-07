// Derive reference fixtures from actual shipped JS, not design recollection.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {exportEconomyFixtures} from './export-economy.mjs';
import {readRoster,readEconomy,readFactions,readDeckSize,engineSignature} from '../lab/sim.mjs';
const out=process.argv[2];if(!out)throw Error('Usage: node tools/unity/export-baseline.mjs OUT');
fs.mkdirSync(out,{recursive:true});
const read=p=>fs.readFileSync(p,'utf8');
const write=(n,o)=>fs.writeFileSync(path.join(out,n),JSON.stringify(o)+'\n');
const battle=read('dist/territos/battle-v15.js'),season=read('dist/territos/v17/season.js'),art=JSON.parse(read('dist/territos/v17/terrain/coastal-master-v020/runtime.json'));
const master=read('dist/territos/v17/coastal-master-v020.js');
function between(src,a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a+' / '+b);return src.slice(i,j);}
const ctx=vm.createContext({Math});
const src=[
season,
'let state; const RegionEnvironment={rockAt:p=>state.rocks?.some(r=>r.x===p.x&&r.y===p.y)};',
between(battle,'function blocked(x,y)',';let W=0')+';',
between(battle,'function neighbors(x,y)',';function shortest')+';',
between(battle,'function lineOfSight(a,b,','function tilePosition'),
between(battle,'function attackDistance(a,b)','// A single attack origin'),
between(battle,'function movementRoutes(cp,','// Keep the order list'),
'const cellKey=p=>p.y*8+p.x;const plannedOrigin=cp=>cp;const FieldAbilities={stat:cp=>cp.mov};',
'const clamp=x=>Math.max(0,Math.min(1,x));const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};',
between(master,'function heightAt(heights,x,y)','  function surfaceFor'),
'globalThis.api={seasonMap,valid,border,attackCells,basicAttackCells,lineOfSight,movementRoutes,heightAt,setState:s=>state=s};'
].join('\n');
vm.runInContext(src,ctx);const a=ctx.api;
const key=p=>p.y*8+p.x,cell=k=>({x:k%8,y:Math.floor(k/8)}),keys=arr=>arr.map(key);
const stages=Array.from({length:20},(_,i)=>{const m=a.seasonMap(i+1);return {number:i+1,mines:m.mines.map(([x,y])=>8*y+x),obstacles:m.obstacles.map(([x,y])=>8*y+x)}});
const cfg=JSON.parse(vm.runInNewContext(between(battle,'const CFG=','; let saved')+';JSON.stringify(CFG)'));
const baseline={schema:1,version:JSON.parse(read('package.json')).version,engineSha256:engineSignature(),battleSha256:createHash('sha256').update(battle).digest('hex'),sourceCommit:process.env.BASELINE_SHA||'local checkout',grid:[8,8],deckSize:readDeckSize(),cfg,units:readRoster(),economy:readEconomy(),factions:readFactions(),stages,stage1Heights:art.heights.flat(),sourceArt:art.source};
assert.equal(baseline.version,'1.241.0');assert.equal(baseline.units.length,60);assert.equal(baseline.deckSize,5);assert.equal(cfg.goal,3500);assert.equal(stages.length,20);
write('baseline.json',baseline);
write('stage1.json',{schema:1,version:baseline.version,sourceCommit:baseline.sourceCommit,heights:art.heights.flat(),mines:stages[0].mines,obstacles:stages[0].obstacles});
const fixture={schema:1,stages:[],ranges:[],routes:[],heights:[],borders:Array.from({length:4},(_,i)=>keys(a.border(i)))};
for(const st of stages){
    const p=k=>[k%8,Math.floor(k/8)];
    a.setState({mines:st.mines.map(p),obstacles:st.obstacles.map(p),wallCells:new Set(),rocks:[],captains:[]});
    const los=[],valid=[];
    for(let i=0;i<64;i++){
        valid.push(a.valid(cell(i).x,cell(i).y));
        los.push(Array.from({length:64},(_,j)=>a.lineOfSight(cell(i),cell(j))?'1':'0').join(''));
    }
    fixture.stages.push({...st,valid,los});
    for(let i=0;i<64;i++)for(const range of [1,2,3,4,5,6]){
        fixture.ranges.push({stage:st.number,origin:i,range,basic:keys(a.basicAttackCells(cell(i),range)),skill:keys(a.attackCells(cell(i),range))});
    }
}
const st=stages[0],p=k=>[k%8,Math.floor(k/8)],free=Array.from({length:64},(_,i)=>i).filter(i=>!st.mines.includes(i)&&!st.obstacles.includes(i));
for(const origin of free)for(const site of [0,1,2,3])for(const allow of [false,true]){
    const enemy=free[(free.indexOf(origin)+7)%free.length],friend=free[(free.indexOf(origin)+1)%free.length],movingFriend=free[(free.indexOf(origin)+2)%free.length];
    const cp={...cell(origin),side:0,live:true,route:[],mov:4};
    a.setState({mines:st.mines.map(p),obstacles:st.obstacles.map(p),wallCells:new Set(),site:[site,(site+2)%4],captains:[cp,{...cell(enemy),side:1,live:true,route:[]},{...cell(friend),side:0,live:true,route:[]},{...cell(movingFriend),side:0,live:true,route:[cell(origin)]}]});
    const routes=Array.from(a.movementRoutes(cp,allow),([k,r])=>({key:k,path:keys(r)})).sort((x,y)=>x.key-y.key);
    fixture.routes.push({origin,site,allow,movement:4,enemies:[enemy],occupied:[enemy,friend],routes});
}
for(let y=0;y<=28;y++)for(let x=0;x<=28;x++)fixture.heights.push({x:x/4,y:y/4,h:a.heightAt(art.heights,x/4,y/4)});
write('fixtures.json',fixture);
exportEconomyFixtures(out,battle,baseline);
console.log(JSON.stringify({source:baseline.sourceCommit,version:baseline.version,units:baseline.units.length,stages:stages.length,los:20*64*64,rangeCases:fixture.ranges.length,routeCases:fixture.routes.length,heightCases:fixture.heights.length,goal:cfg.goal,engineSha256:baseline.engineSha256}));
