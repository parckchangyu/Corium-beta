// Executed in both the packaged battle and the simulation worker.
// The charge is a property of a side in a single match, never a roster stat.
const CaptainOrders=(()=>{
  const unlock=11, flight=2, reign=3;
  function steelwingRate(economy=globalThis.CORIUM_RELEASE?.economy){
    const rate=economy?.tactics?.steelwing??globalThis.CORIUM_RELEASE?.economy?.tactics?.steelwing??1;
    return Math.max(0,Math.min(1,rate));
  }
  const specials={
    union:{name:'스틸윙',icon:'skill-union',get text(){return '지정한 V자 3칸에 2초 뒤 폭격이 떨어집니다. 폭격 순간 그 칸에 있는 아군과 적군은 각각 현재 체력의 '+Math.round(steelwingRate()*100)+'%를 잃습니다'}},
    black_comet:{name:'깡통따기',icon:'skill-black_comet',text:'상대가 보유한 코리움의 25%를 없앤다. 사라진 코리움은 가져올 수 없다.'},
    astra:{name:'레보카 옴네르',icon:'skill-astra',text:'적군의 명령을 끊고 전원을 캐리어로 돌려보낸다. 엘리트는 체력을 유지하고 다음 라운드부터 기본 비용으로 다시 출격한다.'},
    monarch:{name:'M00.EXE',icon:'skill-monarch',text:'사용 라운드를 포함해 3라운드 동안 캡틴의 체력과 기본 공격력, 기본 방어력이 각각 200% 증가한다.'}
  };
  function init(){
    state.commanders=state.squadIds.map(ids=>({id:ids[0],spent:false,until:0,returns:{},castRound:null}));
    state.wings=[];state.ultimateCues=[];
  }
  function owner(u){
    const record=state?.commanders?.[u?.side];
    return u?.id&&record?.id===u.id&&u.faction===state.teams[u.side]?record:null;
  }
  function available(u){
    const r=owner(u);
    return !!(r&&u.live&&state.captains.includes(u)&&!r.spent&&state.round>=unlock&&
      canManageField()&&state.winner===null&&(state.phase==='action'||!state.ready[u.side]));
  }
  function remaining(u){
    return u?.ascended?Math.max(0,(owner(u)?.until||0)-state.round):0;
  }
  function transform(u,on){
    if(!u.live||!!u.ascended===on)return;
    const factor=on?3:1/3;
    u.hp=Math.round(u.hp*factor);
    u.curhp=Math.min(u.hp,u.curhp*factor);
    u.displayhp=Math.min(u.hp,u.displayhp*factor);
    u.modifiers=(u.modifiers||[]).filter(m=>m.source!=='M00.EXE');
    if(on)for(const stat of ['atk','defense'])u.modifiers.push({source:'M00.EXE',stat,relative:2});
    u.ascended=on;
  }
  function deployed(u){
    const r=state.commanders?.[u.side];
    if(!r)return;
    if(owner(u))r.deployed=true;
    const stored=r.returns[u.id];
    if(stored){
      u.curhp=u.displayhp=Math.min(u.hp,stored.hp);
      delete r.returns[u.id];
    }
    if(owner(u)?.until>state.round)transform(u,true);
  }
  function newRound(){
    for(const u of state.captains){
      u.ultimatePlan=null;
      if(u.ascended&&!remaining(u))transform(u,false);
    }
  }
  // The point faces away from the launching carrier. At a boundary turn the
  // formation inward without shrinking it or translating the selected point.
  function wing(side,p){
    if(!p||![p.x,p.y].every(v=>Number.isInteger(v)&&v>=0&&v<8))return null;
    for(let turn=0;turn<4;turn++){
      const [dx,dy]=[[0,1],[1,0],[0,-1],[-1,0]][(state.site[side]+turn)%4];
      const tiles=[{x:p.x,y:p.y},...[-1,1].map(n=>({x:p.x+dx+n*dy,y:p.y+dy-n*dx}))];
      if(tiles.every(t=>t.x>=0&&t.x<8&&t.y>=0&&t.y<8))return tiles;
    }
    return null;
  }
  function cue(u,detail,tiles=[]){
    const rival=u.faction==='black_comet'?state.captains.find(v=>v.live&&v.side!==u.side):null;
    state.ultimateCues.push({at:state.elapsed,side:u.side,faction:u.faction,detail,tiles,x:u.x,y:u.y,
      owner:u.id,caster:u.deployment,bank:rival?{x:rival.x,y:rival.y}:null});
    audio('ultimate/'+u.faction,u);
    // The extra beat is positional and runs on the pausable game clock.
    if(typeof queueMotionCue==='function'&&state.motionCues){
      const [delay,tag]=({union:[1.12,'flyby'],black_comet:[.37,'crush'],astra:[.58,'gate'],monarch:[.495,'lock']})[u.faction];
      const point=u.faction==='union'?tiles[0]:u.faction==='black_comet'?rival:u;
      queueMotionCue(delay,'ultimate/'+tag,{x:point?.x??u.x,y:point?.y??u.y},u.side);
    }
  }
  function recall(side){
    const victims=state.captains.filter(v=>v.live&&v.side===side);
    const crew=activeTroops(side);
    const points=[...victims,...crew].map(({x,y})=>({x,y}));
    for(const u of victims){
      // Return to reserve, preserving the original deployed HP fraction and
      // cooldowns. Do not trigger death, loot or voluntary withdrawal rewards.
      const r=state.commanders[side];
      r.returns[u.id]={hp:u.curhp/(u.ascended?3:1)};
      state.redeployRound[side][u.id]=state.round+1;
      const hand=side?state.enemyHand:state.hand,lib=side?state.enemyLibrary:state.library;
      if(hand.length>=3)lib.unshift(hand.shift());
      hand.push(u.id);
      Object.assign(u,{live:false,recalledAt:state.elapsed,removedAt:state.elapsed,boardAt:state.elapsed,route:[],order:null,
        commands:[],mode:null,windup:null,moving:false,ultimatePlan:null,skillTargets:{},exchangeLeader:null});
      state.boarders.push(u);
    }
    state.castQueue=state.castQueue.filter(r=>r.unit?.side!==side&&!victims.includes(r.target)&&!crew.includes(r.target));
    if(typeof hidePanels==='function'&&typeof selection!=='undefined'&&victims.includes(selection))hidePanels();
    state.formationDirty=true;state.hatchAt[side]=state.elapsed;
    const docks=border(state.site[side]);
    for(const [i,t] of crew.entries()){
      const {x,y}=docks[i%docks.length];
      Object.assign(t,{x,y,ix:x,iy:y,mode:t.carry?'back':'to',progress:0,move:0,hit:0,face:null,
        stepAt:null,workRate:0,returnedRound:state.round,strike:null});
      delete t.chippedAt;
    }
    return points.map((m,j)=>({...m,to:{x:docks[j%docks.length].x,y:docks[j%docks.length].y}}));
  }
  function issue(u,p){
    if(!available(u))return false;
    if(state.phase==='command'&&u.ultimatePlan){u.ultimatePlan=null;return true}
    const tiles=u.faction==='union'?wing(u.side,p):[];
    if(!tiles)return false;
    if(state.phase==='command')u.ultimatePlan={tiles};
    else apply(u,tiles);
    return true;
  }
  function apply(u,tiles){
    const r=owner(u),enemy=1-u.side;
    u.ultimatePlan=null;r.spent=true;r.castRound=state.round;
    switch(u.faction){
      case 'union':
        state.wings.push({source:u,tiles,at:state.elapsed+flight});
        state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);
        cue(u,'2초 후 폭격',tiles);break;
      case 'black_comet':{
        const loss=Math.floor(state.corium[enemy]*.25);
        state.corium[enemy]-=loss;
        r.destroyed=loss;
        cue(u,(enemy?'적 ':'아군 ')+'코리움 −'+loss);break;
      }
      case 'astra':{
        const points=recall(enemy);cue(u,points.length+'기 강제 귀환',points);break;
      }
      case 'monarch':
        r.until=state.round+reign;transform(u,true);cue(u,'3라운드 강화');break;
    }
  }
  function targets(){return [...state.captains.filter(v=>v.live),...state.troops.filter(t=>t.hp>0)]}
  function impact({source,tiles}){
    const rate=steelwingRate(state.economy);
    const hits=targets().filter(t=>tiles.some(p=>p.x===t.x&&p.y===t.y)).map(target=>({
      source,target,steelwing:true,steelwingRate:rate,damage:(target.id?target.curhp:target.hp)*rate
    }));
    if(hits.length)settleHits(hits);
    for(const p of tiles)vfx('hit',p.x,p.y,source.side);
    audio('ultimate/impact',tiles[0]);
  }
  function tick(){
    if(!state.wings)return;
    for(const strike of state.wings)if(state.elapsed+1e-8>=strike.at)impact(strike);
    if(state.wings.length)state.wings=state.wings.filter(a=>a.at>state.elapsed+1e-8);
    if(state.ultimateCues.length)state.ultimateCues=state.ultimateCues.filter(a=>state.elapsed-a.at<2.8);
  }
  function decide(u){
    const foe=1-u.side;
    if(u.faction==='union'){
      const units=targets();let score=0,tiles=null;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const cells=wing(u.side,{x,y});if(!cells)continue;
        let sum=0;
        for(const t of units)if(cells.some(p=>p.x===t.x&&p.y===t.y))
          sum+=(t.side===foe?1:-2)*(t.id?5:t.carry?1:.5);
        if(sum>score){score=sum;tiles=cells}
      }
      return score>=2||score>0&&state.round>=20?tiles:null;
    }
    if(u.faction==='black_comet')return state.corium[foe]>=CFG.goal*.45||state.round>=20&&state.corium[foe]>=4?[]:null;
    if(u.faction==='astra')return state.captains.some(v=>v.side===foe&&v.live&&!inHomeBerth(v))?[]:null;
    return [];
  }
  // Both sides commit from one snapshot. A simultaneous recall cannot silently
  // consume a charge that had already been launched by the other commander.
  function begin(){
    if(!state.commanders||state.round<unlock)return;
    const actions=[];
    for(const u of state.captains){
      if(!available(u))continue;
      const tiles=u.ultimatePlan?.tiles??(state.skillSides?.includes(u.side)?decide(u):null);
      if(tiles)actions.push({u,tiles});
    }
    actions.sort((a,b)=>Number(a.u.faction==='astra')-Number(b.u.faction==='astra'));
    for(const {u,tiles} of actions)apply(u,tiles);
  }
  return {specials,steelwingRate,unlock,init,owner,available,remaining,deployed,newRound,wing,issue,begin,tick};
})();
