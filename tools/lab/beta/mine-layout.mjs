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
    `// Lock the two small work tiles to the opening axis once per match.
// Reversing seats preserves the whole board. The center keeps its authored axis.
function mineWorkTiles(mines,stageId,openingSite=0){`);
  replace(`    const dirs=i===0?(pattern[0]==='H'?'WE':'NS'):pattern[i];`,
    `    const dirs=i===0?(pattern[0]==='H'?'WE':'NS'):
      openingSite%2?(x<4?'W':'E'):(y<4?'N':'S');`);
  // A three-person opening used to skip the highest of four dock cells.
  // Orient the spawn cycle from the end adjacent to a small work tile.
  replace('  const serial=state.spawns[side]++,tile=berths[serial%berths.length];',
    `  const smallFaces=state.mineFaces?.slice(1).flat()||[];
  const approach=p=>Math.min(...smallFaces.map(face=>dist(p,face)));
  if(approach(berths[0])>approach(berths.at(-1)))berths.reverse();
  const serial=state.spawns[side]++,tile=berths[serial%berths.length];`);
  await write(file,source);
}
