// One simulation distance and clock for auto-walk, ordered marches, forecasts
// and troop interpolation. The route scheduler still reserves conflicting tiles.
export const stepSeconds=1;
const stride='const FIELD_STEP_SECONDS='+stepSeconds+';';
export function setBattleTempo(body){
  // Preserve the old six-step conflict budget on both sides of a swap.
  // A hard three-second limit would abort long legal routes at tile three.
  for(const [from,to] of [
    ["age>=3-1e-8)stopMotion(cp,'경로 차단')","age>=6*FIELD_STEP_SECONDS-1e-8)stopMotion(cp,'경로 차단')"],
    ["state.time-cp.exchangeAt>=3)stopMotion(cp,'경로 차단')","state.time-cp.exchangeAt>=6*FIELD_STEP_SECONDS)stopMotion(cp,'경로 차단')"]
  ])if(!body.includes(to))replace(from,to);
  // Pages can already contain the integrated half-second build. Replace
  // only its shared clock. The base package still needs the full migration.
  if(body.includes('goal:5000,tokenSwapCost:')&&body.includes('const FIELD_STEP_SECONDS=')){
    const current=body.match(/const FIELD_STEP_SECONDS=(?:\.5|1);/g);
    if(current?.length!==1)throw Error('Ambiguous field clock');
    return body.replace(current[0],stride);
  }
  function replace(a,b){
    if(body.split(a).length!==2)throw Error('Battle tempo anchor changed '+a.slice(0,70));
    body=body.replace(a,()=>b);
  }
  replace('goal:8000,tokenSwapCost:', 'goal:5000,tokenSwapCost:');
  replace(`const eliteMovePace=2;
function walkRate785(){return CoriumEnergy.enabled()?1.5:1}
function troopTime785(){return TROOP_STEP_SECONDS/walkRate785()}`,`${stride}
function troopTime785(){return FIELD_STEP_SECONDS}`);
  replace('const TROOP_STEP_SECONDS=2*TROOP_CONTACT_SECONDS;','');
  replace('const slots=[0,1].map(side=>scheduleAlliedMoves(', '[0,1].forEach(side=>scheduleAlliedMoves(');
  replace('state.stepTime=3/(Math.max(3,...slots)*eliteMovePace*walkRate785());','state.stepTime=FIELD_STEP_SECONDS;');
  replace('const interval=state.repairing?Math.min(.30/eliteMovePace/walkRate785(),state.stepTime):state.stepTime;',
    'const interval=state.stepTime;');
  replace("pace:speed*(team==='monarch'?.85:1)*(unit.pace??1),","pace:1,");
  replace('return troopTime785()*t.pace*(t.slowUntil>state.elapsed?1.5:1);',
          'return FIELD_STEP_SECONDS*(t.slowUntil>state.elapsed?1.5:1);');
  replace('const [label,health,attack,range,cost,speed]=specs[role]', 'const [label,health,attack,range,cost]=specs[role]');
  replace('rush:{pace:.91},control:{cadence:.91}', 'control:{cadence:.91}');
  replace('sniper:{cadence:.92},control:{pace:.94}', 'sniper:{cadence:.92}');
  body=body.replace(/(\b(?:mining|guard|rush|fire|control|support|sniper): +\['[^']+',\d+,\d+,\d+,\d+),[.\d]+\]/g,'$1]');
  return body;
}
