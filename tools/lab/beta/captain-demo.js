// SkillDemo runs in its own 5x5 scene. Drive it with the production order
// implementation, including the two-second flight and actual resource loss.
function captainScenario(){
  actor.x=2;actor.y=5;
  enemy=unit('U02',1,4,5);
  const faction=actor.faction;
  state.round=CaptainOrders.unlock;
  Object.assign(state,{squadIds:[[actor.id],[enemy.id]],boarders:[],hatchAt:[0,0],
    hand:[],enemyHand:[],library:[],enemyLibrary:[],redeployRound:[{},{}],ready:[false,false],
    corium:[100,1000],skillSides:[]});
  CaptainOrders.init();
  if(faction==='union'){
    target=point(4,5);crew(1,5,6);
    ally=unit(actor.id==='U03'?'U04':'U03',0,3,6);
  }
  if(faction==='astra'){
    unit('U03',1,3,4);crew(1,3,6);
    // The preview has no carrier. Give the local edge the enemy docking lane.
    state.site[1]=0;
  }
  if(faction==='monarch'){
    actor.curhp=actor.hp*.75;
    schedule(1.6,()=>strike(actor,enemy));
    for(let i=1;i<=3;i++)schedule(1+i*1.25,()=>{state.round++;CaptainOrders.newRound()});
  }
  customTrigger=()=>CaptainOrders.issue(actor,target);
  releaseAt=.85;end=faction==='union'?4.2:faction==='monarch'?5.2:3.15;
}
function captainResult(){
  if(!attempted)return spec.name+' · '+CaptainOrders.unlock+'라운드';
  const left=CaptainOrders.remaining(actor);
  switch(actor.faction){
    case 'union':return state.wings.length?'폭격까지 '+(state.wings[0].at-state.elapsed).toFixed(1)+'초':'V자 3칸 폭격 · 아군도 피해를 받습니다';
    case 'black_comet':return '적 코리움 1,000 → '+state.corium[1]+' · 아군 코리움 '+state.corium[0];
    case 'astra':return '적군 전원 귀환 · 다음 라운드부터 기본 비용으로 재출격';
    case 'monarch':return left?'강화 '+left+'R · 체력 '+actor.hp+' · 공격력 '+number(FieldAbilities.stat(actor,'atk'))+' · 방어력 '+number(100*FieldAbilities.stat(actor,'defense'))+'%':'강화 종료 · 체력 '+actor.hp;
  }
}
function drawCaptainDemo(g,e,project,badge){
  const age=state.elapsed-releaseAt;
  if(actor.faction==='union'){
    if(age<0||age<2)for(const p of CaptainOrders.wing(0,target))
      TerritosWorld.tileLine(g,e,p.x,p.y,'#ffd49b',age<0?'#ffc15e35':'#ff55205d');
    else if(age<2.55){
      g.save();g.globalAlpha=1-(age-2)/.55;
      for(const p of CaptainOrders.wing(0,target))TerritosWorld.tileLine(g,e,p.x,p.y,'#fff4ce','#ff982fdb');
      g.restore();
    }
    return;
  }
  if(actor.faction==='black_comet'){
    badge(enemy,age<0?'1,000':age<1?'−250':'750','#ecacff',Math.max(0,age),true);
    badge(actor,'100','#ecacff',0,true);
  }
  if(age<0)return;
  if(actor.faction==='monarch'){
    const n=CaptainOrders.remaining(actor);
    badge(actor,n?'M00.EXE · '+n+'R':'강화 종료','#ffdf90',age);
  }
  if(actor.faction==='astra'){
    const docks=border(state.site[1]),k=Math.min(1,age/.85);
    if(age<1.15)for(const [i,v] of state.ultimateCues[0].tiles.entries()){
      const a=project(v.x,v.y),b=project(docks[i].x,docks[i].y);
      g.save();g.strokeStyle='#9fffd6';g.lineWidth=2;g.globalAlpha=Math.max(.12,1-k);
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      g.globalAlpha=1;g.fillStyle='#bbffdc';g.beginPath();g.arc(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k-24*Math.sin(k*Math.PI),4,0,2*Math.PI);g.fill();g.restore();
    }
    badge(actor,'강제 귀환','#b2ffcf',age);
  }
}
