// CORIUM v0.15 extension: browser-local profiles, recruiting, bottom command dock.
const PROFILE_DB='beta_corium_profiles_v15', SESSION_KEY='beta_corium_session_v15';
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
const SESSION_DEFAULT=()=>({...cleanExpedition(),faction:'union',deck:UNITS.filter(u=>u.faction==='union').slice(0,DECK_SIZE).map(u=>u.id),stage:1,unlocked:1,sound:true,credits:350,owned:Object.fromEntries(FactionRegistry.active().map(p=>p.id).map(f=>[f,UNITS.filter(u=>u.faction===f).slice(0,8).map(u=>u.id)])),presets:{},master:false});
let activeProfile=null,profileData=null,profileDb={};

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
function storeProfile() {
  if (!activeProfile || !profileData) return false;
  Object.assign(profileData, {faction:prefFaction, deck:deck.slice(), stage, unlocked, sound, activePreset});
  try {
    const db = volatileStorage ? profileDb : readProfiles();
    if (!Object.hasOwn(db,activeProfile)) return false;
    db[activeProfile].data = profileData;
    profileDb = db;
    if (!volatileStorage) localStorage.setItem(PROFILE_DB,JSON.stringify(db));
    return !volatileStorage;
  } catch { volatileStorage = true; toast('저장 공간에 접근할 수 없어 이번 세션에서만 진행됩니다'); return false; }
}
save = storeProfile;
function resetCurrentProfile(){
  if(!activeProfile)return false;
  try{
    const db=readProfiles();
    if(!Object.hasOwn(db,activeProfile))return false;
    // Replace only gameplay data. Preserve the selected legacy account and its verifier.
    db[activeProfile].data=SESSION_DEFAULT();
    localStorage.setItem(PROFILE_DB,JSON.stringify(db));
    profileDb=db;volatileStorage=false;loadProfile(activeProfile);
    return true;
  }catch{return false}
}
function loadProfile(name) {
  const base = SESSION_DEFAULT();
  activeProfile = name;
  profileData = {...base,...profileDb[name].data,...cleanExpedition(profileDb[name].data)};
  globalThis.CORIUM_VIEW=profileData.menuPrefs;
  document.documentElement?.classList?.toggle?.('reduceFx',profileData.menuPrefs.reduceMotion);
  profileData.owned = {...base.owned,...profileData.owned};
  profileData.presets = {...profileData.presets};
  prefFaction = profileData.faction;
  deck = (Array.isArray(profileData.deck)?profileData.deck:starterDeck(prefFaction)).slice(0,DECK_SIZE);
  profileData.deck=deck.slice();
  for(const [key,ids] of Object.entries(profileData.presets)){
    if(Array.isArray(ids))profileData.presets[key]=ids.slice(0,DECK_SIZE);
  }
  stage = profileData.stage;
  unlocked = profileData.unlocked;
  sound = profileData.sound !== false;
  mute = !sound;
  activePreset = profileData.activePreset || 1;
  try { sessionStorage.setItem(SESSION_KEY,name); } catch {}
}
async function resumeOldProfile(name, password) {
  const db = readProfiles();
  const account = Object.hasOwn(db,name) && db[name];
  if (!account || !account.hash) return false;
  const hash = account.scheme === 'pbkdf2' ? await localVerifier(name,password,account.salt) : profileToken(name,password,account.salt);
  if (hash !== account.hash) return false;
  storeProfile();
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
  return usableRoster(faction).slice(0, DECK_SIZE);
}
function selectPreset(slot, faction = prefFaction) {
  if (faction === prefFaction && slot === activePreset) return;
  const nextDeck = presetDeck(faction, slot) ?? starterDeck(faction);
  // Older profiles may hold the current formation only in the active deck.
  profileData.presets[prefFaction + '|' + activePreset] = deck.slice();
  prefFaction = faction;
  activePreset = slot;
  deck = nextDeck.slice(0,DECK_SIZE);
  storeProfile();
  renderMenu();
}
function changeFaction(faction) { selectPreset(1, faction); }
function savePreset(){profileData.presets[prefFaction+'|'+activePreset]=deck.slice();return storeProfile()}
function pickFighter(id){let u=unitById(id),owned=usableRoster(u.faction);if(!owned.includes(id))return toast('보유하지 않은 엘리트입니다');if(deck.includes(id))deck=deck.filter(x=>x!==id);else if(deck.length<DECK_SIZE)deck.push(id);else return rejectAction(`탑승 ${DECK_SIZE}명 제한`);const saved=savePreset();renderMenu(true);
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
    const units=factions.flatMap(f=>FactionRegistry.roster(f.id));
    return [
      {id:'mixed',name:'혼합 보급',unitCost:80,units,art:factions.map(f=>f.elites[0])},
      ...factions.map(f=>({id:f.id,name:f.n+' '+f.obj,unitCost:120,units:FactionRegistry.roster(f.id),art:[f.elites[0]]}))
    ].filter(pool=>pool.units.length);
  }
};
let supplyPending=false;
function packOffer(faction,quantity=1){
  if(supplyPending||!activeProfile||![1,10].includes(quantity)||document.getElementById('recruitOverlay')?.classList?.contains?.('open'))return;
  const pool=Supply.pools().find(p=>p.id===faction);
  if(!pool)return;
  const credits=profileData.credits||0,total=pool.unitCost*quantity;
  if(!profileData.master&&credits<total)return rejectAction('보급 크레딧이 부족합니다');
  const ownedBefore=JSON.parse(JSON.stringify(profileData.owned));
  if(!profileData.master)profileData.credits-=total;
  const results=[];
  for(let i=0;i<quantity;i++){
    const u=pool.units[Math.floor(Math.random()*pool.units.length)],owned=profileData.owned[u.faction]??=[];
    const duplicate=usableRoster(u.faction).includes(u.id);
    let refund=0;
    if(!duplicate)owned.push(u.id);
    else if(!profileData.master){refund=Supply.duplicateCredit;profileData.credits+=refund}
    results.push({id:u.id,duplicate,refund});
  }
  if(!storeProfile()){
    profileData.credits=credits;profileData.owned=ownedBefore;
    return rejectAction('기록을 저장할 수 없어 모집을 취소했습니다');
  }
  if(typeof updateCreditReadout==='function')updateCreditReadout();
  const offer=document.querySelector(`[data-pack="${faction}"][data-count="${quantity}"]`);
  supplyPending=true;uiSound('purchase');Feedback.confirm(offer);
  if(!profileData.master)Feedback.delta($('creditReadout').parentElement,-total,'◇');
  setTimeout(()=>{
    supplyPending=false;
    if(menu==='shop'&&offer?.isConnected)showReveal(results,0);
  },Feedback.reduced()?0:175);
}
function canLaunch(){return deck.length===DECK_SIZE&&new Set(deck).size===DECK_SIZE&&deck.every(id=>unitById(id)?.faction===prefFaction&&usableRoster(prefFaction).includes(id))}
const startBase=start;
start=function(scenario){if(!canLaunch())return toast(`동일 세력 보유 엘리트 ${DECK_SIZE}명을 편성하세요`);storeProfile();startBase(scenario)};
const endBase=end;
end=function(){let prev=state?.winner;endBase();if(prev===null&&state?.winner===0&&state.matchMode!=='duel'&&activeProfile){const campaign=typeof Expedition==='undefined'?null:Expedition.season();const first=recordMission(stage,campaign?.id);if(campaign)Expedition.rememberRecords(campaign);profileData.credits=(profileData.credits||0)+150;const saved=storeProfile();if(menu==='result'){renderMenu();if(first&&saved)toast('아카이브에 작전 기록이 추가됐습니다')}else state.archiveRecorded=first&&saved}};

openLocalCommand();
