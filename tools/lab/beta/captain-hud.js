// Input and drawing stay outside the deterministic combat worker.
const CaptainHUD=(()=>{
  const mark=u=>state.phase==='command'?(hasFieldOrder(u)?'✓':'미지정'):'';
  const identity=u=>[u.side?'적군':null,CaptainOrders.owner(u)?'캡틴':u.side?null:'아군',!u.side&&mark(u)].filter(Boolean).join(' · ');
  const special=u=>CaptainOrders.specials[u.faction];
  function effects(u,out){
    if(u.commands?.slice(state.phase==='command'?0:u.actionIndex).includes('withdraw'))
      out.push({id:'board',name:'철수',icon:'withdraw',detail:'도착 후 철수 예약됨'});
    // The speed bonus is a faction passive, outside SeasonActives.current().
    const inherited=u.faction==='monarch'?Succession.speed(u):0;
    if(inherited>0)out.push({id:'succession',name:'계승',icon:'speed',
      detail:'속도 +'+inherited+' · 이번 액션 종료까지'});
    const rounds=CaptainOrders.remaining(u);
    if(rounds)out.push({id:'reign',name:'M00.EXE · '+rounds+'R',icon:'crown',detail:'체력 · 기본 공격력 · 기본 방어력 +200%'});
    if(u.ultimatePlan)out.push({id:'ultimate',name:special(u).name,icon:'crown',detail:'액션 시작 시 발동'});
  }
  function info(u){
    const s=special(u);
    return `<strong>${s.name}</strong><p>${s.text}</p><small>출격한 캡틴 · 10라운드부터 전투당 1회</small>`;
  }
  function action(u){
    if(!u.live||!CaptainOrders.owner(u))return '';
    const s=special(u);
    return `<button type="button" data-ultimate="${u.faction}" aria-label="${s.name}" title="${s.text}"><i>${icon('crown')}<b></b></i><span>${s.name}</span></button>`;
  }
  function sync(u,modal){
    const tag=modal.querySelector('.commandName small'),caption=identity(u);
    if(tag&&tag.textContent!==caption)tag.textContent=caption;
    const b=modal.querySelector('[data-ultimate]');if(!b)return;
    const r=CaptainOrders.owner(u);
    const status=r.spent?'spent':state.round<CaptainOrders.unlock?'locked':u.ultimatePlan?'queued':!u.side&&CaptainOrders.available(u)?'ready':'idle';
    const note=({locked:'10R',queued:'예약',spent:CaptainOrders.remaining(u)?CaptainOrders.remaining(u)+'R':'사용함'})[status]||'';
    if(b.dataset.status===status&&b.querySelector('b').textContent===note)return;
    b.dataset.status=status;b.querySelector('b').textContent=note;
    b.setAttribute('aria-pressed',String(status==='queued'));
    b.setAttribute('aria-label',[special(u).name,note].filter(Boolean).join(' · '));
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
  function paint(g,e,scene,time,tileLine,pose,captions){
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
      // The native renderer paints the armed tiles under actor silhouettes.
      if(!globalThis.CoriumDirection)zone(strike.tiles,true);
      const p=e.gridPoint(strike.tiles[0].x,strike.tiles[0].y);
      // Keep the countdown beside the formation. Follow the same projected
      // feet as the combat UI through zoom, rotation and terrain changes.
      const feet=scene.captains.filter(u=>u.live).map(u=>e.point(u.x,u.y));
      const side=p.x>W/2?-1:1;
      const pads=[[side*47,9],[-side*47,9],[0,28],[side*64,-14],[-side*64,-14],[0,-78]];
      let best=null;
      for(const [dx,dy] of pads){
        const x=p.x+dx*s,y=p.y+dy*s;
        const bad=feet.reduce((n,v)=>n+Number(Math.abs(v.x-x)<20+18*s&&y>v.y-75*s&&y<v.y+7*s),0);
        const edge=x<30||y<52||x>W-30||y>H-23;
        const penalty=bad*10+(edge?80:0)+Math.hypot(dx,dy)/100;
        if(!best||best.penalty>penalty)best={x,y,penalty};
      }
      const left=Math.max(0,strike.at-clock),k=1-Math.min(1,left/2);
      const x=best.x,y=best.y;
      g.save();
      g.strokeStyle=left<.5?'#ffc591':'#ffe4c8';g.lineWidth=2;
      g.beginPath();g.moveTo(x-13,y+8);g.lineTo(x-13+26*k,y+8);g.stroke();
      label(x,y,left.toFixed(1)+'s','#ffe3bb');
      g.restore();
    }
    for(const cue of scene.ultimateCues){
      const age=clock-cue.at,p=e.point(cue.x,cue.y),color=cue.side?'#ffb49b':'#ccffac';
      if(age<2){
        const name=CaptainOrders.specials[cue.faction].name;
        const size=Math.max(11,Math.min(16,12*s)),gap=Math.max(16,size+2);
        g.font='bold '+size+'px system-ui';
        const width=Math.max(g.measureText(name).width,g.measureText(cue.detail).width);
        const y=Math.max(43,p.y-83*s)-gap/2;
        const q=captions?.place(cue,p.x,y,width,gap+size+3)||{x:p.x,y};
        label(q.x,q.y-gap/2,name,color);label(q.x,q.y+gap/2,cue.detail,'#fff');
      }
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
  return {mark,identity,effects,info,action,sync,bind,target,pick,drag,drop,paint};
})();
