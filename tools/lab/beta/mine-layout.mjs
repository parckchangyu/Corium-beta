// Apply to both BETA and its study worker before packaging. The authored
// deposits and terrain stay in world space, including after a carrier moves.
export async function installMineLayout(read,write){
  const file='territos/battle-v15.js';
  let source=await read(file);
  function replace(before,after){
    if(source.split(before).length!==2)throw Error('Mine layout anchor: '+before.slice(0,64));
    source=source.replace(before,()=>after);
  }
  replace('state.mineFaces=mineWorkTiles(state.mines,stage);',
    'state.mineFaces=mineWorkTiles(state.mines,stage,state.site[0]);');
  replace(`// Fixed world directions, independent of the camera, carrier berth and player.
// Each entry specifies the large mine's axis and the two small mine faces.
function mineWorkTiles(mines,stageId){`,
    `// The opening axis sets the work tiles once. Swapping seats or moving
// a carrier never rotates the deposits, terrain or established work tiles.
function mineWorkTiles(mines,stageId,openingSite=0){`);
  replace(`  return mines.map(([x,y],i)=>{
    const dirs=i===0?(pattern[0]==='H'?'WE':'NS'):pattern[i];`,
    `  // Run the work tiles across the opening axis in the central contests
  // and in Grove 2 and Basin 2, where the former second route was 6–8 steps.
  const mission=missionNumber(stageId);
  const cross=mission===3||mission===4||stageId===12||stageId===17;
  const center=cross?(openingSite%2?'NS':'WE'):(pattern[0]==='H'?'WE':'NS');
  return mines.map(([x,y],i)=>{
    const dirs=i===0?center:
      openingSite%2?(x<4?'W':'E'):(y<4?'N':'S');`);
  // Preserve reservations and the 3+3 allocation. When a new group
  // leaves the carrier, prefer the face with the shortest return to any
  // of its four berths. Ties and field reroutes use the trooper's position.
  replace(`  const nearer=a.distance<=b.distance?a:b;
  if(a.assigned===b.assigned)return (current||nearer).p;`,
    `  if(a.assigned===b.assigned){
    if(current)return current.p;
    if(inHomeBerth(t)){
      const site=state.site[t.side],dock=oreDistance('dock'+site,border(site));
      if(dock[a.key]!==dock[b.key])return dock[a.key]<dock[b.key]?a.p:b.p;
    }
    return a.distance<=b.distance?a.p:b.p;
  }`);
  // A three-person opening used to skip the highest of four dock cells.
  // Orient the spawn cycle from the end adjacent to a small work tile.
  replace('  const serial=state.spawns[side]++,tile=berths[serial%berths.length];',
    `  const smallFaces=state.mineFaces?.slice(1).flat()||[];
  const approach=p=>Math.min(...smallFaces.map(face=>dist(p,face)));
  if(approach(berths[0])>approach(berths.at(-1)))berths.reverse();
  const serial=state.spawns[side]++,tile=berths[serial%berths.length];`);
  await write(file,source);

  // Keep mine and dock positions fixed. Move only the cover that blocks
  // a work tile or forces a long detour in the grove and basin.
  const season='territos/v17/season.js';
  source=await read(season);
  replace('[[2,3],[4,2],[4,5],[5,4],[1,5]]','[[2,2],[4,1],[4,5],[5,4],[1,4]]');
  replace('[[1,2],[1,3],[2,5],[5,2],[6,4],[6,5]]','[[1,2],[1,3],[2,5],[5,1],[6,4],[6,5]]');
  replace('[[2,4],[5,3]]','[[2,5],[5,2]]');
  replace('[[1,2],[2,3],[3,5],[4,3],[5,5],[6,5]]','[[1,2],[1,3],[2,5],[4,2],[5,5],[6,5]]');
  replace('[[3,2],[2,4],[3,5],[5,3],[6,2]]','[[3,2],[2,5],[4,5],[6,3],[6,2]]');
  replace('[[1,2],[2,2],[2,4],[4,1],[4,5],[5,6],[6,3]]','[[1,2],[2,2],[2,4],[4,1],[4,6],[5,6],[6,3]]');
  await write(season,source);
}
