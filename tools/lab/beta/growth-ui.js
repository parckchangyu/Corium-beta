// Inserted inside Expedition. Display only the permanent gain in headquarters.
  function growthStats(u,g){
    const total=EliteGrowth.stats(u,g);
    const pct=n=>Number((n*100).toFixed(2));
    const cells=[
      ['체력',u.hp,total.hp-u.hp],['공격',u.atk,total.atk-u.atk],
      ['방어',pct(u.defense)+'%',pct(total.defense-u.defense),'%p'],
      ['속도',u.spd],['사거리',u.rng],['이동',u.mov]
    ];
    return cells.map(([label,base,gain,suffix=''])=>{
      const bonus=gain?'<span class="eliteGain">+'+gain+suffix+'</span>':'';
      return '<div><dt>'+label+'</dt><dd>'+base+bonus+'</dd></div>';
    }).join('');
  }
  function growthPreview(u,g){
    if(!g.ready)return '';
    const a=EliteGrowth.stats(u,g),b=EliteGrowth.stats(u,{...g,level:g.level+1});
    return 'Lv.'+(g.level+1)+'  체력 +'+(b.hp-a.hp)+' · 공격 +'+(b.atk-a.atk)+
      ' · 방어 +'+Number(((b.defense-a.defense)*100).toFixed(2))+'%p';
  }
  function growthButton(u,g){
    if(!owned(u))return '';
    if(g.ready)return '<button type="button" id="levelUp" aria-label="레벨 올리기 · 조각 '+g.cost+'개 사용">UP</button>';
    if(g.level===g.maxLevel&&!g.promoted)return '<button type="button" id="levelUp" aria-label="승급 외형 해금">승급</button>';
    return '';
  }
  function bindGrowth(u,g,info){
    const up=$('levelUp'),name=activeProfile,epoch=profileData.rewardBook.epoch;
    if(g.ready&&!pane.querySelector('.growthNext')){
      const preview=document.createElement('p');
      preview.className='growthNext';preview.textContent=growthPreview(u,g);
      pane.querySelector('.eliteQuickStats').after(preview);
    }
    let pending=false;
    async function apply(action){
      if(pending||name!==activeProfile||!info.isConnected)return;
      pending=true;
      if(up)up.disabled=true;
      const ok=await economicChange(name,epoch,data=>
        name===activeProfile&&EliteGrowth.change(data,u,g.level,action,profileData.master));
      if(name!==activeProfile||!info.isConnected)return;
      if(!ok)rejectAction('조각과 저장 상태를 확인하세요');
      else if(action==='promote')toast('승급 외형을 해금했습니다');
      else if(action==='reset')toast('전용 조각 '+g.invested+'개를 돌려받았습니다');
      else uiSound('formation');
      if(info.open)info.close();
      if(ok&&action==='up'){
        // Leave the rotating model mounted while consecutive upgrades are made.
        const next=EliteGrowth.status(profileData,u.id);
        const lv=$('eliteLevel');
        lv.innerHTML=next.level+'<small>/'+next.maxLevel+'</small>';
        up.remove();lv.insertAdjacentHTML('afterend',growthButton(u,next));
        pane.querySelector('.eliteQuickStats').innerHTML=growthStats(u,next);
        pane.querySelector('.eliteDossierProgress b').textContent=fragmentText(next);
        const preview=pane.querySelector('.growthNext');
        if(preview){preview.textContent=growthPreview(u,next);preview.hidden=!next.ready}
        $('sheetToken').innerHTML=tokenFront(EliteGrowth.stats(u,next));
        toast(u.name+' · '+growthPreview(u,g));
        pane.querySelector('.fragmentTrack i').style.width=fragmentWidth(next)+'%';
        bindGrowth(u,next,info);
        $('levelUp')?.focus({preventScroll:true});
      }else{
        elites();
        if(ok&&action==='promote'&&!Feedback.reduced())
          $('sheetToken')?.querySelector('.rankClasp')?.classList.add('justEarned');
      }
    }
    if(up)up.onclick=()=>apply(g.ready?'up':'promote');
    const reset=$('resetGrowth');
    reset.hidden=g.level===1||!owned(u);
    reset.onclick=()=>{
      if(!confirm(u.name+' 레벨을 1로 초기화할까요?\n사용한 전용 조각 '+g.invested+'개를 모두 돌려받습니다'+(g.promoted?'\n승급 외형은 유지됩니다':'')))return;
      apply('reset');
    };
  }
  const fragmentText=g=>g.fragments+(g.cost?' / '+g.cost+' 조각':' 조각 · 최고 레벨');
  const fragmentWidth=g=>g.cost?Math.min(100,g.fragments/g.cost*100):100;
