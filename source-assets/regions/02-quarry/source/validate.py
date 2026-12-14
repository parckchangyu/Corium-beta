from mathutils.bvhtree import BVHTree
from mathutils import Vector
from collections import Counter
from bpy_extras.object_utils import world_to_camera_view
bpy.context.view_layer.update()
inc=Counter(tuple(sorted(e))for f in faces for e in zip(f,f[1:]+f[:1]))
shared=[inc[tuple(sorted((boundary[i-1],b)))]for i,b in enumerate(boundary)]
assert len(shared)==384 and set(shared)=={2}
assert not D['obstacles'] and len(D['mines'])==3
assert all(abs(height(*place(x,y))-D['heights'][y][x]/unit)<1.e-8 for x in range(8)for y in range(8))
trees={ob.name:BVHTree.FromPolygons([v0.co for v0 in ob.data.vertices],[list(f.vertices)for f in ob.data.polygons])for layer in [terrain,near,back]for ob in layer.objects}
obscure=Counter()
for q in range(16):
 a=pi/4+q*pi/8;direction=Vector((cos(a)*cos(el),sin(a)*cos(el),sin(el)))
 for i in range(33):
  for j in range(33):
   x=i/4-4;y=j/4-4
   for name,tree in trees.items():
    if tree.ray_cast(Vector((x,y,height(x,y)+.004)),direction,40)[0] is not None:
     obscure[(q,name)]+=1
flat=[]
for x in range(0,224,5):
 for y in range(400,535,5):
  for xx,yy in [(1,1),(-1,1),(1,-1),(-1,-1)]:
   flat.append(abs(exterior(xx*x/100,yy*y/100)))
   flat.append(abs(exterior(yy*y/100,xx*x/100)))
print('INTEGRITY',max(flat),obscure)
audit=dict(stage=D['stage'],mapSize=[8,8],sharedEdges=len(shared),nonManifoldSharedEdges=0,projection='42:23',raySamples=16*33*33,obscured={str(k):value for k,value in obscure.items()},centresChecked=64,frontageMaxDelta=max(flat),sites=4,packed=[im.name for im in bpy.data.images if im.packed_file],mines=D['mines'],camera=[])
for q in range(4):
 camera=bpy.data.objects['QA-'+str(q)]
 def project(x,y):
  a=world_to_camera_view(s,camera,Vector((x,y,0)))
  return (round(a.x*2240,5),round(1600-a.y*1600,5))
 audit['camera'].append([[project(i,-4),project(i,4)]for i in range(-4,5)]+[[project(-4,i),project(4,i)]for i in range(-4,5)])
(root/'art'/('checks-'+str(stage)+'.json')).write_text(json.dumps(audit,ensure_ascii=False,indent=1))
assert not obscure and max(flat)<.001, 'Check quarry sightlines and terrain berths before rendering'
