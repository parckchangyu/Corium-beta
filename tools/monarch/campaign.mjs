import {one} from './rules.mjs';

// Only installed in the isolated 1.400 client. Payment keys include the
// deploying faction even if another squad is selected before recovery.
export function season(src){
  src=one(src,'const SEASON_COUNT=',"SQUAD_STARTERS.monarch=['M01','M05','M12','M14','M19'];\nconst SEASON_COUNT=");
  return one(src,'return fleets[stage-1];',"return stage%5===0?'monarch':fleets[stage-1];");
}
function key(n,f){return 's1/'+n+'/'+f}
function progress(data,f){
  const done=[];
  for(let n=1;n<=SEASON_COUNT;n++)if(data.rewardBook.first[key(n,f)])done.push(n);
  const limit=Math.min(SEASON_COUNT,1+(done.at(-1)||0));
  return {done,limit};
}
export function rewards(src){
  const a=src.indexOf('  const packOnly='),b=src.indexOf('  const costs=');
  if(a<0||b<a)throw Error('Check campaign grant table');
  src=src.slice(0,a)+`
  const joins={
    5:['campaign','U08','B03','A10','M02'],10:['campaign','U11','B08','A03','M07'],
    15:['campaign','U13','B14','A18','M15'],20:['campaign','U20','B20','A20','M20']
  };
  const reserved=new Set([...Object.values(starters).flat(),...Object.values(joins).flat()]);
  const packOnly=FactionRegistry.active().flatMap(f=>f.elites.filter(id=>!reserved.has(id)));
  ${key}
  ${progress}
`+src.slice(b);
  src=one(src,'const reward=n=>','const reward=(n,f=prefFaction)=>');
  src=one(src,'units:joins[n]?.slice(1)||[]','units:joins[n]?.slice(1).filter(id=>unitById(id).faction===f)||[]');
  src=one(src,'const stage=reward(value.stageId),members=[];',`if(!factions.includes(value.faction))continue;
      const stage=reward(value.stageId,value.faction),members=[];`);
  src=one(src,'book.attempts[key]={stageId:', 'book.attempts[key]={faction:value.faction,stageId:');
  const c=src.indexOf('    for(const n of data.journal'),d=src.indexOf('    const seats=');
  if(c<0||d<c)throw Error('Check campaign restore');
  src=src.slice(0,c)+`    for(const f of factions){
      for(let n=1;n<=SEASON_COUNT;n++){
        const k=key(n,f);
        if(ledger.first?.[k]!=='paid')break;
        book.first[k]='paid';
        for(const id of reward(n,f).units)addMember(data,id);
      }
    }
    data.unlocked=progress(data,faction).limit;
    data.stage=Math.min(data.stage,data.unlocked);
`+src.slice(d);
  src=one(src,"key='s1/'+n;","f=attempt.faction;\n    if(!Object.hasOwn(starters,f)||n>progress(data,f).limit)return null;\n    const grantKey=key(n,f);");
  src=one(src,'const def=reward(n),first=!Object.hasOwn(book.first,key);','const def=reward(n,f),first=!Object.hasOwn(book.first,grantKey);');
  src=one(src,'const receipt={stageId:n','const receipt={faction:f,stageId:n');
  src=one(src,"book.first[key]='paid';","book.first[grantKey]='paid';");
  src=one(src,'data.unlocked=Math.max(data.unlocked,Math.min(n+1,SEASON_COUNT));','data.unlocked=progress(data,data.faction).limit;');
  return one(src,'return {version,starters,','return {key,progress,version,starters,');
}
export function commander(src){
  src=src.replace(/(?:beta_)?corium_(profiles|session)_v15/g,'corium_trial1400_$1');
  src=one(src,'mode:state.matchMode,seasonId:',"faction:state.teams[0],mode:state.matchMode,seasonId:");
  src=one(src,'  prefFaction = faction;',`  if(prefFaction!==faction)stage=unlocked=CampaignRewards.progress(profileData,faction).limit;
  prefFaction = faction;`);
  src=one(src,"else if(k==='unlocked')data.unlocked=Math.max(data.unlocked,requested.unlocked);","else if(k==='unlocked')continue;");
  src=one(src,'    return {data,result:true};\n  });\n  const finish=',`    data.unlocked=CampaignRewards.progress(data,data.faction).limit;
    return {data,result:true};
  });
  const finish=`);
  return one(src,'unlocked=profileData.unlocked;', 'unlocked=profileData.unlocked=CampaignRewards.progress(profileData,prefFaction).limit;');
}
export function rewardUI(src){
  src=one(src,"key='s1/'+n,processed=","key=CampaignRewards.key(n,prefFaction),processed=");
  src=one(src,"first['s1/'+i]","first[CampaignRewards.key(i,prefFaction)]");
  src=one(src,'!profileData.journal.s1?.completed.includes(i)','!profileData.rewardBook.first[CampaignRewards.key(i,prefFaction)]');
  src=one(src,"const route=n?'시즌 1 · '","const route=n?fleet+' 편성으로 시즌 1 · '");
  return one(src,"if(n)actions.push(['작전 보기'", "if(n&&u.faction===prefFaction)actions.push(['작전 보기'");
}
export function expedition(src){
  src=one(src,'const done=missionLog(s.id).completed;', "const done=s.id==='s1'?CampaignRewards.progress(profileData,prefFaction).done:missionLog(s.id).completed;");
  return one(src,'r=>r.first&&r.stageId===n','r=>r.faction===prefFaction&&r.first&&r.stageId===n');
}
