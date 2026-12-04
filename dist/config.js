/** All numeric values below are prototype tuning, not final release balance. */
export const CONFIG = Object.freeze({
  tickSeconds: 0.05, commandSeconds: 30, carrierSeconds: 5,
  goal: 5000, startMoney: 300, deckSize: 8, handLimit: 3, initialHand: 2,
  trooperInitial: 3, trooperCapacity: 6, productionSeconds: 10,
  productionBatch: 3, miningSeconds: 5, carry: 10,
  troopMoveSeconds: 0.8, troopAttackSeconds: 1,
  captainMoveBase: 1, captainAttackBase: 2.1, actionMinSeconds: 15,
  counterRate: 0.3, maxUpgrade: 10, maxDefense: 80,
  upgradeMultiplier: 1.35, rerollCost: 50,
  capacityPerLevel: 3, upgradeBase: {combat:100,mining:100,capacity:150},
});
export const SITES = Object.freeze(['A','B','C','D']);
export const gates = site => Array.from({length:4},(_,i)=>site===0?{x:i+2,y:7}:site===1?{x:7,y:i+2}:site===2?{x:i+2,y:0}:{x:0,y:i+2});
export const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const MAP = Object.freeze({
  size:8,
  mines:[{id:'M1',x:2,y:2},{id:'M2',x:5,y:3},{id:'M3',x:3,y:5}],
  obstacles:[{x:1,y:1,type:'rock'},{x:6,y:1,type:'rock'},{x:1,y:6,type:'rock'},{x:6,y:6,type:'rock'},{x:1,y:3,type:'tree'},{x:6,y:4,type:'tree'}],
});
export {CAPTAINS, FACTIONS} from './catalog.js';
