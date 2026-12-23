// Single-match, read-only debrief. No timestamps or command queues leave the device.
// The open round belongs to the local campaign checkpoint so restoring it discards
// partial orders and their effects, just as the original battle does.
globalThis.CoriumReview=(()=>{
  const fmt=n=>Math.round(n).toLocaleString('ko-KR');
  const tag=n=>'R'+String(n).padStart(2,'0');
  const cell=p=>Math.round(p.y)*8+Math.round(p.x);
  function frame(s){
    const vector=a=>[0,1].map(i=>Math.round(a?.[i]||0));
    return {
      goal:s.missionStats?CampaignMissions.counter(s)?.text:null,
      ore:vector(s.corium),hull:vector(s.carrierHP),rich:vector(s.richDeposits),
      deposit:vector(s.deposits),cost:vector(s.coriumSpent),loot:vector(s.plundered),
      docks:s.site.slice(),rocks:s.obstacles.map(([x,y])=>y*8+x),
      people:s.captains.filter(u=>u.live).map(u=>[u.id,u.side,cell(u),Math.ceil(u.curhp),Math.ceil(u.hp),u.deployment]),
      crew:s.troops.filter(t=>t.hp>0).map(t=>[t.side,cell(t),+!!t.carry]),
      lost:[0,1].map(i=>s.captains.filter(u=>!u.live&&u.side===i&&u.curhp<=0).length)
    };
  }
  function init(s){
    if(s.matchMode!=='campaign'||s.viewSide!==0||globalThis.CORIUM_SKILL_PREVIEW)return;
    s.fieldRecord={base:frame(s),rounds:[],fire:[0,0],breaches:[0,0]};
  }
  function shot(s,side,damage){
    const log=s?.fieldRecord;
    if(!log||!damage)return;
    log.fire[side]+=damage;
    log.breaches[side]++;
  }
  function record(s){
    const log=s.fieldRecord;
    if(!log||log.rounds.length>=CFG.roundLimit||log.rounds.at(-1)?.round>=s.round)return;
    const after=frame(s),before=log.rounds.at(-1)?.after||log.base;
    const delta=k=>[0,1].map(i=>after[k][i]-before[k][i]);
    const shift=delta('ore'),lost=delta('lost'),rich=delta('rich'),spend=delta('cost');
    const hit=log.fire.map(Math.round),hits=log.breaches.slice();
    log.rounds.push({round:s.round,after,shift,hit,hits,lost,rich,spend,deposit:delta('deposit'),loot:delta('loot')});
    log.fire=[0,0];log.breaches=[0,0];
  }
  function pivotal(log){
    // Most damage to a carrier takes precedence over the largest ore swing.
    let best=-1,at=0;
    log.rounds.forEach((r,i)=>{
      const hull=Math.max(...r.hit);
      const weight=hull>0?100000+hull:Math.abs(r.shift[0]-r.shift[1]);
      if(weight>best){at=i;best=weight}
    });
    return at;
  }
  function explain(r){
    if(Math.max(...r.hit)>0){
      const side=r.hit[0]>=r.hit[1]?0:1;
      return ['아군','적군'][side]+' 캐리어 '+r.hits[side]+'회 피격 · 피해 '+fmt(r.hit[side]);
    }
    const diff=r.shift[0]-r.shift[1];
    if(diff)return ['아군','적군'][+(diff<0)]+' 코리움 증감 · '+fmt(Math.abs(diff))+' 우세';
    if(r.lost.some(Boolean))return '엘리트 전사 · 아군 '+r.lost[0]+'기 · 적군 '+r.lost[1]+'기';
    return '두 세력의 코리움 격차 유지';
  }
  const make=(parent,name,cls,text)=>{
    const el=document.createElement(name);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    parent.append(el);return el;
  };
  const signed=n=>n>0?'+'+fmt(n):fmt(n);
  function bind(pane,s){
    const log=s?.fieldRecord;
    if(!log?.rounds.length||s.winner===null||pane.querySelector('#viewRounds'))return;
    const host=pane.querySelector('.reportSwitch');
    if(!host)return;
    const btn=make(host,'button','viewRounds','전투 복기 ›');
    btn.type='button';btn.id='viewRounds';btn.setAttribute('aria-haspopup','dialog');
    host.insertBefore(btn,host.querySelector('div'));
    btn.onclick=()=>open(s);
  }
  function open(s){
    if(s!==state||s.winner===null||!s.fieldRecord?.rounds.length||document.querySelector('.roundReview'))return;
    const log=s.fieldRecord,rounds=log.rounds,peak=pivotal(log),last=rounds.length-1;
    const panel=make(document.body,'dialog','roundReview');
    panel.setAttribute('aria-label','전투 복기');
    panel.innerHTML=`<header><b>전투 복기</b><span class="rrLocation"></span><span class="rrGoal"></span><button type="button" class="rrBack" aria-label="전투 복기 닫기">닫기 <span aria-hidden="true">×</span></button></header>
    <div class="rrMain"><section class="rrMap">
      <div class="rrGrid" role="group" aria-label="전장 배치"></div>
      <div class="rrKey"><b>아군</b><b>적군</b>◆ 광산 · 이동은 선으로 표시</div>
    </section>
    <section class="rrData">
      <div class="rrHead"><b class="rrTitle" aria-live="polite"></b><button type="button" class="rrFocus"></button></div>
      <button type="button" class="rrGraph"><svg viewBox="0 0 500 60" preserveAspectRatio="none" aria-hidden="true"></svg><span></span></button>
      <div class="rrScroll" tabindex="0"><table aria-label="라운드별 양측 결산"><tbody></tbody></table>
      <div class="rrInfo"></div></div>
    </section></div>
    <footer><button type="button" class="rrPlay" aria-pressed="false">▶ 재생</button><button type="button" data-step="-1" aria-label="이전 라운드">‹</button><b class="rrRound"></b>
      <input type="range" step="1" min="1" aria-label="라운드 이동">
      <button type="button" data-step="1" aria-label="다음 라운드">›</button>
      <button type="button" class="rrCompare" aria-pressed="false">시작 배치</button></footer>`;
    const q=sel=>panel.querySelector(sel);
    const grid=q('.rrGrid'),range=q('input'),graph=q('.rrGraph svg'),focus=q('.rrFocus'),compare=q('.rrCompare');
    const prev=q('[data-step="-1"]'),next=q('[data-step="1"]');
    let pos=peak,opening=false,watching=null;
    q('.rrLocation').textContent=(s.rival?'AI 대전':missionTitle(s.stageId))+' · '+rounds.length+'라운드';
    range.max=String(rounds.length);
    const history=[log.base,...rounds.map(r=>r.after)];
    const chart=q('.rrGraph'),auto=q('.rrPlay');
    let graphKey=rounds[peak].hit.some(Boolean)?'hull':'ore',timer=null;
    focus.textContent=(graphKey==='hull'?'최대 피격 ':'최대 변동 ')+tag(rounds[peak].round);
    function graphSeries(key){
      graphKey=key;
      graph.replaceChildren();
      const max=Math.max(1,...history.flatMap(row=>row[graphKey]));
      for(const side of [0,1]){
        const path=document.createElementNS('http://www.w3.org/2000/svg','polyline');
        path.setAttribute('points',history.map((f,i)=>(500*i/rounds.length)+','+(56-52*f[graphKey][side]/max)).join(' '));
        path.setAttribute('fill','none');path.setAttribute('stroke',side?'#ffac8a':'#7de6df');
        path.setAttribute('stroke-width','2');path.setAttribute('vector-effect','non-scaling-stroke');
        if(side)path.setAttribute('stroke-dasharray','4 3');
        graph.append(path);
      }
      const current=graphKey==='hull'?'캐리어 체력':'보유 코리움';
      q('.rrGraph span').textContent=current+' ⇄';
      chart.setAttribute('aria-label',current+' 추이 · '+(graphKey==='hull'?'보유 코리움':'캐리어 체력')+'으로 전환');
    }
    graphSeries(graphKey);
    chart.onclick=()=>graphSeries(graphKey==='hull'?'ore':'hull');
    function pause(){
      clearInterval(timer);timer=null;
      auto.textContent='▶ 재생';
      auto.setAttribute('aria-pressed','false');
    }
    function pauseHidden(){if(document.hidden)pause()}
    document.addEventListener('visibilitychange',pauseHidden);
    auto.onclick=()=>{
      if(timer!==null){pause();return}
      // Show each recorded boundary, never interpolate an unobserved route.
      if(pos===last&&!opening)pos=0;
      opening=true;draw(pos);
      auto.textContent='Ⅱ 정지';
      auto.setAttribute('aria-pressed','true');
      timer=setInterval(()=>{
        if(!panel.open||state!==s||document.hidden){pause();return}
        const advance=opening?0:1;
        opening=false;draw(pos+advance);
        if(pos===last)pause();
      },1200);
    };
    panel.addEventListener('click',e=>{if(!auto.contains(e.target)&&!chart.contains(e.target))pause()},true);
    function board(show,from){
      const cells=Array.from({length:64},()=>make(grid,'div','rrTile'));
      const square=k=>cells[k];
      for(const i of [0,1])for(const p of border(show.docks[i]))square(cell(p)).dataset.port=i;
      for(const rock of show.rocks)if(square(rock))square(rock).classList.add('rrRock');
      for(const [i,[x,y]] of s.mines.entries())make(square(y*8+x),'i','rrMine',i+1);
      for(const [side,where,loaded] of show.crew){
        if(!square(where))continue;
        const worker=make(square(where),'span','rrWorker');worker.dataset.side=side;
        if(loaded)worker.classList.add('loaded');
      }
      const lineLayer=document.createElementNS(graph.namespaceURI,'svg');
      lineLayer.setAttribute('viewBox','0 0 80 80');grid.append(lineLayer);
      for(const [id,side,at,hp,total,token] of show.people){
        if(!square(at))continue;
        const before=!opening&&from.people.find(u=>u[5]===token&&u[0]===id&&u[1]===side);
        if(before&&before[2]!==at){
          const line=document.createElementNS(graph.namespaceURI,'line');
          for(const [k,n] of [[before[2],1],[at,2]]){
            line.setAttribute('x'+n,k%8*10+5);line.setAttribute('y'+n,Math.floor(k/8)*10+5);
          }
          line.setAttribute('stroke',side?'#ffad8e':'#9ffff2');line.setAttribute('stroke-width','.72');
          if(side)line.setAttribute('stroke-dasharray','1.5 1');
          lineLayer.append(line);
        }
        const u=unitById(id);
        if(!u)continue;
        const button=make(square(at),'button','rrPerson');
        button.type='button';button.dataset.side=side;
        const label=(side?'적군 ':'아군 ')+u.name+' · '+u.role+' · HP '+hp+' / '+total;
        button.title=label;button.setAttribute('aria-label',label);
        button.setAttribute('aria-pressed',String(watching===token));
        const pic=make(button,'img');pic.alt='';pic.src=PortraitArt.url(id);
        const gauge=make(button,'span');gauge.style.width=Math.min(100,100*hp/Math.max(1,total))+'%';
        button.onclick=()=>{
          watching=token;
          grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
          q('.rrInfo').textContent=label;q('.rrScroll').scrollTop=q('.rrScroll').scrollHeight;
        };
        if(watching===token)q('.rrInfo').textContent=label;
      }
    }
    function draw(n){
      pos=Math.max(0,Math.min(last,n));const r=rounds[pos];
      const from=history[pos],show=opening?from:r.after;
      range.value=String(pos+1);range.disabled=!last;
      range.setAttribute('aria-valuetext',r.round+'라운드');
      prev.disabled=!pos;next.disabled=pos===last;
      q('.rrRound').textContent=tag(r.round)+' / '+rounds.length;
      q('.rrTitle').textContent=opening?tag(r.round)+' · 명령 전 배치':explain(r);
      q('.rrGoal').textContent=show.goal||'';
      q('.rrGraph').style.setProperty('--time',100*(pos+(opening?0:1))/rounds.length+'%');
      focus.setAttribute('aria-pressed',String(pos===peak&&!opening));
      compare.textContent=opening?'종료 배치':'시작 배치';
      compare.setAttribute('aria-pressed',String(opening));
      q('.rrKey').lastChild.textContent=opening?'◆ 광산 · 라운드 시작':'◆ 광산 · 라운드 종료';
      const tbody=q('tbody');tbody.replaceChildren();
      function metric(name,values,key=false){
        const tr=make(tbody,'tr',key?'rrBold':'');
        make(tr,'td','',values[0]);make(tr,'th','',name).scope='row';make(tr,'td','',values[1]);
      }
      const summary=(key,values)=>show[key].map((v,i)=>fmt(v)+' ('+signed(values[i])+')');
      if(opening){
        metric('시작 코리움',show.ore.map(fmt),true);
        metric('시작 체력',show.hull.map(fmt));
        metric('출격 중',show.docks.map((_,side)=>show.people.filter(u=>u[1]===side).length+'기'));
        metric('운반 중',show.docks.map((_,side)=>show.crew.filter(t=>t[0]===side&&t[2]).length+'기'));
      }else{
        metric('보유 코리움',summary('ore',r.shift),true);
        metric('입고 / 중앙',r.deposit.map((v,i)=>fmt(v)+' / '+fmt(r.rich[i])));
        metric('지출',r.spend.map(fmt));
        if(r.loot.some(Boolean))metric('약탈',r.loot.map(fmt));
        metric('선체 / 피해',r.after.hull.map((v,i)=>fmt(v)+' / '+fmt(r.hit[i])),true);
        metric('전사',r.lost.map(v=>v+'기'));
      }
      q('.rrInfo').textContent=show.people.length?'초상을 누르면 남은 체력을 볼 수 있어요':'생존한 엘리트가 없어요';
      grid.replaceChildren();board(show,from);
    }
    q('.rrBack').onclick=()=>panel.close();
    prev.onclick=()=>draw(pos-1);next.onclick=()=>draw(pos+1);
    focus.onclick=()=>{opening=false;draw(peak)};
    range.oninput=()=>{pause();draw(+range.value-1)};
    compare.onclick=()=>{opening=!opening;draw(pos)};
    panel.onkeydown=e=>{e.stopPropagation();if(e.target===range)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();pause();draw(pos+(e.key==='ArrowLeft'?-1:1))}};
    panel.onclose=()=>{pause();document.removeEventListener('visibilitychange',pauseHidden);panel.remove();$('viewRounds')?.focus({preventScroll:true})};
    draw(pos);panel.showModal();q('.rrBack').focus({preventScroll:true});
  }
  return Object.freeze({init,record,shot,pivotal,explain,bind});
})();
