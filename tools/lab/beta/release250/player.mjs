import {once} from './ledger.mjs';

export function costDifference250(s){
  const ledger=s.spending250;
  if(!Array.isArray(ledger)||ledger.length!==2||!ledger.every((row,i)=>
    row?.length===4&&row.every(n=>Number.isFinite(n)&&n>=0)&&row.reduce((a,b)=>a+b,0)===s.coriumSpent?.[i]))return null;
  const names=['트루퍼 생산','엘리트 출격','손패 교체','트루퍼 강화'];
  const advice=['생산 전에 귀환로에 경계를 세워 보세요','후반에는 추가 출격 비용을 아껴 보세요',
    '조합이 맞지 않으면 먼저 무료 교체를 활용하세요','승리 목표가 가까우면 강화를 한 턴 늦춰 보세요'];
  const gaps=ledger[0].map((n,i)=>n-ledger[1][i]);
  const index=gaps.indexOf(Math.max(...gaps));
  return {index,gap:gaps[index],name:names[index],advice:advice[index]};
}

// Campaign counter-picks are a preview. Use the available actors and the
// opponent's published squad. No draw order or pending command is read.
export function matchup250(team,foes){
  const sniper=foes.some(u=>u.role==='저격');
  const want={
    union:['전선 우회',u=>u.mov>=4,u=>u.role==='제어'||u.rng>=3],
    black_comet:['귀환로 엄호',u=>u.role==='수호',u=>u.role==='제어'||u.role==='지원'],
    astra:['지원선 돌파',u=>u.role==='돌격',u=>u.rng>=3||u.role==='화력'],
    monarch:['돌격 차단',u=>u.role==='제어',u=>u.role==='수호'||u.role==='지원']
  }[team];
  if(!want)return null;
  return {title:want[0],score:members=>{
    let value=0;
    for(const a of members){
      if(want[1](a))value=Math.max(value,members.some(b=>a!==b&&want[2](b))?4:2);
      if(want[2](a))value=Math.max(value,1);
    }
    return value+Number(sniper&&members.some(u=>u.mov>=4));
  }};
}
export function pilotRate250(s,view,now,idleFrom){
  const base=view?.fps===30?30:60;
  // Render cadence only. A pointer wakes the painter on the next frame.
  if(!view?.endurance||s.phase!=='command'||s.matchMode!=='campaign'||s.pause||
     s.left<=5||s.settlingCommand||s.ready?.[0]||now-idleFrom<2200)return base;
  return Math.min(base,20);
}
export function installPlayer250(read,write){
  const ui='territos/v17/shell.js',dossier='territos/v17/expedition.js',battle='territos/battle-v15.js',css='beta-portal.css';
  let s=read(ui),e=read(dossier),b=read(battle);
  const patch=(a,c)=>s=once(s,a,c);
  patch('const BattleMerit=(()=>{','const BattleMerit=(()=>{\n'+costDifference250+'\n');
  patch("    const [value,label,comparison,advantage,action]=factors.sort((a,b)=>b[0]-a[0])[0];",`    if(!report.win){
      const item=costDifference250(match);
      if(item&&item.gap>0&&loser.spent>winner.spent)
        factors[0]=[item.gap,item.name,'추가 지출','절감',item.advice];
      else factors[0][4]='복기에서 출격·생산·강화 지출을 확인하세요';
    }
    const [value,label,comparison,advantage,action]=factors.sort((a,b)=>b[0]-a[0])[0];`);
  patch('  return {select,banner,note};','  return {select,banner,note,costDifference250};');
  patch('  const economy=!hull&&spending>0&&spending>=income;',`  const category=BattleMerit.costDifference250(match);
  const economy=!hull&&spending>0&&category?.index===1&&category.gap>0&&category.gap>=income;`);
  patch('function recommendSquad(faction,owned,current,budget){',matchup250+'\nfunction recommendSquad(faction,owned,current,budget,counter=null){');
  patch('const rank=[Number(melee>0&&ranged>0),roles,ranges,Math.min(melee,ranged),',
    'const rank=[Number(melee>0&&ranged>0),Number(singles>0),counter?.score(members)||0,roles,ranges,Math.min(melee,ranged),');
  patch(`function previewSquad(){
  const proposal=recommendSquad(prefFaction,usableRoster(prefFaction),deck,CFG.openingCorium);`,`function previewSquad(target=''){
  const teams=FactionRegistry.active().filter(t=>t.id!==prefFaction);
  const selected=teams.find(t=>t.id===target);
  const mission=accessStage(stage)?stage:1;
  const foe=CampaignRewards.opponent(prefFaction,mission);
  const counter=selected&&matchup250(target,CampaignMissions.plan(mission,target).deck.map(unitById));
  const proposal=recommendSquad(prefFaction,usableRoster(prefFaction),deck,CFG.openingCorium,counter);`);
  patch('  const additions=ids.filter(id=>!deck.includes(id)).length;',`  const additions=ids.filter(id=>!deck.includes(id)).length;
  const link=FormationTactics.analyze(ids).links[0];
  const response=link?link.a.name+' → '+link.b.name+' · '+link.title:FormationTactics.analyze(ids).strength;`);
  patch('<b>${FactionRegistry.get(prefFaction).n} · ${Hangar.label()} 스쿼드</b></header>',`<label class="counter250">대응할 적
      <select aria-label="상대 세력별 추천"><option value="">균형 편성</option>
      \${teams.map(t=>'<option value="'+t.id+'" '+(selected===t?'selected':'')+'>'+t.n+(foe===t.id?' · 작전 '+mission:'')+'</option>').join('')}</select>
    </label></header>`);
  patch('    <ol>${ids.map(row).join(\'\')}</ol>',`    <ol>\${ids.map(row).join('')}</ol>
    <div class="link250"><strong>\${counter?counter.title:'연계'}</strong><span>\${response}</span></div>`);
  patch("  const cancel=dialog.querySelector('#cancelSquad'),apply=dialog.querySelector('#applySquad');",`  const selector=dialog.querySelector('.counter250 select');
  selector.onchange=()=>{
    if(!dialog.open||profile!==profileData||!sameData(previous,deck)||key!==prefFaction+'|'+activePreset)return;
    dialog.close();previewSquad(selector.value);
  };

  const cancel=dialog.querySelector('#cancelSquad'),apply=dialog.querySelector('#applySquad');`);
  patch('  dialog.showModal();\n}\n\nfunction deckScreen()', '  dialog.showModal();\n  if(selected)selector.focus({preventScroll:true});\n}\n\nfunction deckScreen()');
  patch("    cancel.disabled=apply.disabled=true;\n    dialog.oncancel=event=>event.preventDefault();\n    const stored=profile.presets[key];",
        "    selector.disabled=cancel.disabled=apply.disabled=true;\n    dialog.oncancel=event=>event.preventDefault();\n    const stored=profile.presets[key];");
  patch("  $('autoFill').onclick=previewSquad;", "  $('autoFill').onclick=()=>previewSquad();");
  patch("      receipt.querySelector('.receiptHint').textContent='토큰을 눌러 상세 보기';",`      const eligible=new Set();
      if(summary&&!profileData.master){
        for(const tile of panel.querySelectorAll('[data-detail][data-result=shards]')){
          const id=tile.dataset.detail;
          if(items.some(item=>item.id===id&&item.practice)||!EliteGrowth.status(profileData,id).ready)continue;
          eligible.add(id);tile.classList.add('canGrow250');
          tile.setAttribute('aria-label',tile.getAttribute('aria-label')+' · 성장 가능');
        }
      }
      receipt.querySelector('.receiptHint').textContent=eligible.size?'성장 가능 '+eligible.size+'명':'토큰을 눌러 상세 보기';`);
  const old=e.slice(e.indexOf("    return 'Lv.'+(g.level+1)+'  체력 +"),e.indexOf('  function growthButton(u,g){'));
  if(!old.startsWith('    return')||old.length>280)throw Error('Unexpected growth markup');
  e=once(e,old,`    const p=n=>Number((n*100).toFixed(2))+'%';
    return 'Lv.'+(g.level+1)+' · 체력 '+a.hp+'→'+b.hp+' · 공격 '+a.atk+'→'+b.atk+
      ' · 방어 '+p(a.defense)+'→'+p(b.defense);
  }
`);
  b=once(b,'function quietScene(){',pilotRate250+'\nlet latestControl250=null;\nfunction quietScene(){');
  b=once(b,'function wake(){scene=null}', 'function wake(){scene=null;latestControl250=null}');
  b=once(b,'return (s,now,frozen)=>{','return (s,now,frozen)=>{\n    if(latestControl250===null)latestControl250=now;');
  b=once(b,"?5:waitingForOrder?15:globalThis.CORIUM_VIEW?.fps===30?30:60;","?5:waitingForOrder?15:pilotRate250(state,globalThis.CORIUM_VIEW,now,latestControl250);");
  write(ui,s);write(dossier,e);write(battle,b);
  write(css,read(css)+`
.squadPreview .counter250,.squadPreview .link250{display:flex;align-items:center;gap:8px}
.squadPreview .counter250 select{min-height:34px;padding:3px 10px;background:#122e3b;border:1px solid #74afa6;border-radius:4px;font:inherit;color:var(--lime)}
.squadPreview .link250{font-size:clamp(12px,1.54vw,16px);margin:3px 0 7px;color:#edfafb}
.squadPreview .link250 strong{font-size:inherit;color:#81e5d1}
dialog.squadPreview[open]{position:fixed;inset:50% auto auto 50%;margin:0;transform:translate(-50%,-50%);max-width:calc(100vw - max(16px,env(safe-area-inset-left)) * 2 - env(safe-area-inset-right))}
#menuPanel .eliteDossier .growthNext{word-break:keep-all;text-wrap:balance;font-variant-numeric:tabular-nums}
dialog.squadPreview ol{margin-block:1.5dvh}
dialog.squadPreview footer{margin-top:1.5dvh;padding-top:1.5dvh}
#supplyReveal[data-phase=summary] .supplyTile.canGrow250{border-color:#bbdd77}
#supplyReveal .canGrow250 strong::after{content:' ↑';color:#e4ff99}
@media(prefers-reduced-motion:no-preference){
 html:not(.reduceFx) #supplyReveal:not(.still)[data-phase=summary] .canGrow250 strong{animation:receipt250 .5s ease-out var(--arrival) 1}
 @keyframes receipt250{from{transform:translateY(4px);filter:brightness(1.9)}to{transform:translateY(0);filter:brightness(1)}}
}
@media(max-height:355px){dialog.squadPreview{max-height:97dvh;padding:7px 10px}dialog.squadPreview li img{height:16dvh}dialog.squadPreview li{gap:1px}}
`);
}
