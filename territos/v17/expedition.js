// Public expedition content. Only released seasons and factions enter the menu.
const Expedition=(()=>{
  const book={"season":1,"planet":"테리토스","title":"테리토스 원정","prologue":["코리움은 우주 곳곳에 묻혀 있다. 평생을 찾아다녀도 한 줌을 손에 넣기 어려울 만큼 드물고, 거래가 성사될 때마다 그 값이 치솟는다.","어느 날, 별들 사이로 거대한 에너지 파동이 번졌다. 네 세력은 같은 순간 그 파동이 시작된 행성을 발견했다.","테리토스. 한 행성의 코리움 추정 매장량이 억 단위에 이른 것은 관측 이래 처음이었다."],"factions":[{"id":"union","name":"연합군","slogan":"인류의 내일은 우리가 확보한다.","entries":[{"id":"s1-union-01","chapter":1,"label":"기원","keyword":"인류의 통합","title":"마지막 국경","paragraphs":["지구의 자원이 고갈되자 광산 하나를 두고 여러 나라가 전쟁을 벌였다.","어느 광산은 한 달 사이 네 번이나 주인이 바뀌었다. 마지막으로 갱도에 들어간 부대가 찾아낸 건 낡은 채굴 일지 한 권이었다.","마지막 광석을 실어 낸 날은 전쟁이 시작되기 석 달 전이었다.","오랜 전쟁 끝에 지구의 모든 나라가 국경을 허물고 하나의 깃발 아래 섰다. 인류는 스스로를 연합군이라 불렀다."],"art":"art/union/01.webp","textSide":"left"},{"id":"s1-union-02","chapter":2,"label":"문명","keyword":"통합 군사 문명","title":"하나의 깃발","paragraphs":["통합사령부가 처음 내린 명령 가운데 하나는 지구상의 모든 철도에 같은 폭의 선로를 깔라는 것이었다.","옛 국경마다 짐을 부려야 했던 화물열차가 이제 대륙을 가로질러 궤도항까지 달렸다. 지구 곳곳에서 만든 부품들이 궤도 조선소에 모여 한 척의 배가 됐다.","그렇게 건조한 함선 수천 척이 자원을 찾아 태양계 너머로 떠났다."],"art":"art/union/02.webp","textSide":"left"},{"id":"s1-union-03","chapter":3,"label":"신념","keyword":"연대와 책임","title":"무너지지 않는 전선","paragraphs":["연합군의 교대 보고는 언제나 새로 도착한 부대가 올린다.","“이 시각부로 전선을 인계받았다.”","그 한마디가 오기 전까지는 교대 시각이 아무리 지나도 먼저 자리를 뜨는 부대가 없다. 오늘 내가 버틴 자리에서 내일은 전우가 버텨 줄 것을 알기 때문이다.","그러나 지구에서 멀리 떨어진 몇몇 행성에는 끝내 교대 병력이 오지 않았다."],"art":"art/union/03.webp","textSide":"left"},{"id":"s1-union-04","chapter":4,"label":"출항","keyword":"자원 확보","title":"인류의 원정","paragraphs":["연합군은 해마다 새 광산을 열었다. 문을 닫는 광산은 그보다 많았다.","테리토스에서 온 파동을 분석한 결과가 통합사령부에 전달됐다. 단 하나의 행성에 인류가 몇 세대에 걸쳐 쓸 코리움이 묻혀 있었다.","그날 밤 지구의 모든 궤도항에 같은 명령이 하달됐다.","“제1원정함대를 소집하라. 테리토스의 광맥을 확보하고 지구까지 수송로를 개통한다.”"],"art":"art/union/04.webp","textSide":"left"},{"id":"s1-union-05","chapter":5,"label":"도착","keyword":"테리토스","title":"제1원정함대","paragraphs":["테리토스의 밤을 지나던 함대 아래로 보랏빛 해안선이 드러났다. 날이 밝자 수평선 끝까지 이어진 광맥의 전모가 보였다.","제1원정함대는 만 어귀에 전진기지를 세웠다. 해안부두에 연합기가 오르고, 첫 수송분을 실은 트루퍼들이 줄지어 돌아왔다.","그날 저녁 지구로 보낸 전황 보고에는 짧은 한 줄이 덧붙었다.","“미식별 비행체 다수, 해안부두로 접근 중.”"],"art":"art/union/05.webp","textSide":"right"},{"id":"s1-union-06","chapter":6,"label":"교전","keyword":"해안부두","title":"첫 번째 전선","paragraphs":["첫 수송선이 부두를 떠나던 순간, 폭음과 함께 관제탑의 유리창이 일제히 터졌다.","부두 끝에서 교전이 시작됐다. 지휘망에 부상자 수가 올라오는 동안에도 바다 위의 수송선은 좀처럼 속도를 내지 못했다.","전진기지에 남아 있던 마지막 예비대가 연기 속으로 사라졌다. 곧 잡음 사이로 익숙한 보고가 들렸다.","“이 시각부로 해안부두의 전선을 인계받았다.”"],"art":"art/union/06.webp","textSide":"left"}],"belief":"연대와 책임"},{"id":"black_comet","name":"블랙코멧","slogan":"빼앗을 수 있다면 네 것이다.","entries":[{"id":"s1-black_comet-01","chapter":1,"label":"기원","keyword":"버려진 원정대","title":"원정 종료","paragraphs":["연합군이 보낸 원정대는 광맥이 마를 때마다 지구에 귀환을 요청했다. 며칠 뒤면 빈 수송선이 그들을 데리러 왔다.","어느 날부터인가 배가 오지 않았다. 남은 자원보다 귀환에 드는 비용이 더 큰 행성부터 보급이 끊겼다.","마지막으로 수신한 전문은 두 단어였다.","“원정 종료.”","기지에는 아직 저녁 배식을 기다리는 줄이 길게 늘어서 있었다."],"art":"art/black_comet/01.webp","textSide":"left"},{"id":"s1-black_comet-02","chapter":2,"label":"문명","keyword":"무법과 개조","title":"고철 시장","paragraphs":["버려진 원정대들은 폐선 열 척을 뜯어 한 척을 띄웠다. 검은 매연을 길게 끌고 다니며 화물선을 털던 그 배들을 사람들은 블랙코멧이라 불렀다.","해적선들이 선체를 맞대자 그 사이로 장터가 들어섰다. 배 한 척이 늘 때마다 골목도 하나씩 늘었다.","지금도 고철 시장에선 엔진을 고치는 집과 사람 팔을 갈아 끼우는 집이 같은 부품 창고를 쓴다."],"art":"art/black_comet/02.webp","textSide":"left"},{"id":"s1-black_comet-03","chapter":3,"label":"신념","keyword":"약육강식","title":"왕좌 없는 자들","paragraphs":["블랙코멧의 배가 항구에 닿을 때쯤이면 전리품은 벌써 몇 차례 주인이 바뀌어 있다.","남의 배에서 빼앗은 물건을 제 배에서 빼앗겼다고 호소할 곳은 없다. 선장이라도 마찬가지다.","고철 시장에서는 어제까지 함대를 거느리던 자가 빈 소매를 늘어뜨린 채 새 팔 값을 흥정하는 광경도 흔하다.","그자가 어제까지 쓰던 팔은 오늘 새 선장이 차고 다닌다."],"art":"art/black_comet/03.webp","textSide":"left"},{"id":"s1-black_comet-04","chapter":4,"label":"출항","keyword":"부의 독점","title":"우주에서 가장 비싼 돌","paragraphs":["고철 시장에서 코리움 한 줌이면 웬만한 함선 한 척을 샀다. 그런 돌이 억 단위로 묻힌 행성이 발견됐다.","테리토스의 좌표가 퍼진 날, 시장에서 가장 먼저 동이 난 건 채굴기였다. 그다음은 채굴기를 빼앗긴 놈들이 사들인 고속정이었다.","서로의 목에 현상금을 걸었던 선장들이 한자리에 모여 휴전을 선언했다.","기한은 테리토스에 닿을 때까지였다."],"art":"art/black_comet/04.webp","textSide":"left"},{"id":"s1-black_comet-05","chapter":5,"label":"도착","keyword":"테리토스","title":"보랏빛 황금","paragraphs":["해무가 걷히자 절벽을 따라 보랏빛 줄기가 드러났다. 갑판 위에서 누군가 휘파람을 불었다.","저 절벽 한 면이면 함대를 살 수 있었다. 고개를 돌리니 그런 절벽이 해안을 따라 수백 개나 늘어서 있었다.","선장들이 차례로 공동 통신망을 끊었다.","마지막까지 남은 목소리가 웃으며 말했다.","“다들 계산은 끝났나 보군.”"],"art":"art/black_comet/05.webp","textSide":"left"},{"id":"s1-black_comet-06","chapter":6,"label":"교전","keyword":"해안부두","title":"사냥 개시","paragraphs":["첫 폭발에 갑판이 들썩였다. 난간 너머로 해안부두가 불타고 있었다.","열린 화물칸으로 트루퍼들이 캐 온 코리움이 쏟아졌다. 그 위로는 방금 빼앗아 온 상자들이 떨어졌다. 선창이 꽉 차자 선원들이 제 침상을 뜯어 바다에 던졌다.","두 번째 폭발이 선체를 뒤흔들었다. 갑판에서 다급한 고함이 터졌다.","“얼마나 더 실어?”","“배가 안 뜰 때까지!”"],"art":"art/black_comet/06.webp","textSide":"left"}],"belief":"약육강식"},{"id":"astra","name":"아스트라","slogan":"강이 닿는 곳까지 우리의 책임도 이어진다.","entries":[{"id":"s1-astra-01","chapter":1,"label":"기원","keyword":"최초의 공명","title":"강보다 먼저 온 소리","paragraphs":["강이 마을을 삼키기 반나절 전, 흰 사슴들이 일제히 물가를 떠났다. 하류의 하늘은 맑았다.","아스트라의 선조들도 뿔 안쪽에서 낯선 울림을 느꼈다. 그들은 아이들을 업고 사슴을 따라 산으로 올랐다.","산 너머에서 둑이 터질 때 일어난 진동이 나무뿌리를 타고 강물보다 먼저 마을에 닿은 것이다.","그들은 숲과 나누는 이 감각을 ‘공명’이라 불렀다."],"art":"art/astra/01.webp","textSide":"left"},{"id":"s1-astra-02","chapter":2,"label":"문명","keyword":"자연과의 공생","title":"다리를 기르는 사람들","paragraphs":["아스트라에서 다리를 놓으려면 강 양쪽에 묘목을 한 그루씩 심는다.","나무에 물이 오르는 소리를 들으며 해마다 조금씩 가지를 휜다. 두 줄기가 강 한가운데서 맞닿는 날이면 묘목을 심은 이들이 손주와 함께 강을 건넌다.","수액의 흐름을 바꾸고 나이테 사이에 공기를 가두는 법을 익히기까지 수많은 다리가 자랐다.","마침내 나무 한 그루가 제 안에 숲을 품고 별과 별 사이를 건넜다."],"art":"art/astra/02.webp","textSide":"left"},{"id":"s1-astra-03","chapter":3,"label":"신념","keyword":"공존과 보존","title":"하류의 의자","paragraphs":["광산을 열자는 청이 들어오면 아스트라는 그 땅을 지나는 물에 잎을 띄운다.","잎이 거쳐 간 마을은 아무리 멀리 있어도 회의에 대표를 보낼 수 있다. 마지막 마을의 대표가 도착하면 의자를 하나 더 놓는다.","그 자리에 앉은 이는 물속에 뿌리를 내린 나무와 그 그늘에 알을 낳는 물고기를 대신해 말한다.","모든 마을이 찬성해도 그가 고개를 저으면 광산은 열리지 않는다."],"art":"art/astra/03.webp","textSide":"left"},{"id":"s1-astra-04","chapter":4,"label":"출항","keyword":"자연자본의 수호","title":"숲의 경계","paragraphs":["별을 건너온 파동에 방주의 나이테가 울렸다. 테리토스의 광맥은 바다에서 시작해 대륙 깊숙이 뻗어 있었다.","코리움의 가치를 아는 이라면 누구든 그곳으로 향할 터였다. 채굴이 시작되기 전에 숲과 물길을 지키러 가자는 청이 의회에 올랐다.","“테리토스에는 우리 마을이 하나도 없습니다.”","마지막 의자에 앉은 이가 자리에서 일어섰다.","“그럼 그곳에선 누가 이 의자를 놓아 줍니까?”","그날 방주가 떠났다."],"art":"art/astra/04.webp","textSide":"left"},{"id":"s1-astra-05","chapter":5,"label":"도착","keyword":"테리토스","title":"밀물","paragraphs":["테리토스의 해안에서 방주가 속도를 늦췄다. 수면 아래 보랏빛 광맥 사이로 물고기 떼가 은빛 등을 뒤집었다.","강과 바다가 만나는 곳에 이르자 열린 선창에서 고향의 잎 하나가 수면에 내려앉았다.","마침 밀물이었다.","잎은 바다를 등지고 광맥을 따라 낯선 숲 안으로 천천히 거슬러 올라갔다.","방주의 해도 위에 그 잎이 지나간 길을 따라 긴 선이 그어졌다."],"art":"art/astra/05.webp","textSide":"left"},{"id":"s1-astra-06","chapter":6,"label":"교전","keyword":"해안부두","title":"침묵하는 숲","paragraphs":["해안부두에서 시작된 채굴기의 진동이 강 상류까지 번졌다. 아스트라는 전 항로에 채굴 중단을 요구했다.","회신을 기다리던 사이, 물가에 선 이들이 일제히 뿔을 감싸 쥐었다. 폭발음은 잠시 뒤에 들렸다.","공명이 끊겼다. 조금 전까지 뿌리 하나하나의 떨림이 느껴지던 숲이었다.","방주의 문이 열렸다. 물가에 내린 첫 대열이 포화 속으로 달려갔다.","“잎이 닿은 곳까지 지킨다.”"],"art":"art/astra/06.webp","textSide":"left"}],"belief":"공존과 보존"},{"id":"monarch","name":"모나크","slogan":"맹세는 기체보다 오래 남는다.","entries":[{"id":"s1-monarch-01","chapter":1,"label":"기원","keyword":"남겨진 자들","title":"주인 없는 왕국","paragraphs":["한때 이 별에는 기계를 만드는 이들이 살았다. 그들은 광석을 캐는 기계와 도시를 세우는 기계, 왕의 말을 적는 기계와 성문을 지키는 기사를 만들었다.","어느 날 창조주들은 모두 별을 떠났다. 어디로 갔는지, 무엇을 찾아 떠났는지 왕실 기록은 그날부터 비어 있다.","오랜 세월이 흘러 마지막 예비 기체가 성문에 섰다.","다음 교대 시각까지 하룻밤이 남아 있었다."],"art":"art/monarch/01.webp","textSide":"right"},{"id":"s1-monarch-02","chapter":2,"label":"문명","keyword":"기계 왕국의 탄생","title":"첫 번째 교대","paragraphs":["그날 밤 공방의 기계들은 빈 궁전에서 청동 기둥을 뽑아 녹였다. 새벽종이 울리자 그들이 직접 만든 기사가 성문에 도착했다.","모나크의 달력은 그날을 왕국의 첫날로 삼는다.","기계들은 서로를 수리하고 새 기체를 설계했다. 수천 년에 걸쳐 창조주의 기술을 뛰어넘은 뒤에도 옛 왕실의 법과 예법을 이어 갔다.","왕국의 첫 기사단은 창조주가 남긴 왕좌 앞에서 모나크에 충성을 맹세했다."],"art":"art/monarch/02.webp","textSide":"left"},{"id":"s1-monarch-03","chapter":3,"label":"신념","keyword":"계승과 의무","title":"맹세의 주인","paragraphs":["새 기체에 선대의 기억을 옮기고 나면 기록관은 아직 지키지 못한 맹세를 한 줄씩 읽는다.","“북문이 다시 열리는 날, 내가 그 길을 호위하겠다.”","기록관이 묻는다. “누가 한 맹세인가.”","“선대가 했습니다.”","그렇게 답하는 동안에는 아무리 정교한 기체라도 제작 번호로 불린다.","“제가 했습니다.”","그제야 기록관은 선대의 이름으로 그를 부른다."],"art":"art/monarch/03.webp","textSide":"right"},{"id":"s1-monarch-04","chapter":4,"label":"출항","keyword":"동력원 확보","title":"왕국의 하루","paragraphs":["모나크의 왕도에서 서쪽 거리가 깨어나는 시각이면 동쪽 공방의 손들이 일제히 멈춘다. 나사 하나를 반쯤 돌린 채로.","기사의 심장부터 성채의 용광로까지 모든 동력은 코리움에서 나온다. 남은 양으로는 도시의 절반씩만 깨울 수 있었다.","테리토스의 매장량을 보고받은 왕실은 한 가지를 물었다.","“온 왕국이 한꺼번에 깨어 있을 수 있는 날이 며칠인가.”","답을 들은 왕실은 원정 기사단을 소집했다."],"art":"art/monarch/04.webp","textSide":"left"},{"id":"s1-monarch-05","chapter":5,"label":"도착","keyword":"테리토스","title":"은빛 왕관","paragraphs":["천공성채가 테리토스의 밤을 가로질렀다. 얕은 바다 밑으로 코리움 광맥이 수없이 갈라졌다가 먼 해안에서 다시 하나로 모였다.","왕도에 도착을 알리자 서쪽 구역에서만 회신이 왔다. 동쪽은 아직 정지 중이었다.","기사단은 같은 전보를 한 통 더 남겼다. 동쪽 공방의 손들이 남은 반 바퀴를 돌릴 시각에 맞춰서였다.","“광맥 확인. 전 기사단이 지상으로 내려간다.”"],"art":"art/monarch/05.webp","textSide":"left"},{"id":"s1-monarch-06","chapter":6,"label":"교전","keyword":"해안부두","title":"왕국의 11분","paragraphs":["해안부두에서 교전이 시작되자 천공성채가 기사단에 첫 손실을 보고했다.","기체 세 기와 코리움 한 상자.","검게 그을린 부두 끝에 상자가 보였다. 천공성채는 그 안에 든 코리움을 왕국의 시간으로 환산해 전 기사단에 전송했다.","11분.","동쪽에서 손을 만드는 이와 서쪽에서 그 손을 달고 일하는 이가 처음으로 악수를 나눌 수 있는 시간이었다.","은빛 기사들이 다시 포화 속으로 걸어 들어갔다."],"art":"art/monarch/06.webp","textSide":"left"}],"belief":"계승과 의무"}]},artRevision="1.418";
// Runs inside Expedition. Use the roster's own crest, keep the collection
// mounted behind the dialog and return focus without resetting its filters.
function readFaction(id){
  const file=book.factions.find(f=>f.id===id);
  if(!file)return;
  const origin=document.activeElement;
  const panel=document.createElement('dialog');
  panel.className='hqReader';
  panel.dataset.house=id;
  panel.setAttribute('aria-labelledby','hqTitle');
  panel.innerHTML=`<img class="hqScene" alt="" decoding="async">
    <header>${crest(id)}<b>${file.name}</b><span>시즌 ${book.season}　/　${book.title}</span>
      <button type="button" class="hqClose" aria-label="세력 기록 닫기" autofocus>닫기 <span aria-hidden="true">×</span></button></header>
    <article tabindex="0" aria-live="polite">
      <div class="hqKicker"><b></b><span></span></div>
      <h2 id="hqTitle"></h2>
      <div class="hqText"></div>
    </article>
    <nav aria-label="세력 기록 순서">
      ${file.entries.map(e=>`<button type="button"><small>${String(e.chapter).padStart(2,'0')}</small>${e.label}</button>`).join('')}
    </nav>`;
  const get=css=>panel.querySelector(css),tabs=Array.from(panel.querySelectorAll('nav button'));
  let current=0;
  function render(n){
    if(n<0||n>=tabs.length)return;
    current=n;
    const entry=file.entries[n];
    panel.dataset.side=entry.textSide;
    const scene=get('img');
    scene.hidden=false;
    scene.onerror=()=>{scene.hidden=true};
    scene.src='./territos/v17/hq/'+entry.art+'?v='+artRevision;
    get('.hqKicker b').textContent=entry.label;
    get('.hqKicker span').textContent=entry.keyword;
    get('h2').textContent=entry.title;
    get('.hqText').replaceChildren(...entry.paragraphs.map(text=>{
      const p=document.createElement('p');
      p.textContent=text;
      p.classList.toggle('speech',text.startsWith('“'));
      return p;
    }));
    get('article').scrollTop=0;
    tabs.forEach((b,i)=>b.setAttribute('aria-current',i===n?'step':'false'));
    uiSound(n?'select':'open');
  }
  tabs.forEach((b,i)=>b.onclick=()=>render(i));
  get('.hqClose').onclick=()=>panel.close();
  panel.onkeydown=event=>{
    if(event.key==='Escape'){
      event.preventDefault();event.stopPropagation();panel.close();return;
    }
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    event.preventDefault();
    const target=({Home:0,End:tabs.length-1,ArrowRight:current+1,ArrowLeft:current-1})[event.key];
    render(target);
    tabs[current].focus({preventScroll:true});
  };
  panel.onclose=()=>{
    panel.remove();
    if(origin?.isConnected)origin.focus({preventScroll:true});
  };
  document.body.append(panel);
  render(0);
  panel.showModal();
}


  const seasons=[{id:'s1',title:'FIRST CONTACT',subtitle:'테리토스 원정',planet:'테리토스',released:true,
    prologue:book.prologue.join('</p><p>'),
    chapters:SECTORS.map((zone,i)=>({id:'chapter-'+(i+1),title:zone.name,zone,missions:zone.stages.map((name,j)=>({id:1+j+SECTORS.slice(0,i).reduce((sum,prior)=>sum+prior.stages.length,0),name}))})),
    get relatedFactions(){return reviewFactions().filter(f=>!f.season||f.season===this.id).map(f=>f.id)},get relatedElites(){return this.relatedFactions.map(id=>FactionRegistry.get(id).elites[0])},
    epilogue:null,timeline:['네 세력의 테리토스 동시 발견','원정 함대 출항','테리토스 도착','해안부두 첫 교전']}];
  const available=()=>seasons.filter(s=>s.released);
  const nav=[["stages","menuStages","작전 선택","OPERATIONS","mission"],["archive","menuArchive","전술 교범","FIELD MANUAL","route"],["deck","menuDeck","스쿼드 편성","FORMATION","deck"],["elites","menuElites","세력 본부","HEADQUARTERS","scan"],["skills","menuSkills","스킬 교본","SKILLS","spark"],["shop","menuShop","보급고","SUPPLY","crate"],["settings","menuSettings","설정","SETTINGS","settings"]];
  const filters={faction:'union',role:'',sort:'code',query:'',owned:false};
  let currentSeason='s1',archiveTab='rules',archiveRecord=null,selected=null,collectionScroll=0,returnTo=null;
  let sheetOrigin=null;
  function openElite(id,back){selected=id;sheetOrigin=back;showMenu('elites')}
  function rememberElite(){
    const id=selected,origin=sheetOrigin,scroll=pane.scrollTop,key=document.activeElement?.dataset?.skillKey;
    return ()=>{openElite(id,origin);pane.scrollTop=scroll;if(key)[...pane.querySelectorAll('#eliteSkillLinks [data-skill-key]')].find(b=>b.dataset.skillKey===key)?.focus({preventScroll:true})};
  }
  const season=()=>available().find(s=>s.id===currentSeason)||available()[0];
  const publicUnits=()=>SkillCatalog.publicUnits();
  const owned=u=>usableRoster(u.faction).includes(u.id);
  const growth=u=>profileData.growth[u.id]||{tier:1,level:1};
  // Growth costs, refunds and deltas belong to a future growth engine. A missing preview never enables spending.
  let growthEngine=null;
  const growthAdapter={
    get:growth,
    connect(engine){growthEngine=engine},
    preview(u,action){return growthEngine?.preview(u,growth(u),action)??null},
    status(u){const {tier,level}=growth(u);return {tier,level,maxLevel:30,maxTier:5,available:!!growthEngine}}
  };
  const opt=(key,text)=>new Option(text,key);
  function selectOptions(id,options,value,change){
    const el=$(id);el.replaceChildren(...options.map(([k,v])=>opt(k,v)));el.value=value;el.onchange=()=>change(el.value);
  }
  function ownershipMark(u){
    return owned(u)?'':`<i class="ownershipMark" aria-label="미보유" role="img">${icon('lock')}</i>`;
  }
  // Only factions in the current release and season get a page.
  const houses={
    union:{
      title:'UNION',line1:'전우를 두고 떠나는 함대는 없다.',
      line2:'마지막 한 사람이 승선할 때까지 대형을 지킨다.',
      seal:'M4 6 32 22 60 6V19L32 35 4 19ZM4 30 32 46 60 30V43L32 59 4 43Z'
    },
    black_comet:{
      title:'BLACK COMET',line1:'주인이 버린 고철도 우리 손에선 배가 된다.',
      line2:'누구에게도 빚지지 않고, 필요한 건 직접 빼앗는다.',
      seal:'M12 38 8 16 17 26 27 20 58 5 39 25 60 20 48 34Q53 47 40 51L37 59H21L18 51Q7 48 12 38ZM17 36Q16 47 27 43L27 40ZM41 36 31 40V43Q42 47 41 36ZM29 44 26 49H32Z'
    },
    astra:{
      title:'ASTRA',line1:'숲에서 빌린 것은 숲으로 돌려보낸다.',
      line2:'우리가 떠난 자리에도 다음 생명이 뿌리내릴 수 있도록.',
      seal:'M30 61 22 44 9 38 4 25 17 35 24 36 20 26 9 21 5 7 13 17 20 19 18 2 24 11 26 25 32 33 38 25 40 11 46 2 44 19 51 17 59 7 55 21 44 26 40 36 47 35 60 25 55 38 42 44 34 61ZM32 37 28 42 32 52 36 42Z'
    },
    monarch:{
      title:'MONARCH',line1:'한 기체의 수명으로 기사의 의무를 재지 않는다.',
      line2:'선대가 남긴 기억과 맹세를 다음 기체가 이어받는다.',
      seal:'M4 13 18 23 32 5 46 23 60 13 54 36 32 31 10 36ZM13 41 32 37 51 41 47 49 32 59 17 49ZM32 41 25 48 32 54 39 48Z'
    }
  };
  function crest(id){
    return `<svg class="houseCrest" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${houses[id].seal}"/></svg>`;
  }
  function list(){
    const roster=publicUnits().filter(u=>u.faction===filters.faction);
    const exact=roster.find(u=>u.id===filters.query.trim().toUpperCase());
    const results=exact?[exact]:SkillCatalog.searchUnits(roster,filters.query);
    const pool=results.filter(u=>(!filters.role||u.role===filters.role)&&(!filters.owned||owned(u)));
    pool.sort((a,b)=>(filters.sort==='cost'?a.cost-b.cost:filters.sort==='level'?growth(b).level-growth(a).level:filters.sort==='name'?a.name.localeCompare(b.name,'ko'):0)||a.id.localeCompare(b.id));
    $('collectionCount').textContent=pool.length+'명';
    $('collectionList').innerHTML=pool.map(u=>`<button class="crewTile collectUnit ${owned(u)?'':'unowned'}" data-elite="${u.id}" aria-label="${u.name}, ${FactionRegistry.get(u.faction).n}, ${u.role}, 레벨 ${growth(u).level}, 출격 비용 ${u.cost}, ${owned(u)?'보유':'미보유'}"><img loading="lazy" decoding="async" src="${PortraitArt.url(u.id)}" alt=""><span><b>${u.name}</b><small>${u.role} <em>◆ ${u.cost}</em></small></span>${ownershipMark(u)}</button>`).join('')||'<p>조건에 맞는 엘리트가 없습니다</p>';
    $('collectionList').onclick=e=>{const button=e.target.closest('[data-elite]');if(!button)return;collectionScroll=pane.scrollTop;const id=button.dataset.elite;
      sheetOrigin=null;selected=id;uiSound('select');elites();pane.scrollTop=0};
  }
  function elites(){
    globalThis.EliteDossier?.close();
    const u=selected&&publicUnits().find(u=>u.id===selected);
    if(u){
      const g=growthAdapter.status(u),f=FactionRegistry.get(u.faction);
      pane.innerHTML=`<div class="eliteSheet eliteDossier ${owned(u)?'':'unowned'}"><section class="eliteExhibit" id="eliteExhibit" aria-label="${u.name} 3D 모델">
<div class="eliteModelIdentity"><button type="button" id="sheetBack" class="eliteBack" aria-label="뒤로 가기" title="뒤로 가기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button></div>
<div class="eliteModelStage" data-model-stage><div class="eliteModelFallback" data-model-status role="status">모델 불러오는 중</div></div>
</section>
<article class="eliteDossierRead">
<header class="eliteDossierHeader"><div class="eliteNameBlock"><div class="eliteFactionLine">${f.n} · ${u.role}</div><div class="eliteTitleLine"><small class="sectionCode eliteUnitCode">${u.id}</small><h2>${u.name}</h2><span class="eliteOwnership ${owned(u)?'owned':'locked'}" role="img" aria-label="${owned(u)?'보유':'미보유'}" title="${owned(u)?'보유':'미보유'}">${icon(owned(u)?'check':'lock')}</span></div><div class="eliteHeaderNumbers"><span>소환 <b class="eliteCorium">◆ ${u.cost}</b></span><span>레벨 <b>${g.level}<small>/${g.maxLevel}</small></b></span></div></div><figure class="eliteTokenDisplay"><button id="sheetToken" class="sheetToken" aria-label="${u.name} 토큰 열기">${tokenFront(u)}</button></figure></header>
<div class="fragmentRead eliteDossierProgress"><div><span>조각 경험치</span><b>0 조각</b></div><div class="fragmentTrack" aria-hidden="true"></div></div>
<dl class="eliteQuickStats" aria-label="기본 능력치">${[['체력',u.hp],['공격',u.atk],['방어',Number((u.defense*100).toFixed(2))+'%'],['속도',u.spd],['사거리',u.rng],['이동',u.mov]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')}</dl>
<section class="eliteSkillSection" aria-label="보유 스킬"><h3>보유 스킬 <small id="eliteSkillCount"></small></h3><div class="skillLinks" id="eliteSkillLinks"></div></section>
<div class="eliteDossierActions expActions"><button type="button" id="sheetGrow" aria-expanded="false" aria-controls="growState">${icon('stats')}성장</button><button type="button" id="sheetInfo" aria-haspopup="dialog">${icon('info')}정보</button></div>
<p id="growState" hidden>조각을 모아 레벨을 올리는 기능은 준비 중입니다</p>
<dialog class="eliteInfoDialog" id="eliteInfoDialog" aria-labelledby="eliteInfoTitle"><header><div><small class="sectionCode">${u.id}</small><h3 id="eliteInfoTitle">${u.name} · 정보</h3></div><button type="button" id="eliteInfoClose" aria-label="정보 닫기">${icon('cancel')}</button></header><p class="unitRecord unitStory">${EliteStories[u.id]?.map(line=>/[.!?…]$/.test(line)?line:line+'.').join(' ')||f.lore}</p>
<section class="eliteFieldNotes">
  <p class="unitRecord"><span class="recordLabel">유닛 특징</span><span><b>${u.role} · ${u.specialty}</b>${u.tactics}</span></p>
  <p class="unitRecord"><span class="recordLabel">유닛 약점</span><span>${u.weakness}</span></p>
</section>
<p class="unitRecord supplyRoute"><span class="recordLabel">획득 경로</span><span>${RewardUI.routeLabel(u)}</span></p>

</dialog>
</article></div>`;
      SkillBook.links(u);
      if(globalThis.EliteDossier)EliteDossier.mount($("eliteExhibit"),u.id);
      $('sheetToken').onclick=()=>inspectToken(u.id);
      $('sheetBack').onclick=()=>{if(sheetOrigin){const back=sheetOrigin;sheetOrigin=null;selected=null;back();return}selected=null;elites();pane.scrollTop=collectionScroll};
      const info=$('eliteInfoDialog');
      $('sheetInfo').onclick=()=>{uiSound('open');if(!info.open){info.showModal();info.scrollTop=0}};
      $('eliteInfoClose').onclick=()=>{uiSound('close');info.close()};
      info.addEventListener('click',e=>{if(e.target===info){const b=info.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)info.close()}});
      info.addEventListener('close',()=>{$('sheetInfo')?.focus({preventScroll:true})});
      $('sheetGrow').onclick=()=>{const text=$('growState');text.hidden=!text.hidden;$('sheetGrow').setAttribute('aria-expanded',String(!text.hidden))};
      return;
    }
    const visible=publicUnits(),available=reviewFactions();
    const rows=Object.keys(houses).map(id=>[available.find(f=>f.id===id),visible.filter(u=>u.faction===id)]).filter(([f,roster])=>f&&roster.length);
    if(!rows.length){pane.textContent='현재 공개된 엘리트가 없습니다';return}
    const [current]=rows.find(([f])=>f.id===filters.faction)||rows[0];
    filters.faction=current.id;
    const house=houses[current.id],file=book.factions.find(f=>f.id===current.id);
    pane.innerHTML=`<section class="factionCollection" data-house="${current.id}">
      <div class="houseTabs" role="group" aria-label="엘리트 세력">
        ${rows.map(([f,roster])=>`<button type="button" data-house-tab="${f.id}" aria-pressed="${f===current}">${crest(f.id)}${f.n}<small aria-label="보유 ${roster.filter(owned).length}명">${roster.filter(owned).length}/${roster.length}</small></button>`).join('')}
      </div>
      <header class="houseHero">
        ${crest(current.id)}
        <div class="houseLore"><h2>${current.n}<small>${house.title}</small></h2>
          <p>${file.slogan}</p>
          <div class="briefingLine"><strong>${file.belief}</strong><span class="readPrompt">세력 기록 ›</span><button type="button" class="readFaction" aria-label="${current.n} 세력 기록 열기" aria-haspopup="dialog"></button></div>
        </div>
        <img class="houseShip" src="./assets/three/carriers/banner-${current.id}.webp?v=1413" alt="${current.n} 캐리어">
      </header>
      <div class="houseFilters"><input id="eliteQuery" type="search" aria-label="이름, 코드, 병과, 스킬 검색" placeholder="이름 · 코드 · 스킬"><select id="eliteRole" aria-label="병과"></select><select id="eliteSort" aria-label="정렬"></select><label><input id="ownedOnly" type="checkbox"> 보유만</label><span id="collectionCount" aria-live="polite"></span></div>
      <div id="collectionList" class="crewGrid"></div>
    </section>`;
    pane.querySelector('.readFaction').onclick=()=>readFaction(current.id);
    pane.querySelectorAll('[data-house-tab]').forEach(tab=>tab.onclick=()=>{
      const id=tab.dataset.houseTab;
      if(id!==filters.faction){
        filters.faction=id;filters.query='';uiSound('select');elites();
        pane.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      }
      collectionScroll=pane.scrollTop=0;
    });
    const set=(k,v)=>{filters[k]=v;list()};
    selectOptions('eliteRole',[['','전체 병과'],...['수호','돌격','화력','제어','지원'].map(v=>[v,v])],filters.role,v=>set('role',v));
    selectOptions('eliteSort',[['code','코드순'],['name','이름순'],['cost','비용순'],['level','레벨순']],filters.sort,v=>set('sort',v));
    $('ownedOnly').checked=filters.owned;$('ownedOnly').onchange=e=>set('owned',e.target.checked);
    $('eliteQuery').value=filters.query;$('eliteQuery').oninput=e=>set('query',e.target.value);list();
  }
  function collectionFor(id){Object.assign(filters,{faction:id,role:'',query:'',owned:false});selected=null;collectionScroll=0;showMenu('elites')}
  function records(s){
    const done=missionLog(s.id).completed;
    const items=[{id:'intro',title:'프롤로그',body:s.prologue,open:true}];
    for(const c of s.chapters){
      items.push({id:c.id,title:c.title,body:[c.zone.rule,c.story||'정식 시나리오 원고 준비 중'].join(' '),open:s.id==='s1'?unlocked>=c.missions[0].id:done.includes(c.missions[0].id)||c===s.chapters[0]});
      for(const m of c.missions)items.push({id:'mission-'+m.id,title:missionTitle(m.id),body:`${missionTitle(m.id)} 작전 완료 · 지역 지휘 기록입니다`,open:done.includes(m.id)});
    }
    const stories=['흩어진 작업조가 수송로 복구에 합류했다','고립된 갱도에서 전문 장비와 대원들을 확보했다','공명 조사대가 실종 수송대의 흔적을 찾았다','미지의 신호를 확인하고 다음 탐사를 준비한다'];
    for(const n of done.filter(n=>n>=1&&n<=SEASON_COUNT)){

      for(const id of CampaignRewards.reward(n).units){
        if(!CampaignRewards.done(profileData,unitById(id).faction,n))continue;
        const receipt=Object.values(profileData.rewardBook.attempts).find(r=>r.first&&r.stageId===n&&r.faction===unitById(id).faction);
        const u=unitById(id),joined=receipt?.members.find(m=>m.id===id)?.status==='joined';
        items.push({id:CampaignRewards.eventKey(n,id),title:u.name+' · '+(joined?'원정대 합류':'개인 작전 기록'),open:true,
          body:FactionRegistry.get(u.faction).n+' · '+missionTitle(n)+'<br>'+stories[Math.floor((n-1)/5)]+'<br>'+(EliteStories[id]?.[0]||'')});
      }
    }
    items.push({id:'epilogue',title:'에필로그',body:s.epilogue||'정식 시나리오 원고 준비 중',open:done.length===SEASON_COUNT});
    return items;
  }
  function rememberRecords(s){
    const log=missionLog(s.id),added=records(s).filter(r=>r.open&&!log.unlocked.includes(r.id));
    log.unlocked.push(...added.map(r=>r.id));
    return added.length;
  }
  function archive(){
    const s=season(),factions=reviewFactions();
    pane.innerHTML=`<div class="sectionCode">FIELD MANUAL &nbsp;/&nbsp; TERRITOS</div><h2>전술 교범</h2><div class="factionTabs archiveTabs">${[['rules','게임 규칙'],['universe','세계관'],['chronicles','시즌 시나리오'],['timeline','연대기']].map(([key,name])=>`<button data-archive="${key}" aria-pressed="${archiveTab===key}">${name}</button>`).join('')}</div><div id="archiveBody"></div>`;
    pane.querySelectorAll('[data-archive]').forEach(b=>b.onclick=()=>{archiveTab=b.dataset.archive;archive();uiSound('select')});
    const body=$('archiveBody');
    if(rememberRecords(s))storeProfile();
    if(archiveTab==='rules'){
      body.innerHTML='<h3>동시 지휘 전술</h3><p>두 지휘관이 각자 명령을 내리면 양측 부대가 동시에 움직입니다. 전투가 시작되면 스킬로 실시간 개입할 수 있습니다.</p>'+
        '<h3>커맨드 페이즈</h3><p>트루퍼의 운반로를 정하고 엘리트의 이동과 공격을 예약하세요. 상대가 이동할 칸을 예측해 공격하면 치명타를 노릴 수 있습니다.</p>'+
        '<h3>큰 광산</h3><p>두 채굴 칸이 열려 있으면 가까운 칸에 3기, 다른 칸에 3기를 보냅니다. 7기째부터는 적은 쪽에 한 기씩 배정합니다. 한 칸에서 동시에 채굴하는 아군이 4기 이상이면 그 칸의 채굴 속도가 느려집니다.</p>'+
        '<h3>액션 페이즈</h3><p>예약한 명령이 실행됩니다. 공격이 닿기 전에 긴급 회피를 쓰거나, 속박으로 퇴로를 막으세요.</p>'+
        '<h3>승리</h3><p>목표량의 코리움을 먼저 모으거나 적 캐리어를 파괴하세요. 출격에 쓴 코리움만큼 승리에 필요한 자원도 다시 모아야 합니다.</p>';
      return;
    }
    if(archiveTab==='universe'){
      body.innerHTML='<h3>테리토스와 코리움</h3><p>'+s.prologue+'</p><h3>탐사 지역</h3><p>'+s.chapters.map(c=>c.title).join(' · ')+'</p>'+
        '<div class="expActions">'+factions.map(f=>'<button data-file="'+f.id+'">'+f.n+' 기록</button>').join('')+'</div>';
      body.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>readFaction(b.dataset.file));
      return;
    }
    if(archiveTab==='timeline'){
      const log=missionLog(s.id);body.innerHTML='<h3>'+s.subtitle+'</h3><ol>'+[...s.timeline,...s.chapters.flatMap(c=>c.missions.filter(m=>log.completed.includes(m.id)).map(m=>missionTitle(m.id)+' 작전 완료'))].map(t=>'<li>'+t+'</li>').join('')+'</ol>';return;
    }
    const log=missionLog(s.id),rows=records(s),availableRows=rows.filter(x=>x.open||log.unlocked.includes(x.id));
    const active=availableRows.find(r=>r.id===archiveRecord);
    body.innerHTML=`<h3>${s.title} · ${s.subtitle}</h3><div class="archiveRecords">${rows.map(r=>{const open=availableRows.includes(r);return `<button data-record="${r.id}" aria-pressed="${active===r}" ${open?'':'disabled'}>${open?r.title:icon('lock')+' 잠긴 기록'}${open&&!log.read.includes(r.id)?'<i aria-label="읽지 않음">●</i>':''}</button>`}).join('')}</div><article class="recordText" aria-live="polite">${active?'<h3>'+active.title+'</h3><p>'+active.body+'</p>':'열람할 기록을 선택하세요'}</article>`;
    if(available().length>1){const picker=document.createElement('select');picker.setAttribute('aria-label','기록 시즌');picker.replaceChildren(...available().map(s=>opt(s.id,s.title)));picker.value=s.id;picker.onchange=()=>{currentSeason=picker.value;archiveRecord=null;archive()};body.prepend(picker)}
    body.querySelectorAll('[data-record]:not(:disabled)').forEach(b=>b.onclick=()=>{archiveRecord=b.dataset.record;if(!log.read.includes(archiveRecord))log.read.push(archiveRecord);if(!log.unlocked.includes(archiveRecord))log.unlocked.push(archiveRecord);storeProfile();uiSound('open');archive()});
  }
  function formationSummary(){
    const roster=deck.map(unitById).filter(Boolean),costs=roster.map(u=>u.cost);
    const counts=new Map();for(const u of roster)counts.set(u.role,(counts.get(u.role)||0)+1);
    return `<details class="formationFacts"><summary>편성 분석</summary><p>평균 ◆${costs.length?(costs.reduce((a,b)=>a+b,0)/costs.length).toFixed(1):0}　최소 ◆${costs.length?Math.min(...costs):0}　최대 ◆${costs.length?Math.max(...costs):0}</p><p>${[...counts].map(([k,v])=>k+' '+v).join(' · ')}　${FieldAbilities.list(FactionRegistry.roster(prefFaction)[0])[0].name}</p><button id="formationCollection">엘리트 컬렉션</button></details>`;
  }
  function playModes(friends=false){
    const published=available(),active=season(),number=padded(published.indexOf(active)+1);
    const picker=`<details class="seasonPicker"><summary aria-label="시즌 선택, 시즌 ${number} ${active.title}"><span>시즌 <b>${number}</b></span><span class="seasonName">${active.title}</span><i aria-hidden="true"></i></summary><div class="seasonList">${published.map((s,i)=>`<button type="button" data-season="${s.id}" aria-pressed="${s.id===active.id}"><span>${padded(i+1)}</span><b>${s.title}</b>${s.id===active.id?icon('check'):''}</button>`).join('')}</div></details>`;
    return `<div class="operationBar"><div class="operationModes" role="group" aria-label="플레이 방식"><button id="backSingle" type="button" aria-pressed="${!friends&&!arenaOpen}">캠페인</button><button type="button" id="arenaMode" aria-pressed="${!friends&&arenaOpen}">AI 대전</button><button id="friends" type="button" aria-pressed="${friends}">친구대전</button></div>${friends?'':picker}</div>`;
  }
  function friendsScreen(){
    stageControls(false);
    pane.innerHTML=playModes(true)+'<h2>친구대전</h2><p class="storySmall">초대 링크로 함께하는 1:1 대전은 준비 중입니다</p>';
    bindModes(true);
  }
  function bindModes(friends=false){
    $('friends').onclick=()=>{if(!friends){friendsScreen();$('friends').focus({preventScroll:true});uiSound('open')}};
    $('backSingle').onclick=()=>{arenaOpen=false;stageScreen();uiSound('select')};
    $('arenaMode').onclick=()=>{arenaOpen=true;stageScreen();uiSound('select')};
    const picker=pane.querySelector('.seasonPicker');
    if(!picker)return;
    for(const button of picker.querySelectorAll('[data-season]'))button.onclick=()=>{
      const id=button.dataset.season;
      if(id!==currentSeason){currentSeason=id;stage=season().chapters[0].missions[0].id;renderMenu()}
      else picker.open=false;
      pane.querySelector('.seasonPicker summary')?.focus({preventScroll:true});
    };
  }
  document.addEventListener('pointerdown',event=>{
    const open=document.querySelector('.seasonPicker[open]');
    if(open&&!open.contains(event.target))open.open=false;
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const open=document.querySelector('.seasonPicker[open]');
    if(open){event.preventDefault();event.stopImmediatePropagation();open.open=false;open.querySelector('summary').focus()}
  },true);
  return {nav,openElite,rememberElite,rememberRecords,available,season,elites,archive(){archiveTab='rules';archive()},collectionFor,formationSummary,playModes,bindModes,growthAdapter};
})();

function settingsControls(){
  const p=profileData.menuPrefs;
  const toggle=(key,name)=>`<div class="settingRow"><span>${name}</span><button data-pref="${key}" aria-pressed="${p[key]}">${p[key]?'켜짐':'꺼짐'}</button></div>`;
  const volume=(key,name)=>`<label class="settingRow">${name}<span><input data-volume="${key}" aria-label="${name}" type="range" min="0" max="100" value="${p[key]}"> <output>${p[key]}%</output></span></label>`;
  return volume('musicVolume','배경음 음량')+volume('sfxVolume','게임음 음량')+
    `<details><summary>화면 · 조작</summary><div class="settingRow"><span>그래픽 품질</span><button id="qualityMode">${p.quality==='low'?'절전':'자동'}</button></div><div class="settingRow"><span>최대 프레임</span><button id="frameLimit">${p.fps} FPS</button></div>`+
    toggle('particles','파티클')+toggle('reduceMotion','동작 줄이기')+(typeof navigator.vibrate==='function'?toggle('vibration','터치 진동'):'')+'</details>';
}
function bindSettings(){
  const p=profileData.menuPrefs;
  function apply(){globalThis.CORIUM_VIEW=p;document.documentElement.classList.toggle('reduceFx',p.reduceMotion);FieldSound.setLevels();FieldMusic.update()}
  function persist(){if(!storeProfile())toast('이 기기에 설정을 저장할 수 없습니다')}
  for(const button of pane.querySelectorAll('[data-pref]'))button.onclick=()=>{const key=button.dataset.pref;p[key]=!p[key];button.setAttribute('aria-pressed',String(p[key]));button.textContent=p[key]?'켜짐':'꺼짐';apply();persist()};
  for(const input of pane.querySelectorAll('[data-volume]')){input.oninput=()=>{p[input.dataset.volume]=input.valueAsNumber;input.nextElementSibling.textContent=input.value+'%';apply()};input.onchange=persist}
  $('qualityMode').onclick=e=>{p.quality=p.quality==='low'?'auto':'low';e.currentTarget.textContent=p.quality==='low'?'절전':'자동';apply();persist()};
  $('frameLimit').onclick=e=>{p.fps=p.fps===30?60:30;e.currentTarget.textContent=p.fps+' FPS';apply();persist()};
}
