# Preview-only mineral anchors. Simulation owns the three coordinates and tier.
oreCore=[material('Crystal • facet '+str(k),a,.29,.19,.12) for k,a in enumerate(['833bc4','aa6bf4','7633af','57317c','905bd1','6330a1'])]
oreTop=[material('Crystal • tip '+str(k),a,.22,.08,.26) for k,a in enumerate(['ce94fe','e8ceff','9c64ee','c599f5','905bd1','9d61db'])]
oreb=[material('Crystal • gangue '+str(k),a)for k,a in enumerate(['403648','605069','776481','362d41','624c5c'])]
def prism(G,p,h,w,a,k):
 v=[];v0=Vector(p);lean=Vector((k*cos(a),k*sin(a),1));lean.normalize()
 for t,scale in [(0,.67),(.17,1),(.75,.91)]:
  for j in range(6):
   th=a+.4+j*pi/3
   v.append(tuple(v0+lean*(h*t)+Vector((cos(th)*w*scale,sin(th)*w*scale,0))))
 v.append(tuple(v0+lean*h))
 for j in range(6):
  b=(j+1)%6
  G.put(v,[(j,b,b+6,j+6),(j+6,b+6,b+12,j+12)],oreCore[j])
  G.put([v[j+12],v[b+12],v[18]],[(0,1,2)],oreTop[j])
for no,(ix,iy) in enumerate(D['mines']):
 x,y=place(ix,iy);z=height(x,y);big=no==0;G=Group();f=1 if big else .7
 for j in range(13):
  a=2*pi*j/13;r=U(.21,.32)*f
  slab(G,x+r*cos(a),y+r*sin(a),z+U(.04,.16)*f,U(.095,.16)*f,.12*f,.21*f,a,choice(oreb),.18,6)
 slab(G,x,y,z+.16*f,.32*f,.32*f,.2*f,0,oreb[1])
 for j in range(9 if big else 3):
  a=j*2.399+ix*.4;r=(.17 if j<5 else .27)*f if j else 0
  h=(.77 if not j else U(.42,.56)if j<5 else U(.2,.28)) if big else (.37 if not j else .205)
  prism(G,(x+r*cos(a),y+r*sin(a),z+.09*f),h,(.15 if not j else .1 if j<5 else .064)*f,a,.07 if not j else .26)
 o=G.make(('Rich 'if big else 'Small ')+str(no+1)+'  /  '+str((ix,iy)),mines);o['cell']=[ix,iy]
