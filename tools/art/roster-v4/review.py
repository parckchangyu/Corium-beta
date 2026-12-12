"""Build the Korean review roster from a coastal 1M report zip and the live game."""
import json,re,sys,zipfile
from pathlib import Path
from decimal import Decimal,ROUND_HALF_UP
out=Path('design/roster-v4')
brief=json.loads((out/'lineup.json').read_text())
with zipfile.ZipFile(sys.argv[1]) as zip:
    report=json.loads(zip.read('summary.json'))
assert report['completedGames']==1000000
assert report['source']=='83b87ce3bde65bc9ccae0c527de3532d55650e3e'
game=Path('dist/territos')
roster=json.JSONDecoder().raw_decode((game/'captains.js').read_text().split(' = ',1)[1])[0]
by_id={x['id']:x for x in roster}
actives=dict(re.findall(r"define\('([^']+)','([^']+)'",(game/'factions/actives.js').read_text()))
traits=dict(re.findall(r"(?:trait|attack|heal)\('([^']+)','([^']+)'",(game/'factions/abilities.js').read_text()))
roles=dict(re.findall(r"register\('([^']+)',\{id:'[^']+',name:'([^']+)'",(game/'factions/roles.js').read_text()))
assert len(by_id)==len(brief['units'])==60
assert set(by_id)==set(report['unitStats'])=={x['id'] for x in brief['units']}
lines=['''# CORIUM　/　60인 리디자인 검수표

**시즌 1 · 베타 1.323 · 디자인 04**

아래는 새 원화의 제작 지시와 현재 전투 데이터다. 새 모델로 교체되기 전까지 게임에서 보이는 외형은 기존 버전이다. 세력의 역사, 이름, 병과, 스킬과 전투 수치는 유지한다. 나이는 새 인물 설정이며 숫자가 없는 경우 연령대만 적었다.

[연합군](#연합군)　·　[블랙코멧](#블랙코멧)　·　[아스트라](#아스트라)　·　[트루퍼](#트루퍼)

**점수 읽는 법**　해안부두 1단계 A/C, 명령 30초, 연구소 100만 경기에서 해당 유닛이 편성된 쪽의 승점 비율이다. 승리 1점과 무승부 0.5점을 더해 편성 횟수로 나눴다. 같은 세력끼리의 경기도 포함한다. 출격은 실제 투입 횟수다. 조합과 전략의 영향을 받으며, 예측 치명타 제압 변경 전의 기록이다. [실험 기준 소스](https://github.com/parckchangyu/Corium-beta/commit/83b87ce3bde65bc9ccae0c527de3532d55650e3e)

**전체 기준**　머리 길이의 다섯 배로 발바닥까지 맞춘다. 머리 위 장식과 뿔은 비율 측정에서 제외한다. 전투와 도감에서 같은 인물로 읽혀야 한다. 원화에서 튀어나가는 광선과 잔광은 제거하고 전투 신호에 맞춰 그린다. 토큰은 작은 화면에서도 읽히는 얼굴과 대표 장비, 포트레이트는 눈매와 머리 모양, 세력 표식이 보이는 구도로 만든다.
''']
for prefix,name,innate,art in [
    ('U','연합군','협동','헬멧 없이 머리 모양과 이마선을 전부 드러낸다. 청색 규격 갑주에 밝은 이중 꺾쇠 표식을 쓰고 역할에 따라 장비의 무게 중심을 바꾼다.'),
    ('B','블랙코멧','약탈','폐선 갑판에서 살아가는 해적들이다. 붉은 혜성 문양, 구멍 난 돛천, 녹슨 부품을 몸에 이은 흔적이 드러난다.'),
    ('A','아스트라','공명','인간형 얼굴과 귀, 개별 사슴뿔 실루엣, 결이 다른 직물과 수액빛 잎 표식을 조합한다. 목질은 장비와 보호대에 집중한다.')]:
    lines.extend(['## '+name,'',art+' 세력 패시브는 **'+innate+'**이다.','','| ID | 이름 | 병과 | 사거리 | 액티브 | 점수 | 출격 / 편성 |','|---|---|---|---|---|---:|---:|'])
    details=[]
    for entry in brief['units']:
        key=entry['id']
        if not key.startswith(prefix):continue
        u=by_id[key];m=report['unitStats'][key]
        assert entry['name']==u['name'],key
        score=(Decimal(100*m['wins']+50*m['draws'])/m['n']).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
        personal=[traits[k] for k in u['personalPassives']]
        act=' · '.join(actives[k] for k in u['activeSkills'])
        lines.append(f"| [{key}](#{key.lower()}) | {u['name']} | {u['role']} | {u['attack_type']} {u['rng']} | {act} | {score}% | {m['deployments']:,} / {m['n']:,} |")
        age=entry['age']
        label=str(age)+'세' if isinstance(age,int) else '젊은 성인' if age=='젊은' else age or '성인'
        stats=f"체력 {u['hp']} · 공격 {u['atk']} · 방어 {u['defense']*100:g}% · 속도 {u['spd']} · 이동 {u['mov']} · 출격 비용 {u['cost']}"
        passive=' · '.join([innate,roles[u['role']],*personal])
        details.extend(['',f'<a id="{key.lower()}"></a>',f"### {key}　{u['name']}　/　{label}",'',entry['concept'],'',
            f"- {u['role']} · {u['specialty']} · {u['attack_type']} 사거리 {u['rng']} · 편성 점수 {score}%",
            '- '+stats,'- 액티브　'+act,'- 패시브　'+passive])
    lines.extend(details+[''])
lines.extend(['## 트루퍼','','| 세력 | 원화와 실루엣 | 운반 동작 |','|---|---|---|',
'| 연합군 | 짧은 구리색 머리, 남색 작업복, 아이보리 사각 화물함 | 양쪽 고정대가 맞물린 채 일정한 보폭으로 복귀한다. |',
'| 블랙코멧 | 붉은 두건과 구멍 난 황토색 상의, 구리 의수, 찌그러진 고철 틀 | 한쪽으로 쏠린 화물을 상체로 받친다. |',
'| 아스트라 | 작은 가지뿔과 비취색 천, 씨방 모양 등짐 | 광석 주위로 잎이 오므라들고 걸을 때 상체를 곧게 편다. |',''])
(out/'review.md').write_text('\n'.join(lines))
