# CORIUM Art Studio v2 — isolated production pipeline
This branch extends the current Mercer-approved main, preserving the historical art-studio, balance and architecture branches. No changes to live code, gameplay, saves, portraits, public release, or Pages. The pipeline is an engineering smoke test, not an approved new hero.

## Workflow
1. Preserve Artlist/user GLB or independent authoring source (with license, asset id, hash). User may upload to art-glb-inbox; never use a signed URL as a permanent asset.
2. MPFB2 anatomical mesh with body/face morphs and built-in game-engine rig; Rigify optional authoring control rig, export deform bones only after validated animation. Separate gear from deforming body. Non-human Astra/Revenant need custom rigs.
3. Blender native hard surface, Extra Mesh Objects/Bool Tool, A.N.T./Sapling for props and terrain (do not replace authored 8x8 logical grid). Node Wrangler/TexTools are authoring helpers, not runtime.
4. Native Cycles UV/color/normal/AO baking plus optional Material Combiner. Preserve original 1024px face texture; don't indiscriminately resize or atlas different PBR channels. Do not bake approved rigged models with the static smoke script.
5. Game Asset Optimizer/native Decimate for reviewed static LODs only. For skinned assets preserve weight topology, root and clips; explicit QA required.
6. glTF Transform 4.5.1 lossless dedup/prune, optional Meshopt trial. Actual Three 0.180.0/GLTFLoader with MeshoptDecoder in separate review player. Compare fixed-size 256px, 56px and motion snapshots; retain source if candidates fail. No loader compression change to live game yet. Texture GPU compression (KTX2) and Draco are deferred until decoder/visual/mobile QA. No blanket 70–80% saving claim.
7. QA: manifest, topology, actual renderer captures, individual visual approval, browser game integration test, then explicit main promotion. GPU memory and physical iPhone performance measured separately. No mass generation.
   
## Tool setup and limitations
Official Blender extension catalog resolves compatible versions for Blender 4.5.16 and records the real version/manifest hash; absence/failure is reported, not silently called success. Rigify currently may not be available in the official catalog. TexTools and Material Combiner pinned source archives are staged and enabled only in an isolated runner; version/API conflicts require manual verification. Installation alone is not evidence of complete workflows. `blender-probe.json` records actual operations. `install-report.json` records install attempts. No paid service calls.
   
Mixamo requires a user-authorized download from Adobe (biped only; remove weapon/shield before auto-rig, bind after import); offline import adapter supplied. It does not retarget by itself. Blender MCP requires a live desktop Blender, an explicitly connected MCP client and local configuration; no such connector is available in this chat or headless CI. Use the official project instructions https://github.com/ahujasid/mcp-for-blender on a trusted local PC; keep localhost only, disable telemetry if desired, do not expose its unauthenticated Python execution socket. Headless bpy remains the default in CI. No MCP daemon or Adobe credential configured.
   
## Commands
`blender --background --python-exit-code 1 --python tools/art/studio/probe.py -- OUTPUT`
`blender --background --factory-startup --python-exit-code 1 --python tools/art/studio/mixamo_import.py -- AUTHORIZED.fbx OUTPUT`
Run the isolated GitHub workflow to get install/probe reports, actual baked PNG maps, atlas GLB, source and optimized Mercer GLBs, and WebGL A/B evidence. All approval remains human. 
