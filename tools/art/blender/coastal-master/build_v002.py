"""CORIUM Coastal Bridgehead v002 — editable 3D blockout for art approval."""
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
hover=collection("07 | Review-only hover anchors and proxies")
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
# One coherent world-space ground material crosses the tile seams.
# The procedural material is for the Blender review; a later integration
# pass must bake it into portable textures, rather than export the nodes.
def ground_material():
    m=mat("Continuous sand and dry grass",(.37,.36,.20))
    nt=m.node_tree;n=nt.nodes;l=nt.links
    geom=n.new("ShaderNodeNewGeometry")
    noise=n.new("ShaderNodeTexNoise");noise.inputs["Scale"].default_value=.58
    noise.inputs["Detail"].default_value=2.5
    l.new(geom.outputs["Position"],noise.inputs["Vector"])
    ramp=n.new("ShaderNodeValToRGB")
    r=ramp.color_ramp
    r.elements.remove(r.elements[1])
    for i,(p,c) in enumerate([
        (.18,(.18,.23,.105,1)),(.36,(.24,.29,.135,1)),
        (.48,(.36,.36,.20,1)),(.60,(.49,.42,.28,1)),(.82,(.56,.48,.33,1))
    ]):
        e=r.elements[0] if i==0 else r.elements.new(p)
        e.position=p;e.color=c
    l.new(noise.outputs["Fac"],ramp.inputs[0])
    bs=n.get("Principled BSDF")
    l.new(ramp.outputs["Color"],bs.inputs["Base Color"])
    fine=n.new("ShaderNodeTexNoise");fine.inputs["Scale"].default_value=14
    fine.inputs["Detail"].default_value=2
    l.new(geom.outputs["Position"],fine.inputs["Vector"])
    bump=n.new("ShaderNodeBump");bump.inputs["Strength"].default_value=.18
    bump.inputs["Distance"].default_value=.045
    l.new(fine.outputs["Fac"],bump.inputs["Height"])
    l.new(bump.outputs["Normal"],bs.inputs["Normal"])
    return m
ground=ground_material()
MATS=[ground,sand2,soil,turf,turf2,*rock,wet]
def mesh(name,vs,fs,materials,indices,col):
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],fs);me.update()
    ob=bpy.data.objects.new(name,me);col.objects.link(ob)
    for m in materials:me.materials.append(m)
    for p,i in zip(me.polygons,indices):p.material_index=i
    return ob

# Individual flat tile tops, same physical dimensions, no bevel/gap/warp.
# Keep the colour/material continuous across the rigid logical tops.
for y in range(8):
    for x in range(8):
        a=x-4;b=y-4;h=Z[y][x]
        ob=mesh("Tile_%d_%d"%(x,y),[(a,b,h),(a+1,b,h),(a+1,b+1,h),(a,b+1,h)],
                [(0,1,2,3)],[ground],[0],tiles)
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
# Free coastal silhouette. Sites no longer carve four artificial gaps:
# one elongated eastern rock headland, a wider northern ridge, a thin
# southern beach and a broken western coast. The 8x8 boundary is unchanged.
# 32 art-directed control points, sampled at half-cell spacing.
# South (SW->SE), east (SE->NE), north (NE->NW), west (NW->SW).
D=[
 1.30,.78,.42,.23,.29,.48,.83,1.38,
 2.10,2.72,3.18,2.90,2.42,1.72,.92,.49,
 .66,1.18,2.04,2.72,3.03,2.49,1.69,1.10,
 .92,.62,.36,.25,.48,.88,1.36,1.67
]
H=[
 .32,.20,.03,0,0,0,.09,.45,
 .80,1.12,1.53,1.37,1.10,.68,.25,.04,
 .12,.35,.78,1.22,1.48,1.05,.59,.29,
 .28,.12,.03,0,.03,.20,.51,.69
]
R=[
 -.22,-.28,-.36,-.38,-.35,-.29,-.18,.02,
 .13,.22,.33,.24,.17,-.03,-.22,-.30,
 -.20,-.12,.04,.16,.24,.10,-.12,-.25,
 -.15,-.26,-.34,-.36,-.27,-.15,-.01,.08
]
def sample(values,i):
    t=i/2;j=int(t);f=t-j
    return values[j%32]*(1-f)+values[(j+1)%32]*f
N=64
boundary=[]
for side in range(4):
    for i in range(16):
        t=-4+i*.5
        boundary.append([(t,-4),(4,t),(-t,4),(-4,-t)][side])
slope=sin(ELEV)/cos(ELEV)
rings=[]
# Ridges run through the side centres where appropriate. The shore contours
# descend in irregular bands, with low beach shelves in other sections.
for k,frac in enumerate([0,.18,.37,.55,.75,.92,1.0,1.035,1.09]):
    row=[]
    for i,(x,y) in enumerate(boundary):
        width=sample(D,i)
        # Two spatial wavelengths break the edge into ledges without moving
        # the inner boundary or changing the playable tiles.
        wobble=1+.065*sin(i*.83+k*.46)+.035*sin(i*1.77-k*.58)
        d=width*frac*(1 if k==0 else wobble)
        xx=x*(1+d/4);yy=y*(1+d/4)
        h=sample(H,i);rim=sample(R,i)
        if k==0:height=0
        elif k==1:height=.10*h
        elif k==2:height=.34*h+.025*sin(i*.77)
        elif k==3:height=.73*h+.045*sin(i*.61)
        elif k==4:height=h*(.94+.07*sin(i*.57))
        elif k==5:height=.60*h+.40*rim
        elif k==6:height=rim
        elif k==7:height=-.55+.11*sin(i*.67)+.06*sin(i*1.29)
        else:height=-1.25+.08*sin(i*.41)
        if k<=6:
            # Limit visibility only, not site openings. No positive exterior
            # elevation can project into the flat board at any azimuth.
            height=min(height,max(0,d*slope*.80))
        row.append((xx,yy,height))
    rings.append(row)
vs=[v for row in rings for v in row]
fs=[];mi=[]
for k in range(len(rings)-1):
    for i in range(N):
        j=(i+1)%N;a=k*N+i;b=k*N+j;c=(k+1)*N+j;d=(k+1)*N+i
        rocky=(sample(H,i)+sample(H,j))>.55
        # Continuous earth shoulder and consistent sandstone strata, rather
        # than randomly coloured triangles. Broad planes form the blockout.
        if k<2:idx=0
        elif k==2:idx=0 if not rocky else 2
        elif k==3:idx=0 if not rocky else (6 if sin(i*.63)>.1 else 7)
        elif k==4:idx=0 if not rocky else 5
        elif k==5:idx=1 if not rocky else 7
        elif k==6:idx=6 if rocky else 2
        else:idx=10
        if k>=3 and rocky:
            fs.extend([(a,d,b),(b,d,c)])
            mi.extend([idx,idx if k==7 else min(9,idx+(1 if i%7==1 else 0))])
        else:
            fs.append((a,d,c,b));mi.append(idx)
fs.append(tuple(reversed(range((len(rings)-1)*N,len(rings)*N))))
mi.append(10)
shell=mesh("Single eroded island shell",vs,fs,MATS,mi,land)
shell["collision"]=False
shell["design"]="free asymmetric coast; no compulsory raised ring or site openings"

# Existing logical carrier centres, relative to board centre. This is review
# metadata only: game coordinates, simulation, flight paths are not changed.
# A conservative overlap test uses triangle/quad bounds, not a single sample.
# Two neutral proxies show opposite berth positions in a separate preview.
half_length=1.65
half_width=.53
clearance=.60
anchors=[]
def overlaps(face,cx,cy,hx,hy):
    p=[vs[i] for i in face]
    return (min(v[0] for v in p)<=cx+hx and max(v[0] for v in p)>=cx-hx
        and min(v[1] for v in p)<=cy+hy and max(v[1] for v in p)>=cy-hy)
def site_ground(cx,cy,hx,hy):
    return max([0]+[max(vs[i][2] for i in f) for f in fs[:-1] if overlaps(f,cx,cy,hx,hy)])
for i,name in enumerate("ABCD"):
    cx,cy=[(0,5.15),(5.15,0),(0,-5.15),(-5.15,0)][i]
    hx,hy=(half_length,half_width) if i%2==0 else (half_width,half_length)
    ground_z=site_ground(cx,cy,hx,hy)
    bottom=ground_z+clearance
    anchors.append({"site":name,"xy":[cx,cy],"terrain_bound":ground_z,
                    "hull_bottom":bottom,"minimum_clearance":clearance})
    ob=bpy.data.objects.new("Hover anchor "+name,None);hover.objects.link(ob)
    ob.empty_display_type="ARROWS";ob.empty_display_size=.45
    ob.location=(cx,cy,bottom)
    ob["terrain_bound"]=ground_z;ob["minimum_clearance"]=clearance
    if name not in ("B","D"):continue
    # Non-game-art proxy. Hull has a simple chamfered footprint and deckhouse.
    hullmat=mat("Review proxy "+name, (.22,.32,.42) if name=="B" else (.43,.26,.22),.58)
    deckmat=mat("Review deck "+name,(.36,.43,.46),.72)
    outline=[(-1.65,-.29),(-1.31,-.53),(1.25,-.53),(1.65,-.18),
             (1.65,.18),(1.25,.53),(-1.31,.53),(-1.65,.29)]
    def xy(u,v):
        return (cx-v,cy+u) if i%2 else (cx+u,cy+v)
    pv=[(*xy(u,v),bottom+hh) for hh in (0,.32) for u,v in outline]
    pf=[tuple(reversed(range(8))),tuple(range(8,16))]
    pf.extend((j,(j+1)%8,(j+1)%8+8,j+8) for j in range(8))
    mesh("Carrier proxy "+name,pv,pf,[hullmat,deckmat],[0,1]+[0]*8,hover)
    # A low offset bridge gives a clear aircraft-carrier-like silhouette.
    bv=[(*xy(u,v),bottom+hh) for hh in (.32,.55) for u,v in
        [(-.95,-.25),(-.40,-.25),(-.40,.25),(-.95,.25)]]
    bf=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    mesh("Carrier proxy bridge "+name,bv,bf,[deckmat],[0]*6,hover)
hover.hide_render=True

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
bpy.ops.export_scene.gltf(filepath=str(OUT/"coastal-master-v002.glb"),export_format="GLB",use_selection=True)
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
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"coastal-master-v002.blend"))
for i in range(4):
    view(i);render("view-%02d.png"%i,True)
view(0);sea.hide_render=False;scene.render.film_transparent=False
render("sea-overview.png",False)
hover.hide_render=False
render("hover-overview.png",False)
hover.hide_render=True
# Independent geometry and site clearances as data, not just a picture.
assert len(tiles.objects)==64
assert all(abs(Z[y][x])<1e-9 for y in range(8) for x in range(8) if x in (0,7) or y in (0,7))
assert len(anchors)==4
assert all(a["hull_bottom"]>=a["terrain_bound"]+clearance-1e-8 for a in anchors)
# Confirm this is not another uniform four-sided ridge or four flat sites.
assert max(a["terrain_bound"] for a in anchors)-min(a["terrain_bound"] for a in anchors)>.20
assert max(H)>1 and min(H)==0
for v in vs:
    x,y,z=v
    if z>0:
        assert max(abs(x),abs(y))>=4
        assert z <= (max(abs(x),abs(y))-4)*slope*.80+1e-7
manifest={
 "kind":"coastal-master-blockout-v002-not-approved-game-art",
 "blender":bpy.app.version_string,
 "source_commit":"6d6b30795f87f67fefe0f1c8fb637583fd0022d8",
 "projection":{"type":"orthographic","vertical_ratio":23/42,"azimuth_degrees":[45,135,225,315],"resolution":[960,720]},
 "playable_tiles":64,"height_px":HEIGHT,"tile_world_size":1,
 "site_policy":"free-coast-airborne","hover_anchors":anchors,"mines_existing":[[2,2],[5,3],[3,5]],"obstacles_existing":[[1,3],[6,4]],
 "notes":"Freeform coast blockout. Sea, grid and two mock hulls are review-only, not GLB/game assets. The procedural ground material requires baking for runtime. No gameplay changes.",
 "mesh_count":len(export_meshes),
 "files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.iterdir()) if p.is_file()}
}
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
print("COASTAL MASTER V002 PASS",json.dumps({"tiles":64,"views":6,"meshes":len(export_meshes)}))
