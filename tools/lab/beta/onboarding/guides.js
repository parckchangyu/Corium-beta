// Guides observe a rendered screen or a committed result. They never synthesize
// taps, buy supplies, spend fragments, change the squad, or start a battle.
globalThis.TrainingProfile=(()=>{
  const {get,save,claim,read,edit}=TrainingProgress;
  const titles={stages:'작전 선택',archive:'전술 교범',deck:'스쿼드 편성',elites:'세력 본부',skills:'스킬 교본',shop:'보급고'};
  const tours={
    stages:[
      ['.operationModes','플레이 방식','캠페인에서 지역별 작전을 진행하거나 AI 대전에서 매번 다른 편성에 도전하세요'],
      ['[data-stage][aria-pressed=true],.arenaZones [aria-pressed=true]','전장 선택','지역마다 지형이 달라요\n캠페인에서는 한 스테이지를 깨면 같은 지역의 다음 스테이지가 열려요'],
      ['#go','출격 준비','같은 세력의 엘리트 5명을 편성하면 출격할 수 있어요']],
    archive:[
      ['.guideLayout nav button[aria-pressed=true]','궁금한 규칙 찾기','주제 목록을 옆으로 밀어 이동과 공격, 경계, 채굴 규칙을 찾아보세요'],
      ['.guidePager','교범 넘기기','화살표를 누르거나 본문을 옆으로 밀어 다음 주제로 넘어가세요']],
    deck:[
      ['.factionTabs [aria-pressed=true]','세력 선택','한 세력에서 5명을 고르세요\n대기 명단의 ＋로 태우고 탑승 명단의 −로 내릴 수 있어요'],
      ['#squadCaptain,.boardedGrid > :first-child','캡틴 지정','첫 번째 탑승석의 이름을 눌러 캡틴을 정하세요\n출격한 캡틴은 11라운드부터 특수 명령을 쓸 수 있어요'],
      ['#autoFill','자동 편성','조합이 고민될 때 추천 명단을 먼저 확인하세요\n적용해야 현재 편성이 바뀌어요']],
    elites:[
      ['.houseTabs [aria-pressed=true],.eliteFactionLine','세력과 엘리트','세력별 명단에서 원하는 엘리트를 고르면 능력치와 보유 스킬을 볼 수 있어요'],
      ['#eliteQuery,#sheetInfo','모집과 성장','이름이나 스킬로 찾아보세요\n엘리트 정보에서 획득 경로를 확인하고 전용 조각으로 레벨을 올리세요']],
    skills:[
      ['.bookTabs [aria-pressed=true],.bookDetail h2','스킬 분류','자동으로 발동하는 패시브, 직접 쓰는 액티브, 캡틴의 특수 명령을 살펴보세요'],
      ['#skillSearch,.demoBox','시연 보기','스킬이나 엘리트 이름으로 검색한 뒤 스킬을 선택하면 발동 조건과 전장 시연을 볼 수 있어요']],
    shop:[
      ['[data-pack="mixed"][data-count="1"]','통합 상자','여러 세력에서 한 명을 모집해요\n열기 전에 횟수와 골드 비용을 확인하세요'],
      ['.packs section:nth-child(2) h3','세력 상자','원하는 세력의 상자를 골라 모집할 수 있어요\n상품 목록은 옆으로 밀어 보세요'],
      ['.packs section:nth-child(2) [data-count="10"]','10회 모집','이미 보유한 엘리트가 나오면 한 명당 전용 조각 10개를 받아요']]
  };
  const active=()=>menu==='training'||globalThis.Training?.active?.()||$('main').classList.contains('hide');
  let current=null,replayPage='';
  function close(){
    if(!current)return;
    const {dialog,controller,scroll}=current;current=null;
    controller.abort();dialog.close();dialog.remove();
    for(const [node,x,y] of scroll)if(node.isConnected){node.scrollLeft=x;node.scrollTop=y}
  }
  function panel(label,html,cancel=close){
    close();
    const dialog=document.createElement('dialog'),controller=new AbortController();
    dialog.id='onboarding';dialog.setAttribute('aria-label',label);
    dialog.innerHTML='<i class="guideSpot" aria-hidden="true" hidden></i><section aria-live="polite">'+html+'</section>';
    const scroll=[pane,...pane.querySelectorAll('.packs,.guideLayout nav,.eliteDossierRead,.reportScroll')]
      .map(node=>[node,node.scrollLeft,node.scrollTop]);
    current={dialog,controller,scroll};
    dialog.oncancel=e=>{e.preventDefault();cancel()};
    // Escape belongs to this dialog, not the global return-to-home handler.
    dialog.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
    document.body.append(dialog);dialog.showModal();
    return current;
  }
  function offer(onChosen){
    if(active()||!activeProfile||!profileData)return;
    const {dialog}=panel('튜토리얼 선택',
      '<small>CORIUM　/　첫 작전</small><h2>튜토리얼을 진행하시겠습니까?</h2>'+
      '<p>훈련에서 출격과 전투를 직접 익혀 보세요<br>언제든 훈련 목록에서 다시 시작할 수 있어요</p><label class="guideOption"><input type="checkbox" data-skip-tips>건너뛰어도 메뉴와 첫 전투 안내 받기</label>'+
      '<footer><button data-guide-skip>건너뛰기</button><button data-guide-start autofocus>훈련 시작</button></footer>',()=>choose(false));
    async function choose(start){
      if(dialog.hasAttribute('aria-busy'))return;
      dialog.setAttribute('aria-busy','true');
      const ok=await edit(book=>{book.guides=start||dialog.querySelector('[data-skip-tips]').checked;return true});
      if(!dialog.open)return;
      if(!ok){
        dialog.removeAttribute('aria-busy');
        dialog.querySelector('p').textContent='선택을 저장하지 못했어요. 저장 공간을 확인하고 다시 시도해 주세요';
        return;
      }
      onChosen?.();
      close();
      if(start)showMenu('training');
    }
    dialog.querySelector('[data-guide-skip]').onclick=()=>choose(false);
    dialog.querySelector('[data-guide-start]').onclick=()=>choose(true);
  }
  function settings(){
    const anchor=pane.querySelector('h2');
    if(!anchor||$('guideToggle'))return;
    anchor.insertAdjacentHTML('afterend',
      '<div class="settingRow guideSettings"><span>메뉴 · 상황별 자동 안내</span>'+
      '<button type="button" id="guideToggle" aria-label="메뉴 · 상황별 자동 안내"></button>'+
      '<button type="button" id="guideReplay">안내 다시 보기</button></div>');
    const toggle=$('guideToggle');
    function sync(){
      const enabled=read().guides;
      toggle.setAttribute('aria-pressed',String(enabled));toggle.textContent=enabled?'켜짐':'꺼짐';
    }
    sync();
    toggle.onclick=async()=>{
      toggle.disabled=true;
      const enable=!read().guides;
      if(!await edit(book=>{book.guides=enable;return true}))toast('안내 설정을 저장하지 못했어요','error');
      sync();toggle.disabled=false;
    };
    $('guideReplay').onclick=()=>{
      const {dialog}=panel('안내 다시 보기',
        '<small>메뉴 안내</small><h2>안내 다시 보기</h2><div class="guidePages">'+
        Object.entries(titles).map(([page,title])=>'<button data-guide-page="'+page+'">'+title+'</button>').join('')+
        '</div><footer><button data-guide-reset>안내 기록 초기화</button><button data-guide-close>닫기</button></footer>');
      dialog.querySelector('[data-guide-close]').onclick=close;
      dialog.querySelector('[data-guide-reset]').onclick=async e=>{
        const b=e.currentTarget;b.disabled=true;
        const ok=await edit(book=>{book.seen=[];return true});
        if(!dialog.open)return;
        close();
        toast(ok?'메뉴와 상황별 안내 기록만 지웠어요':'안내 기록을 지우지 못했어요');
      };
      for(const b of dialog.querySelectorAll('[data-guide-page]'))b.onclick=()=>{
        close();replayPage=b.dataset.guidePage;showMenu(replayPage);
      };
    };
  }
  function position(dialog,target){
    if(!dialog.open||LandscapeGate.blocked())return;
    const spot=dialog.firstElementChild,box=dialog.lastElementChild;
    const r=target.getBoundingClientRect(),gap=14;
    const W=dialog.clientWidth,H=dialog.clientHeight;
    const style=getComputedStyle(dialog),minX=parseFloat(style.paddingLeft),maxX=W-parseFloat(style.paddingRight)-box.offsetWidth;
    const minY=parseFloat(style.paddingTop),maxY=H-parseFloat(style.paddingBottom)-box.offsetHeight;
    const w=box.offsetWidth,h=box.offsetHeight;
    const cx=(r.right+r.left-w)/2,cy=(r.top+r.bottom-h)/2;
    const candidates=[[r.right+gap,cy],[r.left-gap-w,cy],[cx,r.bottom+gap],[cx,r.top-gap-h]];
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    let best,score=Infinity;
    for(const [x,y] of candidates){
      const left=clamp(x,minX,maxX),top=clamp(y,minY,maxY);
      const overlap=Math.max(0,Math.min(left+w,r.right+gap)-Math.max(left,r.left-gap))*
        Math.max(0,Math.min(top+h,r.bottom+gap)-Math.max(top,r.top-gap));
      const cost=overlap+Math.abs(left-x)+Math.abs(top-y);
      if(cost<score){score=cost;best={left,top}}
    }
    Object.assign(spot.style,{top:r.top-4+'px',left:r.left-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    box.style.left=best.left+'px';box.style.top=best.top+'px';
  }
  function tour(title,rows,marks=[]){
    const steps=rows.map(([selector,...copy])=>[document.querySelector(selector),...copy]).filter(([el])=>el);
    if(!steps.length||current||active()||document.querySelector('dialog[open]'))return;
    const {dialog,controller}=panel(title,'<small></small><h2></h2><p></p><footer>'+
      '<button data-guide-skip>건너뛰기</button><button data-guide-prev>이전</button>'+
      '<button data-guide-next autofocus>다음</button></footer>');
    dialog.dataset.guide=marks[0]||'replay';
    dialog.firstElementChild.hidden=false;
    const prev=dialog.querySelector('[data-guide-prev]'),next=dialog.querySelector('[data-guide-next]');
    let index=0;
    function place(){
      if(!dialog.open)return;
      const el=steps[index][0];
      if(!el.isConnected)return close();
      position(dialog,el);
    }
    function move(n){
      index=n;
      const [target,heading,copy]=steps[n];
      dialog.querySelector('small').textContent=title+(steps.length>1?'　'+(n+1)+' / '+steps.length:'');
      dialog.querySelector('h2').textContent=heading;
      dialog.querySelector('p').textContent=copy;
      prev.hidden=!n;next.textContent=n+1===steps.length?'확인':'다음';
      target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      place();requestAnimationFrame(place);
    }
    dialog.querySelector('[data-guide-skip]').onclick=close;
    prev.onclick=()=>move(index-1);
    next.onclick=()=>index+1===steps.length?close():move(index+1);
    window.addEventListener('resize',()=>requestAnimationFrame(place),{signal:controller.signal});
    move(0);
    // The panel underneath may still be completing its entrance animation.
    setTimeout(place,380);
    if(marks.length)edit(book=>{
      book.seen=[...new Set([...book.seen,...marks])];
      return true;
    });
  }
  function hints(rows){
    const book=read();
    if(!book.guides||active())return;
    const events=rows.filter(([id])=>!book.seen.includes(id));
    if(events.length)tour('실전 안내',events.map(([, ...row])=>row),events.map(([id])=>id));
  }
  function report(){
    if(!state?.attempt||state.attempt.test||state.attempt.profile!==activeProfile||!state.receipt)return;
    const {receipt:r,winner}=state,rows=[];
    if(winner===0)rows.push(['win','.reportReward','첫 승리','승리 보상과 전투 기록을 확인하세요\n스쿼드 기록에서 엘리트별 활약도 볼 수 있어요']);
    if(winner===1)rows.push(['loss','.squadReport h3','첫 패배','스쿼드 기록에서 피해를 많이 받은 엘리트를 확인해 보세요\n다음에는 이동할 칸이나 출격 순서를 바꿔 보세요']);
    if(r.captain)rows.push(['captain','.reportReward','캡틴 조각 +1','출격한 캡틴 '+unitById(r.captain).name+'의 조각을 받았어요\n세력 본부에서 모은 조각을 확인하세요']);
    if(r.level>r.prior)rows.push(['commander','#commanderProgress','지휘관 레벨 상승','전투 경험치로 지휘관 레벨이 올랐어요\n레벨 보상 골드가 함께 지급됐어요']);
    hints(rows);
  }
  function screen(){
    if(current&&current.dialog.dataset.guide)close();
    if(active())return;
    if(menu==='settings')return settings();
    const manual=replayPage===menu;replayPage='';
    const book=read();
    if(!manual&&!book.guides)return;
    if(menu==='result')return report();
    if(Object.hasOwn(tours,menu)&&(manual||!book.seen.includes(menu)))
      return tour(titles[menu],tours[menu],manual?[]:[menu]);
    if(menu==='stages'&&!arenaOpen&&stage>5){
      const zone=sectorFor(stage);
      hints([[zone.terrain,'.regionBrief',zone.name+' 첫 진입',zone.rule]]);
    }
  }
  function duplicate(results){
    if(menu!=='shop'||active())return;
    const r=results.find(r=>r.duplicate&&r.fragments>0);
    // The shop redraws the offer list as soon as SupplyReveal.open resolves.
    if(r)queueMicrotask(()=>hints([['duplicate','#menuElites','전용 조각 +'+r.fragments,
      unitById(r.id).name+' 중복 모집으로 전용 조각을 받았어요\n세력 본부에서 레벨을 올릴 때 사용하세요']]));
  }
  function growth(action,unit){
    if(menu!=='elites'||active())return;
    if(action==='up')hints([['up','#eliteLevel','엘리트 레벨 상승',unit.name+'의 능력치가 올랐어요\n초록색 숫자가 성장한 만큼의 증가량이에요']]);
    if(action==='promote')hints([['promote','#eliteExhibit .eliteModelStage','승급 완료','새 외형을 해금했어요\n레벨을 초기화해도 승급 외형은 유지돼요']]);
  }
  return Object.freeze({get,save,claim,offer,screen,duplicate,growth});
})();
