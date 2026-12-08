// Server-owned opponent selection from the canonical roster.
const FACTIONS=['union','black_comet','astra'];
const DIFFICULTIES=['easy','normal','hard'];
function random(seed){return ()=>{let n=seed+=0x6D2B79F5;n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296}}
export function aiScenario({faction,slot,difficulty,stage=null},account,roster,seed){
 if(!FACTIONS.includes(faction)||!Number.isInteger(slot)||slot<1||slot>3||!DIFFICULTIES.includes(difficulty)||stage!==null&&(!Number.isInteger(stage)||stage<1||stage>20)||!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('invalid_ai_options');
 const playerId=account?.profile?.user_id;
 if(!playerId||!Array.isArray(account.elites)||!Array.isArray(account.members))throw Error('invalid_account');
 const members=account.members.filter(m=>m.faction===faction&&m.slot===slot&&m.user_id===playerId).sort((a,b)=>a.position-b.position);
 const deck=members.map(m=>m.elite_id);
 if(deck.length!==5||new Set(deck).size!==5||members.some((m,i)=>m.position!==i+1))throw Error('incomplete_squad');
 const byId=new Map(roster.map(u=>[u.id,u]));
 const growth=deck.map(id=>{
  const row=account.elites.find(e=>e.elite_id===id&&e.user_id===playerId);
  if(!row||byId.get(id)?.faction!==faction||!Number.isInteger(row.level)||row.level<1||row.level>30||!Number.isInteger(row.tier)||row.tier<1||row.tier>5)throw Error('invalid_squad');
  return {id,level:row.level,tier:row.tier};
 });
 const rng=random(seed),enemy=FACTIONS[Math.floor(rng()*FACTIONS.length)];
 const candidates=roster.filter(u=>u.faction===enemy).map(u=>u.id).sort();
 if(candidates.length<5)throw Error('invalid_roster');
 for(let i=candidates.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]]}
 const enemyDeck=candidates.slice(0,5),site=Math.floor(rng()*4);
 return {mode:'ai_battle',seed,stage:stage??1+Math.floor(rng()*20),teams:[faction,enemy],decks:[deck,enemyDeck],sites:[site,(site+2)%4],growth:[growth,enemyDeck.map(id=>({id,level:1,tier:1}))],aiDifficulty:difficulty,aiStyle:rng()<.5?'balanced':'interdiction'};
}
