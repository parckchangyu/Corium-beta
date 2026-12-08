# CORIUM portrait-led image-to-3D pilot

**Isolated art experiment only.** Production BETA remains v1.313. No changes to dist, battle data, saves, map, carriers, portraits, tokens or publishing. Do not merge generated art into main until visual review passes.

## Tools and exact sources

Upstream [img2threejs](https://github.com/img2threejs/img2threejs) is an agent-driven procedural reconstruction skill, not a one-click image-to-mesh neural network. It emits a Three.js Group factory from an analyzed reference/spec with review gates. [img2glb](https://github.com/img2threejs/plugin-img2glb) calls hosted TRELLIS and emits a GLB and inspection report. [character](https://github.com/img2threejs/plugin-character) provides rig/animation evidence and gates; it does not promise to automatically rig an arbitrary unrigged generated GLB. Four of its twelve checks currently lack input producers according to its upstream README. All source revisions are fixed in img2threejs-lock.json. Apache-2.0 upstream source and license stay with their checkouts.

The bootstrap script installs pinned source checkouts into an isolated tool home and runs actual upstream image and GLB input probes using the existing Mercer portrait. It deliberately does not register a real Codex host or invoke the hosted model. The artifact gate must reject a missing GLB. No live generation, remote image upload, token, paid API or gameplay deployment is authorized by this setup. CI runners are ephemeral; repeat bootstrap when needed. This is not a persistent install on the user's computer.

## First character: U01 존 머서

Reference: dist/territos/v17/portraits/U01.webp and current captains.js art brief. Preserve the 48-year-old veteran's exposed bearded jaw, narrow helmet visor, navy ceramic/steel armor, broad shoulders, large rectangular shield and low wide combat stance. Existing portrait/token are the source of character identity. Do not generate them from field geometry. The existing image is cropped to the upper body; enlarge or reconstruct a new full-body design sheet with front, three-quarter, side and rear views using that portrait and character brief. Distinguish inferred legs/back from observed details. Aim for adult 7-ish head units, compact head, leg anatomy, genuine armor layering, restrained military proportions, not a toy/voxel figure. Use the faction key color #59cce9 selectively. Keep shield as separate rigid part and preserve intentional asymmetry and correct side.

## Acceptance sequence

1. Approve full-body concept matching the original illustrated portrait; compare silhouette and outfit from front/side/back.
2. Generate an actual GLB using the approved full-body reference via img2glb only when live inference is requested and provider access is verified. Hosted service receives the reference image. A probe is not a mesh.
3. Inspect the GLB and textures in Three.js; repair holes, floating pieces, distortion and missing back. Separate weapon/shield and limbs. Record triangle count, texture memory and source hash. Do not use the default extreme simplification as an automatic art-quality target.
4. Rig via suitable skeleton/skin workflow. If the GLB is unrigged, construct/weight a rig before attempting the character plugin gates. Sample actual walk, idle, strike, evade, guard and fall animation; do not claim a rig pass without evidence.
5. Optimize for existing 8x8 battle: keep actual material detail, controlled pixel-art rendering at game scale, orthographic camera, directional readability, mobile draw call/texture budget and no gameplay changes.
6. Compare with current v1.313 and the original portrait at equal scale and camera; real in-game captures at default and close zoom. Only proceed to other characters after user accepts the Mercer pilot.

## Live pilot attempt — original full-body sprite recovered

The user approved the live experiment. The earlier v17 UNION sprite atlas `dist/territos/v17/figures/U.webp` contains the existing full-body U01 artwork in the first 120px cell. Crop its actual 82×117px opaque artwork, resample into a 640×640 transparent input and preserve both the original sprite and illustrated U01 portrait as reference evidence. The source is an old stylized three-quarter view, not a new adult-proportion turnaround or a high-resolution photograph. This test answers whether the hosted image-to-GLB approach preserves the original art's identity and detail better than the procedural model. It does not establish final anatomy, hidden equipment, correct rear design or rigging. One anonymous hosted TRELLIS attempt, no token, no paid fallback, no retries. Record exact upstream exit status, GLB metadata and actual multi-angle Three.js screenshots, including a 112px pixel-render pass. Do not deploy or replace any game asset.
