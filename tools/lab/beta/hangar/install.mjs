import {readFile} from 'node:fs/promises';

const source=file=>readFile(new URL(file,import.meta.url),'utf8');

export async function installHangar(patch,one){
  const [rules,ui,style]=await Promise.all(['rules.js','hangar.js','hangar.css'].map(source));
  await patch('territos/v17/rewards.js',s=>one(s,'    const seats=(ids,f)=>{',`    // Optional identity for owned squads only. The token is cosmetic.
    for(const f of factions)for(const n of [1,2,3]){
      const k=f+'|'+n, row=old.hangar?.[k];
      if(!row)continue;
      const name=typeof row.name==='string'&&/^[가-힣A-Za-z0-9 _-]{1,10}$/.test(row.name)?row.name.trim():'';
      const token=data.owned[f].includes(row.token)?row.token:null;
      if(name||token)(b.hangar??={})[k]={name,token};
    }
    const seats=(ids,f)=>{`));
  const seats=await source('seats.js');
  await patch('territos/commander.js',s=>{
    s=one(s,'function selectSquadCaptain(id){',seats+'\nfunction selectSquadCaptain(id){');
    s=one(s,`  const next=deck.slice();
  [next[0],next[seat]]=[next[seat],next[0]];`,'  const next=BoardingSeats.promote(deck,id);');
    return one(s,'commitManualSquad(aboard?deck.filter(x=>x!==id):[...deck,id])','commitManualSquad(BoardingSeats.edit(deck,id))');
  });
  await patch('territos/v17/shell.js',s=>{
    // Only nameless slots use these defaults. Keep saved names and slot IDs.
    s=one(s,"const squadNames=['알파','베타','시에라']","const squadNames=['알파','베타','오메가']");
    s=one(s,'const seats=Array.from({length:DECK_SIZE},(_,i)=>deck[i]?tile(unitById(deck[i]),true):',
      `const bench=pool.filter(u=>owned.includes(u.id)&&!deck.includes(u.id));
  const seats=BoardingSeats.row(deck).map((id,i)=>id?tile(unitById(id),true):`);
    s=one(s,"pool.filter(u=>!deck.includes(u.id)).map(u=>tile(u,false)).join('')",
      `bench.length?bench.map(u=>tile(u,false)).join(''):'<span class="emptyBench">대기 없음</span>'`);
    s=one(s,'const formationPicker =',rules+'\n'+ui+'\nconst formationPicker =');
    s=one(s,'${Expedition.formationSummary()}', '${Hangar.line(Expedition.formationSummary())}');
    s=one(s,"$('autoFill').onclick=previewSquad;","$('autoFill').onclick=previewSquad;\n  Hangar.bind();");
    s=one(s,"'교체할 대원을 내린 후 '+u.name+'의 ＋를 누르세요'","u.name+'의 ⇄를 눌러 교체하세요'");
    s=one(s,'const current = faction === prefFaction && slot === activePreset;',
      'const current = faction === prefFaction && slot === activePreset;\n      const label=Hangar.label(faction,slot);');
    s=one(s,'${squadNames[slot-1]} 스쿼드,','${label} 스쿼드,');
    s=one(s,'<strong>${squadNames[slot-1]}</strong>','<strong title="${label}">${label}</strong>');
    s=one(s,'${squadNames[activePreset-1]} 스쿼드','${Hangar.label()} 스쿼드');
    s=one(s,"+squadNames[activePreset-1]+' 스쿼드 · '","+Hangar.label()+' 스쿼드 · '");
    s=one(s,'${squadNames[n-1]} 스쿼드" title="${squadNames[n-1]}"','${Hangar.label(prefFaction,n)} 스쿼드" title="${Hangar.label(prefFaction,n)}"');
    s=one(s,"$('factionPortraits').innerHTML=deck.slice(0,3).map(id=>","$('factionPortraits').innerHTML=Hangar.portraits().map(id=>");
    return s;
  });
  await patch('beta-portal.css',s=>s+'\n'+style);
}
