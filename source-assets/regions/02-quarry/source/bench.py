# Stones rooted on the continuous summit surface, including the four corners.
from mathutils.bvhtree import BVHTree
surface5=BVHTree.FromPolygons(v,faces)
rng.seed(522)
G=Group()
for j in range(115):
 t=U(-pi,pi)
 outer=U(.06,1.74)
 for k in range(18):
  a=t+U(-.061,.061);r=radius(a)+outer+U(-.39,.43)
  x=r*cos(a);y=r*sin(a)
  if max(abs(x),abs(y))<5.54 and buffer(x,y)<.28:continue
  loc,norm,idx,dist=surface5.ray_cast(Vector((x,y,4)),Vector((0,0,-1)))
  if loc is None:continue
  size=U(.055,.246) if k<4 else U(.025,.107)
  start=len(G.v)
  slab(G,x,y,0,size*1.27,size*U(.42,.95),size*1.27,a+1.19,choice([rock,rock,stones[1],stones[2],stones[5]]),.27,7)
  for i in range(start,len(G.v)):
   X,Y,Z=G.v[i];pZ=loc.z+size*U(.17,.42)+Z-((X-x)*norm.x+(Y-y)*norm.y)/max(.52,norm.z)
   G.v[i]=(X,Y,min(pZ,.48*field_limit(X,Y)-.1))
# Small outcrops key into the lower cliff, below the level of the crown.
for q in range(52):
 t=U(-pi,pi);d=U(1.47,4.89)
 for l in range(9):
  a=t+U(-.105,.105);dd=d+U(-.52,.74)
  loc,normal,_,_=surface5.ray_cast(Vector((13*cos(a),13*sin(a),-dd)),Vector((-cos(a),-sin(a),0)))
  if loc is None:continue
  w=U(.11,.47)
  slab(G,loc.x-w*.43*cos(a),loc.y-w*.43*sin(a),loc.z,w,w*U(.65,1.45),w*U(1.82,3.43),a+.58,rock,.26,8,True)
G.make('Graded slope / talus',near)
rng.seed(885)
G=Group()
for k in range(115):
 x=U(-4.74,4.74);y=U(-4.74,4.74)
 if abs(x-.46*y+.44*sin(.98*y+.7)-choice([-1.16,2.05]))>.86 or (buffer(x,y)<0 and max(abs(x),abs(y))>3.45):continue
 for j in range(9):
  a=x+U(-.24,.24);b=y+U(-.25,.25);size=U(.035,.16);c=height(a,b)+exterior(a,b)
  slab(G,a,b,c+size*.15,size,size*U(.18,.43),size*.92,1.05+U(-.3,.3),choice(stones),.21,6)
G.make('Weathered flakes in surface bedding',details)
# Low, non-blocking miniature flint trails, with dry grass growing from the cracks.
rng.seed(41403)
flakes=Group();sprigs=Group()
for X,Y in [(-2.86,2.08),(-2.75,-1.1),(1.62,2.83),(2.85,-2.25),(-4,-3),(3.7,3.6),(.85,-3.2)]:
 for q in range(11):
  x=Y+U(-.36,.36);y=X+U(-.52,.52)
  if any(hypot(x-j+3.5,y-i+3.5)<.68 for i,j in D['mines']):continue
  if max(abs(x),abs(y))>3.48 and min(abs(x),abs(y))<2.28:continue
  for j in range(4):
   a=x+U(-.132,.132);b=y+U(-.092,.092);z=height(a,b)+exterior(a,b)
   w=U(.022,.089)
   slab(flakes,a,b,z+.31*w,w,w*U(.35,.75),w*.97,1.1+U(-.54,.54),choice(stones),.16,6)
  if q%2:continue
  for j in range(12):
   a=x+U(-.04,.04);b=y+U(-.03,.03);z=height(a,b)+exterior(a,b)-.009
   h=U(.044,.115);dx=U(-.085,.043);dy=U(-.036,.07)
   sprigs.put([(a-.006,b,z),(a+.006,b,z),(a+dx*.27+.007,b+.53*dy,z+.68*h),(a+dx,b+dy,z+h),(a+dx*.27-.006,b+.53*dy,z+.68*h)],[(0,1,2,3,4)],choice(straw))
flakes.make('Iron shale chips',details);sprigs.make('Alpine dry tufts',details)
# Break the outer shoulders into offset rows of flaking shale.
rng.seed(7002)
G=Group()
for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]:
 for u,w,scale in [(4.92,3.67,.53),(4.63,4.69,.32),(3.19,4.88,.38),(4.92,2.85,.24)]:
  if sx<0:u,w=w,u
  for j in range(21):
   x=sx*(u+U(-.36,.33));y=sy*(w+U(-.42,.4))
   loc,normal,_,_=surface5.ray_cast(Vector((x,y,4)),Vector((0,0,-1)))
   if loc is None:continue
   size=scale*(U(.46,1.15) if j<5 else U(.10,.47))
   k=len(G.v)
   slab(G,x,y,loc.z+size*U(.23,.84),size,size*U(.54,1),size*2.6,1.22+U(-.46,.46),rock,.21,7,True)
   for i in range(k,len(G.v)):
    X,Y,Z=G.v[i];G.v[i]=(X,Y,min(Z,.54*field_limit(X,Y)-.028-.05*abs(sin(X*12+Y*4))))
G.make('Hematite shoulder ridges',near)
# Shallow flaking patches, on the same bias as the art. No upright props in the approaches.
rng.seed(917)
chips=Group()
for x,y in [(-4.55,-2.29),(-4.3,.61),(-1.85,4.53),(.44,4.3),(3.12,4.51),(4.56,2.21),(4.44,-1.31),(2.53,-4.29),(.32,-4.72),(-2.73,-4.12)]:
 for k in range(rng.randint(23,53)):
  q=U(-.91,.91);f=U(-.32,.32);a=x-q*.47-f*1.16;b=y+q*.8-f*.65
  w=U(.025,.18 if k<8 else .073)*(1-.53*abs(q))
  if max(abs(a),abs(b))<4.11:w*=.44
  loc,norm,_,_=surface5.ray_cast(Vector((a,b,4)),Vector((0,0,-1)))
  if loc is None:continue
  start=len(chips.v)
  slab(chips,a,b,loc.z+.21*w,w*1.08,w*U(.33,.75),w*.9,2.06+U(-.6,.6),choice(stones),.26,6)
  for i in range(start,len(chips.v)):
   X,Y,Z=chips.v[i];chips.v[i]=(X,Y,Z-((X-a)*norm.x+(Y-b)*norm.y)/max(.58,norm.z))
chips.make('Shale at the edge of the working floor',details)
