// Input and drawing stay outside the deterministic combat worker.
const CaptainHUD=(()=>{
  const mark=u=>u.side===0&&state.phase==='command'?(hasFieldOrder(u)?'✓':'미지정'):'';
  const identity=u=>(u.side?'적군':'아군')+' · '+u.role;
  const special=u=>CaptainOrders.specials[u.faction];
  function cancel(u,key){
    const dropped=cancelCommand(u,key);
    if(!dropped.length)return;
    const labels=dropped.map(k=>k==='attack'?'공격':k==='move'?'이동':FieldAbilities.skillFor(u,k.slice(6))?.name||'스킬');
    toast(labels.join(' · ')+' 예약 취소 — 대상을 다시 선택하세요','error');
  }
  function effects(u,out){
    if(!u.side&&u.commands?.slice(state.phase==='command'?0:u.actionIndex).includes('withdraw'))
      out.push({id:'board',name:'철수',icon:'withdraw',detail:'도착 후 철수 예약됨'});
    // The speed bonus is a faction passive, outside SeasonActives.current().
    const inherited=u.faction==='monarch'?Succession.speed(u):0;
    if(inherited>0)out.push({id:'succession',name:'계승',icon:'skill-succession',
      detail:'속도 +'+inherited+' · 이번 액션 종료까지'});
    const rounds=CaptainOrders.remaining(u);
    if(rounds)out.push({id:'reign',name:'M00.EXE · '+rounds+'R',icon:'skill-monarch',detail:'체력 · 기본 공격력 · 기본 방어력 +200%'});
    if(!u.side&&u.ultimatePlan)out.push({id:'ultimate',name:special(u).name,icon:special(u).icon,detail:'액션 시작 시 발동'});
  }
  function info(u){
    const s=special(u);
    return `<strong>${s.name}</strong><p>${descriptionLines(s.text)}</p><small>출격한 캡틴 · ${CaptainOrders.unlock}라운드부터 전투당 1회</small>`;
  }
  function dial(symbol,kind){
    return `<i class="commandDial" aria-hidden="true">${icon(symbol)}<em class="${kind}" hidden></em></i>`;
  }
  function countdown(button,left,total,description){
    const counter=button.querySelector('.commandDial em');
    const text=left>0?String(left):'';
    if(counter.textContent!==text){
      counter.textContent=text;
      counter.hidden=!text;
      button.toggleAttribute('data-counting',!!text);
    }
    if(text){
      const angle=(360*(1-left/total)).toFixed(2)+'deg';
      if(counter.style.getPropertyValue('--charge')!==angle)counter.style.setProperty('--charge',angle);
    }
    if(button.getAttribute('aria-label')!==description)button.setAttribute('aria-label',description);
  }
  function strikes(u,modal){
    const button=modal.querySelector('[data-mode="attack"]');
    if(!button)return;
    const order=u.order;
    const first=u.actionIndex??0,slot=u.commands?.indexOf('attack')??-1;
    const visible=state.phase==='action'&&order?.kind==='attack'&&!u.attackClosed&&
      (u.side?slot===first:slot>=first);
    const total=visible?(order.structure==='rock'?1:order.budget):0;
    const left=visible?Math.max(0,Math.min(total-u.shotsFired,order.remaining??total)):0;
    const seq=button.dataset.order;
    countdown(button,left,total,left?'공격 · 남은 타격 '+left+'회':seq?seq+'번째 공격':'공격');
  }
  function action(u){
    if(!u.live||!CaptainOrders.owner(u))return '';
    const s=special(u);
    return `<button type="button" data-ultimate="${u.faction}" aria-label="${s.name}" title="${descriptionLines(s.text)}">${dial(s.icon,'ultimateCount')}<span>${s.name}</span></button>`;
  }
  function sync(u,modal){
    strikes(u,modal);
    const tag=modal.querySelector('.commandName small'),caption=identity(u);
    if(tag&&tag.textContent!==caption)tag.textContent=caption;
    const b=modal.querySelector('[data-ultimate]');if(!b)return;
    const r=CaptainOrders.owner(u),left=Math.max(0,CaptainOrders.unlock-state.round);
    const status=r.spent?'spent':left?'locked':!u.side&&u.ultimatePlan?'queued':!u.side&&CaptainOrders.available(u)?'ready':'idle';
    const disabled=!!u.side||!CaptainOrders.available(u);
    if(b.dataset.status===status&&b.dataset.wait===String(left)&&b.disabled===disabled)return;
    b.dataset.status=status;b.dataset.wait=left;b.disabled=disabled;
    b.setAttribute('aria-pressed',String(status==='queued'));
    const note={locked:left+'라운드 후 사용 가능',queued:'예약',spent:'사용 완료'}[status];
    countdown(b,status==='locked'?left:0,CaptainOrders.unlock-1,
      ['특수 명령',special(u).name,note].filter(Boolean).join(' · '));
  }
  function bind(u,modal){
    const b=modal.querySelector('[data-ultimate]');if(!b)return;
    b.onclick=()=>{
      if(u.side||!CaptainOrders.available(u)){
        if(eliteInfo==='ultimate')closeEliteInfo();else openEliteInfo('ultimate',b);
        return;
      }
      closeEliteInfo();
      if(u.faction==='union'&&!u.ultimatePlan){
        u.mode='ultimate';u.targetSkillId=null;modal.className='';popup='';pointer.preview=null;
        const cancel=$('aimCancel');delete cancel.dataset.skill;cancel.hidden=false;
        cancel.textContent='스틸윙 · 폭격 지점 선택　×';uiSound('select');return;
      }
      target(u,null);
    };
  }
  function target(u,tile){
    if(!CaptainOrders.available(u)){hidePanels();return}
    if(!CaptainOrders.issue(u,tile)){rejectAction('V자 3칸이 들어가는 지점을 선택하세요');return}
    finishTargeting(u);updateHUD();
  }
  function pick(x,y){
    if(!canManageField()||state.winner!==null||selectedTag||selection?.mode||popup==='carrier'||LandscapeGate.blocked())return null;
    const body=fieldBodyAt(x,y),tile=localPoint(x,y);
    const ghost=!body&&plannedUnitAt(x,y,tile);
    const u=body||ghost||state.captains.find(v=>v.live&&!v.side&&!dist(v,tile));
    if(!u||u.side||!(ghost?canQueueWithdraw(u):canWithdraw(u)))return null;
    return {u,ghost:!!ghost,end:ghost?u.route.at(-1):null,phase:state.phase,round:state.round,x,y,over:false};
  }
  function drag(d,x,y){
    d.x=x;d.y=y;d.over=onCarrierHull(x,y);
  }
  function drop(d,x,y){
    const {u,ghost,end,phase,round}=d;
    if(!canManageField()||u.side||phase!==state.phase||round!==state.round||state.winner!==null||!onCarrierHull(x,y))return;
    if(ghost){
      if(u.route.at(-1)!==end||!canQueueWithdraw(u))return;
      if(u.commands.includes('withdraw')){cancelCommand(u,'withdraw');toast('철수 예약 취소')}
      else if(planWithdraw(u))toast(u.name+' · 도착 후 철수');
      else return;
      if(popup==='captain'&&selection===u)renderCaptain();
    }else{
      if(!withdrawElite(0,u))return;
      hidePanels();toast(u.name+' 철수');
    }
    updateHUD();uiSound('confirm');
  }
  function paint(g,e,scene,time,tileLine,pose){
    if(!scene.commanders||scene!==state)return;
    const s=e.scale,clock=scene.elapsed;
    const label=(x,y,text,color)=>{
      g.font='bold '+Math.max(11,Math.min(16,12*s))+'px system-ui';
      g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='#07131e';
      g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y);
    };
    g.save();
    const d=down?.moved&&down.board;
    if(d&&d.u.live&&d.phase===scene.phase&&d.round===scene.round){
      const ship=pose(e,0),p=d.end||d.u,start=e.point(p.x,p.y);
      const color=d.over?'#e4ff88':'#9af3f5';
      g.lineWidth=2;g.strokeStyle=color;g.setLineDash([5,4]);g.beginPath();g.moveTo(start.x,start.y);g.lineTo(d.x,d.y);g.stroke();
      g.beginPath();g.ellipse(ship.x,ship.y-8*s,64*s,25*s,0,0,Math.PI*2);g.stroke();g.setLineDash([]);
      label(ship.x,ship.y-42*s,d.ghost?(d.u.commands.includes('withdraw')?'철수 취소':'도착 후 철수'):'철수',color);
    }
    function zone(tiles,armed){
      for(const p of tiles||[])tileLine(g,e,p.x,p.y,armed?'#ff8869':'#ffe8a9',armed?'#f1513688':'#fec75540');
    }
    if(selection?.mode==='ultimate')zone(CaptainOrders.wing(0,pointer.preview),false);
    for(const u of scene.captains)if(u.live&&!u.side&&u.ultimatePlan)zone(u.ultimatePlan.tiles,false);
    for(const strike of scene.wings){
      if(!globalThis.CoriumDirection)zone(strike.tiles,true);
    }
    for(const cue of scene.ultimateCues){
      const age=clock-cue.at,color=cue.side?'#ffb49b':'#ccffac';
      const t=age-(cue.faction==='union'?2:0);
      if(t<0||t>.72)continue;
      g.save();g.globalAlpha=1-t/.72;g.strokeStyle=cue.faction==='union'?'#ffad61':color;
      for(const q of cue.tiles.length?cue.tiles:[cue]){
        const v=e.gridPoint(q.x,q.y),r=(e.reduced?16:8+t*30)*s;
        g.lineWidth=2.5;g.beginPath();g.ellipse(v.x,v.y,r,r*.48,0,0,2*Math.PI);g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  return {mark,identity,cancel,effects,info,dial,action,sync,bind,target,pick,drag,drop,paint};
})();
