// Read-only field information. In solo play the opposing plans exist locally.
// Use the same public inputs as a remote seat even when those plans are present.
;globalThis.CoriumIntel=(()=>{
  'use strict';
  const records=new WeakMap();
  let focus=null;
  function observe(s){
    if(focus&&(focus.scene!==s||s.winner!=null||focus.id&&popup!=='captain'))clear();
    if(!s?.cooldowns||s.winner!=null)return;
    let seen=records.get(s);
    if(!seen){seen=new Map();records.set(s,seen)}
    for(const u of s.captains){
      if(!u.side||!u.live)continue;
      const key=FieldAbilities.key(u);
      for(const suffix of ['/C09','/pursue']){
        const until=s.cooldowns[key+suffix]?.round;
        if(!Number.isInteger(until))continue;
        // These two action commands each have a three-round cooldown.
        // Cooldown records survive round boundaries and reconnects.
        const at=until-3;
        if(at<1||at>s.round)continue;
        const id=key+suffix,uses=seen.get(id);
        if(!uses)seen.set(id,[at]);
        else if(at>uses.at(-1))uses.push(at);
      }
    }
  }
  function history(s,u){
    observe(s);
    const seen=records.get(s),key=FieldAbilities.key(u);
    return {evade:seen?.get(key+'/C09')?.slice()||[],pursue:seen?.get(key+'/pursue')?.slice()||[]};
  }
  function cargo(s,t){
    if(!(t.hp>0&&t.carry>0))return null;
    const bank=s.corium[t.side];
    return {amount:t.carry,winning:bank<CFG.goal&&bank+t.carry>=CFG.goal};
  }
  function cells(s,u,kind){
    if(!u?.side||!(u.id?u.live:u.hp>0))return [];
    const elite=!!u.id,origin=cellKey(u);
    if(kind==='attack'){
      if(!elite&&u.role==='mining')return [];
      const range=elite?FieldAbilities.stat(u,'rng'):u.rng;
      const reach=elite?basicAttackCells(u,range,u):
        attackCells(u,range,u,(a,b)=>valid(b.x,b.y)&&basicAttackInRange(a,b,range)&&
          (u.role==='sniper'||lineOfSight(a,b,false,null,u)));
      if(elite)for(const p of s.environment.rocks)
        if(basicAttackInRange(u,p,range)&&lineOfSight(u,p,true,null,u))reach.push(p);
      return reach.filter(p=>cellKey(p)!==origin);
    }
    if(kind!=='move')return [];
    const steps=elite?Math.floor(FieldAbilities.stat(u,'mov')):1;
    // Use the union of possible moves. A teammate may vacate a tile.
    // movementRoutes reads reserved orders and would reveal who plans to hold.
    const blocked=new Set([origin]),traffic=new Map();
    for(const a of s.captains)if(a.live&&a!==u&&
       (a.side!==u.side||elite&&RolePassives.suppressed(a)))blocked.add(cellKey(a));
    if(!elite)for(const a of s.troops){
      if(a===u||a.hp<=0||a.role==='mining')continue;
      const key=cellKey(a);
      if(a.side!==u.side){if(!baseImmune(a))blocked.add(key)}
      else if(u.role!=='mining'){
        const n=(traffic.get(key)||0)+1;
        traffic.set(key,n);if(n>=2)blocked.add(key);
      }
    }
    const out=[];
    let layer=[u];
    for(let n=0;n<steps&&layer.length;n++){
      const next=[];
      for(const from of layer)for(const p of neighbors(from.x,from.y)){
        if(!valid(p.x,p.y)||blocked.has(cellKey(p)))continue;
        blocked.add(cellKey(p));next.push(p);out.push(p);
      }
      layer=next;
    }
    return out;
  }

  const glyphs={
    move:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 16l8-8M9 8h7v7',
    attack:'M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2'
  };
  function button(doc,mode,label){
    const b=doc.createElement('button');
    b.type='button';b.dataset.intel=mode;
    b.innerHTML='<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[mode]+'"/></svg></i><span>'+label+'</span>';
    b.setAttribute('aria-label','적 '+label);
    return b;
  }
  function setMode(group,mode){
    group.mode=mode;
    for(const b of group.buttons)b.setAttribute('aria-pressed',String(b.dataset.intel===mode));
    if(group.log)group.log.hidden=mode!=='history';
  }
  function activate(root,u,buttons,log){
    const group=focus={root,scene:state,id:u.id,serial:u.serial,deployment:u.deployment,buttons,log};
    for(const b of buttons)b.onclick=()=>{
      if(group!==focus||group.scene!==state)return;
      if(u.id)closeEliteInfo();
      setMode(group,group.mode===b.dataset.intel?'':b.dataset.intel);
      uiSound('select');
    };
    setMode(group,u.role==='mining'?'move':'attack');
  }
  function sync(root,u){
    if(!u.side||!u.live)return;
    const doc=root.ownerDocument;
    const move=root.querySelector('[data-mode="move"]');
    if(move){
      // Replace disabled command slots, never bind a foreign unit to an order.
      const buttons=[button(doc,'move','이동 범위'),button(doc,'attack','공격 범위'),button(doc,'history','사용 이력')];
      move.replaceWith(buttons[0]);
      root.querySelector('[data-mode="attack"]').replaceWith(buttons[1]);
      root.querySelector('[data-mode="guard"]').replaceWith(buttons[2]);
      const log=doc.createElement('section');
      log.className='intelLog';log.setAttribute('aria-label','적 명령 사용 이력');
      log.innerHTML='<div><strong>긴급 회피</strong><span></span><small></small></div><div><strong>추격</strong><span></span><small></small></div>';
      root.append(log);
      activate(root,u,buttons,log);
    }
    if(focus?.root!==root||!focus.log)return;
    const {evade,pursue}=history(state,u);
    const stamp=[state.round,evade.at(-1),pursue.at(-1)].join('/');
    if(stamp===focus.log.dataset.stamp)return;
    focus.log.dataset.stamp=stamp;
    for(const [i,uses] of [evade,pursue].entries()){
      const row=focus.log.children[i],next=uses.at(-1)+3;
      row.querySelector('span').textContent=uses.length?uses.slice().reverse().map(n=>n+'R').join(' · '):'사용 기록 없음';
      row.querySelector('small').textContent=!uses.length?'':next>state.round?next+'R 재사용':'쿨타임 종료';
    }
  }
  function squad(root,u){
    root.querySelector('.intelSquad')?.remove();
    if(!u.side){focus=null;return}
    const doc=root.ownerDocument,box=doc.createElement('section');
    box.className='intelSquad';
    const buttons=[button(doc,'move','다음 한 칸')];
    if(u.role!=='mining')buttons.push(button(doc,'attack','공격 범위'));
    box.append(...buttons);root.append(box);activate(root,u,buttons,null);
  }
  function ranges(g,e,s,tileLine){
    const f=focus;
    if(!f||f.scene!==s||s!==state||f.root.hidden||s.winner!=null||e.sequence||e.preview||
       selectedTag||selection?.mode||s.pause||!['move','attack'].includes(f.mode))return;
    const u=f.id?popup==='captain'&&selection?.id===f.id&&selection.deployment===f.deployment&&selection:
      s.troops.find(t=>t.side===1&&t.serial===f.serial);
    if(!u||!u.side||f.id&&(!f.root.classList.contains('enemyDock')||!f.buttons[0].isConnected))return;
    const move=f.mode==='move';
    g.save();
    if(move)g.setLineDash([4,2]);
    for(const p of cells(s,u,f.mode)){
      tileLine(g,e,p.x,p.y,move?'#71e4ffed':'#ffaf7fef',move?'#28a8f544':'#ff663d42');
    }
    g.restore();
  }
  function shipments(g,e,s,w,h){
    if(s!==state||s.winner!=null||e.sequence||e.preview)return;
    const loads=[];
    for(const t of s.troops){
      const load=cargo(s,t);
      if(load&&(t.side||load.winning))loads.push({t,...load});
    }
    if(!loads.length)return;
    // Give the decisive load first choice of space. Keep health and command
    // markers readable even when two squads pass through the same cell.
    loads.sort((a,b)=>b.winning-a.winning||b.t.side-a.t.side);
    const hud=u=>globalThis.CoriumThree?.unitHud?.(u),occupied=[];
    for(const u of [...s.troops,...s.captains]){
      const view=hud(u);
      if(!view||view.hidden)continue;
      if(view.rect)occupied.push(view.rect);
      if(view.body)occupied.push(view.body);
    }
    const size=Math.max(11,Math.min(15,Math.round(12*e.scale))),height=size+6;
    g.save();
    g.font='bold '+size+'px system-ui';g.textBaseline='middle';g.textAlign='left';
    g.lineWidth=1.2;
    for(const {t,amount,winning} of loads){
      const view=hud(t);
      if(view?.hidden)continue;
      let cx,top;
      if(view?.bar){
        cx=view.bar.x+view.bar.width/2;top=view.rect?.top??view.bar.y-2;
      }else{
        const pos=CombatArt.position(t,e.time),p=e.gridPoint(pos.x,pos.y);
        cx=p.x;top=p.y-30*e.scale;
      }
      const label=(winning?'입고 시 승리 · ':'')+amount;
      const width=Math.ceil(g.measureText(label).width)+22;
      const line=winning?(t.side?'#ff7e66':'#70ffce'):'#ffc698';
      let box,best=Infinity;
      for(const dy of [0,1,2])for(const dx of [0,-1,1]){
        const left=Math.max(3,Math.min(w-width-3,cx-width/2+dx*(width*.6+5)));
        const y=Math.max(3,Math.min(h-height-3,top-3-height-dy*(height+3)));
        const right=left+width,bottom=y+height;
        const cost=dy+Math.abs(dx)*1.5+occupied.reduce((n,r)=>n+(
          r.left<right+2&&r.right>left-2&&r.top<bottom+2&&r.bottom>y-2?10:0),0);
        if(cost<best){box={left,right,top:y,bottom};best=cost}
      }
      occupied.push(box);
      const {left,right,top:y,bottom}=box,mid=y+height/2;
      g.strokeStyle=line;
      if(best>0){
        g.beginPath();g.moveTo(cx,top);g.lineTo(Math.max(left+5,Math.min(right-5,cx)),bottom);g.stroke();
      }
      g.beginPath();g.roundRect(left,y,width,height,5);
      g.fillStyle=winning?line:'#101b29f5';g.fill();g.stroke();
      g.fillStyle=winning?'#121d2b':'#a6ffed';
      g.beginPath();g.moveTo(left+9,mid-5);g.lineTo(left+13,mid);
      g.lineTo(left+9,mid+5);g.lineTo(left+5,mid);g.closePath();g.fill();
      if(!winning)g.fillStyle='#ffeed9';
      g.fillText(label,left+17,mid+.5);
    }
    g.restore();
  }
  function clear(){focus=null}
  return Object.freeze({observe,history,cargo,cells,sync,squad,ranges,shipments,clear});
})();
