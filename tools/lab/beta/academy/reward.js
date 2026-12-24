// Resolve the choice against storage inside the same lock as campaign rewards.
// Only a successful write reloads the selected faction and its active preset.
const AcademyReward=(()=>{
  const identity={
    union:['#79d8ff','협동 · 전선 유지'],
    black_comet:['#ff9570','약탈 · 수송 저지'],
    astra:['#9be8ae','공명 · 생존 지원'],
    monarch:['#ffe2a0','계승 · 기동전']
  };
  async function receive(faction){
    const name=activeProfile,owner=profileData,epoch=owner.rewardBook.epoch;
    if(!name||!inAcademy())return false;
    await waitForProfileWrites(name);
    if(name!==activeProfile||owner!==profileData)return false;
    const ok=await profileWrite(name,data=>{
      if(name!==activeProfile||owner!==profileData||data.rewardBook.epoch!==epoch)return false;
      const book=TrainingLedger.clean(data.rewardBook.training);
      const result=TrainingLedger.commission(data,book,faction);
      if(!result)return false;
      data.rewardBook.training=book;
      return {data,result,reload:true};
    });
    if(!ok||name!==activeProfile||inAcademy())return false;
    globalThis.dispatchEvent(new Event('corium-training-saved'));
    showMenu('home');
    toast(FactionRegistry.get(prefFaction).n+' · 엘리트 5기 합류');
    return true;
  }
  function mount(root){
    const owner=profileData;
    let choice,busy=false;
    root.innerHTML=`<section class="commission" aria-label="훈련 수료 보상">
      <header><strong>훈련 수료</strong><h2>첫 세력 선택</h2><span>한 세력의 기본 엘리트 5기가 합류합니다</span></header>
      <div class="companies" role="group" aria-label="세력 선택">${FactionRegistry.active().map(({id,n})=>{
        const [color,desc]=identity[id];
        return `<button type="button" aria-pressed="false" data-company="${id}" style="--team:${color}">
          <strong>${n}</strong><small>${desc}</small>
          ${CampaignRewards.starters[id].map(k=>`<span><img alt="" src="${PortraitArt.url(k)}"><b>${unitById(k).name}</b></span>`).join('')}
          </button>`;
      }).join('')}</div>
      <footer><span role="status">선택한 세력은 확정 후 바꿀 수 없어요</span><button type="button" data-enlist disabled>세력 확정</button></footer>
    </section>`;
    const buttons=root.querySelectorAll('[data-company]'),accept=root.querySelector('[data-enlist]');
    for(const b of buttons)b.onclick=()=>{
      if(busy)return;
      choice=b.dataset.company;
      for(const item of buttons)item.setAttribute('aria-pressed',String(b===item));
      accept.disabled=false;accept.textContent=FactionRegistry.get(choice).n+' · 5기 받기';
    };
    accept.onclick=async()=>{
      if(!choice||busy||owner!==profileData)return;
      busy=true;accept.disabled=true;
      if(!await receive(choice).catch(()=>false)&&accept.isConnected){
        busy=false;accept.disabled=false;
        root.querySelector('[role=status]').textContent='저장 상태를 확인한 뒤 다시 시도하세요';
      }
    };
  }
  return {mount};
})();
