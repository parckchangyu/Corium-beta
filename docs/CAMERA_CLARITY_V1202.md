# BETA v1.202 — camera and coastal material clarity

## Camera
The two user-provided game screenshots show the wide view and a close view about 1.4x larger. Keep the existing world projection and coordinate system. The existing launch cinematic holds 1.0x for 0.55s and eases to 1.42x by its 2.35s end. A skipped or reduced-motion cinematic starts at 1.42x. Interactive zoom, wheel, pinch and reset never go below 1.42x; the existing 2.25x maximum remains. Pan and 8x8 pick coordinates share the same snapped projection origin. No tactical rules change.

## Clarity
The previous coastal board used a 128px or smaller crop from a lossy 256px atlas. Re-synthesize 512px per-stage ground textures from that approved art's material distribution with distinct bounded color palettes and small new procedural pixel clusters. Build-time synthesis is not a runtime Canvas path. The water becomes 384px, and the authored cliff material is refined into a 512x128 sidewall. Keep existing geometry, docks, obstacle and mine positions, carrier and unit sprites. All five coastal stages use the new baked textures; other regions keep their art. All output textures remain lossless WebP. No external new asset license or new audio is involved.

The previous mobile world buffer was capped at 440,000 pixels. Normal quality now uses a bounded 1,200,000 pixel budget for short landscape displays, at most 2x DPR (desktop: 2,000,000). Low quality remains 1x. Nearest texture sampling, no auto mipmap generation, pixelated CSS output, and one shared device-pixel-aligned camera origin replace arbitrary zoom-step snapping. Fractional isometric geometry and continuous camera motion must be preserved. Higher normal-quality pixel count may cost GPU time, so physical iPhone performance remains a separate verification.

## QA
New unit regressions cover launch easing, close minimum and reset, retina budget and pick round trips at all four orientations. Real Chromium QA uses a 2x mobile emulation and checks the new texture dimensions, camera minimum, native Pixi path, existing audio and game regressions. Real iPhone Safari/PWA performance and visual approval are not claimed until checked.
