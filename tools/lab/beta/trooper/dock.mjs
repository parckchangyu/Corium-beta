import {readFile} from 'node:fs/promises';

function lessons(h){
  const active=r=>document.querySelector('[data-corps-role="'+r+'"]')?.getAttribute('aria-pressed')==='true';
  const info=r=>TrooperCorps.info(0,r);
  const tab=(page,title,text)=>({title,text,focus:'[data-carrier-page="'+page+'"]',done:()=>carrierPage===page});
  return {
    operations:[
      {checkpoint:true,title:'아군 캐리어를 누르세요',text:'채굴 분대만 광산에 배치하세요. 전투 분대는 AI가 지휘해요.',
        enter(){h.start()},focus:'#stage',tiles:[h.ship(0,'캐리어')],done:()=>popup==='carrier'},
      {title:'채굴 경로',text:'광산 세 곳을 바로 선택할 수 있어요. 1번은 대형, 2번과 3번은 소형이에요.',focus:'[data-mine="0"]'},
      tab('buy','생산을 누르세요','액션 중에도 분대를 생산하면 바로 움직입니다.'),
      {title:'화력을 선택하세요',text:'채굴 분대를 지킬 화력 분대를 만들어 볼게요.',focus:'[data-corps-role="fire"]',done:()=>active('fire')},
      {title:'화력 1분대를 생산하세요',text:'코리움을 써서 소형 병사 3기를 출격시켜요.',focus:'[data-recruit]',done:()=>info('fire').count===1},
      {title:'자동 교전',text:'전투 분대는 전선을 나눠 맡아요. 채굴 분대와 엘리트를 지키고 적 트루퍼를 공격해요.',focus:'.squadNote'},
      {title:'귀환을 누르세요',text:'화력 분대가 다쳤어요. 체력이 절반 이하인 분대만 기지로 돌아와요.',
        enter(){
          const t=activeTroops(0).find(u=>u.role==='fire');
          Object.assign(t,{x:5,y:8,ix:5,iy:8});TrooperCorps.hurt(t,60);
        },focus:'[data-corps-action="recall"]',done:()=>info('fire').repairing===1},
      {title:'정비를 지켜보세요',text:'기지에서만 잃은 병사를 보충해요.\n정비가 끝나면 자동으로 전투에 복귀해요.',
        enter(){hidePanels()},play:true,done:()=>info('fire').repairing===0},
      {title:'다시 3기가 모였어요',text:'전멸한 분대는 새로 생산해야 해요.\n전사한 엘리트는 다음 경기부터 출격할 수 있어요.'}
    ],
    upgrades:[
      {checkpoint:true,...tab('up','업그레이드를 누르세요','채굴 분대의 정원과 규모를 바꿔 볼게요.'),enter(){h.start({funds:500});showCarrier()}},
      {title:'분대 증원을 누르세요',text:'채굴 분대의 정원만 1에서 3으로 늘어납니다.',focus:'[data-corps-action="cap"]',done:()=>info('mining').cap===3},
      tab('buy','생산을 누르세요','늘어난 정원에 채굴 분대를 더할 수 있어요.'),
      {title:'채굴 1분대를 생산하세요',text:'새 분대는 다른 분대와 따로 움직여요.',focus:'[data-recruit]',done:()=>info('mining').count===2},
      tab('up','업그레이드로 돌아가세요','두 분대를 함께 강화할게요.'),
      {title:'규모 강화를 누르세요',text:'소형 3기에서 중형 2기로 바뀌어요.\n한 분대가 더 많은 코리움을 옮깁니다.',focus:'[data-corps-action="tier"]',done:()=>info('mining').tier===2},
      tab('ops','채굴을 누르세요','채굴 분대가 두 곳으로 나뉘는 걸 확인할게요.'),
      {title:'1번 광산을 선택하세요',text:'분대 수를 입력할 필요 없이 선택한 곳에 고르게 나뉘어요.',
        focus:'[data-target="0"]',done:()=>info('mining').assigned[0]===1},
      {title:'광산 두 곳에 한 분대씩 배치됐어요',text:'후속 분대도 선택한 경로에 자동으로 배정됩니다.',focus:'[data-mine]'}
    ]
  };
}
function tutorial(s,one){
  const replace=(start,end,value)=>{
    const a=s.indexOf(start),b=s.indexOf(end,a+1);
    if(a<0||b<=a)throw Error('Missing carrier training section '+start);
    s=one(s,s.slice(a,b),value);
  };
  replace('  const operations=[','  const reserve=[','  const {operations,upgrades}=('+lessons.toString()+')(h);\n');
  s=one(s,"startBase({mode:'tutorial',test:true,","startBase({mode:'tutorial',squadTraining:['01','02','09A','09B','09C','09D','09E'].includes(session.id),test:true,");
  s=s.replace('트루퍼 운용','자동 교전과 귀환').replace('캐리어 강화','분대 증원과 강화')
    .replace('캐리어의 운용 탭에서 손패를 누르세요','캐리어에서 손패를 누르세요')
    .replace('트루퍼 생산\',\'엘리트 출격\',\'손패 교체\',\'트루퍼 강화','분대 생산\',\'엘리트 출격\',\'손패 교체\',\'분대 강화')
    .replace('트루퍼 / 화물 손실','분대 / 화물 손실')
    .replace("focus:'#modal .commandName'","focus:'#modal .squadTitle'")
    .replace("focus:'#modal .enemyLevel'","focus:'#modal .squadStrip'")
    .replace('적이 전투와 채굴에 얼마나 투자했는지','적이 각 병과를 얼마나 강화했는지');
  replace('  function sendTeam(){',"  return {'01':landing",`  function sendTeam(){
    start();leader=activeTroops(0)[0];balance=state.corium[0];
  }
  const mining=[
    {checkpoint:true,title:'채굴 분대가 출발을 기다려요',text:'소형 채굴병 3기가 한 분대로 움직여요.',
      enter:sendTeam,tiles:()=>[{x:leader.x,y:leader.y,label:'채굴'}]},
    {title:'1번 광산에는 채굴 칸이 2개예요',tiles:faces([0]),text:'대형 광산에서 소형 채굴병 한 기는 코리움 20을 옮겨요.'},
    {title:'2·3번 광산에는 한 칸씩 있어요',tiles:faces([1,2]),text:'소형 광산에서는 한 기가 코리움 10을 옮겨요.'},
    {checkpoint:true,restore:sendTeam,title:'가까운 광산으로 출발',text:'분대가 채굴 칸에 도착하는 걸 지켜보세요.',play:true,done:()=>leader.mode==='mining'},
    {title:'채굴 시작',text:'채굴이 끝나면 스스로 돌아와요.',play:true,done:()=>leader.mode==='back'&&leader.carry>0},
    {title:'짐을 실었어요',text:'운반 중인 코리움은 아직 쓸 수 없어요.',tiles:()=>[{x:leader.x,y:leader.y,label:'운반 중'}]},
    {title:'캐리어로 돌아가는 중',text:'도착하면 코리움이 얼마나 늘어나는지 보세요.',focus:ore,play:true,done:()=>leader.unloadedAt!=null&&state.corium[0]>balance},
    {title:'첫 입고 완료',text:'3기가 코리움을 10씩 가져와 총 30이 늘었어요.',focus:ore},
    {...carrier(0,'아군 캐리어를 누르세요','연습용 채굴 분대를 한 분대 더 준비했어요.'),checkpoint:true,restore:sendTeam,
      enter(){
        hidePanels();
        if(activeTroops(0).length===1){TrooperCorps.apply(0,'mining','cap');TrooperCorps.apply(0,'mining','buy')}
      }},
    {title:'1번 광산을 켜세요',text:'채굴 탭에서 1번 광산을 눌러 보세요.',focus:'[data-mine="0"]',done:()=>state.mineSelection[0][0]},
    {title:'두 광산에 한 분대씩 배치됐어요',text:'1번을 한 번 더 눌러 경로를 끄세요.',focus:'[data-mine="0"]',done:()=>!state.mineSelection[0][0]},
    {title:'한 광산에 두 분대가 모였어요',text:'같은 채굴 칸에서 네 분대 이상이 일하면 속도가 느려집니다.',focus:'.squadNote'}
  ];
`);
  // The crew course now uses the same ten-tile berth and real ship menus.
  // Chapter 10 keeps its original eight-tile skill demonstrations.
  const old=s.slice(s.indexOf('  const reserve=['),s.indexOf('  const designation=['));
  if(!old.startsWith('  const reserve=['))throw Error('Missing reserve training');
  const rev=old.replace(/\bhome\b/g,'crewHome').replace(/\bfront\b/g,'crewFront')
    .replace('h.start();hero=spawn(\'U10\',crewHome)',`h.start();hero=spawn('U10',crewHome);
        state.ready[1]=false;TrooperCorps.apply(1,'mining','tier');state.ready[1]=true`)
    .replace("{title:'비어 있는 B 부두를 누르세요'",
      `{title:'이동을 누르세요',text:'현재 정박지와 적 캐리어 위치를 확인하세요.',focus:'[data-carrier-page="sail"]',done:()=>carrierPage==='sail'},
    {title:'비어 있는 B 부두를 누르세요'`)
    .replace("tiles:[here({x:7,y:3.5},'B 부두',sail)]",`focus:'[data-sail="1"]'`)
    .replace('state.upgrades[1]=[1,2,1];hidePanels()', 'hidePanels()')
    .replace('적은 전투와 수용량보다 채굴을 한 단계 더 올렸어요','적은 중형 채굴 분대를 운용하고 있어요')
    .replace("focus:'.enemyLevel'","focus:'.squadStrip'")
    .replace('선체가 피해를 받아도 상대의 보유 코리움은 줄지 않아요','캐리어는 공격을 받으면 반격해요. 이번에는 한 번에 격침해 볼게요.')
    .replace('state.mineSelection[0]=state.mines.map((v,i)=>!i);', "state.corps[0].mining.targets=state.mines.map((v,i)=>!i).concat(false);")
    .replaceAll('{x:4,y:6}','{x:4,y:8}')
    .replaceAll('{x:4,y:4}','{x:4,y:6}')
    .replace('트루퍼 생산을 두 번 누르세요','1분대 생산을 두 번 누르세요')
    .replace('새로 합류한 트루퍼도','새로 합류한 채굴 분대도')
    .replace('h.start();state.troops=activeTroops(0);state.upgrades[0][2]=1;central();showCarrier();',
      `h.start({funds:250});state.troops=activeTroops(0);TrooperCorps.apply(0,'mining','cap');
        central();showCarrier();carrierPage='buy';syncCarrier();`)
    .replace("focus:'[data-recruit]',done:()=>count()===5","focus:'[data-recruit]',done:()=>count()===3")
    .replace('state.upgrades[0][2]=1;spawnTrooper(0);spawnTrooper(0);central();','central();')
    .replace('worker=returnCargo(activeTroops(0).find(t=>!t.foreman),4,6);','worker=returnCargo(activeTroops(0)[0],4,8);')
    .replace('worker.hp=6;','TrooperCorps.hurt(worker,worker.hp-6);')
    .replaceAll('트루퍼가','채굴 분대가')
    .replace('const cargo=coriumMineYield(0);','const cargo=3*coriumMineYield(0);')
    .replace('CFG.goal-2*cargo','CFG.goal-cargo')
    .replace('state.upgrades[0][2]=1;', '')
    .replace('const [a,b]=activeTroops(0),[e]=activeTroops(1);','const [a]=activeTroops(0),[e]=activeTroops(1);')
    .replace('returnCargo(a,3,5,1.32);returnCargo(b,4,5,1.32);returnCargo(e,4,3,.76);',
      'returnCargo(a,4,7,1.32);returnCargo(e,4,2,.76);');
  s=one(s,old,'  const crewHome={x:4,y:9},crewFront={x:4,y:7};\n'+rev);
  return one(s,"return place(t,{x,y},{mode:'back',carry:coriumMineYield(0),cargoOrigin:0,move});",
    "return place(t,{x,y},{mode:'back',carry:3*coriumMineYield(0),cargoOrigin:0,move});");
}
function guide(s,one){
  s=s.replace('아군 캐리어를 누르면 트루퍼를 생산하고 광산별 경로를 바꾸거나 손패를 열 수 있습니다.','캐리어에서 채굴, 생산, 업그레이드, 이동과 손패를 엽니다. 이동 탭에서 빈 이웃 정박지를 고르고 다시 누르면 취소합니다.')
    .replace('커맨드 때만 엘리트 출격과 분대 생산이 가능합니다.', '액션 중에도 엘리트 출격과 분대 생산이 가능합니다. 분대는 즉시 움직이고 새 엘리트는 다음 커맨드부터 명령을 받습니다.')
    .replace('전투, 채굴, 수용량 강화 단계를 볼 수 있습니다.','병과별 규모와 분대 수를 볼 수 있습니다.')
    .replace('캐리어가 직접 공격받아도 보유 코리움은 줄지 않습니다.','캐리어는 공격받으면 자동으로 반격합니다. 보유 코리움은 줄지 않습니다.')
    .replace('표적이 사라지면 엘리트, 운반 중인 트루퍼, 빈손인 트루퍼 순으로 새 표적을 찾습니다.','자율 교전에서는 병과에 따라 표적을 고릅니다. 저격은 지원과 후열을, 수호는 가까운 아군을 위협하는 적을 우선합니다.')
    .replace('전투 불능이 돼도','전사해도').replace('철수하거나 전투 불능이 돼도','철수하거나 전사해도')
    .replace('트루퍼 생산이 가능합니다','분대 생산이 가능합니다');
  s=one(s,"['전투 불능','체력이 0이 된 엘리트는 캐리어로 자동 귀환합니다. 토큰은 덱에 다시 섞이고, 이후 무작위로 뽑히면 원래 비용으로 체력을 모두 회복해 출격합니다.']",
    "['전사','체력이 0이 되면 해당 경기에는 다시 출격할 수 없습니다. 보유한 엘리트는 다음 경기에서 그대로 사용할 수 있습니다.']");
  const from=s.indexOf("      ['채굴','코리움은 언제"),to=s.indexOf("      ['지역 효과',",from);
  if(from<0||to<from)throw Error('Missing crew guide');
  return one(s,s.slice(from,to),`      ['채굴','코리움은 언제 보유량에 더해지나요?',[
        ['광산','중앙 1번은 채굴 칸 두 곳, 소형 2·3번은 한 곳씩입니다. 같은 칸에서 4분대 이상이 채굴하면 느려집니다.'],
        ['배치','캐리어의 채굴 탭에서 광산을 고르세요. 선택한 광산에 분대가 고르게 나뉩니다. 채굴 분대는 공격하지 않습니다.'],
        ['적재량','전원 생존 시 소형·중형·대형 분대가 소형 광산에서 30·40·50씩 운반합니다. 중앙 광산은 두 배입니다.'],
        ['입고','캐리어에 도착하면 코리움이 늘어납니다. 경로가 바뀌어도 이미 실은 짐은 배달합니다. 일반 입고로는 체력이 회복되지 않습니다.']]],
      ['트루퍼','병과별 분대를 어떻게 지휘하나요?',[
        ['생산','채굴 1분대로 시작합니다. 코리움을 써서 병과별로 생산하세요. 전멸한 분대는 자동 충원되지 않습니다.'],
        ['전투','수호는 전열을 지키고 돌격은 빠르게 접근합니다. 화력은 인접한 적에게 추가 피해를 주고 제어는 적 분대의 이동을 늦춥니다.'],
        ['지원과 저격','지원은 다른 아군 분대의 생존자를 치료합니다. 저격은 장애물을 넘겨 적 후열을 노립니다.'],
        ['자동 교전','채굴 분대만 직접 배치합니다. 전투 분대는 AI가 전선을 나눠 맡아 채굴 분대와 엘리트를 지키고 적 트루퍼를 공격합니다. 전황에 맞춰 임무도 바뀝니다.'],
        ['귀환','생산 탭에서 병과를 선택하고 귀환을 누르면 체력이 절반 이하인 분대만 돌아옵니다. 정비가 끝나면 채굴 분대는 선택한 광산으로, 전투 분대는 전선으로 복귀합니다.'],
        ['분대 증원','선택한 병과의 정원이 1 → 3 → 6 → 10분대로 늘어납니다. 빈 자리는 생산으로 채우세요.'],
        ['규모 강화','같은 병과의 모든 분대가 소형 3기 → 중형 2기 → 대형 1기로 바뀝니다. 기존 체력 비율은 유지됩니다.']]],
`);
}
export async function installDock(patch,one){
  const [js,css]=await Promise.all(['dock-runtime.js','dock.css'].map(name=>readFile(new URL(name,import.meta.url),'utf8')));
  await patch('beta-portal.css',s=>s+'\n'+css);
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"let carrierPage='ops',carrierReadout='';",js+"\nlet carrierPage='ops',carrierReadout='';");
    s=one(s,"if(popup!=='carrier')return;","if(popup!=='carrier')return;\n  if(state.corps)return CorpsDock.build();");
    s=one(s,'function syncCarrier(){','function syncCarrier(){\n  if(state.corps)return CorpsDock.sync();');
    s=one(s,"popup='enemyCarrier';","popup='enemyCarrier';\n  if(state.corps)return CorpsDock.build(true);");
    s=one(s,'function syncEnemyCarrier(){','function syncEnemyCarrier(){\n  if(state.corps)return CorpsDock.sync(true);');
    s=one(s,"if(!canManageField()||state.phase!=='command'||!state.hand.includes(id))return;",
      "if(!canDeployNow(0)||!state.hand.includes(id))return;");
    s=one(s,"b.disabled=u?!u.live:!mine||state.phase!=='command';",
      "b.disabled=u?!u.live:!mine||!canDeployNow(0);");
    s=one(s,"if(state.phase!=='command'||state.ready[0])return;\n        else showDrawer();",
      "if(canDeployNow(0))showDrawer();");
    s=one(s,"const identity=u=>(u.side?'적군':'아군')+' · '+u.role;",
      "const identity=u=>waitingForCommand(u)?'다음 커맨드':(u.side?'적군':'아군')+' · '+u.role;");
    return s.replace('전투 불능 · 캐리어 귀환','전사').replace(' · 전투 불능',' · 전사').replace("u.live?'선택':'귀환 중'","u.live?'선택':'전사'");
  });
  await patch('territos/v17/shell.js',s=>s.replace("fallen:'전투 불능 · 귀환'","fallen:'전사'").replace('트루퍼 생산','분대 생산').replace('트루퍼 강화','분대 강화'));
  await patch('territos/v17/expedition.js',s=>guide(s,one));
  await patch('territos/battle-v15.js',s=>{
    s=one(s,"function showDrawer(){if(!canManageField()||state.phase!=='command')return;",
      "function showDrawer(){if(!canDeployNow(0))return;");
    s=one(s,"settings=makeStage(stage,scenario.mode==='tutorial');","settings=makeStage(stage,scenario.mode==='tutorial'&&!scenario.squadTraining);");
    s=one(s,"if (popup==='carrier' && canPlanCarrier()) {","if (popup==='carrier' && (!state.corps||carrierPage==='sail') && canPlanCarrier()) {");
    return one(s,"if(state?.matchMode==='friend'){FriendField.sail(site);return}",
      "if(state.corps){CorpsDock.sail(site);return}\n  if(state?.matchMode==='friend'){FriendField.sail(site);return}");
  });
  await patch('territos/v16/world.js',s=>one(s,"if(popup==='carrier' && canPlanCarrier())",
    "if(popup==='carrier' && (!state.corps||carrierPage==='sail') && canPlanCarrier())"));
  await patch('beta-portal.js',s=>tutorial(s,one));
}
