# CORIUM 0.11 — audio, combat direction, tile suppression, art

The user explicitly asked to implement all these changes on the existing game and praised the last build. Their continuing model preference is GPT-6.2 Astra. Root opened/synchronized the existing owner-private Site source before edits. Root integrates and deploys the same project, no additional user confirmation.

Latest user request includes: real game sounds for fighting, clicking, walking; richer multi-exchange action-phase choreography despite one real attack; evasive visuals for non-damage shots; tile-targeted attack stance against passing enemy troopers, immediately capturing carried Corium on a kill; much more detailed original 3D pixel graphics, varied walkable floor, ocean waves; remove top-left carrier management shortcut; premium dogtag dock with no overflowing text; subtle variations between basic troopers. Preserve 8x8 square logical grid,3 simultaneous captains,10 unique tags,30second hidden command,carrier rules, touch gestures,Pretendard,16:9.

## Ownership
- engine_v11: dist/engine.js, dist/config.js, tests/guard.test.mjs and necessary narrowly justified changes to existing engine tests. Add guard+loot and battle pacing only. No renderer/app/styles.
- battlefield_v11: dist/renderer.js, tests/camera.test.mjs, optional dist/art.js or dist/art/*.js. Detailed terrain/ocean/ships/units/animation, preserve all existing public camera APIs and deterministic engine separation. No app/engine/CSS edits.
- sound_ui_v11: dist/audio.js (new), dist/styles.css, dist/index.html, tests/audio.test.mjs (only meaningful sound logic tests if useful). Premium CSS/markup and audio. No app/engine/renderer edits.
- root: dist/app.js, dist/commands.js, integration, generated portrait asset, docs/package, browser QA, publishing.

## Mechanics (prototype choices communicated to user)
- New order `guard`: target ONE tile, not an individual trooper. User can target an empty walkable tile before traffic arrives. Starts after its movement in next action; persists through following command phases until replaced by an executed move/attack/withdraw/guard. Captain remains stationary while guarding. Existing counterattack behavior remains.
- `game.orderGuard(team,id,x,y,from?)` validates command phase, valid tile, captain ownership, reachable firing origin (`from` or existing order.dest or actual position), range to target. Only `guard` targets troops. Only enemy troops on exact tile are eligible, no heroes/allies, no area splash outside tile, no chasing. Hits are paced by captain speed, standard ATK/DEF. Prefer lowestHP target stable id tie. One target per volley; subsequent troops can be shot at cooldown. Current attack order still one real hit against captain per round.
- `unit.guard={x,y,nextAt}` live public stance after activation. Queuing a replacement does not turn off current guard early; it is cleared when next action executes any replacing order, withdrawn/dead automatically gone. A guard order with no reachable final range due collision does not activate remotely. `cancelOrder` only cancels pending replacement; active guard stays. Provide `orderHold(team,id)` or equivalent pending hold command if needed to stop existing guard at next action, not immediate.
- Captain-caused enemy troop death (including counter) awards carried Corium to killer side immediately, EXACTLY ONCE per dead troop. Never pay on hit, never award empty cargo or friendly kills, never subtract enemy wallet (cargo wasn't deposited). Resolve simultaneous attribution deterministically independent of hit array order, ideally most damage contributor then stable id. Existing per-side stats add `looted` to mined/spent. Troop-only deaths still lose cargo. Multiple same-tick loot/deposits share normal winner check.
- Action pacing: `config.actionMinSeconds=6.5`, `config.captainAttackBase=2.1` (test tune). Track `state.actionElapsed`/`actionStartedAt` for renderer/UI. End only when all orders/transits finished AND action minimum elapsed. Waiting never delays actual simulation or troops. Test configs can override duration to isolate prior rules; don't weaken invariant tests.
- `engage` event on captain windup: {unitId,captainId,team,targetId,from,to,duration,fireAt}; duration until decisive real hit. Emits again if re-windup after dodge/chase. Decorative burst/dodge phases derive from engage, NO extra HP changes. `shot` remains actual damaging attack, `hit` actual damage, `loot` transfer. Add kind,targetId,guard:true where appropriate for sound/render. Emit dodge/miss when actual attack fails due target escaping if useful; no random dodge chance or stat.
- AI should use tile suppression for public enemy traffic if no captain fight is available. No access to hidden opponent commands.

## App bridge
- Captain dock keeps contextual clicking: empty tile move, enemy captain attack. New button data-do=guard toggles tile targeting mode. Selected tile uses planned explicit move origin if present, otherwise automatic shortest reachable firing origin (like captain target approach). Current range-only button remains; guard uses same range overlay. data-do=hold optional while activeguard.
- ui adds guardMode:boolean and guardPreview:{x,y}|null. selected guard order and activeguard always visible to owner; only ACTIVE guard visible to enemy, never pending enemy stance/path. Add plain tooltip/copy explaining persistence, next-action timing and loot-on-kill.
- `orderText` supports guard/hold. AttackPlan helper additions can stay pure and testable. Sound is unlocked by first explicit start/input and is ON by default, with visible sound toggle and remembered mute preference. No external audio requests or autoplay hacks.
- Remove #carrier-shortcut and its icon/status markup entirely, root will remove associated app event writes. Other existing IDs retained unless coordinated; carrier is selected by clicking its world ship or keyboard C.
- Bottom dock hand includes generated per-captain portraits via existing portrait(id,team) export; use same names. No labels outside frame. At 844x475 and667x375 fit all5tags and pending section without overlap/overflow. Main interactive elements>=30px; readable tag names, costs. No huge HUD/header.

## Renderer bridge
Keep Battlefield(canvas), render(state,ui,now), pick,panBy,zoomAt,resetView,getView,setInsets,screenPoint,setHover,pulseAt,destroy and portrait/captainPortrait exports.
- Dramatically denser original art: aged industrial archipelago, basalt/sand/metal/grated transit/worn paving, small puddles/cables/seams/scorch, stable cell variants. Existing obstacles and clear16 gates stay logical same. Decoration must not masquerade as new blocking objects.
- Ocean: shaded/depth layered real sea impression, moving wave crests, coastline foam, rippling ship shadows/reflections/engine disturbance. Keep legible grid/silhouettes.
- Captain visuals have multiple visual beats within engage: stance+aim, brief bursts/muzzle, enemy sidestep/near misses, decisive shot impact+recoil then recovery/reload. Match logical outcome: no fake damage numbers, extra hitpoints loss or random misses. No firing postdeath. Keep smooth tile motion and exact click geometry.
- Troopers small~1/3 captain, 4-6 subtle deterministic visual variants (helmet,visor,pack,shoulder strips,tool), same team language and readable cargo.
- Root will generate a 5-column x2-row portrait atlas at dist/assets/captain-portraits-v11.png (asset maybe arrives later). Renderer may lazily load and crop per CAPTAINS index for portrait() to dataURL; cache invalidation on image load so UI rerenders naturally; keep code-native fallback until ready. Don't let Image/document calls break Node tests. Main battlefield sprites remain articulated code-native.

## Audio bridge definitive
Export Soundscape class from audio.js:
- constructor({enabled=true,volume=.65}={}), enabled property
- unlock() Promise<boolean> called in user gesture; lazyAudioContext
- setEnabled(bool), setPaused(bool), playUI(kind='click'), update(state,{panFor:(x,y)=>number}|{}), destroy()
- update deduplicates event ids, clears history on newstate/match, samples movement/mining sparingly, follows actual state elapsed and pause, limits polyphony (no thousands of ticking miners), stops queuedvoices on pause/disable. Audio panning may use root panFor based on screenPoint. Guard shots distinct from caption intro feints.
- Design layered low end, noise transients, metallic tails, pitch variation, weapon archetype signatures, landing/withdraw engines, softer footsteps/gravel, mining tick, loot/data confirmation, ocean ambience. Use original WebAudio synthesis or authored local buffers, no thin beep-only sound. Compressor/volume headroom and short ramps avoid clipping/clicks.

## Verification
Preserve engine invariants, add guard+loot boundaries and action duration tests. UI actual browser start/audio activation(no autoplay), tagtap/drag,guardtilecommand, range/preview,loot event, carrierselection byship,buttons, width checks for844x475,667x375,desktop. CUA managedpreview only; no separate browser automation. Root owns preview/publish.
