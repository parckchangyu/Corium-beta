// Extend the final version of each menu. No account writes or new runtime scripts.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {rankMark,rankLabel,rankOrder,stageFragment,castChoice,arrivalPanel} from './presentation.mjs';

export async function installCollection180(output){
  const stage=new Map();
  async function edit(path,patches){
    const file=join(output,path);
    let text=await readFile(file,'utf8');
    for(const [anchor,replacement] of patches){
      const start=text.indexOf(anchor);
      if(start===-1||text.indexOf(anchor,start+1)!==-1)
        throw new Error('collection180: missing or ambiguous '+path+' '+anchor.slice(0,70));
      text=text.replace(anchor,()=>replacement);
    }
    stage.set(file,text);
  }
  await edit('territos/v17/expedition.js',[
    ['  function list(){',[rankMark,rankLabel,rankOrder,stageFragment,'  function list(){'].join('\n')],
    ["pool.sort((a,b)=>(filters.sort==='cost'?", "pool.sort((a,b)=>(filters.sort==='growth'?rankOrder(a,b):filters.sort==='cost'?"],
    ["['level','레벨순']","['rarity','희귀도순'],['fragments','조각순'],['growth','승급 가능순']"],
    ["filters.sort==='level'?growth(b).level-growth(a).level:",
      "filters.sort==='rarity'?rankOrder(a,b,'rank'):filters.sort==='fragments'?rankOrder(a,b,'fragments'):"],
    ['레벨 ${growth(u).level}, ', '${owned(u)?rankLabel(u)+", ":""}'],
    ['${ownershipMark(u)}</button>', '${ownershipMark(u)}${rankMark(u,filters.sort)}</button>'],
    ['이름, 코드, 병과, 스킬 검색','이름, 코드, 병과, 스킬, 희귀도 검색'],
    ['이름 · 코드 · 스킬','이름 · 스킬 · 희귀도'],
    ['const results=exact?[exact]:SkillCatalog.searchUnits(roster,filters.query);',
      `const rank=EliteGrowth.ranks.indexOf(filters.query.trim());
    const results=exact?[exact]:rank<0?SkillCatalog.searchUnits(roster,filters.query):
      roster.filter(u=>owned(u)&&growthAdapter.status(u).rank===rank);`],
    ['<p>조건에 맞는 엘리트가 없습니다</p>', '<div class="clearSearch">조건에 맞는 엘리트가 없어요 <button type="button" data-reset-house>조건 해제</button></div>'],
    ["$('collectionList').onclick=e=>{const button=", `$('collectionList').onclick=e=>{
      if(e.target.closest('[data-reset-house]')){
        Object.assign(filters,{query:'',role:'',owned:false});
        $('eliteRole').value=$('eliteQuery').value='';$('ownedOnly').checked=false;
        list();$('eliteQuery').focus({preventScroll:true});return;
      }
      const button=`],
    ['<span>조각 경험치</span>', '<span data-fragment-label>전용 조각</span>'],
    ["    const up=$('levelUp'),name=", "    stageFragment(g,pane,owned(u));\n    const up=$('levelUp'),name="],
    ['<div class="eliteModelStage" data-model-stage>', '<div class="eliteModelStage" data-model-stage>${g.promoted?\'<span class="rankSeal">승급</span>\':\'\'}'],
    ['<h3>보유 스킬 <small id="eliteSkillCount">','<h3>스킬 시연 <small id="eliteSkillCount">'],
    ['<span>소환 <b class="eliteCorium">','<span>출격 <b class="eliteCorium">']
  ]);
  await edit('territos/v17/shell.js',[
    ['  function tile(item,index){',arrivalPanel+'\n  function tile(item,index){'],
    ['<header><span></span><h2 id="supplyTitle">','<header><span class="receiptHint"></span><h2 id="supplyTitle">'],
    ['      const arrival=receipt.querySelector(\'[data-arrival]\');',`      receipt.querySelector('.receiptHint').textContent='토큰을 눌러 상세 보기';
      panel.querySelector('.arrivalPanel')?.remove();
      if(!summary)panel.insertAdjacentHTML('beforeend',arrivalPanel(items[index]));
      const arrival=receipt.querySelector('[data-arrival]');`],
    ['<div class="homeLinks">','<div class="homeLinks" role="group" aria-label="바로 가기">']
  ]);
  await edit('territos/v17/skill-book.js',[
    ['  function detail(entry){',castChoice+'\n  function detail(entry){'],
    ['<span>${s.kind===\'ultimate\'?\'CAPTAIN\':s.kind===\'active\'?\'ACTIVE\':\'PASSIVE\'} SKILLS</span>', '${castChoice(s,caster)}'],
    ['    $(\'bookBack\').onclick=listBack;',`    $('bookBack').onclick=listBack;
    const switcher=$('castChoice');
    if(switcher)switcher.onchange=()=>{
      open(switcher.value,returnTo,sourceUnit,showAll);
      $('castChoice')?.focus({preventScroll:true});
    };`],
    ['        <button type="button" data-cast="rate"', '        <button type="button" data-advance aria-label="시연을 0.1초 진행하고 정지" disabled>+0.1초</button>\n        <button type="button" data-cast="rate"'],
    ["controls?.querySelectorAll('[data-cast]')","controls?.querySelectorAll('[data-cast],[data-advance]')"],
    ['const status=demo.playback(button.dataset.cast);',"const status=demo.playback(button.dataset.cast||'advance');"],
    ["pause.textContent=status.paused?",`pause.setAttribute('aria-pressed',String(status.paused));
              rate.setAttribute('aria-pressed',String(status.rate!==1));
              frame.closest('.demoBox').classList.toggle('stillFrame',status.paused);
              pause.textContent=status.paused?`],
    ["||'<p>검색 결과가 없습니다</p>';", `||'<div class="clearSearch">검색 결과가 없어요 <button type="button" data-reset-book>조건 해제</button></div>';`],
    ["$('skillRows').onclick=e=>{const b=",`$('skillRows').onclick=e=>{
      if(e.target.closest('[data-reset-book]')){
        Object.assign(filters,{category:'',query:'',faction:'',role:'',effect:''});
        render();$('skillSearch').focus({preventScroll:true});return;
      }
      const b=`]
  ]);
  await edit('territos/v17/skill-demo.js',[
    ["    if(action==='pause')paused=!paused;",`    if(action==='pause')paused=!paused;
    // Two ordinary engine ticks, including events and hit settlement. Hold the
    // last frame at the end instead of silently looping while studying a hit.
    if(action==='advance'){
      paused=true;remainder=0;
      for(let n=0;n<2&&phase==='playing';n++)step();
      paint();
    }`]
  ]);
  await edit('beta-portal.js',[
    ['튜토리얼을 진행하시겠습니까?', '첫 작전을 준비할까요?'],
    ['훈련에서 출격과 전투를 직접 익혀 보세요<br>언제든 훈련 목록에서 다시 시작할 수 있어요','채굴부터 출격까지 직접 해 보세요<br>훈련은 언제든 이어서 할 수 있어요'],
    ['건너뛰어도 메뉴와 첫 전투 안내 받기','메뉴와 첫 전투 안내는 받기'],
    ['세력별 명단에서 원하는 엘리트를 고르면 능력치와 보유 스킬을 볼 수 있어요','엘리트를 고르고 스킬을 눌러 시연을 보세요'],
    ['스킬이나 엘리트 이름으로 검색한 뒤 스킬을 선택하면 발동 조건과 전장 시연을 볼 수 있어요','스킬을 골라 시연을 보세요\\n+0.1초로 한 장면씩 살펴볼 수 있어요'],
    ['      <progress max="${ids.length}"',`      \${enrolled==='pending'&&!complete?\`<button type="button" class="cadetNext" data-resume-lesson="\${next}">\${completed.length||cursor?'이어서':'첫 훈련'} · \${all.find(i=>i.id===next).title} ›</button>\`:''}
      <progress max="\${ids.length}"`],
    ["      if(b.dataset.topic&&b.dataset.topic!==selected)", `      if(b.dataset.resumeLesson===next){
        selected=next.slice(0,2);
        start(next);return;
      }
      if(b.dataset.topic&&b.dataset.topic!==selected)`],
    ['대원 대여 · 수료 후 전장·친선전 개방','빌린 대원으로 연습해요 · 수료하면 내 세력을 골라요'],
    ['수료 후 세력 선택 · 5기','수료 보상 · 첫 부대 5기']
  ]);
  const css=join(output,'beta-portal.css');
  stage.set(css,await readFile(css,'utf8')+'\n'+await readFile(new URL('collection.css',import.meta.url),'utf8'));
  await Promise.all([...stage].map(([path,text])=>writeFile(path,text)));
}
