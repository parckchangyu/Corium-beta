// Course order and progress share stable IDs with the portable reward ledger.
globalThis.Training=(()=>{
  const emblems=['mission','mine','deploy','route','strike','pin','guard','spark','crate','crown','deck'];
  const topics=[
    ['전장 살펴보기','캐리어와 광산을 찾고 승리 조건을 익혀요'],
    ['코리움 채굴','광산을 지정하고 수송대를 따라가요'],
    ['첫 출격','토큰을 뒤집고 엘리트를 출격시켜요'],
    ['이동과 명령','이동 경로와 동시 행동을 확인해요'],
    ['공격과 순서','이동과 공격 순서를 바꿔 봐요'],
    ['공격 판정','예측 공격과 사거리 이탈을 실험해요'],
    ['경계','경계 전후의 피해를 비교해요'],
    ['병과와 스킬','여섯 병과의 전투를 보고 스킬을 써 봐요',['병과별 전투와 스킬','명령 ① ② ③','긴급 회피와 추격']],
    ['캐리어와 자원','캐리어를 지키고 수송을 지휘해요',['트루퍼 운용','캐리어 강화','철수와 재출격','캐리어 공방','수송로와 마지막 입고']],
    ['캡틴과 필살기','캡틴을 정하고 필살기를 써 봐요',['캡틴 지정','필살기 해금','네 세력의 필살기']],
    ['실전 모의전','엘리트 5기를 편성해 초급 AI를 이기세요']
  ].map(([name,desc,lessons],i)=>{
    const key=String(i+1).padStart(2,'0');
    return {key,name,desc,emblem:emblems[i],items:(lessons||[name]).map((title,j)=>({title,id:key+(lessons?'ABCDE'[j]:'')}))};
  });
  const all=topics.flatMap(t=>t.items),ids=Object.freeze(all.map(item=>item.id));
  const profile=()=>TrainingProfile.get();
  function upcoming(){
    const {cursor,completed}=profile();
    return cursor&&ids.includes(cursor.id)&&!completed.includes(cursor.id)?cursor.id:ids.find(id=>!completed.includes(id))||'11';
  }
  const app=$('app'),fixed=()=>.999;
  let session,mock=false,claiming=false,selected,owner;
  const active=()=>!!session||mock;
  function hub(){
    const scroll=pane.querySelector('.trainTopics')?.scrollTop;
    if(owner!==profileData){selected=null;owner=profileData}
    const {completed,cursor,claimed,checkpoints}=profile(),next=upcoming();
    selected??=next.slice(0,2);
    const topic=topics.find(t=>t.key===selected),complete=completed.length===ids.length;
    const enrolled=profileData.rewardBook?.commission;
    if(enrolled==='pending'&&complete&&TrainingLedger.graduated(profileData.rewardBook.training)){
      return AcademyReward.mount(pane);
    }
    const crate=globalThis.SupplyReveal.preview('mixed');
    pane.innerHTML=`<section class="trainHub">
      <header><h2>훈련</h2><button type="button" data-convoy>첫 작전 체험</button><button type="button" data-challenge>한 수 도전</button><button type="button" data-district-trial>지역 도전</button><strong>${completed.length} / ${ids.length}</strong>
      <progress max="${ids.length}" value="${completed.length}" aria-label="훈련 이수"></progress>
      ${enrolled?'<span class="cadetAward">'+(claimed?'수료 완료':'수료 보상 · 세력 선택 후 5기')+'</span>':`<button type="button" data-diploma ${claimed||!complete||claiming?'disabled':''}><img alt="" src="${crate}">${claimed?'수료 보상 수령 완료':complete?'통합 상자 1개 받기':'수료 보상　통합 상자 1개'}</button>`}</header>
      <div class="trainBody"><div class="trainTopics" role="group" aria-label="훈련 과목">
      ${topics.map(t=>{
        const done=t.items.filter(i=>completed.includes(i.id)).length,active=!complete&&next.startsWith(t.key);
        const status=done===t.items.length?'<i aria-label="완료">✓</i>':
          active?'<i class="trainCount">다음</i>':t.items.length>1?`<i class="trainCount">${done}/${t.items.length}</i>`:'';
        return `<button type="button" data-topic="${t.key}" aria-pressed="${t===topic}"${active?' aria-current="step"':''}>
          <small>${t.key}</small>${icon(t.emblem)}<b>${t.name}</b>${status}</button>`;
      }).join('')}</div>
      <article data-chapter="${topic.key}"><small>${icon(topic.emblem)}훈련　/　${topic.key}</small><h3>${topic.name}</h3><p>${topic.desc}</p>
      <div class="trainLessons">${topic.items.map(({id,title})=>{
        const past=completed.includes(id),resume=(checkpoints?.[id]??(cursor?.id===id?cursor.step:0))>0;
        return `<button type="button" data-lesson="${id}" class="${topic.items.length===1||id===next&&!complete?'recommended':''}">
        ${topic.items.length>1?`<span><em>${id.slice(2)}</em>${title}</span>`:''}
        <b>${past?'✓　복습':resume?'이어 하기':topic.items.length>1?'시작':'훈련 시작'}　›</b></button>`+
        (past&&id==='08C'?'<button type="button" data-timed>실전 연습 · 멈춤 없이 추격　›</button>':'');
      }).join('')}</div></article></div></section>`;
    const box=pane.querySelector('.trainHub'),list=box.querySelector('.trainTopics');
    if(enrolled==='pending'){
      box.querySelector('article p').insertAdjacentHTML('afterend','<small class="cadetNote">훈련용 대원은 임시 배치됩니다<br>전 과목 수료 후 전장과 친구대전이 열립니다</small>');
    }
    const current=list.querySelector('[aria-pressed=true]');
    const top=current.offsetTop,bottom=top+current.offsetHeight;
    list.scrollTop=scroll==null||top<scroll||bottom>scroll+list.clientHeight?(top+bottom-list.clientHeight)/2:scroll;
    // Keep the next lesson reachable on short landscape screens. Scroll
    // only the article, preserving the topic rail and the page position.
    const article=box.querySelector('article'),target=article.querySelector('button.recommended');
    if(target)article.scrollTop=Math.max(0,target.offsetTop+target.offsetHeight+6-article.clientHeight);
    box.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||claiming)return;
      if(b.dataset.topic&&b.dataset.topic!==selected){selected=b.dataset.topic;hub()}
      if(b.hasAttribute('data-convoy'))preview();
      if(b.hasAttribute('data-challenge'))start('D1',false,true,()=>showMenu('training'));
      if(b.hasAttribute('data-district-trial'))district();
      if(b.dataset.lesson)start(b.dataset.lesson);
      if(b.hasAttribute('data-timed'))start('08C',true);
      if(b.hasAttribute('data-diploma'))collect(b);
    };
  }
  async function collect(button){
    if(claiming||profile().claimed)return;
    if(supplyPending||globalThis.SupplyReveal?.busy){
      toast('보급 결과를 확인한 뒤 수령하세요');return;
    }
    claiming=true;button.disabled=true;
    try{
      const results=await TrainingProfile.claim();
      if(results)await SupplyReveal.open(results,'mixed');
      else if(!profile().claimed)toast('저장 상태를 확인하고 다시 받아 주세요','error');
    }finally{
      claiming=false;
      if(menu==='training'&&!active())renderMenu();
    }
  }
  function cleanField(){
    if(overlay.classList.contains('open'))closeToken();
    hidePanels();$('toast').classList.remove('show');
    BattleCinema.finish();state=null;selection=null;particles=[];shots=[];frameRemainder=0;
  }
  function field({faction='union',enemy='black_comet',deck=SQUAD_STARTERS[faction],enemyDeck=SQUAD_STARTERS[enemy],
    funds=CFG.openingCorium,round=1,sites=[0,2],mapId=1,environmentSeed=7}={}){
    cleanField();
    startBase({mode:'tutorial',test:true,sites,environmentSeed,skillSides:[],campaignDifficulty:false,
      openingFunds:Array.isArray(funds)?funds:[funds,funds],enemyDeck:enemyDeck.slice(),
      deckRandom:[fixed,fixed]},mapId,{deck:deck.slice(),prefFaction:faction});
    if(!state)throw Error('Invalid training squad');
    state.round=round;state.ready[1]=true;
    $('fieldName').textContent='훈련 '+session.id;
    updateHUD();resize();return state;
  }
  // Teach the actual projected pick, even after a camera turn.
  function ship(side,label){
    return {hull:side,label,click(){
      const e=viewEnv(),p=TerritosWorld.pose(e,side);
      handleTap(p.x,p.visual?p.y:p.y-(14+p.lift)*e.scale);
    }};
  }
  function spawn(id,x,y,side=0){
    const u=makeCaptain(id,side,x,y);
    for(const cards of side?[state.enemyHand,state.enemyLibrary]:[state.hand,state.library]){
      const i=cards.indexOf(id);if(i!==-1)cards.splice(i,1);
    }
    u.entryAt=-2;u.deploymentCost=deployCost(side,id);u.isSquadCaptain=state.squadIds[side][0]===id;
    CaptainOrders.deployed(u);state.captains.push(u);state.formationDirty=true;updateHUD();return u;
  }
  function unfocus(){
    for(const node of document.querySelectorAll('[data-coach]'))node.removeAttribute('data-coach');
  }
  function leave(){
    if(!session)return;
    const {root,abort,previous,previousExit}=session;
    clearPointer();abort.abort();root.remove();unfocus();cleanField();
    $('fieldName').textContent=previous;delete app.dataset.training;session=null;
    if(previousExit)previousExit();else showMenu('training');
    FieldMusic.update();
  }
  function record(id){
    const {cursor}=profile();
    return TrainingProfile.save({completed:[id],...(!cursor||cursor.id===id?{cursor:null}:{})});
  }
  async function recordWin(){
    if(!mock||state?.matchMode!=='training-mock'||state.winner!==0)return false;
    return profile().completed.includes('11')||await record('11');
  }
  async function finishMock(won){
    mock=false;
    if(won)await record('11');
    selected=upcoming().slice(0,2);
    showMenu('training');
  }
  function preview(previousExit=()=>showMenu('training')){
    return start('00',false,true,previousExit);
  }
  // These visits have a disposable field and never own a course checkpoint.
  function district(zone=1,back=()=>showMenu('training')){
    if(![1,2,3].includes(zone))return false;
    return start('D2',false,true,back,3*(zone-1));
  }
  function start(id,timed=false,restart=false,previousExit=null,entry=0){
    const trial=(id==='00'||id==='D1'||id==='D2')&&typeof previousExit==='function';
    if(!trial&&!ids.includes(id)||active()||claiming||state?.winner===null)return false;
    if(!trial)selected=id.slice(0,2);
    const {cursor,completed,checkpoints}=trial?{}:profile(),replay=trial||completed.includes(id);
    if(id==='11'){
      mock=true;if(!replay)TrainingProfile.save({cursor:{id,step:0}});
      TrainingMock.start();return;
    }
    const h={start:field,ship,spawn,goto:go,note,timed,exit:leave};
    const factory=id==='D2'?DistrictTrials:id==='D1'?DockTrials:trial?FirstConvoy:id==="01"||id==="02"?IntroTraining:id==="06"||id==="07"?TacticsTraining:
      (id.startsWith('09')||id.startsWith('10')?AdvancedTraining:BasicTraining);
    const steps=factory(h)[id],root=document.createElement('section');
    root.id='training';root.setAttribute('aria-label','훈련 '+id);
    root.innerHTML=`<div class="trainTools"><button type="button" data-exit>‹　${trial?'체험 종료':'훈련 목록'}</button><button type="button" data-reset>다시 시작</button></div>
      <div class="trainMarks"></div><div class="trainPointer" role="status" hidden></div><div class="trainCoach" role="region" aria-live="polite"></div>`;
    const abort=new AbortController(),options={capture:true,signal:abort.signal};
    session={root,id,steps,replay,timed,previousExit,abort,previous:$('fieldName').textContent,
      coach:root.querySelector('.trainCoach'),marks:root.querySelector('.trainMarks'),tip:root.querySelector('.trainPointer')};
    document.body.append(root);app.dataset.training=id;
    if(id==='D1'||id==='D2')root.classList.add('oneOrder');
    if(id==='D2')root.classList.add('districtTrial');
    for(const event of ['click','pointerdown'])window.addEventListener(event,guard,options);
    window.addEventListener('keydown',escape,options);
    root.addEventListener('click',click,{signal:abort.signal});
    // Check immediately after the button's own handler, before a second click
    // can spend supplies in the same frame.
    window.addEventListener('click',settleControl,{signal:abort.signal});
    const saved=checkpoints?.[id]??(cursor?.id===id?cursor.step:0);
    const index=id==='D2'&&[3,6].includes(entry)?entry:!restart&&!replay&&steps[saved]?.checkpoint?saved:0;
    if(index)steps[index].restore?.();
    go(index);
    const run=()=>{
      if(abort.signal.aborted)return;
      if(!LandscapeGate.blocked()){check();layout()}
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
    return true;
  }
  function note(message){
    const el=session?.coach.querySelector('.trainNote');
    if(el)el.textContent=message;
  }
  function settleControl(e){
    const s=session;
    if(!s||s.root.contains(e.target)||s.current.play||s.hold)return;
    const item=s.current;
    check();
    if(session===s&&item===s.current&&e.target===c&&item.done&&(item.allowStage||s.focus==='#stage'))pointHere();
  }
  function clearPointer(){
    const s=session;
    clearTimeout(s.hintTimer);
    clearTimeout(s.tipTimer);
    s.marks.classList.remove('pointChoices');
    s.tip.hidden=true;s.tip.textContent='';
  }
  // This lives outside the coach. Point at the current control even when
  // the HUD is rebuilt or the viewport changes while the hint is visible.
  function pointHere(){
    const s=session;
    if(s.current.play||s.hold)return;
    clearPointer();
    const drag=s.focus.includes('data-deploy')&&s.tiles.length;
    const tileCount=s.marks.querySelectorAll('button').length;
    const group=tileCount>1;
    s.marks.classList.toggle('pointChoices',group);
    const rotate=s.focus==='#stage'&&s.coach.querySelector('[data-answer]')&&!s.tiles.length;
    const destination=s.focus==='#stage'&&s.tiles.length&&!tileCount;
    s.tip.textContent=drag||destination?'여기서 끌어 주세요':
      group?'한 칸을 고르세요':rotate?'회전하려면 누르세요':'여기를 누르세요';
    s.tip.hidden=false;
    placePointer();
    s.tipTimer=setTimeout(()=>{if(session===s)clearPointer()},2400);
  }
  function placePointer(){
    const s=session,tip=s.tip;
    if(tip.hidden)return;
    const anchors=[...s.marks.querySelectorAll('button.trainMark')];
    if(!anchors.length){
      const focus=s.focus&&s.focus!=='#stage'?document.querySelector(s.focus):null;
      const target=focus||s.marks.firstElementChild||s.coach.querySelector('select,[data-answer]');
      if(!target||target===c){tip.hidden=true;return}
      anchors.push(target);
    }
    // Give every answer equal emphasis in prediction exercises.
    const boxes=anchors.map(n=>n.getBoundingClientRect());
    if(!boxes[0].width||!boxes[0].height){clearPointer();return}
    const x=(Math.min(...boxes.map(b=>b.left))+Math.max(...boxes.map(b=>b.right)))/2;
    const y=Math.min(...boxes.map(b=>b.top)),bottom=Math.max(...boxes.map(b=>b.bottom));
    const gap=anchors[0].classList.contains('trainMark')?24:8;
    const w=tip.offsetWidth,h=tip.offsetHeight;
    const left=Math.min(innerWidth-w-6,Math.max(6,x-w/2));
    const below=y<gap+h+4;
    const top=below?bottom+gap:y-gap-h;
    tip.classList.toggle('below',below);
    tip.style.left=left+'px';tip.style.top=top+'px';
    tip.style.setProperty('--arrow',Math.min(w-6,Math.max(6,x-left))+'px');
  }
  function guard(e){
    const s=session;
    if(!s||LandscapeGate.blocked())return;
    if(s.root.contains(e.target)){
      if(e.type==='pointerdown'&&s.current.done&&!e.target.closest('button,select,option'))pointHere();
      return;
    }
    if(e.target.closest('#inspectClose')&&s.focus!=='#flipToken')return;
    if(s.current.free||s.current.done&&!s.hold&&(s.focus&&e.target.closest(s.focus)||s.current.allowStage&&e.target===c)){
      if(!s.tip.hidden)clearPointer();
      return;
    }
    e.stopImmediatePropagation();e.preventDefault();
    if(e.type==='pointerdown'&&s.current.done)pointHere();
  }
  function escape(e){
    if(e.key!=='Escape'||LandscapeGate.blocked())return;
    e.preventDefault();e.stopImmediatePropagation();leave();
  }
  function click(e){
    const b=e.target.closest('button');
    if(!b||!b.isConnected||LandscapeGate.blocked())return;
    const s=session,item=s.current;
    if(b.hasAttribute('data-exit'))return leave();
    if(b.hasAttribute('data-pace')){
      s.slow=!s.slow;
      b.setAttribute('aria-pressed',String(s.slow));
      return;
    }
    if(b.hasAttribute('data-playback')){
      s.paused=!s.paused;
      b.textContent=s.paused?'계속':'멈춤';
      setPlayback(!s.paused);
      return;
    }
    if(b.hasAttribute('data-save-retry'))return go(s.steps.length);
    if(b.hasAttribute('data-review')&&s.hold){
      // Each checkpoint has the same setup used when resuming the lesson.
      // Only skip a passive introduction. Hands-on drills need fresh input.
      const from=s.checkpoint,again=s.index;
      s.steps[from].restore?.();
      go(from);
      if(s.directReview&&session===s&&s.index===from)go(again);
      return;
    }
    if(b.hasAttribute('data-reset')){if(s.previousExit)return go(s.id==='D1'||s.id==='D2'?s.index-s.index%3:0);leave();start(s.id,s.timed,true);return}
    if(b.dataset.tile!=null){
      s.tiles[b.dataset.tile].click();
      if(session===s&&s.current===item)check();
      return;
    }
    if(b.hasAttribute('data-continue')){leave();start(upcoming());return}
    if(b.dataset.answer!=null){
      if(item.choices[b.dataset.answer][1]()===false||s.current!==item)return;
    }
    go(s.index+1);
  }
  const value=v=>typeof v==='function'?v():v;
  function go(index){
    const s=session;
    if(!s)return;
    clearPointer();unfocus();s.hold=false;s.index=index;s.root.dataset.step=index;
    const end=index>=s.steps.length;
    let item=s.steps[index];
    const saving=end&&!s.replay&&!s.saved;
    if(saving){
      item={wide:true,title:'훈련 기록 저장 중'};
      const owner=profileData;
      record(s.id).catch(()=>false).then(ok=>{
        if(session!==s||s.current!==item){
          if(!active()&&owner===profileData&&menu==='training')renderMenu();
          return;
        }
        if(ok){s.saved=true;go(index);return}
        s.coach.querySelector('h3').textContent='훈련 기록을 저장하지 못했어요';
        s.coach.insertAdjacentHTML('beforeend','<footer><button type="button" data-save-retry>다시 저장</button></footer>');
      });
    }else if(end){
      const complete=profile().completed.length===ids.length;
      const next=upcoming();
      selected=next.slice(0,2);
      item={wide:true,title:complete?'전 과목 수료':'훈련 완료',
        text:all.find(i=>i.id===s.id).title+'　✓　'+profile().completed.length+' / '+ids.length+
          (!complete&&!s.previousExit?'\n다음　'+next+' · '+all.find(i=>i.id===next).title:
            complete&&!profile().claimed?(inAcademy()?'\n훈련 목록에서 첫 세력을 선택하세요':'\n훈련 목록에서 통합 상자를 받아 주세요'):'')};
    }
    s.current=item;
    s.played=0;s.finishAt=null;s.paused=false;
    setPlayback(!!item.play);
    item.enter?.();
    if(s.current!==item)return;
    // A manual deployment/withdrawal ends on its resting pose. Do not leave
    // the model suspended over the ship while the player reads the result.
    if(!item.play&&state?.phase==='command'&&state.hatchAt[0]===state.elapsed){
      for(const u of state.captains)if(!u.side&&u.entryAt===state.elapsed)u.entryAt-=2;
      state.hatchAt[0]-=2;
      state.boarders=state.boarders.filter(u=>u.side||u.boardAt!==state.elapsed);
      state.motionCues=state.motionCues.filter(e=>e.side||!['landing','boarding'].includes(e.kind));
    }
    if(!end&&(index===0||item.checkpoint)){
      s.checkpoint=index;
      if(!s.replay){
        // Repeating the same drill should not queue a second account write.
        const cursor=profile().cursor;
        if(cursor?.id!==s.id||cursor.step!==index)TrainingProfile.save({cursor:{id:s.id,step:index}});
      }
    }
    s.focus=value(item.focus)||'';
    s.tiles=value(item.tiles)||[];
    s.projections=[];
    s.marks.innerHTML=s.tiles.map(({label,click,aboveUnit,hull},i)=>{
      const tag=click?'button':'span';
      return `<${tag} class="trainMark${hull!=null?' hullGuide':''}${aboveUnit?' aboveUnit':''}" ${click?`type="button" aria-label="${label||value(item.title)}" data-tile="${i}"`:''}>
        <svg aria-hidden="true"><polygon/></svg>${label?`<b>${label}</b>`:''}</${tag}>`;
    }).join('');
    s.coach.className='trainCoach'+(item.left?' left':'')+(item.wide?' wide':'')+(s.focus.includes('inspectClose')||s.focus.includes('flipToken')?' inspect':'');
    const buttons=saving?'':end?`<button data-exit>훈련 목록</button>${profile().completed.length===ids.length?'':'<button data-continue>다음 훈련　›</button>'}`:
      item.choices?item.choices.map(([name],i)=>`<button data-answer="${i}">${name}</button>`).join(''):
      item.play&&!s.timed&&ids.includes(s.id)?
        `<button type="button" data-pace aria-pressed="${!!s.slow}" aria-label="시범 속도 절반으로 줄이기">느리게</button><button type="button" data-playback>멈춤</button>`:
      item.hold?'<button type="button" data-wait disabled>다음　›</button>':
      item.done?'':`<button data-next>${item.next||'다음'}　›</button>`;
    const at=Math.min(index+1,s.steps.length);
    s.coach.style.setProperty('--progress',100*at/s.steps.length+'%');
    s.coach.innerHTML=`<small>${s.id==='D2'?icon('route')+'지역 도전':s.id==='D1'?icon('guard')+'한 수 도전':s.previousExit?icon('mine')+'첫 작전 체험':icon(emblems[Number(s.id.slice(0,2))-1])+'훈련 '+s.id}<span>${at} / ${s.steps.length}</span></small>
      <h3>${value(item.title)}</h3><p>${value(item.text)||''}</p>${value(item.html)||''}
      <div class="trainNote"></div>${buttons?`<footer>${buttons}</footer>`:''}`;
    s.coach.scrollTop=0;
    if(state){updateHUD();layout()}
    // A single delayed nudge for guided actions. Never point at an answer
    // or interrupt a live exercise, a demonstration or a practice match.
    if(item.done&&!item.play&&!item.free&&!item.choices&&!s.timed&&!s.previousExit&&(s.focus||s.tiles.length)){
      s.hintTimer=setTimeout(()=>{
        if(session===s&&s.current===item&&!document.hidden&&!state?.pause&&!LandscapeGate.blocked())pointHere();
      },6500);
    }
  }
  function check(){
    const s=session;
    if(!s||!state||state.pause||LandscapeGate.blocked())return;
    const item=s.current;
    if(s.hold||s.paused)return;
    if(s.finishAt===null){
      if(!item.done?.()||item!==s.current)return;
      // An impact can land on the very first tick. Keep the reaction in
      // motion before pausing. Latch once, since some cues last only one tick.
      if(item.follow){s.finishAt=s.played+item.follow;s.followPhase=state.phase}
    }
    if(s.finishAt!==null&&s.played+1e-8<s.finishAt&&state.phase===s.followPhase&&state.winner===null)return;
    if(item.hold){
      s.hold=true;setPlayback(false);
      const footer=s.coach.querySelector('footer');
      footer.innerHTML='<button type="button" data-next>다음　›</button>';
      const next=footer.firstElementChild;
      if(!s.timed&&!s.previousExit&&s.checkpoint!=null){
        const first=s.steps[s.checkpoint];
        s.directReview=s.index===s.checkpoint+1&&!first.done&&!first.choices&&!first.play;
        const label=s.directReview||s.index===s.checkpoint?'다시 보기':'다시 실습';
        next.insertAdjacentHTML('beforebegin',`<button type="button" data-review>${label}</button>`);
      }
      return;
    }
    go(s.index+1);
  }
  // Stop both fixed steps and the sub-frame interpolation clock. Keep
  // rendering so that rotation, selection, drag previews and resize work.
  const playing=()=>!!session?.current?.play&&!session.hold&&!session.paused;
  function setPlayback(play){
    if(!play)frameRemainder=0;
    session.root.dataset.playing=String(play);
  }
  // Scale wall time only. Keep the fixed step, targeting windows and
  // command settlement intact. Longer examples return to normal speed.
  function frameSeconds(dt){
    const s=session,delta=Math.min(.1,dt)*(s.slow?.5:1);
    if(s.timed||s.played+1e-8>=1.25)return delta;
    const speed=s.current.speed??(state.phase==='action'?.5:1);
    return delta*speed;
  }
  function step(dt){
    if(!playing())return;
    session.played+=dt;
    tick(dt);
    check();
  }
  function layout(){
    const s=session;
    if(!s||!W||!H||!state)return;
    if(s.focus)for(const el of document.querySelectorAll(s.focus)){
      if(!el.hasAttribute('data-coach')&&el!==c)el.setAttribute('data-coach','');
    }
    if(!s.tip.hidden)placePointer();
    if(!s.tiles.length)return;
    const env=viewEnv();
    s.tiles.forEach((t,i)=>{
      const el=s.marks.children[i],ship=t.hull==null?null:TerritosWorld.pose(env,t.hull);
      const {x,y}=ship?(ship.visual?ship:{x:ship.x,y:ship.y-(14+ship.lift)*env.scale}):env.gridPoint(t.x,t.y);
      const corners=ship?(ship.visual?.hull||[[-35,0],[0,-15],[35,0],[0,15]].map(([a,b])=>({x:x+a*env.scale,y:y+b*env.scale}))):env.tileOutline(t.x,t.y);
      const w=Math.max(...corners.map(p=>Math.abs(p.x-x)))*2,h=Math.max(...corners.map(p=>Math.abs(p.y-y)))*2;
      // Both the stage and the overlay use viewport CSS pixels. Place the
      // origin explicitly so no pressed-button transform can move the hit area.
      const left=x-w/2,top=y-h/2,points=corners.map(p=>[p.x-left,p.y-top].join(',')).join(' ');
      const projection=left+','+top+','+w+','+h+' '+points;
      if(s.projections[i]===projection)return;
      s.projections[i]=projection;
      Object.assign(el.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
      el.querySelector('polygon').setAttribute('points',points);
    });
  }
  menuScreens.training=hub;
  return Object.freeze({ids,active,start,preview,district,finishMock,recordWin,claiming:()=>claiming,playing,frameSeconds,step,berth:t=>session?.id!=='03'||!!session.current.berth?.(t)});
})();
