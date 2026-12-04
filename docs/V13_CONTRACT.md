# CORIUM v0.13 integration contract

User scope: block incomplete / mixed-faction decks, convenient one-tap deck editing and presets, three faction recruitment packs + cheaper mixed pack, frameless rising bottom dogtag hand, 4×2 centered manifest, pending roster portraits, remove extra roster hand button, season 1 Territos campaign stages 1–10 with sequential unlock and increasing real AI behavior. Preserve v0.12 8 unique / opening 2 / later +1 / hand max3 / max3 deployed / 30s both-ready command / min15s action.

## File ownership

- catalog/profile agent: new `dist/catalog.js`, `dist/profile.js`, profile tests.
- engine agent: `dist/config.js`, `dist/engine.js`, new `dist/campaign.js`, engine tests. No profile edits.
- lobby agent: `dist/lobby.js`, new `dist/lobby-v13.css` only. Root links stylesheet. No index/app/base CSS edits.
- root: app.js, index.html, new battle-v13.css, renderer.js, art assets, docs, integration and publication.

## Catalog

`catalog.js` exports `FACTIONS` array of `{id,name,color,description}`, `CAPTAINS` array, and `factionCaptains(id)`.

Faction IDs fixed: `union` (연합군 blue), `blackcomet` (블랙코멧 red salvaged space pirates), `astra` (아스트라 green antlered elflike aliens, wood).

30 test captains, 10 per faction. Reuse existing 10 archetype/stat configurations for each faction, original 10 IDs retained for union migration/tests. Other IDs `bc_${baseId}`, `as_${baseId}`. Every captain has old fields + `faction`, `portraitIndex` 0..9. Names Korean real-person names for union, gang nicknames blackcomet (NEVER 누렁니/검은수염), fantasy names astra. These are explicitly provisional test names; source lacks a confirmed final unit roster. Values balanced identically across faction clones for now; no new skills. Config re-exports CAPTAINS and FACTIONS from catalog for existing modules.

## Profile v2

Keep storage key `corium-profile-v1`, migrate version1 preserving credits, owned old IDs, saved union deck, wins and claim IDs. Initial owned: first8 each faction (24) so all three factions immediately playable; six additional units available via packs. Exactly 6 stable preset slots: `union-1`, `union-2`, `blackcomet-1`, `blackcomet-2`, `astra-1`, `astra-2`. Slots have fixed faction. First slot of each faction initially full first8; second empty. Current saved v1 deck becomes union-1 if valid. Preserve partial/empty v2 decks on reload — never silently replace with a complete starter deck.

State fields preserve old ones and add: `faction`, `presets:[{id,name,faction,deck:[]}],activePresetId,campaign:{cleared:[],selectedStage:1}`. `state.deck` is an exact copy of the currently active preset's current deck, including partial edits.

API:
- `validateDeck(ids=state.deck,faction=state.faction)` returns `{ok,reason,faction}` for EXACTLY8 unique known owned same-faction IDs.
- `setDeck(ids)` accepts 0..8 unique owned IDs of active preset's fixed faction, saves immediately even incomplete. Reject mixed/unknown/duplicates atomically. This is why Start cannot use an old valid deck behind the edit.
- `selectPreset(id)` switches active, deck and faction, saves.
- `renamePreset(name)` rename active (trim, max24).
- `copyPreset(targetId)` copies active deck to another slot of same faction, no switch. Target keeps its own name.
- `isStageUnlocked(id)` stage1 or previousstage cleared; legal1..10 only.
- `selectStage(id)` only unlocked; saves campaign.selectedStage.
- `canStart(stageId=campaign.selectedStage)` full deck validation AND stage unlocked -> `{ok,reason}`.
- `claimVictory(matchId,stageId)` grants150 once per new matchId, marks unlocked valid stage cleared and unlocks next. Duplicate IDs cannot grant or unlock again. Legacy omitted stageId grants150 but no campaign change. No reward on loss/quit is enforced by root.
- existing snapshot/master/draw interfaces retained where possible.

Export META (deckSize8/start300/duplicate40/win150/currencyName) plus `PACKS` array `{id,name,faction:null|string,cost,description}`. Mixed ID `mixed` costs80 and samples uniformly30; faction IDs cost120 and sample uniformly10. `draw(packId='mixed')` validates pack, charges selected price, duplicate refund40; master gives cost/refund0 preserving finite balance. Return previous fields + packId. No real payments. Master PIN0328 remains runtime only.

## Campaign + engine

`campaign.js` exports `STAGES` array10 `{id:1..10,name,description,enemyFaction,goal,ai:{...}}` and `getStage(id)`. Stage names/short scenarios represent Territos discovery, coastal landing, contested mines up to final planetary stronghold. Goals grow from1200 to5000. Enemy factions rotate. Real AI difficulty increases via deployed captain cap, upgrade budget/caps, use of guard/cargo interception/retreat/target assessment/carrier relocation, and planning cadence; no hidden enemy-order access. Expose exact AI parameters to tests/docs.

`new Game({...,stageId})` supports optional valid stage1..10; stage configs apply when provided; omitted stage preserves old base simulation behavior/tests. state.stageId tracks stage (null for base). Default own deck union first8, default enemy deck a single faction (stage faction or blackcomet). Every explicit roster must be exactly8 unique known SAME-FACTION IDs; reject incomplete/mixed at engine boundary. Players expose `faction`. Explicit config overrides for tests may preserve current precedence. Action min15 remains.

## Lobby

Constructor remains `{root,profile,portrait,onPlay,onSoundChange,getSoundEnabled,onClick}`. `.show/.hide/.isOpen/.render` maintained. **onPlay now receives `{deckIds:[...],stageId,presetId}`**. Check profile.canStart before invoking. Root validates again.

Home becomes season1 TERRITOS stage selection: story one paragraph, 10 stages clearly locked/current/cleared, selected stage enemy faction/difficulty/goal, active preset status and game-start button disabled with explicit reason if incomplete. Preset selector quick switch on home. Stages2..10 locked until predecessor victory; defeat/quit never unlock. Existing sound/master settings kept.

Deck: faction tabs switch to most recently active (or primary) preset for that faction; within faction two preset tabs, rename and copy-to-other tools. Active8slots shown as4×2. Clicking a collection card immediately toggles membership; clicking occupied slot removes. Separate small info button shows stats, not needed to add. Edits immediately stored in active preset; clear count and autosaved marker. Optional '빈칸 채우기' picks owned same-faction IDs only. Buttons render invalid-deck reason and no stale saved-deck start path. No card selection→separate add dance.

Shop: 4 selectable packs with faction colors/art, exact prices/probability descriptions (mixed target unit1/30 vs faction1/10), master price display, duplicate refund. Keep direct actions guarded against double draw.

Use `data-lobby` actions (never data-do), escape editable preset names before HTML interpolation. Root will add new CSS after existingstyles. Mobile landscape667×375 and844×475 plus desktop; no cut-off text; scroll content where needed. Whole page16:9 Pretendard.

## Root battle UI

Remove .roster-hand standalone top button entirely. Empty slots open hand; pending deployment slots display portrait + 출격 대기 status and open hand/cancel detail. Livecap slots display normal state. All3livecap slots provide hand via an action in own captain popup (only contextual, no replacement permanenttopbutton).

Hand separate `#hand-tray`, hidden unless user opens it; transparent background/no enclosingbox; center-bottom metal dogtags fanned gently, slide upward. Dedicated data-do buttons for shuffle and manifest tucked in lower corner while hand open. Flip button attached to each tag, hidden onclose. Existing drag/tap placement retained; closing hand to aim frees field. Small close affordance allowed. Existing right-side context popup remains for carrier/captain only.

Manifest via centered translucent modal exactly4columns×2rows for8 roster; include portrait/name/state. Preserve pause semantics. Pending roster ghosts must update immediately afterdrop and cancellation, no duplicate UI slot. Result calls claimVictory(matchId,stageId) onlywinner0 and exposes next-stage action if unlocked; root newGame validates current chosen deck and unlockedstage before any mutation.
