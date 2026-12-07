# CORIUM Three BETA v1.309 — million-match follow-up and concise Union names

Approved after the [100만 경기 연구](https://github.com/parckchangyu/Corium-beta/actions/runs/47734077823), based on v1.239's observational AI data. Three price changes only; all other costs, stats, faction and personal abilities, rules, and character IDs/art are unchanged. B14 still has unusually strong cargo-interdiction contribution. B12/A14 are cost-reduction candidates; causal improvement remains to be confirmed. Preserve all historical research snapshots under their original names and balance hashes. New shipped balance: 3ee67c68b8cf0439489a1f31c22c8146e5d3bb2a7ca5719072dbbe178cc0a279.

Union display names contain at most six Unicode characters including the space. Shorter names preserve the roster's international character; they do not change the character models or ethnicity. Existing ID-based saves and unlocks retain their identities. The four affected active lore passages use the new short names.

| ID | Previous name | New name | Previous cost | New cost |
|---|---|---|---:|---:|
| U01 | 조너선 머서 | 존 머서 | 235 | 235 |
| U02 | 아다에제 오코예 | 아다 오코예 | 215 | 215 |
| U04 | 나디아 만수르 | 나디아 누르 | 220 | 220 |
| U05 | 가브리엘 모라이스 | 루카스 리마 | 195 | 195 |
| U08 | 잉그리드 달 | 잉가 달 | 215 | 215 |
| U09 | 클라라 바이스 | 클라라 볼프 | 245 | 245 |
| U10 | 마테오 바르가스 | 마테오 레온 | 220 | 220 |
| U12 | 사미르 파루크 | 사미르 알리 | 230 | 230 |
| U13 | 완지루 은조로게 | 니아 키마니 | 220 | 220 |
| U14 | 파리드 라흐마니 | 파리드 아민 | 190 | 190 |
| U18 | 엘리야 아사레 | 엘리 아사레 | 185 | 185 |
| U19 | 마르타 코발스카 | 마르타 노박 | 155 | 155 |
| B12 | 까칠 | 까칠 | 225 | 210 |
| B14 | 잔챙이 | 잔챙이 | 225 | 245 |
| A14 | 에사리엘 | 에사리엘 | 195 | 185 |

The Three renderer version is v1.309, while the frozen JS gameplay engine stays v1.241. The pre-existing v1.308 duplicate local variable in the Astra carrier renderer was renamed without changing geometry. CI now explicitly verifies that the approved roster may differ from the frozen baseline only by display name and cost; the original gameplay-code guard remains. Full CI/browser deployment and new match validation are separate.
