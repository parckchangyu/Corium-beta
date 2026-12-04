import {CAPTAINS, FACTIONS, factionCaptains} from './catalog.js';
import {STAGES, getStage} from './campaign.js';
import {META, PACKS} from './profile.js';

const screens = {home:'시즌 작전', deck:'덱 편성', shop:'보급 상점', settings:'설정'};
const glyphs = {
  home:'<circle cx="10" cy="10" r="7.2"/><path d="m13.6 6.4-2.1 5.1-5.1 2.1 2.1-5.1Z"/>',
  deck:'<path d="m2 6.5 8-4 8 4-8 4Zm.5 4L10 14l7.5-3.5m-15 4L10 18l7.5-3.5"/>',
  shop:'<path d="m2.5 6 7.5-4 7.5 4v8L10 18l-7.5-4Zm0 0L10 10l7.5-4M10 10v8M6.3 4l7.5 4"/>',
  settings:'<path d="M2 5.5h4m5 0h7M2 14.5h9m5 0h2"/><circle cx="8.5" cy="5.5" r="2.5"/><circle cx="13.5" cy="14.5" r="2.5"/>',
  currency:'<path d="m3 7 7-4 7 4-7 4Zm0 3 7 4 7-4m-14 3 7 4 7-4"/>',
  arrow:'<path d="M3 10h13m-5-5 5 5-5 5"/>',
  lock:'<path d="M6 8V6a4 4 0 0 1 8 0v2"/><rect x="4" y="8" width="12" height="9" rx="1.5"/><path d="M10 11.5v2"/>',
  check:'<path d="m3.5 10 4.4 4.5 8.6-9"/>',
  info:'<circle cx="10" cy="10" r="7.8"/><path d="M10 8.8v5M10 5.8v.5"/>',
  cross:'<path d="m5 5 10 10M15 5 5 15"/>',
  plus:'<path d="M10 4v12M4 10h12"/>',
  edit:'<path d="m3 13 9.5-9.5 4 4L7 17l-4 .5ZM10.5 5.5l4 4"/>',
  copy:'<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M4.5 13H3V3h10v1.5"/>',
  mixed:'<path d="M3 4h5v5H3zm9 0h5v5h-5zM3 12h5v5H3zm9 0h5v5h-5z"/>',
  union:'<path d="m2 7 8 5 8-5m-15 4 7 4 7-4M7 6l3-3 3 3-3 3Z"/>',
  blackcomet:'<path d="m2 13 7-10-1 6 8-6-4 7 6-2-9 9-5-1Z"/>',
  astra:'<path d="M10 18V8m0 6L4 9 2 3m2 6 2-5m4 10 6-5 2-6m-2 6-2-5M10 9 8 5m2 4 2-4"/>',
};
const statLabels = [['hp','체력'],['atk','공격력'],['def','방어율'],['rng','사거리'],['mov','이동력'],['spd','속도'],['cost','출격 비용']];
const byId = new Map(CAPTAINS.map(unit=>[unit.id,unit]));
const factionOf = id => FACTIONS.find(faction=>faction.id===id);
const icon = name => `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">${glyphs[name]}</svg>`;
const html = value => String(value).replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const num = value => String(value).padStart(2,'0');
const amount = value => Number(value).toLocaleString('ko-KR');
const theme = id => `style="--faction:${factionOf(id)?.color||'#d6b471'}"`;
const heading = (en,ko) => `<header class="v13-heading"><div class="v13-kicker">${en}</div><h1>${ko}</h1></header>`;
const action = (name,label,cls='',disabled=false) => `<button type="button" class="${cls}" data-lobby="${name}"${disabled?' disabled':''}>${label}</button>`;

export class Lobby {
  constructor({root,profile,portrait,onPlay,onSoundChange,getSoundEnabled,onClick}) {
    Object.assign(this,{root,profile,portrait,onPlay,onSoundChange,getSoundEnabled,onClick});
    this.screen='home';
    this.isOpen=false;
    this.message='';
    this.lastPreset={};
    this.packId='mixed';
    this.drawLocked=false;
    this.drawResult=null;
    root.addEventListener('click',event=>{
      const target=event.target.closest('button[data-lobby]');
      if(!target||target.disabled||!root.contains(target))return;
      this.onClick?.();
      this.act(target.dataset.lobby,target.dataset.id);
    });
    root.addEventListener('change',event=>{
      if(event.target.matches('select[data-lobby="preset"]')){
        this.onClick?.();
        this.act('preset',event.target.value);
      }
    });
    root.addEventListener('submit',event=>{
      event.preventDefault();
      const form=event.target;
      this.onClick?.();
      if(form.matches('.v13-rename')){
        const result=profile.renamePreset(form.elements.presetName.value);
        if(!result.ok){form.querySelector('[role=status]').textContent=result.reason;return;}
        this.closeDialog();
        this.message='프리셋 이름을 저장했습니다.';
      } else if(form.matches('.master-form')){
        const result=profile.unlockMaster(form.elements.pin.value);
        this.message=result.ok?'마스터 모드를 켰습니다.':result.reason;
      } else return;
      this.render();
    });
  }
  show(screen='home') {
    this.isOpen=true;
    this.root.hidden=false;
    this.root.parentElement.classList.add('is-lobby');
    this.navigate(screen);
  }
  hide() {
    this.closeDialog();
    this.isOpen=false;
    this.root.hidden=true;
    this.root.parentElement.classList.remove('is-lobby');
  }
  navigate(screen) {
    this.closeDialog();
    this.screen=Object.hasOwn(screens,screen)?screen:'home';
    this.message='';
    this.render();
  }
  get preset(){return this.profile.state.presets.find(slot=>slot.id===this.profile.state.activePresetId);}
  face(id){return `<img src="${html(this.portrait(id,0))}" alt="" draggable="false">`;}
  toggle(id) {
    const {deck,faction,owned}=this.profile.state,unit=byId.get(id);
    if(!unit||unit.faction!==faction||!owned.includes(id))return;
    const present=deck.includes(id);
    if(!present&&deck.length===META.deckSize){
      this.message='편성 슬롯이 가득 찼습니다. 편성한 캡틴을 눌러 한 자리를 비우세요.';
      return;
    }
    const result=this.profile.setDeck(present?deck.filter(member=>member!==id):[...deck,id]);
    this.message=result.ok?'':result.reason;
  }
  changePreset(id){
    const result=this.profile.selectPreset(id);
    this.message=result.ok?'':result.reason;
    if(result.ok)this.lastPreset[this.preset.faction]=this.preset.id;
  }
  act(name,id) {
    if(Object.hasOwn(screens,name)){this.navigate(name);return;}
    this.message='';
    const state=this.profile.state;
    switch(name){
      case 'play': {
        const stageId=state.campaign.selectedStage;
        const check=this.profile.canStart(stageId);
        if(check.ok){
          this.onPlay({deckIds:[...this.profile.state.deck],stageId,presetId:this.profile.state.activePresetId});
          return;
        }
        this.message=check.reason;
        break;
      }
      case 'stage': {
        const result=this.profile.selectStage(Number(id));
        if(!result.ok)this.message=result.reason;
        break;
      }
      case 'preset': this.changePreset(id);break;
      case 'faction':{
        const first=state.presets.find(slot=>slot.faction===id);
        if(first)this.changePreset(this.lastPreset[id]||first.id);
        break;
      }
      case 'toggle': this.toggle(id);break;
      case 'remove': if(state.deck.includes(id))this.toggle(id);break;
      case 'fill': {
        const available=factionCaptains(state.faction)
          .filter(unit=>state.owned.includes(unit.id)&&!state.deck.includes(unit.id))
          .map(unit=>unit.id);
        const result=this.profile.setDeck([...state.deck,...available].slice(0,META.deckSize));
        if(!result.ok)this.message=result.reason;
        break;
      }
      case 'dismiss-feedback': break;
      case 'info': this.unitInfo(id);return;
      case 'rename': this.rename();return;
      case 'copy': {
        const target=state.presets.find(slot=>slot.faction===this.preset.faction&&slot.id!==this.preset.id);
        if(!target)return;
        if(target.deck.length){
          this.openDialog('프리셋 복사',`<p>‘${html(target.name)}’의 캡틴 ${target.deck.length}명을 현재 편성으로 교체합니다.</p><div class="v13-dialog-actions">${action('close-dialog','취소','v13-secondary')}<button type="button" data-lobby="confirm-copy" data-id="${target.id}" class="v13-primary">교체하고 복사</button></div>`);
          return;
        }
        this.copyTo(target.id);break;
      }
      case 'confirm-copy': this.closeDialog();this.copyTo(id);break;
      case 'close-dialog': this.closeDialog();return;
      case 'pack': {
        if(!PACKS.some(pack=>pack.id===id))return;
        this.packId=id;
        this.drawResult=null;
        break;
      }
      case 'draw': {
        if(this.drawLocked)return;
        const result=this.profile.draw(this.packId);
        if(!result.ok){this.message=result.reason;break;}
        this.drawLocked=true;
        this.drawResult=result;
        setTimeout(()=>{this.drawLocked=false;if(this.isOpen&&this.screen==='shop')this.render();},600);
        break;
      }
      case 'sound': this.onSoundChange(!this.getSoundEnabled());break;
      case 'master-off': this.profile.disableMaster();this.message='마스터 모드를 껐습니다.';break;
      default:return;
    }
    this.render();
  }
  copyTo(id){
    const result=this.profile.copyPreset(id);
    const target=this.profile.state.presets.find(slot=>slot.id===id);
    this.message=result.ok?`‘${target.name}’에 편성을 복사했습니다.`:result.reason;
  }
  closeDialog(){this.root.querySelector('dialog[open]')?.close();}
  openDialog(title,body){
    this.closeDialog();
    const dialog=document.createElement('dialog');
    dialog.className='v13-dialog';
    dialog.setAttribute('aria-labelledby','v13-dialog-title');
    dialog.innerHTML=`<div class="v13-dialog-head"><h2 id="v13-dialog-title">${html(title)}</h2><button type="button" data-lobby="close-dialog" aria-label="닫기">${icon('cross')}</button></div>${body}`;
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
    this.root.append(dialog);
    dialog.showModal();
  }
  rename(){
    this.openDialog('프리셋 이름 변경',`<form class="v13-rename"><label for="v13-preset-name">프리셋 이름</label><input id="v13-preset-name" name="presetName" maxlength="24" value="${html(this.preset.name)}" required autocomplete="off"><p role="status"></p><div class="v13-dialog-actions">${action('close-dialog','취소','v13-secondary')}<button type="submit" class="v13-primary">저장</button></div></form>`);
    const input=this.root.querySelector('.v13-rename input');
    input.focus();input.select();
  }
  unitInfo(id){
    const unit=byId.get(id);
    if(!unit)return;
    this.openDialog('캡틴 정보',`<div class="v13-unit-file" ${theme(unit.faction)}>${this.face(id)}<div><span class="v13-unit-faction">${factionOf(unit.faction).name}</span><h3>${unit.name}</h3><p>${unit.role}</p></div></div><dl class="v13-unit-stats">${statLabels.map(([key,label])=>`<div><dt>${label}</dt><dd>${unit[key]}${key==='def'?'%':''}</dd></div>`).join('')}</dl>`);
  }
  home() {
    const {campaign,deck,presets,activePresetId}=this.profile.state;
    const stage=getStage(campaign.selectedStage),enemy=factionOf(stage.enemyFaction);
    const check=this.profile.canStart(stage.id);
    return `<section class="v13-planet" aria-label="시즌 1 테리토스">
      <div class="v13-planet-art" aria-hidden="true"></div>
      <div class="v13-planet-text"><div class="v13-season"><i></i>SEASON 01</div><h1 lang="en">TERRITOS</h1><h2>테리토스 원정</h2><p>대규모 코리움 광맥이 발견된 테리토스. 세 진영의 함대가 채굴권을 두고 집결합니다. 첫 탐사부터 행성 최후의 거점까지, 원정대를 지휘하세요.</p></div>
    </section>
    <section class="v13-route" aria-label="시즌 스테이지"><div class="v13-section-title"><h2>작전 경로</h2><small><b>${num(campaign.cleared.length)}</b> / ${num(STAGES.length)} 클리어</small></div>
      <div class="v13-stage-strip">${STAGES.map(s=>{
        const cleared=campaign.cleared.includes(s.id),unlocked=this.profile.isStageUnlocked(s.id);
        const status=cleared?'클리어':unlocked?'도전 가능':'잠김';
        return `<button type="button" data-lobby="stage" data-id="${s.id}" aria-pressed="${s.id===stage.id}" aria-label="${s.id}단계 ${s.name} · ${status}" title="${s.name} · ${status}" class="${cleared?'cleared':''}" ${unlocked?'':'disabled'}><b>${num(s.id)}</b>${icon(cleared?'check':unlocked?'arrow':'lock')}</button>`;
      }).join('')}</div></section>
    <section class="v13-briefing" aria-label="선택한 작전"><div class="v13-objective">
      <div class="v13-kicker">MISSION ${num(stage.id)}</div><h2>${stage.name}</h2><p>${stage.description}</p>
      <div class="v13-mission-stats"><span>적 진영<strong ${theme(enemy.id)}>${icon(enemy.id)}${enemy.name}</strong></span><span>채굴 목표<strong>${amount(stage.goal)} 코리움</strong></span><span>난이도<strong>${stage.id} / 10</strong></span></div>
    </div><div class="v13-launch"><label for="v13-home-preset">출격 프리셋 <b>${deck.length} / 8</b></label>
      <select id="v13-home-preset" data-lobby="preset">${FACTIONS.map(f=>`<optgroup label="${f.name}">${presets.filter(slot=>slot.faction===f.id).map(slot=>`<option value="${slot.id}"${slot.id===activePresetId?' selected':''}>${html(slot.name)} · ${slot.deck.length}/8</option>`).join('')}</optgroup>`).join('')}</select>
      ${action('play','작전 개시','v13-primary',!check.ok)}
      ${check.ok?'':`<div class="v13-block-reason">${html(check.reason)} ${action('deck','편성하기')}</div>`}
    </div></section>`;
  }
  deck() {
    const {owned,deck,faction,presets,activePresetId}=this.profile.state;
    const units=factionCaptains(faction),valid=this.profile.validateDeck();
    const chosen=factionOf(faction);
    this.lastPreset[faction]=activePresetId;
    return `<div class="v13-deck" ${theme(faction)}>
      <div class="v13-page-head">${heading('FLEET COMMAND','덱 편성')}<div class="v13-save-indicator">${icon('check')} ${this.profile.storageError?'저장 대기':'자동 저장'}</div></div>
      <div class="v13-factions" role="group" aria-label="진영 선택">${FACTIONS.map(f=>`<button type="button" data-lobby="faction" data-id="${f.id}" aria-pressed="${f.id===faction}" ${theme(f.id)}>${icon(f.id)}${f.name}</button>`).join('')}</div>
      <div class="v13-deck-grid">
        <section class="v13-manifest"><div class="v13-section-title"><h2>출격 프리셋</h2><div class="v13-tools"><button type="button" data-lobby="rename" aria-label="프리셋 이름 변경" title="이름 변경">${icon('edit')}<span>이름 변경</span></button><button type="button" data-lobby="copy" aria-label="다른 프리셋으로 편성 복사" title="다른 프리셋에 복사">${icon('copy')}<span>복사</span></button></div></div>
        <div class="v13-presets" role="group" aria-label="프리셋 선택">${presets.filter(slot=>slot.faction===faction).map((slot,i)=>`<button type="button" data-lobby="preset" data-id="${slot.id}" aria-pressed="${slot.id===activePresetId}" title="${html(slot.name)}"><small>${num(i+1)}</small><b>${html(slot.name)}</b></button>`).join('')}</div>
        <div class="v13-slots" aria-label="출격 캡틴 8칸">${Array.from({length:META.deckSize},(_,i)=>{
          const unit=byId.get(deck[i]);
          return unit?`<button type="button" data-lobby="remove" data-id="${unit.id}" aria-label="${unit.name} 편성에서 제외">${this.face(unit.id)}<small>${num(i+1)}</small><strong>${unit.name}</strong></button>`:`<div class="v13-empty"><small>${num(i+1)}</small>${icon('plus')}<span>빈 슬롯</span></div>`;
        }).join('')}</div>
        <div class="v13-deck-status"><b>${deck.length} / 8</b><span>${valid.ok?'출격 준비 완료':html(valid.reason)}</span>${deck.length<META.deckSize?action('fill','빈칸 채우기','v13-fill'):''}</div></section>
        <section class="v13-collection"><div class="v13-section-title"><h2>${chosen.name} 컬렉션</h2><small><b>${units.filter(c=>owned.includes(c.id)).length}</b> / ${units.length} 보유</small></div>
        <p class="v13-hint">카드를 눌러 편성하거나 제외하세요.</p><div class="v13-cards">${units.map(unit=>{
          const has=owned.includes(unit.id),on=deck.includes(unit.id),label=on?'편성에서 제외':'덱에 편성';
          return `<article class="v13-card ${on?'in-deck':''} ${has?'':'unowned'}"><button type="button" class="v13-card-main" data-lobby="toggle" data-id="${unit.id}" aria-pressed="${on}" aria-label="${unit.name} · ${has?label:'미보유'}" ${has?'':'disabled'}>${this.face(unit.id)}<span class="v13-card-mark">${icon(on?'check':has?'plus':'lock')}</span><strong>${unit.name}</strong><small>${has?(on?'편성 중':'보유'):'미보유'}</small></button><button type="button" class="v13-card-info" data-lobby="info" data-id="${unit.id}" aria-label="${unit.name} 능력치 보기" title="능력치 보기">${icon('info')}</button></article>`;
        }).join('')}</div></section>
      </div></div>`;
  }
  shop(){
    const pack=PACKS.find(p=>p.id===this.packId),free=this.profile.master;
    const result=this.drawResult,unit=result&&byId.get(result.captainId);
    const enough=free||this.profile.state.credits>=pack.cost;
    const preview=unit||factionCaptains(pack.faction||'union')[pack.faction==='astra'?1:3];
    return `<div class="v13-shop">${heading('SUPPLY DEPOT','보급 상점')}
      <div class="v13-packs" role="group" aria-label="보급팩 선택">${PACKS.map(p=>`<button type="button" data-lobby="pack" data-id="${p.id}" aria-pressed="${p.id===pack.id}" ${theme(p.faction)}><i>${icon(p.id)}</i><span><b>${p.name}</b><small>${free?'무료 · 테스트':amount(p.cost)+' 크레딧'}</small></span></button>`).join('')}</div>
      <div class="v13-store-grid" ${theme(pack.faction)}>
        <div class="v13-pack-art ${this.drawLocked?'revealing':''}">${this.face(preview.id)}<div><div class="v13-kicker">${unit?(result.duplicate?'중복 모집':'신규 영입'):'CAPTAIN SUPPLY'}</div><h2>${unit?unit.name:pack.name}</h2><p>${unit?unit.role:pack.description}</p></div></div>
        <section class="v13-order"><div class="v13-kicker">RECRUITMENT</div><h2>${pack.name}</h2><p>${pack.faction?factionOf(pack.faction).name+' 캡틴 10명':'세 진영의 캡틴 30명'} 중 한 명을 균등한 확률로 모집합니다.</p>
        <dl><div><dt>캡틴 1명당 확률</dt><dd>${pack.faction?'1/10 · 10%':'1/30 · 약 3.33%'}</dd></div><div><dt>1회 모집</dt><dd>${free?'무료 · 테스트':amount(pack.cost)+' 크레딧'}</dd></div><div><dt>중복 환급</dt><dd>${free?'0 크레딧 · 테스트':META.duplicateRefund+' 크레딧'}</dd></div></dl>
        ${action('draw',this.drawLocked?'모집 완료':enough?'캡틴 모집':'보급 크레딧 부족','v13-primary',this.drawLocked||!enough)}
        <p class="v13-draw-status" role="status">${unit?(result.duplicate?`이미 보유한 ${unit.name} · ${result.refund} 크레딧 환급`:`${unit.name} 영입 완료`):`작전 승리 시 +${META.winReward} 크레딧`}</p></section>
      </div></div>`;
  }
  settings(){
    const master=this.profile.master,sound=this.getSoundEnabled();
    return `${heading('SYSTEM CONTROL','설정')}<div class="settings-stack"><section><div><h2>게임 사운드</h2><p>전장 효과음과 메뉴 조작음</p></div><button type="button" data-lobby="sound" class="lobby-switch" role="switch" aria-checked="${sound}">${sound?'켜짐':'꺼짐'}</button></section>
      <section><div><h2>마스터 모드</h2><p>이번 접속 동안 크레딧을 사용하지 않고 캡틴을 모집합니다.</p></div>${master?action('master-off','모드 끄기','v13-secondary'):`<form class="master-form"><label for="master-pin">테스트 PIN</label><input id="master-pin" name="pin" type="password" inputmode="numeric" maxlength="4" required autocomplete="off"><button type="submit" class="v13-secondary">잠금 해제</button></form>`}</section></div>`;
  }
  render(){
    if(!this.isOpen||this.root.querySelector('dialog[open]'))return;
    const oldBody=this.root.querySelector('.lobby-content');
    const scroll=oldBody?.dataset.screen===this.screen?oldBody.scrollTop:0;
    const active=this.root.contains(document.activeElement)?document.activeElement:null;
    const actionName=active?.dataset.lobby,id=active?.dataset.id;
    const credits=this.profile.state.credits;
    this.root.innerHTML=`<aside class="lobby-side"><div class="lobby-wordmark"><i aria-hidden="true"></i>CORIUM</div>
      <nav aria-label="메인 탐색">${Object.entries(screens).map(([key,label])=>`<button type="button" data-lobby="${key}" aria-current="${this.screen===key?'page':'false'}">${icon(key)}<span>${label}</span></button>`).join('')}</nav>
      <div class="lobby-version"><i></i>LOCAL AI<span>v0.13</span></div></aside>
      <div class="lobby-main"><header class="lobby-top"><span>작전 사령부 <b>/</b> <em>${screens[this.screen]}</em></span><div>${icon('currency')} 보급 크레딧 <strong>${amount(credits)}</strong>${this.profile.master?'<small>테스트</small>':''}</div></header>
      <div class="lobby-content" data-screen="${this.screen}">${this[this.screen]()}${this.profile.storageError?'<div class="v13-storage-warning" role="status">이 브라우저에서 진행 상황을 저장할 수 없습니다.</div>':''}</div>
      ${this.message?`<div class="v13-feedback" role="status">${html(this.message)} <button type="button" data-lobby="dismiss-feedback" aria-label="알림 닫기">${icon('cross')}</button></div>`:''}</div>`;
    this.root.querySelector('.lobby-content').scrollTop=scroll;
    if(actionName){
      const candidates=this.root.querySelectorAll('[data-lobby]');
      Array.from(candidates).find(el=>el.tagName===active.tagName&&el.dataset.lobby===actionName&&el.dataset.id===id&&!el.disabled)?.focus({preventScroll:true});
    }
  }
}
