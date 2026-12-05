# BETA v1.207 — HD coastal ground and turf relief

The user's two reference images emphasize sod thickness, uneven grass blade silhouettes, warm earth side faces, highlights and contact shadows. They are visual references only; no reference artwork is copied into the game.

- Regenerate the 64 connected world-space materials at 192×192 with 4px extruded atlas padding. Retain the five layout maps and exact seam verification. Use existing authored material luminance, stepped palettes, a shallow visual height field, exposed-earth transition bands and multi-pixel blade clusters.
- Re-render all 384 orthographic detail frames at 128×128 (4x world density), with actual irregular miniature soil shelves and grass on top. Two 2048×1536 pages keep each atlas dimension at or below 2048px. Sprite anchors and world footprint remain comparable to the old sprites; slight size enhancements improve visibility. The generated 1766px rim matches the tile layout. Evict superseded board images instead of accumulating every large stage texture.
- Rebuild the cliff material at 1024×256 from the existing 384px original art, with a warmer exposed soil lip and new fine pixel grain. Regenerate animated sea at 768×768 with new ripple/crest details; keep world-space animation speed.
- Increase maximum camera zoom from 2.25 to 2.60. Preserve default/minimum zoom 1.42, launch wide shot, camera center and easing, and touch picking. Normal landscape render budget 1.35M backing pixels, desktop 2.2M; max 2x DPR; low quality unchanged. Additional texture and GPU cost requires physical mobile validation.
- Native terrain texture allocation estimate capped at 55 MiB for the coastal scene; the separate actor atlas budget is unchanged. Not a measured peak GPU memory figure.
- The build verifies tile seams, sprite clipping, paged atlas metadata, release inclusion and provenance. Browser QA includes the new max-zoom screenshot and all twenty stage regressions. The new art affects coastal stages 1–5 only. Canvas emergency fallback uses the composed terrain image, not the native directional sprites. No change to simulation, roster, unit/ship art, BGM, region gimmicks or PUBLIC.

Commercial art quality and frame stability on a physical iPhone are not established by an automated pass alone.
