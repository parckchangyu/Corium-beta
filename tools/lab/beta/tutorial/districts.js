// Three paired, disposable training fields. Compare real outcomes from the
// same order validators, map, clock and environment events used in a match.
globalThis.DistrictTrials=function(h){
  const records=[new Map(),new Map(),new Map()];
  let hero,rock,to,workers,initial,order,value;
  const mark=(tile,label,aboveUnit=false)=>({x:tile.x,y:tile.y,label,aboveUnit});
  const choice=(label,plan)=>[label,()=>{
    if(!plan()){h.note('이 명령을 내릴 수 없어요\n다시 시작해 주세요');return false}
    order=label;
  }];
  function field(mapId,environmentSeed){
    order='';value='';
    const drill=h.start({mapId,environmentSeed,deck:['U06','U01','U04','U10','U17']});
    drill.troops=[];
    drill.round=drill.environment.rules.period;
    RegionEnvironment.begin();
    // An adjacent, walkable pair avoids assumptions about future cover edits.
    const inside=p=>RegionEnvironment.inside(p);
    rock=drill.environment.rocks.find(r=>r.at!=null);
    const positions=rock?neighbors(rock.x,rock.y):Array.from({length:64},(_,i)=>({x:i%8,y:i>>3})).filter(inside);
    for(const at of positions){
      if(!valid(at.x,at.y)||inHomeBerth({side:0},at))continue;
      to=neighbors(at.x,at.y).find(p=>valid(p.x,p.y)&&!inside(p)&&!inHomeBerth({side:0},p));
      if(!to)continue;
      hero=h.spawn('U06',at.x,at.y);
      initial=hero.curhp;
      return;
    }
    throw Error('Missing playable terrain training pair on map '+mapId);
  }
  function quarry(){
    field(6,776);
    // This is a damaged rock with one hit left. Its destruction and the
    // actual opening of the tile are resolved by the ordinary attack path.
    while(rock.hp>1)RegionEnvironment.hitRock(rock);
  }
  function grove(){
    order='';value='';
    const drill=h.start({mapId:15});
    workers=activeTroops(0);
    drill.troops=workers;
    const lanes=border(0).flatMap(p=>neighbors(p.x,p.y))
      .filter(p=>valid(p.x,p.y)&&!inHomeBerth({side:0},p)).sort((a,b)=>a.x-b.x);
    for(const [i,t] of workers.entries()){
      const {x,y}=lanes[i%lanes.length];
      Object.assign(t,{x,y,ix:x,iy:y,face:null,mode:'back',mine:i,
        carry:coriumMineYield(i),cargoOrigin:i,move:0});
    }
    initial=drill.deposits[0];
  }
  function depart(){
    if(!canPlanCarrier()||state.site.includes(1))return false;
    state.events.push({type:'carrier',side:0,site:1});
    return true;
  }
  function play(text,done=()=>state.round>state.environment.rules.period){
    return {title:()=>order+' · 실행 중',text,left:true,play:true,
      enter(){hidePanels();phaseAction()},
      done:()=>done()||state.winner!==null};
  }
  const again=i=>['다른 수 보기',()=>{h.goto(i*3);return false}];
  function result(i,read,title,text,label){
    const list=records[i];
    return {
      wide:true,title,text,
      enter(){BattleCinema.finish();hidePanels();value=read();list.set(order,value)},
      html:()=>'<dl class="oneResults" aria-label="'+label+'">'+
        Array.from(list,([name,v])=>'<div class="'+(name===order?'recent':'')+'"><dt>'+name+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>',
      choices:[again(i),i===2?['마치기',()=>{h.exit();return false}]:['다음 지역　›',()=>true]]
    };
  }
  const move=()=>planMove(hero,to);
  return {D2:[
    {title:'적철 채석장 · 낙석',enter:quarry,
      text:'한 번만 더 맞으면 부서질 암석이에요\n뒤따르는 수송대의 길을 열려면?',
      tiles:()=>[mark(rock,'낙석'),mark(to,'우회')],
      choices:[choice('암석 공격',()=>planAttack(hero,rock)),choice('옆길 우회',move)]},
    play('낙석 칸에 길이 열리는지 확인하세요'),
    result(0,()=>RegionEnvironment.rockAt(rock)?'막힘':'개방',
      ()=>value==='개방'?'수송로를 열었어요':'엘리트만 이동했어요',
      ()=>value==='개방'?'마지막 일격으로 바위를 없앴어요\n다음 수송대는 이 칸을 지날 수 있어요':
        '옆길로 돌아가면 엘리트는 곧바로 움직일 수 있어요\n원래 길에는 암석이 남아요','낙석 칸 상태'),

    {title:'수액림 · 세 광산',enter:grove,
      text:'세 광산의 짐이 정박지 한 칸 앞에 있어요\n3초 안에 모두 입고하려면?',
      tiles:()=>workers.map((t,i)=>mark(t,(i+1)+'번',true)),
      choices:[choice('즉시 이동',depart),choice('정박 유지',()=>true)]},
    play('짐을 내릴 때만 코리움이 늘어요',()=>state.elapsed+1e-8>=3),
    result(1,()=>workers.filter(t=>t.unloadedAt!=null).length+'/3',
      ()=>'입고 '+value+' · 코리움 +'+(state.deposits[0]-initial),
      ()=>value==='3/3'?'세 광산의 짐이 모두 도착했어요\n이제 다음 수송로에 맞춰 캐리어를 옮겨도 돼요':
        '캐리어를 먼저 옮기면 짐도 새 정박지로 향해요\n운반 중인 짐은 아직 입고로 세지 않아요','3초 안에 입고한 광산'),

    {title:'행성핵 분지 · 맥동',enter(){field(16,497)},
      text:'액션이 끝날 때 붉은 구역에 맥동이 와요\n피해 없이 넘길 한 수는?',
      tiles:()=>[mark(hero,'위험',true),mark(to,'안전')],
      choices:[choice('경계로 버티기',()=>planGuard(hero)),choice('안전 칸 이동',move)]},
    play('액션이 끝날 때 유닛의 위치를 보세요'),
    result(2,()=>Math.round(initial-hero.curhp),
      ()=>value?'맥동 피해 '+value:'맥동을 피했어요',
      ()=>value?'맥동은 액션 종료 시점의 위치를 확인해요\n경보가 뜨면 먼저 탈출 경로를 잡으세요':
        '구역을 빠져나와 체력을 지켰어요\n다음 맥동은 상단 경보에서 확인하세요','맥동 피해')
  ]};
};
