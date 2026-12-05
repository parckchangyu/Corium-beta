"""CORIUM Coastal Bridgehead v007 — editable 3D blockout for art approval."""
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin, cos, asin, sqrt, radians, pi, exp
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
mountains=collection("08 | Independent coastal mountain massifs")
dressing=collection("09 | Low nonblocking coastal scree and grasses")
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
 (.19,.155,.12),(.27,.215,.16),(.35,.28,.20),(.13,.12,.105),(.43,.36,.27)
])]
wet=mat("Wet intertidal rock",(.145,.185,.18))
line=mat("Muted tactical line",(.068,.080,.064))
water=mat("Deep petrol blue sea",(.035,.13,.17),.36)
# V007 material pass. Keep approved V005 mesh geometry and world projection.
# Material networks are world-space so neighbouring tops never show seams.
def noise_node(n,l,vec,scale,detail=2,roughness=.65):
    node=n.new("ShaderNodeTexNoise")
    node.inputs["Scale"].default_value=scale
    node.inputs["Detail"].default_value=detail
    node.inputs["Roughness"].default_value=roughness
    l.new(vec,node.inputs["Vector"])
    return node.outputs["Fac"]

def math_node(n,l,op,a,b=0):
    node=n.new("ShaderNodeMath");node.operation=op
    for v,slot in [(a,node.inputs[0]),(b,node.inputs[1])]:
        if isinstance(v,(int,float)):slot.default_value=v
        else:l.new(v,slot)
    return node.outputs[0]

def color_ramp(n,l,factor,stops):
    node=n.new("ShaderNodeValToRGB")
    r=node.color_ramp
    r.interpolation="EASE"
    r.elements[0].position=stops[0][0];r.elements[0].color=(*stops[0][1],1)
    r.elements[1].position=stops[-1][0];r.elements[1].color=(*stops[-1][1],1)
    for p,col in stops[1:-1]:
        e=r.elements.new(p);e.color=(*col,1)
    l.new(factor,node.inputs[0])
    return node.outputs["Color"]

def scale_vec(n,l,vec,xyz):
    node=n.new("ShaderNodeVectorMath");node.operation="MULTIPLY"
    node.inputs[1].default_value=xyz;l.new(vec,node.inputs[0])
    return node.outputs["Vector"]

def bump_normal(n,l,bs,height,strength,distance,normal=None):
    b=n.new("ShaderNodeBump");b.inputs["Strength"].default_value=strength
    b.inputs["Distance"].default_value=distance
    l.new(height,b.inputs["Height"])
    if normal is not None:l.new(normal,b.inputs["Normal"])
    else:l.new(b.outputs["Normal"],bs.inputs["Normal"])
    return b.outputs["Normal"]

def mix_color(n,l,f,a,b):
    m=n.new("ShaderNodeMixRGB");m.blend_type="MIX"
    if isinstance(f,(int,float)):m.inputs[0].default_value=f
    else:l.new(f,m.inputs[0])
    for v,s in [(a,m.inputs[1]),(b,m.inputs[2])]:
        if isinstance(v,tuple):s.default_value=(*v,1)
        else:l.new(v,s)
    return m.outputs[0]

def clamp01(n,l,a):
    return math_node(n,l,"MINIMUM",math_node(n,l,"MAXIMUM",a,0),1)

def ground_material():
    m=mat("Coastal meadow | broken grass mats and granular earth",(.29,.31,.15))
    nt=m.node_tree;n=nt.nodes;l=nt.links
    p=n.new("ShaderNodeNewGeometry").outputs["Position"]
    bs=n.get("Principled BSDF")
    broad=noise_node(n,l,p,.65,3.1,.72)
    edge=noise_node(n,l,p,6.2,3.4,.73)
    clumps=noise_node(n,l,p,16,2.0)
    grains=noise_node(n,l,p,43,2.1)
    f=math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",broad,.72),math_node(n,l,"MULTIPLY",edge,.28))
    # Distinct organic patch edges, with moss and dry grass rather than a
    # uniform airbrushed green fog. Detail follows the actual world surface.
    cover=color_ramp(n,l,f,[(.30,(.95,.95,.95)),(.43,(.86,.86,.86)),(.49,(.20,.20,.20)),(.59,(.02,.02,.02))])
    grass=color_ramp(n,l,clumps,[(.15,(.075,.115,.025)),(.38,(.12,.175,.045)),(.58,(.20,.235,.070)),(.82,(.29,.30,.102))])
    soil_color=color_ramp(n,l,grains,[(.15,(.22,.155,.084)),(.38,(.32,.24,.13)),(.62,(.43,.35,.20)),(.88,(.55,.46,.30))])
    col=mix_color(n,l,cover,soil_color,grass)
    xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
    # Slightly darker packed earth in low areas; height is not modified.
    dry=clamp01(n,l,math_node(n,l,"MULTIPLY",math_node(n,l,"ADD",xyz.outputs["Z"],.08),5))
    low=mix_color(n,l,.12,col,(.20,.17,.095))
    l.new(mix_color(n,l,dry,low,col),bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value=.95
    relief=math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",clumps,.36),math_node(n,l,"MULTIPLY",grains,.64))
    bump_normal(n,l,bs,relief,.30,.030)
    return m

def rock_detail(material,base_color,wet_surface=False):
    nt=material.node_tree;n=nt.nodes;l=nt.links
    g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
    bs=n.get("Principled BSDF")
    xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
    z=xyz.outputs["Z"]
    # Warped anisotropic field, irregular bed thickness and interrupted
    # vertical joints. No uniform sine-wave striping across the cliff.
    warp=noise_node(n,l,p,1.65,3.2)
    w2=noise_node(n,l,p,5.0,2.3)
    vec=n.new("ShaderNodeCombineXYZ")
    l.new(xyz.outputs["X"],vec.inputs[0]);l.new(xyz.outputs["Y"],vec.inputs[1])
    wz=math_node(n,l,"ADD",z,math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",warp,.32),math_node(n,l,"MULTIPLY",w2,.045)))
    l.new(wz,vec.inputs[2])
    beds=noise_node(n,l,scale_vec(n,l,vec.outputs[0],(.65,.72,7.5)),5.2,2.8,.72)
    weather=noise_node(n,l,p,3.4,3.0)
    grains=noise_node(n,l,p,34,2.0)
    f=math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",weather,.47),math_node(n,l,"MULTIPLY",beds,.41))
    f=math_node(n,l,"ADD",f,math_node(n,l,"MULTIPLY",grains,.12))
    def tint(factor):return tuple(min(.9,max(.012,v*factor)) for v in base_color)
    stone=color_ramp(n,l,f,[(.13,tint(.47)),(.31,tint(.70)),(.47,tint(.97)),(.63,tint(1.26)),(.86,tint(1.54))])
    # Fissures read at the game's scale, but break instead of drawing an
    # uninterrupted tiled network on every face.
    crack=n.new("ShaderNodeTexVoronoi");crack.feature="DISTANCE_TO_EDGE"
    crack.inputs["Scale"].default_value=6.8
    l.new(scale_vec(n,l,p,(1.3,1.3,.36)),crack.inputs["Vector"])
    gap=clamp01(n,l,math_node(n,l,"MULTIPLY",crack.outputs["Distance"],11.0))
    crack_color=math_node(n,l,"MULTIPLY",math_node(n,l,"SUBTRACT",1,gap),math_node(n,l,"MAXIMUM",math_node(n,l,"SUBTRACT",weather,.35),0))
    stone=mix_color(n,l,crack_color,stone,tint(.35))
    # Moss catches on shoulders, wet band sits by actual waterline (-1.03).
    normal=n.new("ShaderNodeSeparateXYZ");l.new(g.outputs["Normal"],normal.inputs[0])
    up=clamp01(n,l,math_node(n,l,"MULTIPLY",math_node(n,l,"SUBTRACT",normal.outputs["Z"],.48),2.0))
    moss=math_node(n,l,"MULTIPLY",up,clamp01(n,l,math_node(n,l,"MULTIPLY",math_node(n,l,"SUBTRACT",weather,.53),2.6)))
    stone=mix_color(n,l,moss,stone,(.105,.145,.048))
    damp=math_node(n,l,"SUBTRACT",1,clamp01(n,l,math_node(n,l,"MULTIPLY",math_node(n,l,"ADD",z,1.08),2.15)))
    wet_col=tuple(v*.44 for v in base_color)
    l.new(mix_color(n,l,damp,stone,wet_col),bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value=.72 if wet_surface else .89
    relief=math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",beds,.64),math_node(n,l,"MULTIPLY",gap,.36))
    first=bump_normal(n,l,bs,relief,.42,.065)
    second=bump_normal(n,l,bs,grains,.25,.023,first)
    l.new(second,bs.inputs["Normal"])

def sea_detail(material):
    nt=material.node_tree;n=nt.nodes;l=nt.links
    p=n.new("ShaderNodeNewGeometry").outputs["Position"]
    bs=n.get("Principled BSDF")
    broad=noise_node(n,l,p,.22,2.2)
    ripple=noise_node(n,l,scale_vec(n,l,p,(.82,3.4,1)),3.8,2.6)
    swells=noise_node(n,l,scale_vec(n,l,p,(.5,2.1,1)),1.05,2)
    f=math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",broad,.72),math_node(n,l,"MULTIPLY",ripple,.28))
    deep=color_ramp(n,l,f,[(.12,(.006,.027,.056)),(.40,(.009,.065,.105)),(.64,(.019,.13,.17)),(.88,(.035,.20,.23))])
    xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
    # Soft shallow coastal band following the near-square base (not a
    # hard painted rectangular outline), broken by the same wave field.
    radius=math_node(n,l,"MAXIMUM",math_node(n,l,"ABSOLUTE",xyz.outputs["X"]),math_node(n,l,"ABSOLUTE",xyz.outputs["Y"]))
    distance=math_node(n,l,"SUBTRACT",math_node(n,l,"ADD",radius,math_node(n,l,"MULTIPLY",broad,.38)),5.85)
    shallow=math_node(n,l,"SUBTRACT",1,clamp01(n,l,math_node(n,l,"MULTIPLY",distance,.74)))
    near=color_ramp(n,l,f,[(.12,(.013,.09,.105)),(.52,(.035,.22,.23)),(.88,(.075,.30,.29))])
    l.new(mix_color(n,l,shallow,deep,near),bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value=.41
    bs.inputs["Metallic"].default_value=.06
    relief=math_node(n,l,"ADD",math_node(n,l,"MULTIPLY",swells,.45),math_node(n,l,"MULTIPLY",ripple,.55))
    bump_normal(n,l,bs,relief,.27,.052)

ground=ground_material()
for i,material in enumerate(rock):
    rock_detail(material,tuple(material.diffuse_color[:3]))
rock_detail(wet,(.095,.135,.13),True)
rock_detail(soil,(.29,.22,.13))
rock_detail(sand2,(.44,.35,.22))
sea_detail(water)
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
# Macro silhouette is a square in world space, diamond at fixed camera.
# Natural variation belongs to the rock massifs, not to large bays or arms.
D=[
 1.68,1.61,1.72,1.66,1.58,1.72,1.83,1.77,
 1.80,1.71,1.79,1.85,1.67,1.76,1.69,1.75,
 1.73,1.82,1.71,1.78,1.86,1.73,1.64,1.77,
 1.76,1.67,1.82,1.70,1.63,1.79,1.71,1.76
]
# Each side has a different skyline, with clustered peaks and saddles.
H=[
 .72,.43,.90,.62,.27,.48,.81,.36,
 .96,.54,1.05,.69,.88,.31,.62,.77,
 .58,1.03,.61,.87,.39,1.08,.68,.45,
 .93,.61,.30,.74,.98,.41,.86,.55
]
R=[
 -.14,-.27,-.10,-.22,-.32,-.15,-.08,-.20,
 -.07,.04,-.12,-.04,-.18,-.22,-.06,-.12,
 -.20,-.03,-.09,-.22,-.08,.04,-.19,-.15,
 -.10,-.22,-.11,-.06,-.16,-.24,-.07,-.12
]
def sample(values,i):
    t=i/4;j=int(t);f=t-j
    return values[j%32]*(1-f)+values[(j+1)%32]*f
N=128
boundary=[]
for side in range(4):
    for i in range(32):
        t=-4+i*.25
        boundary.append([(t,-4),(4,t),(-t,4),(-4,-t)][side])
slope=sin(ELEV)/cos(ELEV)
# Four settled views use diagonal rays. Allow extra relief within their
# exact visibility envelope; intermediate rotation still uses this same
# static geometry and needs a later in-engine transition check.
limit=slope*sqrt(2)*.91

# V007: the approved V004 footprint, face topology, materials, rock count
# and root positions are immutable. Only positive mountain elevations are
# lowered around the four logical site frontages. Low seam stones remain.
# The four frontages retain distinct elevations; never cut a flat corridor.
SITE_FACTORS={"A":.70,"B":.72,"C":.64,"D":.68}
SITE_CORE=2.0
SITE_BLEND=3.30
relief_samples={s:{"count":0,"before":0.0,"after":0.0} for s in "ABCD"}
corner_samples={"count":0,"before":0.0,"after":0.0}
def site_relief(x,y,z):
    if z<=0:return z
    if abs(x)>abs(y):
        name="B" if x>0 else "D"
        t=abs(y)
    else:
        name="A" if y>0 else "C"
        t=abs(x)
    u=max(0,min(1,(t-SITE_CORE)/(SITE_BLEND-SITE_CORE)))
    u=u*u*(3-2*u)
    factor=SITE_FACTORS[name]+(1-SITE_FACTORS[name])*u
    result=z*factor
    record=relief_samples[name] if t<=SITE_CORE else corner_samples if t>=SITE_BLEND else None
    if record is not None:
        record["count"]+=1
        record["before"]=max(record["before"],z)
        record["after"]=max(record["after"],result)
    return result

rings=[]
for k,frac in enumerate([0,.055,.16,.31,.52,.74,.92,1,1.045,1.09]):
    row=[]
    for i,(x,y) in enumerate(boundary):
        width=sample(D,i)
        wobble=1+.026*sin(i*.63+k*.59)+.019*sin(i*1.31-k*.72)
        d=width*frac*(1 if k==0 else wobble)
        xx=x*(1+d/4);yy=y*(1+d/4)
        h=sample(H,i);rim=sample(R,i)
        # No empty shoulder: first 0.1 tile is already broken stone.
        if k==0:height=0
        elif k==1:height=.085*h
        elif k==2:height=.26*h
        elif k==3:height=.49*h+.025*sin(i*.79)
        elif k==4:height=.75*h+.035*sin(i*.67)
        elif k==5:height=.69*h+.05*sin(i*.87)
        elif k==6:height=.30*h+.40*rim
        elif k==7:height=rim
        elif k==8:height=-.61+.12*sin(i*.57)+.07*sin(i*1.11)
        else:height=-1.30+.09*sin(i*.41)
        if k<=7:height=min(height,max(0,d*limit))
        row.append((xx,yy,site_relief(xx,yy,height)))
    rings.append(row)
vs=[v for row in rings for v in row]
fs=[];mi=[]
for k in range(len(rings)-1):
    for i in range(N):
        j=(i+1)%N;a=k*N+i;b=k*N+j;c=(k+1)*N+j;d=(k+1)*N+i
        h=sample(H,i)
        if k==0:idx=0 if i%9 in (0,1) else 2
        elif k==1:idx=3 if i%8 in (0,1,2) else 2
        elif k==2:idx=5 if h>.50 else 3
        elif k==3:idx=6 if sin(i*.63)>.1 else 7
        elif k==4:idx=7 if h>.60 else 5
        elif k==5:idx=6 if i%7<4 else 5
        elif k==6:idx=5 if h>.50 else 2
        elif k==7:idx=6 if i%5 else 8
        else:idx=10
        if k>=2:
            if (i+k)%2:fs.extend([(a,d,b),(b,d,c)])
            else:fs.extend([(a,d,c),(a,c,b)])
            mi.extend([idx,idx])
        else:fs.append((a,d,c,b));mi.append(idx)
fs.append(tuple(reversed(range((len(rings)-1)*N,len(rings)*N))))
mi.append(10)
shell=mesh("Single eroded island shell",vs,fs,MATS,mi,land)
shell["collision"]=False
shell["design"]="approved v004 shoreline and foothills, graduated lower ridges at A/B/C/D"

# Layered independent rock massifs. Their broad roots overlap the
# underlying shoulder and neighbouring formations; no ring of identical
# cones. Each peak has an explicitly art-directed position and height.
# tuple: (side, along coordinate, half length, base outward depth,
#         peak world elevation, tilt). Low ridges and high stacks alternate.
design=[
 (0,-3.45,.72,1.58,.86,.12),(0,-2.45,.78,1.62,1.16,-.18),
 (0,-1.22,.72,1.47,.80,.05),(0,.02,.66,1.43,.57,-.12),
 (0,1.02,.85,1.71,1.24,.17),(0,2.38,.77,1.58,.92,-.13),
 (0,3.38,.56,1.55,.72,.10),
 (1,-3.32,.72,1.59,1.04,.07),(1,-2.18,.84,1.72,1.32,-.10),
 (1,-.80,.77,1.63,.92,.18),(1,.36,.68,1.48,.67,-.05),
 (1,1.42,.81,1.70,1.22,.11),(1,2.72,.86,1.58,1.05,-.16),
 (1,3.62,.48,1.50,.65,.03),
 (2,-3.40,.69,1.53,.83,-.08),(2,-2.36,.82,1.76,1.36,.16),
 (2,-1.04,.78,1.63,1.00,-.09),(2,.20,.76,1.66,1.20,.12),
 (2,1.52,.76,1.55,.78,-.17),(2,2.67,.83,1.72,1.28,.10),
 (2,3.59,.49,1.55,.69,-.04),
 (3,-3.30,.72,1.64,1.10,.14),(3,-2.12,.85,1.62,.88,-.13),
 (3,-.77,.72,1.48,.62,.06),(3,.38,.81,1.70,1.31,-.09),
 (3,1.71,.83,1.60,.96,.13),(3,3.00,.76,1.66,1.19,-.12),
 (3,3.70,.40,1.51,.64,.03)
]
rock_vertices=[]
rock_faces=[]
peaks=[]
def sidepoint(side,t,d):
    return [(t,-4-d),(4+d,t),(-t,4+d),(-4-d,-t)][side]
def make_massif(idx,side,t,w,depth,peak,lean):
    rr=random.Random(7001+idx*37)
    sides=11+(idx%3)
    angles=[2*pi*i/sides+rr.uniform(-.12,.12) for i in range(sides)]
    rad=[rr.uniform(.83,1.15) for _ in angles]
    # Root begins at the logical edge, but never inside it. Higher layers
    # shift outward; close to the board each vertex obeys the view envelope.
    ringspec=[
        (.49*depth,.49*depth,1.04,-.075),
        (.54*depth,.45*depth,1.02,.15),
        (.66*depth,.34*depth,.86,.37),
        (.78*depth,.23*depth,.67,.65),
        (.86*depth,.13*depth,.44,.86),
        (.91*depth,.065*depth,.23,1.0)
    ]
    verts=[]
    for k,(centre,span,tw,f) in enumerate(ringspec):
        for j,ang in enumerate(angles):
            q=max(.012,min(depth+.025,centre+span*sin(ang)*rad[j]))
            tang=t+lean*(k/5)+w*tw*cos(ang)*rad[j]
            # Keep the macro diamond and clip each vertex to the coast band.
            tang=max(-4.07,min(4.07,tang))
            x,y=sidepoint(side,tang,q)
            z=f*peak if k==0 else f*peak*(.87+.22*rr.random())
            z=min(z,max(0,(max(abs(x),abs(y))-4)*limit))
            verts.append((x,y,site_relief(x,y,z)))
    faces=[tuple(reversed(range(sides)))];indices=[3]
    for k in range(len(ringspec)-1):
        for j in range(sides):
            i=k*sides+j;ii=k*sides+(j+1)%sides
            # A split joint or stepped rock face, with coherent strata.
            faces.append((i,ii,ii+sides,i+sides))
            indices.append([1,0,2,1,4][k] if j%5 else 3)
    p=(len(ringspec)-1)*sides
    faces.append(tuple(range(p,p+sides)));indices.append(4 if idx%4 else 2)
    obj=mesh("Massif_%02d"%idx,verts,faces,rock,indices,mountains)
    obj["collision"]=False;obj["side"]=side;obj["root_distance"]=min(max(abs(x),abs(y))-4 for x,y,z in verts)
    off=len(rock_vertices);rock_vertices.extend(verts)
    rock_faces.extend(tuple(off+i for i in f) for f in faces)
    peaks.append(max(v[2] for v in verts))
for i,p in enumerate(design):make_massif(i,*p)

# Add low, irregular foot boulders in the narrow seam, never in the 8x8.
for i in range(48):
    side=i%4;t=-3.8+7.6*(i//4+.25+.40*rng.random())/12
    q=.09+.16*rng.random();w=.11+.12*rng.random()
    verts=[]
    for level,fac in [(-.035,1),(.09,.77),(.16,.30)]:
        for j in range(7):
            a=2*pi*j/7;d=max(.012,q+w*fac*sin(a))
            x,y=sidepoint(side,t+w*fac*cos(a),d)
            verts.append((x,y,min(level,d*limit)))
    faces=[tuple(reversed(range(7)))]
    for k in range(2):
        for j in range(7):
            a=k*7+j;b=k*7+(j+1)%7
            faces.append((a,b,b+7,a+7))
    faces.append(tuple(range(14,21)))
    mesh("Footstone_%02d"%i,verts,faces,rock,[1]*(len(faces)-1)+[2],mountains)
    off=len(rock_vertices);rock_vertices.extend(verts)
    rock_faces.extend(tuple(off+j for j in f) for f in faces)
# All modeled exterior vertices remain out of the playable domain and
# beneath the four fixed-view visibility envelopes.
assert len(design)==28 and len(mountains.objects)==76
assert max(peaks)-min(peaks)>.35
for name,rec in relief_samples.items():
    assert rec["count"]>0 and rec["after"]>0
    assert abs(rec["after"]/rec["before"]-SITE_FACTORS[name])<1e-8
assert corner_samples["count"]>0
assert abs(corner_samples["before"]-corner_samples["after"])<1e-8
for x,y,z in vs+rock_vertices:
    assert max(abs(x),abs(y))>=4-1e-8
    if z>0:
        assert z <= (max(abs(x),abs(y))-4)*limit+1e-7
# Tiny dressing sits on the approved v006 exterior, never modifies it.
# Ray casting is against existing rocks and coast, not an invented height.
terrain_points=vs+rock_vertices
terrain_faces=list(fs[:-1])+[tuple(len(vs)+i for i in face) for face in rock_faces]
terrain_bvh=BVHTree.FromPolygons(terrain_points,terrain_faces,all_triangles=False)
detail_rng=random.Random(77107)
shard_v=[];shard_f=[];shard_m=[]
grass_v=[];grass_f=[];grass_m=[]
shards=0;tufts=0

def terrain_at(x,y):
    hit,normal,index,distance=terrain_bvh.ray_cast(Vector((x,y,4)),Vector((0,0,-1)),6)
    if hit is None:return None
    if hit.z<-.15 or abs(normal.z)<.48:return None
    # Ignore steep/high silhouettes: only low shoulders and foot crevices.
    if hit.z>.46:return None
    return hit.z

def fit_detail(x,y,z):
    d=max(abs(x),abs(y))-4
    return d>=.018 and z<=d*limit-1e-6

def add_shard(x,y,z,r):
    rr=detail_rng
    angle=rr.uniform(0,2*pi)
    h=r*rr.uniform(.45,.8)
    vv=[]
    for k in range(6):
        a=angle+2*pi*k/6
        radius=r*rr.uniform(.76,1.1)
        vv.append((x+radius*cos(a),y+radius*sin(a),z-.025))
    for k in range(3):
        a=angle+2*pi*k/3
        vv.append((x+.48*r*cos(a),y+.48*r*sin(a),z+h*rr.uniform(.7,1.0)))
    if not all(fit_detail(*v) for v in vv):return False
    j=len(shard_v);shard_v.extend(vv)
    for k in range(6):
        shard_f.append((j+k,j+(k+1)%6,j+6+((k+1)//2)%3,j+6+k//2))
        # Remove duplicated vertices from the triangular side faces.
        shard_f[-1]=tuple(dict.fromkeys(shard_f[-1]))
        shard_m.append(rr.randrange(3))
    shard_f.append((j+6,j+7,j+8));shard_m.append(2)
    return True

def add_tuft(x,y,z,r):
    rr=detail_rng;vv=[];ff=[];mm=[]
    for blade in range(8):
        a=rr.uniform(0,2*pi);radius=rr.uniform(0,r*.65)
        bx=x+cos(a)*radius;by=y+sin(a)*radius
        h=rr.uniform(.055,.145);w=rr.uniform(.013,.027)
        tx,ty=bx+cos(a)*h*.42,by+sin(a)*h*.42
        k=len(vv)
        vv.extend([(bx-w*sin(a),by+w*cos(a),z-.01),(bx+w*sin(a),by-w*cos(a),z-.01),(tx,ty,z+h)])
        ff.append((k,k+1,k+2));mm.append(rr.randrange(3))
    if not all(fit_detail(*v) for v in vv):return False
    off=len(grass_v);grass_v.extend(vv);grass_f.extend(tuple(off+k for k in f) for f in ff);grass_m.extend(mm)
    return True

# Cluster along natural fractures; no uniform picket fence, no large props.
for side in range(4):
    for cluster in range(13):
        t=detail_rng.uniform(-3.82,3.82)
        q=detail_rng.uniform(.19,.58)
        grassy=detail_rng.random()<.62
        for item in range(detail_rng.randint(3,7)):
            tang=t+detail_rng.uniform(-.20,.20)
            d=q+detail_rng.uniform(-.12,.13)
            x,y=sidepoint(side,tang,d)
            z=terrain_at(x,y)
            if z is None:continue
            if grassy and item<3:
                if add_tuft(x,y,z,detail_rng.uniform(.055,.115)):tufts+=1
            else:
                if add_shard(x,y,z,detail_rng.uniform(.035,.095)):shards+=1
assert shards>0 and tufts>0
mesh("Polish coastal scree",shard_v,shard_f,[rock[0],rock[1],rock[2]],shard_m,dressing)
grasses=[mat("Coastal blade shadow",(.065,.11,.025)),mat("Dry olive blade",(.145,.19,.043)),mat("Sunlit straw blade",(.31,.30,.093))]
mesh("Polish sparse dry grasses",grass_v,grass_f,grasses,grass_m,dressing)
assert all(fit_detail(*v) for v in shard_v+grass_v)
for ob in dressing.objects:ob["collision"]=False
# Preserve existing carrier bounds; include all added low-detail faces.
off=len(rock_vertices)
rock_vertices.extend(shard_v)
rock_faces.extend(tuple(off+i for i in f) for f in shard_f)
off=len(rock_vertices)
rock_vertices.extend(grass_v)
rock_faces.extend(tuple(off+i for i in f) for f in grass_f)

# Existing carrier positions are logical only. Export terrain height
# bounds for a separate screen-space review with actual in-game sprite alpha.
half_length=2.45
half_width=.65
anchors=[]
def overlaps(face,cx,cy,hx,hy):
    p=[vs[i] for i in face]
    return (min(v[0] for v in p)<=cx+hx and max(v[0] for v in p)>=cx-hx
        and min(v[1] for v in p)<=cy+hy and max(v[1] for v in p)>=cy-hy)
def site_ground(cx,cy,hx,hy):
    # Include the independent massifs in the terrain bound.
    rock_heights=[]
    for f in rock_faces:
        p=[rock_vertices[i] for i in f]
        if min(v[0] for v in p)<=cx+hx and max(v[0] for v in p)>=cx-hx and min(v[1] for v in p)<=cy+hy and max(v[1] for v in p)>=cy-hy:
            rock_heights.append(max(v[2] for v in p))
    return max([0]+rock_heights+[max(vs[i][2] for i in f) for f in fs[:-1] if overlaps(f,cx,cy,hx,hy)])
for i,name in enumerate("ABCD"):
    cx,cy=[(0,5.15),(5.15,0),(0,-5.15),(-5.15,0)][i]
    hx,hy=(half_length,half_width) if i%2==0 else (half_width,half_length)
    ground_z=site_ground(cx,cy,hx,hy)
    anchors.append({"site":name,"xy":[cx,cy],"terrain_bound":ground_z})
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
export_meshes=list(land.objects)+list(tiles.objects)+list(risers.objects)+list(mountains.objects)+list(dressing.objects)
for ob in export_meshes:ob.select_set(True)
bpy.context.view_layer.objects.active=tiles.objects[0]
bpy.ops.export_scene.gltf(filepath=str(OUT/"coastal-master-v007.glb"),export_format="GLB",use_selection=True)
for ob in export_meshes:ob.select_set(False)
# Fixed world lighting and calibrated orthographic heading.
world=bpy.data.worlds.new("Coastal ambient")
world.use_nodes=True
world.node_tree.nodes.get("Background").inputs[0].default_value=(.32,.40,.47,1)
world.node_tree.nodes.get("Background").inputs[1].default_value=.42
scene.world=world
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"
def area(name,pos,energy,color,size):
    data=bpy.data.lights.new(name,"AREA");data.energy=energy;data.color=color
    data.shape="DISK";data.size=size
    ob=bpy.data.objects.new(name,data);rig.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector((0,0,0))-ob.location).to_track_quat("-Z","Y").to_euler()
area("Warm key",(-8,-10,13),2850,(1,.91,.81),5)
area("Sky fill",(8,3,10),1060,(.74,.85,1),9)
area("Coastal rim",(1,9,8),1400,(1,.94,.85),8)
camdata=bpy.data.cameras.new("CORIUM orthographic");camdata.type="ORTHO";camdata.ortho_scale=1120/(42*sqrt(2))
camera=bpy.data.objects.new("Review camera",camdata);rig.objects.link(camera);scene.camera=camera
scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1120;scene.render.resolution_y=800;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
scene.render.film_transparent=True
target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    camera.location=target+Vector((d*cos(ELEV)*cos(az),d*cos(ELEV)*sin(az),d*sin(ELEV)))
    camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
def render(name,transparent):
    scene.render.filepath=str(OUT/name);bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(str(OUT/name),check_existing=False)
    w,h=im.size
    assert (w,h)==(1120,800) and im.channels==4
    pix=im.pixels[:]
    a=[pix[(y*w+x)*4+3] for y in range(0,h,12) for x in range(0,w,12)]
    assert max(a)>.95
    if transparent:assert min(a)<.05 and sum(v>.5 for v in a)>200
    else:assert min(a)>.95
    bpy.data.images.remove(im)
view(0);scene.render.filepath="//view-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"coastal-master-v007.blend"))
for i in range(4):
    view(i);render("view-%02d.png"%i,True)
sea.hide_render=False;scene.render.film_transparent=False
for i in range(4):
    view(i);render("sea-overview.png" if i==0 else "sea-view-%02d.png"%i,False)

# Independent geometry and site clearances as data, not just a picture.
assert len(tiles.objects)==64
assert all(abs(Z[y][x])<1e-9 for y in range(8) for x in range(8) if x in (0,7) or y in (0,7))
assert len(anchors)==4
assert max(D)-min(D)<=.45
assert max(H)>.95 and min(H)<.30
for v in vs:
    x,y,z=v
    if z>0:
        assert max(abs(x),abs(y))>=4
        assert z <= (max(abs(x),abs(y))-4)*limit+1e-7
manifest={
 "kind":"coastal-master-polish-v007-not-approved-game-art",
 "blender":bpy.app.version_string,
 "source_commit":"6d6b30795f87f67fefe0f1c8fb637583fd0022d8",
 "projection":{"type":"orthographic","vertical_ratio":23/42,"azimuth_degrees":[45,135,225,315],"resolution":[1120,800],"native_pixels_per_render_pixel":1,"mirror_x_for_game_view":True},
 "playable_tiles":64,"height_px":HEIGHT,"tile_world_size":1,
 "site_policy":"diamond-airborne-visibility","hover_anchors":anchors,"mines_existing":[[2,2],[5,3],[3,5]],"obstacles_existing":[[1,3],[6,4]],
 "notes":"Approved v004 coastline, 28 layered massifs and 48 edge stones unchanged in plan. A/B/C/D positive relief lowered by 30/28/36/32 percent in the central frontage and smoothly blended to unchanged corners. Fixed-view visibility only. No gameplay changes.",
 "material_pass":{"geometry_baseline":"v005","scope":"v006 terrain fixed; irregular rock material, meadow and shoreline shaders; low exterior-only dressing","materials":["fragmented meadow and granular sand","irregular warped sediment and moss","wet cliff base","shallow/deep rippled sea"],"runtime_bake_required":True},
 "polish":{"geometry_baseline":"v006","scree_count":shards,"grass_tuft_count":tufts,"dressing_vertices":len(shard_v)+len(grass_v),"dressing_outside_playable":True,"fixed_camera_visibility_envelope":True},
 "mesh_count":len(export_meshes),
 "mountain_count":len(design),"foothill_stones":48,"mountain_peak_range":[min(peaks),max(peaks)],"fixed_view_visibility_envelope":limit,
 "site_relief":{"baseline":"v004","factors":SITE_FACTORS,"core_half_width":SITE_CORE,"blend_until":SITE_BLEND,"site_samples":relief_samples,"corner_samples":corner_samples},
 "files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.iterdir()) if p.is_file()}
}
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
print("COASTAL MASTER V007 PASS",json.dumps({"tiles":64,"views":8,"meshes":len(export_meshes)}))
