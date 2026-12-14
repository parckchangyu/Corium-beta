"""Build the complete top as one material. Regenerate these files only when the palette or painting changes."""
import numpy as np, json
from PIL import Image
from pathlib import Path
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
OUT=Path(__file__).resolve().parent.parent/'art';OUT.mkdir(exist_ok=True)
rng=np.random.default_rng(20418)
preset={}
for name,w in {'R':(84,7,3,6),'P':(19,70,2,9),'H':(15,4,65,16),'C':(24,10,9,57),'RP':(50,40,2,8),'RH':(53,6,31,10),'RC':(55,9,5,31),'HC':(20,4,38,38),'PC':(22,38,4,36)}.items():
 for n in range(3):
  bias=[(1,1,1,1),(1.22,.84,1.25,.86),(.83,1.18,.88,1.22)][n]
  v=np.array(w)*bias;preset[name+str(n+1)]=(v/v.sum()).round(5).tolist()
rows=[i.split() for i in [
 'H1 RH1 RC1 P1 RP3 R1 C1 HC1',
 'HC2 H2 RC2 PC1 P2 RP2 R2 C2',
 'R2 RH3 C3 RC3 RP1 P3 RC1 R3',
 'PC2 P1 RP3 R1 RP2 PC3 P2 RP1',
 'RP2 P2 PC1 RP1 P1 RP3 RC2 RH1',
 'R3 RP1 C1 P3 RP2 C3 HC1 H3',
 'RC1 C2 PC3 P2 R2 RH2 H2 HC3',
 'HC2 RH1 RP3 P1 PC2 R1 C2 RH3']]
assert set(sum(rows,[]))==set(preset)
plan=OUT/'quarry-tiles.json'
if not plan.exists():plan.write_text(json.dumps({'basis':['oxide','stone dust','hematite','scree'],'grid':[8,8],'presets':preset,'rows':rows,'span':16,'pixelsPerTile':128,'seed':20418},indent=2))
D=json.loads(plan.read_text());rows=D['rows'];preset=D['presets']
S=D['pixelsPerTile'];N=16*S
Y,X=np.mgrid[0:N,0:N].astype(np.float32)/S-8
def noise(freq):
 n=round(16*freq)
 f=rng.random((n,n),dtype=np.float32)
 return np.asarray(Image.fromarray(f).resize((N,N),Image.Resampling.BICUBIC),np.float32)-.5
def sm(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
a,b,c,d,e,f=[noise(q) for q in [.51,1.37,3.7,10.1,28,73]]
grain=noise(S); sw=a*.45+b*.37+c*.16+d*.08+e*.04+f*.014
u=X+sw*1.42+e*.018
v=Y+(.32*a-.37*b+.22*c-.10*d+.038*e-.012*f)*1.27
# extrapolate outside the board and transition to broken stone at the precipice.
A=np.array([[preset[k] for k in row]for row in rows],np.float32)
edge=sm(4.1,6.25,np.hypot(X,Y)+sw*.81)
W=[map_coordinates(A[:,:,k],[v+3.5,u+3.5],order=1,mode='nearest')*(1-edge)+edge*t for k,t in enumerate([.49,.045,.18,.285])]
def cells(x,y,rate):
 points=rng.uniform(-12,12,(int(24*24*rate**2),2))
 tree=cKDTree(points);h=np.empty_like(x);cr=h.copy()
 color=rng.random(len(points),dtype=np.float32)-.5
 for j in range(0,N,128):
  sl=slice(j,j+128)
  ds,ids=tree.query(np.stack((x[sl],y[sl]),axis=-1),k=2,workers=4)
  cr[sl]=(ds[:,:,1]-ds[:,:,0])*rate; h[sl]=color[ids[:,:,0]]
 return cr,h
cr,h=cells(X+.07*c+.032*d+.018*e+.23*Y,Y-.29*X+.07*c-.025*d+.012*e,2.4)
scr,chip=cells(X+.26*Y+.04*d+.013*e,Y-.02*d-.008*e,10.7)
# weathering along a continuous dipping seam, independent of the grid
sill=v-.46*u+.57*np.sin(1.13*u+.7)+.16*np.sin(2.7*u+.9)+sw*.84
channels=np.abs(sill+1.16+.2*c)
outcrop=np.abs(sill-2.05+.31*np.cos(u*1.6)+.12*d)
beds=sm(1.02,.09,channels)*(.46+.54*sm(-.48,.32,b+.3*c))+sm(1.55,.12,outcrop)*(.38+.62*sm(-.4,.23,a+.31*c))
trail=sm(1.47,.05,np.abs(u+.68*v+.55*np.sin(v*1.12)-.8))
W[1]=.44*W[1]+.39*trail+.155-.21*beds
W[2]=.29*W[2]+.39*beds+.04
W[3]=.65*W[3]+.24*beds
# Fractures, sinuous iron bands, granular patches and quiet lanes in the dust.
vein=np.abs(np.sin(3.2*(.74*u+.69*v)+1.95*sw+1.4*a+.18*d))
mask=sm(.04,.42,W[2]-.09+.22*(.35-vein)+.18*c+.16*d+.12*e)
wobble=.23*b+.24*c+.16*d+.11*e+.04*f
ore=sm(.15,.44,W[2]+wobble+.13*(.52-vein)+.12*h)
dust=sm(.12,.75,W[1]-.50*wobble+.17*a-.13*d+.05*f)
rubble=sm(.18,.5,W[3]+.33*d+.17*e+.25*c+.11*f)
lime=sm(.78,1.,vein-.12*c+.03*d)*sm(.01,.32,W[2])
def mix(a,b,f):return a+(b-a)*f[...,None]
def col(*a):return np.array(a,dtype=np.float32)
rock=mix(col(163,91,61),col(190,122,82),sm(-.32,.12,sw+.37*b))
rgb=mix(rock,col(208,155,106),dust)
rgb=mix(rgb,col(120,88,80),rubble*.63)
rgb=mix(rgb,col(95,73,69),ore*.92)
hard=np.clip(.48+mask*.56+.21*rubble-.56*dust,0,1)
height=.085*a+.06*b+.031*c+.017*d+.008*e+.003*f+.0012*grain
macro=sm(.013,.065,cr+.02*f+.02*e)
micro=sm(.018,.158,scr+.04*f)
height+=hard*(h*.041+.014*macro)+rubble*micro*(.012+.014*chip)+.016*ore-.009*dust
tone=28*a+22*b+20*c+18*d+13*e+10*f+10*grain+(28*h-33*(1-macro))*hard+(.55+rubble)*(24*chip-21*(1-micro))*rubble
tone+=lime*(12+8*b)+sm(.01,.09,cr)*(1-sm(.08,.16,cr))*hard*11
# Embedded angular rock chips with one chipped edge, no obstacle silhouettes.
gx,gy=np.gradient(gaussian_filter(height,.9));tone+=np.clip((gy+gx)*1450,-20,20)
# The fissures and ochre run in the same direction across multiple cells.
stri=np.abs(np.sin(sill*8.3+.4*e+.21*f))
tone+=beds*(13*sm(.6,.97,stri)-23*sm(.29,.015,stri))
rgb+=tone[...,None];rgb+=sm(.41,.46,.51*f+.48*d+.25*e)[...,None]*col(21,24,23)
# Broken ironstone. Bedding and joint sets have different directions and widths.
along=.88*X+.46*Y+.17*a+.07*b+.026*c+.009*d
across=.88*Y-.46*X+.23*a+.12*b+.046*c+.014*d+.005*e
ledge,joint=cells(along*.81,across*1.92,1.63)
expose=sm(.16,.57,.45*beds+.39*W[2]+.13*np.sin(2.1*along+2.9*across+2*b)*sm(.01,.22,beds)+.28*W[3]+.32*a+.28*b+.15*c+.095*d+.055*e-.36*trail)
plate=sm(.016,.082,ledge+.014*e+.01*f)
shelf=expose*plate
steps=across*8+joint*.88+.11*c+.06*d
line=steps-np.floor(steps)
slope=.37*(along%1-.5)+.63*joint
rockcol=mix(col(85,67,66),col(163,114,84),sm(-.48,.48,slope+.51*a+.21*b+.10*c))
rockcol+=((line-.5)*19+14*d+9*e+8*f+15*h-15*sm(.15,0,line))[...,None]
ferric=sm(.08,.31,b+.3*d+.18*e+.44*joint)*sm(.38,.04,line)
rockcol=mix(rockcol,col(219,141,65),ferric*.74)
rockcol=mix(col(58,36,36),rockcol,plate*.7+.30)
rgb=mix(rgb,rockcol,expose*.94)
# Mixtures of dry sand and burnt ochre, pale compressions in the haul path
ochre=sm(-.05,.29,.32*a+.39*b+.18*c+.11*d+.04*e-.16*trail)*(1-expose)
rgb=mix(rgb,rgb*col(1.01,.76,.65),ochre)
rgb=mix(rgb,col(218,170,116)+(a*27+b*24+c*15+grain*14)[...,None],.48*trail*(1-expose))
# Short carbonate threads follow the fractures
seam=sm(.09,.009,np.abs(np.sin(2.81*across+1.26*a+.64*b+.24*c+.056*e)))*sm(.04,.39,-.72*b+.66*d+.2*e+.17*expose)
rgb=mix(rgb,col(241,198,144),seam*.39)
# Relief and occlusion around large flaked edges
rel=expose*(plate*(.030+joint*.026+line*.009)-.018)
height+=rel
dy,dx=np.gradient(gaussian_filter(rel,1.35))
rgb+=np.clip((dy+dx)*4100,-40,41)[...,None]
rgb-=(np.maximum(0,gaussian_filter(rel,5)-rel)*488)[...,None]
# Angular grains form fans below the weathered rock
detritus=sm(.21,.52,.62*gaussian_filter(expose,14)+.43*rubble+.26*b+.18*d+.12*e-.30*trail)
grit=sm(.14,.26,scr+.04*f)*sm(-.09,.08,chip)
rgb+=((52*chip+18*f+16*micro-15)*detritus)[...,None]
height+=.018*grit*detritus
rgb+=((grit-np.roll(grit,2,axis=0))*detritus*36)[...,None]
# Dry olive mineral patina on sheltered outer pockets. Keep the mine approaches quiet.
mottle=sm(.08,.46,.61*b+.62*c+.37*d+.18*e+.12*f+.19*chip)
pockets=np.zeros_like(X)
for px,py,rx,ry in [(-2.86,2.08,.84,.51),(-2.75,-1.1,.93,.42),(1.62,2.83,.76,.66),(2.85,-2.25,.78,.9),(-4,-3,.93,.74),(3.7,3.6,1.4,.8),(.85,-3.2,.67,.41)]:
 pockets=np.maximum(pockets,sm(1.3,.09,((u-px)/rx)**2+((v-py)/ry)**2))
mottle*=pockets*(1-.62*expose)
rgb=mix(rgb,col(122,108,51)+(37*a+17*c+22*d+26*e+chip*43)[...,None],mottle*.9)
height+=mottle*.012

def output(name,a):
 im=Image.fromarray(np.uint8(np.clip(a,0,255)));im.save(OUT/(name+'.png'))
output('oxidized-summit',rgb)
output('surface-relief',128+height*932)
# Runtime derivative of the same art with stepped local palette ramps.
small=np.asarray(Image.fromarray(np.uint8(rgb.clip(0,255))).resize((1024,1024),Image.Resampling.BOX),np.float32)
lum=small.mean(2);small+=(np.floor(lum/9+.5)*9-lum)[...,None]*.90
output('summit-pixel64',small)
