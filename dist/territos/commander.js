// CORIUM v0.15 extension: browser-local profiles, recruiting, bottom command dock.
const PROFILE_DB='corium_profiles_v15', SESSION_KEY='corium_session_v15';
const SESSION_DEFAULT=()=>({faction:'union',deck:UNITS.filter(u=>u.faction==='union').slice(0,8).map(u=>u.id),stage:1,unlocked:1,sound:true,credits:350,owned:Object.fromEntries(FactionRegistry.active().map(p=>p.id).map(f=>[f,UNITS.filter(u=>u.faction===f).slice(0,8).map(u=>u.id)])),presets:{},master:false});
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
  if (!activeProfile || !profileData) return;
  Object.assign(profileData, {faction:prefFaction, deck:deck.slice(), stage, unlocked, sound, activePreset});
  try {
    const db = volatileStorage ? profileDb : readProfiles();
    if (!Object.hasOwn(db,activeProfile)) return;
    db[activeProfile].data = profileData;
    profileDb = db;
    if (!volatileStorage) localStorage.setItem(PROFILE_DB,JSON.stringify(db));
  } catch { volatileStorage = true; toast('저장 공간에 접근할 수 없어 이번 세션에서만 진행됩니다.'); }
}
save = storeProfile;
function loadProfile(name) {
  const base = SESSION_DEFAULT();
  activeProfile = name;
  profileData = {...base,...profileDb[name].data};
  profileData.owned = {...base.owned,...profileData.owned};
  profileData.presets = {...profileData.presets};
  prefFaction = profileData.faction;
  deck = profileData.deck.slice();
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
  if (Array.isArray(stored)) return stored;
  if (slot === 1) return starterDeck(faction);
  return null;
}
function starterDeck(faction) {
  return profileData.owned[faction].slice(0, 8);
}
function selectPreset(slot, faction = prefFaction) {
  if (faction === prefFaction && slot === activePreset) return;
  const nextDeck = presetDeck(faction, slot) ?? starterDeck(faction);
  // Older profiles may hold the current formation only in the active deck.
  profileData.presets[prefFaction + '|' + activePreset] = deck.slice();
  prefFaction = faction;
  activePreset = slot;
  deck = nextDeck.slice();
  storeProfile();
  renderMenu();
}
function changeFaction(faction) { selectPreset(1, faction); }
function savePreset(){profileData.presets[prefFaction+'|'+activePreset]=deck.slice();storeProfile()}
function pickFighter(id){let u=unitById(id),owned=profileData.owned?.[u.faction]||[];if(!owned.includes(id))return toast('보유하지 않은 엘리트입니다.');if(deck.includes(id))deck=deck.filter(x=>x!==id);else if(deck.length<8)deck.push(id);else return rejectAction('탑승 8명 제한');savePreset();renderMenu()}
function packOffer(faction,quantity=1){if(!activeProfile)return;let per=faction==='mixed'?80:120,total=per*quantity;let credits=profileData.credits||0;if(!profileData.master&&credits<total){rejectAction('보급 크레딧이 부족해');return}if(!profileData.master)profileData.credits-=total;let pool=faction==='mixed'?FactionRegistry.active().flatMap(p=>FactionRegistry.roster(p.id)):FactionRegistry.roster(faction);let results=[];for(let i=0;i<quantity;i++){let u=pool[Math.floor(Math.random()*pool.length)];let arr=profileData.owned[u.faction]||[];let duplicate=arr.includes(u.id);if(!duplicate)arr.push(u.id);else if(!profileData.master)profileData.credits+=40;profileData.owned[u.faction]=arr;results.push({id:u.id,duplicate})}storeProfile();showReveal(results,0);uiSound('confirm')}
function canLaunch(){return deck.length===8&&new Set(deck).size===8&&deck.every(id=>unitById(id)?.faction===prefFaction&&(profileData.owned[prefFaction]||[]).includes(id))}
const startBase=start;
start=function(scenario){if(!canLaunch())return toast('동일 세력 보유 엘리트 8명을 편성해야 출전 가능');storeProfile();startBase(scenario)};
const endBase=end;
end=function(){let prev=state?.winner;endBase();if(prev===null&&state?.winner===0&&activeProfile){profileData.credits=(profileData.credits||0)+150;storeProfile();renderMenu()}};

openLocalCommand();
