// One simulation distance and clock for auto-walk, ordered marches, forecasts
// and troop interpolation. The route scheduler still reserves conflicting tiles.
export function setBattleTempo(body){
  if(body.includes('const FIELD_STEP_SECONDS=.5;')&&body.includes('goal:5000,tokenSwapCost:'))return body;
  function replace(a,b){
    if(body.split(a).length!==2)throw Error('Battle tempo anchor changed '+a.slice(0,70));
    body=body.replace(a,()=>b);
  }
  replace('goal:8000,tokenSwapCost:', 'goal:5000,tokenSwapCost:');
  replace(`const eliteMovePace=2;
function walkRate785(){return CoriumEnergy.enabled()?1.5:1}
function troopTime785(){return TROOP_STEP_SECONDS/walkRate785()}`,`const FIELD_STEP_SECONDS=.5;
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
