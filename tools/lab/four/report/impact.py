from stats import *
def measure(reach):
 terms=defaultdict(list)
 for row in reach['data']:
  kind=row['kind'];k=row['id'];u=roster[k];r,m=u['rng'],u['mov']
  x={name:[mean(v) for v in zip(*rows)] for name,rows in row['arms'].items()}
  def delta(label,termspec,subset):
   effects=[sum(x[name][i]*w for name,w in termspec.items()) for i in range(8)]
   for t in [label,*[label+'-'+e for e in subset]]:
    for suffix in ['','/opening' if row['opening'] else '/regular']:
     terms[t+suffix].append(effects)
  if kind=='arc':
   delta('straight',{'actual':1,'line2':-1},[k])
   delta('diagonal',{'short':1,'line2':-1},[k])
   delta('range3',{'actual':1,'short':-1},[k])
  if kind=='four':delta('range4',{'actual':1,'short':-1},[k])
  if kind in ('runner','factor'):
   delta('move',{'actual':1,'slow':-1},['m'+str(m),k,('high' if m>=4 else 'low'),('melee' if r==1 else 'ranged')]+(['both'] if m>=3 and r>=3 else [])+(['mobile'] if m>=4 and r>=2 else []))
  if kind=='factor':
   keys=[k,'r'+str(r),'m'+str(m)]
   if r>=3 and m>=3:keys.append('both')
   if m>=4:keys.append('mobile')
   delta('range',{'actual':1,'short':-1},keys)
   delta('joint',{'actual':1,'both':-1},keys)
   delta('interaction',{'actual':1,'both':1,'slow':-1,'short':-1},keys)
 d={}
 for key,rows in terms.items():
  mu=[round(mean(col)*(100 if i<4 else 1),4) for i,col in enumerate(zip(*rows))]
  se=round(stdev(r[0]for r in rows)*196/math.sqrt(len(rows)),4)
  d[key]=[len(rows),*mu,se]
 return d
if __name__=='__main__':
 a=read(path('reach'));d=measure(a)
 json.dump(d,open('effects.json','w'))
 for key in ['move-high','move-low','move-melee','move-ranged','move-m2','move-m3','move-m4','move-m5','range-r2','straight','diagonal','range3','range4','move-both','range-both','joint-both','interaction-both','joint-mobile','interaction-mobile']:
  print(key,d.get(key))
