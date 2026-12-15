from check import *
base=validated('base-valid')
candidate=validated('trial-valid')
D=differences('base-valid','trial-valid')
R=read(path('reach'))
assert sum(2*validated(k)['count']for k in ['base-train','base-valid','trial-train','trial-valid'])+R['total']==1000000
assert R['balance']==base['balance']
assert len(R['data'])==len({r['i'] for r in R['data']})==18300
for t in D:
 a=base['groups'][t];b=candidate['groups'][t]
 for f in fs:
  assert abs(rate(b['factions'][f])-rate(a['factions'][f])-D[t][f][0])<.0001
  assert a['factions'][f]['n']==b['factions'][f]['n']
  assert all(a[key].keys()==b[key].keys() for key in ['squads','duos','matchups','units','captains','vs','partners'])
  assert all(abs(rate(b['matchups'][f+'/'+o])+rate(b['matchups'][o+'/'+f])-100)<.0001 for o in fs if f!=o)
  for g in (a,b):
   assert sum(s['n']for k,s in g['units'].items()if roster[k]['faction']==f)==(5 if t=='standard'else 3)*g['factions'][f]['n']
  assert a['sites']==b['sites']
print('PASS: one million matches, same deployments assigned, paired difference identity and cross-table totals')
