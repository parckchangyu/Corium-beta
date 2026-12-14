import bpy,os
from pathlib import Path
s=bpy.context.scene
s.camera=bpy.data.objects['QA-0']
out=Path(__file__).resolve().parent/'art';out.mkdir(exist_ok=True)
def render(name,w,h,span,samples):
 s.render.resolution_x=w;s.render.resolution_y=h;s.camera.data.ortho_scale=span;s.cycles.samples=samples
 s.render.filepath=str(out/(name+'.png'))
 bpy.ops.render.render(write_still=True)
s.render.film_transparent=True;s.render.image_settings.color_mode='RGBA'
for c in bpy.data.collections:
 if c.name.startswith('04'):c.hide_render=True
if not os.getenv("BGONLY"):render('mesa',2688,1904,24,12)
for c in bpy.data.collections:
 c.hide_render=not c.name.startswith(('04','07'))
s.render.film_transparent=False
# Fill behind the outer edge of the distant range in wide framing.
import math
from mathutils import noise,Vector
v=[];f=[]
for j in range(265):
 for i in range(265):
  x=(i-132)*.34;y=(j-132)*.34;r=max(abs(x),abs(y));k=len(v)
  z=-2.5-6*max(0,min(1,(22-r)/2))+1.5*math.sin(x*.7+y*.41)+2*noise.fractal(Vector((x*.27,y*.27,4)),.9,2,4)
  v.append((x,y,z))
  if i*j and r>19:f.append((k-266,k-265,k,k-1))
mesh=bpy.data.meshes.new("Far valley");mesh.from_pydata(v,[],f);obj=bpy.data.objects.new("Far valley",mesh);s.collection.objects.link(obj);mesh.materials.append(next(o for o in bpy.data.objects if o.name.startswith("Iron Range")).data.materials[0])
render('range',1920,1260,32,6)
