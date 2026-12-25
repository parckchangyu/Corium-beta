import {once} from './ledger.mjs';

// Action checkpoints live only as long as that match. Keep them out of
// account saves, the retry checkpoint, network play and simulation workers.
export function createFilm(snapshot){
  const clips=new WeakMap();
  function recordClip(s){
    if(!s?.fieldRecord||s.matchMode!=='campaign'||s.viewSide!==0||s.winner!=null||s.pause)return;
    if(!clips.has(s))clips.set(s,new Map());
    const tape=clips.get(s);
    if(!tape.has(s.round))tape.set(s.round,[]);
    const samples=tape.get(s.round),last=samples.at(-1);
    const action=s.phase==='action';
    if(samples.length>=32||last?.phase===s.phase&&s.elapsed-last.t<(action?.48:6))return;
    if(last?.t===s.elapsed)return;
    samples.push({t:s.elapsed,phase:s.phase,frame:snapshot(s)});
  }
  function roll(s,n){return clips.get(s)?.get(n)||[]}
  return {recordClip,roll};
}

function replayController({panel,q,board,range,pause,draw,resetView,format}){
  const button=q('.rrMoment'),bar=q('.rrSeek'),slider=q('.rrSeek input'),time=q('.rrSeek time');
  let frames=[],id=null,i=-1,round;
  const stats=q('.rrState250');
  function metric(key,a,b,max){
    const parts=[];
    for(const side of [0,1]){
      const value=side?b:a;
      const cell=document.createElement('span');
      cell.textContent=format(value);
      if(max>0)cell.style.setProperty('--meter',Math.max(0,Math.min(100,100*value/max))+'%');
      parts.push(cell);
    }
    const row=document.createElement('div'),title=document.createElement('strong');
    title.textContent=key;row.append(parts[0],title,parts[1]);stats.append(row);
  }
  function stop(){
    clearInterval(id);id=null;
    button.textContent='▶ 장면';button.setAttribute('aria-pressed','false');
  }
  function paint(k){
    i=Math.max(0,Math.min(k,frames.length-1));
    const {t,phase,frame}=frames[i];
    slider.value=i;
    time.textContent=(phase==='action'?'교전':phase==='end'?'종료':'명령')+' '+(t-frames[0].t).toFixed(1)+'초';
    slider.setAttribute('aria-valuetext',time.textContent);
    q('.rrGrid').replaceChildren();
    board(frame,frame);
    q('.rrKey').lastChild.textContent='◆ 광산 · 기록 시점';
    q('.rrTitle').textContent='R'+String(round).padStart(2,'0')+' · 전장 재생';
    stats.replaceChildren();
    const count=(list,key)=>[0,1].map(side=>list.filter(a=>a[key]===side).length);
    metric('캐리어 체력',...frame.hull,Math.max(1,...frames[0].frame.hull));
    metric('보유 코리움',...frame.ore,Math.max(1,...frame.ore));
    metric('출격 엘리트',...count(frame.people,1));
    metric('운반 중',...count(frame.crew.filter(a=>a[2]),0));
    q('.rrGoal').textContent=frame.goal||'';
    panel.dataset.scene='on';
    bar.hidden=false;
  }
  button.onclick=()=>{
    if(id!==null){stop();return}
    if(!frames.length)return;
    pause();resetView();
    button.textContent='Ⅱ 정지';button.setAttribute('aria-pressed','true');
    paint(i<0||i>=frames.length-1?0:i);
    id=setInterval(()=>{
      if(!panel.open||document.hidden||!panel.isConnected){stop();return}
      paint(i+1);
      if(i>=frames.length-1)stop();
    },330);
  };
  slider.oninput=()=>{stop();paint(+slider.value)};
  slider.onkeydown=e=>e.stopPropagation();
  const visibility=()=>{if(document.hidden)stop()};
  document.addEventListener('visibilitychange',visibility);
  panel.addEventListener('close',()=>{
    stop();document.removeEventListener('visibilitychange',visibility);
  },{once:true});
  panel.addEventListener('click',e=>{
    if(button.contains(e.target)||bar.contains(e.target))return;
    stop();
    if(panel.dataset.scene==='on'&&e.target.closest('.rrGraph'))draw(+range.value-1);
  },true);
  return (samples,r)=>{
    stop();i=-1;round=r.round;bar.hidden=true;delete panel.dataset.scene;
    frames=samples.length?[...samples,{t:Math.max(r.stamp||0,samples.at(-1).t),phase:'end',frame:r.after}]:[];
    button.hidden=!frames.length;slider.max=String(Math.max(0,frames.length-1));
  };
}
export function installReplay(read,write){
  const portal='beta-portal.js',field='territos/battle-v15.js',css='beta-portal.css';
  let src=read(portal),engine=read(field);
  engine=once(engine,'  advanceMotionCues();',`  if(state.fieldRecord)globalThis.CoriumReview?.recordClip?.(state);
  advanceMotionCues();`);
  engine=once(engine,'    target.removedAt=state.elapsed;',`    if(!target.id&&state.fieldRecord){
      const rows=state.fieldRecord.crewLoss??=[[0,0],[0,0]];
      rows[target.side][0]++;rows[target.side][1]+=target.carry||0;
    }
    target.removedAt=state.elapsed;`);
  src=once(src,'globalThis.CoriumReview=(()=>{','globalThis.CoriumReview=(()=>{\n'+createFilm+'\n'+replayController+'\n  const {recordClip,roll}=createFilm(frame);');
  src=once(src,'      goal:s.missionStats?CampaignMissions.counter(s)?.text:null,',`      costs:(s.spending250||[[0,0,0,0],[0,0,0,0]]).map(a=>a.slice()),
      goal:s.missionStats?CampaignMissions.counter(s)?.text:null,`);
  src=once(src,'log.rounds.push({round:s.round,after,shift,',`const costs=before.costs&&after.costs.map((a,j)=>a.map((v,i)=>v-before.costs[j][i]));
    const crewLoss=log.crewLoss;delete log.crewLoss;
    log.rounds.push({round:s.round,after,stamp:s.elapsed,crewLoss,costs,shift,`);
  src=once(src,'{init,record,shot,pivotal,turningPoint,explain,bind}', '{init,record,shot,pivotal,turningPoint,explain,bind,recordClip}');
  src=once(src,'<button type="button" class="rrFocus"></button>',`<button class="rrMoment" type="button" aria-label="선택한 라운드 장면 재생 또는 일시 정지" hidden>▶ 장면</button><button type="button" class="rrFocus"></button>`);
  src=once(src,'<div class="rrScroll" tabindex="0"><table',`<div class="rrSeek" hidden><time></time><input type="range" aria-label="라운드 안에서 장면 이동" step="1" min="0"></div>
      <div class="rrState250"></div><div class="rrScroll" tabindex="0"><table`);
  src=once(src,"range=q('input'),graph=q('.rrGraph svg')","range=q('footer input'),graph=q('.rrGraph svg')");
  src=once(src,'    function draw(n){\n      pos=Math.max(0,Math.min(last,n));const r=rounds[pos];',`    const clip=replayController({panel,q,board,range,pause,draw,format:fmt,resetView(){
      if(opening){opening=false;draw(pos)}
    }});
    function draw(n){
      pos=Math.max(0,Math.min(last,n));const r=rounds[pos];
      clip(roll(s,r.round),r);`);
  src=once(src,"        metric('전사',r.lost.map(v=>v+'기'));",`        metric('전사',r.lost.map(v=>v+'기'));
        if(r.crewLoss)metric('트루퍼 / 화물 손실',r.crewLoss.map(([n,t])=>n+'기 / '+fmt(t)));
        if(r.costs)for(const [k,title] of ['트루퍼 생산','엘리트 출격','손패 교체','트루퍼 강화'].entries()){
          if(r.costs.some(row=>row[k]))metric(title,r.costs.map(row=>fmt(row[k])));
        }`);
  write(portal,src);write(field,engine);
  write(css,read(css)+`
.roundReview .rrMoment{margin-left:auto;color:#e2fdaa;border-color:#9bbc6b99;font-weight:bold}
.roundReview .rrMoment:not([hidden])+.rrFocus{margin-left:0}
.roundReview .rrMoment[hidden],.roundReview .rrSeek[hidden]{display:none}
.roundReview .rrSeek{display:flex;align-items:center;min-height:32px;gap:8px;color:#d6fb97;font-variant-numeric:tabular-nums}
.roundReview .rrSeek input{height:32px}
.roundReview[data-scene] .rrGraph,.roundReview[data-scene] .rrScroll{display:none}
.roundReview[data-scene] .rrData{grid-template-rows:auto auto auto;align-content:center}
.rrState250{display:none;font-variant-numeric:tabular-nums}
.roundReview[data-scene] .rrState250{display:block}
.rrState250 div{display:grid;grid-template-columns:1fr 35% 1fr;align-items:center;gap:10px;color:#adc4cd;white-space:nowrap;text-align:center;font-size:clamp(11px,1.45vw,16px);height:clamp(25px,8.2dvh,43px)}
.rrState250 span{position:relative;font-weight:bold;text-align:left;color:var(--a);padding:3px 0;font-size:1.16em}
.rrState250 span:last-child{text-align:right;color:var(--b)}
.rrState250 span:after{content:'';height:2px;width:var(--meter,0);background:currentColor;position:absolute;bottom:0;left:0}
.rrState250 span:last-child:after{left:auto;right:0}
.roundReview[data-scene] .rrTitle{width:100%;font-size:clamp(12px,1.7vw,19px);font-variant-numeric:tabular-nums}
.roundReview .rrHead .rrTitle{flex:1 1 135px;min-width:0;overflow-wrap:anywhere}
.roundReview .rrData .rrScroll{max-height:43dvh}
@media (max-height:390px){.roundReview .rrHead .rrMoment,.roundReview .rrHead .rrFocus{padding-inline:6px;min-height:32px}.roundReview .rrHead{column-gap:5px}.roundReview .rrTitle{font-size:12px}}
`);
}
