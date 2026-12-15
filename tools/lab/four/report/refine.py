from fit import *
data=read(path('trial-train'))['groups']
old=read(path('base-train'))['groups']
pilot=read('pilot.json')
effects=read('effects.json')
st={}
# Preserve the formation, raiding, restoration, succession and class mechanics.
# Price and per-unit durability are distinct levers. No mobility tax across all users.
base={'U':(1.049,1.065,1.011),'B':(1.003,1.008,1.010),'A':(.995,.992,1.018),'M':(.958,.955,1.008)}
power={'C01':.63,'C07':1.15,'C08':.62,'FU02':.32,'SU01':.85,'FB02':.53,'SA01':.48,'SM02':.46}
movement={'U11':2,'A10':2}
assert effects['move-m2'][1]>effects['move-m2'][-1]
for k,u in roster.items():
 a,b,c=base[k[0]]
 e=adjust(data,k)*.84+adjust(old,k)*.16
 skills=set(u['activeSkills'])
 if 'C01' in skills:e-=1.42
 if skills&{'FB02','SA01','SM02','SU01'}:e-=1.48
 if skills&{'C07'}:e+=.32
 if k in movement:e+=4.4
 e=clip(e,-5,6)
 oh,ot,op=pilot['stats'][k]
 h=round(oh*(a-.018*e))
 t=round(ot*(b-.021*e))
 p=price(op*(c+.021*e))
 st[k]=[h,t,p]
# Retain a viable baseline body for each expensive single-unit choice.
for k,floor in [('A05',286),('A11',260),('M12',190),('M05',230),('B12',175)]:
 st[k][0]=max(st[k][0],floor)
# Avoid stacking the two cheapest breakpoints with a simultaneous mobility increase.
st['U11']=[286,195,205]
st['A10']=[430,165,250]
for k,floor in [('A01',245),('A03',220),('A18',205),('A20',210),('A14',200)]:
 st[k][2]=max(floor,st[k][2])
write('final',st,power,movement)
for i in 'UBAM':
 print(' '.join(k+':'+','.join(map(str,st[k]))for k in st if k[0]==i))
