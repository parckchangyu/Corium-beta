// The 5×5 book runs resolveTile and orderedStrike from the live combat engine.
// Place a rock and an enemy in the lane, so a straight shot cannot reach the rear unit.
export async function installSniperBook(patch,one){
  await patch('territos/v17/skill-catalog.js',s=>{
    s=one(s,"'화력','제어'","'화력','저격','제어'");
    return one(s,'    suppression:[',`    ricochet:['Ignore Cover','공격','앞줄에 가려진 적 지원병을 노리세요'],
    suppression:[`);
  });
  await patch('territos/v17/shell.js',s=>one(s,'function icon(key){',`symbols['skill-ricochet']='<path d="M2 15C3 2 19 2 21 15m-5-3 5 3 1-5M8 20v-7h7v7z"/>';
function icon(key){`));
  // Keep all six role passives together on phones without narrowing the other groups.
  await patch('territos/v17/command.css',s=>s+`
@media(max-width:980px){.skillGroup[aria-label="병과"] .skillGroupCards{grid-template-columns:repeat(6,1fr)}}
@media(max-width:799px){.skillGroup[aria-label="병과"] .skillGroupCards{grid-template-columns:repeat(3,1fr)}}
`);
  await patch('territos/v17/skill-demo.js',s=>{
    s=one(s,'pursuit splash suppression','pursuit splash ricochet suppression');
    const spawn="      if(!['succession','aid','medic','workshop','root','resonance','cooperation'].includes(t)){";
    s=one(s,spawn,`      if(t==='ricochet'){
        state.obstacles.push([3,5]);
        foe(4,5);
        target=enemy=foe(5,5,'U17');
        actor.order={kind:'attack',to:tilePosition(enemy),occupied:true};
      }else `+spawn.trimStart());
    s=one(s,"if(t==='suppression'){\n      const hits=[];","if(t==='suppression'||t==='ricochet'){\n      const hits=[];");
    s=one(s,"      if(t==='plunder')return",`      if(t==='ricochet')return spec.name+' · 적 지원병에게 피해 '+number(enemy.initialHP-hp(enemy));
      if(t==='plunder')return`);
    return one(s,"send('playing',type()==='succession'?",`send('playing',type()==='ricochet'?'장애물과 앞줄 너머의 지원병을 조준':
      type()==='succession'?`);
  });
}
