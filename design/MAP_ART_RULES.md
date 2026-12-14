# CORIUM map art — permanent rules

- All maps use the existing 42:23 orthographic world basis; no horizon or vanishing-point perspective.
- **Do not author or render a dedicated carrier base tile, artificial berth, dock, runway, wooden deck, landing pad, or ramp in any region.** Natural ground and its cliff edge are continuous, including the four logical docking positions. Gameplay base cells, deployment, berth selection, tactical occupancy highlights and carrier travel remain intact. Do not reinterpret this art rule as deleting the base mechanics.
- **Two separate terrain classes:** the playable 8×8 contains traversable visual hills, smooth slopes and hollows. The surrounding highland (mountains, cliffs, roots, mineral ridges, etc.) is unplayable environmental geometry: no grid, extra cells, target, collision, mining, or deployment rules. Each region defines its exterior silhouette and materials.
- **All four sites are permanently open:** the middle four-cell frontage and a buffer on every face are level natural ground; no highland, ridge prop, or artificial platform may occupy that corridor, even at an empty site. Carriers hover over that natural ground and clear the exterior during their existing travel animation. The exterior must not hide the 8×8 from any supported camera heading.
- Preserve 8×8, region gimmicks, mine/obstacle coordinates, carrier side-parallel pose, camera and picking. Do not bake large blocking silhouettes into ground textures.
- The existing semi-realistic faction unit art sets material density, lighting, edges and color direction. Use restrained terrain contrast so the actors remain readable. Reference images are guidance only.
- Coastal stages 1–5 use the same connected natural tile geometry and independently rendered props. Inland art stays distinct to its regional concept.

## Connected art tiles

- Give each of the 64 cells its own ground design. Continue the shape, colour and height of every patch across the 112 shared sides. Leave straight tactical grid lines to the game overlay.
- For 수액림, build depth with soil, thick moss, upright grasses and folded fern fronds. Keep the centres quiet and let trails cross the grid freely. Avoid paving, bevels around squares, repeated sprigs and large leaves painted flat onto the ground.
- Review the bare ground and a populated board at gameplay scale and during the opening zoom. Check all four orientations and the busiest stage.

### Grove authoring

The 9 × 9 corner field in `dist/territos/v17/region-art.mjs` drives both the Blender floor and the live mesh. `GroveTile` face IDs 1–64 run in game row order, with ID 0 outside the playfield. `tools/art/grove-floor.py` adds the material and fine ground cover to the V04 Blender source. Run it directly in Blender for the editable V06 scene, or run `bake-s1-regions.py` on V04 or V06 to produce the four game views. The bake excludes the live wind layer. Run `pack-s1-views.py` once all views are in place. The game roots the live plants at each stage’s own heights. Keep the Node runtime available to Blender for the shared profile.
