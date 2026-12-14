// Stage 1 only. Keep all 50 ms ticks, live walls, AI, combat and victory checks.
// Cache immutable geography and avoid building display-only arrays. Verify against simulate().
import assert from 'node:assert/strict';
export function headless(code){
  function one(a,b){assert.equal(code.split(a).length,2,a);code=code.replace(a,()=>b)}
  one('function blocked(x,y){return state.wallCells?.has(y*8+x)||state.obstacles.some(p=>p[0]===x&&p[1]===y)||state.mines.some(p=>p[0]===x&&p[1]===y)}',
    `let staticBoard,terrainMask,rev;
     function blocked(x,y){
       if(state!==staticBoard||rev!==state.environment?.revision){
         rev=state.environment?.revision;staticBoard=state;terrainMask=new Uint8Array(64);
         for(const [i,j] of state.obstacles.concat(state.mines))terrainMask[8*j+i]=1;
       }
       return state.wallCells?.has(y*8+x)||!!terrainMask[y*8+x];
     }`);
  one('const docks=border(state.site[t.side]),routes=state.mineSelection[t.side];','const routes=state.mineSelection[t.side];');
  one('const goals=returning?docks:[access];','const goals=returning?border(state.site[t.side]):[access];');
  one('function settleHits(hits){','function settleHits(hits){if(!hits.length)return;');
  one('const hits=[],eliteHits=new Map();','const hits=[],eliteHits=null;');
  one('state.fallen=state.fallen.filter(body=>','if(state.fallen.length)state.fallen=state.fallen.filter(body=>');
  one('for(const u of [...state.captains,...state.troops]){\n    const bind=', 'for(const list of [state.captains,state.troops])for(const u of list){\n    const bind=');
  one('state.troops=state.troops.filter(t=>t.hp>0);','if(state.troops.some(t=>t.hp<=0))state.troops=state.troops.filter(t=>t.hp>0);');
  one('countMineWorkers();\n  resolveTrooperHits(eliteHits,hits);','resolveTrooperHits(eliteHits,hits);');
  // All extra keys below have the same initial undefined value. No enumeration affects decisions.
  one("mode:'to',mine:null,move:0,hit:0", "mode:'to',mine:null,move:0,hit:0,face:undefined,workRate:0,cargoOrigin:undefined,chippedAt:undefined,stepAt:undefined,stepDuration:undefined,loadedAt:undefined,unloadedAt:undefined,haulStarted:undefined,activeEffects:undefined,returnedRound:undefined,strike:undefined,healedAt:undefined");
  code=code.replaceAll('delete t.chippedAt','t.chippedAt=undefined');
  return code;
}
