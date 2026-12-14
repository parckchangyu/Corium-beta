import {cp,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const navigation=[
  ['stages','menuStages','작전 선택','OPERATIONS','mission'],
  ['archive','menuArchive','전술 교범','FIELD MANUAL','route'],
  ['deck','menuDeck','스쿼드 편성','FORMATION','deck'],
  ['elites','menuElites','세력 본부','HEADQUARTERS','scan'],
  ['skills','menuSkills','스킬 교본','SKILLS','spark'],
  ['shop','menuShop','보급고','SUPPLY','crate'],
  ['settings','menuSettings','설정','SETTINGS','settings']
];
const local=name=>readFile(new URL(name,import.meta.url),'utf8');
function replace(source,from,to){
  const next=source.replace(from,()=>to);
  if(next===source)throw Error('Missing headquarters anchor '+String(from).slice(0,80));
  return next;
}

// Adapt the fully staged BETA, keeping the release source, route IDs, save keys
// and dossier/skill callbacks unchanged. Ship the prose with the menu script.
// Only the selected scene makes an image request.
export async function installHeadquarters(root,version){
  const patch=async(file,fn)=>{
    const path=join(root,file);
    await writeFile(path,fn(await readFile(path,'utf8')));
  };
  const book=JSON.parse(await local('season1.ko.json'));
  const reader=await local('reader.js');
  const css=await local('headquarters.css');
  await cp(new URL('./art/',import.meta.url),join(root,'territos/v17/hq/art'),{recursive:true});
  await patch('beta-portal.css',s=>s+'\n'+css);
  await patch('index.html',s=>{
    const tabs=navigation.map(([,id,name,,icon])=>`<button id="${id}"><i data-icon="${icon}"></i>${name}</button>`).join('');
    s=replace(s,/<button id="menuStages">.*?<\/nav>/,tabs+'</nav>');
    s=replace(s,'<span class="balance">','<span class="balance" title="골드"><span class="hqGoldLabel">골드</span>');
    return replace(s,'<button id="mainAudio"',`<div id="commanderProgress">
      <span><b id="commanderLv"></b><span id="commanderXP"></span></span>
      <progress id="commanderBar" aria-label="지휘관 경험치"></progress>
    </div><button id="mainAudio"`);
  });
  await patch('territos/v17/shell.js',s=>{
    s=replace(s,'게임 시작<i class="endSlashes">','${Expedition.nav[0][2]}<i class="endSlashes">');
    s=replace(s,'새로 발견된 행성, 테리토스<br>보랏빛 코리움 광맥을 향해 네 세력의 캐리어가 집결한다',
      '관측 이래 최초로 억 단위의 코리움이 발견됐다.<br>테리토스의 해안에서 네 세력의 전쟁이 시작된다.');
    return s.replaceAll('덱 빌딩','스쿼드 편성').replaceAll('보급소','보급고').replaceAll('아카이브에','전술 교범에');
  });
  await patch('territos/v17/skill-book.js',s=>replace(s,'<h2>스킬</h2>','<h2>스킬 교본</h2>'));
  await patch('territos/v17/expedition.js',s=>{
    s=replace(s,/  const nav=\[[\s\S]*?\];/,'  const nav='+JSON.stringify(navigation)+';');
    s=replace(s,/prologue:'[^']*'/,"prologue:book.prologue.join('</p><p>')");
    s=replace(s,"timeline:['테리토스 발견','각 원정대의 테리토스 진입']",
      "timeline:['네 세력의 테리토스 동시 발견','원정 함대 출항','테리토스 도착','해안부두 첫 교전']");
    s=replace(s,"archiveTab='chronicles'","archiveTab='rules'");
    s=replace(s,'ARCHIVE &nbsp;/&nbsp; TERRITOS</div><h2>아카이브</h2>','FIELD MANUAL &nbsp;/&nbsp; TERRITOS</div><h2>전술 교범</h2>');
    s=replace(s,"['rules','룰북']","['rules','게임 규칙']");
    s=replace(s,"['factions','세력 기록'],","");
    s=replace(s,/    if\(archiveTab==='universe'\)[\s\S]*?(?=    if\(archiveTab==='timeline'\))/,`    if(archiveTab==='universe'){
      body.innerHTML='<h3>테리토스와 코리움</h3><p>'+s.prologue+'</p><h3>탐사 지역</h3><p>'+s.chapters.map(c=>c.title).join(' · ')+'</p>'+
        '<div class="expActions">'+factions.map(f=>'<button data-file="'+f.id+'">'+f.n+' 기록</button>').join('')+'</div>';
      body.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>readFaction(b.dataset.file));
      return;
    }
`);
    s=replace(s,'elites,archive,collectionFor',`elites,archive(){archiveTab='rules';archive()},collectionFor`);
    s=replace(s,"    const house=houses[current.id];","    const house=houses[current.id],file=book.factions.find(f=>f.id===current.id);");
    s=replace(s,'<p>${house.line1} <span>${house.line2}</span></p>',`<p>\${file.slogan}</p>
          <div class="briefingLine"><strong>\${file.belief}</strong><span class="readPrompt">세력 기록 ›</span><button type="button" class="readFaction" aria-label="\${current.n} 세력 기록 열기" aria-haspopup="dialog"></button></div>`);
    s=replace(s,"    pane.querySelectorAll('[data-house-tab]')",`    pane.querySelector('.readFaction').onclick=()=>readFaction(current.id);
    pane.querySelectorAll('[data-house-tab]')`);
    return replace(s,'const Expedition=(()=>{',`const Expedition=(()=>{
  const book=${JSON.stringify(book)},artRevision=${JSON.stringify(version)};
${reader}
`);
  });
}
