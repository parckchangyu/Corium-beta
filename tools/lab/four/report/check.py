from stats import *
from pathlib import Path
def validated(label):
 x=read(path(label));valid=label.endswith('valid')
 assert x['source']=='4ca2c544129d5239cb65ec0a0ce4f476d4a27822' and x['page']=='a227f59c1156d55d23dbf27ce9043b1ecaca36c1'
 assert x['count']==(182152 if valid else 37848)
 assert x['engine']==('4cf9aceeb3d50a3332758c7c01b806a1dadf1a252be319591c7f56365776008a' if label.startswith('base') else '7d1d54fee05b8062c1fac31281233b9f542c0257f4edbad8d86c24d58fa20e08')
 pairs=Path(path(label)+'.pairs').read_bytes()
 assert len(pairs)==x['count'] and max(pairs)<=4
 for t,g in x['groups'].items():
  assert not g.get('excluded') and not g['outcomes'].get('timeout')
  assert g['games']==sum(g['outcomes'].values())==sum(g['reasons'].values())
  assert (len(g['units']),len(g['captains']),len(g['duos']),len(g['matchups']))==(80,80,760,12)
  assert sum(v['n'] for v in g['factions'].values())==g['games']
  assert sum(v['sum'] for v in g['factions'].values())*2==g['games']
  assert sum(g['sites'].values())==g['games']
  if t=='standard':
   assert len(g['squads'])==62016
   assert set(s['n'] for s in g['squads'].values())=={5 if valid else 1}
   if valid:
    assert set(s['n'] for s in g['captains'].values())=={3876}
    assert set(s['n'] for s in g['units'].values())=={19380}
  else:
   assert len(g['squads'])==4560 and len(g['trioOpponents'])==13680
   assert set(s['n'] for s in g['trioOpponents'].values())<=({3,4} if valid else {1})
 return x
def differences(baseline,patched):
 x,y=[Path(path(z)+'.pairs').read_bytes() for z in (baseline,patched)]
 pairs=[(0,1),(1,2),(2,3),(3,0),(0,2),(1,3)]
 bounds=155040 if baseline.endswith('valid') else 31008
 diff={}
 for g,start,end in [('standard',0,bounds),('trio',bounds,len(x))]:
  data=defaultdict(list)
  for i in range(start,end):
   l,r=pairs[i%6]; change=(y[i]-x[i])*25
   data[fs[l]].append(change)
   data[fs[r]].append(-change)
  diff[g]={k:[round(mean(vals),4),round(1.96*stdev(vals)/math.sqrt(len(vals)),4)] for k,vals in data.items()}
 return diff
if __name__=='__main__':
 for name in sys.argv[1:]:
  z=validated(name)
  print(name,z['balance'][:10],z['count']*2,[(t,g['outcomes']) for t,g in z['groups'].items()])
 if len(sys.argv)==5:
  assert sum(2*validated(k)['count'] for k in sys.argv[1:])+read(path('reach'))['total']==1000000
  print(differences('base-valid','trial-valid'))
