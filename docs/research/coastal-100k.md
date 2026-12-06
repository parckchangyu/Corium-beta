# Coastal STAGE 1 · 100,000-match research

Pinned game source: a2e80266aed04ee4c4f195a0c907fb537ea142d2 (BETA v1.236); pinned balance f30781c649501283b7f1cebe56a7fda9948d792b5a461bda655fe3fedfc55b5e. Research branch only. Fixed A/C sites, first seat initiates; swap contestants for each paired match. Full 30-second completed command windows. No captain permutations; one deterministic first card per unordered five-elite squad. All 46,512 squads covered, not every possible opposing pair. Six faction matchups (including mirrors), 25 ordered controller combinations across five real engine policy/investment variants. No stat or skill changes. All results must pass exact pair, clock and roster coverage checks. Invalid/timeout matches fail the shard rather than count as completed. Artifacts contain only simulated public game data.

Run locally with Node 24 or use the branch-only standard runner workflow:

    node tools/lab/coastal-study.mjs plan 50000
    node tools/lab/coastal-study.mjs run 50000 0 1 ./coastal-output
    node tools/lab/coastal-study.mjs aggregate 50000 ./coastal-output ./coastal-report

Separate mirror and cross-faction statistics; raw per-match records are compressed, with a verified aggregate and squad/unit-pair statistics. These are AI-controlled samples, not human play, and no automatic patch is promoted.
