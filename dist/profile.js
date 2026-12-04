import { CAPTAINS, FACTIONS, factionCaptains } from './catalog.js';

export const META = Object.freeze({
  deckSize: 8, startingCredits: 300, drawCost: 80, duplicateRefund: 40,
  winReward: 150, currencyName: '보급 크레딧',
});

export const PACKS = Object.freeze([
  { id: 'mixed', name: '혼합 모집 팩', faction: null, cost: META.drawCost, description: '세 진영 캡틴 30명 중 1명. 캡틴별 확률 1/30.' },
  ...FACTIONS.map(({ id, name }) => ({
    id, name: name + ' 모집 팩', faction: id, cost: 120,
    description: name + ' 캡틴 10명 중 1명. 캡틴별 확률 1/10.',
  })),
]);

const storageKey = 'corium-profile-v1';
const catalog = new Map(CAPTAINS.map(captain => [captain.id, captain]));
const starters = faction => factionCaptains(faction).slice(0, META.deckSize).map(captain => captain.id);
const validAmount = value => Number.isSafeInteger(value) && value >= 0;
const validMatch = id => typeof id === 'string' && id.trim().length > 0;
const validStage = id => Number.isInteger(id) && id >= 1 && id <= 10;
const stageUnlocked = (id, cleared) => validStage(id) && (id === 1 || cleared.includes(id - 1));
const presetName = name => typeof name === 'string' ? Array.from(name.trim()).slice(0, 24).join('') : '';

function checkDeck(ids, faction, owned, requireFull) {
  let reason = '';
  if (!FACTIONS.some(entry => entry.id === faction)) reason = '진영을 선택하세요.';
  else if (!Array.isArray(ids) || ids.length > META.deckSize) reason = '덱에는 최대 8명을 편성할 수 있습니다.';
  else if (new Set(ids).size !== ids.length) reason = '같은 캡틴을 두 번 편성할 수 없습니다.';
  else if (Array.from(ids).some(id => !catalog.has(id) || !owned.includes(id))) reason = '보유한 캡틴만 편성할 수 있습니다.';
  else if (ids.some(id => catalog.get(id).faction !== faction)) reason = '선택한 프리셋과 같은 진영의 캡틴만 편성할 수 있습니다.';
  else if (requireFull && ids.length !== META.deckSize) reason = '출격하려면 캡틴 8명이 필요합니다. 현재 ' + ids.length + '/8명.';
  return { ok: !reason, reason, faction };
}

function restore(raw) {
  const saved = raw?.version === 1 || raw?.version === 2 ? raw : {};
  const savedOwned = Array.isArray(saved.owned) ? saved.owned.filter(id => catalog.has(id)) : [];
  const owned = [...new Set([...FACTIONS.flatMap(({ id }) => starters(id)), ...savedOwned])];
  const claimedMatches = Array.isArray(saved.claimedMatches) ? [...new Set(saved.claimedMatches.filter(validMatch))] : [];
  const savedPresets = saved.version === 2 && Array.isArray(saved.presets) ? saved.presets : [];
  const presets = FACTIONS.flatMap(({ id: faction, name }) => [1, 2].map(slot => {
    const id = faction + '-' + slot;
    const previous = savedPresets.find(entry => entry?.id === id);
    let deck = slot === 1 ? starters(faction) : [];
    if (previous) {
      deck = checkDeck(previous.deck, faction, owned, false).ok ? [...previous.deck] : [];
    } else if (saved.version === 1 && id === 'union-1' && checkDeck(saved.deck, faction, owned, true).ok) {
      deck = [...saved.deck];
    }
    return { id, name: presetName(previous?.name) || name + ' ' + slot, faction, deck };
  }));
  const active = presets.find(entry => entry.id === saved.activePresetId) || presets[0];
  const cleared = [];
  const campaign = saved.version === 2 ? saved.campaign : null;
  if (Array.isArray(campaign?.cleared)) {
    for (let id = 1; validStage(id) && campaign.cleared.includes(id); id++) cleared.push(id);
  }
  const selectedStage = stageUnlocked(campaign?.selectedStage, cleared) ? campaign.selectedStage : 1;
  return {
    version: 2, credits: validAmount(saved.credits) ? saved.credits : META.startingCredits,
    owned, deck: [...active.deck], faction: active.faction, presets, activePresetId: active.id,
    wins: validAmount(saved.wins) ? Math.max(saved.wins, claimedMatches.length) : claimedMatches.length,
    claimedMatches, campaign: { cleared, selectedStage },
  };
}

export class ProfileStore {
  constructor({ storage, random = Math.random } = {}) {
    this.random = random;
    this.master = false;
    this.storageError = false;
    this.state = restore(null);
    this.pendingSave = false;
    try {
      this.storage = storage === undefined ? globalThis.localStorage : storage;
      this.refresh();
    } catch {
      this.storageError = true;
    }
  }

  refresh() {
    if (this.pendingSave) return;
    try {
      const raw = this.storage.getItem(storageKey);
      this.storageError = false;
      if (raw !== null) {
        const saved = JSON.parse(raw);
        this.state = restore(saved);
        if (saved?.version === 1) this.save();
      }
    } catch {
      this.storageError = true;
    }
  }

  save() {
    try {
      this.storage.setItem(storageKey, JSON.stringify(this.state));
      this.pendingSave = false;
      this.storageError = false;
    } catch {
      this.pendingSave = true;
      this.storageError = true;
    }
  }

  snapshot() {
    const { owned, deck, claimedMatches, presets, campaign } = this.state;
    return {
      ...this.state, owned: [...owned], deck: [...deck], claimedMatches: [...claimedMatches],
      presets: presets.map(preset => ({ ...preset, deck: [...preset.deck] })),
      campaign: { ...campaign, cleared: [...campaign.cleared] },
    };
  }

  validateDeck(ids = this.state.deck, faction = this.state.faction) {
    return checkDeck(ids, faction, this.state.owned, true);
  }

  get activePreset() {
    return this.state.presets.find(entry => entry.id === this.state.activePresetId);
  }

  setDeck(ids) {
    this.refresh();
    const result = checkDeck(ids, this.state.faction, this.state.owned, false);
    if (!result.ok) return result;
    this.activePreset.deck = [...ids];
    this.state.deck = [...ids];
    this.save();
    return result;
  }

  selectPreset(id) {
    this.refresh();
    const preset = this.state.presets.find(entry => entry.id === id);
    if (!preset) return { ok: false, reason: '프리셋을 찾을 수 없습니다.' };
    this.state.activePresetId = preset.id;
    this.state.faction = preset.faction;
    this.state.deck = [...preset.deck];
    this.save();
    return { ok: true, reason: '' };
  }

  renamePreset(name) {
    this.refresh();
    const cleaned = presetName(name);
    if (!cleaned) return { ok: false, reason: '프리셋 이름을 입력하세요.' };
    this.activePreset.name = cleaned;
    this.save();
    return { ok: true, reason: '' };
  }

  copyPreset(targetId) {
    this.refresh();
    const target = this.state.presets.find(entry => entry.id === targetId);
    if (!target || target.faction !== this.state.faction || target.id === this.state.activePresetId) {
      return { ok: false, reason: '같은 진영의 다른 프리셋을 선택하세요.' };
    }
    target.deck = [...this.state.deck];
    this.save();
    return { ok: true, reason: '' };
  }

  isStageUnlocked(id) {
    return stageUnlocked(id, this.state.campaign.cleared);
  }

  selectStage(id) {
    this.refresh();
    if (!this.isStageUnlocked(id)) return { ok: false, reason: '이 스테이지에 진입할 수 없습니다.' };
    this.state.campaign.selectedStage = id;
    this.save();
    return { ok: true, reason: '' };
  }

  canStart(stageId = this.state.campaign.selectedStage) {
    const { ok, reason } = this.validateDeck();
    if (!ok) return { ok, reason };
    if (!this.isStageUnlocked(stageId)) return { ok: false, reason: '이전 스테이지를 먼저 클리어하세요.' };
    return { ok: true, reason: '' };
  }

  draw(packId = 'mixed') {
    this.refresh();
    const pack = PACKS.find(entry => entry.id === packId);
    if (!pack) return { ok: false, reason: '모집 팩을 찾을 수 없습니다.' };
    const cost = this.master ? 0 : pack.cost;
    if (this.state.credits < cost) return { ok: false, reason: '보급 크레딧이 부족합니다.' };
    const pool = pack.faction ? factionCaptains(pack.faction) : CAPTAINS;
    const captainId = pool[Math.floor(this.random() * pool.length)].id;
    const duplicate = this.state.owned.includes(captainId);
    const refund = duplicate && !this.master ? META.duplicateRefund : 0;
    this.state.credits += refund - cost;
    if (!duplicate) this.state.owned.push(captainId);
    this.save();
    return { ok: true, reason: '', captainId, duplicate, cost, refund, master: this.master, packId };
  }

  unlockMaster(pin) {
    if (pin !== '0328') return { ok: false, reason: 'PIN이 올바르지 않습니다.' };
    this.master = true;
    return { ok: true, reason: '' };
  }

  disableMaster() {
    this.master = false;
  }

  claimVictory(matchId, stageId) {
    this.refresh();
    if (!validMatch(matchId)) return { ok: false, awarded: false, amount: 0 };
    if (this.state.claimedMatches.includes(matchId)) return { ok: true, awarded: false, amount: 0 };
    if (stageId !== undefined && !this.isStageUnlocked(stageId)) return { ok: false, awarded: false, amount: 0 };
    this.state.claimedMatches.push(matchId);
    this.state.wins = Math.min(Number.MAX_SAFE_INTEGER, this.state.wins + 1);
    this.state.credits = Math.min(Number.MAX_SAFE_INTEGER, this.state.credits + META.winReward);
    if (stageId !== undefined && !this.state.campaign.cleared.includes(stageId)) {
      this.state.campaign.cleared.push(stageId);
    }
    this.save();
    return { ok: true, awarded: true, amount: META.winReward };
  }
}
