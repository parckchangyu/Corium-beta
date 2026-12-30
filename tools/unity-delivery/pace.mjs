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

// Speed up actual movement and cadence. The number of tiles, ammunition
// and damage per hit stay fixed. Trooper clocks do not use these values.
export const eliteTempo=1.5;
export function speedElites(body){
  function update(from,to){
    if(body.includes(to))return;
    if(body.split(from).length!==2)throw Error('Unexpected elite clock: '+from);
    body=body.replace(from,()=>to);
  }
  update(stride,stride+'\nconst ELITE_TEMPO='+eliteTempo+';');
  update('state.stepTime=FIELD_STEP_SECONDS;','state.stepTime=FIELD_STEP_SECONDS/ELITE_TEMPO;');
  update('return CFG.action/(Math.max(1,original)*attackTempo785);',
         'return CFG.action/(Math.max(1,original)*attackTempo785*ELITE_TEMPO);');
  // Prevent 20 Hz quantization from adding 1/30 s to every tile on an
  // uninterrupted walk. A blocked path never accrues movement credit.
  update('cp.passing=Boolean(exchange);cp.stepAt=clock;cp.stepDuration=interval;',
    'cp.passing=Boolean(exchange);cp.stepAt=entry?Math.min(clock,previousEnd):clock;cp.stepDuration=interval;');
  update('cp.locomotion={at:clock,entry,exit:false,index:m.actual.length};',
         'cp.locomotion={at:cp.stepAt,entry,exit:false,index:m.actual.length};');
  update('cp.nextMoveAt=!intents.has(cp)&&Number.isFinite(end)&&clock+1e-8<end?end:clock+interval;',
         'cp.nextMoveAt=Number.isFinite(end)&&clock+1e-8<end?end:clock+interval;');
  update('u.passing=false;u.stepAt=clock;u.stepDuration=state.stepTime;',
    `const strideEnd=u.stepAt+u.stepDuration;
    const continuous=steps.length&&clock>=strideEnd&&clock-strideEnd<=BATTLE_STEP+1e-8;
    u.passing=false;u.stepAt=continuous?strideEnd:clock;u.stepDuration=state.stepTime;`);
  update('u.sx=u.x;u.sy=u.y;u.x=next.x;u.y=next.y;u.nextMoveAt=clock+u.stepDuration;',
         'u.sx=u.x;u.sy=u.y;u.x=next.x;u.y=next.y;u.nextMoveAt=u.stepAt+u.stepDuration;');
  update('u.locomotion={at:clock,entry:false,exit:false,index:steps.length};',
         'u.locomotion={at:u.stepAt,entry:false,exit:false,index:steps.length};');
  return body;
}
