// The v0.13 roster used ten prototype portraits per faction. Keep their slot
// order when converting a saved formation to the expanded Territos roster.
const legacyRoles = ['tank', 'assault', 'scout', 'sniper', 'guard', 'hunter', 'ranger', 'breacher', 'sentinel', 'assassin'];
const factionsByLegacyId = {union: 'union', blackcomet: 'black_comet', astra: 'astra'};

function previousProgress() {
  try {
    for (const [version, key] of [[14, 'beta_corium_v14'], [13, 'beta_corium-profile-v1']]) {
      const data = JSON.parse(localStorage.getItem(key) || 'null');
      if (data && Array.isArray(data.deck)) return {version, data};
    }
  } catch {}
  return null;
}

function inheritProgress(target, previous) {
  const old = previous.data;
  const oldRoster = previous.version === 13;
  const clampStage = n => Math.min(10, Math.max(1, Number.isInteger(n) ? n : 1));
  function currentId(id) {
    if (!oldRoster || typeof id !== 'string') return id;
    const faction = id.startsWith('bc_') ? 'black_comet' : id.startsWith('as_') ? 'astra' : 'union';
    const slot = legacyRoles.indexOf(id.replace(/^(bc_|as_)/, ''));
    return UNITS.filter(unit => unit.faction === faction)[slot]?.id;
  }
  const mappedDeck = ids => [...new Set((Array.isArray(ids) ? ids : []).map(currentId))].filter(id => unitById(id));
  const remember = id => {
    const pool = target.owned[unitById(id).faction];
    if (!pool.includes(id)) pool.push(id);
  };
  const oldFaction = oldRoster ? factionsByLegacyId[old.faction] : old.faction;
  target.faction = Object.hasOwn(target.owned, oldFaction) ? oldFaction : 'union';
  if (oldRoster) {
    mappedDeck(old.owned).forEach(remember);
    if (Number.isSafeInteger(old.credits) && old.credits >= 0) target.credits = old.credits;
    for (const preset of Array.isArray(old.presets) ? old.presets : []) {
      const faction = factionsByLegacyId[preset?.faction];
      const slot = [1, 2].find(n => preset?.id === preset?.faction + '-' + n);
      if (!faction || !slot) continue;
      const ids = mappedDeck(preset.deck).filter(id => target.owned[faction].includes(id)).slice(0,DECK_SIZE);
      target.presets[faction + '|' + slot] = ids;
      if (old.activePresetId === preset.id) target.activePreset = slot;
    }
    const cleared = Array.isArray(old.campaign?.cleared) ? old.campaign.cleared : [];
    target.journal.s1={completed:[...new Set(cleared.filter(n=>Number.isInteger(n)&&n>=1&&n<=10))],unlocked:[],read:[]};
    while (target.unlocked < 10 && cleared.includes(target.unlocked)) target.unlocked++;
    target.stage = Math.min(target.unlocked, clampStage(old.campaign?.selectedStage));
  } else {
    target.unlocked = clampStage(old.unlocked);
    target.stage = Math.min(target.unlocked, clampStage(old.stage));
    target.sound = old.sound !== false;
  }
  const previousDeck=mappedDeck(old.deck).filter(id=>unitById(id).faction===target.faction);
  previousDeck.forEach(remember);
  target.deck=previousDeck.slice(0,DECK_SIZE);
  target.presets[target.faction + '|' + (target.activePreset || 1)] = target.deck.slice();
  target.progressVersion=1;
  return target;
}
