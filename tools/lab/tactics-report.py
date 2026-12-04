import json,gzip,csv,subprocess,sys,statistics as st
"""Build the v1.10 field report from the published raw match records."""
from collections import defaultdict,Counter
from pathlib import Path
D=Path('docs/research/tactics-v110');names={'union':'연합군','black_comet':'블랙코멧','astra':'아스트라'}
def rows(pattern):
 return [json.loads(line) for path in sorted(D.glob(pattern)) for line in (gzip.open(path,'rt') if path.suffix=='.gz' else path.open())]
def reports(part,variants,extra=()):
 cmd=['python3','tools/lab/faction-report.py',str(D),part,*variants,*extra]
 return [json.loads(l) for l in subprocess.check_output(cmd,text=True).splitlines()]
def pct(a,b):return f'{a/b*100:.1f}%' if b else '—'
selected=sys.argv[1]
T=reports('train',['skirmish','relay','flotilla','moderate'])
H=reports('holdout',['legacy','moderate',selected],['--baseline','moderate','--paired-ci'])
C=reports('control',['legacy',selected])
assert [r['games'] for r in T]==[324]*4 and [r['games'] for r in H]==[648]*3 and [r['games'] for r in C]==[108]*2
(D/'results.json').write_text(json.dumps({'train':T,'holdout':H,'control':C},indent=2,ensure_ascii=False)+'\n')
legacy,core,final=H
text=['# v1.10 전술 · 검증 기록','','병과 도입 전 50라운드 실험 기록이다. [현재 30라운드 실험](../roles-v110/round30/README.md).','',
'같은 시드, 상대 세력, 덱과 지휘 정책으로 양쪽 자리를 교환했다. 일반 출격은 300 코리움으로 시작한다. 조합 실험은 양측에 1,500을 주고 실제 가격으로 3기를 출격시킨다. 대상은 스테이지 1–9의 세력 간 1대1이다. 보스와 미러전은 별도 집계했다. 아래 비율은 승패가 정해진 경기 기준이다.','',
'| 독립 검증 (각 648경기) | 연합군 | 블랙코멧 | 아스트라 | 최고·최저 격차 | 종료 사유 |','|---|---:|---:|---:|---:|---|']
for label,r in zip(['v1.00 기준','v1.10 1차 후보','v1.10 채택'],H):
 text.append('| '+label+' | '+' | '.join(f"{r['factions'][k]['rate']*100:.1f}%" for k in names)+f" | {r['gap']*100:.1f}%p | "+', '.join(f'{k} {v}' for k,v in r['reasons'].items())+' |')
text+=['','## 조정 과정','',
'기존 엔진에서 먼저 측정한 실험은 [v1.00 예비 실험](../faction-v101/README.md)에 있다. 좌표 공격을 도입한 초기 실험에서는 원정대가 확장 비용을 과소평가해 승리 자금을 남기지 못했다. 후반 자금이 쌓이면 증설을 줄이고, 4라운드 간격으로 위험한 광산의 경로를 재평가하도록 했다. 캠페인 초반에는 경로 변경을 늦춘다.','',
'최종 고정 엔진은 기지 보호, 대장 채굴 50, 50라운드 정산, 한 광산 출발을 포함한다. [1차 조정](first-pass/README.md)에서 격차가 작았던 후보도 새 시드에서 블랙코멧이 62.2%로 앞섰다. 2차 조정에서는 162대진을 진영 교대로 치르며 세력별 협동·공명·약탈 강도를 함께 비교했다.','',
'| 조정 후보 | 협동 1인당 | 공명 | 약탈 | 세력 승률 격차 |','|---|---:|---:|---:|---:|']
config=json.loads((D/'candidates.json').read_text())
for r in T:
 v=config['variants'][r['variant']];text.append(f"| {r['variant']} | {100*v['factions']['union']['perAlly']:g}% | {100*v['heal']:g}% | {100*v['factions']['black_comet']['cargoRate']:g}% | {r['gap']*100:.1f}%p |")
text+=['',f'선정한 {selected}는 60기 전체 기본 스탯·출격 비용과 개인 패시브를 유지한다. 검증 시드는 36985220이며, 후보 선택과 분리했다. 매치업별 진영 교대 부트스트랩 95% 구간, 추천 덱 및 일반 덱별 격차는 [집계 원본](results.json)에 기록했다.','', '## 전투 판정과 경제','']
raw=rows(selected+'-holdout-*.gz');base=rows('legacy-holdout-*.gz');units=defaultdict(Counter);lives=defaultdict(list)
for g in raw:
 for k,v in g['tactics']['units'].items():units[k].update(v)
 for u in g['survival']:lives[u['id']].append(u['seconds'])
def attacks(u):return sum(u[k] for k in ['hit','predicted','graze','evade','outside','blocked','miss','protected'])
with (D/'elite-outcomes.csv').open('w') as f:
 w=csv.writer(f,lineterminator="\n");w.writerow(['id','attack_orders','damaging_orders','moves','arrivals','guard_orders','intercepts','guard_actual_hp','normal','prediction','graze','evade','miss','outside','blocked','base_protected','total_ordered_hp_damage','mean_lifetime_s'])
 for k,u in sorted(units.items()):
  w.writerow([k,*[round(u[x],3) for x in ['orders','landed','moves','arrivals','guards','intercept','guardDamage','hit','predicted','graze','evade','miss','outside','blocked','protected','damage']],round(st.mean(lives[k]),2)])
total=sum(units.values(),Counter());n=attacks(total)
text+=['| 타격 판정 | 횟수 |','|---|---:|']
for k,label in [('hit','명중'),('predicted','예측 적중'),('graze','스침'),('evade','완전 회피'),('miss','빗나감'),('outside','사거리 이탈'),('blocked','장애물 차단'),('protected','기지 보호'),('intercept','수호 타격')]:text.append(f"| {label} | {total[k]:,} |")
text+=['',f"수호 예약 {total['guards']:,}회 중 {total['intercept']:,}회가 타격으로 이어졌다. 수호 실효 피해량 합계는 {total['guardDamage']:,.0f} HP다. 기본 공격 명령 중 실제 피해를 준 비율은 {pct(total['landed'],total['orders'])}, 이동 목적지 도착률은 {pct(total['arrivals'],total['moves'])}다. [엘리트별 판정과 생존 시간](elite-outcomes.csv)",'']
for lbl,group in [('v1.00',base),('v1.10',raw)]:
 text.append(f"- {lbl} 평균 {st.mean(r['rounds'] for r in group):.1f}라운드, 전투 시계 {st.mean(r['seconds'] for r in group):.0f}초. "+' · '.join(names[id]+' 평균 납품 '+str(round(st.mean([r['deposits'][r['teams'].index(id)] for r in group if id in r['teams']]))) for id in names)+' 코리움.')
text+=['','공격형·수호형 유닛 모두의 개인 패시브 발동 횟수·실효량은 경기별 `passives`에, 실제 출격·생존 시간은 `survival`에 있다. v1.00의 라운드 상한 결과는 기존 시뮬레이터 정책상 미결로 집계했다. v1.10의 50라운드 자원 판정은 정상 승패다. 두 버전의 승률 비교에는 종료 규칙 변경도 포함된다.','']
for f in ['commands-v100','commands-v110']:
 rr=rows(f+'.jsonl')
 assert len(rr)==36
 text.append(f"- {f} 공통 관찰 시나리오 36경기. 기본 공격 명령 적중 {pct(sum(x['landed'] for x in rr),sum(x['orders'] for x in rr))}, 엘리트가 피해를 주지 않은 액션 {pct(sum(x['silentAny'] for x in rr),sum(x['actions'] for x in rr))}, 근접·원거리 명령 실효 피해 {sum(x['melee'] for x in rr):,.0f} / {sum(x['ranged'] for x in rr):,.0f} HP.")
text+=['','## 캠페인과 트루퍼 비교','', '같은 제한적 혼합 지휘 정책을 플레이어 자리에 놓고 스테이지당 6회, 총 60회씩 진행했다. standard는 v1.10 지도·자원·판정과 같은 조건에서 적군의 명령 완화만 해제한 대조군이다. 해안 원정대는 광산을 순차적으로 조사하며 중간중간 자체 자금을 보급에 투자한다. 중·후반부터는 더 많은 엘리트와 수송로 방어를 운용한다. 보스의 동시 출격 제한에는 보스 본체도 포함된다. 난이도 표본은 실제 이용자의 클리어율을 추정하기에는 작다.','', '| 플레이어 승리 | 해안 1–3 | 적철 4–6 | 수액림 7–9 | 보스 10 | 합계 |','|---|---:|---:|---:|---:|---:|']
for f in ['campaign-v100','standard-v110','campaign-v110']:
 rr=rows(f+'.jsonl.gz');assert len(rr)==60
 text.append('| '+f+' | '+' | '.join(str(sum(r['playerWon'] for r in rr if a<=r['stage']<=b))+'/'+str(sum(a<=r['stage']<=b for r in rr)) for a,b in [(1,3),(4,6),(7,9),(10,10),(1,10)])+' |')
for f in ['crew-v100','crew-v110']:
 rr=rows(f+'.jsonl.gz');assert len(rr)==60
 text+=['',f"{f} 동일 세력·덱으로 좌석을 교대했다. 트루퍼 단독 {sum(r['crewOnlyWon'] for r in rr)}승, 혼합 {sum(r['winner'] is not None and not r['crewOnlyWon'] for r in rr)}승, 미결·동점 {sum(r['winner'] is None for r in rr)}회."]
text+=['','## 재현','', '기준판 dist는 커밋 `4c4423a`에서, 비교판은 이번 커밋에서 추출한다. 각 버전의 불변 dist를 인수로 전달한다. 네 분할 프로세스는 각자 결과를 쓴다.','',
'```sh',f'node tools/lab/faction-trials.mjs DIST EXPERIMENT_DIR {selected} holdout 324 0 4',f'python3 tools/lab/faction-report.py EXPERIMENT_DIR holdout moderate {selected} --baseline moderate --paired-ci','python3 tools/lab/parity.py --source DIST --engine webkit','```','','모바일 가로 Chromium과 WebKit에서 실제 명령·토큰·음악·회전을 검사했다. iPhone 실물 및 홈 화면 설치 상태에서의 사용자 검증은 아직 남아 있다.']
(D/'README.md').write_text('\n'.join(text)+'\n')
