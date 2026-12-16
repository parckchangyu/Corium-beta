// CORIUM v0.15 extension: browser-local profiles, recruiting, bottom command dock.
const PROFILE_DB='corium_profiles_v15', SESSION_KEY='corium_session_v15';
const progressVersion=3;
const menuDefaults=()=>({musicVolume:100,sfxVolume:100,fps:60,quality:'auto',particles:true,reduceMotion:false,vibration:false});
function cleanExpedition(data={}){
  const prefs=data.menuPrefs||{},defaults=menuDefaults(),menuPrefs={...defaults};
  for(const k of ['musicVolume','sfxVolume'])if(Number.isFinite(prefs[k]))menuPrefs[k]=Math.min(100,Math.max(0,Math.round(prefs[k])));
  for(const k of ['particles','reduceMotion','vibration'])if(typeof prefs[k]==='boolean')menuPrefs[k]=prefs[k];
  if([30,60].includes(prefs.fps))menuPrefs.fps=prefs.fps;
  if(['auto','low'].includes(prefs.quality))menuPrefs.quality=prefs.quality;
  const journal={};
  for(const [id,record] of Object.entries(data.journal||{})){
    if(!/^s[1-9][0-9]{0,3}$/.test(id)||!record||typeof record!=='object')continue;
    const clean=(v,test)=>Array.isArray(v)?[...new Set(v.filter(test))].slice(0,400):[];
    journal[id]={completed:clean(record.completed,n=>Number.isInteger(n)&&n>0&&n<=999),
      unlocked:clean(record.unlocked,k=>typeof k==='string'&&/^[a-z0-9-]{1,45}$/.test(k)),
      read:clean(record.read,k=>typeof k==='string'&&/^[a-z0-9-]{1,45}$/.test(k))};
  }
  const growth={};
  for(const [id,v] of Object.entries(data.growth||{}))if(UNITS.some(u=>u.id===id)&&v&&Number.isInteger(v.level)&&v.level>=1&&v.level<=30&&Number.isInteger(v.tier)&&v.tier>=1&&v.tier<=5)growth[id]={tier:v.tier,level:v.level};
  const old=(data.progressVersion||1)<3;
  const mapped=n=>legacyMissions[n-1];
  const bound=(n,max)=>Number.isInteger(n)?Math.max(1,Math.min(max,n)):1;
  const unlocked=old?mapped(bound(data.unlocked,10)):bound(data.unlocked,SEASON_COUNT);
  const stage=Math.min(unlocked,old?mapped(bound(data.stage,10)):bound(data.stage,SEASON_COUNT));
  if(old&&journal.s1){
    const log=journal.s1;
    log.completed=log.completed.map(mapped).filter(Boolean);
    const translate=key=>key.startsWith('mission-')?(mapped(Number(key.slice(8)))?'mission-'+mapped(Number(key.slice(8))):null):key;
    for(const list of ['unlocked','read'])log[list]=log[list].map(translate).filter(Boolean);
  }
  return {progressVersion,stage,unlocked,menuPrefs,journal,growth};
}
function missionLog(id='s1'){return profileData.journal[id]??={completed:[],unlocked:[],read:[]}}
function recordMission(stage,season='s1'){
  if(!Number.isInteger(stage)||stage<1||stage>999)return false;
  const log=missionLog(season);
  if(log.completed.includes(stage))return false;
  log.completed.push(stage);return true;
}
const SESSION_DEFAULT=()=>({...cleanExpedition(),faction:'union',deck:CampaignRewards.starters.union.slice(),stage:1,unlocked:1,sound:true,credits:350,owned:Object.fromEntries(FactionRegistry.active().map(f=>[f.id,(CampaignRewards.starters[f.id]||[]).slice()])),presets:{},rewardBook:{version:CampaignRewards.version,epoch:'original',first:{},attempts:{}},master:false});
let activeProfile=null,profileData=null,profileDb={},profileBaseline=null;
const copyData=value=>JSON.parse(JSON.stringify(value));
const sameData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function profileShape(raw={}){
  return CampaignRewards.normalize({...SESSION_DEFAULT(),...raw,...cleanExpedition(raw)});
}
/* beta-access */
// Practice seats are tab-local and never replace the campaign formation in
// the durable profile. A session draft is read only after access is granted.
const practiceSquads=new WeakMap();
function squadFields({faction,activePreset,deck,presets,stage}){
  return copyData({faction,activePreset:[1,2,3].includes(activePreset)?activePreset:1,deck,presets,stage});
}
function setPracticeSquad(enabled){
  if(profileData.master===enabled)return;
  const current=squadFields({faction:prefFaction,activePreset,deck,presets:profileData.presets,stage});
  let next=current;
  if(enabled){
    const key=PROFILE_DB+'-practice-'+activeProfile;
    practiceSquads.set(profileData,{key,normal:current});
    try{
      const draft=JSON.parse(sessionStorage.getItem(key));
      if(draft?.epoch===profileData.rewardBook.epoch&&Array.isArray(draft.squad?.deck))next=squadFields(draft.squad);
    }catch{}
  }else{
    next=practiceSquads.get(profileData)?.normal??current;
    practiceSquads.delete(profileData);
  }
  // Recheck every preset against the actual roster. This also repairs old
  // full decks containing locked seats without filling intentional vacancies.
  const valid=profileShape({...profileData,...next,master:enabled});
  Object.assign(profileData,squadFields(valid),{master:enabled});
  prefFaction=profileData.faction;activePreset=profileData.activePreset;
  deck=profileData.deck.slice();stage=profileData.stage;
}
/* /beta-access */
function receiptId(){
  return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
}
function readProfiles() {
  const value = JSON.parse(localStorage.getItem(PROFILE_DB) || '{}');
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
try { profileDb = readProfiles(); } catch {}
const sanitizeName = s => String(s || '').trim().replace(/[^\p{L}\p{N}_-]/gu,'').slice(0,18);
const profileToken = (name,pass,salt) => {
  let h = 2166136261;
  for (const c of (name + ':' + pass + ':' + salt).split('')) h = Math.imul(h ^ c.charCodeAt(0),16777619);
  return (h >>> 0).toString(16);
};
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
async function localVerifier(name, pass, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name:'PBKDF2', hash:'SHA-256', iterations:210000, salt:encoder.encode(name+'|'+salt)
  }, key, 256);
  return hex(new Uint8Array(bits));
}

const LOCAL_COMMAND = ':field-command';
let volatileStorage = false;
// Only a committed local transaction is visible in profileDb. Account
// refreshes must also wait for the final rollback of a rejected formation.
const profileWrites=new Map();
function trackProfileWrite(name,write){
  if(!write?.then)return write;
  const pending=profileWrites.get(name)??new Set();
  profileWrites.set(name,pending);
  pending.add(write);
  const clear=()=>{
    pending.delete(write);
    if(!pending.size)profileWrites.delete(name);
  };
  write.then(clear,clear);
  return write;
}
async function waitForProfileWrites(name){
  while(profileWrites.has(name))await Promise.allSettled([...profileWrites.get(name)]);
}
// IndexedDB reads and writes the account in one transaction. Web Storage is the
// synchronous boot/export mirror and the source of records from older versions.
function profileWrite(name,edit){
  const prepare=prior=>{
    const raw=prior??readProfiles()[name]?.data;
    return raw&&edit(profileShape(raw));
  };
  function publish(entry,durable=false){
    if(!entry)return false;
    const {data,result,reload}=entry;
    let db;
    try{
      db=readProfiles();
      if(!Object.hasOwn(db,name))return false;
      db[name].data=data;localStorage.setItem(PROFILE_DB,JSON.stringify(db));
    }catch{
      if(!durable)return false;
      db=profileDb;db[name].data=data;
    }
    profileDb=db;
    if(reload&&name===activeProfile){volatileStorage=false;loadProfile(name)}
    else applySaved(data,name);
    return result;
  }
  if(!globalThis.indexedDB){
    try{return publish(prepare())}catch{return false}
  }
  return trackProfileWrite(name,new Promise(resolve=>{
    const open=indexedDB.open(PROFILE_DB+'-lock',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('mutex');
    open.onerror=()=>resolve(false);
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('mutex','readwrite'),store=tx.objectStore('mutex');
      let entry;
      const request=store.get(name);
      request.onsuccess=()=>{
        try{
          entry=prepare(request.result);
          if(entry&&!entry.replay)store.put(entry.data,name);
        }catch{tx.abort()}
      };
      tx.oncomplete=()=>{db.close();resolve(publish(entry,true))};
      tx.onabort=()=>{db.close();resolve(false)};
    };
  }));
}
function applySaved(data,name){
  if(name!==activeProfile)return;
  // Keep any settings/formation edits made while waiting for the storage lock.
  for(const key of ['credits','owned','rewardBook','journal','unlocked']){
    if(sameData(profileData[key],profileBaseline[key])){
      profileData[key]=copyData(data[key]);profileBaseline[key]=copyData(data[key]);
    }
  }
  unlocked=profileData.unlocked;
}
function storeProfile(){
  if(!activeProfile||!profileData)return false;
  // A settings or stage change must not commit an unconfirmed squad.
  if(pendingSquad===profileData&&pendingSquadWrite){
    const profile=profileData;
    return pendingSquadWrite.then(()=>profileData===profile&&storeProfile());
  }
  Object.assign(profileData,{faction:prefFaction,deck:deck.slice(),stage,unlocked,sound,activePreset});
  const name=activeProfile,epoch=profileData.rewardBook.epoch,before=profileBaseline,requested=copyData(profileData);
  /* beta-access */
  const practice=practiceSquads.get(profileData),draft=practice&&squadFields(requested);
  if(practice)Object.assign(requested,practice.normal,{master:false});
  /* /beta-access */
  const keys=Object.keys(requested).filter(k=>!sameData(before[k],requested[k]));
  profileBaseline=copyData(requested);
  const write=profileWrite(name,data=>{
    if(data.rewardBook.epoch!==epoch)return {data,result:false,replay:true,reload:true};
    for(const k of keys){
      if(k==='journal'){
        for(const [season,record] of Object.entries(requested.journal)){
          const log=data.journal[season]??={completed:[],unlocked:[],read:[]};
          for(const key of ['completed','unlocked','read'])log[key]=[...new Set([...log[key],...record[key]])];
        }
      }else if(k==='presets'){
        for(const [slot,ids] of Object.entries(requested.presets))if(!sameData(before.presets?.[slot],ids))data.presets[slot]=ids;
      }else if(k==='unlocked')data.unlocked=Math.max(data.unlocked,requested.unlocked);
      else if(k!=='rewardBook')data[k]=requested[k];
    }
    return {data,result:true};
  });
  const finish=saved=>{
    /* beta-access */
    if(saved&&practice&&practiceSquads.get(profileData)===practice){
      try{sessionStorage.setItem(practice.key,JSON.stringify({epoch,squad:draft}))}catch{}
    }
    /* /beta-access */
    if(!saved&&activeProfile===name&&sameData(profileBaseline,requested))profileBaseline=before;
    return saved;
  };
  return write?.then?trackProfileWrite(name,write.then(finish,()=>finish(false))):finish(write);
}
save=storeProfile;
function replaceCurrentProfile(raw){
  const name=activeProfile;if(!name)return false;
  return profileWrite(name,()=>{
    const data=profileShape(raw);data.rewardBook.epoch=receiptId();
    return {data,result:true,reload:true};
  });
}
function resetCurrentProfile(){return replaceCurrentProfile(SESSION_DEFAULT())}
function loadProfile(name){
  activeProfile=name;
  profileData=profileShape(profileDb[name].data);
  profileBaseline=copyData(profileData);
  globalThis.CORIUM_VIEW=profileData.menuPrefs;
  document.documentElement?.classList?.toggle?.('reduceFx',profileData.menuPrefs.reduceMotion);
  prefFaction=profileData.faction;
  deck=profileData.deck.slice();
  stage = profileData.stage;
  unlocked = profileData.unlocked;
  sound = profileData.sound !== false;
  mute = !sound;
  activePreset = profileData.activePreset || 1;
  try { sessionStorage.setItem(SESSION_KEY,name); } catch {}
  if(!sameData(profileDb[name].data,profileData))storeProfile();
}
async function resumeOldProfile(name, password) {
  const db = readProfiles();
  const account = Object.hasOwn(db,name) && db[name];
  if (!account || !account.hash) return false;
  const hash = account.scheme === 'pbkdf2' ? await localVerifier(name,password,account.salt) : profileToken(name,password,account.salt);
  if (hash !== account.hash) return false;
  await storeProfile();
  profileDb = readProfiles();
  loadProfile(name);
  return true;
}
function openLocalCommand() {
  let restored;
  try { restored = sessionStorage.getItem(SESSION_KEY); } catch {}
  if (restored && Object.hasOwn(profileDb,restored)) return loadProfile(restored);
  if (!Object.hasOwn(profileDb,LOCAL_COMMAND)) {
    const previous = previousProgress();
    const inherit = previous && !Object.values(profileDb).some(entry=>entry?.inheritedBuild);
    profileDb[LOCAL_COMMAND] = {data:inherit ? inheritProgress(SESSION_DEFAULT(),previous) : SESSION_DEFAULT()};
    if (inherit) profileDb[LOCAL_COMMAND].inheritedBuild = previous.version;
    try { localStorage.setItem(PROFILE_DB,JSON.stringify(profileDb)); } catch { volatileStorage=true; }
  }
  loadProfile(LOCAL_COMMAND);
}
let activePreset = 1;
let pendingSquad=null,pendingSquadWrite=null;
function presetDeck(faction, slot) {
  if (faction === prefFaction && slot === activePreset) return deck;
  const stored = profileData.presets[faction + '|' + slot];
  if (Array.isArray(stored)) return stored.slice(0,DECK_SIZE);
  if (slot === 1) return starterDeck(faction);
  return null;
}
function usableRoster(faction){
  /* beta-access */ if(profileData.master)return FactionRegistry.roster(faction).map(u=>u.id); /* /beta-access */
  return profileData.owned[faction]||[];
}
function stageLimit(){
  /* beta-access */ if(profileData.master)return SECTORS.reduce((sum,s)=>sum+s.stages.length,0); /* /beta-access */
  return unlocked;
}
function starterDeck(faction) {
  return (CampaignRewards.starters[faction]||[]).slice();
}
function selectPreset(slot, faction = prefFaction) {
  if(pendingSquad===profileData)return false;
  if (faction === prefFaction && slot === activePreset) return true;
  const profile=profileData;
  const prior={faction:prefFaction,activePreset,deck,stage,presets:copyData(profile.presets)};
  const nextDeck = presetDeck(faction, slot) ?? starterDeck(faction);
  // Older profiles may hold the current formation only in the active deck.
  profileData.presets[prefFaction + '|' + activePreset] = deck.slice();
  prefFaction = faction;
  activePreset = slot;
  deck = nextDeck.slice(0,DECK_SIZE);
  const result=commitSquadEdit(deck,storeProfile,()=>{
    prefFaction=prior.faction;activePreset=prior.activePreset;deck=prior.deck;stage=prior.stage;
    Object.assign(profile,prior,{deck:deck.slice()});
  });
  const finish=ok=>{
    if(profileData===profile){
      renderMenu();
      if(!ok)rejectAction('스쿼드를 변경하지 못했습니다\n이전 편성으로 돌아갑니다');
    }
    return ok;
  };
  if(result?.then){renderMenu();return result.then(finish)}
  return finish(result);
}
function changeFaction(faction) { return selectPreset(1, faction); }
function savePreset(){profileData.presets[prefFaction+'|'+activePreset]=deck.slice();return storeProfile()}
function commitSquadEdit(next,saveEdit,rollback){
  if(pendingSquad===profileData)return false;
  const profile=profileData,before=profileBaseline;
  pendingSquad=profile;pendingSquadWrite=null;
  deck=next;
  const finish=ok=>{
    if(pendingSquad===profile){pendingSquad=null;pendingSquadWrite=null}
    // A reload, account change or mode switch may have installed a new deck
    // while the storage lock was pending. Never revert that newer formation.
    if(!ok&&profileData===profile&&deck===next)rollback();
    return ok;
  };
  try{
    const saved=saveEdit();
    if(!saved?.then)return finish(saved);
    pendingSquadWrite=trackProfileWrite(activeProfile,saved.then(finish,()=>finish(false)));
    return pendingSquadWrite;
  }catch{
    if(profileData===profile)profileBaseline=before;
    return finish(false);
  }
}
function commitManualSquad(next){
  const profile=profileData,key=prefFaction+'|'+activePreset,previous=deck,stored=profile.presets[key];
  return commitSquadEdit(next,savePreset,()=>{
    deck=previous;
    profile.deck=previous.slice();
    if(stored)profile.presets[key]=stored;
    else delete profile.presets[key];
  });
}
function selectSquadCaptain(id){
  const seat=deck.indexOf(id);
  if(seat<1||!usableRoster(prefFaction).includes(id))return false;
  const next=deck.slice();
  [next[0],next[seat]]=[next[seat],next[0]];
  return commitManualSquad(next);
}
async function pickFighter(id){
  if(pendingSquad===profileData)return;
  const aboard=deck.includes(id);
  if(!aboard&&!usableRoster(prefFaction).includes(id))return toast('보유하지 않은 엘리트입니다');
  if(!aboard&&deck.length>=DECK_SIZE)return rejectAction(`탑승 ${DECK_SIZE}명 제한`);
  const saved=await commitManualSquad(aboard?deck.filter(x=>x!==id):[...deck,id]);renderMenu(true);
  if(!saved){rejectAction('편성을 이 기기에 저장할 수 없습니다');return}
  const slot=pane.querySelector('[data-pick="'+id+'"]');
  Feedback.enter(slot?.closest('.crewTile'));uiSound('formation');
  slot?.focus({preventScroll:true});
}
// Only released factions enter recruitment. An optional recruitment flag excludes a released display-only package.
const Supply={
  duplicateCredit:40,
  pools(){
    const factions=FactionRegistry.active().filter(f=>f.recruitable!==false);
    const recruitable=f=>FactionRegistry.roster(f.id).filter(u=>['either','pack'].includes(CampaignRewards.policy.get(u.id)?.kind));
    const units=factions.flatMap(recruitable);
    return [
      {id:'mixed',name:'혼합 보급',unitCost:80,units,art:factions.flatMap(f=>recruitable(f).slice(0,1).map(u=>u.id))},
      ...factions.map(f=>({id:f.id,name:f.n+' '+f.obj,unitCost:120,units:recruitable(f),art:recruitable(f).slice(0,1).map(u=>u.id)}))
    ].filter(pool=>pool.units.length);
  }
};
let supplyPending=false;
function economicChange(name,epoch,change,attemptId){
  return profileWrite(name,data=>{
    if(data.rewardBook.epoch!==epoch)return {data,result:false,replay:true};
    if(attemptId&&Object.hasOwn(data.rewardBook.attempts,attemptId)){
      const stored=data.rewardBook.attempts[attemptId];
      return {data,result:CampaignRewards.readReceipt?.(stored)??stored,replay:true};
    }
    const result=change(data);
    return {data,result,replay:!result};
  });
}
function drawPack(data,pool,quantity,practice=false){
  if(![1,10].includes(quantity)||!pool?.units.length)return null;
  const total=pool.unitCost*quantity;
  if(!practice&&data.credits<total)return null;
  if(!practice)data.credits-=total;
  const results=[];
  for(let n=0;n<quantity;n++){
    const u=pool.units[Math.floor(Math.random()*pool.units.length)],ids=data.owned[u.faction];
    const duplicate=ids.includes(u.id),refund=duplicate&&!practice?Supply.duplicateCredit:0;
    if(!duplicate)ids.push(u.id);
    data.credits+=refund;results.push({id:u.id,duplicate,refund});
  }
  return results;
}
async function packOffer(faction,quantity=1){
  if(supplyPending||!activeProfile||![1,10].includes(quantity)||document.getElementById('recruitOverlay')?.classList?.contains?.('open'))return;
  const pool=Supply.pools().find(p=>p.id===faction);if(!pool)return;
  const total=pool.unitCost*quantity,name=activeProfile;
  let practice=false;
  /* beta-access */ practice=!!profileData.master; /* /beta-access */
  supplyPending=true;
  const results=practice?drawPack(copyData(profileData),pool,quantity,true):
    await economicChange(name,profileData.rewardBook.epoch,data=>drawPack(data,pool,quantity));
  if(!results||name!==activeProfile){supplyPending=false;return rejectAction('잔액과 저장 상태를 확인하세요')}
  if(typeof updateCreditReadout==='function')updateCreditReadout();
  const offer=document.querySelector(`[data-pack="${faction}"][data-count="${quantity}"]`);
  supplyPending=true;uiSound('purchase');Feedback.confirm(offer);
  if(!practice)Feedback.delta($('creditReadout').parentElement,-total,'◇');
  setTimeout(()=>{
    supplyPending=false;
    if(menu==='shop'&&offer?.isConnected)showReveal(results,0);
  },Feedback.reduced()?0:175);
}
function canLaunch(){return pendingSquad!==profileData&&deck.length===DECK_SIZE&&new Set(deck).size===DECK_SIZE&&deck.every(id=>unitById(id)?.faction===prefFaction&&usableRoster(prefFaction).includes(id))}
const startBase=start;
start=function(scenario={}){
  if(!canLaunch())return toast(`동일 세력 보유 엘리트 ${DECK_SIZE}명을 편성하세요`);
  const previous=state;
  storeProfile();startBase(scenario);
  if(!state||state===previous)return;
  let practice=false;
  /* beta-access */ practice=!!profileData.master; /* /beta-access */
  state.attempt=Object.freeze({id:receiptId(),profile:activeProfile,epoch:profileData.rewardBook.epoch,
    mode:state.matchMode,seasonId:'s1',stageId:state.stageId,version:CampaignRewards.version,
    test:practice||!!(scenario.test||scenario.tacticalStudy||scenario.openingFunds||scenario.economy)||scenario.mode!=='campaign'||state.stageId>unlocked});
};
const pendingKey=()=>PROFILE_DB+'-pending-'+activeProfile;
function cachePending(attempt,remove=false){
  const key=PROFILE_DB+'-pending-'+attempt.profile;
  try{
    const pending=JSON.parse(sessionStorage.getItem(key)||'{}');
    if(remove)delete pending[attempt.id];else pending[attempt.id]=attempt;
    sessionStorage.setItem(key,JSON.stringify(pending));
  }catch{}
}
function payAttempt(attempt){
  return economicChange(attempt.profile,attempt.epoch,data=>CampaignRewards.settle(data,attempt),attempt.id);
}
async function settleMatch(match){
  const attempt=match.attempt;
  if(match.winner!==0||!(match.carrierHP.some(hp=>hp<=0)||match.corium.some(ore=>ore>=CFG.goal)||match.round>=CFG.roundLimit)||!attempt||attempt.test||attempt.mode!=='campaign'||match.settling||match.receipt)return;
  match.settling=true;cachePending(attempt);
  try{
    const receipt=await payAttempt(attempt);
    if(receipt){match.receipt=receipt;cachePending(attempt,true)}
    match.rewardFailed=!receipt;
  }finally{match.settling=false}
  if(state===match&&menu==='result')renderMenu();
}
const endBase=end;
end=function(){endBase();return settleMatch(state)};

openLocalCommand();
if(globalThis.indexedDB)storeProfile();
async function recoverSettlements(){
  let entries;
  try{entries=Object.values(JSON.parse(sessionStorage.getItem(pendingKey())||'{}'))}catch{return}
  for(const attempt of entries){
    if(attempt.profile!==activeProfile||attempt.epoch!==profileData.rewardBook.epoch){cachePending(attempt,true);continue}
    if(await payAttempt(attempt))cachePending(attempt,true);
  }
}
recoverSettlements();
