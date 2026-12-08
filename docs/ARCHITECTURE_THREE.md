# CORIUM — Three.js canonical presentation (phase 1)

2026-12-08. Production baseline: BETA v1.313, source 085dc2c0e705f3176b166f79f9835a187ef2e27e, published Pages 9111317f581423e51f8a1ed10f138e6384a1930d.
Three.js is the active rendering architecture. Unity is an archived experiment, not a runtime dependency. Preserve the existing game rules, 8x8 logical board, stable roster IDs, saves, balance and PWA identity.

## Source ownership

| Layer | Canonical source |
|---|---|
| Battle rules and fixed tick | dist/territos/battle-v15.js, factions/, season.js |
| Simulation and reproducibility | tools/lab/sim.mjs |
| Native 3D world | dist/territos/v17/three-renderer.js |
| World and tactical overlay | dist/territos/three-player/world.js |
| Native skill preview | dist/territos/three-player/skill-demo.js |
| Presentation event bridge | dist/territos/v17/presentation-bridge.js |
| Sound and UI | dist/territos/v17/sound.js, shell.js, tactics.js and existing UI |
| Native assets | source-assets/three/ and existing approved artwork |

The two new presentation files start as the exact deployed v1.313 source blobs (world 0357ab9a74ec459353e79983118cc5e7450239e5, preview 7cc878d74676598f2c6dccaf010426b9466df5d5). The Three builder copies them into their existing runtime paths. The old Pixi presentation files remain for the existing PUBLIC and LAB pipeline. The three-player directory is source-only; it is not a second set of deployed player scripts. The native BETA no longer stages the obsolete coastal atlas through the BETA-only asset installer. The rights-checked shared base package remains in use.

## Scope / compatibility

This change deliberately does not modify gameplay source, the balance snapshot, renderer geometry, art, audio, saves, package version or the existing PUBLIC pipeline. It is a build/source ownership refactor, not a new game release. The HTML adapter, small carrier-hitbox adapter, cache-busting and tactics compatibility seam still exist. The legacy source package and regression fixtures still require Pixi. The native world still contains legacy fallback helpers; remove them only after reachability and browser tests. Do not infer a mobile FPS or download improvement from this refactor.

## Verification and next gates

The architecture/three-native branch runs the existing native build, roster/balance guard, unit-art QA, WebGL interaction and projection checks. Only main may publish. Compare the built player to the v1.313 baseline; check the real iPhone Safari/PWA separately. Merge only with passing browser QA and after reconciling concurrent art changes. Do not use the old version bump script to advance the frozen engine version: decouple game build metadata from engine and art revisions first.

Next: move remaining small compatibility seams into explicit interfaces; extract pure battle state/tick/RNG from DOM/audio/global coupling using seeded replay parity; measure actual asset loading and memory, prune only verified-unused assets; unify source-of-truth packaging and PUBLIC promotion after approval. No Unity or Pixi deletion from history is required for the native runtime.
