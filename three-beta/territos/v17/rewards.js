// Season 1 acquisition policy. Join rows define both the account reward and each elite's route.
const CampaignRewards=(()=>{
  const version=1;
  const starters=SQUAD_STARTERS;
  const packOnly=['U02','U03','U05','U07','U09','U18','U19','B02','B05','B07','B09','B10','B16','B19','A04','A05','A08','A09','A14','A15','A19'];
  const joins={
    2:['either','U16','B04','A02'],5:['campaign','U08','B03','A10'],
    7:['either','U04','B18','A06'],10:['campaign','U11','B08','A03'],
    12:['either','U14','B13','A13'],15:['campaign','U13','B14','A18'],
    17:['either','U12','B11','A12'],20:['campaign','U20','B20','A20']
  };
  const costs=[[40,20],[50,20],[60,20],[70,20],[100,30],[50,25],[60,25],[70,25],[80,25],[120,40],
    [60,30],[70,30],[80,30],[90,30],[140,50],[70,35],[80,35],[90,35],[100,35],[160,60]];
  const policy=new Map();
  for(const id of Object.values(starters).flat())policy.set(id,{kind:'starter'});
  for(const id of packOnly)policy.set(id,{kind:'pack'});
  for(const [n,[kind,...ids]] of Object.entries(joins))for(const id of ids)policy.set(id,{kind,stage:Number(n)});
  const eventKey=(n,id)=>'join-'+n+'-'+id.toLowerCase();
  const reward=n=>({first:costs[n-1][0],repeat:costs[n-1][1],units:joins[n]?.slice(1)||[]});
  const substitute=120;
  function addMember(data,id){
    const ids=data.owned[unitById(id).faction];
    if(ids.includes(id))return false;
    ids.push(id);return true;
  }
  function openRecords(data,n,members){
    const log=data.journal.s1??={completed:[],unlocked:[],read:[]};
    if(!log.completed.includes(n))log.completed.push(n);
    const keys=['intro','chapter-'+Math.ceil(n/5),'mission-'+n,...members.map(m=>eventKey(n,m.id))];
    if(n===20)keys.push('epilogue');
    for(const key of keys)if(!log.unlocked.includes(key))log.unlocked.push(key);
  }
  function normalize(data){
    const factions=FactionRegistry.active().map(f=>f.id);
    const clean=(ids,f)=>[...new Set(Array.isArray(ids)?ids:[])].filter(id=>unitById(id)?.faction===f);
    const faction=factions.includes(data.faction)?data.faction:factions[0];
    data.faction=faction;
    data.owned=Object.fromEntries(factions.map(f=>[f,[...new Set([...clean(data.owned?.[f],f),...(starters[f]||[])])]]));
    const ledger=data.rewardBook||{};
    data.rewardBook={version,epoch:typeof ledger.epoch==='string'?ledger.epoch:'original',first:{},attempts:{}};
    const book=data.rewardBook;
    for(const [key,value] of Object.entries(ledger.attempts||{})){
      if(!/^[a-zA-Z0-9-]{1,100}$/.test(key)||!value||!costs[value.stageId-1]||!Number.isInteger(value.stageId))continue;
      const stage=reward(value.stageId),members=[];
      for(const id of stage.units){
        const row=Array.isArray(value.members)&&value.members.find(m=>m?.id===id);
        if(row&&['joined','substitute','record'].includes(row.status))members.push({id,status:row.status});
      }
      const first=value.first===true,base=first?stage.first:stage.repeat;
      const extra=first?members.filter(m=>m.status==='substitute'&&policy.get(m.id).kind==='either').length*substitute:0;
      book.attempts[key]={stageId:value.stageId,first,base,extra,total:base+extra,members:first?members:[]};
    }
    for(const n of data.journal?.s1?.completed||[]){
      if(!Number.isInteger(n)||!costs[n-1])continue;
      const key='s1/'+n;
      book.first[key]=ledger.first?.[key]==='paid'?'paid':'legacy';
      const members=reward(n).units.map(id=>({id}));members.forEach(m=>addMember(data,m.id));
      openRecords(data,n,members);
    }
    const seats=(ids,f)=>{
      const valid=clean(ids,f).filter(id=>data.owned[f].includes(id)||data.master);
      if(Array.isArray(ids)&&ids.length>=DECK_SIZE&&valid.length<DECK_SIZE)
        for(const id of starters[f]||[])if(!valid.includes(id))valid.push(id);
      return valid.slice(0,DECK_SIZE);
    };
    data.deck=seats(data.deck??starters[faction],faction);
    const presets={};
    for(const f of factions)for(const slot of [1,2,3]){
      const k=f+'|'+slot;if(Array.isArray(data.presets?.[k]))presets[k]=seats(data.presets[k],f);
    }
    data.presets=presets;
    data.credits=Number.isSafeInteger(data.credits)&&data.credits>=0?data.credits:350;
    return data;
  }
  function settle(data,attempt){
    if(!attempt||attempt.mode!=='campaign'||attempt.test||attempt.seasonId!=='s1'||attempt.version!==version||
      attempt.epoch!==data.rewardBook.epoch||!Number.isInteger(attempt.stageId)||!costs[attempt.stageId-1])return null;
    const book=data.rewardBook,id=attempt.id,n=attempt.stageId,key='s1/'+n;
    if(Object.hasOwn(book.attempts,id))return book.attempts[id];
    const def=reward(n),first=!Object.hasOwn(book.first,key);
    const members=first?def.units.map(id=>({id,status:addMember(data,id)?'joined':policy.get(id).kind==='either'?'substitute':'record'})):[];
    const base=first?def.first:def.repeat,extra=members.filter(m=>m.status==='substitute').length*substitute;
    const receipt={stageId:n,first,base,extra,total:base+extra,members};
    data.credits+=receipt.total;
    if(first){book.first[key]='paid';openRecords(data,n,members)}
    data.unlocked=Math.max(data.unlocked,Math.min(n+1,SEASON_COUNT));
    book.attempts[id]=receipt;return receipt;
  }
  return {version,starters,policy,reward,substitute,eventKey,normalize,settle};
})();
