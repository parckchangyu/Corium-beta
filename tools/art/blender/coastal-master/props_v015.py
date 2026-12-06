"""Render original modular coastal resource/obstacle kit. Exact native
42:23 projection; 8 headings; independent RGBA assets, never bake props into terrain."""
import bpy,math,random,sys,json,hashlib
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
from math import sin,cos,pi,sqrt,asin
src,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
m=json.loads((src/"manifest.json").read_text())
assert m["kind"]=="coastal-master-beach-v014-review-only"
for name,h in m["files"].items():assert hashlib.sha256((src/name).read_bytes()).hexdigest()==h,name
assert m["detail_polish"]["geometry_before"]==m["detail_polish"]["geometry_after"]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
# Append only the approved stone materials, including packed real texture maps.
with bpy.data.libraries.load(str(src/"coastal-master-v014.blend"),link=False) as (a,b):
    b.materials=[n for n in a.materials if n.startswith("V010 rock kit ")]
rock=[bpy.data.materials["V010 rock kit "+str(i)] for i in range(5)]
def mat(name,c,rough=.73,metal=0,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*c,1);bs.inputs["Roughness"].default_value=rough;bs.inputs["Metallic"].default_value=metal
    if emit:bs.inputs["Emission Color"].default_value=(*c,1);bs.inputs["Emission Strength"].default_value=emit
    return m
ore=[mat("CORIUM violet shadow",(.065,.014,.13),.24,.18),mat("CORIUM saturated amethyst",(.28,.045,.58),.25,.12,.32),mat("CORIUM lilac fracture",(.70,.23,.91),.25,.08,.65),mat("CORIUM luminous facet",(.89,.48,1.0),.23,0,1.8),mat("CORIUM quartz seam",(.44,.10,.67),.31,.06,.35)]
steel=mat("Weathered steel grey",(.16,.19,.19),.67,.48)
dark=mat("Dark seams and rubber",(.038,.048,.047),.84,.10)
edge=mat("Worn nickel edges",(.30,.36,.35),.57,.55)
olive=mat("Olive cargo armor",(.14,.17,.085),.8,.28)
ochre=mat("Muted ochre hazard paint",(.63,.35,.06),.79,.10)
rust=mat("Old oxide hardware",(.24,.105,.045),.84,.27)
concrete=mat("Rough coastal concrete",(.30,.28,.21),.92,.04)
lamp=mat("Small amber status lamp",(.96,.38,.055),.47,0,1.1)
# Real roughness detail on metal, not featureless plastic.
for m in (steel,edge,olive,ochre,rust,concrete):
    n=m.node_tree.nodes;l=m.node_tree.links;bs=n.get("Principled BSDF")
    g=n.new("ShaderNodeNewGeometry");noise=n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value=44;noise.inputs["Detail"].default_value=2.3
    l.new(g.outputs["Position"],noise.inputs["Vector"])
    b=n.new("ShaderNodeBump");b.inputs["Strength"].default_value=.24;b.inputs["Distance"].default_value=.013
    l.new(noise.outputs["Fac"],b.inputs["Height"]);l.new(b.outputs["Normal"],bs.inputs["Normal"])
    ramp=n.new("ShaderNodeValToRGB");ramp.color_ramp.elements[0].color=(.49,.52,.48,1);ramp.color_ramp.elements[1].color=(1,1,1,1)
    l.new(noise.outputs["Fac"],ramp.inputs[0])
    mix=n.new("ShaderNodeMixRGB");mix.blend_type="MULTIPLY";mix.inputs[0].default_value=.42;mix.inputs[1].default_value=m.diffuse_color
    l.new(ramp.outputs["Color"],mix.inputs[2]);l.new(mix.outputs[0],bs.inputs["Base Color"])
rng=random.Random(150026)
def mesh(name,v,f,mats,indices,col):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    o=bpy.data.objects.new(name,me);col.objects.link(o)
    for m in mats:me.materials.append(m)
    for p,i in zip(me.polygons,indices):p.material_index=i
    return o
def box(col,name,x,y,z,w,d,h,m,a=0,bevel=.014):
    # Floor is z, not center. Each footprint fits inside one cell.
    v=[]
    for k in (0,1):
        for u,vv in [(-1,-1),(1,-1),(1,1),(-1,1)]:
            xx=u*w*.5;yy=vv*d*.5
            v.append((x+xx*cos(a)-yy*sin(a),y+xx*sin(a)+yy*cos(a),z+k*h))
    o=mesh(name,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[m],[0]*6,col)
    if bevel:
        mod=o.modifiers.new("Small worn bevel","BEVEL");mod.width=bevel;mod.segments=1
    return o
def stone(col,name,x,y,z,rx,ry,h):
    v=[];f=[];mi=[];count=8;a=rng.uniform(0,2*pi);shape=[rng.uniform(.8,1.13) for _ in range(count)]
    for k,(fac,t) in enumerate(((1,0),(.95,.22),(.68,.72),(.32,1))):
        for j in range(count):
            q=a+j*2*pi/count;v.append((x+rx*fac*shape[j]*cos(q)+.07*rx*t,y+ry*fac*shape[j]*sin(q),z+h*t+rng.uniform(-.025,.025)*h))
    for k in range(3):
        for j in range(count):
            a=k*count+j;b=k*count+(j+1)%count;c=b+count;d=a+count
            f.extend([(a,b,c),(a,c,d)]);mi.extend([rng.randrange(5),rng.choice([1,2,3,4])])
    f.append(tuple(range(3*count,4*count)));mi.append(3)
    return mesh(name,v,f,rock,mi,col)
def crystal(col,name,x,y,z,r,h,lean,ang):
    # Distinct taper, bevel shoulder and asymmetric six-sided crown.
    v=[];f=[];mi=[];n=6;start=rng.uniform(0,pi)
    for fac,t in [(1,0),(.95,.14),(.78,.77),(.38,.96)]:
        for j in range(n):
            q=start+j*2*pi/n
            v.append((x+cos(q)*r*fac+cos(ang)*lean*t,y+sin(q)*r*fac+sin(ang)*lean*t,z+h*t))
    v.append((x+cos(ang)*lean,y+sin(ang)*lean,z+h))
    for k in range(3):
        for j in range(n):
            a=k*n+j;b=k*n+(j+1)%n;c=b+n;d=a+n
            f.append((a,b,c,d));mi.append((j+k//2)%3 if k<2 else rng.choice([1,2,3,4]))
    for j in range(n):f.append((18+j,18+(j+1)%n,24));mi.append(rng.choice([2,3,3,4]))
    return mesh(name,v,f,ore,mi,col)
def new(name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
kits={}
for variant in range(3):
    name="mine-%02d"%variant;c=new(name);kits[name]=c
    stone(c,"mineral bed",0,0,0,.35,.31,.13)
    for j in range(7):
        a=j*2*pi/7+variant*.35;rr=rng.uniform(.21,.30)
        stone(c,"matrix chip",rr*cos(a),rr*sin(a),0,.056,.05,rng.uniform(.045,.10))
    # Surveyed deposit with small armored perimeter feet and amber contacts.
    for j in range(4):
        a=pi/4+j*pi/2
        x=.315*cos(a);y=.315*sin(a)
        box(c,"survey corner",x,y,.015,.105,.12,.075,steel,a,.008)
        box(c,"survey amber",x,y,.091,.048,.044,.023,lamp,a,.005)
    # Main raw mineral and satellites, purple always means CORIUM.
    crystal(c,"main corium",-.035,.012,.09,.123+.010*variant,.64-.03*variant,.085,variant*1.9)
    for j in range(5):
        a=j*2*pi/5+variant*.43;rr=rng.uniform(.13,.22)
        crystal(c,"corium satellite",rr*cos(a),rr*sin(a),.08,rng.uniform(.065,.095),rng.uniform(.24,.46),rng.uniform(.02,.095),a)
    for j in range(4):
        a=j*pi/2+.30;rr=.24
        crystal(c,"small mineral shard",rr*cos(a),rr*sin(a),.045,.035,.10+rng.random()*.08,.025,a)
# One-cell obstacle kit, each silhouette distinct; no gameplay changes.
c=new("obstacle-00");kits[c.name]=c
box(c,"cargo skid",0,0,0,.72,.55,.065,dark)
box(c,"armored cargo main",-.08,0,.065,.48,.47,.35,olive,0,.022)
box(c,"armored cargo small",.22,.02,.066,.20,.34,.21,steel,0,.013)
for x in (-.28,.11):
    box(c,"cargo corner straps",x,0,.06,.044,.49,.37,edge,0,.006)
for y in (-.234,.234):
    box(c,"cargo recessed panel",-.08,y,.18,.33,.025,.10,dark,0,.004)
    box(c,"cargo latch",-.08,y*1.03,.19,.10,.022,.055,ochre,0,.005)
for x in (-.20,.0):
    box(c,"top recessed rail",x,0,.417,.045,.38,.018,edge,0,.003)
c=new("obstacle-01");kits[c.name]=c
stone(c,"large angular coastal boulder",-.075,.015,0,.31,.26,.43)
stone(c,"split shoulder boulder",.18,-.12,0,.16,.16,.27)
for j in range(7):
    a=j*2*pi/7;rr=.26+rng.random()*.07
    stone(c,"foot rubble",rr*cos(a),rr*sin(a),0,.05,.042,rng.uniform(.04,.11))
c=new("obstacle-02");kits[c.name]=c
box(c,"concrete base",0,0,0,.75,.43,.065,concrete)
box(c,"low broken retaining barrier",-.07,0,.065,.55,.29,.23,concrete,0,.025)
box(c,"retaining metal face",-.07,-.15,.13,.48,.022,.09,steel,0,.004)
for j in range(4):
    box(c,"worn warning stripe",-.25+j*.115,-.166,.145,.043,.012,.060,ochre,0,.003)
for x in (-.29,.15):
    box(c,"exposed steel cap",x,0,.295,.045,.29,.025,edge,0,.007)
stone(c,"broken corner rubble",.29,.12,.02,.105,.09,.13)
# Footprint and height checks are in physical cell units. Never change
# the grid to accommodate a sprite. Geometry can rise, not exceed its cell.
asset_info={}
for name,c in kits.items():
    verts=[o.matrix_world@v.co for o in c.objects for v in o.data.vertices]
    x=max(abs(v.x) for v in verts);y=max(abs(v.y) for v in verts);z=max(v.z for v in verts)
    assert x<=.49 and y<=.49 and min(v.z for v in verts)>=-.01,(name,x,y,z)
    assert z<=.82,(name,z)
    asset_info[name]={"footprint_half_extents":[x,y],"max_height_world":z,"components":len(c.objects),"kind":"mine" if name.startswith("mine") else "obstacle"}
# Same world projection as the approved terrain, supersample 2x, then
# convert to native HD pixels in the postprocess. Ground anchor (72,100).
P=42*sqrt(2);elev=asin(23/42);frame=144
camdata=bpy.data.cameras.new("8 heading orthographic asset camera");cam=bpy.data.objects.new("Asset camera",camdata);scene.collection.objects.link(cam)
scene.camera=cam;camdata.type="ORTHO";camdata.ortho_scale=frame/P
scene.render.resolution_x=288;scene.render.resolution_y=288;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
scene.render.film_transparent=True;scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=16;scene.cycles.use_denoising=True
scene.view_settings.view_transform="AgX";scene.view_settings.look="AgX - Medium High Contrast"
world=bpy.data.worlds.new("Coastal ambient");world.use_nodes=True;world.node_tree.nodes.get("Background").inputs[0].default_value=(.32,.40,.47,1);world.node_tree.nodes.get("Background").inputs[1].default_value=.42;scene.world=world
def light(name,pos,power,color,size):
    d=bpy.data.lights.new(name,"AREA");o=bpy.data.objects.new(name,d);scene.collection.objects.link(o)
    o.location=pos;o.rotation_euler=(-o.location).to_track_quat("-Z","Y").to_euler()
    d.energy=power;d.color=color;d.size=size
light("Warm daylight",(-3,-4,4),260,(1,.90,.76),2.5)
light("Cool fill",(4,1,4),115,(.65,.80,1),3.0)
light("Rim",(-1,3,3),150,(1,.94,.83),2.0)
def view(i):
    az=pi/4+i*pi/4;direction=Vector((cos(elev)*cos(az),cos(elev)*sin(az),sin(elev)))
    cam.rotation_euler=(-direction).to_track_quat("-Z","Y").to_euler()
    up=cam.rotation_euler.to_matrix()@Vector((0,1,0))
    cam.location=direction*8+up*(28/P)
    bpy.context.view_layer.update()
    p=world_to_camera_view(scene,cam,Vector((0,0,0)))
    assert abs(p.x*144-72)<.001 and abs((1-p.y)*144-100)<.001,(i,p[:])
view(0)
for c in kits.values():c.hide_render=False
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-props-v015.blend"))
for name,c in kits.items():
    for other in kits.values():other.hide_render=(other!=c)
    for i in range(8):
        view(i);scene.render.filepath=str(raw/f"{name}-{i:02d}.png");bpy.ops.render.render(write_still=True)
    print("Rendered",name,flush=True)
(out/"prop-models.json").write_text(json.dumps({"source_run":47605694183,"native_frame":[144,144],"anchor_native_px":[72,100],"headings":list(range(8)),"assets":asset_info,"textures":"v014 packed stone materials plus newly modeled corium and weathered industrial details","projection":"42:23 world projection; heading azimuth 45+45*h; game X mirrored in postprocess","geometry_scope":"independent objects, no terrain modification"},indent=2)+"\n")
