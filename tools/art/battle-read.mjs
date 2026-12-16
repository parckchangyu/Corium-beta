// Client presentation only. Never annotate an order, recompute damage, advance
// an attack clock or change the replay/simulator's existing six outcomes.
function makeBattleRead(){
  const cues=new WeakMap(),locked=new WeakMap(),opened=new WeakSet();
  function cue(source,kind,target,aim){
    const strike=source.strike?.at===state.elapsed?source.strike:null;
    cues.set(source,{kind,at:state.elapsed,target,order:source.order,
      x:aim.to.x,y:aim.to.y,sx:strike?.sx??source.x,sy:strike?.sy??source.y});
  }
  function reacquire(source,aim,enemy){
    if(globalThis.CORIUM_SKILL_PREVIEW)return;
    // Called only after the existing followAfterSkill check has succeeded.
    // A pursuit passive, a replacement occupying this tile, or another
    // deployment of the same elite cannot inherit the lock.
    locked.set(aim,{enemy,deployment:enemy.deployment,order:source.order});
    cue(source,'relock',enemy,aim);
    audio('read/relock',source);
  }
  function breakLock(aim){
    if(aim)locked.delete(aim);
  }
  function receipt(hit,amount){
    const {source,target,result}=hit,order=source.order,aim=source.pursuitAim||order;
    if(globalThis.CORIUM_SKILL_PREVIEW||!(amount>0)||!source.id||!target.id||
       !order||order.kind!=='attack'||!aim?.to||hit.spread||hit.protecting||
       hit.skill||hit.steelwing||hit.counter||source.side===target.side)return null;
    if(result==='predicted'&&state.economy.tactics.predicted>1&&!opened.has(order)){
      opened.add(order);
      cue(source,'predicted',target,aim);
      audio('read/impact',target);
      return 'opening';
    }
    if(result!=='hit')return null;
    const active=locked.get(aim);
    if(active?.order===order&&active.enemy===target&&active.deployment===target.deployment&&
       target.x===aim.to.x&&target.y===aim.to.y)return 'relock';
    return null;
  }
  function waiting(unit){
    const o=unit.order;
    return o?.kind==='attack'&&o.occupied===false&&!o.structure&&!unit.pursuitAim&&!opened.has(o);
  }
  return Object.freeze({reacquire,breakLock,receipt,waiting,get:u=>cues.get(u)||null});
}

// Four quiet corners follow the board's actual surface (including islands,
// orbit and zoom). Only the local player's reserved tile is drawn.
function predictionBrackets(g,e,tile){
  const points=e.tileOutline(tile.x,tile.y);
  const mid=e.gridPoint(tile.x,tile.y);
  const inner=points.map(p=>({x:mid.x+.91*(p.x-mid.x),y:mid.y+.91*(p.y-mid.y)}));
  g.save();g.lineCap='square';g.lineJoin='bevel';g.beginPath();
  for(let i=0;i<4;i++){
    const v=inner[i],a=inner[(i+3)%4],b=inner[(i+1)%4];
    g.moveTo(v.x+(a.x-v.x)*.26,v.y+(a.y-v.y)*.26);
    g.lineTo(v.x,v.y);g.lineTo(v.x+(b.x-v.x)*.26,v.y+(b.y-v.y)*.26);
  }
  const w=Math.min(3.5,Math.max(1.8,2.15*e.scale));
  g.lineWidth=w+1.6;g.strokeStyle='#372a1cac';g.stroke();
  g.lineWidth=w;g.strokeStyle='#ffdc88';g.stroke();g.restore();
}

export {makeBattleRead,predictionBrackets};
export async function installBattleRead(patch,one){
  await patch('territos/battle-v15.js',s=>{
    const label='const tacticalLabel={';
    s=one(s,label,'const BattleRead=('+makeBattleRead.toString()+')();\n'+label+"relock:'재조준',");
    const follow='aim.to=tilePosition(enemy);aim.occupied=true;aim.followWindow=false;';
    s=one(s,follow,follow+'\n  BattleRead.reacquire(u,aim,enemy);');
    const window='aimed.followWindow=!!(cp.order.remaining';
    s=one(s,window,"if(result==='evade'||result==='graze')BattleRead.breakLock(aimed);\n  "+window);
    s=one(s,"  if(result==='predicted')audio('predicted',to);\n",'');
    s=one(s,"if(typeof DeploymentHUD!=='undefined')DeploymentHUD.strike(hit,actual);",
      "const presentation=BattleRead.receipt(hit,actual);\n      if(typeof DeploymentHUD!=='undefined')DeploymentHUD.strike(hit,actual,presentation);");
    // Manual confirmation only. AI planning and simulations never play a
    // reservation sound, even if they use the same planAttack helper.
    const select="rejectAction('주황색 공격 범위에서 선택하세요');return;\n    }\n    finishTargeting(unit);";
    s=one(s,select,select.replace('finishTargeting(unit);',
      "if(BattleRead.waiting(unit))audio('read/arm',unit.order.to);\n    finishTargeting(unit);"));
    return s;
  });
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"'적 · 암석 · 캐리어 선택　×'","'적 · 빈칸 · 암석 · 캐리어 선택　×'");
    s=one(s,'function strike(hit,amount){','function strike(hit,amount,presentation){');
    s=one(s,"const kind=!hit.spread&&['predicted','graze','intercept']",
      "const kind=presentation==='relock'?'relock':!hit.spread&&['predicted','graze','intercept']");
    s=one(s,'push(u,{at:state.elapsed,kind,amount});',
      "push(u,{at:state.elapsed,kind,amount,opening:presentation==='opening'});");
    s=one(s,'if(other){other.amount+=event.amount;return}',
      'if(other){other.amount+=event.amount;if(event.opening)other.opening=true;return}');
    s=one(s,"if(event.kind==='special'||event.kind==='steelwing'){",
      "if(event.opening||event.kind==='special'||event.kind==='steelwing'){");
    s=one(s,"push(u,{at:u.evadedAt,kind:'miss',text:tacticalLabel.evade});",
      "push(u,{at:u.evadedAt,kind:'evade',text:tacticalLabel.evade+' −0'});");
    s=one(s,'label.className=e.kind;',`label.className=e.kind;
    if(e.opening&&!Feedback.reduced())label.dataset.opening='true';`);
    return s;
  });
  await patch('territos/v16/world.js',s=>{
    const reticle='const p=e.gridPoint(aim.x,aim.y),r=6*s;';
    s=one(s,reticle,`if(typeof BattleRead!=='undefined'&&BattleRead.waiting(u)){
          predictionBrackets(g,e,aim);continue;
        }
        `+reticle);
    const tile='  function tileLine(g,e,x,y,color,fill) {';
    return one(s,tile,predictionBrackets.toString()+'\n'+tile);
  });
  await patch('territos/v17/three-theme.css',s=>s+`
/* One emphatic portrait beat. Other receipts retain the original cadence. */
#app #left .slotReadout .relock{color:#9ef7d4}
#app #left .slotReadout .evade{color:#d1e1ed}
#app #left .slotReadout .predicted{color:#ff87cf}
@keyframes coriumReadOpen{
  0%{color:#fff5c5;transform:scale(1.14)}
  32%{color:#ffaad7;text-shadow:0 0 5px #fa589d,0 1px 3px #041721}
  100%{color:#ff87cf;transform:scale(1)}
}
@media(prefers-reduced-motion:no-preference){
  #app #left .slotReadout .predicted[data-opening]{transform-origin:left center;animation:coriumReadOpen .31s ease-out}
}
`);
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,'적이 앞으로 나올 것 같다면 빈칸을 미리 지정해 적중을 노리세요. 적 엘리트가 그 칸에 들어오면 예측 치명타가 터집니다',
      '빈칸을 예약하면 금빛 모서리가 표시됩니다. 타격 순간 그 칸에 적 엘리트가 있으면 적중합니다');
    s=one(s,'공격 아이콘의 숫자를 확인하세요. 스침이나 회피가 뜬 뒤 타격이 남아 있다면 공격자의 이동기를 직접 사용하세요',
      '스침이나 회피 뒤 다시 조준할 수 있으면 공격자 초상 옆에 남은 타격 수가 표시됩니다. 이동기를 선택하고 이중 테두리 칸으로 이동하세요');
    return one(s,'원래 적이 있는 칸을 향해 다음 공격부터 타격으로 이어집니다. 이미 사용한 횟수는 돌아오지 않습니다',
      '다시 조준한 적에게 들어간 타격은 ‘재조준 −10’처럼 표시됩니다. 위력은 일반 타격과 같고 이미 사용한 횟수는 돌아오지 않습니다');
  });
}
