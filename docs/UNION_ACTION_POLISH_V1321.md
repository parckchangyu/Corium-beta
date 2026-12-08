# Union action polish v1.321
- Preserve the SHA-pinned GLB geometry, original UV/textures, 15-joint rigs and 13 canonical clips.
- U01–U20 each have a separate weapon/role profile and three impact variations (60 presentation variants), sampled at real battle time. These are procedural/additive poses, not 60 new exported GLB animation clips.
- Existing strike timestamps, damage, volley count, cell movement, cooldowns and saves remain authoritative. Attack anticipation uses the existing windup and strikes begin at the original damage cue. Transitions use per-instance quaternion interpolation.
- Fused two-hand weapon meshes retain constrained arms. Ground contact correction samples foot-region vertices; full deformation and physical iPhone performance still require visual review.
- Field actor/carrier pixel target density .88 CSS ratio cap (previous .62), 20 luminance bands (previous 13), no whole-world downsampling. The selected model's body material is unchanged; only a one-texel depth-tested exterior silhouette is drawn.
- Release gate retains all twenty unit event reviews, all four deployment directions and real delayed-GLB first-frame checks. A04's exact existing art-only revision is permitted without changing any combat field.
