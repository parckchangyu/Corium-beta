import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileStore, META, PACKS } from '../dist/profile.js';
import { CAPTAINS, FACTIONS, factionCaptains } from '../dist/catalog.js';

const key = 'corium-profile-v1';
const ids = faction => factionCaptains(faction).map(c => c.id);
const union = ids('union');
const starter = union.slice(0, 8);
function memory(raw = null) {
  return {
    raw,
    getItem(k) { assert.equal(k, key); return this.raw; },
    setItem(k, value) { assert.equal(k, key); this.raw = value; },
  };
}

test('30 distinct captains across three balanced rosters with legacy Union IDs', () => {
  assert.deepEqual(union, ['tank','assault','scout','sniper','guard','hunter','ranger','breacher','sentinel','assassin']);
  assert.equal(new Set(CAPTAINS.map(c => c.id)).size, 30);
  assert.equal(new Set(CAPTAINS.map(c => c.name)).size, 30);
  for (const { id } of FACTIONS) {
    const group = factionCaptains(id);
    assert.equal(group.length, 10);
    for (const [i, captain] of group.entries()) {
      assert.equal(captain.portraitIndex, i);
      assert.equal(captain.faction, id);
      for (const field of ['hp','def','atk','rng','mov','spd','cost','archetype','role']) {
        assert.equal(captain[field], CAPTAINS[i][field]);
      }
    }
  }
});

test('six fixed presets, playable starters and isolated nested snapshots', () => {
  const store = new ProfileStore({ storage: memory() });
  const snap = store.snapshot();
  assert.equal(snap.version, 2);
  assert.equal(snap.credits, 300);
  assert.equal(snap.owned.length, 24);
  assert.equal(snap.activePresetId, 'union-1');
  assert.deepEqual(snap.deck, starter);
  assert.deepEqual(snap.presets.map(p => p.id), ['union-1', 'union-2', 'blackcomet-1', 'blackcomet-2', 'astra-1', 'astra-2']);
  snap.owned.length = 0;
  snap.deck.pop();
  snap.presets[0].deck.pop();
  snap.campaign.cleared.push(1);
  assert.equal(store.state.presets[0].deck.length, 8);
  assert.equal(store.isStageUnlocked(2), false);
  for (const { id } of FACTIONS) {
    for (const slot of [1, 2]) {
      assert.equal(store.selectPreset(id + '-' + slot).ok, true);
      assert.equal(store.state.faction, id);
      assert.deepEqual(store.state.deck, slot === 1 ? ids(id).slice(0, 8) : []);
      assert.equal(store.canStart().ok, slot === 1);
    }
  }
});

test('v1 migration keeps reordered unlocked deck, balance, win count, claim IDs and old storage key', () => {
  const oldDeck = union.slice(2).reverse();
  const storage = memory(JSON.stringify({
    version: 1, credits: 787, wins: 7, claimedMatches: ['v1-match'],
    owned: union, deck: oldDeck, master: true,
  }));
  const store = new ProfileStore({ storage });
  assert.equal(JSON.parse(storage.raw).version, 2);
  assert.equal(store.master, false);
  assert.equal(store.state.activePresetId, 'union-1');
  assert.equal(store.state.credits, 787);
  assert.equal(store.state.wins, 7);
  assert.deepEqual(store.state.deck, oldDeck);
  assert.deepEqual(store.activePreset.deck, oldDeck);
  assert.ok(union.every(id => store.state.owned.includes(id)));
  assert.equal(store.state.owned.length, 26);
  assert.deepEqual(store.state.campaign, { selectedStage: 1, cleared: [] });
  assert.equal(store.claimVictory('v1-match', 1).awarded, false);
  assert.deepEqual(store.state.campaign.cleared, []);
  assert.deepEqual(new ProfileStore({ storage }).snapshot(), store.snapshot());
});

test('incomplete and empty decks persist through reloads, switches and subsequent draws, and block start', () => {
  const storage = memory();
  for (const deck of [starter.slice(0, 7).reverse(), []]) {
    const store = new ProfileStore({ storage, random: () => 0 });
    assert.ok(store.setDeck(deck).ok);
    assert.equal(store.canStart().ok, false);
    assert.equal(store.validateDeck().ok, false);
    assert.deepEqual(store.state.deck, deck);
    assert.deepEqual(store.activePreset.deck, deck);
    assert.ok(store.draw().ok);
    const reload = new ProfileStore({ storage });
    assert.deepEqual(reload.state.deck, deck);
    assert.ok(reload.selectPreset('astra-1').ok);
    assert.ok(reload.canStart().ok);
    assert.ok(reload.selectPreset('union-1').ok);
    assert.deepEqual(reload.state.deck, deck);
    assert.equal(reload.canStart(1).ok, false);
  }
});

test('cross-faction, unknown, sparse, duplicate, unowned and oversized deck edits reject atomically', () => {
  const storage = memory();
  const store = new ProfileStore({ storage });
  store.setDeck(starter.slice(0, 5));
  const saved = storage.raw;
  for (const invalid of [
    null, 'tank', Array(3), ['ghost'], ['assassin'], ['tank', 'tank'],
    [...starter.slice(0, 7), 'bc_tank'], union.slice(0, 9), ids('astra').slice(0, 8),
  ]) {
    assert.equal(store.setDeck(invalid).ok, false);
    assert.equal(store.validateDeck(invalid).ok, false);
    assert.equal(storage.raw, saved);
    assert.deepEqual(store.state.deck, starter.slice(0, 5));
  }
  const valid = starter.slice().reverse();
  assert.ok(store.setDeck(valid).ok);
  valid.pop();
  assert.deepEqual(store.state.deck, starter.slice().reverse());
  assert.deepEqual(store.validateDeck(), { ok: true, reason: '', faction: 'union' });
  assert.equal(store.validateDeck(ids('astra').slice(0, 8), 'astra').ok, true);
});

test('rename and copy active partial deck only to a different same-faction slot', () => {
  const storage = memory();
  const store = new ProfileStore({ storage });
  store.selectPreset('astra-2');
  assert.ok(store.renamePreset('   정찰 조   ').ok);
  assert.equal(store.activePreset.name, '정찰 조');
  assert.equal(store.renamePreset(' ').ok, false);
  assert.ok(store.renamePreset('별'.repeat(30)).ok);
  assert.equal(store.activePreset.name, '별'.repeat(24));
  store.setDeck(['as_tank', 'as_guard']);
  const saved = storage.raw;
  for (const target of ['missing', 'astra-2', 'blackcomet-1']) {
    assert.equal(store.copyPreset(target).ok, false);
    assert.equal(storage.raw, saved);
  }
  assert.ok(store.copyPreset('astra-1').ok);
  assert.equal(store.selectPreset('fake').ok, false);
  assert.equal(store.state.activePresetId, 'astra-2');
  store.setDeck([]);
  const fresh = new ProfileStore({ storage });
  assert.equal(fresh.state.activePresetId, 'astra-2');
  assert.deepEqual(fresh.state.deck, []);
  fresh.selectPreset('astra-1');
  assert.equal(fresh.activePreset.name, '아스트라 1');
  assert.deepEqual(fresh.state.deck, ['as_tank', 'as_guard']);
});

test('all four pools sample every intended captain at equal intervals, including both ends', () => {
  assert.deepEqual(PACKS.map(({ id, cost }) => [id, cost]), [['mixed',80],['union',120],['blackcomet',120],['astra',120]]);
  let random = 0;
  const store = new ProfileStore({ storage: memory(), random: () => random });
  store.unlockMaster('0328');
  for (const pack of PACKS) {
    const pool = pack.faction ? ids(pack.faction) : CAPTAINS.map(c => c.id);
    for (const [i, expected] of pool.entries()) {
      random = (i + 0.5) / pool.length;
      const result = store.draw(pack.id);
      assert.equal(result.packId, pack.id);
      assert.equal(result.captainId, expected);
      assert.equal(result.cost, 0);
      assert.equal(result.refund, 0);
    }
    random = 0;
    assert.equal(store.draw(pack.id).captainId, pool[0]);
    random = 1 - Number.EPSILON;
    assert.equal(store.draw(pack.id).captainId, pool.at(-1));
  }
  assert.equal(store.state.owned.length, 30);
  assert.equal(store.state.credits, 300);
});

test('recruitment charges correct price and refund, insufficient funds and invalid packs are atomic', () => {
  const storage = memory();
  const store = new ProfileStore({ storage, random: () => .99 });
  const first = store.draw('astra');
  assert.equal(first.captainId, 'as_assassin');
  assert.equal(first.duplicate, false);
  assert.equal(first.refund, 0);
  assert.equal(first.cost, 120);
  const duplicate = store.draw();
  assert.equal(duplicate.captainId, 'as_assassin');
  assert.equal(duplicate.cost, 80);
  assert.equal(duplicate.refund, 40);
  assert.equal(store.draw('union').cost, 120);
  assert.equal(store.state.credits, 20);
  assert.equal(store.state.owned.length, 26);
  const saved = storage.raw;
  for (const pack of ['mixed', 'astra', 'fake']) assert.equal(store.draw(pack).ok, false);
  assert.equal(storage.raw, saved);
});

test('master unlock is runtime-only while acquired captains persist', () => {
  const storage = memory();
  const store = new ProfileStore({ storage, random: () => .99 });
  assert.equal(store.unlockMaster(328).ok, false);
  assert.equal(store.unlockMaster('1234').ok, false);
  assert.equal(store.master, false);
  assert.ok(store.unlockMaster('0328').ok);
  assert.equal(store.draw('blackcomet').cost, 0);
  assert.equal(store.draw('blackcomet').refund, 0);
  assert.equal(store.state.credits, 300);
  assert.equal(store.claimVictory('master-win').amount, 150);
  assert.doesNotMatch(storage.raw, /0328|"master"|"pin"/i);
  const restored = new ProfileStore({ storage });
  assert.equal(restored.master, false);
  assert.ok(restored.state.owned.includes('bc_assassin'));
  store.disableMaster();
  assert.equal(store.draw('blackcomet').cost, 120);
  assert.equal(store.state.credits, 370);
});

test('only predecessor victory unlocks stages, IDs are idempotent across stores and stage 10 is final', () => {
  const storage = memory();
  const a = new ProfileStore({ storage }), b = new ProfileStore({ storage });
  for (const id of [0, '1', 2, 11, null]) {
    assert.equal(a.isStageUnlocked(id), false);
    assert.equal(a.selectStage(id).ok, false);
    assert.equal(a.canStart(id).ok, false);
    assert.equal(a.claimVictory('invalid-stage', id).awarded, false);
  }
  for (const id of [undefined, {}, '', ' ']) assert.equal(a.claimVictory(id).awarded, false);
  assert.equal(a.claimVictory('legacy').amount, META.winReward);
  assert.equal(b.claimVictory('legacy', 1).awarded, false);
  assert.deepEqual(b.state.campaign.cleared, []);
  for (let stage = 1; stage <= 10; stage++) {
    assert.ok(a.selectStage(stage).ok);
    assert.ok(a.canStart().ok);
    assert.equal(a.isStageUnlocked(stage + 1), false);
    assert.equal(b.claimVictory('win' + stage, stage).amount, 150);
    assert.equal(a.claimVictory('win' + stage, stage + 1).awarded, false);
    assert.deepEqual(a.state.campaign.cleared, Array.from({ length: stage }, (_, i) => i + 1));
  }
  assert.equal(a.isStageUnlocked(11), false);
  const fresh = new ProfileStore({ storage });
  assert.equal(fresh.state.campaign.selectedStage, 10);
  assert.equal(fresh.state.credits, 300 + 11 * 150);
  assert.equal(fresh.state.wins, 11);
});

test('malformed records retain usable economy fields and repair invalid collections', () => {
  const storage = memory(JSON.stringify({
    version: 1, owned: ['unknown', union[9], union[9]], credits: -20, wins: -1,
    deck: union.slice(2), claimedMatches: [false, 'a', 'a'], master: true,
  }));
  const store = new ProfileStore({ storage });
  assert.equal(store.state.owned.length, 25);
  assert.equal(store.state.owned.includes('unknown'), false);
  assert.deepEqual(store.state.deck, starter);
  assert.equal(store.state.credits, 300);
  assert.equal(store.state.wins, 1);
  assert.equal(store.master, false);
  assert.equal(new ProfileStore({ storage: memory('{') }).state.deck.length, 8);
  const broken = store.snapshot();
  broken.presets[0].deck = ['bc_tank'];
  broken.campaign = { selectedStage: 10, cleared: [1,4,9] };
  const restored = new ProfileStore({ storage: memory(JSON.stringify(broken)) });
  assert.deepEqual(restored.state.deck, []);
  assert.deepEqual(restored.state.campaign, { selectedStage: 1, cleared: [1] });
});

test('write failure preserves session progress and retries on next change', () => {
  const storage = memory();
  const store = new ProfileStore({ storage });
  const save = storage.setItem;
  storage.setItem = () => { throw new Error('quota'); };
  store.claimVictory('one');
  assert.equal(store.storageError, true);
  assert.equal(store.claimVictory('one').awarded, false);
  storage.setItem = save;
  store.claimVictory('two');
  assert.equal(store.storageError, false);
  assert.deepEqual(new ProfileStore({ storage }).state, store.state);
  assert.equal(store.state.credits, 600);
});
