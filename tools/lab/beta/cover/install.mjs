// Extra cover comes in half-turn pairs, fixed in board space.
// Keep the introductory field and already dense lanes intact.
export const pairs={
  2:[[6,1],[1,6]],3:[[6,1],[1,6]],4:[[6,1],[1,6]],5:[[2,3],[5,4]],
  6:[[5,1],[2,6]],7:[[2,1],[5,6]],8:[[6,1],[1,6]],9:[[1,1],[6,6]],
  10:[[5,1],[2,6]],11:[[6,1],[1,6]],16:[[6,2],[1,5]],20:[[6,1],[1,6]]
};
export async function installCover(patch,one){
  const terrain=s=>{
    const start='function seasonMap(n){';
    s=one(s,start,'const coverPairs='+JSON.stringify(pairs)+';\n'+start);
    s=one(s,'obstacles:stageObstacles[n-1].map(p=>p.slice())',
      'obstacles:[...stageObstacles[n-1],...(coverPairs[n]||[])].map(p=>p.slice())');
    return one(s,'rockfall:{period:3,count:1,hits:3,max:7}','rockfall:{period:3,count:1,hits:1,max:7}');
  };
  // A carried-over study preset must not resurrect the old three-hit rocks.
  const durability=s=>one(s,'const durability=economy.environment?.rockfall?.hits??regionRules.rockfall.hits;',
    "const durability=1;\n    if(kind==='rockfall')rules.hits=durability;");
  await patch('territos/v17/season.js',terrain);
  await patch('territos/v17/environment.js',durability);
  await patch('campaign-study.js',s=>durability(terrain(s)));
}
