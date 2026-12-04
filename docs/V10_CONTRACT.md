# CORIUM v0.10 — coordinated implementation

User authorized one batch coding after design gathering; explicitly use GPT-6.2 Astra for implementation. Existing owner-private Sites project and repo stay the same. Root integrates, tests, publishes. Do not publish or use browser from subagents.

## Ownership

- `ui_v10`: dist/index.html and dist/styles.css; visual HTML/CSS, no app/renderer/engine edits.
- `interaction_v10`: dist/app.js and optional dist/controls.js + tests/interaction.test.mjs; DOM generation and pointer input.
- `battlefield_v10`: dist/renderer.js and optional dist/camera.js/animation.js + tests/camera.test.mjs; all canvas art, projection, previews, animations, zoom transform. NO canvas pointer listeners (input owner handles all pointers).
- root: engine.js additive animation-event metadata only, config/package version/docs, integration fixes after coordination. Existing 60 engine tests must remain passing.

Read docs/CONTRACT.md and current files for engine APIs, preserve all rules. No new factions, skills, card duplication or direct trooper attacks.

## User-approved visible changes

1. Compact floating top HUD: OWN CORIUM | ROUND / PHASE / TIME | ENEMY CORIUM, with thin command30s bar. No large separate rectangles or logo/labels consuming screen. Settings/pause small corner controls.
2. Board dominates full16:9 game canvas; floating left3captain thumbnails and compact bottom dock overlay instead of old three fixed rows. Board fit remains stable across context switches. Pretendard local font everywhere. Mobile landscape touch targets/readability matter; portrait orientation notice.
3. Bottom when selection null = physical vertical metal dogtags (rounded stamped plate, hole/short chain, portrait/callsign/cost, bevel and subtle wear, picked-up shadow). Tap tag directly enters deploy placement, then valid gate tile tap completes reservation. ALSO drag tag to valid tile. NO separate deploy/confirm button. Info icon opens/reverses tag for stats without activating deployment. Pending reservations inspect/cancel easily.
4. Captain selection = compact command dock. Default tap empty/trooper tile->move; enemy captain->attack with automatic nearest valid attack position if no explicit move. Explicit move order's destination must be kept when attacking (reject out of range). Only useful buttons: attack-range toggle, withdraw when possible, cancel when pending. Detailed7stats on demand. Attack range from planned destination if any, otherwise actual position. Range toggle only changes display, not tap semantics.
5. Carrier selection = compact mine assignment/upgrade dock, same height as hand. Site movement stays direct empty-site click. Existing mining/upgrade timing unchanged. Own orders hidden from enemy and vice versa.
6. All own reservations persist visibly while another unit selected: translucent captain at planned move/deploy position + full validated path, attack aimline/target, withdrawal trail/marker, translucent carrier at reserved berth+curved direction. Selected order stronger. Preview = intent, no enemy future prediction or damage guarantees. Valid deploy hover has captain ghost snapping to tile; invalid pointer feedback clear.
7. Motion: continuous tile-to-tile travel, gait/limbs/stance, idle movement, mining tool work+sparks, attack preparation/recoil/projectile, impact flash, death collapse/debris, deploy descent/landing, withdrawal and troop deposit/launch motion. Simulation never waits for effects. Troops stay about1/3 captain. Tiny mining bar. Carry visually distinct. Do NOT use hard jumps/0.18s slide +longstalls for 0.8s troop steps.
8. Button pressed response, successful upgrade flash/value rise, command target pulse, restrained optional audio. Clear failure/cancel feedback. Menu behind modals inert.
9. Gestures: canvas tap=command/select; single-pointer canvas drag=pan even starting over unit; dogtag drag=deploy; pinch=zoom around midpoint and pan. Second pointer cancels uncommitted tag gesture, all pointers must release before new tap/drop. UI never click-through. Pointercancel/phase change/modal/visibility clear incomplete gesture safely, preserve existing reservations and money. Mouse wheel zoom, small reset-fit control, preferably +/- controls as accessible fallback. No manual camera rotation; carrier-induced7oclock orientation and user's zoom persist across carrier move.

## DOM bridge

UI owner retains all existing element IDs from index.html, hiding nonessential old metadata if needed so old writes don't crash. Add #zoom-in-button, #zoom-out-button, #zoom-reset-button, #zoom-label, #drag-tag (pointer-events:none), #settings-button and #settings-menu if desired. Communicate schema changes to app owner. #battlefield canvas remains. .context-panel occupies a small constant bottom dock across all contexts; #context-content dynamic. Renderer fits with fixed safe insets derived from dock/header/roster, never reshuffles with selection.

App owner communicates emitted markup/classes to UI owner before final handoff. Prefer keep current class names for dogtag-wrap/dogtag/tag-info/tag-back/captain-slot/captain-detail/captain-commands/command-tile/carrier-nav/mining-options/upgrade-options, but may coordinate redesign. Hide obsolete heading fragments. Make no custom giant dashboard tiles.

## Renderer bridge — definitive API

`new Battlefield(canvas)` has NO own pointer listeners; app/controls own input. Keep `render(state,ui,nowSeconds)`, `resize()`, `destroy()`, `pick(clientX,clientY)` and export `portrait`/`captainPortrait`.

Additional public methods required:
- `setHover(hitOrNull)` updates rendering hover.
- `panBy(dx,dy)` CSS-pixel delta, clamp to keep board reachable.
- `zoomAt(factor,clientX,clientY)` multiply current zoom about pointer/midpoint, clamp. Camera transform applies identically to art+hit polygons.
- `resetView()` zoom1/pan0.
- `getView()` returns `{zoom,panX,panY}`.
- `setInsets({top,bottom,left,right})` CSS pixels, called on resize only with fixed context heights.
- `screenPoint(x,y,z=0)` => client `{x,y}`, useful click effects and tests.
- `pulseAt(x,y,kind='command')` local renderer pulse; no engine mutation.

Existing pick union remains, plus `{kind:'deployment',captainId}` for pending ghost if useful. Move ghosts return captain kind/id. Carrier ghost returns site kind/site (repeat click cancels reservation).

UI object extends existing fields:
`{selection,deployId,hover,reachable,attackPositions,focusTarget,showRoutes,quality,
showAttackRange:boolean,attackRange:[{x,y}],attackOrigin:{x,y}|null,
attackTargets:[{id,approach:boolean}],deployPreview:{captainId,x,y,valid}|null,
dragging:boolean,interactive:boolean}`.
All own order paths ALWAYS shown; showRoutes only adds troop mining route hints, never hides captain plans. Array types consistent. UI/app supplies attackRange/Origin/Targets. Renderer may read known captain and map state for default range.

## Engine animation event additions root will supply

Existing event fields kept; effects are optional observers. Add metadata `kind`, `captainId` to deploy/death/withdraw; `from` and `to` world tiles, `site`; `duration` for move/launch. Add `launch` event on troop leaving ship (to tile, team,unitId,kind:'trooper',site,duration:.45). Add `withdraw` event on successful captain removal (from tile,site,kind,captainId,team,unitId,duration:.65). Existing deposit includes from/to tile, site,kind:'trooper'. Trooper movement already has prevX,prevY,lastMove,moveAt; use fields to animate without requiring a new event per movement (avoids flooding bounded event log). Captain move events provide step duration. Death events include snapshot required to paint after removal. No RNG consumed for visual events.

## Verification priority

Two-stage tap deploy; pointer drag release valid/invalid; pinch cannot deploy/order; modal/phase crossing cancels in-flight gesture; camera projection+pick roundtrip at all four rotations and multiple zoom/pan; no opponent ghosts/paths; current/planned attack origins correct; 60 engine rules still pass. Root actual managed Sites preview/CUA, desktop+landscape QA then publish same owner-private URL.
