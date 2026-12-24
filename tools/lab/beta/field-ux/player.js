// Player-only observations. No campaign state, unit, worker or reward mutations.
globalThis.CoriumFieldUX=(()=>{
  const scenes=new WeakMap();
  const supported=s=>s&&['campaign','arena'].includes(s.matchMode)&&!globalThis.CORIUM_SKILL_PREVIEW;
  function log(s){
    if(!supported(s))return null;
    if(!scenes.has(s))scenes.set(s,{rows:new Map(),lessons:new Map(),dismissed:false});
    return scenes.get(s);
  }
  function credit(s,u,key,n){
    if(!u?.id||!(n>0)||!Number.isFinite(n))return;
    const data=log(s);
    if(!data)return;
    const slot=u.side+'/'+u.id;
    let row=data.rows.get(slot);
    if(!row)data.rows.set(slot,row={});
    row[key]=(row[key]||0)+n;
  }
  function struggle(s,u,id){
    if(u?.side!==0)return;
    const data=log(s);
    if(data)data.lessons.set(id,(data.lessons.get(id)||0)+1);
  }
  const courses=[
    ['08B','스킬 예약 실패','명령 순서'],
    ['06','빈칸 공격 불발','공격 판정'],
    ['07','경계로 기존 명령 취소','경계']
  ];
  function suggest(data){
    if(!data||data.dismissed)return;
    let best=0,choice;
    for(const course of courses){
      const n=data.lessons.get(course[0])||0;
      // One switch to guard can be deliberate.
      if(n>best&&(n>1||course[0]!=='07')){choice=course;best=n}
    }
    return choice;
  }
  function debrief(pane,s){
    const data=log(s),note=pane.querySelector('.reportNote');
    if(!data||!note||s.winner===null||pane.querySelector('.fieldReturn'))return;
    const choice=suggest(data),rounds=s.fieldRecord?.rounds||[];
    const lead=rounds.reduce((best,r)=>(r.deposit?.[0]||0)>(best?.deposit?.[0]||0)?r:best,null);
    if(lead){
      const amount=document.createElement('span');
      amount.className='fieldReturn';
      amount.textContent='최대 입고 · R'+lead.round+'  ◆ '+lead.deposit[0].toLocaleString('ko-KR');
      note.prepend(amount);
    }
    if(!choice||!globalThis.Training||s.rewardFailed||s.settling||supplyPending)return;
    const [id,cause,name]=choice,holder=document.createElement('div');
    holder.className='fieldLesson';
    const button=document.createElement('button'),skip=document.createElement('button');
    button.type=skip.type='button';
    button.dataset.practice=id;
    button.textContent=cause+' · '+name+' 훈련 ›';
    skip.setAttribute('aria-label','추천 훈련 건너뛰기');skip.textContent='×';
    skip.onclick=()=>{data.dismissed=true;holder.remove()};
    button.onclick=()=>{
      if(state!==s||menu!=='result'||s.settling||supplyPending||Training.active())return;
      const previousStage=stage,profile=activeProfile;
      const back=()=>{
        if(profile!==activeProfile){showMenu('stages');return}
        state=s;stage=previousStage;showMenu('result');
      };
      if(Training.start(id,false,true,back))data.dismissed=true;
    };
    holder.append(button,skip);note.after(holder);
  }
  function role(s,side,id){
    const row=scenes.get(s)?.rows.get(side+'/'+id);
    if(!row)return '';
    const cues=[];
    if(row.rescued)cues.push('구조 '+row.rescued+'회');
    if(row.healed)cues.push('아군 회복 '+Math.max(1,Math.round(row.healed)));
    if(row.stopped)cues.push('화물 저지 '+Math.round(row.stopped));
    return cues.length?'<small class="fieldCredit">'+cues.join(' · ')+'</small>':'';
  }
  // Fine details are legible in greyscale as well as in the faction palette.
  function mark(label,event){
    const shape=event.kind==='graze'?'graze':event.kind==='predicted'?'predicted':
      event.text==='차단'||event.kind==='blocked'?'blocked':'';
    if(!shape)return;
    label.dataset.decision=shape;
    label.setAttribute('aria-label',label.textContent);
  }
  // The icon and the caption share no state with the renderer. The one-shot
  // trigger gates local storage and layout reads, even on repeated deliveries.
  const firstKey='corium:beta:firstDelivery:v1';
  let shown=false,clearDelivery=null;
  function delivered(s,t){
    if(shown||t.side||!(t.carry>0)||s.matchMode!=='tutorial'||globalThis.CORIUM_SKILL_PREVIEW)return;
    if(typeof document==='undefined'||!['00','02'].includes(document.getElementById('app')?.dataset.training))return;
    try{if(localStorage.getItem(firstKey)==='1'){shown=true;return}}catch{}
    const ore=document.querySelector('#score0 .oreRead');
    if(!ore||!ore.getClientRects().length)return;
    const amount=t.carry,pos=viewEnv().gridPoint(t.x,t.y),canvas=c.getBoundingClientRect();
    const point={x:canvas.left+pos.x,y:canvas.top+pos.y};
    const box=ore.getBoundingClientRect(),x=box.x+box.width/2,y=box.bottom;
    if(![point.x,point.y,x,y].every(Number.isFinite))return;
    shown=true;
    try{localStorage.setItem(firstKey,'1')}catch{}
    const node=document.createElement('div');
    node.className='fieldArrival';node.setAttribute('role','status');
    node.innerHTML='<svg aria-hidden="true"><path pathLength="1"/><circle r="4"/></svg><strong></strong>';
    const path=node.querySelector('path'),dot=node.querySelector('circle'),value=node.lastElementChild;
    path.setAttribute('d','M'+point.x+' '+point.y+' Q'+x+' '+point.y+' '+x+' '+y);
    dot.setAttribute('cx',point.x);dot.setAttribute('cy',point.y);
    value.textContent='입고 +'+Math.round(amount);value.style.left=x+'px';value.style.top=y+'px';
    document.body.append(node);
    clearDelivery=()=>{
      node.remove();clearTimeout(timer);clearDelivery=null;
      window.removeEventListener('resize',clean);document.removeEventListener('visibilitychange',clean);
    };
    const clean=clearDelivery,timer=setTimeout(clean,1600);
    window.addEventListener('resize',clean);document.addEventListener('visibilitychange',clean);
  }
  // Preview the actual squad for this faction. Never save a candidate or
  // switch the current captain as a side effect of opening the vault.
  function recruitHint(u,ids){
    if(!ids?.length||!ids.every(id=>unitById(id)?.faction===u.faction))return '';
    const before=FormationTactics.analyze(ids);
    const additions=FormationTactics.analyze([...ids,u.id]);
    const link=additions.links.find(l=>l.a.id===u.id||l.b.id===u.id);
    if(link){
      const partner=link.a.id===u.id?link.b:link.a;
      return partner.name+' · '+(link.extra||link.title);
    }
    const gap=Object.keys(before.counts).find(k=>!before.counts[k]&&additions.counts[k]);
    const n=before.units.filter(v=>v.role===u.role).length;
    return gap?gap+' 보강':n?u.role+' '+n+'명 · 교체 후보':'첫 '+u.role+' 대원';
  }
  function offer(id){
    const u=unitById(id),other=prefFaction!==u?.faction;
    if(!u||!['shop','result'].includes(menu))return;
    const location=pane.querySelector(menu==='result'?'.vaultReport [data-vault-go]':'[data-vault-go]');
    if(!location)return;
    const action=document.createElement('button');
    action.type='button';action.className='vaultEntry';action.dataset.newRecruit=id;
    action.textContent=other?FactionRegistry.get(u.faction).n+' 편성으로 ›':u.name+' 교체 비교 ›';
    action.onclick=()=>ExpeditionProgress.formation(id,true);
    location.before(action);
  }
  // Read layout only for a new target caption. Pointer movement alone
  // reuses these bounds, including the iPhone safe area and cancel target.
  let bubble,at,stamp='',frame;
  function track(e){at=[e.clientX,e.clientY]}
  function end(){bubble?.remove();bubble=null;at=frame=null;stamp=''}
  function forecast(text,tone){
    if(!at)return;
    const [x,y]=at,key=x+'|'+y+'|'+text+'|'+tone;
    if(key===stamp)return;
    stamp=key;
    if(!bubble){
      bubble=document.createElement('div');
      bubble.className='fieldForecast';bubble.setAttribute('aria-hidden','true');
      document.body.append(bubble);
    }
    if(bubble.textContent!==text){bubble.textContent=text;frame=null}
    if(bubble.dataset.tone!==tone)bubble.dataset.tone=tone;
    if(!frame){
      const {width:w,height:h}=bubble.getBoundingClientRect(),style=getComputedStyle(bubble);
      const inset=edge=>parseFloat(style.getPropertyValue('--safe-'+edge))||0;
      const cancel=document.getElementById('aimCancel')?.getBoundingClientRect();
      const avoid=['left','readyBtn','hud','toolbar'].map(id=>document.getElementById(id)?.getBoundingClientRect())
        .filter(r=>r?.width&&r.height&&r.height<innerHeight*.9);
      frame={w,h,avoid,left:inset('left')+7,right:innerWidth-inset('right')-w-7,
        top:inset('top')+7,bottom:Math.min(innerHeight-inset('bottom'),cancel?.top>innerHeight*.6?cancel.top:innerHeight)-h-7};
    }
    const {w,h,avoid,left,right,top,bottom}=frame;
    // Prefer above the finger. If that would cover the score or be clipped,
    // score below and both sides using the real width of this skill's text.
    let best,score=Infinity;
    function place(name,a,b){
      const l=Math.max(left,Math.min(right,a)),t=Math.max(top,Math.min(bottom,b));
      let cost=Math.abs(l-a)+Math.abs(t-b);
      if(l<x+34&&l+w>x-34&&t<y+46&&t+h>y-35)cost+=1000000;
      for(const r of avoid){
        const dx=Math.min(r.right+4,l+w)-Math.max(r.left-4,l);
        const dy=Math.min(r.bottom+4,t+h)-Math.max(r.top-4,t);
        if(dx>0&&dy>0)cost+=1000+dx*dy;
      }
      if(cost<score){best={name,l,t};score=cost}
    }
    place('above',x-w/2,y-h-42);
    if(score)place('below',x-w/2,y+56);
    if(score)place('right',x+46,y-h/2);
    if(score)place('left',x-w-46,y-h/2);
    bubble.style.transform='translate3d('+Math.round(best.l)+'px,'+Math.round(best.t)+'px,0)';
    bubble.dataset.place=best.name;
  }
  return {credit,struggle,debrief,role,mark,delivered,clearArrival:()=>clearDelivery?.(),recruitHint,offer,track,end,forecast};
})();
