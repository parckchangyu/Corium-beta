# Rigid terrain / highland redesign — BETA v1.222 candidate

Base: BETA v1.221, eeda88ad9f74f5313614ebf83bbdba0875839910. User approved merging to BETA main for in-game visual review. Publication is contingent on the normal deployment workflow.

## Implemented
- Preserve all 20 maps, 8×8 logical coordinates, combat, resource and carrier rules.
- The old continuous heightfield is now a design input for rigid flat tile tops. Each 1×1 top has four unwarped corners at one altitude. Three-unit height increments and a six-unit neighbouring-height limit (including diagonals); outer rows/columns remain level.
- Native Pixi top indices are elevation sorted; textured risers are separate geometry. Grid edges are clipped where higher neighbour tops cover them; selection outlines use the same rigid top geometry. Picking resolves the frontmost top/riser; moving feet use short continuous interpolation across terrace lips. Emergency Canvas path uses the same terrace layout.
- Exterior shape uses independent irregular regional crest profiles and retains four open natural frontage zones. No exterior interaction cells, artificial berth, dock or ramp. The existing authored regional materials feed a new reproducible highland material bake; the highland itself receives a mostly opaque independent rock/root/crystal skin, with blending only near the boundary and level site approaches.
- No new paid or external source assets. Existing regional source art is reused; no generated bitmap assets are included in this branch until the normal native-art bake runs.
- Changed script and texture cache keys for the candidate.

## Checked in the editing environment
- JavaScript source parsing: nine files, including the unchanged battle engine.
- Four focused existing/updated visual regression test bodies executed using an isolated JS harness (not the complete Node test runner). All passed: camera/touch picking, camera framing, rigid terrain/moving feet, all 20 stages' highlands and site separation. The rigid-tile test checks 102,400 centre positions across stage/heading/zoom combinations, plus interior points.
- Exterior corners and permanent site frontage stay open. A few lower outer corners can naturally be hidden by elevated neighbouring tops; tests require correct visible central/interior taps rather than impossible picking of an occluded pixel.

## Release gate / not yet verified
- Run the full `npm test` (including native art preparation and version checks).
- Inspect actual rebuilt regional art and screenshots for all four regions; rotate and zoom, check riser occlusion, overlays, ship frontage, ambient effects, emergency Canvas and FPS. Verify iPhone Safari. The original comparison images were not available in this editing session, so visual fidelity to reference 2 is not established.
- Use the normal synchronized v1.222 build bump and existing BETA deployment workflow. Do not touch PUBLIC.
