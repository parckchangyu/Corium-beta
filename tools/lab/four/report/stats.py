import json,sys,math,itertools
from statistics import mean,stdev
from collections import Counter,defaultdict
def read(path):
 with open(path) as f:return json.load(f)
meta=read('live-meta.json')
roster={x['id']:x for x in meta['roster']}
fs=['union','black_comet','astra','monarch']
names=['연합군','블랙코멧','아스트라','모나크']
def path(s):return s+'/'+s+'.json'
def rate(r):return r['sum']*100/r['n']
def ci(r):return 196*math.sqrt(max(0,r['sq']/r['n']-(r['sum']/r['n'])**2)/max(r['n']-1,1))
def offset(g,k):return rate(g['units'][k])-rate(g['factions'][roster[k]['faction']])
def details(g):
 print('matches',g['games'],g['reasons'],g['outcomes'],'out',g.get('excluded',0))
 for f in fs:
  d=g['factions'][f]
  print(f,*(round(x,2) for x in [rate(d),ci(d),50*d.get('carrier-destroyed',0)/d['n'],50*d.get('ore-goal',0)/d['n'],d['deploys']/d['n']/2,d['alive']/d['deploys'],d['damage']*100/d['spent'],sum(abs(offset(g,i)) for i,u in roster.items() if u['faction']==f)/20]),'vs',*(round(rate(g['matchups'][f+'/'+t]),1) for t in fs if t!=f))
def summarize(s):
 data=read(path(s));a,b=data['groups'].values()
 for g in (a,b):details(g)
 for f in fs:
  ks=[k for k,v in roster.items() if v['faction']==f]
  print(f,' '.join('%s:%+.1f/%+.1f'%(k,offset(a,k),offset(b,k))for k in ks))
 for cat in ['mov','rng']:
  for i in sorted(set(v[cat] for v in roster.values())):
   ids=[k for k,u in roster.items() if u[cat]==i]
   print(cat,i,len(ids),*(round(mean(offset(g,k)for k in ids),2) for g in [a,b]))
 for skill in meta['skills']:
  ids=skill['holders']
  if skill['kind']=='active' and ids and skill['id']!='C09':
   print(skill['id'],skill['name'],len(ids),*(round(mean(offset(g,k)for k in ids),2) for g in (a,b)),a['skills'].get(skill['id'],{}).get('casts',0))
if __name__=='__main__':
 for f in sys.argv[1:]:summarize(f)
