# CORIUM Unity migration — v1.300 target / milestone U001
Baseline: live PixiJS v1.241, commit 31917d3c159c939d18ce5f3079c9c868c9d88529. Existing BETA and PUBLIC untouched. This is a real new source project, not a released port.

## U001 scope
Unity 6.3 LTS 6000.3.30f1 / URP 17.3. Same logical 8x8 grid; actual Blender world geometry and continuous 3D camera. Physics never decides game outcomes. First C# port: grid, basic/skill range, LOS, movement route tie order, heights. The original JS generates reference fixtures; standalone .NET 8 verifier runs against them. The current source's economic goal is 3500, not an earlier design value. Full combat, mining, skills, AI, campaign, unit rigs, save compatibility, multiplayer and production UI remain unported. No new balance rules.

## Prepare & run
1. Download 'corium-u001-unity-source-project' from a successful U001 Actions run. Extract the inner CORIUM-Unity-U001-source.zip; the Corium folder is the ready-to-import source project, including verified original geometry and stage data. Alternatively extract coastal.bytes, painted-floor.png, stage1.json and baseline.json from the two source artifacts into Assets/Resources/Corium/Generated/.
2. Open unity/Corium using a legitimately activated Unity Hub / Editor 6000.3.30f1 with Web Build Support. Select CORIUM > Prepare U001 Scene, then Play.
3. A/B/C/D buttons demonstrate legal adjacent carrier relocation with continuous camera. Select grid cells for the actual ported range-3 footprint. Carrier, mine and obstacle rings are debug markers, not finished assets. No real match can be played in this slice.
4. Licensed batch-mode Web build: Unity -batchmode -quit -projectPath unity/Corium -buildTarget WebGL -executeMethod Corium.Editor.PreparePrototype.BuildWeb -logFile unity-build.log. The output is a separate development build; never overwrite PixiJS BETA.

## Art and verification
V022 Blender original source and existing painted floor texture are verified against their workflow hashes. Export uses native evaluated meshes and normals in Unity coordinates. Nonfloor procedural materials are representative diffuse colors in this first pass; wind is static, sea is a flat test surface. Actual material baking, native props/rigs, VFX and mobile polish are separate gates. The Unity editor, scene generation, Web build and iPhone have not been validated until a licensed run produces logs and actual capture. .NET parity only proves the specified slice, not full battle parity.

## Promotion gate
Keep the separate unity-v1300 branch until core golden replay, campaign/save and full feature parity, art approval, mobile memory/FPS, web boot and device input all pass. Existing 415-test JS suite remains the authoritative reference.

## Licensed editor gate
Activate an eligible Unity license through Unity Hub; install the pinned editor and Web Build Support. Import the extracted Corium project. No account password, license file or other credential should be committed, pasted into chat, or included in artifacts. The GitHub job intentionally packages source and runs independent C# parity without launching an unlicensed editor. Use an authorized local/self-hosted Unity Editor or a legitimately configured Unity build service for actual compile, Play, and Web checks. Do not label source archive as a compiled Web player.

## U002 incremental system migration
Preserve the current game mechanics, squad data, logical board, site positions and UI layout structure; replace character models, rigs, motion, VFX and visual UI design rather than porting old artwork. Reuse the existing Blender coastal stage. The C# core now includes a first economy and result slice, with exact JS-derived fixtures for deployment discounts, cooldown, opposite initial sites, carrier hull and corium loss, outcome priority, crew health/upgrade transactions, capacity and draw order. This is not yet a playable match or an editor-validated change. Use the isolated parity workflow before promotion; no balance changes.

## Hosted Unity rendering QA
`unity-u001-editor.yml` runs on Unity branch pushes. GameCI builds the real Unity WebGL player on a GitHub-hosted runner after legitimate CI activation. A separate Chromium/SwiftShader job consumes only that player, checks runtime readiness, screenshot color/variance/shader failures, carrier relocation and cell selection, and narrow viewport rendering. It uploads screenshots and reports even when browser QA fails. This is not physical iPhone certification. If Personal CI secrets are absent, the hosted build is explicitly blocked; local Hub activation does not authenticate an ephemeral runner. No local PC or self-hosted runner is required once hosted activation is configured.

## Official Unity Cloud Build Automation (preferred)
GitHub parity/package generates `unity-cloud-build` containing the verified original Blender assets and baseline data. Do not edit that generated branch. Configure public Git source `https://github.com/parckchangyu/Corium-beta.git`, branch `unity-cloud-build`, project folder `unity/Corium`, WebGL target, auto-detected pinned Unity 6000.3.30f1. In Advanced settings set Pre-Export Method to `Corium.Editor.CloudPreExport.PrepareWeb`; this replaces the placeholder scene, prepares URP and selects the real scene. Disable automatic builds initially to preserve free minutes. No .ulf or local machine is needed for official managed builds. The Unity account authorization and Build Automation target creation are external to this repository. Successful cloud player export is necessary before running `tools/unity/render-qa.py`; a cloud-source branch is not a finished game.
