import {readFileSync} from 'node:fs';
const src=name=>readFileSync(new URL(name,import.meta.url),'utf8');
function at(s,from,to){
  if(s.split(from).length!==2)throw new Error('Season 250 anchor changed: '+from);
  return s.replace(from,()=>to);
}
export async function installSeason250(read,write){
  const menu='territos/v17/shell.js',cmd='territos/commander.js',portal='beta-portal.js';
  let shell=read(menu),driver=read(cmd),friend=read(portal);
  // Keep the public no-argument entry and the LAB extraction boundary intact.
  shell=at(shell,'function launchCampaign(){',
    `function launchCampaign(){
  const retry=menu==='result'&&state?.stageId===stage&&RivalDirector.current(state);
  return launchScheduledCampaign(retry?CoriumLog250.weeklyKeys(state):undefined);
}
function launchScheduledCampaign(keys){`);
  const begin="RivalDirector.begin({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true});";
  shell=at(shell,begin,begin.slice(0,-2)+',keys);');
  shell=at(shell,'stageControls(true);Expedition.bindModes();','stageControls(true);Expedition.bindModes();SeasonDesk.mark();');
  shell=at(shell,'  MissionHonors.bindPrep(dialog);','  MissionHonors.bindPrep(dialog);\n  SeasonDesk.intel(dialog,stage);');
  shell=at(shell,"  $('homeFooter').querySelector('.ticks').innerHTML=",
    "  SeasonDesk.mount();\n  $('homeFooter').querySelector('.ticks').innerHTML=");
  // The compact observation travels only with the private pending retry. The
  // campaign reward ledger does not accept it as input or put it on the profile.
  driver=at(driver,'  cachePending(attempt);',
    '  const log250=globalThis.CoriumLog250?.snapshot(match,attempt);\n  cachePending(log250?{...attempt,log250}:attempt);');
  driver=at(driver,'if(receipt){match.receipt=receipt;cachePending(attempt,true)}',
    'if(receipt){match.receipt=receipt;cachePending(attempt,true);globalThis.CoriumLog250?.record(attempt,receipt,log250)}');
  driver=at(driver,'    if(await payAttempt(attempt))cachePending(attempt,true);',
    '    const {log250,...resume}=attempt,receipt=await payAttempt(resume);\n    if(receipt){cachePending(attempt,true);globalThis.CoriumLog250?.record(resume,receipt,log250)}');
  friend=at(friend,"    const waiting=FriendLink.waiting();\n    panel.querySelector('.flVote').textContent=!r?.votes?'재대결 종료':waiting?'재연결 중':\n      mine?'상대 수락 대기 중':other?'상대가 요청했어요':'같은 편성 · 양쪽 수락 시 시작';",
    "    const waiting=FriendLink.waiting(),away=r?.connected?.[1-r.seat]===false;\n"+
    "    const note=panel.querySelector('.flVote');\n"+
    "    note.textContent=!r?.votes?'재대결 종료':waiting?'재연결 중':away?'상대 재접속 대기 중':\n"+
    "      mine&&other?'양쪽 수락 · 전장 준비 중':mine?'내가 수락 · 상대 대기 중':other?'상대 요청 도착 · 같은 편성으로 시작':'같은 편성 · 양쪽 수락 시 시작';\n"+
    "    note.dataset.accepted=String(Number(!!mine)+Number(!!other));\n"+
    "    button.setAttribute('aria-pressed',String(!!mine));");
  friend=at(friend,"    button.disabled=waiting;\n    button.textContent=mine?",
    "    button.disabled=waiting||away&&!mine||!!(mine&&other);\n    button.textContent=mine?");
  friend=at(friend,"        finally{button.disabled=false}\n      };\n      dialog.querySelector('footer').append(button);",
    "        finally{button.disabled=false;if(dialog===panel&&button.hasAttribute('data-rematch'))updateResult()}\n      };\n      dialog.querySelector('footer').append(button);");
  write(menu,src('desk.js')+'\n'+shell);
  // The commander can recover pending receipts before the menu script loads.
  write(cmd,src('ledger.js')+'\n'+driver);
  write(portal,friend);
  write('beta-portal.css',read('beta-portal.css')+'\n'+src('desk.css'));
}
