"""blender -b INPUT.blend -t 8 --python-exit-code 1 -P tools/art/bake-s1-regions.py -- quarry|grove|core OUT"""
import bpy, math, sys, subprocess
from pathlib import Path
from mathutils import noise,Vector
key,directory=sys.argv[sys.argv.index('--')+1:][:2]
dest=Path(directory)
dest.mkdir(exist_ok=True,parents=True)
s=bpy.context.scene
for c in bpy.data.collections:
    if c.name.startswith('06 '): c.hide_render=True
for ob in s.objects:
    if ob.name.startswith(('Rib ','Crown ')):ob.update_tag()
    if ob.type=='MESH' and 'SapGlow' in ob.data.attributes:
        glow=ob.data.attributes['SapGlow']
        for p in ob.data.vertices:
            x,y,z=p.co
            glow.data[p.index].value*=max(0,min(1,(max(abs(x),abs(y))-3.65)/.55))
if key=='grove':
    import runpy
    for ob in s.objects:
        if ob.get('grove_live'):ob.hide_render=True
    runpy.run_path(str(Path(__file__).with_name('grove-floor.py')))
if key=='quarry':
    # Continue the ravine beyond the authored range in launch framing.
    verts=[];faces=[]
    for j in range(265):
        for i in range(265):
            x=(i-132)*.34;y=(j-132)*.34;r=max(abs(x),abs(y));k=len(verts)
            z=-2.5-6*max(0,min(1,(22-r)/2))+1.5*math.sin(x*.7+y*.41)+2*noise.fractal(Vector((x*.27,y*.27,4)),.9,2,4)
            verts.append((x,y,z))
            if i*j and r>19:faces.append((k-266,k-265,k,k-1))
    mesh=bpy.data.meshes.new('Far valley');mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new('Far valley',mesh);s.collection.objects.link(obj)
    mesh.materials.append(next(o for o in s.objects if o.name.startswith('Iron Range')).data.materials[0])
s.render.resolution_x=2016;s.render.resolution_y=1296;s.render.resolution_percentage=100
s.render.film_transparent=False;s.render.image_settings.color_mode='RGB';s.render.image_settings.file_format='PNG'
s.cycles.samples=16;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=6;s.cycles.adaptive_threshold=.08
bpy.context.view_layer.update()
for a in sys.argv[sys.argv.index('--')+3:] or range(4):
    s.camera=bpy.data.objects['QA-'+str(-int(a)%4)]
    s.camera.data.ortho_scale=28
    out=dest/(key+'-'+str(a))
    s.render.filepath=str(out)+'.png'
    bpy.ops.render.render(write_still=True)
    subprocess.run(['convert',s.render.filepath,'-strip','-quality','90',str(out)+'.webp'],check=True)
    Path(s.render.filepath).unlink()
