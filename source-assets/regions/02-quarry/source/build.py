"""CORIUM / Ferric Quarry. Blender 4.3+ headless authoring file. Run in Blender with --python."""
import bpy,os,sys,math,json,random,time
from pathlib import Path
from math import sin,cos,pi,atan2,hypot,sqrt,exp,floor,ceil,asin
from mathutils import Vector,noise
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
stages=json.loads((root/'source/stages.json').read_text()); stage=int(os.environ.get('STAGE',1));D=stages[stage-1]
rng=random.Random(6072);U=rng.uniform;choice=rng.choice
def clamp(x,lo=0.,hi=1.):return min(max(x,lo),hi)
def sm(lo,hi,x):
 k=clamp((x-lo)/(hi-lo));return k*k*(3-2*k)
def n(x,y,z=0):return noise.noise(Vector((x,y,z)),noise_basis='PERLIN_ORIGINAL')
def rgb(hex):
 def s(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
 return (*[s(int(hex[i:i+2],16)/255) for i in (0,2,4)],1.)
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=40;s.cycles.use_denoising=False;s.cycles.max_bounces=3
s.cycles.diffuse_bounces=1;s.cycles.glossy_bounces=1;s.cycles.transparent_max_bounces=2;s.cycles.sample_clamp_indirect=1.35
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.render.resolution_x=2240;s.render.resolution_y=1600;s.render.resolution_percentage=100
s.render.film_transparent=False;s.world=bpy.data.worlds.new('Canyon skylight');s.world.use_nodes=True
s.world.node_tree.nodes['Background'].inputs[0].default_value=rgb('cbd8ff');s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
def collection(name):
 c=bpy.data.collections.new(name);s.collection.children.link(c);return c
terrain=collection('01  |  Summit and cliff  ·  shared boundary')
near=collection('02  |  Broken ledges  ·  no collision')
details=collection('03  |  Stone chips and alpine brush')
back=collection('04  |  Mountain ranges and dry ravine')
mines=collection('06  |  Review only  ·  Corium deposits')
rig=collection('07  |  Coastal 42 by 23 orthographic rig')
def mesh(name,v,f,m,c,smooth=False):
 me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
 o=bpy.data.objects.new(name,me);c.objects.link(o)
 for a in m if type(m)==list else [m]:me.materials.append(a)
 if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
 return o
def material(name,col,rough=.84,metal=0,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=rgb(col);m.cycles.emission_sampling="NONE"
 bs=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',rgb(col)),('Roughness',rough),('Metallic',metal),('Emission Color',rgb(col)),('Emission Strength',emit)]:bs.inputs[k].default_value=v
 return m
def node(m,k,*args,at=(0,0)):
 t=m.node_tree;a=t.nodes.new('ShaderNode'+k);a.location=at
 for i,v in args:
  if hasattr(v,'is_output'):t.links.new(v,a.inputs[i])
  else:a.inputs[i].default_value=v
 return a
def wire(m,a,b):m.node_tree.links.new(a,b)
def mathn(m,op,a,b,at=(0,0)):
 N=node(m,'Math',(0,a),(1,b),at=at);N.operation=op;return N.outputs[0]
def ramp(m,x,stops,at):
 r=node(m,'ValToRGB',(0,x),at=at);a=r.color_ramp.elements;a.remove(a[1]);a[0].position=stops[0][0];a[0].color=rgb(stops[0][1])
 for t,col in stops[1:]:a.new(t).color=rgb(col)
 return r.outputs[0]
def img(m,name,uv,raw=False,at=(-750,0)):
 a=node(m,'TexImage',(0,uv),at=at);im=bpy.data.images.load(str(root/'art'/(name+'.png')),check_existing=True);a.image=im
 if raw:im.colorspace_settings.name='Non-Color'
 if not im.packed_file:im.pack()
 a.interpolation='Closest' if 'pixel' in name else 'Linear';return a
def bed(name,far=False):
 m=material(name,'aa5e43')
 t=m.node_tree;bs=t.nodes.get('Principled BSDF');pos=node(m,'NewGeometry',at=(-1900,300)).outputs['Position']
 xyz=node(m,'SeparateXYZ',(0,pos),at=(-1650,330));z=xyz.outputs[2]
 f=node(m,'TexNoise',('Vector',pos),('Scale',1.4),('Detail',5.5),('Roughness',.68),at=(-1690,-150)).outputs[0]
 g=node(m,'TexNoise',('Vector',pos),('Scale',18),('Detail',4),('Roughness',.64),at=(-1450,-620)).outputs[0]
 tilt=mathn(m,'ADD',mathn(m,'MULTIPLY',xyz.outputs[0],.115,(-1450,650)),mathn(m,'MULTIPLY',xyz.outputs[1],-.072,(-1450,430)),(-1250,600))
 zz=mathn(m,'ADD',z,tilt,(-1050,600));band=mathn(m,'ADD',mathn(m,'MULTIPLY',zz,.51,(-820,560)),mathn(m,'MULTIPLY',f,.86,(-1240,-45)),(-630,420))
 band=mathn(m,'FRACT',band,0,(-430,480))
 stops=[(0,'733d35'),(.13,'954b37'),(.23,'a86145'),(.25,'754337'),(.32,'c37751'),(.53,'bd6e4d'),(.57,'db8557'),(.63,'994f3e'),(.82,'84443a'),(.87,'55373a'),(.96,'5e4041'),(.999,'733d35')]
 if far:stops=[(0,'553941'),(.14,'67434a'),(.3,'926054'),(.56,'b06b52'),(.65,'845555'),(.78,'784b44'),(.98,'573a40')]
 bands=ramp(m,band,stops,(-235,500))
 spots=ramp(m,f,[(.28,'695161'),(.46,'b59893'),(.65,'ffe0bd'),(.77,'fff2de')],(-940,15))
 fac=node(m,'MixRGB',(0,.59),(1,bands),(2,spots),at=(70,340));fac.blend_type='MULTIPLY'
 grains=node(m,'MixRGB',(0,.68),(1,fac.outputs[0]),(2,g),at=(290,370));grains.blend_type='OVERLAY'
 bs.location=(540,260);wire(m,grains.outputs[0],bs.inputs['Base Color'])
 bump=node(m,'Bump',('Strength',.5),('Distance',.037),('Height',g),at=(170,-330));wire(m,bump.outputs[0],bs.inputs['Normal'])
 # Atmospheric extinction is evaluated from real height and world-space distance.
 depth=mathn(m,'MULTIPLY',z,-.087,(-570,-380))
 if far:
  length=node(m,'VectorMath',(0,pos),at=(-1460,-950));length.operation='LENGTH'
  factor=mathn(m,'ADD',depth,mathn(m,'MULTIPLY',length.outputs[1],.036,(-1200,-920)),(-260,-630))
  factor=mathn(m,'SUBTRACT',factor,.155,(-40,-680))
 else:factor=mathn(m,'SUBTRACT',depth,.15,(-160,-460))
 factor=mathn(m,'MINIMUM',.965,mathn(m,'MAXIMUM',factor,0,(240,-650)),(420,-660))
 fogcol=ramp(m,factor,[(0,'51404d'),(.37,'57546a'),(.75,'827386'),(1,'deb397')],(680,-360))
 em=node(m,'Emission',(0,fogcol),(1,.83),at=(995,-40))
 mix=node(m,'MixShader',(0,factor),(1,bs.outputs[0]),(2,em.outputs[0]),at=(1250,240))
 out=t.nodes.get('Material Output');out.location=(1490,240);wire(m,bs.outputs[0],out.inputs[0])
 t.nodes.remove(em);t.nodes.remove(mix)
 dim=node(m,'MixRGB',(0,factor),(1,grains.outputs[0]),(2,(0.,0.,0.,1.)),at=(300,650))
 wire(m,dim.outputs[0],bs.inputs['Base Color']);wire(m,fogcol,bs.inputs['Emission Color'])
 wire(m,mathn(m,'MULTIPLY',factor,.95,(450,-900)),bs.inputs['Emission Strength'])
 bs.inputs['Specular IOR Level'].default_value=.17
 return m
rock=bed('01 | Ferric strata • warm scarps')
haze=bed('02 | Distant hematite and dust',True)
def floorMat():
 m=bed('03 | Soil to weathered bedrock')
 cliff=m.node_tree.nodes['Principled BSDF']
 for nd in m.node_tree.nodes:nd.location.y-=1790
 bs=node(m,'BsdfPrincipled',('Roughness',.84),at=(510,0))
 uv=node(m,'TexCoord',at=(-1250,160)).outputs['UV']
 a=img(m,'oxidized-summit',uv,at=(-780,370));h=img(m,'surface-relief',uv,True,at=(-780,-30))
 pix=img(m,'summit-pixel64',uv,at=(-780,690));mix=node(m,'MixRGB',(0,.28),(1,a.outputs[0]),(2,pix.outputs[0]),at=(-380,450));mix.label='0 HD     /     1 PIXEL 64'
 # Fade distributed red talus into the exposed vertical strata over a ragged band.
 # Shared painted field, oriented across the 64 cells with overscan on each side.
 paint_uv=node(m,'UVMap',at=(-1390,1190));paint_uv.uv_map='Ironstone'
 paint=img(m,'ironstone',paint_uv.outputs[0],at=(-1080,1280))
 paint.extension='EXTEND'
 pigment=node(m,'Gamma',(0,paint.outputs[0]),(1,1.24),at=(-820,1460))
 mask=node(m,'Attribute',at=(-1070,970));mask.attribute_name='Paint'
 tint=node(m,'MixRGB',(0,1.),(1,pigment.outputs[0]),(2,(1.03,1.13,1.17,1)),at=(-730,1210));tint.blend_type='MULTIPLY'
 # Preserve painted contours at the seam rather than averaging two rock patterns.
 raw=mask.outputs['Fac']
 tex=node(m,'TexNoise',(0,uv),('Scale',66.),('Detail',4.),('Roughness',.61),at=(-1800,2150))
 grain=mathn(m,'SUBTRACT',tex.outputs[0],.5,(-1550,2070))
 val=node(m,'RGBToBW',(0,paint.outputs[0]),at=(-1580,1830)).outputs[0]
 fracture=mathn(m,'ADD',mathn(m,'MULTIPLY',grain,.85,(-1330,2050)),mathn(m,'SUBTRACT',val,.25,(-1330,1850)),(-1130,2010))
 def contour(factor,offset,amplitude,x,y):
  both=mathn(m,'MULTIPLY',factor,mathn(m,'SUBTRACT',1.,factor,(x,y)),(x+190,y))
  delta=mathn(m,'MULTIPLY',both,mathn(m,'MULTIPLY',offset,amplitude,(x,y+180)),(x+380,y+140))
  out=mathn(m,'ADD',factor,delta,(x+590,y));out.node.use_clamp=True
  return out
 k=contour(raw,fracture,5.,-920,1900)
 art=node(m,'MixRGB',(0,k),(1,mix.outputs[0]),(2,tint.outputs[0]),at=(-120,930))
 relief=node(m,'MixRGB',(0,k),(1,h.outputs[0]),(2,paint.outputs[0]),at=(-380,-340))
 a0=node(m,'Attribute',at=(-1230,-500));a0.attribute_name='Exposed'
 shade=contour(a0.outputs['Fac'],mathn(m,'MULTIPLY',fracture,raw,(-1150,2430)),-2.36,-920,2360)
 col=node(m,'MixRGB',(0,shade),(1,art.outputs[0]),(2,(.16,.135,.19,1)),at=(160,700))
 col.blend_type='MULTIPLY'
 wire(m,col.outputs[0],bs.inputs['Base Color'])
 bump=node(m,'Bump',('Strength',.52),('Distance',.044),('Height',relief.outputs[0]),at=(-370,-50));wire(m,bump.outputs[0],bs.inputs['Normal'])
 edge=node(m,'Attribute',at=(540,360));edge.attribute_name='Bedrock'
 blend=node(m,'MixShader',(0,edge.outputs['Fac']),(1,bs.outputs[0]),(2,cliff.outputs[0]),at=(1080,-280))
 out=m.node_tree.nodes['Material Output'];out.location=(1360,-300);wire(m,blend.outputs[0],out.inputs[0])
 return m
soil=floorMat()
# Keep the exact 42:23 projection, 12 subdivisions per tile, and ground anchors.
el=asin(23/42);unit=42*sqrt(2)*cos(el)
def place(i,j):return j-3.5,i-3.5
def height(x,y):
 u=y+3.5;v=x+3.5;i=floor(u);j=floor(v)
 def H(a,b):return D['heights'][b][a]/unit if 0<=a<=7 and 0<=b<=7 else 0
 a=sm(.13,.87,u-i);b=sm(.13,.87,v-j)
 return (H(i,j)*(1-a)+H(i+1,j)*a)*(1-b)+(H(i,j+1)*(1-a)+H(i+1,j+1)*a)*b
def radius(t):
 # Rounded square ledges track the four sides of the playable diamond.
 c=abs(cos(t));d=abs(sin(t))
 return (5.47+.085*sin(7*t)+.057*sin(13*t+.2)+.09*sin(4*t+.4))/(c**10+d**10)**.1
def field_limit(x,y):
 return hypot(max(0,abs(x)-4),max(0,abs(y)-4))
def buffer(x,y):return min(abs(x),abs(y))-.56*max(abs(x),abs(y))
def exterior(x,y):
 r=hypot(x,y);t=atan2(y,x)
 d=field_limit(x,y);free=buffer(x,y)
 freeweight=sm(0,1.24,free)
 hill=freeweight*sm(.05,1.25,d)
 crest=.36+.43*exp(-((t+2.22)/.39)**2)+.14*sin(3*t+.6)
 detail=.52*n(.68*x,.68*y,4)+.164*n(1.72*x,1.72*y,4)+.05*n(4*x,4*y,8)
 w=sm(0,.75,d)*max(freeweight,sm(5.36,5.93,max(abs(x),abs(y))))
 a=r-radius(t)
 return min(.48*d,hill*crest+w*(detail-.29*sm(-.88,.42,a)))
M=96;v=[];faces=[]
for j in range(M+1):
 for i in range(M+1):
  x=i/12-4;y=j/12-4;v.append((x,y,height(x,y)))
  if i and j:
   k=len(v)-1;faces.append((k-M-2,k-M-1,k,k-1))
def ID(i,j):return j*(M+1)+i
ring=[ID(i,0) for i in range(M)]+[ID(M,i) for i in range(M)]+[ID(M-i,M) for i in range(M)]+[ID(0,M-i) for i in range(M)]
boundary=ring[:];P=len(ring)
def band(v,f,prev,coords):
 idx=len(v);v.extend(coords);m=len(coords);curr=list(range(idx,idx+m))
 for i in range(m):f.append((prev[i-1],curr[i-1],curr[i],prev[i]))
 return curr
base=[]
for k in ring:
 x,y,_=v[k];t=atan2(y,x);r=hypot(x,y);base.append((x/r,y/r,r,max(r+.56,radius(t))))
for layer in range(1,19):
 p=layer/18;coords=[]
 for dx,dy,r,end in base:
  R=r*(1-p)+end*p;x=dx*R;y=dy*R;coords.append((x,y,exterior(x,y)))
 ring=band(v,faces,ring,coords)
cut=len(faces);rim=[v[k] for k in ring]
# The first dozen rings extend the shoulder laterally, then descend into the ravine.
for j,dep in enumerate([i/14 for i in range(1,37)]+[2.68,2.8,2.93,3.1,3.25,3.45,3.68,3.9,4.1,4.4,4.65,5,5.34,5.7,6.1,6.6,7.2,8,9,10,13,18]):
 coords=[]
 for k,(dx,dy,r,end) in enumerate(base):
  x,y,z=rim[k]; t=atan2(y,x)
  wide=.57+.17*sin(3*t+.4)+.20*sin(7*t+2.1)+.09*(sin(2*t)**2)+.13*cos(11*t+.67)
  run=wide*(1-exp(-dep*.98))+.28*dep
  rib=.53*sin(t*13+.28*dep+.66*sin(t*7))+.29*sin(t*23+dep*.47)+.18*sin(t*41-.49*dep)
  erosion=.67*n(1.36*x,1.36*y,dep*.54)+.27*n(x*3.1,y*3.1,dep*.76)
  R=end+run+sm(.42,3.48,dep)*(.94*rib+erosion)+.14*sm(.85,2.5,dep)*sin(dep*3.96+.46*x+.3*y)
  a=dx*R;b=dy*R
  serration=.61*n(a*.84,b*.84,9)+.25*n(a*1.9,b*1.9,2)+.12*n(a*4,b*4,1)
  f=sm(0,1.28,dep)
  h=z-dep*(.43+.61*sm(.01,1.93,dep))+f*(serration+.31*sin(t*12+.39*dep)+.138*cos(t*22-.18*dep))
  coords.append((a,b,h))
 ring=band(v,faces,ring,coords)
summit=mesh('Summit   /   64 cells + contiguous crown + cliff',v,faces,[soil,rock],terrain)
me=summit.data
for p in me.polygons:
 p.material_index=0;p.use_smooth=p.index<cut+P*26
uv=me.uv_layers.new(name='Quarry 16m')
for i,l in enumerate(me.loops):
 x,y,z=v[l.vertex_index];uv.data[i].uv=(y/16+.5,.5-x/16)
paint=me.uv_layers.new(name='Ironstone')
# Index the 8 x 8 art tiles against the uninterrupted painted surface.
def artpoint(x,y):
 return ((.98*y-.199*x)/10.8+.5,.5-(.98*x+.199*y)/10.8)
tiles=[]
for row in range(8):
 for column in range(8):
  corners=[artpoint(row-4+j,column-4+i) for i,j in [(0,0),(1,0),(1,1),(0,1)]]
  assert all(0<a<1 for pt in corners for a in pt)
  tiles.append(dict(x=column,y=row,uv=corners))
if stage==1:
 (root/'art/ironstone-64.json').write_text(json.dumps(dict(source='ironstone.png',origin='bottom left',order='00 10 11 01',tiles=tiles),indent=2))
for i,l in enumerate(me.loops):
 x,y,z=v[l.vertex_index];paint.data[i].uv=artpoint(x,y)
me.uv_layers.active_index=0
me.uv_layers[0].active_render=True
# Separate the rock exposure from the colour transition. Shared vertex weights on both sides.
def shoulder(x,y):
 d=max(abs(x),abs(y))
 u=.98*y-.199*x;w=.98*x+.199*y
 fade=sm(5.36,4.84,max(abs(u),abs(w)))
 bedding=.36*n((x+y)*.64,(x-y)*1.6,3)+.16*n(3*x,3*y,7)+.09*n(7*x,7*y,2)
 # Weathering follows broad diagonal ledges and local chips.
 drift=.29*sin(1.57*x+1.31*y+.85*sin(x-y))+.15*sin(3.33*x-2.87*y)+.76*bedding
 pigment=fade*sm(5.49,4.14,d+.66*drift)
 shade=.29*sm(3.66,4.55,d+.32*drift)+.42*sm(3.92,4.97,d+drift)+.11*sm(4.47,5.21,d)
 return pigment,shade
weights=[shoulder(x,y) for x,y,z in v]
weight=me.attributes.new('Paint','FLOAT','POINT')
for i,pair in enumerate(weights):weight.data[i].value=pair[0]
me.attributes.new('Bedrock','FLOAT','POINT')
apron=me.attributes.new('Exposed','FLOAT','POINT')
for i,(x,y,z) in enumerate(v):
 t=atan2(y,x);dist=radius(t)-hypot(x,y)
 outside=sm(0,.91,field_limit(x,y))
 broken=outside*(.6*n(.93*x,.93*y,5)+.18*n(3.9*x,3.9*y,9))
 apron.data[i].value=clamp(weights[i][1]+.24*sm(.8,-.96,dist+broken)+.17*sm(.16,.8,z)+.12*sm(-.2,-1,z))
 me.attributes['Bedrock'].data[i].value=sm(.48,-1.44,dist+broken+.26*z+.21*sin(t*7))
for title,ids in [('PLAYABLE',list(range(97**2))),('SHARED EDGE',boundary),('EXTERIOR',list(range(97**2,len(v))))]:
 summit.vertex_groups.new(name=title).add(ids,1,'REPLACE')
summit['stage']=D['stage'];summit['grid']='8 x 8 | +X game = +Y Blender | +Y game = +X Blender'
summit['coastalCamera']='42:23 | ortho scale 18.85618019104'
# Infinite-looking collapsed mountain range, lower than the summit. No sky plane or camera billboards.
def ranges(x,y):
 r=hypot(x,y);a=atan2(y,x)
 rid=abs(n(.243*x,.243*y,2.65)+.36*n(.57*x,.57*y,1.24)+.14*n(1.11*x,1.11*y,9))
 h=-3.67+1.24*sin(a*7+.4)+.68*cos(a*13)+.61*cos(1.17*r+sin(a*7)) + 3.4*(.38-rid)+1.15*n(.63*x,.63*y,1)+.54*n(x*1.75,y*1.75,5)+.13*n(x*4,y*4,0)
 h+=3.8*sm(12,22,r)
 h-=8.2*(1-sm(8.2,11.8+.92*cos(5*a)+.83*sin(a*8),r))
 # Weathered, terraced benches cut into the far walls.
 if x*y<0 or y<0:h=h*.90+.1*floor(h/.64)*.64
 return min(h,(r-9)*.37-.5)
pts=[];fs=[];N=320
for j in range(N+1):
 for i in range(N+1):
  x=(i-N*.5)*.135+U(-.036,.036);y=(j-N*.5)*.135+U(-.036,.036)
  pts.append((x,y,ranges(x,y)))
  if i*j and x*x+y*y>55:
   k=len(pts)-1
   if U(0,1)<.5:fs.extend([(k-N-2,k-N-1,k),(k-N-2,k,k-1)])
   else:fs.extend([(k-N-2,k-N-1,k-1),(k-1,k-N-1,k)])
mesh('Iron Range  /  outer ridges carved into the basin',pts,fs,haze,back,True)
mesh('Valley  /  dust layer',[(-36,-36,-13),(36,-36,-13),(36,36,-13),(-36,36,-13)],[(0,1,2,3)],haze,back)
class Group:
 def __init__(self):self.v=[];self.f=[];self.mi=[];self.mat=[]
 def put(self,v,f,m):
  if m not in self.mat:self.mat.append(m)
  k=len(self.v);self.v.extend(v)
  self.f.extend([tuple(k+i for i in face)for face in f]);self.mi.extend([self.mat.index(m)]*len(f))
 def make(self,name,c):
  o=mesh(name,self.v,self.f,self.mat,c);o.data.polygons.foreach_set('material_index',self.mi);return o
def slab(G,x,y,z,rx,ry,h,ang,mat,deform=.19,sides=7,cliff=False):
 # Irregular polygonal caps, broken facets, parametric bedding.
 q=U(-.4,.4);aa=U(-.16,.17);bb=U(-.16,.16)
 ring=[]
 for i in range(sides):
  a=(i+U(-.18,.18))*2*pi/sides+q
  u=math.copysign(abs(cos(a))**.61,cos(a))*rx*U(1-deform,1+deform)
  w=math.copysign(abs(sin(a))**.61,sin(a))*ry*U(1-deform,1+deform)
  ring.append((u*cos(ang)-w*sin(ang),w*cos(ang)+u*sin(ang),U(-.055,.055)*min(h,rx,ry)))
 v=[];f=[tuple(reversed(range(sides)))]
 for j,(t,r) in enumerate([(-1,.98),(-.36,1.01),(-.09,.95),(0,.69)] if cliff else [(-1,.9),(-.42,1),(0,.72)]):
  for i,(dx,dy,dz) in enumerate(ring):
   mul=r*(1+U(-.07,.07));v.append((x+dx*mul+.06*t*rx,y+dy*mul,z+t*h+aa*dx+bb*dy+dz))
   if j:
    a=j*sides+i;b=j*sides+(i+1)%sides
    f.append((a-sides,b-sides,b,a))
 f.append(tuple(range(len(v)-sides,len(v))));G.put(v,f,mat)
# Screen-scale dressing. Keep all real cells free of large silhouettes.
stones=[material('Scree '+str(k),v) for k,v in enumerate(['6e4640','9a5542','bb7250','cc8762','d69e73','89554a','51434a','ae7359'])]
straw=[material('Dry brush '+str(k),v) for k,v in enumerate(['63422a','ae6827','c49346','dbb46a','6d652e','665733'])]
G=Group();B=Group()
rng.seed(685)
for j in range(550):
 t=U(0,2*pi);r=U(.95,6.5);X=r*cos(t);Y=r*sin(t);outer=r>4.35
 if r>radius(t)-.12:continue
 if not outer and (U(0,1)<.72 or r<1.5):continue
 if outer and buffer(X,Y)<.01 and U(0,1)<.55:continue
 for m in range(rng.randint(3,10)):
  x=X+U(-.19,.19);y=Y+U(-.17,.17);z=height(x,y)+exterior(x,y);size=U(.017,.068 if outer else .043)
  if m==0 and outer and buffer(x,y)>.27:size*=1.84
  if hypot(x,y)>radius(atan2(y,x))-.06:continue
  slab(G,x,y,z+size*U(.15,.52),size,size*U(.32,.84),size*1.2,t+U(-1.2,1.2),choice(stones),.18,5)
 if not outer or buffer(X,Y)<.25 or U(0,1)>.43:continue
 for q in range(4):
  x=X+U(-.085,.085);y=Y+U(-.085,.085);z=exterior(x,y)-.024
  for _ in range(12):
   dx,dy=U(-.087,.087),U(-.06,.06);w=U(.005,.018);h=U(.05,.22)
   B.put([(x-w,y,z),(x+w,y+.005,z),(x+dx*.56+w*.4,y+dy*.39,z+.57*h),(x+dx,y+dy,z+h),(x+dx*.56-w*.8,y+dy*.44,z+.57*h)],[(0,1,2,3,4)],choice(straw))
G.make('Crushed hematite and sunlit flecks',details);B.make('Dry grass  /  high altitude pockets',details)
# Authoring rig copied numerically from the coastal source.
def area(name,p,e,h,size):
 a=bpy.data.lights.new(name,'AREA');a.energy=e;a.color=rgb(h)[:3];a.shape='DISK';a.size=size
 o=bpy.data.objects.new(name,a);rig.objects.link(o);o.location=p;o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
area('Low warm key',(-10,-12,9),2600,'fff2da',2.8)
area('Sky fill',(8,3,10),1720,'bad8ff',7.5)
area('Dust rim',(1,9,8),1050,'fff0d9',4)
for q in range(4):
 t=pi/4+q*pi/2;cam=bpy.data.cameras.new('Quarter '+str(q));cam.type='ORTHO';cam.ortho_scale=18.85618019104;cam.clip_end=140
 o=bpy.data.objects.new('QA-'+str(q),cam);rig.objects.link(o);o.location=(30*cos(el)*cos(t),30*cos(el)*sin(t),30*sin(el));o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
s.camera=bpy.data.objects['QA-0']
# ADDITIONS
for section in ['ore.py','bench.py','validate.py']:
 src=root/'source'/section
 if src.exists(): exec(compile(src.read_text(),section,'exec'))
s.render.filepath='//quarry.png';s.render.image_settings.color_mode='RGB'
for sc in bpy.data.screens:
 for a in sc.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.overlay.show_overlays=False
   a.spaces.active.shading.color_type='TEXTURE'
if os.getenv('SAVE','0')=='1':
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(root/'Ferric-Quarry.blend'),compress=True)
src=root/'source'/'render.py'
if src.exists():exec(compile(src.read_text(),'render.py','exec'))
