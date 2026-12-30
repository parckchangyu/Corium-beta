// Apply only to the mounted game's training programs and handbook. The training
// marks select actual units, and orders go through the playable HUD buttons.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

function practiceSquad(find,label,title,text,setup){
  let selected,opened;
  return {
    title,text,
    enter(){
      hidePanels();
      globalThis.CoriumSquadInspector.close();
      selected=find();opened=false;
      setup?.(selected);
    },
    tiles:()=>[{x:selected.x,y:selected.y,label,click(){
      globalThis.CoriumSquadInspector.open(selected);
      opened=true;
    }}],
    done:()=>opened&&!!document.querySelector('#squadInspect:not([hidden])')
  };
}

export function updateTraining(root){
  const files=[];
  function patch(file,apply){
    const path=join(root,file),before=readFileSync(path,'utf8');
    let code=before;
    const once=(anchor,replacement)=>{
      const reason=file+' / '+anchor.slice(0,54);
      if(code.includes(replacement)){
        assert.equal(code.split(replacement).length,2,'duplicate training patch '+reason);
        assert(!code.replace(replacement,'').includes(anchor),'partial training patch '+reason);
        return;
      }
      assert.equal(code.split(anchor).length,2,'missing or repeated training anchor '+reason);
      code=code.replace(anchor,()=>replacement);
    };
    function section(begin,end,replace){
      if(code.includes(replace)){
        assert.equal(code.split(replace).length,2,'duplicate drill '+begin);
        return;
      }
      assert.equal(code.split(begin).length,2,'unexpected drill '+begin);
      const a=code.indexOf(begin),b=code.indexOf(end,a+begin.length);
      assert(b>a,'missing end of drill '+begin);
      code=code.slice(0,a)+replace+code.slice(b);
    }
    // The prior 2.000 handbook still called this a tab.
    code=code.replace('이동 탭에서 이웃한 빈 정박지를 누르세요.','이동에서 이웃한 빈 정박지를 누르세요.');
    apply(once,section);
    if(code!==before)files.push([path,code]);
  }
  patch('beta-portal.js',(once,section)=>{
    once(';globalThis.IntroTraining=function(h){',
         ';'+practiceSquad.toString()+'\n\nglobalThis.IntroTraining=function(h){');
    once('소형 채굴병 3기가 한 분대로 움직여요.','★ 채굴 분대는 채굴병 3기가 함께 움직여요.');
    once('대형 광산에서 소형 채굴병 한 기는 코리움 20을 옮겨요.','대형 광산에서 ★ 채굴병 한 기는 코리움 20을 옮겨요.');
    // Keep checkpoint 8 and its restore hook for saves from the old walkthrough.
    section("    {...carrier(0,'아군 캐리어를 누르세요','연습용 채굴 분대를", "\n  ];",String.raw`    {checkpoint:true,restore:sendTeam,
      ...practiceSquad(()=>leader,'채굴','채굴 분대를 누르세요','전장에서 분대를 누르면 그 분대에만 명령할 수 있어요.')},
    {title:'광산 1을 누르세요',text:'이 분대가 중앙의 큰 광산으로 향합니다.',
      focus:'#squadInspect [data-squad-order="0"]',done:()=>leader.directive===0},
    {title:'광산 1을 한 번 더 누르세요',text:'켜진 목적지를 다시 누르면 자동 배치로 돌아갑니다.',
      focus:'#squadInspect [data-squad-order="0"]',done:()=>leader.directive===-1},
    {title:'이제 자동으로 채굴해요',text:'같은 칸에 네 분대 이상이 모이면 채굴이 느려져요. 혼잡할 때는 한 분대씩 다른 광산으로 보내세요.',
      enter:()=>globalThis.CoriumSquadInspector.close()}`);
    section("    operations:[\n      {checkpoint:true,title:'아군 캐리어를 누르세요'",'    upgrades:[',String.raw`    operations:[
      {checkpoint:true,title:'아군 캐리어를 누르세요',text:'전투 분대를 준비해 보세요.',
        enter(){h.start()},focus:'#stage',tiles:[h.ship(0,'캐리어')],done:()=>popup==='carrier'},
      tab('buy','생산을 선택하세요','병과를 고르고 분대를 생산합니다.'),
      {title:'화력을 선택하세요',text:'화력 분대는 목표 주변의 적도 함께 공격해요.',focus:'[data-corps-role="fire"]',done:()=>active('fire')},
      {title:'화력 1분대를 생산하세요',text:'★ 병사 3기가 함께 출격해요. 액션 중에도 생산할 수 있어요.',focus:'[data-recruit]',done:()=>info('fire').count===1},
      practiceSquad(()=>activeTroops(0).find(u=>u.role==='fire'),'화력','화력 분대를 누르세요',
        '전투 분대는 자동으로 교전해요. 광산을 지정하면 그곳을 지킵니다.',
        t=>{worker=place(t,{x:5,y:8})}),
      {left:true,title:'강습을 누르세요',text:'전투 분대에 강습을 명령하면 적 캐리어를 공격하러 가요.',
        focus:'#squadInspect [data-squad-order="3"]',done:()=>worker.directive===3},
      {left:true,title:'정비를 누르세요',text:'화력 분대에 부상자가 생겼어요. 이 분대만 기지로 돌려보내세요.',
        enter(){TrooperCorps.hurt(worker,60);globalThis.CoriumSquadInspector.open(worker)},
        focus:'#squadInspect [data-squad-order="4"]',done:()=>worker.repairing&&worker.directive===4},
      {title:'정비를 지켜보세요',text:'기지에서 체력을 회복하고 결원을 보충한 뒤 원래 임무로 돌아가요.',
        enter(){globalThis.CoriumSquadInspector.close();hidePanels()},play:true,done:()=>!worker.repairing},
      {title:'다시 3기가 모였어요',text:'전멸한 전투 분대는 새로 생산하세요. 채굴 분대가 전멸하면 한 분대를 무료로 받아요.'}
    ],
`);
    for(const [page,label] of [['buy','생산을 누르세요'],['up','업그레이드로 돌아가세요']]){
      const start="      tab('"+page+"','"+label+"',";
      once(start,`      {title:'뒤로 가기를 누르세요',text:'캐리어 명령으로 돌아갑니다.',focus:'[data-carrier-back]',done:()=>carrierPage==='home'},
`+start);
    }
    once('채굴 분대의 정원과 규모를 바꿔 볼게요.','채굴 분대의 정원과 등급을 올려 볼게요.');
    // Drill 09B buys capacity, a squad and tier two in that order.
    once('h.start({funds:500});showCarrier()', 'h.start({funds:750});showCarrier()');
    section("      {title:'분대 증원을 누르세요'", "      {title:'뒤로 가기를 누르세요'",`      {title:'분대 증원을 누르세요',text:'채굴 분대의 정원이 1에서 3으로 늘어나요. 증원할 때마다 2분대씩 늘어 최대 7분대까지 운용할 수 있어요.',focus:'[data-corps-action="cap"]',done:()=>info('mining').cap===3},
`);
    once('규모 강화를 누르세요','등급 강화를 누르세요');
    once('소형 3기에서 중형 2기로 바뀌어요.','★ 3기에서 ★★ 2기로 바뀌어요.');
    section("      tab('ops','채굴을 누르세요'",'\n    ]',String.raw`      practiceSquad(()=>activeTroops(0).filter(u=>u.role==='mining')[1],'채굴','새로 생산한 분대를 누르세요',
        '두 분대 모두 ★★예요. 이번에는 한 분대만 중앙에 보낼게요.',t=>{worker=t}),
      {title:'광산 1을 누르세요',text:'선택한 분대에만 목적지를 지정하세요.',
        focus:'#squadInspect [data-squad-order="0"]',done:()=>worker.directive===0},
      {title:'두 분대의 임무가 달라요',text:'새 분대는 중앙으로 향하고 먼저 출격한 분대는 자동으로 가까운 광산을 찾아가요.',
        enter:()=>globalThis.CoriumSquadInspector.close(),
        tiles:()=>activeTroops(0).map(t=>({x:t.x,y:t.y,label:t===worker?'광산 1':'자동'}))}`);
    once('적은 중형 채굴 분대를 운용하고 있어요','적은 ★★ 채굴 분대를 운용하고 있어요');
    once('자동 교전과 귀환','분대 강습과 정비');
    // Pre-purchase one expansion for the 09E convoy exercise. The player can
    // still buy two more squads directly, preserving all retry checkpoints.
    once(`    state.corps[0].mining.targets=state.mines.map((v,i)=>!i).concat(false);
    distributeTroopers(0);`,`    for(const t of activeTroops(0))if(t.role==='mining')TrooperCorps.orderSquad(0,t.serial,0);`);
    section('h.start({funds:250});state.troops=activeTroops(0);',"\n      },\n      focus:'[data-recruit]'",
      `h.start({funds:250});state.troops=activeTroops(0);
        TrooperCorps.apply(0,'mining','cap');
        showCarrier();carrierPage='buy';syncCarrier();`);
    once('새로 합류한 채굴 분대도 같은 경로로 움직여요','이번 훈련에서는 세 분대 모두 광산 1을 지정했어요');
    once("()=>activeTroops(0).some(t=>t.mode==='mining')),hold:true",
         "()=>activeTroops(0).some(t=>t.mode==='mining')),enter(){hidePanels();central();started=state.elapsed},hold:true");
  });
  patch('territos/v17/expedition.js',(once,section)=>{
    once('엘리트마다 이동, 공격, 경계 중 한 가지를 정하세요.',
         '엘리트마다 이동, 공격, 경계 중 한 가지를 정하세요. 양쪽이 준비 완료를 누르면 즉시 액션이 시작됩니다. 상대가 준비하기 전까지는 취소할 수 있습니다.');
    once('커맨드 때만 엘리트 출격과 분대 생산이 가능합니다.',
         '두 페이즈 모두 엘리트 출격과 분대 생산이 가능합니다. 액션 중 출격한 엘리트는 다음 커맨드부터 명령을 받습니다.');
    once('캐리어에서 채굴, 생산, 업그레이드, 이동과 손패를 엽니다. 이동 탭에서 빈 이웃 정박지를 고르고 다시 누르면 취소합니다.',
         '캐리어에서 생산, 업그레이드, 이동과 손패를 엽니다. 분대의 임무는 전장에서 직접 지정합니다.');
    once('커맨드 중에 캐리어를 선택하고 이웃한 빈 정박지를 누르세요. 액션이 시작되면 출항합니다.',
         '이동에서 이웃한 빈 정박지를 누르세요. 커맨드 중에는 출항을 예약하고 다시 누르면 취소합니다. 액션 중에는 즉시 출항합니다.');
    once('병과별 규모와 분대 수','병과별 등급과 분대 수');
    once('캐리어의 채굴 탭에서 광산을 고르세요. 선택한 광산에 분대가 고르게 나뉩니다. 채굴 분대는 공격하지 않습니다.',
         '전장에서 아군 채굴 분대를 누른 뒤 광산 1~3 중 한 곳을 고르세요. 목적지를 지정하지 않으면 가까운 광산으로 갑니다. 채굴 분대는 공격하지 않습니다.');
    once('전원 생존 시 소형·중형·대형 분대가 소형 광산에서 30·40·50씩 운반합니다.',
         '전원 생존 시 ★, ★★, ★★★ 분대는 소형 광산에서 각각 30, 40, 50을 운반합니다.');
    once("['자동 교전','채굴 분대만 직접 배치합니다. 전투 분대는 AI가 전선을 나눠 맡아 채굴 분대와 엘리트를 지키고 적 트루퍼를 공격합니다. 전황에 맞춰 임무도 바뀝니다.'],",`['분대 명령','커맨드와 액션 모두 전장에서 아군 분대를 눌러 임무를 지정할 수 있습니다. 켜진 목적지를 다시 누르면 자동 배치로 돌아갑니다.'],
        ['광산과 강습','전투 분대는 자동으로 교전합니다. 광산을 지정하면 그곳을 지키고, 강습을 누르면 적 캐리어를 공격합니다.'],`);
    once("['귀환','생산 탭에서 병과를 선택하고 귀환을 누르면 체력이 절반 이하인 분대만 돌아옵니다. 정비가 끝나면 채굴 분대는 선택한 광산으로, 전투 분대는 전선으로 복귀합니다.']",
         "['정비','피해를 입은 분대를 선택하고 정비를 누르세요. 기지에서 체력과 결원을 회복한 뒤 이전 임무로 돌아갑니다.']");
    section("['분대 증원','"," 빈 자리는 생산으로 채우세요.",
      "['분대 증원','병과마다 정원은 1분대로 시작합니다. 증원할 때마다 선택한 병과의 정원이 3, 5, 7분대로 늘어납니다.");
    once("['규모 강화','같은 병과의 모든 분대가 소형 3기 → 중형 2기 → 대형 1기로 바뀝니다.",
         "['등급 강화','같은 병과의 모든 분대가 ★ 3기 → ★★ 2기 → ★★★ 1기로 바뀝니다.");
    once('★★★ 1기로 바뀝니다. 기존 체력 비율은 유지됩니다.',
         '★★★ 1기로 바뀝니다. 2단계는 500, 3단계는 1,000 코리움이 필요합니다. 기존 체력 비율은 유지됩니다.');
  });
  for(const [path,code] of files)writeFileSync(path,code);
}
