# CORIUM Unity migration — v1.300 target / milestone U001
Baseline: deployed PixiJS v1.241, commit 31917d3c159c939d18ce5f3079c9c868c9d88529. Existing BETA and PUBLIC untouched. This is a new Unity project, not a released port.

Pinned Unity 6.3 LTS 6000.3.30f1 / URP 17.3. Use the same logical 8x8 grid and continuous 3D camera; physics never determines game outcomes. First engine-independent C# slice ports grid, range, LOS, route tie-breaking and heights; actual JS drives reference fixtures, with a standalone .NET 8 verifier. Full combat, mining, skills, AI, progression, save compatibility, multiplayer and UI are still migration work; do not change their rules. Use the actual current source's 3500 goal rather than an earlier design value.

Use the native Blender V022 source and painted material, not the 16 flattened images. A licensed Unity Editor run is necessary before a Web build or iPhone test. Do not publish to existing BETA until parity, performance and device gates pass.
