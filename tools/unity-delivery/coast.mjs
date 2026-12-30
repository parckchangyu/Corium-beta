// Quay cover is the opening formation minus destroyed rocks. Never restore
// destroyed cells. Keep skill walls separate from the terrain registry.
function coastCover(){
  const n=state.stageId,env=state.environment;
  if(!env||!(n>=1&&n<=5)||state.matchMode==='tutorial')return;
  const start=seasonMap(n).obstacles;
  const laid=([x,y])=>start.some(([a,b])=>a===x&&b===y);
  const tiles=state.obstacles.filter(laid);
  const rocks=env.rocks.filter(r=>r.at==null&&r.hp>0&&tiles.some(([x,y])=>r.x===x&&r.y===y));
  const kept=tiles.filter(([x,y])=>rocks.some(r=>r.x===x&&r.y===y));
  // A resumed board can carry a stale regional cue from a previous map.
  env.cues=env.cues.filter(e=>e.type!=='fall');
  env.kind='none';
  if(kept.length===state.obstacles.length&&rocks.length===env.rocks.length)return;
  state.obstacles=kept;env.rocks=rocks;env.revision++;
  orePaths.delete(state);
}
export function lockCoast(s){
  if(s.includes('function coastCover(){'))return s;
  function put(from,to){
    if(s.split(from).length!==2)throw Error('Unrecognized regional program '+from);
    s=s.replace(from,()=>to);
  }
  put('const RegionEnvironment=(()=>{',coastCover.toString()+'\nconst RegionEnvironment=(()=>{');
  put('  function begin(){\n    const env=state.environment,r=state.round;',
    '  function begin(){\n    coastCover();\n    const env=state.environment,r=state.round;');
  put('  function drop(env){',`  function drop(env){
    if(!(state.stageId>=6&&state.stageId<=10)||env.kind!=='rockfall')return false;`);
  return s;
}
