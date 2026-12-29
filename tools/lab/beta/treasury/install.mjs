import {readFile} from 'node:fs/promises';

// Only the composed player gets the new collection surface. The stock LAB
// engine and old snapshots never need an account or the new dialog code.
export async function installTreasury(patch,one){
  const [ledger,player,css,pair,relief,etch,reveal]=await Promise.all(['ledger.js','player.js','treasury.css','pair-demo.js','relief.js','etch.js','reveal.css']
    .map(file=>readFile(new URL(file,import.meta.url),'utf8')));
  await patch('territos/v17/rewards.js',s=>{
    const normalize='    if(!data.master)data.stage=next(data,faction,data.stage);';
    const credit='    d.credits+=base+extra;';
    s=one(s,normalize,normalize+'\n    TreasuryBook.restore(data,old.treasury);');
    s=one(s,credit,'    TreasuryBook.win(d,a);\n'+credit);
    return s+'\n'+ledger;
  });
  await patch('territos/commander.js',s=>{
    // Capture participation before the pending write. Replaying an interrupted
    // payment uses only the original roster and keeps the original receipt ID.
    const pending='  match.settling=true;';
    s=one(s,pending,`  if(attempt.result==='win'&&!attempt.fragmentsOnly)
    attempt.participants=TreasuryBook.deployed(match);
`+pending);
    s=one(s,'    data.rewardBook.recruitment[team].used++;',
      '    TreasuryBook.removeWish(data,id);\n    data.rewardBook.recruitment[team].used++;');
    return one(s,'    else if(!practice)ids.push(u.id);',
      '    else if(!practice){ids.push(u.id);TreasuryBook.removeWish(data,u.id)}');
  });
  await patch('territos/v17/skill-book.js',s=>{
    const original="    const frame=$('skillFrame'),read=$('demoRead');";
    s=one(s,original,original+'\n    mountPreview(s,caster,frame,read);\n  }\n  function mountPreview(s,caster,frame,read){');
    return one(s,'return {render,links,resetRead};','return {render,links,resetRead,mountPreview};');
  });
  await patch('territos/v17/skill-demo.js',s=>{
    s=one(s,'  function scenario(){',pair+'\n  function scenario(){');
    s=one(s,"    if(spec.kind==='ultimate'){captainScenario();return true}",
      "    if(spec.kind==='pair')return pairScenario();\n    if(spec.kind==='ultimate'){captainScenario();return true}");
    s=one(s,'  function outcomes(){',"  function outcomes(){\n    if(spec.kind==='pair')return pairReading();");
    return one(s,'  return {mount,play,reset,audioPosition,',`  function pairOrder(reverse){
    if(spec?.kind!=='pair')return;
    spec.reverse=reverse;reset();
  }
  return {mount,play,reset,pairOrder,audioPosition,`);
  });
  await patch('territos/v17/tactics.js',s=>{
    // Cosmetics never enter statsFor() or an opponent's token.
    s=one(s,'function tokenFront(u){',`${relief}
${etch}
function tokenFinish(u,personal,preview){
  const basic=typeof state!=='undefined'&&state?.matchMode==='friend'&&globalThis.FriendLink?.room()?.rule==='equal';

  const coat=personal&&!basic&&(Number.isInteger(preview)&&preview>=0&&preview<TreasuryBook.finishes.length
    ?preview:TreasuryBook.unlocked(profileData,u.id));
  return {basic,coat};
}
function tokenFront(u,personal=false,preview){
  const {basic,coat}=tokenFinish(u,personal,preview);
  if(basic&&u.promoted)u={...u,promoted:false};
  const foil=coat?'data-coat="'+coat+'" style="--cut:url('+vaultFace785(u,coat)+')"':'';
`);
    s=one(s,'src="${tokenUrl(u)}">', 'src="${vaultFace785(u,coat)}">');
    s=one(s,'src="${tokenUrl(u,true)}">', 'src="${vaultFace785(u,coat,true)}">');
    s=one(s,'<span class="tokenFront" ','<span class="tokenFront" ${foil} ');
    s=one(s,'${RankInsignia.pin(u.id,u.promoted)}',"${coat?vaultEtch(coat):''}${basic?'':RankInsignia.pin(u.id,u.promoted)}");
    s=one(s,'  function token(u){','  function token(u,options){');
    s=one(s,'tokenFront({...u,promoted:promoted(u.id)})','tokenFront({...u,promoted:promoted(u.id)},true,options?.preview)');
    s=one(s,'${tokenFront(u)}','${tokenFront(u,true)}');
    s=one(s,'function tokenBack(u,selected=null){',`function tokenBack(u,selected=null,personal=false,preview){
  const {coat}=tokenFinish(u,personal,preview);
  const plate=coat?'data-coat="'+coat+'" data-reverse="'+u.id+'"':'';
  const reverseLayers=coat?vaultEtch(coat):'';
  const caption=coat?u.id+' · '+TreasuryBook.finishes[coat]:u.id;`);
    s=one(s,'<div class="tokenReverse" ','<div class="tokenReverse" ${plate} ');
    s=one(s,'<div class="engraving"><b class="etchedID">${u.id}</b>',
      '${reverseLayers}<div class="engraving"><b class="etchedID">${caption}</b>');
    s=one(s,'<div class="skillMarks">${marks}</div>',"${Number.isInteger(preview)?'':'<div class=\"skillMarks\">'+marks+'</div>'}");
    return one(s,'tokenBack(u,skill):tokenFront(u)','tokenBack(u,skill,!onField||side===0):tokenFront(u,!onField||side===0)');
  });
  await patch('territos/v17/expedition.js',s=>{
    s=s.replaceAll('tokenFront(EliteGrowth.stats(u,next))','tokenFront(EliteGrowth.stats(u,next),true)')
      .replaceAll('tokenFront(EliteGrowth.stats(u,g))','tokenFront(EliteGrowth.stats(u,g),true)');
    const count='<span id="collectionCount" aria-live="polite"></span>';
    s=one(s,count,count+'${CoriumTreasury.entry(current.id,"house")}');
    const hook="    pane.querySelector('.readFaction').onclick=()=>readFaction(current.id);";
    s=one(s,hook,hook+'\n    CoriumTreasury.bind(pane);');
    return s;
  });
  await patch('territos/v17/shell.js',s=>{
    const badge='<strong>${badge(item)}</strong>${RankInsignia.token(u)}';
    s=one(s,badge,"${kind==='new'?CoriumTreasury.arrival(u):''}"+badge);
    const shop='<header><h2>보급고</h2>';
    s=one(s,shop,shop+'${CoriumTreasury.entry(prefFaction,"shop")}');
    const bind="  const track=pane.querySelector('.packs');";
    s=one(s,bind,'  CoriumTreasury.bind(pane);\n'+bind);
    const summary='  function summary(r){';
    s=one(s,summary,summary+'\n    return CoriumTreasury.report(r)+gains(r);\n  }\n  function gains(r){');
    const report='  function bindReport(panel){';
    s=one(s,report,report+'\n    CoriumTreasury.bind(panel);');
    return player+'\n'+s;
  });
  await patch('beta-portal.css',s=>s+'\n'+css+'\n'+reveal);
}
