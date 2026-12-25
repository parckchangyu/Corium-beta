import {defeatChoice,supplyChoice,nextGrowth} from './previews.mjs';

export function installReward210(read,write){
  function replace(src,anchor,next){
    if(!src.includes(anchor)||src.indexOf(anchor)!==src.lastIndexOf(anchor))
      throw Error('Reward preview anchor changed '+anchor.slice(0,58));
    return src.replace(anchor,()=>next);
  }
  const main='territos/v17/shell.js',book='territos/v17/expedition.js',css='beta-portal.css';
  let shell=read(main),dossier=read(book);
  const report='function showBattleReport(pane){';
  shell=replace(shell,report,defeatChoice+'\n'+report);
  const delivery='if(delivery)advice.append(delivery);';
  shell=replace(shell,delivery,delivery+`
    const owner=profileData,match=state;
    const candidate=()=>defeatChoice(match,report,owner,prefFaction,deck,unitById,
      u=>EliteGrowth.stats(u,EliteGrowth.status(owner,u.id)));
    const pick=candidate();
    if(pick){
      const compare=document.createElement('button');
      compare.type='button';compare.dataset.compareLoss=pick.id;
      compare.textContent=pick.label+' · '+unitById(pick.id).name+' 비교 ›';
      compare.onclick=()=>{
        if(state!==match||menu!=='result'||profileData!==owner||match.settling||!compare.isConnected)return;
        const again=candidate();
        if(again?.id===pick.id&&again.seat===pick.seat)ExpeditionProgress.formation(pick.id,true);
      };
      advice.append(compare);
    }`);
  const begin='globalThis.SupplyReveal=(()=>{';
  shell=replace(shell,begin,begin+'\n'+supplyChoice);
  const actions=shell.slice(shell.indexOf('      const item=!summary&&items[index];'),
                            shell.indexOf('      next.hidden=false;skip.hidden=summary||!many;'));
  if(!actions.startsWith('      const item=!summary'))throw Error('Missing supply presenter');
  shell=replace(shell,actions,`      if(summary){
        const owner=profileData;
        const choose=()=>supplyChoice(items,owner,unitById,EliteGrowth.status);
        const pick=choose();
        arrival.hidden=!pick;
        arrival.onclick=null;
        if(pick){
          const u=unitById(pick.id);
          const compare=()=>pick.action==='new'&&prefFaction===u.faction&&
            !deck.includes(u.id)&&deck.length===DECK_SIZE;
          const preview=compare();
          arrival.textContent=u.name+' · '+(pick.action==='growth'?'성장 보기':preview?'교체 비교':'신규 보기')+' ›';
          arrival.onclick=()=>{
            if(!dialog.open||receipt.inert||owner!==profileData)return;
            const again=choose();
            if(again?.id!==pick.id||again.action!==pick.action||compare()!==preview)return;
            finish(false);
            if(preview)ExpeditionProgress.formation(u.id,true);
            else Expedition.openElite(u.id,()=>showMenu('shop'));
          };
        }
      }else{
`+actions.trimEnd().split('\n').map(s=>'  '+s).join('\n')+'\n      }\n');
  const start='  function bindGrowth(u,g,info){';
  dossier=replace(dossier,start,nextGrowth+'\n'+start);
  const stage='    stageFragment(g,pane,owned(u));';
  dossier=replace(dossier,stage,stage+`
    pane.querySelector('[data-next-growth]')?.remove();
    const owner=profileData;
    const available=()=>nextGrowth(u,publicUnits(),owner,EliteGrowth.status);
    const target=available();
    if(target){
      const button=document.createElement('button');
      button.type='button';button.dataset.nextGrowth=target.id;
      button.textContent='다음 성장 ›';
      button.setAttribute('aria-label',target.name+' 성장 보기');
      button.onclick=()=>{
        if(pending||!button.isConnected||profileData!==owner||available()?.id!==target.id)return;
        openElite(target.id,sheetOrigin);
      };
      pane.querySelector('.eliteDossierProgress b').before(button);
    }`);
  write(main,shell);write(book,dossier);
  write(css,read(css)+`
#menuPanel .battleReport [data-compare-loss]{
  display:block;width:100%;margin-top:.55em;padding:.5em .65em;min-height:34px;
  border:1px solid #99e9e94d;border-radius:4px;color:#a3fff3;background:#12343d;
  text-align:left;font-size:clamp(11px,1.28vw,16px);font-weight:700;white-space:normal;line-height:1.4
}
#menuPanel .eliteDossierProgress:has([data-next-growth])>div:first-child{
  align-items:center;flex-wrap:wrap;gap:3px
}
#menuPanel .eliteDossierProgress [data-next-growth]{
  background:transparent;color:#a3fff3;border:1px solid #8bead550;cursor:pointer;
  padding:2px 6px;min-height:28px;font-size:clamp(10px,1.22vw,14px);font-weight:700;white-space:nowrap
}
#supplyReveal[data-phase=summary] .supplyReceipt>footer [data-arrival]{
  max-width:60vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap
}
`);
}
