// Course order and progress share stable IDs with the portable reward ledger.
globalThis.Training=(()=>{
  const topics=[
    ['전장 살펴보기','테리토스에 착륙해 캐리어와 광산을 찾고 승리 조건을 익혀요'],
    ['코리움 채굴','트루퍼를 따라가며 채굴과 운송을 확인하고 광산을 지정해요'],
    ['첫 출격','토큰의 앞뒷면을 살펴보고 엘리트를 출격시켜요'],
    ['이동과 명령','경로를 바꾸고 준비를 마쳐 두 진영의 동시 행동을 지켜봐요'],
    ['공격과 순서','적의 사거리를 읽고 이동과 공격의 순서를 바꿔 봐요'],
    ['공격 판정','빈칸을 노리는 예측 공격과 사거리 이탈을 직접 실험해요'],
    ['경계','기존 명령을 경계로 바꾸고 적의 진입을 막아요'],
    ['스킬','패시브와 액티브를 구분하고 액션 도중 직접 개입해요',['패시브와 액티브','명령 ① ② ③','긴급 회피와 추격']],
    ['캐리어와 자원','출격과 강화에 쓸 코리움을 결정하고 결과를 비교해요',['트루퍼 운용','캐리어 강화','철수와 재출격','캐리어 공방','실전 문제 · 자원 투자']],
    ['캡틴과 필살기','캡틴을 지정하고 세력별 필살기를 실습해요',['캡틴 지정','필살기 해금','네 세력의 필살기']],
    ['실전 모의전','80명의 엘리트 중 원하는 다섯 명을 편성해 AI에게 승리하세요']
  ].map(([name,desc,lessons],i)=>{
    const key=String(i+1).padStart(2,'0');
    return {key,name,desc,items:(lessons||[name]).map((title,j)=>({title,id:key+(lessons?'ABCDE'[j]:'')}))};
  });
  const all=topics.flatMap(t=>t.items),ids=Object.freeze(all.map(item=>item.id));
  const profile=()=>TrainingProfile.get();
  function upcoming(){
    const {cursor,completed}=profile();
    return cursor?.id||ids.find(id=>!completed.includes(id))||'11';
  }
  const app=$('app'),fixed=()=>.999;
  let session,mock=false,claiming=false,selected,owner;
  const active=()=>!!session||mock;
  function hub(){
    if(owner!==profileData){selected=null;owner=profileData}
    const {completed,cursor,claimed}=profile(),next=upcoming();
    selected??=next.slice(0,2);
    const topic=topics.find(t=>t.key===selected),complete=completed.length===ids.length;
    const crate=globalThis.SupplyReveal.preview('mixed');
    pane.innerHTML=`<section class="trainHub">
      <header><h2>훈련</h2><strong>${completed.length} / ${ids.length}</strong>
      <progress max="${ids.length}" value="${completed.length}" aria-label="훈련 이수"></progress>
      <button type="button" data-diploma ${claimed||!complete||claiming?'disabled':''}><img alt="" src="${crate}">${claimed?'수료 보상 수령 완료':complete?'통합 상자 1개 받기':'수료 보상　통합 상자 1개'}</button></header>
      <div class="trainBody"><div class="trainTopics" role="group" aria-label="훈련 과목">
      ${topics.map(t=>`<button type="button" data-topic="${t.key}" aria-pressed="${t===topic}">
      <small>${t.key}</small><b>${t.name}</b>${t.items.every(i=>completed.includes(i.id))?'<i aria-label="완료">✓</i>':next.startsWith(t.key)?'<i>›</i>':''}</button>`).join('')}</div>
      <article><small>훈련　/　${topic.key}</small><h3>${topic.name}</h3><p>${topic.desc}</p>
      <div class="trainLessons">${topic.items.map(({id,title})=>{
        const past=completed.includes(id),resume=cursor?.id===id;
        return `<button type="button" data-lesson="${id}" class="${id===next&&!complete?'recommended':''}">
        ${topic.items.length>1?`<span>${id.slice(2)}　${title}</span>`:''}
        <b>${past?'✓　다시 훈련':resume?'이어서 훈련':topic.items.length>1?'시작':'훈련 시작'}　›</b></button>`+
        (past&&id==='08C'?'<button type="button" data-timed>실전 연습　·　멈춤 없이 재도전　›</button>':'');
      }).join('')}</div></article></div></section>`;
    const box=pane.querySelector('.trainHub'),list=box.querySelector('.trainTopics');
    const current=list.querySelector('[aria-pressed=true]');
    list.scrollTop=current.offsetTop-list.clientHeight/2+current.offsetHeight/2;
    box.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||claiming)return;
      if(b.dataset.topic){selected=b.dataset.topic;hub()}
      if(b.dataset.lesson)start(b.dataset.lesson);
      if(b.hasAttribute('data-timed'))start('08C',true);
      if(b.hasAttribute('data-diploma'))collect(b);
    };
  }
  async function collect(button){
    if(claiming||profile().claimed)return;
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
    funds=300,round=1,sites=[0,2]}={}){
    cleanField();
    startBase({mode:'tutorial',test:true,sites,environmentSeed:7,skillSides:[],campaignDifficulty:false,
      openingFunds:Array.isArray(funds)?funds:[funds,funds],enemyDeck:enemyDeck.slice(),
      deckRandom:[fixed,fixed]},1,{deck:deck.slice(),prefFaction:faction});
    if(!state)throw Error('Invalid training squad');
    state.round=round;state.ready[1]=true;
    $('fieldName').textContent='훈련 '+session.id;
    updateHUD();resize();return state;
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
    const {root,abort,previous}=session;
    abort.abort();root.remove();unfocus();cleanField();
    $('fieldName').textContent=previous;delete app.dataset.training;session=null;
    showMenu('training');FieldMusic.update();
  }
  function record(id){
    const {cursor}=profile();
    return TrainingProfile.save({completed:[id],...(!cursor||cursor.id===id?{cursor:null}:{})});
  }
  async function finishMock(won){
    mock=false;
    if(won)await record('11');
    selected=upcoming().slice(0,2);
    showMenu('training');
  }
  function start(id,timed=false,restart=false){
    if(!ids.includes(id)||active()||claiming||state?.winner===null)return;
    selected=id.slice(0,2);
    const {cursor,completed}=profile(),replay=completed.includes(id);
    if(id==='11'){
      mock=true;if(!replay)TrainingProfile.save({cursor:{id,step:0}});
      TrainingMock.start();return;
    }
    const h={start:field,spawn,goto:go,note,timed};
    const factory=id==="01"||id==="02"?IntroTraining:id==="06"||id==="07"?TacticsTraining:
      (id.startsWith('09')||id.startsWith('10')?AdvancedTraining:BasicTraining);
    const steps=factory(h)[id],root=document.createElement('section');
    root.id='training';root.setAttribute('aria-label','훈련 '+id);
    root.innerHTML=`<div class="trainTools"><button type="button" data-exit>‹　훈련 목록</button><button type="button" data-reset>다시 시작</button></div>
      <div class="trainMarks"></div><div class="trainCoach" role="region" aria-live="polite"></div>`;
    const abort=new AbortController(),options={capture:true,signal:abort.signal};
    session={root,id,steps,replay,timed,abort,previous:$('fieldName').textContent,
      coach:root.querySelector('.trainCoach'),marks:root.querySelector('.trainMarks')};
    document.body.append(root);app.dataset.training=id;
    for(const event of ['click','pointerdown'])window.addEventListener(event,guard,options);
    window.addEventListener('keydown',escape,options);
    root.addEventListener('click',click,{signal:abort.signal});
    const index=!restart&&!replay&&cursor?.id===id&&steps[cursor.step]?.checkpoint?cursor.step:0;
    go(index);
    const run=()=>{
      if(abort.signal.aborted)return;
      if(!LandscapeGate.blocked()){check();layout()}
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  function note(message){
    const el=session?.coach.querySelector('.trainNote');
    if(el)el.textContent=message;
  }
  function guard(e){
    const s=session;
    if(!s||s.root.contains(e.target)||LandscapeGate.blocked())return;
    if(e.target.closest('#inspectClose')&&s.focus!=='#flipToken')return;
    if(s.current.free||s.current.done&&s.focus&&e.target.closest(s.focus))return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.type==='pointerdown'&&s.current.done)note('표시된 곳을 확인해 보세요');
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
    if(b.hasAttribute('data-reset')){leave();start(s.id,s.timed,true);return}
    if(b.dataset.tile!=null)return s.tiles[b.dataset.tile].click();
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
    unfocus();s.index=index;s.root.dataset.step=index;
    const end=index>=s.steps.length;
    let item=s.steps[index];
    if(end){
      if(!s.replay)record(s.id);
      const complete=profile().completed.length===ids.length;
      selected=upcoming().slice(0,2);
      item={wide:true,title:complete?'전 과목 수료':'훈련 완료',
        text:all.find(i=>i.id===s.id).title+'　✓'+(complete&&!profile().claimed?'\n훈련 목록에서 통합 상자를 받아 주세요':'')};
    }
    s.current=item;
    item.enter?.();
    if(s.current!==item)return;
    if(!s.replay&&!end&&(index===0||item.checkpoint))TrainingProfile.save({cursor:{id:s.id,step:index}});
    s.focus=value(item.focus)||'';
    s.tiles=value(item.tiles)||[];
    s.marks.innerHTML=s.tiles.map(({label,click},i)=>{
      const tag=click?'button':'span';
      return `<${tag} class="trainMark" ${click?`type="button" data-tile="${i}"`:''}>
        <svg aria-hidden="true"><polygon/></svg>${label?`<b>${label}</b>`:''}</${tag}>`;
    }).join('');
    s.coach.className='trainCoach'+(item.left?' left':'')+(item.wide?' wide':'')+(s.focus.includes('inspectClose')||s.focus.includes('flipToken')?' inspect':'');
    const buttons=end?`<button data-exit>훈련 목록</button>${profile().completed.length===ids.length?'':'<button data-continue>다음 훈련　›</button>'}`:
      item.choices?item.choices.map(([name],i)=>`<button data-answer="${i}">${name}</button>`).join(''):
      item.done?'':`<button data-next>${item.next||'다음'}　›</button>`;
    s.coach.innerHTML=`<small>훈련　${s.id}　 /　 ${Math.min(index+1,s.steps.length)} · ${s.steps.length}</small>
      <h3>${value(item.title)}</h3><p>${value(item.text)||''}</p>${value(item.html)||''}
      <div class="trainNote"></div>${buttons?`<footer>${buttons}</footer>`:''}`;
    s.coach.scrollTop=0;
    if(state){updateHUD();layout()}
  }
  function check(){
    const s=session;
    if(!s||!state||state.pause||LandscapeGate.blocked())return;
    const item=s.current;
    if(item.done?.()&&item===s.current)go(s.index+1);
  }
  function step(dt){
    const s=session;
    if(!s)return;
    if(s.current.play)tick(dt);
    else if(state.phase==='command'){state.elapsed+=dt;advanceMotionCues()}
    check();
  }
  function layout(){
    const s=session;
    if(!s||!W||!H||!state)return;
    if(s.focus)for(const el of document.querySelectorAll(s.focus)){
      if(!el.hasAttribute('data-coach')&&el!==c)el.setAttribute('data-coach','');
    }
    if(!s.tiles.length)return;
    const env=viewEnv();
    s.tiles.forEach((t,i)=>{
      const el=s.marks.children[i],{x,y}=env.gridPoint(t.x,t.y),corners=env.tileOutline(t.x,t.y);
      const w=Math.max(...corners.map(p=>Math.abs(p.x-x)))*2,h=Math.max(...corners.map(p=>Math.abs(p.y-y)))*2;
      Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      el.querySelector('polygon').setAttribute('points',corners.map(p=>[p.x-x+w/2,p.y-y+h/2].join(',')).join(' '));
    });
  }
  menuScreens.training=hub;
  return Object.freeze({ids,active,start,finishMock,step,berth:t=>session?.id!=='03'||!!session.current.berth?.(t)});
})();
