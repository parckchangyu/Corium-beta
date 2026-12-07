# CORIUM v1.239 · 1,000,000-match post-price research

Source 83b87ce3bde65bc9ccae0c527de3532d55650e3e, shipped balance a19f7d1a6b28c9d44f0dfc53881d6db69fe5231c2daaec659b138090b874a667. The 22 price changes are already deployed, and all 60 units were reviewed in [the pricing record](coastal-cost-review-v1239.md). This research branch neither changes the live price table nor the player build.

500,000 paired scenarios / 1,000,000 matches. Fixed coastal STAGE 1, A/C opposing sites, 30-second completed command phases, live starting resources and victory rules. One fixed captain/order per unordered five-unit squad, same fixed captain rule as the prior 100k research. All 46,512 legal same-faction squads included. Each new roster cycle shuffles squads with an independent deterministic seed. Pair leg swaps contestants, not site or initiative rules. Six faction matchups including mirrors; 25 ordered pairings of the five existing research controllers (balanced, interdiction, combined economic, combined combat, combined bank), for 150 strata. Independent seeds from the earlier 100k. Only the revised price table is tested, not a split baseline. Pilot 300 games separate from the 1M sample. Public standard hosted runners, no paid/larger runners or external credentials. Research-only branch with 200 contiguous shards of 5,000 games; every shard writes compressed raw records and a manifest, then the final aggregator verifies exact unique match IDs, scenarios, roster coverage, balance/engine hashes and command clocks. Invalid games fail the shard, not count toward the target. Raw artifacts and final report are retained 30 days. Cross-faction, mirrored, strategy, individual unit, unit-pair and full-squad data reported separately. Observational AI outcomes do not prove causal individual unit strength or human balance.

```sh
node tools/lab/coastal-study.mjs plan 500000
node tools/lab/coastal-study.mjs run 500000 0 200 ./shard-0
node tools/lab/coastal-study.mjs aggregate 500000 ./all-shards ./report
```
