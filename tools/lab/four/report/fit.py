from stats import *
def write(name,stats,power,movement=None,ranges=None):
 table={'healing':{'medic':.12,'workshop':.75,'root':.08},'power':power,'movement':movement or {},'range':ranges or {},'stats':stats}
 s='{\n'+',\n'.join('  "'+key+'": '+json.dumps(v)for key,v in table.items()if key!='stats')+',\n  "stats": {\n'+',\n'.join('    "'+k+'": '+json.dumps(val)for k,val in stats.items())+'\n  }\n}\n'
 for path in [name+'.json','tools/monarch/trial-values.json']:
  open(path,'w').write(s)
 for f in 'UBAM':
  print(f,[round(mean(x[i] for k,x in stats.items()if k[0]==f),1)for i in range(3)])
def clip(v,a,b):return min(b,max(v,a))
def price(v):return clip(round(v/5)*5,120,300)
def adjust(gg,k):
 a,b=[offset(gg[x],k) for x in ['standard','trio']]
 e=(a*.71+b*.29)*(.45 if a*b<0 else 1)
 return math.copysign(clip(abs(e)-.65,0,8),e)
if __name__=='__main__':
 data=read(path('base-train'))['groups']
 base={'U':(1.095,1.145,.97),'B':(.974,.986,1.03),'A':(1.01,1.04,1.01),'M':(.93,.92,1.025)}
 power={'C01':.84,'C07':1.02,'C08':.60,'FU02':.30,'SU01':1.1,'FB02':.68,'SA01':.66,'SM02':.60}
 st={}
 for k,u in roster.items():
  a,b,c=base[k[0]]
  e=adjust(data,k);skills=set(u['activeSkills'])
  if skills&{'C01'}:e-=2.
  if skills&{'FB02','SA01','SM02','SU01'}:e-=1.
  if skills&{'C07'}:e+=.4
  h=round(u['hp']*clip(a-.013*e,.81,1.22))
  t=round(u['atk']*clip(b-.016*e,.81,1.26))
  p=price(u['cost']*clip(c+.018*e,.83,1.22))
  st[k]=[h,t,p]
 write('pilot',st,power)
