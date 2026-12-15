from reportdata import *
from playwright.sync_api import sync_playwright
import os
import re,sys
preview='--preview' in sys.argv
D=aggregate(preview)
if preview:
 if Path('effects.json').exists():D['effects']=read('effects.json')
 if Path('final-meta.json').exists():
  final=read('final-meta.json')
  D['current']={x['id']:x for x in final['roster']}
  D['skills']={x['id']:x for x in final['skills']}
out=Path('printtest.pdf' if preview else os.environ.get('LAB_PDF','/mnt/data/CORIUM-1424-Report.pdf'))
pages=[]
colors=['#1f5eaa','#a33729','#027062','#6e44a8']
def sheet(title,section,content,tint='#006e68'):
 n=len(pages)+1
 pages.append(f"""<section class="sheet" style="--accent:{tint}"><header><span>C O R I U M　 /　 BALANCE LAB</span><span>{section}</span></header>
 <main><h1>{title}</h1>{content}</main><footer><span>연구소 1.424　/　해안부두 스테이지 1　·　{'가상 표본 · 미리 보기' if preview else '2026. 12. 15　·　패치 후보'}</span><b>{n:02d}　/　08</b></footer></section>""")
def table(labels,rows,cl=''):
 def row(tag,ls):return '<tr>'+''.join('<'+tag+'>'+str(v)+'</'+tag+'>'for v in ls)+'</tr>'
 return f'<table class="{cl}"><thead>'+row('th',labels)+'</thead><tbody>'+''.join(row('td',r)for r in rows)+'</tbody></table>'
def numbers(items):return '<div class="big">'+''.join('<div>'+key+'<b>'+str(val)+'</b></div>'for key,val in items)+'</div>'
def note(s):return '<div class="note">'+s+'</div>'
def small(s):return '<p class="small">'+s+'</p>'
def h(s):return '<h2>'+s+'</h2>'
def p(s):return '<p>'+s+'</p>'
def pct(x):return f'{x:.2f}%'
def spread(g):return max(v[0]for v in g['factions'].values())-min(v[0]for v in g['factions'].values())
a,b,c,d=[D[x][y]for y in ['standard','trio']for x in ['old','new']]
E=D['effects']
U=D['current']
faction=lambda k:names[fs.index(k)]
def unit(k):return k+' '+U[k]['name']
def bar(x,y,color):
 a,b=[50+(v-50)*3.33 for v in (x,y)]
 return f'<div class="bar"><i style="left:{min(a,b)}%;width:{abs(b-a)}%;background:{color}"></i><b style="background:#fff;border:2px solid {color};left:{a}%"></b><b style="background:{color};left:{b}%"></b></div>'
def mark(s):return f'<em>{s}</em>'
def change(v,w):return f'{v} → {w}' if v!=w else v
def sdelta(v):return f'{v:+.2f}%p'
def wins(g,f):return g['factions'][f][0]
def move(k):return sdelta(E[k][1])
def gap(g):return f'{spread(g):.2f}%p'
def callout(s):return '<blockquote>'+s+'</blockquote>'
title="네 세력의 승률은 얼마나 가까워졌나"
s=p('기본 능력치로 치른 AI 대전 100만 판 중, 후보를 확정한 뒤 비교하기로 한 728,608판을 집계했다. 일반전과 3기 선출격전은 시작 자원이 달라 각각 비교했다.')
s+=numbers([('일반전 승률 격차',gap(a)+' → '+gap(b)),('3기 선출격전 격차',gap(c)+' → '+gap(d))])
s+=h('일반전　·　300코리움으로 시작')
rows=[]
for f,col in zip(fs,colors):
 x,y=wins(a,f),wins(b,f)
 rows.append([faction(f),pct(x),bar(x,y,col),mark(pct(y)),sdelta(y-x),f'±{b["factions"][f][2]:.2f}%p'])
s+=table(['세력','기존','35%　　　50%　　　65%','후보','변화','후보 오차폭'],rows)
s+=small('빈 점은 기존 승률, 채운 점은 후보 승률이다. 오차폭은 같은 대진에서 진영을 바꾼 두 판을 묶어 계산한 95% 근사치다. 두 조건에서 각각 310,080판을 치렀다.')
s+=h('3기 선출격전　·　1,500코리움에서 세 기의 비용을 차감')
s+=table(['세력','기존','후보','변화','후보 오차폭'],[[faction(f),pct(wins(c,f)),mark(pct(wins(d,f))),sdelta(wins(d,f)-wins(c,f)),f'±{d["factions"][f][2]:.2f}%p'] for f in fs])
s+=small('각 조건에서 54,224판을 치렀다. 첫 세 명만 고정한 뒤에는 AI가 나머지 두 명도 출격시킬 수 있다. 연합군의 협동 효과는 실제로 인접해야 발동한다.')
worst=lambda g:max(g['matchups'].items(),key=lambda kv:kv[1][0])
def particle(f):return '이' if f in [fs[0],fs[1]] else '가'
def remark(g):
 pair,v=worst(g);f,t=pair.split('/')
 return f'{faction(f)}{particle(f)} {faction(t)} 상대 {pct(v[0])}'
s+=note('<strong>가장 기운 대진</strong>　일반전은 '+remark(b)+', 3기 선출격전은 '+remark(d)+'를 기록했다. 평균 승률과 함께 이 대진부터 실제 플레이로 확인할 필요가 있다.')
sheet(title,'01　/　검증 결과',s)
s=p('베타 1.423 수치에서 실험 대상 한 기만 바꿨다. 지도, 진영, 편성, 시드, 스킬과 나머지 능력치는 동일하게 두고 팀이 이긴 비율의 차이를 계산했다.')
s+=callout('이동 4칸은 3칸보다 유리했다. 사거리 3칸은 대각선 공격을 허용하는 2칸보다 불리했다. 두 수치가 모두 높은 유닛을 함께 약화할 근거는 약하다.')
def ek(rows):
 result=[]
 for k,title in rows:
  n,v,*_,w=E[k]
  result.append([title,f'{n:,}',mark(sdelta(v)) if abs(v)>w else sdelta(v),f'{v-w:+.2f} ~ {v+w:+.2f}',sdelta(E[k+'/regular'][1]),sdelta(E[k+'/opening'][1])])
 return table(['비교 조건','대진 쌍','차이','95% 구간 (%p)','일반전','선출격'],result)
s+=h('이동의 가치')+ek([('move-m2','이동 2 대 1'),('move-m3','이동 3 대 2'),('move-m4','이동 4 대 3'),('move-m5','이동 5 대 4')])
s+=small('이동 4·5칸은 해당 30기 전원, 2·3칸은 사거리 2 이상만 포함했다. 5칸과 4칸의 차이는 95% 구간에 0이 포함된다. 이동 1칸이던 린 메이전과 바르카논은 두 차례 편성 평가에서 모두 약해 후보에서 2칸으로 올렸다.')
s+=h('기본 사거리와 공격 방향')+ek([('range-r2','2 대 1'),('range3','3 직선 대 2 일반'),('straight','3 직선 대 2 직선'),('diagonal','2 일반 대 2 직선'),('range4','4 직선 대 3 직선')])
s+=small('2칸 일반은 대각선을 포함한다. 직선 전용 2칸은 실험에서만 썼다. 직선 거리를 한 칸 늘린 효과는 '+move('straight')+'였고, 2칸에서 대각선을 연 효과는 '+move('diagonal')+'였다. 모든 엘리트의 기본 사거리를 유지했다.')
s+=h('이동과 사거리를 함께 바꾼 영향')+ek([('joint-mobile','이동 4+ · 사거리 2+'),('joint-both','이동 3+ · 사거리 3+'),('interaction-both','3+ · 3+ 상호작용')])
s+=small('앞 두 줄은 두 수치를 한 칸씩 낮춘 경우와 비교했다. 상호작용은 두 능력의 개별 효과를 빼고 남는 차이다. 두 집단에 모두 속한 M12의 동시 증가 효과는 '+move('joint-M12')+'로 오차폭이 ±'+f"{E['joint-M12'][-1]:.2f}%p"+'다.')
sheet('사거리와 이동이 모두 길면 유리할까','02　/　대조 실험 120,000판',s)
s=p('총 47종의 설명과 보유자를 확인했다. 액티브 23종 가운데 가장 직접적인 피해·방어 효과 8종의 계수를 조정했다. 개인 패시브 중 고정 회복량을 쓰던 3종은 대상의 최대 체력 비율로 바꿨다.')
s+=h('공용 액티브와 세력 전용 액티브')
def factor(t):
 v=next(value for _,value in t['facts'] if '%' in value or '×' in value)
 return (str(round(100*float(v.split('×')[1])))+'%') if '×' in v else v.split()[-1]
skills={'C01':'공격력 비례 피해','C07':'공격력 비례 보호막','C08':'공격력 증가','FU02':'받는 피해 감소','SU01':'공격력 비례 피해','FB02':'공격력 비례 피해','SA01':'공격력 비례 피해','SM02':'공격력 비례 피해'}
rows=[]
for key,stat in skills.items():
 m,n=D['beforeSkills'][key],D['skills'][key]
 rows.append([m['name'],stat,len(n['holders']),factor(m),mark(factor(n)),f"{b['skills'][key]['casts']:,}"])
s+=table(['기술','효과 기준','보유자','기존','후보','일반전 시전 수'],rows)
s+=small('피해는 방어력 적용 전 기준이다. 생명 흡수는 실제 피해의 50%만큼 회복하고, 심판의 종의 중앙 피해는 표에 적은 계수의 150%다. 거리, 지속 시간, 재사용 주기는 그대로다.')
s+=h('최대 체력에 맞춰 회복하는 패시브')
s+=table(['기술','대상','기존','후보','회복량 예시'],[['응급 처치','인접 아군 엘리트','42',mark('12%'),'체력 400 → 48'],['현장 정비','2칸 내 아군 트루퍼','32',mark('75%'),'체력 40 → 30'],['광맥 착근','광산 인접 시 자신','30',mark('8%'),'체력 300 → 24']])
s+=small('위 예시는 회복 보정 전 수치다. 남은 체력 손실만큼만 회복하며 받는 회복량 보정을 한 번 적용한다. 아르바녹이 광맥 착근으로 회복하는 비율은 6.4%다.')
def avgdelta(group,skill):
 return mean(group['units'][k][0]-wins(group,U[k]['faction']) for k in D['skills'][skill]['holders'])
s+=note('<strong>강타를 조정한 이유</strong>　강타를 가진 12기가 속한 편성의 승률은 각 세력 평균보다 기존 '+sdelta(avgdelta(a,'C01'))+', 후보 '+sdelta(avgdelta(b,'C01'))+' 차이를 보였다. 보유자의 능력치와 비용도 함께 바꿨으므로 이 차이에는 여러 변경의 효과가 섞여 있다.')
sheet('스킬 계수를 어떻게 조정했나','03　/　스킬 47종',s)
def passive(g,i):
 r=g['raw'][fs[i]]
 z=g['passives'][['cooperation','plunder','resonance','succession'][i]]
 if i==0:return pct(100*r['adj2']/(r['adj0']+r['adj1']+r['adj2']))
 val=(z['events'] if i==3 else z['amount'])/r['n']/2
 return f'{val:.2f}'+('회' if i==3 else '')
flavor=[
 '인접한 아군 엘리트 한 기에 공격력과 방어력이 30% 오르고, 두 기 이상이면 50% 오른다. 전선을 지킬 수 있도록 수호 병과의 체력을 높였다.',
 '적 트루퍼가 빈손이면 처치 시 3코리움을 얻고, 운반 중이면 화물의 80%를 빼앗는다. 저비용 출격과 채굴 견제는 유지하고 고철 폭탄과 강타를 가진 엘리트의 초반 화력에 비용을 더 부과했다.',
 '액션이 끝날 때 최대 체력의 4%를 회복하는 공명과 높은 체력, 높은 출격 비용을 유지했다. 생명 흡수의 피해 계수를 낮춰 해당 엘리트의 단독 교전 능력을 조정했다.',
 '일반 이동 2칸부터 속도 +10, 아군 기동 기록이나 깃발에 들어가면 +20을 유지했다. 주력의 이동을 줄이지 않고 체력과 공격력, 출격 비용으로 조정했다. 심판의 종은 기본 피해를 낮추고 중앙 적중 보너스를 살렸다.']
passnames=['협동 +50% 타격 비중','판당 약탈 코리움','판당 공명 회복량','판당 계승 횟수']
for i,f in enumerate(fs):
 keys=sorted(k for k,u in U.items() if u['faction']==f)
 s=p(flavor[i])
 pr=lambda r:f'{mean(r[k]["cost"]for k in keys):.1f}'
 s+=numbers([('평균 출격 비용',change(pr(roster),pr(U))),('일반전 편성 승률',pct(wins(b,f))),('3기 선출격 승률',pct(wins(d,f)))])
 rows=[]
 for k in keys:
  u=U[k];o=roster[k]
  rows.append([k,u['name'],u['role'],*[change(o[t],u[t])for t in ['cost','hp','atk']],str(change(o['mov'],u['mov']))+' / '+str(u['rng']),f"{b['units'][k][0]:.1f}%",f"{d['units'][k][0]:.1f}%"])
 s+=table(['ID','엘리트','병과','비용','체력','공격력','이동 / 거리','편성','선출격'],rows,'units')
 s+=small('수치는 기존 → 후보 순서다. 마지막 두 열은 후보에서 해당 유닛을 5인 덱 또는 첫 세 명에 포함한 팀의 승률이다. 이동 다음의 거리는 기본 공격 사거리다.')
 raw=b['raw'][f]
 s+=note(f'<strong>{passnames[i]}</strong>　{passive(a,i)} → {passive(b,i)}<br>후보 일반전에서 판당 {raw["deploys"]/raw["n"]/2:.2f}회 출격했고, 한 번 출격하면 평균 {raw["alive"]/raw["deploys"]:.0f}초 생존했다.')
 sheet(names[i]+'　·　엘리트 20기',f'0{4+i}　/　능력치와 편성',s,colors[i])
s=h('6개 대진의 상성')
s+=table(['왼쪽 세력의 승률','일반전 기존','후보','선출격 기존','후보'],[[faction(f)+'  vs  '+faction(g),*[pct(x['matchups'][f+'/'+g][0]) for x in (a,b,c,d)]] for f,g in itertools.combinations(fs,2)])
s+=h('함께 편성했을 때 승률이 가장 높았던 두 명')
rows=[]
for f in fs:
 ks=[k for k in b['duos'] if U[k[:3]]['faction']==f]
 key=max(ks,key=lambda k:b['duos'][k][0])
 first,second=key.split('+')
 rows.append([faction(f),U[first]['name']+' + '+U[second]['name'],pct(a['duos'][key][0]),mark(pct(b['duos'][key][0])),f"{b['duos'][key][1]:,}"])
s+=table(['세력','동료 두 명','기존','후보','후보 경기 수'],rows)
s+=small('일반전에서 두 명이 같은 5인 편성에 속한 경기다. 각 세력에서 190쌍을 살핀 뒤 고른 최댓값이며 개별 능력과 동료, 상대 효과를 포함한다. 동시 출격과 조합별 예상 승률 차이는 상세표에서 확인할 수 있다.')
s+=h('100만 판의 구성')
s+=table(['목적','기존','후보','합계'],[['수치 조정','75,696','75,696','151,392'],['독립 검증','364,304','364,304','728,608'],['사거리·이동 대조','여러 조건','—','120,000'],['전체','440,000','440,000','1,000,000']])
s+=small('5인 편성 62,016개와 선출격 3인조 4,560개를 모두 시험했다. 검증군의 5인 편성은 다섯 명이 캡틴을 한 번씩 맡고 진영을 맞바꿔 조건별 10판씩 치렀다. 선출격 조합은 세 상대 세력을 모두 만났다. 모든 상대 덱과의 교차 대전은 포함하지 않았다.')
s+=small('해안부두 1의 8×8 전장에서 캐리어 체력 800, 승리 목표 3,500코리움, 명령 시간 40초, 최대 50라운드로 고정했다. 두 가지 AI 운영 방식의 결과이며 다른 맵과 사람 간 대전에서의 효과는 달라질 수 있다. 무승부는 0.5승으로 계산했다.')
s+=small('1.423 배포본 a227f59c에서 시험을 시작했다. 1.424 배포본 4379cf0f의 전투 코드와 수치가 같고, 원본·후보 48개 시나리오의 재생 결과가 일치했다. 재생 검사는 100만 판에서 제외했다.<br>후보 수치 '+D['new']['hash'][:12]+'　·　시드 14231512 및 14231513')
sheet('상대와 조합에 따라 달라지는 승률','08　/　해석과 실험 범위',s)
html='<html lang="ko"><head><meta charset="utf-8"><title>CORIUM 1.424 · 밸런스 연구소 100만 판</title><style>'+Path('print.css').read_text()+'</style></head><body>'+''.join(pages)+'</body></html>'
Path('print.html').write_text(html)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('LAB_CHROME',None),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--no-zygote','--single-process'])
 page=browser.new_page(viewport={'width':794,'height':1122},locale='ko-KR')
 page.goto(Path('print.html').resolve().as_uri())
 page.emulate_media(media='print')
 page.evaluate("document.fonts.ready")
 dims=page.evaluate("""[...document.querySelectorAll('section')].map(s=>[Math.round(s.querySelector('footer').getBoundingClientRect().top-s.querySelector('main').getBoundingClientRect().bottom),s.querySelector('main').scrollWidth-s.querySelector('main').clientWidth])""")
 print('bottom and width overflow',dims)
 page.pdf(path=str(out),print_background=True,prefer_css_page_size=True)
 browser.close()
 if not preview:assert all(x>=6 and y<2 for x,y in dims)
