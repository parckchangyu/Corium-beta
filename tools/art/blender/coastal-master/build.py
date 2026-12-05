"""CORIUM Coastal Bridgehead v001 — editable 3D blockout for art approval."""
import bpy
from mathutils import Vector
from math import sin, cos, asin, sqrt, radians, pi
from pathlib import Path
import random
import sys
import json
import hashlib

OUT=Path(sys.argv[sys.argv.index("--")+1]).resolve()
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
rng=random.Random(4221)
# Source: main 6d6b30795f87f67fefe0f1c8fb637583fd0022d8,
# TerrainRelief.visualSurface(1). Tile centres are (x-3.5,y-3.5).
HEIGHT=[
 [0,0,0,0,0,0,0,0],
 [0,3,3,3,0,0,0,0],
 [0,6,9,6,0,-3,0,0],
 [0,3,6,3,0,-3,0,0],
 [0,0,0,0,3,3,3,0],
 [0,0,0,0,6,9,6,0],
 [0,0,0,0,3,3,3,0],
 [0,0,0,0,0,0,0,0],
]
ELEV=asin(23/42)
PIXEL_Z=42*sqrt(2)*cos(ELEV)
Z=[ [v/PIXEL_Z for v in row] for row in HEIGHT]
def collection(name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
land=collection("01 | Contiguous coastal landform")
tiles=collection("02 | 64 rigid playable tops")
risers=collection("03 | Exposed soil risers")
grid=collection("04 | Review-only tactical lines")
sea=collection("05 | Review-only sea")
rig=collection("06 | Camera and lights")
def mat(name,rgb,rough=.88):
    m=bpy.data.materials.new(name)
    m.use_nodes=True;m.diffuse_color=(*rgb,1)
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*rgb,1)
    bs.inputs["Roughness"].default_value=rough
    return m
sand=mat("Pale coastal earth",(.43,.36,.23))
sand2=mat("Weathered sand",(.49,.42,.29))
soil=mat("Dry ochre soil",(.32,.26,.16))
turf=mat("Olive turf",(.20,.25,.115))
turf2=mat("Sunlit dry turf",(.26,.30,.145))
rock=[mat("Sandstone "+str(i),rgb) for i,rgb in enumerate([
 (.30,.25,.20),(.38,.32,.25),(.44,.36,.28),(.25,.23,.20),(.49,.41,.32)
])]
wet=mat("Wet intertidal rock",(.145,.185,.18))
line=mat("Muted tactical line",(.068,.080,.064))
water=mat("Deep petrol blue sea",(.035,.13,.17),.36)
MATS=[sand,sand2,soil,turf,turf2,*rock,wet]
def mesh(name,vs,fs,materials,indices,col):
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],fs);me.update()
    ob=bpy.data.objects.new(name,me);col.objects.link(ob)
    for m in materials:me.materials.append(m)
    for p,i in zip(me.polygons,indices):p.material_index=i
    return ob

# Individual flat tile tops, same physical dimensions, no bevel/gap/warp.
# Broad deliberately asymmetric land-use palette, not checkerboard squares.
grassy={(1,1),(2,1),(3,1),(1,2),(2,2),(3,2),(2,3),(3,3),
        (4,4),(5,4),(6,4),(4,5),(5,5),(6,5),(5,6),(6,6)}
for y in range(8):
    for x in range(8):
        a=x-4;b=y-4;h=Z[y][x]
        m=turf if (x,y) in grassy else sand
        # Broad earth patches vary slightly without a checkerboard.
        if (x,y) in {(1,0),(2,0),(3,0),(0,1),(0,2),(0,3),(7,4),(7,5),(7,6)}:m=sand2
        ob=mesh("Tile_%d_%d"%(x,y),[(a,b,h),(a+1,b,h),(a+1,b+1,h),(a,b+1,h)],
                [(0,1,2,3)],[m],[0],tiles)
        ob["logical_x"]=x;ob["logical_y"]=y;ob["game_height"]=HEIGHT[y][x]
# Seam risers only at actual differences; shared corners remain rigid.
for y in range(8):
    for x in range(8):
        for dx,dy in [(1,0),(0,1)]:
            nx,ny=x+dx,y+dy
            if nx>7 or ny>7:continue
            z0,z1=Z[y][x],Z[ny][nx]
            if z0==z1:continue
            if dx:
                a=(x-3,y-4);b=(x-3,y-3)
                if z0<z1:a,b=b,a
            else:
                a=(x-4,y-3);b=(x-3,y-3)
                if z0>z1:a,b=b,a
            lo,hi=sorted((z0,z1))
            mesh("Riser_%d_%d_%d_%d"%(x,y,nx,ny),
                 [(*a,lo),(*b,lo),(*b,hi),(*a,hi)],[(0,1,2,3)],[soil,rock[2]],[0],risers)
# The continuous island is a single connected strip with an exact shared
# 8x8 boundary. Each corner and coast is explicitly art-directed: one wider
# NW headland, a split NE ridge, a low SE shelf, an uneven SW buttress.
# Index starts at SW, proceeds along south, east, north, west (CCW).
# 8 segments per side; middle four tiles of every side are flat (indices 2..6).
# Values: outer distance, crest altitude, rim altitude, corner shoulder offset.
# Shared corner control points and varied coast profiles avoid four copies
# of one radial mountain. The actual mesh is 3D, not a stretched 2D painting.
dists=[
 2.42,1.92,1.08,.93,.96,1.06,1.17,2.00,
 2.68,2.34,1.22,1.06,1.10,.99,1.10,1.86,
 2.10,1.73,1.06,.99,.91,1.03,1.20,2.25,
 2.94,2.45,1.24,1.12,1.06,1.14,1.22,2.10
]
crests=[
 1.14,.61,0,0,0,0,0,.73,
 1.39,.85,0,0,0,0,0,.43,
 .81,.42,0,0,0,0,0,.80,
 1.57,.96,0,0,0,0,0,.64
]
rimz=[
 .13,.04,0,0,0,0,0,.03,
 .22,.07,0,0,0,0,0,.08,
 -.12,-.13,0,0,0,0,0,.12,
 .15,.04,0,0,0,0,0,.02
]
boundary=[]
for side in range(4):
    for i in range(8):
        t=-4+i
        boundary.append([(t,-4),(4,t),(-t,4),(-4,-t)][side])
# Every surface vertex has z <= outward distance * tan(camera angle).
# The protective envelope prevents exterior hills hiding a playable top.
slope=sin(ELEV)/cos(ELEV)
rings=[]
for k,frac in enumerate([0,.22,.48,.76,1.0,1.05,1.13]):
    row=[]
    for i,(x,y) in enumerate(boundary):
        d=dists[i]*frac
        xx=x*(1+d/4);yy=y*(1+d/4)
        h=0
        if k==1:h=.06*crests[i]
        if k==2:h=.39*crests[i]
        if k==3:h=crests[i]
        if k==4:h=rimz[i]
        if k==5:h=-.48+(.13 if i%3==0 else -.03)
        if k==6:h=-1.16
        if k<5:h=min(h,max(0,d*slope*.82))
        row.append((xx,yy,h))
    rings.append(row)
vs=[v for row in rings for v in row]
fs=[];mi=[]
for k in range(len(rings)-1):
    for i in range(32):
        j=(i+1)%32;a=k*32+i;b=k*32+j;c=(k+1)*32+j;d=(k+1)*32+i
        # Outward/upward facing winding. Break upper ridge faces into planes
        # with varying strata; leave apron continuous and flat.
        is_rock=(crests[i]+crests[j])>.15
        if k==0:
            # Join the playable perimeter to the shoulder without a moat.
            idx=0 if not is_rock else (2 if i in (0,7,8,15,16,23,24,31) else 0)
            fs.append((a,d,c,b));mi.append(idx)
        elif k<4 and not is_rock:
            fs.append((a,d,c,b));mi.append(0 if k<3 else 1)
        else:
            if k>=5:
                aa=10 if k==5 else 5+rng.randrange(5)
                bb=10 if k==5 else 5+rng.randrange(5)
            elif k==4:aa=5+rng.randrange(5);bb=5+rng.randrange(5)
            elif k==1:aa=2;bb=3 if i%3==0 else 2
            elif k==3:aa=5+rng.randrange(4);bb=5+rng.randrange(4)
            else:aa=5+rng.randrange(5);bb=5+rng.randrange(5)
            if (i+k)%2:
                fs.extend([(a,d,b),(b,d,c)])
            else:
                fs.extend([(a,d,c),(a,c,b)])
            mi.extend([aa,bb])
# Closed base below land; central top is defined by the playable tile mesh.
fs.append(tuple(reversed(range((len(rings)-1)*32,len(rings)*32))))
mi.append(10)
shell=mesh("Single eroded island shell",vs,fs,MATS,mi,land)
shell["collision"]=False
shell["design"]="asymmetric hand-set coastline and corner crest profiles"

# Tactical grid as narrow world-space strips above the tile top. They are
# separate from the source geometry and deliberately excluded from GLB.
# Deduplicate equal-height shared edges; different heights stay independent.
segments={}
for y in range(8):
    for x in range(8):
        a=x-4;b=y-4;z=Z[y][x]+.006
        for p,q in [((a,b),(a+1,b)),((a+1,b),(a+1,b+1)),
                    ((a+1,b+1),(a,b+1)),((a,b+1),(a,b))]:
            key=(tuple(sorted((p,q))),round(z,6))
            segments[key]=(p,q,z)
gv=[];gf=[]
for p,q,z in segments.values():
    dx=q[0]-p[0];dy=q[1]-p[1];w=.010
    ox=-dy*w;oy=dx*w;k=len(gv)
    gv.extend([(p[0]+ox,p[1]+oy,z),(p[0]-ox,p[1]-oy,z),
               (q[0]-ox,q[1]-oy,z),(q[0]+ox,q[1]+oy,z)])
    gf.append((k,k+1,k+2,k+3))
mesh("Review grid - 64 logical tops",gv,gf,[line],[0]*len(gf),grid)
# A separate sea plane is for the contextual review only, not the model.
mesh("Sea context", [(-80,-80,-1.03),(80,-80,-1.03),(80,80,-1.03),(-80,80,-1.03)],
     [(0,1,2,3)],[water],[0],sea)
sea.hide_render=True
# Model and preview outputs are separate from game files.
for ob in scene.objects:ob.select_set(False)
export_meshes=list(land.objects)+list(tiles.objects)+list(risers.objects)
for ob in export_meshes:ob.select_set(True)
bpy.context.view_layer.objects.active=tiles.objects[0]
bpy.ops.export_scene.gltf(filepath=str(OUT/"coastal-master-v001.glb"),export_format="GLB",use_selection=True)
for ob in export_meshes:ob.select_set(False)
# Fixed world lighting and calibrated orthographic heading.
world=bpy.data.worlds.new("Coastal ambient")
world.use_nodes=True
world.node_tree.nodes.get("Background").inputs[0].default_value=(.32,.40,.47,1)
world.node_tree.nodes.get("Background").inputs[1].default_value=.42
scene.world=world
def area(name,pos,energy,color,size):
    data=bpy.data.lights.new(name,"AREA");data.energy=energy;data.color=color
    data.shape="DISK";data.size=size
    ob=bpy.data.objects.new(name,data);rig.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector((0,0,0))-ob.location).to_track_quat("-Z","Y").to_euler()
area("Warm key",(-8,-10,13),3200,(1,.89,.77),9)
area("Sky fill",(8,3,10),1800,(.70,.83,1),10)
area("Coastal rim",(1,9,8),1800,(1,.94,.85),8)
camdata=bpy.data.cameras.new("CORIUM orthographic");camdata.type="ORTHO";camdata.ortho_scale=21.8
camera=bpy.data.objects.new("Review camera",camdata);rig.objects.link(camera);scene.camera=camera
scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_x=960;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
scene.render.film_transparent=True
target=Vector((0,0,-.1))
def view(i):
    az=radians(45+90*i);d=30
    camera.location=target+Vector((d*cos(ELEV)*cos(az),d*cos(ELEV)*sin(az),d*sin(ELEV)))
    camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
def render(name,transparent):
    scene.render.filepath=str(OUT/name);bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(str(OUT/name),check_existing=False)
    w,h=im.size
    assert (w,h)==(960,720) and im.channels==4
    pix=im.pixels[:]
    a=[pix[(y*w+x)*4+3] for y in range(0,h,12) for x in range(0,w,12)]
    assert max(a)>.95
    if transparent:assert min(a)<.05 and sum(v>.5 for v in a)>200
    else:assert min(a)>.95
    bpy.data.images.remove(im)
view(0);scene.render.filepath="//view-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"coastal-master-v001.blend"))
for i in range(4):
    view(i);render("view-%02d.png"%i,True)
view(0);sea.hide_render=False;scene.render.film_transparent=False
render("sea-overview.png",False)
# Independent geometry and site clearances as data, not just a picture.
assert len(tiles.objects)==64
assert all(abs(Z[y][x])<1e-9 for y in range(8) for x in range(8) if x in (0,7) or y in (0,7))
assert all(abs(crests[i])<1e-9 for i in range(32) if 2<=i%8<=6)
for v in vs:
    x,y,z=v
    if z>0:
        assert max(abs(x),abs(y))>=4
        assert z <= (max(abs(x),abs(y))-4)*slope*.82+1e-7
manifest={
 "kind":"coastal-master-blockout-v001-not-approved-game-art",
 "blender":bpy.app.version_string,
 "source_commit":"6d6b30795f87f67fefe0f1c8fb637583fd0022d8",
 "projection":{"type":"orthographic","vertical_ratio":23/42,"azimuth_degrees":[45,135,225,315],"resolution":[960,720]},
 "playable_tiles":64,"height_px":HEIGHT,"tile_world_size":1,
 "site_frontage_cells":4,"mines_existing":[[2,2],[5,3],[3,5]],"obstacles_existing":[[1,3],[6,4]],
 "notes":"Blockout only. Sea and grid are review-only, no actors, no gameplay changes. Existing coordinates preserved; props not included.",
 "mesh_count":len(export_meshes),
 "files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.iterdir()) if p.is_file()}
}
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
print("COASTAL MASTER V001 PASS",json.dumps({"tiles":64,"views":5,"meshes":len(export_meshes)}))
