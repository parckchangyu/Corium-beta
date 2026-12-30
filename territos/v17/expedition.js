// Public expedition content. Only released seasons and factions enter the menu.
const Expedition=(()=>{
  const book={"season":1,"planet":"테리토스","title":"테리토스 원정","prologue":["코리움은 우주 곳곳에 묻혀 있다. 평생을 찾아다녀도 한 줌을 손에 넣기 어려울 만큼 드물고, 거래가 성사될 때마다 그 값이 치솟는다.","어느 날, 별들 사이로 거대한 에너지 파동이 번졌다. 네 세력은 같은 순간 그 파동이 시작된 행성을 발견했다.","테리토스. 한 행성의 코리움 추정 매장량이 억 단위에 이른 것은 관측 이래 처음이었다."],"factions":[{"id":"union","name":"연합군","slogan":"인류의 내일은 우리가 확보한다.","entries":[{"id":"s1-union-01","chapter":1,"label":"기원","keyword":"인류의 통합","title":"마지막 국경","paragraphs":["지구의 자원이 고갈되자\n광산 하나를 두고 여러 나라가 전쟁을 벌였다.","어느 광산은 한 달 사이 네 번이나 주인이 바뀌었다. 마지막으로 갱도에 들어간 부대가 찾아낸 건\n낡은 채굴 일지 한 권이었다.","마지막 광석을 실어 낸 날은 전쟁이 시작되기 석 달 전이었다.","오랜 전쟁 끝에 지구의 모든 나라가\n국경을 허물고 하나의 깃발 아래 섰다. 인류는 스스로를 연합군이라 불렀다."],"art":"art/union/01.webp","textSide":"left"},{"id":"s1-union-02","chapter":2,"label":"문명","keyword":"통합 군사 문명","title":"하나의 깃발","paragraphs":["통합사령부가 처음 내린 명령 가운데 하나는\n지구상의 모든 철도에 같은 폭의 선로를 깔라는 것이었다.","옛 국경마다 짐을 부려야 했던 화물열차가\n이제 대륙을 가로질러 궤도항까지 달렸다. 지구 곳곳에서 만든 부품들이\n궤도 조선소에 모여 한 척의 배가 됐다.","그렇게 건조한 함선 수천 척이\n자원을 찾아 태양계 너머로 떠났다."],"art":"art/union/02.webp","textSide":"left"},{"id":"s1-union-03","chapter":3,"label":"신념","keyword":"연대와 책임","title":"무너지지 않는 전선","paragraphs":["연합군의 교대 보고는 언제나 새로 도착한 부대가 올린다.","“이 시각부로 전선을 인계받았다.”","그 한마디가 오기 전까지는\n교대 시각이 아무리 지나도 먼저 자리를 뜨는 부대가 없다. 오늘 내가 버틴 자리에서\n내일은 전우가 버텨 줄 것을 알기 때문이다.","그러나 지구에서 멀리 떨어진 몇몇 행성에는\n끝내 교대 병력이 오지 않았다."],"art":"art/union/03.webp","textSide":"left"},{"id":"s1-union-04","chapter":4,"label":"출항","keyword":"자원 확보","title":"인류의 원정","paragraphs":["연합군은 해마다 새 광산을 열었다. 문을 닫는 광산은 그보다 많았다.","테리토스에서 온 파동을 분석한 결과가 통합사령부에 전달됐다. 단 하나의 행성에\n인류가 몇 세대에 걸쳐 쓸 코리움이 묻혀 있었다.","그날 밤 지구의 모든 궤도항에 같은 명령이 하달됐다.","“제1원정함대를 소집하라. 테리토스의 광맥을 확보하고 지구까지 수송로를 개통한다.”"],"art":"art/union/04.webp","textSide":"left"},{"id":"s1-union-05","chapter":5,"label":"도착","keyword":"테리토스","title":"제1원정함대","paragraphs":["테리토스의 밤을 지나던 함대 아래로 보랏빛 해안선이 드러났다. 날이 밝자 수평선 끝까지 이어진 광맥의 전모가 보였다.","제1원정함대는 만 어귀에 전진기지를 세웠다. 해안부두에 연합기가 오르고,\n첫 수송분을 실은 트루퍼들이 줄지어 돌아왔다.","그날 저녁 지구로 보낸 전황 보고에는 짧은 한 줄이 덧붙었다.","“미식별 비행체 다수, 해안부두로 접근 중.”"],"art":"art/union/05.webp","textSide":"right"},{"id":"s1-union-06","chapter":6,"label":"교전","keyword":"해안부두","title":"첫 번째 전선","paragraphs":["첫 수송선이 부두를 떠나던 순간,\n폭음과 함께 관제탑의 유리창이 일제히 터졌다.","부두 끝에서 교전이 시작됐다. 지휘망에 부상자 수가 올라오는 동안에도\n바다 위의 수송선은 좀처럼 속도를 내지 못했다.","전진기지에 남아 있던 마지막 예비대가 연기 속으로 사라졌다. 곧 잡음 사이로 익숙한 보고가 들렸다.","“이 시각부로 해안부두의 전선을 인계받았다.”"],"art":"art/union/06.webp","textSide":"left"}],"belief":"연대와 책임"},{"id":"black_comet","name":"블랙코멧","slogan":"빼앗을 수 있다면 네 것이다.","entries":[{"id":"s1-black_comet-01","chapter":1,"label":"기원","keyword":"버려진 원정대","title":"원정 종료","paragraphs":["연합군이 보낸 원정대는\n광맥이 마를 때마다 지구에 귀환을 요청했다. 며칠 뒤면 빈 수송선이 그들을 데리러 왔다.","어느 날부터인가 배가 오지 않았다. 남은 자원보다 귀환에 드는 비용이\n더 큰 행성부터 보급이 끊겼다.","마지막으로 수신한 전문은 두 단어였다.","“원정 종료.”","기지에는 아직 저녁 배식을 기다리는 줄이 길게 늘어서 있었다."],"art":"art/black_comet/01.webp","textSide":"left"},{"id":"s1-black_comet-02","chapter":2,"label":"문명","keyword":"무법과 개조","title":"고철 시장","paragraphs":["버려진 원정대들은 폐선 열 척을 뜯어 한 척을 띄웠다. 검은 매연을 길게 끌고 다니며 화물선을 털던 그 배들을\n사람들은 블랙코멧이라 불렀다.","해적선들이 선체를 맞대자 그 사이로 장터가 들어섰다. 배 한 척이 늘 때마다 골목도 하나씩 늘었다.","지금도 고철 시장에선 엔진을 고치는 집과\n사람 팔을 갈아 끼우는 집이 같은 부품 창고를 쓴다."],"art":"art/black_comet/02.webp","textSide":"left"},{"id":"s1-black_comet-03","chapter":3,"label":"신념","keyword":"약육강식","title":"왕좌 없는 자들","paragraphs":["블랙코멧의 배가 항구에 닿을 때쯤이면\n전리품은 벌써 몇 차례 주인이 바뀌어 있다.","남의 배에서 빼앗은 물건을\n제 배에서 빼앗겼다고 호소할 곳은 없다. 선장이라도 마찬가지다.","고철 시장에서는 어제까지 함대를 거느리던 자가\n빈 소매를 늘어뜨린 채 새 팔 값을 흥정하는 광경도 흔하다.","그자가 어제까지 쓰던 팔은 오늘 새 선장이 차고 다닌다."],"art":"art/black_comet/03.webp","textSide":"left"},{"id":"s1-black_comet-04","chapter":4,"label":"출항","keyword":"부의 독점","title":"우주에서 가장 비싼 돌","paragraphs":["고철 시장에서 코리움 한 줌이면 웬만한 함선 한 척을 샀다. 그런 돌이 억 단위로 묻힌 행성이 발견됐다.","테리토스의 좌표가 퍼진 날,\n시장에서 가장 먼저 동이 난 건 채굴기였다. 그다음은 채굴기를 빼앗긴 놈들이 사들인 고속정이었다.","서로의 목에 현상금을 걸었던 선장들이\n한자리에 모여 휴전을 선언했다.","기한은 테리토스에 닿을 때까지였다."],"art":"art/black_comet/04.webp","textSide":"left"},{"id":"s1-black_comet-05","chapter":5,"label":"도착","keyword":"테리토스","title":"보랏빛 황금","paragraphs":["해무가 걷히자 절벽을 따라 보랏빛 줄기가 드러났다. 갑판 위에서 누군가 휘파람을 불었다.","저 절벽 한 면이면 함대를 살 수 있었다. 고개를 돌리니 그런 절벽이\n해안을 따라 수백 개나 늘어서 있었다.","선장들이 차례로 공동 통신망을 끊었다.","마지막까지 남은 목소리가 웃으며 말했다.","“다들 계산은 끝났나 보군.”"],"art":"art/black_comet/05.webp","textSide":"left"},{"id":"s1-black_comet-06","chapter":6,"label":"교전","keyword":"해안부두","title":"사냥 개시","paragraphs":["첫 폭발에 갑판이 들썩였다. 난간 너머로 해안부두가 불타고 있었다.","열린 화물칸으로 트루퍼들이 캐 온 코리움이 쏟아졌다. 그 위로는 방금 빼앗아 온 상자들이 떨어졌다. 선창이 꽉 차자 선원들이 제 침상을 뜯어 바다에 던졌다.","두 번째 폭발이 선체를 뒤흔들었다. 갑판에서 다급한 고함이 터졌다.","“얼마나 더 실어?”","“배가 안 뜰 때까지!”"],"art":"art/black_comet/06.webp","textSide":"left"}],"belief":"약육강식"},{"id":"astra","name":"아스트라","slogan":"강이 닿는 곳까지 우리의 책임도 이어진다.","entries":[{"id":"s1-astra-01","chapter":1,"label":"기원","keyword":"최초의 공명","title":"강보다 먼저 온 소리","paragraphs":["강이 마을을 삼키기 반나절 전,\n흰 사슴들이 일제히 물가를 떠났다. 하류의 하늘은 맑았다.","아스트라의 선조들도 뿔 안쪽에서 낯선 울림을 느꼈다. 그들은 아이들을 업고 사슴을 따라 산으로 올랐다.","산 너머에서 둑이 터질 때 일어난 진동이\n나무뿌리를 타고 강물보다 먼저 마을에 닿은 것이다.","그들은 숲과 나누는 이 감각을 ‘공명’이라 불렀다."],"art":"art/astra/01.webp","textSide":"left"},{"id":"s1-astra-02","chapter":2,"label":"문명","keyword":"자연과의 공생","title":"다리를 기르는 사람들","paragraphs":["아스트라에서 다리를 놓으려면\n강 양쪽에 묘목을 한 그루씩 심는다.","나무에 물이 오르는 소리를 들으며 해마다 조금씩 가지를 휜다. 두 줄기가 강 한가운데서 맞닿는 날이면\n묘목을 심은 이들이 손주와 함께 강을 건넌다.","수액의 흐름을 바꾸고 나이테 사이에\n공기를 가두는 법을 익히기까지 수많은 다리가 자랐다.","마침내 나무 한 그루가 제 안에 숲을 품고\n별과 별 사이를 건넜다."],"art":"art/astra/02.webp","textSide":"left"},{"id":"s1-astra-03","chapter":3,"label":"신념","keyword":"공존과 보존","title":"하류의 의자","paragraphs":["광산을 열자는 청이 들어오면\n아스트라는 그 땅을 지나는 물에 잎을 띄운다.","잎이 거쳐 간 마을은 아무리 멀리 있어도\n회의에 대표를 보낼 수 있다. 마지막 마을의 대표가 도착하면 의자를 하나 더 놓는다.","그 자리에 앉은 이는 물속에 뿌리를 내린 나무와\n그 그늘에 알을 낳는 물고기를 대신해 말한다.","모든 마을이 찬성해도\n그가 고개를 저으면 광산은 열리지 않는다."],"art":"art/astra/03.webp","textSide":"left"},{"id":"s1-astra-04","chapter":4,"label":"출항","keyword":"자연자본의 수호","title":"숲의 경계","paragraphs":["별을 건너온 파동에 방주의 나이테가 울렸다. 테리토스의 광맥은 바다에서 시작해 대륙 깊숙이 뻗어 있었다.","코리움의 가치를 아는 이라면 누구든 그곳으로 향할 터였다. 채굴이 시작되기 전에 숲과 물길을 지키러 가자는 청이\n의회에 올랐다.","“테리토스에는 우리 마을이 하나도 없습니다.”","마지막 의자에 앉은 이가 자리에서 일어섰다.","“그럼 그곳에선 누가 이 의자를 놓아 줍니까?”","그날 방주가 떠났다."],"art":"art/astra/04.webp","textSide":"left"},{"id":"s1-astra-05","chapter":5,"label":"도착","keyword":"테리토스","title":"밀물","paragraphs":["테리토스의 해안에서 방주가 속도를 늦췄다. 수면 아래 보랏빛 광맥 사이로\n물고기 떼가 은빛 등을 뒤집었다.","강과 바다가 만나는 곳에 이르자\n열린 선창에서 고향의 잎 하나가 수면에 내려앉았다.","마침 밀물이었다.","잎은 바다를 등지고 광맥을 따라\n낯선 숲 안으로 천천히 거슬러 올라갔다.","방주의 해도 위에 그 잎이 지나간 길을 따라\n긴 선이 그어졌다."],"art":"art/astra/05.webp","textSide":"left"},{"id":"s1-astra-06","chapter":6,"label":"교전","keyword":"해안부두","title":"침묵하는 숲","paragraphs":["해안부두에서 시작된 채굴기의 진동이 강 상류까지 번졌다. 아스트라는 전 항로에 채굴 중단을 요구했다.","회신을 기다리던 사이,\n물가에 선 이들이 일제히 뿔을 감싸 쥐었다. 폭발음은 잠시 뒤에 들렸다.","공명이 끊겼다. 조금 전까지 뿌리 하나하나의 떨림이 느껴지던 숲이었다.","방주의 문이 열렸다. 물가에 내린 첫 대열이 포화 속으로 달려갔다.","“잎이 닿은 곳까지 지킨다.”"],"art":"art/astra/06.webp","textSide":"left"}],"belief":"공존과 보존"},{"id":"monarch","name":"모나크","slogan":"맹세는 기체보다 오래 남는다.","entries":[{"id":"s1-monarch-01","chapter":1,"label":"기원","keyword":"남겨진 자들","title":"주인 없는 왕국","paragraphs":["한때 이 별에는 기계를 만드는 이들이 살았다. 그들은 광석을 캐는 기계와 도시를 세우는 기계,\n왕의 말을 적는 기계와 성문을 지키는 기사를 만들었다.","어느 날 창조주들은 모두 별을 떠났다. 어디로 갔는지, 무엇을 찾아 떠났는지\n왕실 기록은 그날부터 비어 있다.","오랜 세월이 흘러 마지막 예비 기체가 성문에 섰다.","다음 교대 시각까지 하룻밤이 남아 있었다."],"art":"art/monarch/01.webp","textSide":"right"},{"id":"s1-monarch-02","chapter":2,"label":"문명","keyword":"기계 왕국의 탄생","title":"첫 번째 교대","paragraphs":["그날 밤 공방의 기계들은\n빈 궁전에서 청동 기둥을 뽑아 녹였다. 새벽종이 울리자 그들이 직접 만든 기사가 성문에 도착했다.","모나크의 달력은 그날을 왕국의 첫날로 삼는다.","기계들은 서로를 수리하고 새 기체를 설계했다. 수천 년에 걸쳐 창조주의 기술을 뛰어넘은 뒤에도\n옛 왕실의 법과 예법을 이어 갔다.","왕국의 첫 기사단은 창조주가 남긴 왕좌 앞에서\n모나크에 충성을 맹세했다."],"art":"art/monarch/02.webp","textSide":"left"},{"id":"s1-monarch-03","chapter":3,"label":"신념","keyword":"계승과 의무","title":"맹세의 주인","paragraphs":["새 기체에 선대의 기억을 옮기고 나면\n기록관은 아직 지키지 못한 맹세를 한 줄씩 읽는다.","“북문이 다시 열리는 날, 내가 그 길을 호위하겠다.”","기록관이 묻는다. “누가 한 맹세인가.”","“선대가 했습니다.”","그렇게 답하는 동안에는\n아무리 정교한 기체라도 제작 번호로 불린다.","“제가 했습니다.”","그제야 기록관은 선대의 이름으로 그를 부른다."],"art":"art/monarch/03.webp","textSide":"right"},{"id":"s1-monarch-04","chapter":4,"label":"출항","keyword":"동력원 확보","title":"왕국의 하루","paragraphs":["모나크의 왕도에서 서쪽 거리가 깨어나는 시각이면\n동쪽 공방의 손들이 일제히 멈춘다. 나사 하나를 반쯤 돌린 채로.","기사의 심장부터 성채의 용광로까지\n모든 동력은 코리움에서 나온다. 남은 양으로는 도시의 절반씩만 깨울 수 있었다.","테리토스의 매장량을 보고받은 왕실은 한 가지를 물었다.","“온 왕국이 한꺼번에 깨어 있을 수 있는 날이 며칠인가.”","답을 들은 왕실은 원정 기사단을 소집했다."],"art":"art/monarch/04.webp","textSide":"left"},{"id":"s1-monarch-05","chapter":5,"label":"도착","keyword":"테리토스","title":"은빛 왕관","paragraphs":["천공성채가 테리토스의 밤을 가로질렀다. 얕은 바다 밑으로 코리움 광맥이 수없이 갈라졌다가\n먼 해안에서 다시 하나로 모였다.","왕도에 도착을 알리자 서쪽 구역에서만 회신이 왔다. 동쪽은 아직 정지 중이었다.","기사단은 같은 전보를 한 통 더 남겼다. 동쪽 공방의 손들이 남은 반 바퀴를 돌릴 시각에 맞춰서였다.","“광맥 확인. 전 기사단이 지상으로 내려간다.”"],"art":"art/monarch/05.webp","textSide":"left"},{"id":"s1-monarch-06","chapter":6,"label":"교전","keyword":"해안부두","title":"왕국의 11분","paragraphs":["해안부두에서 교전이 시작되자\n천공성채가 기사단에 첫 손실을 보고했다.","기체 세 기와 코리움 한 상자.","검게 그을린 부두 끝에 상자가 보였다. 천공성채는 그 안에 든 코리움을 왕국의 시간으로 환산해\n전 기사단에 전송했다.","11분.","동쪽에서 손을 만드는 이와 서쪽에서 그 손을 달고 일하는 이가\n처음으로 악수를 나눌 수 있는 시간이었다.","은빛 기사들이 다시 포화 속으로 걸어 들어갔다."],"art":"art/monarch/06.webp","textSide":"left"}],"belief":"계승과 의무"}]},artRevision="1.798";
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
      for(const sentence of text.split(/(?<=[.!?]) +/)){
        const row=document.createElement('span');
        row.className='hqSentence';
        for(const phrase of sentence.split('\n')){
          const run=document.createElement('span');
          run.textContent=descriptionLines(phrase);
          if(row.childNodes.length)row.append(' ');
          row.append(run);
        }
        p.append(row);
      }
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
    prologue:book.prologue.map(descriptionLines).join('</p><p>'),
    chapters:SECTORS.map((zone,i)=>({id:'chapter-'+(i+1),title:zone.name,zone,missions:zone.stages.map((name,j)=>({id:1+j+SECTORS.slice(0,i).reduce((sum,prior)=>sum+prior.stages.length,0),name}))})),
    get relatedFactions(){return reviewFactions().filter(f=>!f.season||f.season===this.id).map(f=>f.id)},get relatedElites(){return this.relatedFactions.map(id=>FactionRegistry.get(id).elites[0])},
    epilogue:null,timeline:['네 세력의 테리토스 동시 발견','원정 함대 출항','테리토스 도착','해안부두 첫 교전']}];
  const available=()=>seasons.filter(s=>s.released);
  const nav=[["stages","menuStages","작전 선택","OPERATIONS","mission"],["training","menuTraining","훈련","TRAINING","guard"],["archive","menuArchive","전술 교범","FIELD MANUAL","route"],["deck","menuDeck","스쿼드 편성","FORMATION","deck"],["elites","menuElites","세력 본부","HEADQUARTERS","scan"],["skills","menuSkills","스킬 교본","SKILLS","spark"],["shop","menuShop","보급고","SUPPLY","crate"],["settings","menuSettings","설정","SETTINGS","settings"]];
  const filters={faction:'union',role:'',sort:'code',query:'',owned:false};
  let currentSeason='s1',archiveTab='chronicles',archiveRecord=null,selected=null,collectionScroll=0,returnTo=null;
  let sheetOrigin=null;
  function openElite(id,back){selected=id;sheetOrigin=back;showMenu('elites')}
  function rememberElite(){
    const id=selected,origin=sheetOrigin,scroll=pane.scrollTop,key=document.activeElement?.dataset?.skillKey;

    const details=pane.querySelector('.eliteDossierRead')?.scrollTop;
    return ()=>{openElite(id,origin);pane.scrollTop=scroll;
      if(details)pane.querySelector('.eliteDossierRead').scrollTop=details;
      if(key)[...pane.querySelectorAll('#eliteSkillLinks [data-skill-key]')].find(b=>b.dataset.skillKey===key)?.focus({preventScroll:true})};
  }
  const season=()=>available().find(s=>s.id===currentSeason)||available()[0];
  const publicUnits=()=>SkillCatalog.publicUnits();
  const owned=u=>usableRoster(u.faction).includes(u.id);
  const growth=u=>profileData.growth[u.id]||{tier:1,level:1};
  const growthAdapter={get:growth,status:u=>EliteGrowth.status(profileData,u.id)};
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
  globalThis.CoriumHouseSeal=id=>houses[id]?.seal;
  function crest(id){
    return `<svg class="houseCrest" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${houses[id].seal}"/></svg>`;
  }
function rankMark(u,sort){
  if(!owned(u))return '';
  const g=growthAdapter.status(u);
  return '<i class="crewLevel" aria-hidden="true" data-rank="'+g.rank+'"'+(g.ready?' data-ready':'')+'>'+
    (sort==='fragments'?'조각 '+g.fragments:g.rarity)+(g.ready?' ↑':'')+'</i>';
}
function rankLabel(u){
  const g=growthAdapter.status(u);
  return g.rarity+', 전용 조각 '+g.fragments+'개'+(g.ready?', 승급 가능':'');
}
function readyFilter290(unit,hasUnit,status) {
  return hasUnit(unit)&&!!status(unit).ready;
}
function rankOrder(a,b,field='ready'){
  const value=u=>owned(u)?Number(growthAdapter.status(u)[field]):-1;
  return value(b)-value(a);
}
function stageFragment(g,pane,owned){
  const label=pane.querySelector('[data-fragment-label]');
  if(!owned){label.textContent='영입 후 승급 가능';return}
  label.textContent=!g.cost?'승급 완료':g.ready?'승급 후 '+(g.fragments-g.cost)+'개':'조각 '+(g.cost-g.fragments)+'개 더 필요';
  label.closest('.eliteDossierProgress').toggleAttribute('data-ready',g.ready);
}
  function list(){
    const roster=publicUnits().filter(u=>u.faction===filters.faction);
    const exact=roster.find(u=>u.id===filters.query.trim().toUpperCase());
    const rank=EliteGrowth.ranks.indexOf(filters.query.trim());
    const results=exact?[exact]:rank<0?SkillCatalog.searchUnits(roster,filters.query):
      roster.filter(u=>owned(u)&&growthAdapter.status(u).rank===rank);
    const pool=results.filter(u=>(filters.sort!=='ready'||readyFilter290(u,owned,growthAdapter.status))&&(!filters.role||u.role===filters.role)&&(!filters.owned||owned(u)));
    pool.sort((a,b)=>(filters.sort==='growth'?rankOrder(a,b):filters.sort==='cost'?a.cost-b.cost:filters.sort==='rarity'?rankOrder(a,b,'rank'):filters.sort==='fragments'?rankOrder(a,b,'fragments'):filters.sort==='name'?a.name.localeCompare(b.name,'ko'):0)||a.id.localeCompare(b.id));
    $('collectionCount').textContent=pool.length+'명';
    $('collectionList').innerHTML=pool.map(u=>`<button class="crewTile collectUnit ${owned(u)?'':'unowned'}" data-elite="${u.id}" aria-label="${u.name}, ${FactionRegistry.get(u.faction).n}, ${u.role}, ${owned(u)?rankLabel(u)+", ":""}출격 비용 ${u.cost}, ${owned(u)?'보유':'미보유'}">${RankInsignia.portrait(u.id,`<img loading="lazy" decoding="async" src="${PortraitArt.url(u.id)}" alt="">`)}<span><b>${u.name}</b><small>${u.role} <em>◆ ${u.cost}</em></small></span>${ownershipMark(u)}${rankMark(u,filters.sort)}</button>`).join('')||'<div class="clearSearch">조건에 맞는 엘리트가 없어요 <button type="button" data-reset-house>조건 해제</button></div>';
    $('collectionList').onclick=e=>{
      if(e.target.closest('[data-reset-house]')){
        Object.assign(filters,{query:'',role:'',owned:false});
        if(filters.sort==='ready')filters.sort=$('eliteSort').value='code';
        $('eliteRole').value=$('eliteQuery').value='';$('ownedOnly').checked=false;
        list();$('eliteQuery').focus({preventScroll:true});return;
      }
      const button=e.target.closest('[data-elite]');if(!button)return;collectionScroll=pane.scrollTop;const id=button.dataset.elite;
      sheetOrigin=null;selected=id;uiSound('select');elites();pane.scrollTop=0};
  }
// Inserted inside Expedition. Rarity changes the token, never the combat stats.
  function growthStats(u){
    const cells=[
      ['체력',u.hp],['공격',u.atk],['방어',Number((u.defense*100).toFixed(2))+'%'],
      ['속도',u.spd],['사거리',u.rng],['이동',u.mov]
    ];
    return cells.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('');
  }
  function growthButton(u,g){
    if(!owned(u)||!g.ready)return '';
    return '<button type="button" id="levelUp" aria-label="'+g.next+' 승급 · 조각 '+g.cost+'개 사용">승급</button>';
  }
  function growthPreview(u,g){
    if(!owned(u))return;
    $('eliteLevel').dataset.rank=g.rank;
    $('sheetToken').setAttribute('aria-label',u.name+' '+g.rarity+' 토큰 열기');
    let preview=pane.querySelector('.growthNext');
    if(!preview){
      preview=document.createElement('p');
      preview.className='growthNext';
      pane.querySelector('.eliteQuickStats').before(preview);
    }
    const progress=EliteGrowth.ranks.map((rank,i)=>
      '<i data-rank="'+i+'" '+(i<g.rank?'data-earned':i===g.rank?'data-current':'')+' title="'+rank+'"></i>').join('');
    preview.innerHTML='<span class="rankTrack" aria-hidden="true">'+progress+'</span>'+
      (g.next?'<span>'+g.rarity+' → <strong data-rank="'+(g.rank+1)+'">'+g.next+'</strong>'+
        (g.next===EliteGrowth.ranks.at(-1)&&!g.promoted?' · 배지 획득':'')+'</span>':
        '<span>'+g.rarity+' · 최고 희귀도</span>');
  }
  function celebrateRank(u,g){
    const stage=$('eliteExhibit');
    // The first upgrade can synchronously open the optional training guide.
    // Save the reveal for when the player can actually see the new token.
    queueMicrotask(()=>{
      const show=()=>{
        if(stage?.isConnected&&EliteGrowth.status(profileData,u.id).rank===g.rank)CoriumTreasury.promote(u,g);
      };
      const guide=document.querySelector('#onboarding[open]');
      if(guide)guide.addEventListener('close',show,{once:true});
      else show();
    });
    if(Feedback.reduced())return;
    Feedback.play($('eliteLevel'),[{scale:'.7',opacity:.3},{scale:'1.22',offset:.52,filter:'brightness(1.6)'},{scale:'1',opacity:1}],530);
    Feedback.play(pane.querySelector('.rankTrack [data-current]'),
      [{scale:'.3'},{scale:'2',offset:.53,filter:'brightness(1.8)'},{scale:'1'}],570,null,150);
    Feedback.play(stage.querySelector('.rankSeal'),[{opacity:0,scale:1.35},{opacity:1,scale:1}],420);
    $('sheetToken')?.querySelector('.rankClasp')?.classList.add('justEarned');
  }
function nextGrowth(current,roster,profile,status){
  if(!profile||profile.master||!profile.owned?.[current.faction]?.includes(current.id))return null;
  const index=roster.findIndex(unit=>unit.id===current.id);
  if(index<0)return null;
  for(let i=1;i<roster.length;i++){
    const u=roster[(index+i)%roster.length];
    if(u.id!==current.id&&profile.owned?.[u.faction]?.includes(u.id)&&status(profile,u.id).ready)return u;
  }
  return null;
}
  function bindGrowth(u,g,info){
    growthPreview(u,g);
    stageFragment(g,pane,owned(u));
    pane.querySelector('[data-next-growth]')?.remove();
    const owner=profileData;
    const available=()=>nextGrowth(u,publicUnits(),owner,EliteGrowth.status);
    const target=available();
    if(target){
      const button=document.createElement('button');
      button.type='button';button.dataset.nextGrowth=target.id;
      button.textContent='다음 승급 ›';
      button.setAttribute('aria-label',target.name+' 승급 보기');
      button.onclick=()=>{
        if(pending||!button.isConnected||profileData!==owner||available()?.id!==target.id)return;
        openElite(target.id,sheetOrigin);
      };
      pane.querySelector('.eliteDossierProgress b').before(button);
    }
    const up=$('levelUp'),name=activeProfile,epoch=profileData.rewardBook.epoch;
    let pending=false;
    async function apply(action){
      if(pending||name!==activeProfile||!info.isConnected)return;
      pending=true;
      if(up)up.disabled=true;
      const ok=await economicChange(name,epoch,data=>
        name===activeProfile&&EliteGrowth.change(data,u,g.rarity,action,profileData.master));
      if(name!==activeProfile||!info.isConnected)return;
      if(!ok)rejectAction('조각과 저장 상태를 확인하세요');
      else if(action==='reset')toast('전용 조각 '+g.invested+'개를 돌려받았습니다');
      else uiSound('formation');
      if(info.open)info.close();
      if(ok&&action==='up'){
        // Keep the rotating model mounted between consecutive promotions.
        const next=EliteGrowth.status(profileData,u.id);
        if(next.promoted&&!g.promoted){
          const code=pane.querySelector('.eliteUnitCode');
          code.dataset.promoted='';code.setAttribute('aria-label',u.id+' 승급');
          $('eliteExhibit').dataset.promoted='true';
          pane.querySelector('.eliteModelStage').insertAdjacentHTML('afterbegin','<span class="rankSeal">승급</span>');
        }
        pane.querySelector('#eliteExhibit').dataset.uniformLevel=String(next.level);
        const lv=$('eliteLevel');
        lv.textContent=next.rarity;
        up.remove();lv.insertAdjacentHTML('afterend',growthButton(u,next));
        pane.querySelector('.eliteDossierProgress b').textContent=fragmentText(next);
        $('sheetToken').innerHTML=tokenFront(EliteGrowth.stats(u,next),true);
        pane.querySelector('.fragmentTrack i').style.width=fragmentWidth(next)+'%';
        bindGrowth(u,next,info);
        celebrateRank(u,next);
        ($('levelUp')||$('sheetToken')).focus({preventScroll:true});
      }else elites();
      if(ok)globalThis.TrainingProfile?.growth(action,u);
    }
    if(up)up.onclick=()=>apply('up');
    const reset=$('resetGrowth');
    reset.hidden=!g.rank||!owned(u);
    reset.onclick=()=>{
      if(!confirm(u.name+'의 희귀도를 '+EliteGrowth.ranks[0]+' 등급으로 초기화할까요?\n사용한 전용 조각 '+g.invested+'개를 모두 돌려받습니다.'+(g.promoted?'\n승급 배지는 유지됩니다.':'')))return;
      apply('reset');
    };
  }
  const fragmentText=g=>g.fragments+(g.cost?' / '+g.cost:'')+' 조각';
  const fragmentWidth=g=>g.cost?Math.min(100,g.fragments/g.cost*100):100;

  function elites(){
    globalThis.EliteDossier?.close();
    const u=selected&&publicUnits().find(u=>u.id===selected);
    if(u){
      const g=growthAdapter.status(u),f=FactionRegistry.get(u.faction);
      pane.innerHTML=`<div class="eliteSheet eliteDossier ${owned(u)?'':'unowned'}"><section class="eliteExhibit" id="eliteExhibit" data-uniform-level="${owned(u)?g.level:1}" data-promoted="${g.promoted}" aria-label="${u.name} 3D 모델">
<div class="eliteModelIdentity"><button type="button" id="sheetBack" class="eliteBack" aria-label="뒤로 가기" title="뒤로 가기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button></div>
<div class="eliteModelStage" data-model-stage>${g.promoted?'<span class="rankSeal">승급</span>':''}<div class="eliteModelFallback" data-model-status role="status">모델 불러오는 중</div></div>
</section>
<article class="eliteDossierRead">
<header class="eliteDossierHeader"><div class="eliteNameBlock"><div class="eliteFactionLine">${f.n} · ${u.role}</div><div class="eliteTitleLine"><small class="sectionCode eliteUnitCode" ${g.promoted?'data-promoted aria-label="'+u.id+' 승급"':''}>${u.id}</small><h2>${u.name}</h2><span class="eliteOwnership ${owned(u)?'owned':'locked'}" role="img" aria-label="${owned(u)?'보유':'미보유'}" title="${owned(u)?'보유':'미보유'}">${icon(owned(u)?'check':'lock')}</span><button type="button" id="sheetInfo" aria-haspopup="dialog" aria-label="${u.name} 정보" title="정보">${icon('info')}</button></div><div class="eliteHeaderNumbers"><span>출격 <b class="eliteCorium">◆ ${u.cost}</b></span><span><b id="eliteLevel" aria-live="polite">${owned(u)?g.rarity:"미보유"}</b>${growthButton(u,g)}</span></div></div><figure class="eliteTokenDisplay"><button id="sheetToken" class="sheetToken" aria-label="${u.name} 토큰 열기">${tokenFront(EliteGrowth.stats(u,g),true)}</button></figure></header>
<div class="fragmentRead eliteDossierProgress"><div><span data-fragment-label>전용 조각</span><b>${fragmentText(g)}</b></div><div class="fragmentTrack" aria-hidden="true"><i style="width:${fragmentWidth(g)}%"></i></div></div>
<dl class="eliteQuickStats" aria-label="기본 능력치">${growthStats(u)}</dl>
<section class="eliteSkillSection" aria-label="보유 스킬"><h3>스킬 시연 <small id="eliteSkillCount"></small></h3><div class="skillLinks" id="eliteSkillLinks"></div></section>

<dialog class="eliteInfoDialog" id="eliteInfoDialog" aria-labelledby="eliteInfoTitle"><header><div><small class="sectionCode">${u.id}</small><h3 id="eliteInfoTitle">${u.name} · 정보</h3></div><button type="button" id="eliteInfoClose" aria-label="정보 닫기">${icon('cancel')}</button></header><p class="unitRecord unitStory">${descriptionLines(EliteStories[u.id]?.join('\n')||f.lore)}</p>
<button type="button" data-record400>전투 기록 · 훈장 ›</button><section class="eliteFieldNotes">
  <p class="unitRecord"><span class="recordLabel">유닛 특징</span><span><b>${u.role} · ${u.specialty}</b>${descriptionLines(u.tactics)}</span></p>
  <p class="unitRecord"><span class="recordLabel">유닛 약점</span><span>${descriptionLines(u.weakness)}</span></p>
</section>
<p class="unitRecord supplyRoute"><span class="recordLabel">획득 경로</span><span>${descriptionLines(RewardUI.routeLabel(u))}</span></p>
<div class="eliteLinks"><button type="button" id="sheetSource">획득처 보기 ›</button>
<button type="button" id="sheetBoard" hidden>편성에서 보기 ›</button></div>
<button type="button" id="resetGrowth" hidden>희귀도 초기화</button>

</dialog>
</article></div>`;
      SkillBook.links(u);
      if(globalThis.EliteDossier)EliteDossier.mount($("eliteExhibit"),u.id);
      $('sheetToken').onclick=()=>inspectToken(u.id);
      $('sheetBack').onclick=()=>{if(sheetOrigin){const back=sheetOrigin;sheetOrigin=null;selected=null;back();return}const id=selected;selected=null;elites();pane.scrollTop=collectionScroll;
      pane.querySelector('[data-elite="'+id+'"]')?.focus({preventScroll:true})};
      const info=$('eliteInfoDialog');
      info.querySelector('[data-record400]').onclick=()=>FieldDesk400.history(u.id);
      $('sheetInfo').onclick=()=>{uiSound('open');if(!info.open){info.showModal();info.scrollTop=0}};
      $('sheetSource').onclick=()=>{info.close();RewardUI.acquisition(u,rememberElite())};
      const board=$('sheetBoard');board.hidden=!profileData.owned[u.faction].includes(u.id);
      board.onclick=()=>{info.close();ExpeditionProgress.formation(u.id)};
      $('eliteInfoClose').onclick=()=>{uiSound('close');info.close()};
      info.addEventListener('click',e=>{if(e.target===info){const b=info.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)info.close()}});
      info.addEventListener('close',()=>{$('sheetInfo')?.focus({preventScroll:true})});
      bindGrowth(u,g,info);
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
          <p>${descriptionLines(file.slogan)}</p>
          <div class="briefingLine"><strong>${descriptionLines(file.belief)}</strong><span class="readPrompt">세력 기록 ›</span><button type="button" class="readFaction" aria-label="${current.n} 세력 기록 열기" aria-haspopup="dialog"></button></div>
        </div>
        <img class="houseShip" src="./assets/three/carriers/banner-${current.id}.webp?v=1413" alt="${current.n} 캐리어">
      </header>
      <div class="houseFilters"><input id="eliteQuery" type="search" aria-label="이름, 코드, 병과, 스킬, 희귀도 검색" placeholder="이름 · 스킬 · 희귀도"><select id="eliteRole" aria-label="병과"></select><select id="eliteSort" aria-label="정렬과 승급 대상"></select><label><input id="ownedOnly" type="checkbox"> 보유만</label><span id="collectionCount" aria-live="polite"></span>${CoriumTreasury.entry(current.id,"house")}</div>
      <div id="collectionList" class="crewGrid"></div>
    </section>`;
    pane.querySelector('.readFaction').onclick=()=>readFaction(current.id);
    CoriumTreasury.bind(pane);
    pane.querySelectorAll('[data-house-tab]').forEach(tab=>tab.onclick=()=>{
      const id=tab.dataset.houseTab;
      if(id!==filters.faction){
        filters.faction=id;filters.query='';uiSound('select');elites();
        pane.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      }
      collectionScroll=pane.scrollTop=0;
    });
    const set=(k,v)=>{filters[k]=v;list()};
    selectOptions('eliteRole',[['','전체 병과'],...Array.from(RolePassives.byRole.keys(),v=>[v,v])],filters.role,v=>set('role',v));
    selectOptions('eliteSort',[['code','코드순'],['name','이름순'],['cost','비용순'],['rarity','희귀도순'],['fragments','조각순'],['growth','승급 가능순'],['ready','승급 가능만']],filters.sort,v=>set('sort',v));
    $('ownedOnly').checked=filters.owned;$('ownedOnly').onchange=e=>set('owned',e.target.checked);
    $('eliteQuery').value=filters.query;$('eliteQuery').oninput=e=>set('query',e.target.value);list();
  }
  function collectionFor(id){Object.assign(filters,{faction:id,role:'',query:'',owned:false});if(filters.sort==='ready')filters.sort='code';selected=null;collectionScroll=0;showMenu('elites')}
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
    const {specials,unlock}=CaptainOrders,economy=globalThis.CORIUM_RELEASE.economy;
    const pct=k=>Math.round(economy.tactics[k]*100)+'%';
    const goal=CFG.goal.toLocaleString('ko-KR'),captain=specials.union.name;
    const rules=[
      ['전투 흐름','한 라운드는 어떻게 진행되나요?',[
        ['커맨드',`양쪽이 동시에 ${CFG.command}초 동안 명령을 정합니다. 엘리트마다 이동, 공격, 경계 중 한 가지를 정하세요. 양쪽이 준비 완료를 누르면 즉시 액션이 시작됩니다. 상대가 준비하기 전까지는 취소할 수 있습니다.`],
        ['명령 시간','커맨드에는 모든 유닛이 멈춥니다. 이동과 교전, 채굴과 운반은 액션에서만 진행됩니다.'],
        ['액션','액션은 최대 30초입니다. 양쪽 엘리트의 행동이 모두 끝나면 트루퍼가 이동 중이어도 다음 커맨드로 넘어갑니다. 고유 스킬은 조건에 맞으면 자동으로 발동합니다. 긴급 회피와 추격은 직접 누르세요.'],
        ['다음 라운드','액션이 끝난 위치에서 다음 커맨드를 시작합니다. 트루퍼도 그 자리에서 다음 액션을 기다립니다.']]],
      ['승리 조건','어떻게 이기나요?',[
        ['코리움 확보',`보유 코리움이 ${goal}에 도달하면 승리합니다. 출격이나 강화에 쓴 코리움은 보유량에서 빠집니다.`],
        ['캐리어 격침',`적 캐리어의 체력 ${economy.carrierHP}을 모두 깎아도 승리합니다. 양쪽 캐리어가 동시에 파괴되면 무승부입니다.`],
        ['전투 복기','결과의 전투 복기에서 라운드별 자원과 선체 피해를 비교하세요. 지도 위 선은 엘리트의 시작 위치와 종료 위치를 잇습니다. 초상을 누르면 체력을 확인할 수 있습니다.'],
        ['최종 판정',`${CFG.roundLimit}라운드가 끝나거나 둘 다 목표량에 도달하면 코리움을 더 많이 가진 쪽이 이깁니다. 같으면 무승부입니다.`]],
        '적 캡틴이 전사해도 전투는 계속됩니다. 적 캐리어를 노리거나 수송로를 지키세요.'],
      ['편성','전투에 데려갈 엘리트를 고르세요',[
        ['스쿼드','같은 세력의 엘리트 5명을 편성합니다. 전장에는 최대 3명까지 동시에 출격할 수 있습니다.'],
        ['캡틴 지정','스쿼드 편성에서 첫 번째 탑승석의 이름을 눌러 캡틴을 지정하세요. 전투 중에는 바꿀 수 없습니다.'],
        ['능력치 확인','전투 중 명령창의 스탯이나 패시브 아이콘을 한 번 누르면 설명이 열립니다. 같은 아이콘이나 바깥을 누르면 닫힙니다.']]],
      ['출격','손패에서 전장으로 어떻게 보내나요?',[
        ['출격 목록','왼쪽 위는 아군, 아래는 적군입니다. 초상을 누르면 해당 엘리트의 능력치와 스킬을 확인할 수 있습니다.'],
        ['첫 손패',`양쪽 모두 코리움 ${CFG.openingCorium}과 토큰 2장으로 시작합니다. 다음 라운드부터 한 장씩 받아 최대 3장까지 보유합니다.`],
        ['출격 방법','두 페이즈 모두 엘리트 출격과 분대 생산이 가능합니다. 액션 중 출격한 엘리트는 다음 커맨드부터 명령을 받습니다. 왼쪽 빈 출격 슬롯을 누르고 하단 토큰을 아군 캐리어 앞의 빛나는 빈칸으로 끌어 놓으세요. 토큰에 적힌 코리움을 씁니다.'],
        ['손패 교환',`손패가 2장 이상이고 대기 토큰이 있으면 손패 전체를 교환합니다. 전투마다 첫 교환은 무료, 이후 매번 코리움 ${CFG.tokenSwapCost}이 듭니다.`]],
        '첫 손패에 캡틴이 없어도 다른 엘리트부터 출격시킬 수 있습니다.'],
      ['명령 선택','이번 라운드에 무엇을 맡길까요?',[
        ['이동','지정한 칸까지 이동합니다. 도착한 자리에서 병과에 맞게 사거리 안의 적을 골라 공격합니다.'],
        ['공격','현재 위치에서 한 칸을 조준합니다. 적이 있는 칸과 빈칸 중 어디를 골랐는지에 따라 타격 판정이 달라집니다.'],
        ['경계','제자리에서 방어력을 적용받고 주변 8칸의 적을 한 명씩 공격합니다.'],
        ['명령 교체','한 엘리트에게는 한 가지 명령만 내릴 수 있습니다. 새 명령으로 바꾸거나 예약한 명령을 다시 눌러 취소하세요.']],
        '아군 기지의 네 칸에서도 공격과 경계를 명령할 수 있습니다.'],
      ['이동','어디까지 이동할 수 있나요?',[
        ['경로 지정','이동을 누른 뒤 표시된 칸을 고르세요. 이동력만큼 상하좌우로 움직입니다.'],
        ['통과 제한','광산, 장애물, 적 엘리트가 있는 칸은 통과할 수 없습니다.'],
        ['우회','길이 막히면 남은 이동력 안에서 우회합니다. 갈 길이 없으면 멈추고 실제 위치에서 공격 사거리를 다시 확인합니다.']],
        '이동력이 2라면 오른쪽으로 한 칸, 위로 한 칸 이동해 대각선 칸에 닿을 수 있습니다.'],
      ['충돌','같은 칸에 도착하면 어떻게 되나요?',[
        ['자리 교환','처음부터 붙어 있던 두 아군이 서로의 칸으로 한 칸씩 이동하면 자리를 바꿉니다.'],
        ['아군 위치','제자리를 지키는 아군은 밀려나지 않습니다. 이동할 때 비어 있는 길을 고르세요.'],
        ['적과 충돌','양쪽이 동시에 같은 칸에 진입하면 출발 지점이 더 가까운 쪽이 우선합니다. 거리가 같으면 둘 다 진입하지 못합니다.']],
        '서로 마주 본 두 엘리트가 가운데 빈칸으로 동시에 한 칸씩 이동하면 그 칸은 비어 있습니다.'],
      ['공격','어느 칸을 노리나요?',[
        ['공격 지정','공격을 누르고 적이 있는 칸이나 빈칸을 고르세요. 추격 명령을 내리기 전까지 그 칸을 노립니다.'],
        ['사거리','기본 공격의 최대 사거리는 3칸입니다. 사거리 1은 주변 8칸, 2는 대각선을 포함해 두 칸까지, 3은 상하좌우 직선으로만 공격합니다.'],
        ['시야','장애물과 양쪽 엘리트는 사선을 막지만 트루퍼는 막지 않습니다. 저격 병과의 기본 공격은 장애물과 엘리트를 넘습니다.']],
        '빈칸을 예약하면 금빛 모서리가 표시됩니다. 타격 순간 그 칸에 적 엘리트나 트루퍼가 있으면 적중합니다'],
      ['연속 타격','공격 아이콘의 숫자는 무엇인가요?',[
        ['공격 횟수','공속을 10으로 나누고 반올림한 뒤 1.5를 곱해 올림합니다. 공격력을 이 횟수로 나누면 한 번의 기본 위력이 됩니다.'],
        ['전투 표시','초상 오른쪽 위에는 스킬과 상태 아이콘이 뜹니다. 아래에는 시전자의 스킬명이나 대상의 실제 체력 변화가 뜹니다. 받은 피해는 ‘타격 −5’, 회복은 ‘회복 +5’처럼 표시합니다. 트루퍼는 표시를 생략합니다'],
        ['남은 타격','액션 중 공격 아이콘에 남은 횟수가 표시됩니다. 한 번 타격할 때마다 숫자가 줄어들고 공격이 끝나면 사라집니다.'],
        ['피해 계산','타격할 때마다 사거리, 시야와 적의 위치를 확인합니다. 타격 판정 후 방어력과 보호 효과를 적용합니다.']],
        '공격력 100, 공속 50이면 최대 8회 공격합니다. 한 번의 기본 위력은 12.5입니다.'],
      ['타격 판정','같은 공격인데 피해가 왜 다른가요?',[
        ['타격','적이 있던 칸에 남은 적이나 그 자리를 대신한 적이 맞습니다.',pct('hit')],
        ['스침','지정한 칸이 비고 원래 노린 엘리트나 트루퍼가 사거리 안에 남으면 매번 절반의 피해를 줍니다.',pct('graze')],
        ['회피','원래 표적이 사거리 밖으로 나가거나 긴급 회피에 성공하면 피해를 주지 못합니다.','0%'],
        ['경계','주변 8칸에서 적 한 명에게 집중해 공격합니다.',pct('intercept')],
        ['적중','미리 노린 빈칸에 들어온 적 엘리트와 트루퍼에게는 그 칸에 있는 동안 매번 두 배의 피해를 줍니다.',pct('predicted')],
        ['차단','장애물이나 다른 엘리트가 사선을 가리면 공격이 막힙니다. 저격 병과는 그 너머도 노릴 수 있습니다','0%'],
        ['불발','미리 노린 빈칸에 적이 들어오지 않으면 피해를 주지 못합니다.','0%']],
        '한 번의 기본 위력이 20이면 방어 효과를 적용하기 전 경계는 6, 스침은 10, 타격은 20, 적중은 40입니다.'],
      ['예측과 자율','적이 움직이면 어떻게 되나요?',[
        ['현재 칸 공격','표적이 떠난 뒤 그 칸이 비면 사거리 안에서는 스침, 밖에서는 회피입니다. 다른 적이 그 칸에 들어오면 그 적을 타격합니다.'],
        ['빈칸 공격','적 엘리트나 트루퍼가 들어오면 적중합니다. 그 적이 떠나면 스침 없이 다음 진입을 기다립니다.'],
        ['위치 유지','추격이나 긴급 회피로 자리를 옮겨도 자동으로 돌아가지 않습니다. 다음 커맨드에서 새 위치를 확인하세요.'],
        ['전투 레벨','적 트루퍼나 엘리트를 격파할 때마다 전투 레벨이 1 오릅니다. 체력 아래 9칸을 채우면 10레벨입니다. 레벨당 공격력과 최대 체력이 3%씩 오르고 4·7·10레벨에 스킬이 강화됩니다. 재출격해도 유지되며 다음 전투에서 초기화됩니다.'],
        ['자율 교전','이동을 마치면 그 자리에서 교전합니다. 적이 사거리를 벗어나면 추격을 직접 명령하세요.']],
        '적이 어디로 갈지 확실하면 공격을, 여러 길로 흩어지면 이동을 활용하세요.'],
      ['경계','길목을 어떻게 지키나요?',[
        ['단독 명령','경계를 누르면 기존 명령을 교체하고 현재 칸을 지킵니다. 아군 기지에서도 경계할 수 있습니다. 이동이나 공격을 예약하면 경계가 풀립니다.'],
        ['반응 범위','사거리와 관계없이 대각선을 포함한 주변 8칸을 지킵니다. 적 한 명을 골라 공격 속도에 맞춰 기본 타격의 '+pct('intercept')+'씩 피해를 줍니다.'],
        ['표적 전환','다른 적이 접근해도 같은 적을 계속 공격합니다. 그 적이 쓰러지거나 범위를 벗어나면 다음 공격부터 범위 안의 다른 적을 노립니다.']],
        `경계는 이번 액션에만 적용됩니다. 다음 라운드에도 같은 칸을 지키려면 다시 경계를 선택하세요.`],
      ['액션 명령','전투 중에 어떻게 지휘하나요?',[
        ['사용 방법','모든 엘리트가 액션 중에 사용할 수 있습니다. 아군을 선택하고 원하는 명령을 직접 누르세요.'],
        ['긴급 회피','주변 8칸 중 적 사거리 밖의 빈칸으로 한 칸 이동합니다. 모두 위험하면 무작위 빈칸으로 이동합니다. 빈칸이 없으면 제자리에 머뭅니다.'],
        ['추격','기존 이동력 소모와 관계없이 자신의 이동력만큼 추가로 이동해 공격하던 적을 따라갑니다. 사거리에 들어오면 남은 횟수만큼 공격합니다. 경계 중에는 쓸 수 없습니다.'],
        ['재사용','긴급 회피와 추격은 각각 3라운드 뒤에 다시 쓸 수 있습니다. 고유 스킬의 에너지는 쓰지 않습니다.']],
        '2라운드에 추격을 쓰면 5라운드부터 다시 쓸 수 있습니다. 긴급 회피는 따로 사용할 수 있습니다.'],
      ['스킬','고유 스킬은 어떻게 쓰나요?',[
        ['패시브','세력과 병과에 따른 효과가 조건에 맞으면 발동합니다. 일부 고유 스킬에는 상시 효과도 있습니다.'],
        ['고유 스킬','엘리트마다 다른 기술이 있습니다. 액션 중 에너지가 100이 되면 조건에 맞춰 발동합니다. 조건에 맞는 대상이 없으면 충전이 유지됩니다.'],
        ['에너지','액션 중 시간이 지나거나 공격하거나 피해를 받으면 충전됩니다. 남은 에너지는 다음 라운드로 이어집니다.'],
        ['필살기','캡틴의 특수 명령은 전투당 한 번, 커맨드에서 예약하거나 액션 중 직접 사용할 수 있습니다.']],
        '엘리트 도감에서 고유 스킬을 눌러 대상과 효과를 확인하고 시연을 살펴보세요.'],
      ['병과','병과마다 어떤 역할을 맡나요?',[
        ['수호 · 희생','인접 아군과 자신이 모두 공격자의 사거리와 시야 안에 있으면 아군에게 향한 단일 기본 공격 피해를 대신 받습니다.'],
        ['돌격 · 연쇄','자율 교전 중 기본 공격으로 적을 쓰러뜨리면 바로 다음 적에게 남은 타격을 이어갑니다. 공격은 지정한 칸을 계속 노립니다.'],
        ['화력 · 확산','직접 명중하면 표적 주변 8칸의 다른 적 하나에도 피해를 줍니다.'],
        ['저격 · '+RolePassives.get('저격').name,'상하좌우 3칸 안에서 장애물과 아군·적군을 넘어 기본 공격을 합니다. 경로에 있는 유닛은 함께 공격하지 않습니다.'],
        ['제어 · 제압','적중(예측 치명타)을 받은 적 엘리트는 다음 액션에 이동할 수 없습니다.'],
        ['지원 · 구호','액션 종료 시 주변 8칸에서 체력 비율이 가장 낮은 다른 아군 엘리트 한 명을 회복시킵니다.']]],
      ['세력 특성','같은 병과라도 세력에 따라 무엇이 달라지나요?',[
        ['연합군 · 협동','주변 8칸에 아군 엘리트가 많을수록 공격력과 방어력이 증가합니다.'],
        ['블랙코멧 · 약탈','적 트루퍼를 처치하면 빈손일 때는 코리움 3을, 운반 중일 때는 적재량의 일부를 얻습니다.'],
        ['아스트라 · 공명','액션 종료 시 최대 체력에 비례해 체력을 회복합니다.'],
        ['모나크 · 계승','일반 이동 2칸부터 속도 +10, 다른 아군 기사의 표식을 밟으면 +20입니다. 이번 액션에 가장 큰 값만 적용됩니다.'],
        ['표식 색상','청록·금색·보라는 표식을 남긴 기사의 출격 초상과 같은 색입니다. 이동과 스킬 모두 같은 색을 씁니다.'],
        ['표식 소모','다른 아군 기사가 밟을 때까지 남습니다. 표식을 남긴 기사나 적이 밟아도 사라지지 않습니다.'],
        ['발동 시점','일반 이동과 왕로 개척은 다음 라운드부터, 왕의 깃발과 퇴로 각인은 즉시 발동할 수 있습니다. 계승 칙령은 즉시 속도를 올립니다.']]],
      ['캡틴','캡틴은 무엇이 다른가요?',[
        ['지휘 효과','캠페인·AI 대전에서 캡틴 첫 출격부터 2라운드간 다른 아군 엘리트 강화. 병과별 효과 적용 · 재출격 시 갱신 불가'],
        ['캡틴 지정','스쿼드의 첫 번째 탑승석에서 지정합니다. 손패와 탑승 명단에서 캡틴 이름 옆에만 왕관이 표시됩니다'],
        ['지휘 권한','출격한 캡틴만 세력의 특수 명령을 사용할 수 있습니다. 귀환해도 다른 엘리트가 권한을 이어받지 못합니다.'],
        ['승리 보상','캠페인이나 AI 대전에서 이기면 실제로 출격한 캡틴이 전용 조각 1개를 받습니다. 철수하거나 전사해도 출격 기록은 남습니다.']],
        '한 판에 캡틴을 두 번 출격시켜도 승리 보상은 1개입니다. 손패에만 남아 있었다면 받지 못합니다.'],
      ['특수 명령','캡틴의 특수 명령은 언제 열리나요?',[
        ['해금',`아이콘 안의 숫자는 남은 라운드입니다. ${unlock}라운드부터 숫자가 사라지고 출격한 캡틴이 사용할 수 있습니다.`],
        ['예약','커맨드에서 예약하면 액션 시작과 동시에 발동합니다. 커맨드 중에 버튼을 다시 눌러 예약을 취소할 수 있습니다.'],
        ['즉시 발동','액션 중에도 직접 사용할 수 있습니다. 지점을 고르는 명령은 선택까지 마쳐야 발동합니다.'],
        ['전투당 한 번','코리움이나 아군을 소모하지 않습니다. 한 번 발동하면 재출격해도 다시 사용할 수 없습니다.']],
        `1라운드에는 ${unlock-1}, ${unlock-1}라운드에는 1이 보입니다. ${unlock}라운드에 ${captain}을 예약하면 다음 액션 시작 시 발동합니다.`],
      ['세력별 명령','우리 캡틴의 명령은 어떤 효과가 있나요?',[
        ['연합군 · '+captain,specials.union.text],
        ['블랙코멧 · '+specials.black_comet.name,specials.black_comet.text],
        ['아스트라 · '+specials.astra.name,specials.astra.text],
        ['모나크 · '+specials.monarch.name,specials.monarch.text]],
        '상대가 코리움 1,000을 보유했을 때 깡통따기를 쓰면 상대 보유량은 750이 됩니다. 아군 보유량은 그대로입니다.'],
      ['캐리어','기지를 어떻게 운영하나요?',[
        ['운용','캐리어에서 생산, 업그레이드, 이동과 손패를 엽니다. 분대의 임무는 전장에서 직접 지정합니다.'],
        ['적 캐리어','공격 대상을 고르기 전에 적 캐리어를 누르면 병과별 등급과 분대 수를 볼 수 있습니다.'],
        ['공격 위치','캐리어도 현재 위치에서 공격합니다. 사거리 밖이면 먼저 이동한 뒤 다음 커맨드에서 선체 공격을 지정하세요.'],
        ['선체 공격','공격을 누른 뒤 적 캐리어를 직접 선택하세요. 정박지 네 칸 바로 바깥이 선체입니다. 정박지에서 1칸, 한 줄 뒤에서 2칸입니다. 바닥을 누르면 해당 칸만 공격합니다. 출항하거나 사거리·시야를 벗어나면 공격이 끝납니다'],
        ['정박지 전술 시야','커맨드 중 오른쪽 위 방패를 누르세요. 노란 칸은 적이 걸어서 닿을 수 있고 붉은 칸에는 이미 적이 있습니다. 점선은 현재 배치에서 가능한 경로로, 적의 실제 명령과 다를 수 있습니다.'],
        ['정박지 이동','이동에서 이웃한 빈 정박지를 누르세요. 커맨드 중에는 출항을 예약하고 다시 누르면 취소합니다. 액션 중에는 즉시 출항합니다. 훈련의 한 수 도전에서 선체 방어를 연습할 수 있습니다.'],
        ['기지 보호',`정박한 아군 기지에서 엘리트는 피해를 절반만 받고 트루퍼는 피해를 받지 않습니다. ${captain} 폭격은 기지 보호와 보호막을 무시합니다. 기지 보호를 받는 동안에도 엘리트는 기본 공격과 경계를 할 수 있습니다.`],
        ['선체 피해','캐리어는 공격받으면 자동으로 반격합니다. 보유 코리움은 줄지 않습니다. 체력이 0이 되면 격침됩니다.']]],
      ['철수','엘리트를 캐리어로 어떻게 돌려보내나요?',[
        ['전사','체력이 0이 되면 해당 경기에는 다시 출격할 수 없습니다. 보유한 엘리트는 다음 경기에서 그대로 사용할 수 있습니다.'],
        ['즉시 철수','정박한 아군 캐리어의 기지에 있는 엘리트를 캐리어로 끌어 놓으세요.'],
        ['도착 후 철수','기지로 이동을 예약한 뒤 도착 칸의 잔상을 캐리어로 끌어 놓으세요. 같은 동작을 반복하면 철수 예약이 취소됩니다.'],
        ['도착 확인','실제 도착 위치가 예약한 기지 칸과 일치해야 탑승합니다. 경로가 막히거나 밀려나면 철수하지 못합니다.'],
        ['재출격',`자진 철수 후 재출격하면 체력이 모두 회복됩니다. 원래 출격 비용을 내며, 다시 철수하려면 ${CFG.recallRounds}라운드를 기다려야 합니다.`]],
        '아스트라의 강제 귀환은 체력을 유지합니다. 다음 라운드부터 원래 비용으로 재출격할 수 있습니다.'],
      ['채굴','코리움은 언제 보유량에 더해지나요?',[
        ['광산','중앙 1번은 채굴 칸 두 곳, 소형 2·3번은 한 곳씩입니다. 같은 칸에서 4분대 이상이 채굴하면 느려집니다.'],
        ['배치','전장에서 아군 채굴 분대를 누른 뒤 광산 1~3 중 한 곳을 고르세요. 목적지를 지정하지 않으면 가까운 광산으로 갑니다. 채굴 분대는 공격하지 않습니다.'],
        ['적재량','전원 생존 시 ★, ★★, ★★★ 분대는 소형 광산에서 각각 30, 40, 50을 운반합니다. 중앙 광산은 두 배입니다.'],
        ['입고','액션 중 캐리어에 짐을 내리면 코리움이 늘어납니다. 경로가 바뀌어도 이미 실은 짐은 배달합니다. 일반 입고로는 체력이 회복되지 않습니다.']]],
      ['트루퍼','병과별 분대를 어떻게 지휘하나요?',[
        ['생산','채굴 1분대로 시작합니다. 코리움을 써서 병과별로 생산하세요. 채굴 분대가 전멸하면 캐리어에서 같은 등급 1분대가 무료로 출격합니다. 전투 분대는 직접 생산하세요.'],
        ['전투','수호는 전열을 지키고 돌격은 빠르게 접근합니다. 화력은 인접한 적에게 추가 피해를 주고 제어는 적 분대의 이동을 늦춥니다.'],
        ['지원과 저격','지원은 다른 아군 분대의 생존자를 치료합니다. 저격은 장애물을 넘겨 적 후열을 노립니다.'],
        ['분대 명령','커맨드와 액션 모두 전장에서 아군 분대를 눌러 임무를 지정할 수 있습니다. 켜진 목적지를 다시 누르면 자동 배치로 돌아갑니다.'],
        ['광산과 강습','전투 분대는 자동으로 교전합니다. 광산을 지정하면 그곳을 지키고, 강습을 누르면 적 캐리어를 공격합니다.'],
        ['정비','피해를 입은 분대를 선택하고 정비를 누르세요. 기지에서 체력과 결원을 회복한 뒤 이전 임무로 돌아갑니다.'],
        ['분대 증원','병과마다 정원은 1분대로 시작합니다. 증원할 때마다 선택한 병과의 정원이 3, 5, 7분대로 늘어납니다. 빈 자리는 생산으로 채우세요.'],
        ['등급 강화','같은 병과의 모든 분대가 ★ 3기 → ★★ 2기 → ★★★ 1기로 바뀝니다. 2단계는 500, 3단계는 1,000 코리움이 필요합니다. 기존 체력 비율은 유지됩니다.']]],
      ['지역 효과','지역마다 무엇을 주의해야 하나요?',[
        ['해안 부두','별도의 지형 효과가 없습니다. 가까운 소형 광산과 중앙 대형 광산으로 향하는 길을 확인하세요.'],
        ['암석','어느 지역에서든 암석을 직접 공격하면 첫 타격에 부서져 길이 열립니다.'],
        ['적철 채석장','낙석으로 생긴 암석도 한 번에 부술 수 있습니다.'],
        ['수액림','광산 사이로 공명이 이동합니다. 다음 공명 광산을 확인하고 수송 경로를 정하세요.'],
        ['행성핵 분지','맥동 경보가 뜨면 액션이 끝나기 전에 위험 구역에서 벗어나세요.']]],
      ['캠페인','다음 스테이지는 어떻게 열리나요?',[
        ['개방','각 지역의 스테이지 1은 처음부터 열려 있습니다. 직전 스테이지에서 승리하면 다음 스테이지가 열립니다. 진행 기록은 세력별로 저장됩니다.'],
        ['상대 세력','내 세력을 제외한 세 세력이 번갈아 등장합니다. 각 지역의 스테이지 5를 처음 깨면 해당 세력의 보상 엘리트가 합류합니다.'],
        ['작전 훈장','일반 캠페인에서 선택 목표를 달성한 판에 승리하면 훈장을 받습니다. 커맨드 왼쪽 위에서 진척을 확인하세요. 마름모는 종료까지 유지할 조건입니다. 각 세력에 20개씩 있고 훈장 없이도 다음 스테이지가 열립니다.'],
        ['보상','처음 이기면 최초 보상을, 다시 이기면 반복 보상을 받습니다. 처음 한 지역을 끝내면 편성한 캡틴에게 조각 10개를 더 줍니다. 계정당 한 번만 받습니다.']],
        '연합군으로 해안 부두를 끝내도 아스트라의 해안 부두는 별도로 진행합니다.'],
      ['AI 대전','AI 대전도 캠페인 기록에 반영되나요?',[
        ['대전 방식','지역을 고르면 전장과 상대 스쿼드가 정해집니다. 같은 세력과는 만나지 않습니다.'],
        ['승리 보상','경험치 110과 골드 32를 얻습니다. 실제 출격한 캡틴에게는 전용 조각 1개가 추가됩니다.'],
        ['패배와 무승부','4라운드부터 패배는 경험치 35, 무승부는 55를 받습니다. 중도 이탈 시 보상은 없습니다. 마스터 모드에서는 승리 시 출격한 캡틴의 조각만 받습니다.']],
        'AI 대전에서 승리해도 캠페인의 다음 스테이지가 열리거나 최초 보상이 소진되지 않습니다.'],
      ['보급고','이미 보유한 엘리트를 뽑으면 어떻게 되나요?',[
        ['보급 선택','통합 상자에서는 모든 세력의 엘리트가, 세력 상자에서는 선택한 세력의 엘리트가 등장합니다. 기본 지급 엘리트도 포함됩니다.'],
        ['선택 영입','골드로 같은 세력 상자를 10번 열 때마다 해당 상자의 미보유 대원 1명을 고를 수 있습니다. 보급고에서 미보유 수를 눌러 확인하세요.'],
        ['중복 보상','처음 뽑은 엘리트는 합류합니다. 이미 보유했다면 해당 엘리트의 전용 조각 10개를 받습니다.'],
        ['마스터 보급','무료 보급에서는 중복 조각만 저장합니다. 미보유 엘리트는 합류하지 않습니다.'],
        ['스테이지 보상','스테이지 보상 엘리트는 해금한 뒤부터 통합 상자와 해당 세력 상자에 등장합니다.']],
        '같은 엘리트를 처음 뽑은 뒤 두 번 더 뽑으면 해당 엘리트와 전용 조각 20개를 얻습니다.'],
      ['성장','토큰을 어떻게 승급하나요?',[
        ['승급','세력 본부에서 대원을 열고 승급을 누르세요. 전용 조각은 한 단계씩 사용하고 남은 조각은 이월됩니다.'],
        ['희귀도','커먼 → 언커먼 → 레어 → 에픽 → 레전더리 → 울트라 → 인피니티'],
        ['필요 조각','순서대로 15개, 30개, 75개, 115개, 200개, 375개가 필요합니다. 총 810개입니다.'],
        ['전투','승급하면 토큰 외형이 바뀝니다. 전투 능력치는 그대로입니다. 전투 횟수는 승급에 영향을 주지 않습니다.'],
        ['초기화','커먼으로 돌아가며 사용한 전용 조각을 돌려받습니다. 획득한 승급 배지는 유지됩니다.']],
        '전용 조각 20개로 커먼에서 언커먼으로 승급하면 조각 5개가 남습니다.']
    ];
    pane.innerHTML=`<div class="fieldGuide">
      <header><h2>전술 교범</h2><div class="guidePager">
        <button type="button" data-step="-1" aria-label="이전 주제">‹</button>
        <span aria-live="polite"></span>
        <button type="button" data-step="1" aria-label="다음 주제">›</button>
      </div></header>
      <div class="guideLayout"><nav aria-label="전술 교범 주제">${rules.map(([label],i)=>
        `<button type="button" data-rule="${i}" aria-controls="archiveBody">${label}</button>`).join('')}</nav>
        <article id="archiveBody" tabindex="0" aria-labelledby="ruleTitle"></article>
      </div></div>`;
    const guide=pane.querySelector('.fieldGuide'),nav=guide.querySelector('nav');
    const buttons=[...nav.children],body=$('archiveBody'),steps=guide.querySelectorAll('[data-step]');
    let current=0,start=null;
    function followExample(){
      const positions=[
        ['현재 칸','적이 아직 자리에 있으면 일반 타격',3,-1,[7]],
        ['스침','원래 표적이 옆 칸으로 이동해도 사거리 안이면 절반 피해',3,6,[7]],
        ['예측 적중','미리 노린 빈칸에 적 엘리트나 트루퍼가 들어오면 두 배 피해',3,-1,[7]]
      ];
      return '<div class="followBoards">'+positions.map(([title,caption,me,aim,cross])=>{
        const cells=Array.from({length:12},(_,i)=>{
          const unit=i===me?'나':i===7?'적':i===aim?'◎':'';
          return `<i class="${cross.includes(i)?'near ':''}${i===me?'self':i===7?'foe':''}">${unit}</i>`;
        });
        return `<figure><div aria-hidden="true">${cells.join('')}</div><figcaption><b>${title}</b>${caption}</figcaption></figure>`;
      }).join('')+'</div>';
    }
    function read(i,focus=false){
      if(i<0||i>=rules.length)return;
      const [topic,title,rows,example]=rules[i];
      current=i;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      steps[0].disabled=i===0;steps[1].disabled=i===rules.length-1;
      guide.querySelector('.guidePager span').textContent=padded(i+1)+' / '+rules.length;
      body.innerHTML=`<h3 id="ruleTitle">${title}</h3>`+rows.map(([label,detail,rate])=>
        `<section><h4>${label}${rate?`<strong>${rate}</strong>`:''}</h4><p>${descriptionLines(detail)}</p></section>`).join('')+
        (topic==='예측과 자율'?followExample():'')+
        (example?`<aside class="ruleExample"><b>예시</b><p>${descriptionLines(example)}</p></aside>`:'');
      body.scrollTop=0;
      if(focus)buttons[i].focus({preventScroll:true});
      const active=buttons[i].getBoundingClientRect(),view=nav.getBoundingClientRect();
      if(active.left<view.left+12||active.right>view.right-12)
        nav.scrollLeft+=active.left+active.width/2-view.left-view.width/2;
    }
    function turn(i,focus=false){
      if(i===current||i<0||i>=rules.length)return;
      read(i,focus);uiSound('select');
    }
    buttons.forEach((b,i)=>b.onclick=()=>turn(i));
    steps.forEach(b=>b.onclick=()=>turn(current+Number(b.dataset.step)));
    guide.onkeydown=event=>{
      const i={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:rules.length-1}[event.key];
      if(i==null||event.altKey||event.metaKey||event.ctrlKey)return;
      event.preventDefault();turn(i,nav.contains(event.target));
    };
    nav.onwheel=event=>{
      if(event.ctrlKey||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
      if(nav.scrollWidth>nav.clientWidth){event.preventDefault();nav.scrollLeft+=event.deltaY*(event.deltaMode?36:1)}
    };
    body.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||e.pointerType==='mouse')return;
      start={x:e.clientX,y:e.clientY,id:e.pointerId};body.setPointerCapture(e.pointerId);
    };
    body.onpointercancel=()=>{start=null};
    body.onpointerup=e=>{
      if(!start||start.id!==e.pointerId)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
      if(Math.abs(dx)>45&&Math.abs(dx)>1.5*Math.abs(dy))turn(current-Math.sign(dx));
    };
    read(0);
  }

  function formationSummary(){
    const roster=deck.map(unitById).filter(Boolean),costs=roster.map(u=>u.cost);
    const counts=new Map();for(const u of roster)counts.set(u.role,(counts.get(u.role)||0)+1);
    return `<details class="formationFacts"><summary>편성 분석</summary><p>평균 ◆${costs.length?(costs.reduce((a,b)=>a+b,0)/costs.length).toFixed(1):0}　최소 ◆${costs.length?Math.min(...costs):0}　최대 ◆${costs.length?Math.max(...costs):0}</p><p>${[...counts].map(([k,v])=>k+' '+v).join(' · ')}　${FieldAbilities.list(FactionRegistry.roster(prefFaction)[0])[0].name}</p><button id="formationCollection">엘리트 컬렉션</button></details>`;
  }
  function playModes(friends=false){
    const published=available(),active=season(),number=padded(published.indexOf(active)+1);
    const picker=`<details class="seasonPicker"><summary aria-label="시즌 선택, 시즌 ${number} ${active.title}"><span>시즌 <b>${number}</b></span><span class="seasonName">${active.title}</span><i aria-hidden="true"></i></summary><div class="seasonList">${published.map((s,i)=>`<button type="button" data-season="${s.id}" aria-pressed="${s.id===active.id}"><span>${padded(i+1)}</span><b>${s.title}</b>${s.id===active.id?icon('check'):''}</button>`).join('')}</div></details>`;
    return `<div class="operationBar"><div class="operationModes" role="group" aria-label="플레이 방식"><button id="backSingle" type="button" aria-pressed="${!friends&&!arenaOpen}">캠페인</button><button type="button" id="arenaMode" aria-pressed="${!friends&&arenaOpen}">AI 대전</button><button id="friends" type="button" aria-pressed="${friends}">친선전</button></div>${friends?'':picker}</div>`;
  }
  function friendsScreen(){
    stageControls(false);
    if(!globalThis.FriendLink?.available())return;
    pane.innerHTML=playModes(true);
    CoriumLobby.mount(pane);
    bindModes(true);
  }
  function bindModes(friends=false){
    $('friends').hidden=!globalThis.FriendLink?.available();
    $('friends').onclick=()=>{if(!friends&&globalThis.FriendLink?.available()){friendsScreen();$('friends').focus({preventScroll:true});uiSound('open')}};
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
  return {supplySeal:id=>houses[id]?.seal,nav,openElite,rememberElite,rememberRecords,available,season,elites,archive,collectionFor,formationSummary,playModes,bindModes,friendsScreen,growthAdapter};
})();

function settingsControls(){
  const p=globalThis.CORIUM_VIEW;
  const toggle=(key,name)=>`<div class="settingRow"><span>${name}</span><button type="button" aria-label="${name}" data-pref="${key}" aria-pressed="${p[key]}">${p[key]?'켜짐':'꺼짐'}</button></div>`;
  const volume=(key,name)=>`<label class="settingRow">${name}<span><input data-volume="${key}" aria-label="${name}" type="range" min="0" max="100" value="${p[key]}"> <output>${p[key]}%</output></span></label>`;
  return volume('musicVolume','배경음 음량')+volume('sfxVolume','게임음 음량')+
    `<details class="screenSettings"><summary>화면 · 조작 · 이 기기에 저장</summary><div class="settingRow"><span>장시간 플레이 · 절전 30 FPS</span><button type="button" id="enduranceMode" aria-label="장시간 플레이"></button></div><div class="settingRow"><span>그래픽 품질</span><button type="button" id="qualityMode" aria-pressed="${p.quality==='low'}" aria-label="그래픽 절전 모드">${p.quality==='low'?'절전':'자동'}</button></div><div class="settingRow"><span>최대 프레임</span><button type="button" id="frameLimit" aria-pressed="${p.fps===30}" aria-label="최대 프레임 30 FPS 제한">${p.fps} FPS</button></div>`+
    (globalThis.CoriumDisplayReport?.label()||'')+toggle('particles','파티클')+toggle('reduceMotion','동작 줄이기')+(typeof navigator.vibrate==='function'?toggle('vibration','터치 진동'):'')+'</details>';
}
function bindSettings(){
  const p=globalThis.CORIUM_VIEW;
  function apply(){globalThis.CORIUM_VIEW=p;document.documentElement.classList.toggle('reduceFx',p.reduceMotion);FieldSound.setLevels();FieldMusic.update()}
  async function persist(key){
    if(key){
      if(!MobileDisplay.save(key,p[key]))toast('기기 설정을 저장할 수 없어 이번에만 적용합니다');
      return;
    }
    if(!await storeProfile())toast('이 기기에 설정을 저장할 수 없습니다');
  }
  for(const button of pane.querySelectorAll('[data-pref]'))button.onclick=()=>{const key=button.dataset.pref;p[key]=!p[key];button.setAttribute('aria-pressed',String(p[key]));button.textContent=p[key]?'켜짐':'꺼짐';apply();persist(key)};
  for(const input of pane.querySelectorAll('[data-volume]')){input.oninput=()=>{profileData.menuPrefs[input.dataset.volume]=p[input.dataset.volume]=input.valueAsNumber;input.nextElementSibling.textContent=input.value+'%';apply()};input.onchange=()=>persist()}
  function syncEndurance(){
    const on=!!p.endurance,button=$('enduranceMode');
    button.setAttribute('aria-pressed',String(on));
    button.textContent=on?'켜짐':'꺼짐';
    $('qualityMode').disabled=$('frameLimit').disabled=on;
    $('qualityMode').textContent=p.quality==='low'?'절전':'자동';
    $('qualityMode').setAttribute('aria-pressed',String(p.quality==='low'));
    $('frameLimit').textContent=p.fps+' FPS';
    $('frameLimit').setAttribute('aria-pressed',String(p.fps===30));
  }
  $('enduranceMode').onclick=()=>{
    MobileDisplay.endurance(p,!p.endurance);
    syncEndurance();apply();persist('endurance');
  };
  syncEndurance();
  $('qualityMode').onclick=e=>{p.quality=p.quality==='low'?'auto':'low';e.currentTarget.textContent=p.quality==='low'?'절전':'자동';e.currentTarget.setAttribute('aria-pressed',String(p.quality==='low'));apply();persist('quality')};
  $('frameLimit').onclick=e=>{p.fps=p.fps===30?60:30;e.currentTarget.textContent=p.fps+' FPS';e.currentTarget.setAttribute('aria-pressed',String(p.fps===30));apply();persist('fps')};
}

function descriptionLines(value){
  return String(value??'').replace(/([가-힣0-9%)’”]|%p|M00\.EXE)\.(?=[’”"']?(?:\s|$|<br\b))([’”"']?)\s*/g,'$1$2\n').trimEnd();
}
