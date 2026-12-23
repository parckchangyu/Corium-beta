import {cp,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const navigation=[
  ['stages','menuStages','작전 선택','OPERATIONS','mission'],
  ['training','menuTraining','훈련','TRAINING','guard'],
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

// Reuse the shader's palette and ID mapping without importing the 3D loader
// or its dependencies on the login, collection or formation screens.
export function rankSource(loader,script){
  const palette=loader.match(/const trim=Object\.freeze\(\{[\s\S]*?\}\);\s*export function insignia\(id\)\{[^}]+\}/)?.[0];
  if(!palette||palette.match(/0x[0-9a-f]{6}\b/gi)?.length!==80)throw Error('Missing equipment enamel for the 80 elites');
  return replace(script,'/* equipment enamel */',palette.replace('export function','function'));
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
  const loader=await readFile(join(root,'assets/three/elite-glb-loader-v1.js'),'utf8');
  const regalia=rankSource(loader,await local('regalia.js'));
  await patch('territos/v17/tactics.js',s=>regalia+'\n'+replace(s,
    'src="${tokenUrl(u)}"></span>', 'src="${tokenUrl(u)}">${RankInsignia.pin(u.id,u.promoted)}</span>'));
  await cp(new URL('./art/',import.meta.url),join(root,'territos/v17/hq/art'),{recursive:true});
  await cp(new URL('./supply-crate.webp',import.meta.url),join(root,'territos/v17/hq/supply-crate.webp'));
  await patch('territos/v17/reward-ui.js',s=>{
    s=replace(s,'const picture=id=>`<img alt="" src="${PortraitArt.url(id)}">`;',
      'const picture=id=>RankInsignia.portrait(id,`<img alt="" src="${PortraitArt.url(id)}">`);');
    return replace(s,"card?.querySelector('summary')","card?.querySelector('[data-pack]')");
  });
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
    s=replace(s,'${portrait}${leader?', '${RankInsignia.portrait(u.id,portrait)}${leader?');
    s=replace(s,'<img src="${PortraitArt.url(id)}" alt="">${badge}', '${RankInsignia.portrait(id,`<img src="${PortraitArt.url(id)}" alt="">`)}${badge}');
    s=replace(s,'게임 시작<i class="endSlashes">','${Expedition.nav[0][2]}<i class="endSlashes">');
    s=replace(s,'새로 발견된 행성, 테리토스<br>보랏빛 코리움 광맥을 향해 네 세력의 캐리어가 집결한다',
      '관측 이래 최초로 억 단위의 코리움이 발견됐다<br>테리토스의 해안에서 네 세력의 전쟁이 시작된다');
    s=replace(s,'function homeScreen(){\n  const zone=sectorFor(stage);','function homeScreen(){');
    s=replace(s,/\n    <button class="orbitalPin"[^\n]*?<\/button>/,'');
    s=replace(s,"$('homeStart').onclick=$('planetMission').onclick=","$('homeStart').onclick=");
    s=replace(s,'<section class="heroWords">','<section class="heroWords"><div class="homeCopy">');
    s=replace(s,'</p><button class="primary launchMain"','</p></div><div class="homeActions"><button class="primary launchMain"');
    s=replace(s,".join('')}</div></section>`;\n  $('homeStart')",".join('')}</div></div></section>`;\n  $('homeStart')");
    s=replace(s,'${s.rule}</span>','${descriptionLines(s.rule)}</span>');
    s=replace(s,'<p class="reportNote">${note}</p>','<p class="reportNote">${descriptionLines(note)}</p>');
    return s.replaceAll('덱 빌딩','스쿼드 편성').replaceAll('보급소','보급고').replaceAll('아카이브에 작전 기록이 추가됐습니다','작전 기록이 저장됐습니다');
  });
  await patch('territos/v17/skill-book.js',s=>replace(s,'<h2>스킬</h2>','<h2>스킬 교본</h2>'));
  await patch('territos/v17/expedition.js',s=>{
    const avatar='<img loading="lazy" decoding="async" src="${PortraitArt.url(u.id)}" alt="">';
    s=replace(s,avatar,'${RankInsignia.portrait(u.id,`'+avatar+'`)}');
    s=replace(s,/  const nav=\[[\s\S]*?\];/,'  const nav='+JSON.stringify(navigation)+';');
    s=replace(s,/prologue:'[^']*'/,"prologue:book.prologue.map(descriptionLines).join('</p><p>')");
    s=replace(s,"timeline:['테리토스 발견','각 원정대의 테리토스 진입']",
      "timeline:['네 세력의 테리토스 동시 발견','원정 함대 출항','테리토스 도착','해안부두 첫 교전']");
    s=replace(s,"    const house=houses[current.id];","    const house=houses[current.id],file=book.factions.find(f=>f.id===current.id);");
    s=replace(s,'<p>${house.line1} <span>${house.line2}</span></p>',`<p>\${descriptionLines(file.slogan)}</p>
          <div class="briefingLine"><strong>\${descriptionLines(file.belief)}</strong><span class="readPrompt">세력 기록 ›</span><button type="button" class="readFaction" aria-label="\${current.n} 세력 기록 열기" aria-haspopup="dialog"></button></div>`);
    s=replace(s,"    pane.querySelectorAll('[data-house-tab]')",`    pane.querySelector('.readFaction').onclick=()=>readFaction(current.id);
    pane.querySelectorAll('[data-house-tab]')`);
    return replace(s,'const Expedition=(()=>{',`const Expedition=(()=>{
  const book=${JSON.stringify(book)},artRevision=${JSON.stringify(version)};
${reader}
`);
  });
}
