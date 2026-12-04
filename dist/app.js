import {Game} from './engine.js';
import {CONFIG,CAPTAINS,MAP,SITES,gates,distance} from './config.js';
import {Battlefield,portrait} from './renderer.js';
import {createGestures} from './controls.js';
import {attackPlan,attackRange,guardPlan} from './commands.js';
import {Soundscape} from './audio.js';
import {ProfileStore,META} from './profile.js';
import {Lobby} from './lobby.js';
import {FACTIONS} from './catalog.js';
import {getStage} from './campaign.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.floor(n).toLocaleString('ko-KR');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pos=p=>`${String.fromCharCode(65+p.x)}${p.y+1}`;
const clock=n=>`${Math.floor(n/60).toString().padStart(2,'0')}:${Math.floor(n%60).toString().padStart(2,'0')}`;
const paths={
  ship:'M2 14h20l-4 5H6l-4-5ZM5 14V8h5V5h4v3h4v6M8 11h8M6 21h12',
  tag:'M5 3h10l4 4v13H5V3Zm4 4h3M8 12h8M8 16h5',
  move:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  target:'M9 3h6M9 21h6M3 9v6M21 9v6M12 6v3M12 15v3M6 12h3M15 12h3M16 8a6 6 0 1 1-8 0',
  back:'M9 7l-5 5 5 5M4 12h11a5 5 0 0 0 0-10',
  cancel:'M6 6l12 12M18 6 6 18',
  shield:'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4ZM9 12l2 2 4-5',
  mine:'m14 3 7 7-3 3-7-7 3-3ZM3 21 15 9M5 3a15 15 0 0 1 16 16',
  production:'M3 20V9l6 3V7l6 3V3h5v17H3ZM6 16h2m3 0h2m3 0h2',
  audio:'M3 9h4l5-5v16l-5-5H3V9Zm13-2a8 8 0 0 1 0 10m3-13a12 12 0 0 1 0 16',
  mute:'M3 9h4l5-5v16l-5-5H3V9Zm13 0 6 6m0-6-6 6',
  help:'M9 8a3 3 0 0 1 6 0c0 3-3 2-3 5m0 4v.1M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  fullscreen:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  pause:'M8 5v14M16 5v14',
  play:'m8 4 12 8-12 8V4Z',
  swap:'M4 7h16l-4-4M20 17H4l4 4M20 7l-4 4M4 17l4-4',
  arrow:'M4 12h16m-5-5 5 5-5 5',
};
const icon=(name)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.tag}"/></svg>`;
const cache=new Map();
function html(id,value){if(cache.get(id)!==value){$(id).innerHTML=value;cache.set(id,value)}}
function txt(id,value){value=String(value);if($(id).textContent!==value)$(id).textContent=value}

const profile=new ProfileStore();
// The paused backdrop never uses an incomplete edited preset. Launch validates it below.
let game=new Game({seed:42,ai:true});
let matchId=null,matchStageId=null;
const ui={panel:null,selection:null,deployId:null,hover:null,reachable:[],attackPositions:[],focusTarget:null,showRoutes:false,quality:'high',showAttackRange:false,attackRange:[],attackOrigin:null,attackTargets:[],deployPreview:null,guardMode:false,guardPreview:null,dragging:false,interactive:false};
const explicitMoves=new Map();
let gestures=null,suppressClickUntil=0,dragPrevious=null,upgradeFlash=null;
let selectedTag=null,flippedTag=null,carrierTab='mining',modalMode=null,resultShown=false,lastPhase='ready',lastTurn=0,lastEventId=0;
let toastEnd=0,dirty=true,lastPaint=0,helpReturn=null;
let soundEnabled=true;
try{soundEnabled=localStorage.getItem('corium-sound')!=='off'}catch{}
const soundscape=new Soundscape({enabled:soundEnabled,volume:.65});
const field=new Battlefield($('battlefield'));
const lobby=new Lobby({root:$('lobby-root'),profile,portrait,onPlay:request=>newGame(request),onSoundChange:value=>setSound(value),getSoundEnabled:()=>soundscape.enabled,onClick:kind=>{soundscape.setPaused(false);void soundscape.unlock();beep(kind)}});
window.addEventListener('corium-portraits-ready',()=>{cache.clear();dirty=true;if(lobby.isOpen)lobby.render();});

function beep(kind='click'){soundscape.playUI(kind)}
function soundButton(){
  const enabled=soundscape.enabled;
  html('sound-button',icon(enabled?'audio':'mute'));
  $('sound-button').classList.toggle('active',enabled);
  $('sound-button').setAttribute('aria-pressed',String(enabled));
  $('sound-button').setAttribute('aria-label',enabled?'사운드 끄기':'사운드 켜기');
  $('sound-button').title=enabled?'사운드 끄기':'사운드 켜기';
}
function toast(message,error=false){txt('toast',message);$('toast').className=`toast show${error?' error':''}`;toastEnd=performance.now()+3600;if(error)beep('error')}
function command(result,message){if(!result?.ok){toast(result?.reason||'명령을 처리하지 못했습니다.',true);return false}if(message)toast(message);beep('confirm');dirty=true;syncHighlights();return true}
function hidePanel(){
  ui.panel=null;flippedTag=null;
  const panel=document.querySelector('.context-panel');panel.hidden=true;panel.setAttribute('aria-hidden','true');
  $('hand-tray').hidden=true;html('context-content','');html('hand-content','');dirty=true;
}
function openPanel(kind){
  ui.panel=kind;const hand=kind==='hand',panel=document.querySelector('.context-panel');
  panel.hidden=hand;panel.dataset.kind=kind;panel.setAttribute('aria-hidden',String(hand));
  $('hand-tray').hidden=!hand;
  if(hand)html('context-content','');else html('hand-content','');
  panel.scrollTop=0;dirty=true;
}
function clearSelection(){ui.guardMode=false;ui.guardPreview=null;ui.selection=null;ui.deployId=null;ui.focusTarget=null;ui.reachable=[];ui.attackPositions=[];ui.showAttackRange=false;ui.attackRange=[];ui.attackTargets=[];ui.attackOrigin=null;ui.deployPreview=null;selectedTag=null;flippedTag=null;hidePanel();dirty=true}
function openHand(){clearSelection();openPanel('hand');beep('select')}
function selectCaptain(id){ui.guardMode=false;ui.guardPreview=null;ui.selection={kind:'captain',id};ui.deployId=null;selectedTag=null;flippedTag=null;ui.focusTarget=null;ui.showAttackRange=false;openPanel('captain');syncHighlights();dirty=true;beep('select')}
function selectCarrier(team=0){ui.guardMode=false;ui.guardPreview=null;ui.selection={kind:'carrier',team};ui.deployId=null;ui.focusTarget=null;ui.showAttackRange=false;selectedTag=null;flippedTag=null;openPanel('carrier');syncHighlights();dirty=true;beep('select')}
function canCommand(){return !lobby.isOpen&&!modalMode&&!game.state.paused&&game.state.phase==='command'&&!game.state.players[0].ready}

function syncHighlights(){
  const u=game.units(0,'captain').find(u=>u.id===ui.selection?.id),active=canCommand()&&!!u;
  ui.reachable=active?game.reachable(u.id):[];ui.attackPositions=[];ui.attackTargets=[];ui.attackRange=[];ui.attackOrigin=null;
  if(!active)return;
  const range=attackRange(game,u);ui.attackOrigin=range.origin;
  if(ui.showAttackRange||ui.guardMode)ui.attackRange=range.tiles;
  for(const target of game.units(1,'captain')){
    const from=attackPlan(game,u,target,explicitMoves.get(u.id));
    if(from)ui.attackTargets.push({id:target.id,approach:distance(u,target)>game.getCaptain(u.id).rng});
  }
}
function reserveDeployment(id,hit){
  if(!id||hit?.kind!=='tile'){toast('캐리어 앞 점선 출입 타일을 선택하세요.',true);return false;}
  if(!game.canDeploy(0,id,hit.x,hit.y)){field.pulseAt(hit.x,hit.y,'error');toast(game.canDeploy(0,id)?'비어 있는 점선 출입 타일에 배치하세요.':deployReason(id),true);return false;}
  if(!command(game.queueDeploy(0,id,hit.x,hit.y),`${game.getCaptain(id).name} 출격 예약 · 액션 페이즈에 도착`))return false;
  field.pulseAt(hit.x,hit.y,'deploy');clearSelection();return true;
}
function armDeployment(id){
  clearSelection();selectedTag=id;
  if(game.canDeploy(0,id)){ui.deployId=id;toast('점선 타일을 누르거나 독태그를 끌어서 배치하세요.');beep();}
  else {openPanel('hand');toast(deployReason(id),true);}
  dirty=true;
}
function pick(hit){
  if(lobby.isOpen||modalMode||game.state.paused||game.state.phase==='ready'||game.state.phase==='ended')return;
  const state=game.state;
  // Placement input is consumed even over a ship/unit/site: never leak through.
  if(ui.deployId){reserveDeployment(ui.deployId,hit);return;}
  if(ui.guardMode&&state.phase==='command'){
    const u=game.units(0,'captain').find(v=>v.id===ui.selection?.id);
    const captain=hit.kind==='captain'?game.units(undefined,'captain').find(v=>v.id===hit.id):null;
    const deployment=hit.kind==='deployment'?state.players[0].deployments.find(v=>v.captainId===hit.captainId):null;
    const tile=hit.kind==='tile'?hit:captain||deployment;
    if(u&&tile){
      const from=guardPlan(game,u,tile,explicitMoves.get(u.id));
      if(!from){field.pulseAt(tile.x,tile.y,'error');toast(explicitMoves.has(u.id)?'예약한 이동 위치에서 사거리가 닿는 타일을 선택하세요.':'이동 가능한 거리에서 사거리가 닿는 빈 타일을 선택하세요.',true);return;}
      if(command(game.orderGuard(0,u.id,tile.x,tile.y,from),`${pos(tile)} 구역 제압 예약 · 다음 액션부터 통과하는 적 트루퍼 공격`)){
        ui.guardMode=false;ui.guardPreview=null;ui.focusTarget=null;ui.showAttackRange=true;field.pulseAt(tile.x,tile.y,'guard');hidePanel();syncHighlights();
      }
      return;
    }
    toast('섬 안의 이동 가능한 타일을 선택하세요. G를 다시 누르면 제압 지정을 해제합니다.',true);
    return;
  }
  if(hit.kind==='deployment'){
    const d=state.players[0].deployments.find(d=>d.captainId===hit.captainId);if(!d)return;
    openHand();toast(`${game.getCaptain(d.captainId).name} · ${pos(d)} 출격 예약. 출격 대기 창에서 취소할 수 있어요.`);return;
  }
  if(hit.kind==='site'){
    if(!canCommand()){toast('준비를 취소한 뒤 커맨드 페이즈에서 이동을 예약하세요.',true);return;}
    const old=state.players[0].move;
    if(command(game.queueCarrier(0,hit.site),old===hit.site?'캐리어 이동 예약을 취소했습니다.':`SITE ${SITES[hit.site]} 이동 예약 · 이번 턴 출격·철수 불가`)){ui.deployId=null;ui.focusTarget=null;hidePanel();}return;
  }
  if(hit.kind==='carrier'){selectCarrier(hit.team);return;}
  if(hit.kind==='captain'){
    const target=state.units.find(u=>u.id===hit.id),own=game.units(0,'captain').find(u=>u.id===ui.selection?.id);
    if(!target)return;
    if(target.team===1&&own&&canCommand()){
      const from=attackPlan(game,own,target,explicitMoves.get(own.id));
      if(!from){toast(explicitMoves.has(own.id)?'예약한 이동 지점에서 사거리가 닿지 않습니다. 이동 위치를 바꿔 주세요.':'이동해도 사거리가 닿지 않습니다. 다른 빈 타일로 이동하세요.',true);return;}
      if(command(game.orderAttack(0,own.id,target.id,from),`${game.getCaptain(own.id).name} → ${game.getCaptain(target.id).name} 공격 예약`)){
        ui.focusTarget=target.id;ui.showAttackRange=true;field.pulseAt(target.x,target.y,'attack');hidePanel();syncHighlights();
      }return;
    }
    if(ui.selection?.kind==='captain'&&ui.selection.id===hit.id&&ui.panel==='captain'){clearSelection();return;}selectCaptain(hit.id);return;
  }
  if(hit.kind==='tile'){
    const u=game.units(0,'captain').find(u=>u.id===ui.selection?.id);
    if(u&&canCommand()){
      if(command(game.orderMove(0,u.id,hit.x,hit.y),`${pos(hit)} 이동 예약 · 적 캡틴을 누르면 공격을 이어서 예약합니다.`)){
        explicitMoves.set(u.id,{x:hit.x,y:hit.y});ui.focusTarget=null;field.pulseAt(hit.x,hit.y);hidePanel();syncHighlights();
      }return;
    }
    clearSelection();return;
  }
  clearSelection();
}
function deployReason(id){const p=game.state.players[0],c=game.getCaptain(id);if(game.state.phase!=='command')return '커맨드 페이즈에 출격을 예약할 수 있습니다.';if(p.ready)return '준비 완료를 취소하면 출격을 예약할 수 있습니다.';if(p.move!==null||p.transit)return '캐리어 이동 예약을 먼저 취소하세요.';if(game.units(0,'captain').length+p.deployments.length>=3)return '캡틴은 최대 3명까지 출격할 수 있습니다.';if(c&&game.available(0)<c.cost)return `코리움 ${fmt(c.cost-game.available(0))}이 더 필요합니다.`;return '출입 구역이 막혀 있습니다. 빈 구역을 확보하세요.'}

function tagBack(c){return `<div class="tag-back"><h3>${c.name}</h3>${[['체력',c.hp],['방어',c.def+'%'],['공격',c.atk],['사거리',c.rng],['이동',c.mov],['속도',c.spd],['출격',c.cost]].map(([a,b])=>`<span>${a}<b>${b}</b></span>`).join('')}</div>`}
function orderText(u){
  if(!u.order)return u.guard?`${pos(u.guard)} 구역 제압 중`:'명령 대기';
  if(u.order.type==='guard')return `${pos(u.order.dest)} → ${pos(u.order.target)} 구역 제압 예약`;
  if(u.order.type==='hold')return '구역 제압 해제 예약';if(u.order.type==='withdraw')return '캐리어 철수 예약';
  if(u.order.type==='attack')return `${pos(u.order.dest)} → ${game.getCaptain(u.order.targetId)?.name||'적 캡틴'} 공격`;
  return `${pos(u.order.dest)} 이동 예약`;
}
function renderHand(){
  const p=game.state.players[0],enabled=canCommand();
  txt('hand-summary',`독태그 ${p.hand.length} / ${game.config.handLimit} · 대기 덱 ${p.deck.length}`);
  const cards=p.hand.map((id,index)=>{
    const c=game.getCaptain(id),flipped=flippedTag===id;
    return `<div class="dogtag-wrap" style="--fan:${(index-(p.hand.length-1)/2)*6}deg;--lift:${Math.abs(index-(p.hand.length-1)/2)*5}px"><button class="dogtag${selectedTag===id?' selected':''}${flipped?' flipped':''}" data-do="tag" data-id="${id}" aria-label="${c.name} 독태그 · 출격 ${c.cost} 코리움" aria-pressed="${selectedTag===id}" draggable="false">${flipped?tagBack(c):`<img src="${portrait(id)}" alt="" draggable="false"><div class="tag-info"><strong class="tag-name">${c.name}</strong><span class="tag-role">${c.role}</span><span class="tag-price ${game.available(0)<c.cost?'expensive':''}"><span class="gem">◆</span> ${c.cost}</span><span class="tag-number">CORIUM / ${String(CAPTAINS.indexOf(c)+1).padStart(3,'0')}</span></div>`}</button><button class="tag-info-button" data-do="tag-info" data-id="${id}" aria-label="${c.name} ${flipped?'앞면 보기':'능력치 보기'}" aria-expanded="${flipped}">${icon(flipped?'back':'swap')}</button></div>`;
  }).join('');
  const pending=p.deployments.length?`<div class="tray-reservations">${p.deployments.map(d=>`<button data-do="cancel-deploy" data-id="${d.captainId}" aria-label="${game.getCaptain(d.captainId).name} 출격 취소" ${enabled?'':'disabled'}><span>${game.getCaptain(d.captainId).name}</span><small>출격 대기 · 취소</small></button>`).join('')}</div>`:'';
  html('hand-content',`${pending}<div class="hand-fan">${cards||'<div class="hand-empty">다음 라운드에 독태그를 받습니다.</div>'}</div>`);
  $('shuffle-button').disabled=!enabled||!p.hand.length||!p.deck.length||game.available(0)<game.config.rerollCost;
  txt('shuffle-price',`◆ ${game.config.rerollCost}`);
  txt('hand-budget',`사용 가능 ◆ ${fmt(game.available(0))}`);
  txt('context-hint',p.ready?'준비 완료 · 취소하면 명령을 수정할 수 있습니다.':'왼쪽 출격 대기에서 군번줄을 선택하세요.');
}

function renderCaptain(u){
  const c=game.getCaptain(u.id),own=u.team===0,enabled=own&&canCommand();
  txt('panel-kicker',own?'CAPTAIN COMMAND':'ENEMY INTELLIGENCE');txt('panel-title',`${c.name} · ${c.role}`);txt('panel-summary',own?orderText(u):'상대 캡틴 · 명령 비공개');
  const rangeButton=own?`<button class="command-tile ${ui.showAttackRange?'active':''}" data-do="attack" aria-pressed="${ui.showAttackRange}" ${!enabled?'disabled':''}>${icon('target')}<strong>공격 범위</strong><small>적 캡틴을 눌러 공격</small><span class="key">E</span></button>`:'';
  const guardButton=own?`<button class="command-tile ${ui.guardMode?'active':''}" data-do="guard" aria-pressed="${ui.guardMode}" ${!enabled?'disabled':''}>${icon('shield')}<strong>구역 제압</strong><small>타일을 지나는 적 사격</small><span class="key">G</span></button>`:'';
  const hold=enabled&&u.guard?`<button class="command-tile" data-do="hold">${icon('pause')}<strong>제압 해제</strong><small>다음 액션부터 대기</small><span class="key">H</span></button>`:'';
  const withdraw=enabled&&game.canWithdraw(0,u.id)&&u.order?.type!=='withdraw'?`<button class="command-tile" data-do="withdraw">${icon('back')}<strong>철수</strong><small>캐리어로 복귀</small><span class="key">W</span></button>`:'';
  const cancel=enabled&&u.order?`<button class="command-tile" data-do="cancel">${icon('cancel')}<strong>명령 취소</strong><small>예약 지우기</small><span class="key">X</span></button>`:'';
  html('context-content',`<p class="popup-intro">기본 능력치</p><div class="captain-record"><img src="${portrait(c.id,u.team)}" alt="${c.name}">${tagBack(c)}</div>${own?`<div class="captain-commands">${rangeButton}${guardButton}${withdraw}${hold}${cancel}<button class="command-tile" data-do="hand">${icon('tag')}<strong>독태그 보기</strong><small>손패와 탑승 명단</small></button></div>`:''}<div class="order-readout"><span>${own?'COMMAND':'INTELLIGENCE'}</span><strong>${own?orderText(u):'상대 캡틴의 공개 능력치'}</strong>${own?(game.state.phase==='action'?'작전 실행 중 · 다음 커맨드에서 명령':game.state.players[0].ready?'준비 완료 · 취소 후 명령 수정':ui.guardMode?'제압할 타일을 선택하세요.':u.guard?'새 명령이 실행될 때까지 구역 제압 유지':'빈 타일은 이동 · 적 캡틴은 공격'):'상대 예약 명령은 비공개입니다.'}</div>`);
  txt('context-hint',own?(ui.guardMode?'빈 타일에도 지정 가능 · 다음 액션부터 해당 칸을 지나는 적 트루퍼를 사격합니다.':'빈 타일: 이동 · 적 캡틴: 공격 · 구역 제압: 트루퍼 차단과 운반 코리움 획득'):'상대의 공개 능력치입니다. 아군을 선택한 뒤 적 캡틴을 눌러 공격을 예약하세요.');
}
function renderCarrier(team){
  const p=game.state.players[team],own=team===0,stat=game.trooperStats(team),active=p.assignment.filter(Boolean).length;
  const miningTime=game.miningPeriod?.(team)??CONFIG.miningSeconds/(1+p.levels.mining*.1);
  txt('panel-kicker',own?'CARRIER COMMAND':'ENEMY INTELLIGENCE');txt('panel-title',own?'캐리어 지휘':'상대 캐리어');
  txt('panel-summary',p.transit?`SITE ${SITES[p.transit.from]} → ${SITES[p.transit.to]} · 이동 중`:own&&p.move!==null?`SITE ${SITES[p.move]} 이동 예약 · 출격·철수 불가`:`SITE ${SITES[p.site]} · 정박 중`);
  const info=`<div class="carrier-overview"><strong>${game.units(team,'trooper').length} / ${game.capacity(team)} <small>트루퍼</small></strong><span>체력 ${Math.round(stat.hp)} · 공격 ${Math.round(stat.atk)} · 방어 ${stat.def}%<br>생산 ${game.productionPeriod(team).toFixed(1)}초 / 3기 · 채굴 ${miningTime.toFixed(1)}초</span><span class="status-label">${p.transit?'이동 중 · 생산·반납 일시 중지':own&&p.move!==null?'이동 예약 · 실행 전까지 생산 유지':own?'빈 SITE를 눌러 캐리어 이동 예약':'상대의 현재 강화 단계는 공개됩니다.'}</span></div>`;
  let content;
  if(carrierTab==='mining')content=`<div class="mining-options">${MAP.mines.map((m,i)=>`<button class="mine-option ${own&&p.assignment[i]?'active':''}" data-do="mine" data-index="${i}" ${!own||!canCommand()?'disabled':''}><span class="mine-crystal">◆</span><span class="text"><strong>광산 0${i+1}</strong><small>${own?'다음 출발부터 적용':'배정 비공개'}</small><span class="share">${own?(p.assignment[i]?`${Math.round(100/active)}%`:'대기'):'—'}</span></span><span class="check-box">${own&&p.assignment[i]?'✓':''}</span></button>`).join('')}</div>`;
  else content=`<div class="upgrade-options">${[['combat','shield','전투 레벨','체력 · 공격력 · 방어 강화'],['mining','mine','마이닝','채굴 시간 단축'],['capacity','production','생산 시설','수용량 · 생산 주기 강화']].map(([key,ico,label,desc])=>{const level=p.levels[key],cost=game.upgradeCost(team,key),max=level>=CONFIG.maxUpgrade;return `<button class="upgrade-option" data-do="upgrade" data-key="${key}" ${!own||max||game.available(team)<cost||!['command','action'].includes(game.state.phase)||(game.state.phase==='command'&&p.ready)?'disabled':''}>${icon(ico)}<h3>${label}<b>LV ${level} / 10</b></h3><p>${desc}</p><span class="upgrade-levels">${Array.from({length:10},(_,i)=>`<i class="${i<level?'filled':''}"></i>`).join('')}</span><span class="upgrade-cost"><span class="change">${key==='combat'?`HP ${Math.round(stat.hp)} / ATK ${Math.round(stat.atk)}`:key==='mining'?`${miningTime.toFixed(1)}초 → ${(CONFIG.miningSeconds/(1+(level+1)*.1)).toFixed(1)}초`:`${game.capacity(team)} → ${game.capacity(team)+CONFIG.capacityPerLevel}기`}</span><strong>${max?'MAX':`◆ ${fmt(cost)}`}</strong></span></button>`}).join('')}</div>`;
  html('context-content',`<div class="carrier-context"><nav class="carrier-nav"><button class="action-button ${carrierTab==='mining'?'active':''}" data-do="carrier-tab" data-tab="mining">${icon('mine')}광산 배정</button><button class="action-button ${carrierTab==='upgrades'?'active':''}" data-do="carrier-tab" data-tab="upgrades">${icon('production')}트루퍼 강화</button></nav>${info}${content}</div>`);
  txt('context-hint',own?(carrierTab==='mining'?'체크한 광산으로 트루퍼가 나뉩니다. 기존 임무는 채굴·반납까지 완수한 뒤 새 배정을 따릅니다.':'강화는 즉시 적용됩니다. 체력 강화는 현재 체력 비율을 유지합니다. 최대 10강입니다.'):'상대의 코리움과 전투 능력치는 공개됩니다. 예약 명령과 광산 배정은 공개되지 않습니다.');
}
function updateUI(){
  const s=game.state,p=s.players[0],e=s.players[1],caps=game.units(0,'captain'),troops=game.units(0,'trooper');
  if(ui.selection?.kind==='captain'&&!s.units.some(u=>u.id===ui.selection.id&&u.hp>0)){clearSelection();toast('캡틴이 전장에서 이탈했습니다.')}
  if(selectedTag&&!p.hand.includes(selectedTag)){selectedTag=null;flippedTag=null;ui.deployId=null}
  if(ui.focusTarget&&!s.units.some(u=>u.id===ui.focusTarget&&u.hp>0)){ui.focusTarget=null;syncHighlights()}
  txt('own-money',fmt(p.money));txt('enemy-money',fmt(e.money));
  $('own-progress').style.width=`${Math.min(100,p.money/game.config.goal*100)}%`;$('enemy-progress').style.width=`${Math.min(100,e.money/game.config.goal*100)}%`;
  txt('own-carrier-site',`SITE ${SITES[p.transit?.to??p.site]}`);txt('enemy-carrier-site',`SITE ${SITES[e.transit?.to??e.site]}`);
  txt('reserved-money',p.reserved?`출격 예약 ◆ ${fmt(p.reserved)} · 사용 가능 ${fmt(game.available(0))}`:'채굴한 자원은 캐리어에 반납해야 확보됩니다');
  txt('turn-label',`R${String(s.turn||1).padStart(2,'0')}`);txt('clock-label',clock(s.elapsed));
  const phaseNames={ready:'작전 대기',command:'커맨드',action:'액션',ended:'작전 종료'};
  txt('phase-name',s.paused&&s.phase!=='ready'?'일시정지':phaseNames[s.phase]);txt('phase-caption',s.phase==='action'?'SIMULTANEOUS ACTION':s.phase==='ended'?'OPERATION COMPLETE':'COMMAND PHASE');
  const actionLeft=Math.max(0,game.config.actionMinSeconds-(s.actionElapsed||0));
  html('time-left',s.phase==='action'?(actionLeft>0?`${Math.ceil(actionLeft)}<span>초</span>`:'실행<span>중</span>'):s.phase==='ended'?'END':`${Math.max(0,Math.ceil(s.timeLeft))}<span>초</span>`);
  const track=document.querySelector('.phase-track');track.classList.toggle('urgent',s.phase==='command'&&s.timeLeft<=5);track.setAttribute('aria-valuenow',s.phase==='action'?Math.ceil(actionLeft):Math.ceil(s.timeLeft));track.setAttribute('aria-valuemax',s.phase==='action'?Math.ceil(game.config.actionMinSeconds):game.config.commandSeconds);$('time-bar').style.width=`${s.phase==='action'?Math.max(4,100*actionLeft/game.config.actionMinSeconds):100*s.timeLeft/game.config.commandSeconds}%`;
  txt('captain-count',`${caps.length+p.deployments.length} / 3`);txt('trooper-count',`${troops.length} / ${game.capacity(0)}`);
  if(!gestures?.held)html('roster',Array.from({length:3},(_,i)=>{
    const u=caps[i];
    if(!u){
      const d=p.deployments[i-caps.length];
      if(d){const c=game.getCaptain(d.captainId);return `<button class="captain-slot pending" data-do="hand" aria-label="${c.name} 출격 대기 · ${pos(d)}"><img src="${portrait(c.id)}" alt=""><span class="pending-badge">출격 대기</span><span class="pending-name">${c.name}</span></button>`;}
      return `<button class="captain-slot empty" data-do="hand" aria-label="출격 대기 칸 ${i+1}"><span class="empty-portrait">${icon('tag')}</span><span class="empty-label">출격 대기<small>독태그 열기</small></span></button>`;
    }
    const c=game.getCaptain(u.id);return `<button class="captain-slot ${ui.selection?.id===u.id?'selected':''}" data-do="captain" data-id="${u.id}" aria-label="${c.name} 선택 · 체력 ${Math.ceil(u.hp)}"><img src="${portrait(c.id)}" alt=""><div class="slot-info"><strong>${c.name}</strong><span class="slot-role">${c.role}</span><div class="slot-hp"><i style="width:${100*u.hp/u.maxHp}%"></i></div><div class="slot-numbers"><span>${Math.ceil(u.hp)} / ${u.maxHp}</span><b>${u.order?'예약됨':u.guard?'구역 제압':pos(u)}</b></div></div></button>`;
  }).join(''));
  const period=game.productionPeriod(0),full=troops.length>=game.capacity(0);
  $('production-bar').style.width=`${Math.min(100,100*p.production/period)}%`;
  txt('production-text',p.transit?'이동 중 생산 중지':full?'수용량 가득 참':`다음 생산 ${Math.max(0,period-p.production).toFixed(1)}초`);
  html('upgrade-summary',`<span title="전투 레벨">${icon('shield')}<b>${p.levels.combat}</b></span><span title="채굴 레벨">${icon('mine')}<b>${p.levels.mining}</b></span><span title="생산 레벨">${icon('production')}<b>${p.levels.capacity}</b></span>`);
  txt('field-status',p.transit?`SITE ${SITES[p.transit.to]} 이동 중 · 카메라 회전`:p.move!==null?`SITE ${SITES[p.move]} 이동 예약 · 다시 누르면 취소`:`SITE ${SITES[p.site]} · 출입 구역 4칸`);
  const latest=s.log.at(-1);if(latest)txt('event-line',latest.text);
  $('deselect-button').hidden=false;
  const panel=document.querySelector('.context-panel');panel.hidden=!ui.panel||ui.panel==='hand'||lobby.isOpen;
  $('hand-tray').hidden=ui.panel!=='hand'||lobby.isOpen;
  if(!gestures?.held&&!$('hand-tray').hidden)renderHand();
  panel.setAttribute('aria-hidden',String(panel.hidden));if(ui.panel)panel.dataset.kind=ui.panel;
  if(!gestures?.held&&!panel.hidden){
    if(ui.panel==='captain'){const u=s.units.find(u=>u.id===ui.selection?.id);if(u)renderCaptain(u);else hidePanel()}
    else if(ui.panel==='carrier')renderCarrier(ui.selection?.team??0);
    else hidePanel();
  }
  const ready=$('ready-button');ready.disabled=s.phase!=='command'||s.paused;
  ready.classList.toggle('active',p.ready);ready.setAttribute('aria-pressed',String(p.ready));
  txt('ready-button',s.phase==='action'?'액션 진행 중':p.ready?'준비 취소':'준비 완료');
  txt('ready-status',s.phase==='command'?(e.ready?'상대 준비 완료':'상대 명령 중'):'양측 명령 실행');
  txt('zoom-label',`${Math.round(field.getView().zoom*100)}%`);
  $('routes-button').classList.toggle('active',ui.showRoutes);$('routes-button').setAttribute('aria-pressed',ui.showRoutes);
  $('pause-button').disabled=s.phase==='ready'||s.phase==='ended';
  syncHighlights();dirty=false;
}

function openModal(mode,content){cancelInput();hidePanel();$('settings-menu').hidden=true;$('settings-button').setAttribute('aria-expanded','false');for(const el of $('game-shell').children)if(el.id!=='modal-shade')el.inert=true;modalMode=mode;$('modal-content').dataset.mode=mode;game.setPaused(true);soundscape.setPaused(true);$('modal-content').innerHTML=content;$('modal-shade').classList.remove('hidden');$('modal-content').querySelector('button')?.focus();dirty=true}
function closeModal(){if(modalMode==='help'&&helpReturn==='pause'){helpReturn=null;pause();return}if(game.state.phase==='ready'){intro();return}for(const el of $('game-shell').children)el.inert=false;modalMode=null;$('modal-shade').classList.add('hidden');game.setPaused(false);soundscape.setPaused(false);void soundscape.unlock();$('battlefield').focus({preventScroll:true});dirty=true}
function intro(){showLobby()}
function showLobby(){
  cancelInput(true);clearSelection();modalMode=null;helpReturn=null;game.setPaused(true);
  for(const el of $('game-shell').children)el.inert=false;
  $('modal-shade').classList.add('hidden');$('settings-menu').hidden=true;
  soundscape.setPaused(true);soundscape.setPaused(false);lobby.show('home');dirty=true;fitInsets();
}
function requestHome(){
  if(game.state.phase==='ended'||game.state.phase==='ready'){showLobby();return;}
  openModal('leave',`<span class="modal-eyebrow">RETURN TO CARRIER</span><h2 id="modal-title">메인 메뉴로 돌아갈까요?</h2><p>진행 중인 작전은 종료됩니다.<br>승리 전 종료한 경기는 보급 크레딧을 지급하지 않습니다.</p><div class="modal-actions"><button class="action-button" data-do="close-modal">전투 계속</button><button class="action-button primary" data-do="home">메인 메뉴</button></div>`);
}

function help(){
  helpReturn=modalMode==='pause'?'pause':null;
  openModal('help',`<span class="modal-eyebrow">FIELD MANUAL</span><h2 id="modal-title">커맨더 작전 규칙</h2><div class="help-grid"><div><b>두 가지 시간</b><p>커맨드 30초 동안 캡틴은 제자리에 대기하고, 종료 후 명령을 함께 실행합니다. 양쪽이 준비 완료하면 30초가 되기 전에 액션으로 넘어갑니다. 준비 중에는 명령이 잠기고 상대를 기다리는 동안 취소할 수 있습니다. 액션은 최소 15초 동안 진행하며 교전 연출 중 실제 캡틴 공격은 한 번 판정합니다. 트루퍼는 두 페이즈 모두에서 계속 활동합니다.</p></div><div><b>캡틴 명령</b><p>빈 타일 → 이동. 적 캡틴 → 공격. 사거리가 부족하면 이동 가능한 거리 안에서 자동으로 접근합니다. 이동 후 공격 가능, 공격 후 이동 불가.</p></div><div><b>추격과 반격</b><p>적 캡틴이 도망가면 남은 이동 거리로만 추격합니다. 사정거리 안에서 공격받으면 자동 반격합니다. 연출상의 견제 사격과 회피에는 추가 피해가 없습니다.</p></div><div><b>구역 제압 · 코리움 탈취</b><p>캡틴 선택 → 구역 제압 → 타일 지정. 다음 액션부터 그 칸의 적 트루퍼를 공격하며 새 명령이 실행될 때까지 유지합니다. 캡틴이 처치한 트루퍼의 운반 코리움은 즉시 획득합니다.</p></div><div><b>캐리어 이동</b><p>인접한 빈 SITE를 누르면 예약, 다시 누르면 취소됩니다. 이동 예약과 출격·철수는 함께 할 수 없습니다. 출입 구역은 각 면 중앙 4칸.</p></div><div><b>편성 8명 · 손패 3개</b><p>처음에는 군번줄 2개로 시작하고 이후 라운드마다 1개씩 받습니다. 손패는 최대 3개, 전장 캡틴도 최대 3명입니다. 손패 섞기는 코리움 50으로 전부 섞고 같은 수를 다시 받습니다. 전사한 캡틴은 돌아오지 않습니다. 출입 구역에서 철수하면 회복하지만 재출격 비용은 다시 듭니다.</p></div><div><b>광산과 강화</b><p>캐리어에서 광산을 체크하면 다음 채굴 출발부터 분산됩니다. 업그레이드는 즉시 적용되며 최대 10강. 채굴한 자원은 캐리어에 반납해야 확보됩니다. 캡틴이 탈취한 코리움은 즉시 확보됩니다.</p></div></div><p class="modal-note">목표는 보유 코리움 ${fmt(game.config.goal)}. 캡틴 전멸 자체는 패배 조건이 아닙니다.<br>속도가 빠르면 이동·공격을 먼저 실행하고 같은 순간의 피해는 함께 판정합니다. 수치와 AI 난도는 플레이 테스트용입니다.</p><div class="modal-actions"><button class="action-button primary" data-do="close-modal">확인</button></div>`);
}
function pause(reason='전장은 잠시 대기합니다.'){if(!['command','action'].includes(game.state.phase))return;openModal('pause',`<span class="modal-eyebrow">OPERATION PAUSED</span><h2 id="modal-title">작전 일시정지</h2><p>${esc(reason)}<br>캡틴과 트루퍼의 시간이 함께 멈춰 있습니다.</p><div class="modal-actions"><button class="action-button" data-do="help">작전 규칙</button><button class="action-button primary" data-do="close-modal">${icon('play')}계속하기</button></div><div class="modal-actions"><button class="subtle-button" data-do="home-confirm">메인 메뉴</button><button class="subtle-button" data-do="restart-confirm">새 작전 시작</button></div>`)}
function deck(){
  const p=game.state.players[0],faction=FACTIONS.find(f=>f.id===p.faction);
  openModal('deck',`<span class="modal-eyebrow">CARRIER MANIFEST</span><h2 id="modal-title">탑승 명단</h2><p>${faction?.name||'캐리어'} · 캡틴 8명 · 동시 출격 3명</p><div class="deck-inspection">${p.roster.map(id=>game.getCaptain(id)).map(c=>{
    const dead=p.dead.includes(c.id),active=game.units(0,'captain').some(u=>u.captainId===c.id),pending=p.deployments.some(d=>d.captainId===c.id);
    return `<div class="deck-member ${dead?'dead':''} ${pending?'pending':''}"><img src="${portrait(c.id)}" alt=""><strong>${c.name}</strong><span>${dead?'전사':active?'출격 중':pending?'출격 대기':p.hand.includes(c.id)?'손패 대기':'덱 대기'} · ◆ ${c.cost}</span></div>`;
  }).join('')}</div><div class="modal-actions"><button class="action-button primary" data-do="close-modal">전장으로</button></div>`);
}
function result(){
  const s=game.state,[p,e]=s.players,win=s.winner===0,draw=s.winner==='draw',stage=getStage(matchStageId);
  const reward=win?profile.claimVictory(matchId,matchStageId):{awarded:false,amount:0};
  const next=win&&stage&&profile.isStageUnlocked(stage.id+1);
  resultShown=true;
  openModal('result',`<span class="modal-eyebrow">SEASON 01 · TERRITOS · STAGE ${String(matchStageId||1).padStart(2,'0')}</span><h2 id="modal-title">${draw?'동시 확보 · 무승부':win?(stage?.id===10?'테리토스 작전 완료':`${String(stage?.id||1).padStart(2,'0')} 스테이지 클리어`):'작전 종료 · 다시 전선을 세우자'}</h2><p>${esc(stage?.name||'코리움 쟁탈전')}<br>${draw?'같은 순간 목표 코리움을 확보했습니다.':win?'아군이 목표 코리움을 먼저 확보했습니다.':'상대가 목표 코리움을 먼저 확보했습니다.'}</p><div class="result-score"><div><small>아군 코리움</small><strong>${fmt(p.money)}</strong></div><span class="versus">VS</span><div class="opponent"><small>상대 코리움</small><strong>${fmt(e.money)}</strong></div></div><div class="match-reward"><strong>${win?(reward.awarded?`승리 보상 +${reward.amount} ${META.currencyName}`:'이미 지급한 승리 보상'):'승리하면 다음 스테이지가 열립니다.'}</strong><span>보유 ${fmt(profile.state.credits)} ${META.currencyName}${profile.storageError?' · 저장을 완료하지 못했습니다.':''}</span></div>${next?`<p class="next-stage-note">STAGE ${String(stage.id+1).padStart(2,'0')} · ${esc(getStage(stage.id+1).name)} 개방</p>`:''}<div class="modal-actions"><button class="action-button" data-do="home">작전 사령부</button><button class="action-button" data-do="new-game">다시 출전</button>${next?'<button class="action-button primary" data-do="next-stage">다음 스테이지</button>':'<button class="action-button primary" data-do="close-modal">전장 둘러보기</button>'}</div>`);
}
function newGame(request={}){
  profile.refresh();
  const stageId=request.stageId??profile.state.campaign.selectedStage;
  const check=profile.canStart(stageId);
  if(!check.ok){showLobby();lobby.screen=profile.validateDeck().ok?'home':'deck';lobby.message=check.reason;lobby.render();beep('error');return false;}
  const deckIds=[...profile.state.deck];
  // Never fall back to a previously valid saved deck behind an incomplete edit.
  if(request.deckIds&&(request.presetId!==profile.state.activePresetId||request.deckIds.join()!==deckIds.join())){showLobby();lobby.message='현재 선택한 프리셋으로 다시 출전해 주세요.';lobby.render();return false;}
  const next=new Game({seed:Math.floor(Math.random()*0x7fffffff)+1,ai:true,decks:[deckIds],stageId});
  profile.selectStage(stageId);
  cancelInput(true);explicitMoves.clear();field.resetView();game=next;matchStageId=stageId;
  matchId=globalThis.crypto?.randomUUID?.()||`match-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  clearSelection();carrierTab='mining';resultShown=false;lastEventId=0;lastPhase='ready';lastTurn=0;cache.clear();
  document.querySelectorAll('.goal-number').forEach(el=>el.textContent=fmt(game.config.goal));
  start();dirty=true;return true;
}
function start(){
  soundscape.setPaused(false);void soundscape.unlock();lobby.hide();
  for(const el of $('game-shell').children)el.inert=false;
  modalMode=null;$('modal-shade').classList.add('hidden');game.setPaused(false);game.start();
  dirty=true;fitInsets();toast(`테리토스 ${String(matchStageId||1).padStart(2,'0')} · 빈 출격 대기 칸을 눌러 독태그를 배치하세요.`);beep('confirm');
}
function readyUp(){
  if(lobby.isOpen||modalMode)return;
  const value=!game.state.players[0].ready;
  if(command(game.setReady(0,value),value?'준비 완료 · 양쪽이 준비되면 액션을 시작합니다.':'준비 취소 · 명령을 수정할 수 있습니다.')){
    cancelInput();clearSelection();syncHighlights();
  }
}

function action(name,el){
  const u=game.state.units.find(u=>u.id===ui.selection?.id);
  if(name==='next-stage'){newGame({stageId:matchStageId+1});return}if(name==='home'){showLobby();return}if(name==='home-confirm'){requestHome();return}if(name==='start'){newGame();return}if(name==='help'){help();return}if(name==='close-modal'){closeModal();return}if(name==='new-game'){newGame();return}
  if(name==='restart-confirm'){openModal('restart',`<span class="modal-eyebrow">NEW OPERATION</span><h2 id="modal-title">새 작전을 시작할까요?</h2><p>진행 중인 경기는 종료됩니다.</p><div class="modal-actions"><button class="action-button" data-do="close-modal">현재 경기 계속</button><button class="action-button primary" data-do="new-game">새 작전</button></div>`);return}
  if(name==='deck'){deck();return}if(modalMode||lobby.isOpen)return;
  if(name==='tag'){armDeployment(el.dataset.id);return}
  if(name==='tag-info'){const id=el.dataset.id;if(!game.state.players[0].hand.includes(id))return;const flipped=flippedTag===id;ui.deployId=null;selectedTag=id;flippedTag=flipped?null:id;openPanel('hand');dirty=true;beep();return}
  if(name==='captain-info'&&u){const c=game.getCaptain(u.id);openModal('stats',`<span class="modal-eyebrow">CAPTAIN RECORD</span><h2 id="modal-title">${c.name} · ${c.role}</h2><div class="captain-record"><img src="${portrait(c.id,u.team)}" alt="">${tagBack(c)}</div><div class="modal-actions"><button class="action-button primary" data-do="close-modal">돌아가기</button></div>`);return}
  if(name==='shuffle'){if(command(game.shuffleHand(0),'손패 전체를 섞어 같은 수의 군번줄을 다시 받았습니다.')){selectedTag=null;flippedTag=null;ui.deployId=null;openPanel('hand')}return}
  if(name==='cancel-deploy'){command(game.cancelDeploy(0,el.dataset.id),'출격 예약 취소 · 자원 예약 해제');return}
  if(name==='captain'){selectCaptain(el.dataset.id);return}if(name==='hand'){openHand();return}
  if(name==='carrier-tab'){carrierTab=el.dataset.tab;dirty=true;beep();return}
  if(name==='mine'){const assignment=[...game.state.players[0].assignment];assignment[Number(el.dataset.index)]=!assignment[Number(el.dataset.index)];command(game.setMines(0,assignment),assignment.some(Boolean)?'다음 채굴 출발부터 새 배정을 적용합니다.':'기존 임무를 마친 트루퍼는 캐리어에서 대기합니다.');return}
  if(name==='upgrade'){const k=el.dataset.key;if(command(game.upgrade(0,k),`트루퍼 ${ {combat:'전투',mining:'마이닝',capacity:'생산 시설'}[k]} 강화 완료`)){upgradeFlash={key:k,until:performance.now()+850};}return}
  if(!u||u.team!==0)return;
  if(!canCommand()){toast('준비를 취소한 뒤 커맨드 페이즈에 명령하세요.',true);return;}
  if(name==='move'){hidePanel();ui.guardMode=false;ui.guardPreview=null;ui.focusTarget=null;syncHighlights();toast('파란색 이동 범위 안의 빈 타일을 선택하세요.');dirty=true}
  if(name==='attack'){hidePanel();ui.guardMode=false;ui.guardPreview=null;ui.showAttackRange=!ui.showAttackRange;syncHighlights();dirty=true;beep()}
  if(name==='guard'){
    if(game.state.phase!=='command')return;
    hidePanel();ui.guardMode=!ui.guardMode;ui.guardPreview=null;ui.showAttackRange=true;ui.focusTarget=null;syncHighlights();dirty=true;beep('select');
    if(ui.guardMode)toast('제압할 타일을 선택하세요. 빈 칸에도 미리 명령할 수 있습니다.');return;
  }
  if(name==='hold'){if(command(game.orderHold(0,u.id),'구역 제압 해제 예약 · 다음 액션부터 대기합니다.')){explicitMoves.delete(u.id);ui.guardMode=false;ui.guardPreview=null;syncHighlights()}return;}
  if(name==='withdraw'){if(command(game.queueWithdraw(0,u.id),'철수 예약 · 액션 페이즈에 복귀합니다.')){explicitMoves.delete(u.id);ui.guardMode=false;ui.guardPreview=null;field.pulseAt(u.x,u.y,'withdraw')}}
  if(name==='cancel'){if(command(game.cancelOrder(0,u.id),'캡틴 명령을 취소했습니다.')){explicitMoves.delete(u.id);ui.guardMode=false;ui.guardPreview=null;ui.focusTarget=null;syncHighlights()}}
}
function clearDragPreview(){
  if(dragPrevious){ui.selection=dragPrevious.selection;ui.deployId=dragPrevious.deployId;ui.showAttackRange=dragPrevious.showAttackRange;ui.guardMode=dragPrevious.guardMode;ui.panel=dragPrevious.panel;selectedTag=dragPrevious.selectedTag;flippedTag=dragPrevious.flippedTag;dragPrevious=null;}
  ui.dragging=false;ui.deployPreview=null;$('drag-tag').hidden=true;syncHighlights();dirty=true;
}
function cancelInput(forget=false){
  if(gestures?.held)suppressClickUntil=performance.now()+450;
  gestures?.cancel({forget});clearDragPreview();field.setHover(null);ui.hover=null;ui.guardPreview=null;
}
function surfaceAt(element){
  if(!element)return {source:'ui'};
  const tag=element.closest?.('.dogtag[data-do="tag"]');
  if(tag&&!tag.disabled&&!tag.closest('[inert]'))return {source:'tag',tag:tag.dataset.id};
  return {source:element.id==='battlefield'?'canvas':'ui'};
}
function pointerPoint(event,release=false){
  const surface=surfaceAt(release?document.elementFromPoint(event.clientX,event.clientY):event.target);
  return {id:event.pointerId,x:event.clientX,y:event.clientY,...surface,surface:surface.source};
}
function refreshCamera(){txt('zoom-label',`${Math.round(field.getView().zoom*100)}%`);field.setHover(null);ui.hover=null;}
function showDrag(id,p){
  if(!canCommand())return;
  if(!dragPrevious)dragPrevious={selection:ui.selection,deployId:ui.deployId,showAttackRange:ui.showAttackRange,selectedTag,flippedTag,guardMode:ui.guardMode,panel:ui.panel};
  hidePanel();selectedTag=id;flippedTag=null;ui.selection=null;ui.deployId=id;ui.showAttackRange=false;ui.guardMode=false;ui.guardPreview=null;ui.dragging=true;syncHighlights();
  const onField=surfaceAt(document.elementFromPoint(p.x,p.y)).source==='canvas',hit=onField?field.pick(p.x,p.y):null;
  const valid=hit?.kind==='tile'&&game.canDeploy(0,id,hit.x,hit.y);
  ui.deployPreview=hit?.kind==='tile'?{captainId:id,x:hit.x,y:hit.y,valid}:null;
  field.setHover(hit);const ghost=$('drag-tag'),c=game.getCaptain(id);
  if(ghost.dataset.id!==id){ghost.innerHTML=`<img src="${portrait(id)}" alt=""><strong>${c.name}</strong><small>◆ ${c.cost}</small>`;ghost.dataset.id=id;}
  ghost.hidden=!!valid;ghost.classList.toggle('invalid',!valid);ghost.style.left=`${p.x+18}px`;ghost.style.top=`${p.y-40}px`;
}
gestures=createGestures({
  pan:(x,y)=>{field.panBy(x,y);refreshCamera();},
  zoom:(factor,x,y)=>{field.zoomAt(factor,x,y);refreshCamera();},
  tap:p=>pick(field.pick(p.x,p.y)),tag:id=>armDeployment(id),preview:showDrag,
  drop:(id,p)=>{if(!modalMode&&reserveDeployment(id,field.pick(p.x,p.y)))dragPrevious=null;},
  invalid:()=>toast('배치를 취소했습니다. 점선 출입 타일에 놓아 주세요.'),
  clear:clearDragPreview,end:()=>{dirty=true;}
});
const shell=$('game-shell');
shell.addEventListener('pointerdown',event=>{
  if(event.button!==0&&event.pointerType==='mouse')return;
  const p=pointerPoint(event);if((modalMode||lobby.isOpen)&&p.source!=='ui')return;
  gestures.down(p);
  if(gestures.blocked)suppressClickUntil=performance.now()+450;
  if(p.source==='canvas'||p.source==='tag'){
    event.preventDefault();shell.setPointerCapture(event.pointerId);
    if(p.source==='canvas')$('battlefield').focus({preventScroll:true});
  }
});
shell.addEventListener('pointermove',event=>{
  if(gestures.held){gestures.move(pointerPoint(event));if(gestures.mode!=='ui')event.preventDefault();}
  else if(event.target.id==='battlefield'){
    const hit=field.pick(event.clientX,event.clientY);field.setHover(hit);ui.hover=hit;
    const selected=game.units(0,'captain').find(u=>u.id===ui.selection?.id);
    ui.guardPreview=ui.guardMode&&selected&&hit.kind==='tile'?{x:hit.x,y:hit.y,valid:!!guardPlan(game,selected,hit,explicitMoves.get(selected.id))}:null;
    ui.deployPreview=ui.deployId&&hit.kind==='tile'?{captainId:ui.deployId,x:hit.x,y:hit.y,valid:game.canDeploy(0,ui.deployId,hit.x,hit.y)}:null;
  }
});
shell.addEventListener('pointerup',event=>{
  const blocked=gestures.blocked;gestures.up(pointerPoint(event,true));
  if(blocked)suppressClickUntil=performance.now()+450;
  if(shell.hasPointerCapture(event.pointerId))shell.releasePointerCapture(event.pointerId);
});
shell.addEventListener('pointercancel',event=>{suppressClickUntil=performance.now()+450;gestures.lost(event.pointerId);});
shell.addEventListener('lostpointercapture',event=>{gestures.lost(event.pointerId);});
// PointerEvent clicks keep their id. Old MouseEvent clicks use the short fallback.
document.addEventListener('click',event=>{
  if(event.detail===0)return;
  if(gestures.suppressClick(event)||event.target.closest('.dogtag')||performance.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();}
},true);
$('battlefield').addEventListener('pointerleave',()=>{if(!gestures.held){field.setHover(null);ui.hover=null;ui.deployPreview=null;ui.guardPreview=null;}});
$('battlefield').addEventListener('wheel',event=>{if(modalMode||lobby.isOpen)return;event.preventDefault();field.zoomAt(Math.exp(-event.deltaY*.0015),event.clientX,event.clientY);refreshCamera();},{passive:false});
shell.addEventListener('contextmenu',event=>{if(event.target.id==='battlefield'||event.target.closest('.dogtag'))event.preventDefault();});
shell.addEventListener('dragstart',event=>event.preventDefault());
window.addEventListener('blur',()=>cancelInput(true));
window.addEventListener('pagehide',()=>cancelInput(true));
window.addEventListener('storage',event=>{if(event.key==='corium-profile-v1'&&lobby.isOpen){profile.refresh();lobby.render();}});
$('zoom-in-button').onclick=()=>{field.zoomAt(1.2);refreshCamera();beep();};
$('zoom-out-button').onclick=()=>{field.zoomAt(1/1.2);refreshCamera();beep();};
$('zoom-reset-button').onclick=()=>{field.resetView();refreshCamera();beep();};
$('settings-button').onclick=()=>{const open=$('settings-menu').hidden;$('settings-menu').hidden=!open;$('settings-button').setAttribute('aria-expanded',String(open));beep();};
function fitInsets(){
  const canvas=$('battlefield').getBoundingClientRect(),head=document.querySelector('.hud').getBoundingClientRect(),roster=document.querySelector('.roster-panel').getBoundingClientRect();
  field.setInsets({top:lobby.isOpen?18:Math.max(36,head.bottom-canvas.top+12),bottom:20,left:lobby.isOpen?20:Math.max(65,roster.right-canvas.left+7),right:20});
}

const shellObserver=new ResizeObserver(fitInsets);shellObserver.observe(shell);fitInsets();

document.addEventListener('click',event=>{const target=event.target.closest('[data-do]');if(target&&!target.disabled){target.classList.remove('pressed');void target.offsetWidth;target.classList.add('pressed');action(target.dataset.do,target)}});
$('deselect-button').onclick=()=>{cancelInput();clearSelection();beep('cancel')};
$('hand-close-button').onclick=()=>{cancelInput();clearSelection();beep('cancel')};
$('ready-button').onclick=readyUp;
$('home-button').onclick=requestHome;
$('routes-button').onclick=()=>{ui.showRoutes=!ui.showRoutes;dirty=true;beep()};
async function setSound(value){
  soundscape.setEnabled(value);
  try{localStorage.setItem('corium-sound',soundscape.enabled?'on':'off')}catch{}
  soundButton();
  if(soundscape.enabled){soundscape.setPaused(false);const started=await soundscape.unlock();if(started)beep('confirm');else toast('브라우저에서 오디오를 시작하지 못했습니다. 사운드 버튼을 다시 눌러 주세요.',true)}
}
$('sound-button').onclick=()=>setSound(!soundscape.enabled);

$('help-button').onclick=help;
$('pause-button').onclick=()=>modalMode==='pause'?closeModal():pause();
$('fullscreen-button').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('game-shell').requestFullscreen()}catch{toast('이 브라우저에서는 전체 화면을 지원하지 않습니다.')}};
document.addEventListener('keydown',event=>{
  if(event.repeat||['INPUT','TEXTAREA'].includes(event.target.tagName)||lobby.isOpen)return;
  if(event.key==='Escape'){event.preventDefault();cancelInput();if(modalMode&&modalMode!=='intro')closeModal();else clearSelection();return}
  if(event.code==='Space'&&(!modalMode||modalMode==='pause')){event.preventDefault();if(modalMode==='pause')closeModal();else if(!modalMode)pause();return}
  if(modalMode)return;const key=event.key.toLowerCase(),caps=game.units(0,'captain');
  if(['1','2','3'].includes(key)){const u=caps[Number(key)-1];if(u)selectCaptain(u.id)}
  else if(key==='c')selectCarrier(0);
  else if(key==='d')openHand();
  else if(key==='r')readyUp();
  else if(['m','e','g','h','w','x'].includes(key))action(({m:'move',e:'attack',g:'guard',h:'hold',w:'withdraw',x:'cancel'})[key]);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelInput(true);if(document.hidden&&!lobby.isOpen&&!modalMode&&['command','action'].includes(game.state.phase))pause('화면을 벗어나 작전을 자동으로 일시정지했습니다.')});
soundButton();html('help-button',icon('help'));html('fullscreen-button',icon('fullscreen'));html('pause-button',icon('pause'));
document.querySelectorAll('.goal-number').forEach(el=>el.textContent=fmt(game.config.goal));

let previousFrame=performance.now();
function frame(now){
  const dt=Math.max(0,Math.min(.25,(now-previousFrame)/1000));previousFrame=now;if(LandscapeGate.blocked()){requestAnimationFrame(frame);return}game.step(dt);
  const s=game.state;
  if(s.phase!==lastPhase||s.turn!==lastTurn){
    cancelInput();explicitMoves.clear();
    if(['command','action'].includes(s.phase)){
      const flash=$('phase-flash');flash.querySelector('span').textContent=`TURN ${String(s.turn).padStart(2,'0')}`;flash.querySelector('strong').textContent=s.phase==='command'?'COMMAND PHASE':'ACTION PHASE';flash.classList.remove('show');void flash.offsetWidth;flash.classList.add('show');
      if(s.phase==='action'){ui.focusTarget=null;ui.deployId=null;ui.guardMode=false;ui.guardPreview=null;hidePanel()}syncHighlights();
    }
    lastPhase=s.phase;lastTurn=s.turn;dirty=true;
  }
  for(const e of s.events){if(e.id<=lastEventId)continue;lastEventId=e.id;if(['death','deploy','draw','loot','guard'].includes(e.type))dirty=true}
  if(s.phase==='ended'&&!resultShown&&!lobby.isOpen)result();
  if(dirty||now-lastPaint>100){updateUI();lastPaint=now}
  if(toastEnd&&now>toastEnd){$('toast').classList.remove('show');toastEnd=0}
  ui.interactive=canCommand();
  if(upgradeFlash){const button=document.querySelector(`[data-do="upgrade"][data-key="${upgradeFlash.key}"]`);if(button)button.classList.toggle('upgrade-success',now<upgradeFlash.until);if(now>=upgradeFlash.until)upgradeFlash=null;}
  field.render(s,ui,now/1000);
  soundscape.setPaused(!lobby.isOpen&&(s.paused||!!modalMode||s.phase==='ended'));
  if(!lobby.isOpen)soundscape.update(s,{panFor:(x,y)=>{const point=field.screenPoint(x,y),rect=$('battlefield').getBoundingClientRect();return Math.max(-1,Math.min(1,((point.x-rect.left)/Math.max(1,rect.width)-.5)*1.7))}});
  requestAnimationFrame(frame);
}
showLobby();updateUI();requestAnimationFrame(frame);
