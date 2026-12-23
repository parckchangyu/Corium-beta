import {readFile} from 'node:fs/promises';

// Install after the campaign, supply and tutorial adapters. Keep drills and
// historical simulation snapshots independent of new-player distributions.
export async function installProgressionUpgrade(patch,one){
  const [recruitment,player,css,medals,medalCSS]=await Promise.all(['recruitment.js','player.js','progression.css','medals.js','medals.css']
    .map(file=>readFile(new URL('progression/'+file,import.meta.url),'utf8')));
  await patch('territos/v17/season.js',s=>one(s,'const SeasonRoutes=TrainingRoutes;','const SeasonRoutes=FieldRoutes;'));
  await patch('beta-portal.js',s=>s.replaceAll('SQUAD_STARTERS','TrainingStarters'));
  await patch('territos/commander.js',s=>{
    // Freeze the objective in the same pending transaction as the victory.
    // Recovery must not look at a later match or a new profile's stats.
    s=one(s,'  match.settling=true;cachePending(attempt);',
      '  if(match.missionStats)attempt.objectiveMet=MissionHonors.qualified(match);\n  match.settling=true;cachePending(attempt);');
    s=one(s,'const Supply={',recruitment+'\nconst Supply={');
    s=one(s,'  return results;\n}\nasync function packOffer',
      '  if(!practice)Recruitment.count(data,pool,quantity);\n  return results;\n}\nasync function packOffer');
    return one(s,'state.attempt=Object.freeze({id:receiptId(),profile:activeProfile,',
      'state.attempt=Object.freeze({id:receiptId(),profile:activeProfile,leader:deck[0],');
  });
  await patch('territos/v17/shell.js',s=>{
    s=one(s,'<h3>${name}</h3><small>${material} · ${units.length}명</small>',
      '<h3>${name}</h3><small>${material} · ${units.length}명</small>${ExpeditionProgress.supplyInfo(id,units)}');
    s=one(s,"  const track=pane.querySelector('.packs');",
      "  pane.querySelectorAll('[data-pool]').forEach(b=>b.onclick=()=>ExpeditionProgress.openPool(b.dataset.pool));\n  const track=pane.querySelector('.packs');");
    s=one(s,"(r.members.length?RewardUI.memberRows(r.members,state.teams[0]):'')+'</div>';",
      "(r.members.length?RewardUI.memberRows(r.members,state.teams[0]):'')+ExpeditionProgress.summary(r)+'</div>';");
    s=one(s,'  roster(0);','  roster(0);ExpeditionProgress.bindReport(pane);\n  MissionHonors.bindResult(pane,state);');
    return medals+'\n'+player+'\n'+s;
  });
  await patch('beta-portal.css',s=>s+'\n'+css+'\n'+medalCSS);
}
