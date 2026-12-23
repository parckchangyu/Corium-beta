// Tactical lens. The only inputs to the forecast are visible pieces, the
// public terrain, and movement allowance. Enemy orders are never read.
globalThis.DockWatch=(()=>{
  const lens=new WeakMap();
  const key=(x,y)=>x+8*y;
  function predict(s,zone,units){
    const solid=new Uint8Array(64),closed=new Set();
    for(const [x,y] of [...s.obstacles,...s.mines])solid[key(x,y)]=1;
    for(const id of s.wallCells||[])solid[id]=1;
    for(const u of s.captains)if(u.live)closed.add(key(u.x,u.y));
    const risk=new Map(),attackers=[],targets=new Set(zone.map(p=>key(p.x,p.y)));
    for(const {unit:u,speed} of units){
      const start=key(u.x,u.y);
      if(targets.has(start)){
        risk.set(start,2);
        attackers.push({unit:u,path:[],breach:true});continue;
      }
      if(!speed||!zone.some(p=>Math.abs(p.x-u.x)+Math.abs(p.y-u.y)<=speed))continue;
      const reached=new Map([[start,[]]]),todo=[start];let best;
      for(let i=0;i<todo.length;i++){
        const k=todo[i],path=reached.get(k);
        if(path.length>=speed)continue;
        const x=k%8,y=k>>3;
        for(const [a,b] of [[x,y+1],[x-1,y],[x+1,y],[x,y-1]]){
          if(a<0||a>7||b<0||b>7)continue;
          const next=key(a,b);
          if(solid[next]||closed.has(next)||reached.has(next))continue;
          const route=[...path,{x:a,y:b}];
          reached.set(next,route);todo.push(next);
          if(!targets.has(next))continue;
          risk.set(next,1);best??=route;
        }
      }
      if(best)attackers.push({unit:u,path:best,breach:false});
    }
    return {risk,attackers,level:Math.max(0,...risk.values())};
  }
  function inspect(s){
    let entry=lens.get(s);
    if(!entry){entry={enabled:false,notified:0,prior:0};lens.set(s,entry)}
    const units=s.captains.filter(u=>u.live&&u.side===1).map(unit=>({unit,speed:Math.floor(FieldAbilities.stat(unit,'mov'))}));
    const signature=[s.round,s.site[0],s.environment?.revision,s.obstacles.length,[...s.wallCells].join(','),
      s.captains.map(u=>u.live?[u.deployment,u.side,u.x,u.y].join('.'):'-').join('/'),units.map(u=>u.speed).join(',')].join('|');
    if(signature!==entry.signature){
      entry.signature=signature;
      entry.zone=border(s.site[0]);
      Object.assign(entry,predict(s,entry.zone,units));
    }
    return entry;
  }
  function description(view){
    const onSite=view.attackers.filter(a=>a.breach).length;
    return onSite?'정박지 침투 '+onSite+'기':view.level?'진입 가능 '+view.attackers.length+'기':'진입 가능한 적 없음';
  }
  function refresh(s){
    const button=$('watchToggle');
    if(!button)return;
    const score=$('score0'),marker=$('watchText');
    const visible=s&&s.matchMode==='campaign'&&s.winner===null&&s.phase==='command'&&!s.settlingCommand;
    const meter=$('missionMeter');
    const item=visible&&CampaignMissions.counter(s);
    if(meter.hidden===!!item)meter.hidden=!item;
    if(item&&meter.textContent!==item.text){
      meter.textContent=item.text;
      meter.dataset.met=String(item.met);
      meter.title=item.goal;
      meter.setAttribute('aria-label','선택 목표 · '+item.goal+' · '+item.text);
    }
    if(!visible){
      if(!button.hidden)button.hidden=true;
      if(marker.textContent)marker.textContent='';
      if(score.hasAttribute('data-watch'))delete score.dataset.watch;
      return;
    }
    const view=inspect(s);
    const status=description(view);
    button.hidden=false;
    const alert=view.level===2?'침투':view.level?'접근':'';
    const mark=view.enabled?status:alert?'캐리어 '+alert:'';
    if(marker.textContent!==mark)marker.textContent=mark;
    if(score.dataset.watch!==String(view.level))score.dataset.watch=view.level;
    if(button.dataset.watch!==String(view.level)||button.getAttribute('aria-pressed')!==String(view.enabled)||button.title!==status){
      button.dataset.watch=view.level;
      button.title=status;button.setAttribute('aria-pressed',String(view.enabled));
      button.setAttribute('aria-label','정박지 전술 시야 · '+status);
    }
  }
  function activate(){
    if(!state||state.phase!=='command'||state.matchMode!=='campaign'||state.winner!==null)return;
    const view=inspect(state);view.enabled=!view.enabled;
    if(!$('battleTools').hidden){$('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false')}
    uiSound(view.enabled?'open':'close');
    if(view.enabled)toast(view.level===2?'붉은 칸에 침투했어요 · 적을 막거나 캐리어를 이동하세요':
      view.level?'점선은 예상 진입로예요 · 정박 칸을 먼저 경계하세요':'정박지 네 칸을 지키세요 · 현재 배치와 기본 이동 기준');
    refresh(state);
  }
  function draw(g,e,s){
    if(s.matchMode!=='campaign'||s.phase!=='command'||s.settlingCommand||s.pause||s.winner!==null||s!==state||e.sequence)return;
    const view=inspect(s);
    if(view.level>view.prior&&view.notified!==s.round){
      view.notified=s.round;
      if(!document.hidden&&$('main').classList.contains('hide')&&typeof FieldSound!=='undefined'){
        const at=view.attackers.find(a=>a.breach)??view.attackers[0];
        const p=e.gridPoint(at.unit.x,at.unit.y);
        FieldSound.play(view.level===2?'watch/breach':'watch/near',{...p,width:W,height:H});
      }
    }
    view.prior=view.level;
    if((!view.enabled&&!view.level)||selectedTag||popup==='carrier'||selection?.mode)return;
    const corners=(tile,color,size)=>{
      const pts=e.tileOutline(tile.x,tile.y);
      g.beginPath();
      for(let i=0;i<4;i++){
        const c=pts[i],a=pts[(i+1)%4],b=pts[(i+3)%4];
        g.moveTo(c.x+(a.x-c.x)*size,c.y+(a.y-c.y)*size);g.lineTo(c.x,c.y);
        g.lineTo(c.x+(b.x-c.x)*size,c.y+(b.y-c.y)*size);
      }
      g.lineWidth=3.6;g.strokeStyle='#0d1c2dc9';g.stroke();
      g.lineWidth=1.8;g.strokeStyle=color;g.stroke();
    };
    g.save();g.lineCap='square';g.lineJoin='round';
    for(const tile of view.zone){
      const risk=view.risk.get(key(tile.x,tile.y));
      if(!risk&&!view.enabled)continue;
      corners(tile,risk===2?'#ff7754':risk?'#ffc76b':'#82eadb',risk===2?.48:risk?.26:.15);
    }
    if(view.enabled)for(const {unit,path} of view.attackers){
      if(!path.length)continue;
      const points=[unit,...path].map(u=>e.gridPoint(u.x,u.y));
      g.beginPath();g.moveTo(points[0].x,points[0].y);
      for(const p of points.slice(1))g.lineTo(p.x,p.y);
      g.setLineDash([3,5]);g.lineWidth=3;g.strokeStyle='#322520c9';g.stroke();
      g.lineWidth=1.5;g.strokeStyle='#ffdb8b';g.stroke();g.setLineDash([]);
    }
    g.restore();
  }
  const button=$('watchToggle');
  if(button)button.onclick=activate;
  return Object.freeze({predict,refresh,draw});
})();
