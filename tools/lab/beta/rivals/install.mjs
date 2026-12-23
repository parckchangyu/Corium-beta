import {readFile} from 'node:fs/promises';

const part=name=>readFile(new URL(name,import.meta.url),'utf8');
export async function installRivals(patch,one){
  const [record,director,desk,css]=await Promise.all(['record.js','director.js','desk.js','rivals.css'].map(part));
  await patch('territos/v17/rewards.js',s=>{
    s=one(s,'    if(old.version===version&&old.medals){',
      '    if(old.rivals)b.rivals=RivalRecord.clean(old.rivals,b.attempts);\n    if(old.version===version&&old.medals){');
    s=one(s,'    const prior=level(b.xp).lv;',
      '    RivalRecord.earn(d,a);\n    const prior=level(b.xp).lv;');
    return record+'\n'+s;
  });
  await patch('territos/commander.js',s=>{
    s=one(s,'  globalThis.CoriumRecovery?.saveRound(state);',
      '  if(scenario.encounter)state.encounter=scenario.encounter;\n  globalThis.CoriumRecovery?.saveRound(state);');
    return one(s,'cachePending(attempt);',
      'if(match.encounter&&!attempt.fragmentsOnly)attempt.engagement=RivalRecord.snapshot(match);\n  cachePending(attempt);');
  });
  await patch('territos/v17/shell.js',s=>{
    const start=s.indexOf('    const pool=FactionRegistry.roster(enemy),opposition=[];');
    const end=s.indexOf('    const previous=state;',start);
    if(start<0||end<=start)throw Error('AI formation anchors changed');
    s=one(s,s.slice(start,end),'    const opposition=RivalDirector.formation(enemy,rival.picks[0]);\n');
    s=one(s,"  start({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true});",
      "  RivalDirector.begin({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true});");
    s=one(s,"    start({mode:'campaign',rival,arenaLayout:layout,teams:[f,enemy],enemyDeck:opposition});",
      "    RivalDirector.begin({mode:'campaign',rival,arenaLayout:layout,teams:[f,enemy],enemyDeck:opposition});");
    s=one(s,'  MissionHonors.bindPrep(dialog);',
      '  MissionHonors.bindPrep(dialog);\n  RivalDesk.chip(dialog,dialog.dataset.region);');
    s=one(s,"    $('go').textContent='AI 대전 시작';",
      "    RivalDesk.chip(pane,zone.terrain);\n    $('go').textContent='AI 대전 시작';");
    s=one(s,'  MissionHonors.bindResult(pane,state);',
      '  MissionHonors.bindResult(pane,state);\n  RivalDesk.report(pane,state,away);');
    s=one(s,"const title=tie?'무승부':duel?", "const title=tie?'무승부':duel||match.rival?");
    s=one(s,'승리 +110 XP　◇32　·　무승부 +55 XP　·　패배 +35 XP',
      '승 +110 XP ◇32　·　무 +55 XP　·　패 +35 XP');
    s=one(s,'승리하면 출격한 캡틴의 전용 조각을 1개 받습니다<br>패배·무승부는 4라운드부터 지급합니다',
      '출격한 캡틴으로 승리 시 조각 +1<br>패배·무승부는 4라운드부터 지급합니다');
    s=one(s,`  if($('againAI'))$('againAI').onclick=()=>{arenaOpen=true;showMenu('stages');launchArena()};`,
      `  if($('againAI')){
    const match=state,button=$('againAI');
    if(RivalDirector.canRepeat(match))button.textContent='재대결';
    button.onclick=()=>{
      if(match!==state||menu!=='result')return;
      if(RivalDirector.canRepeat(match))RivalDirector.repeat(match);
      else {arenaOpen=true;showMenu('stages');launchArena()}
    };
  }`);
    return director+'\n'+desk+'\n'+s;
  });
  await patch('territos/v17/feedback.js',s=>one(s,
    "(state.rival?'AI 대전　':'')+zone.name",
    "(state.rival?'AI · '+RivalDirector.title(state.teams[1],state.rival.picks[0])+'　':'')+zone.name"));
  await patch('beta-portal.css',s=>s+'\n'+css);
}
