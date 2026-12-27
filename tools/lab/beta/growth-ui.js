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
  function bindGrowth(u,g,info){
    growthPreview(u,g);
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
        const lv=$('eliteLevel');
        lv.textContent=next.rarity;
        up.remove();lv.insertAdjacentHTML('afterend',growthButton(u,next));
        pane.querySelector('.eliteDossierProgress b').textContent=fragmentText(next);
        $('sheetToken').innerHTML=tokenFront(EliteGrowth.stats(u,next));
        pane.querySelector('.fragmentTrack i').style.width=fragmentWidth(next)+'%';
        bindGrowth(u,next,info);
        celebrateRank(u,next);
        ($('levelUp')||$('sheetToken')).focus({preventScroll:true});
      }else elites();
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
