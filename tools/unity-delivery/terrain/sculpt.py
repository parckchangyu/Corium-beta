"""Author the Corium rim sculptures in Blender 4.3.2.
blender -b -t 2 -noaudio --python-exit-code 1 -P tools/unity-delivery/terrain/sculpt.py
One Blender unit equals one tactical tile. Local X follows the cliff, Y points
out to sea, Z is up. Materials use sRGB palette values, as in the rim shader.
"""
import bpy
import bmesh
from math import cos, sin, pi, tau
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from pathlib import Path
from random import Random
from struct import pack

rng = Random(587142)
rand = rng.uniform
UP = V((0,0,1))
clamp = lambda x: max(0,min(1,x))
def rgb(hexcode):
    return V(((hexcode >> 16)&255,(hexcode >> 8)&255,hexcode&255))
def tone(col, gain):
    return V(tuple(min(255,max(0,x*gain)) for x in col))
def polar(p,a,r,dz=0):
    return V(p)+V((r*cos(a),r*sin(a),dz))

# Each component is a patch with its own material assignments. Collect the
# sections separately so low quality can omit fine fringe and trailing flowers.
def emit(verts, faces, colors, kind=0):
    offset=len(points)
    points.extend(verts)
    for face,col in zip(faces, colors):
        for j in range(1,len(face)-1):
            indices.append((offset+face[0],offset+face[j],offset+face[j+1]))
            paints.append((col,kind,part))

def ridge(path,radii,palette,sides=7,kind=0,twist=.0,flat=1,noise=.075,seed=0):
    """Transport a cut section along a spine, taper it and paint its exposed edges."""
    path=list(map(V,path))
    side=V((0,1,0))
    verts=[]; faces=[]; colors=[]
    for i,center in enumerate(path):
        forward=(path[min(len(path)-1,i+1)]-path[max(i-1,0)]).normalized()
        if abs(forward.dot(side))>.975:
            side=V((1,0,0)) if abs(forward.x)<.98 else UP
        cross=forward.cross(side).normalized()
        side=cross.cross(forward).normalized()
        r=radii[i]
        for j in range(sides):
            a=tau*j/sides+twist*i+seed
            verts.append(center+(side*(cos(a)*flat)+cross*sin(a))*r*rand(1-noise,1+noise))
            if not i: continue
            k=i*sides+j;l=i*sides+(j+1)%sides
            faces.append((k-sides,l-sides,l,k))
            pal=palette(i,j) if callable(palette) else palette[j%len(palette)]
            colors.append(tone(rgb(pal),rand(.94,1.045)))
    for off,d in [(0,-1),((len(path)-1)*sides,1)]:
        faces.append(tuple(off+j*d if d==1 else sides-1-j for j in range(sides)))
        colors.append(colors[0] if off==0 else colors[-1])
    emit(verts,faces,colors,kind)

def stone(center,extent,lean,palette,kind=0,bevel=.045,cap=.65):
    """Sculpt an offset convex lobe from irregular chipped rings, then cut a
    real bevel around the hard ridges so the sun can catch their thin lips."""
    bm=bmesh.new()
    x,y,z=center; w,d,h=extent
    start=rand(0,1)
    for angle,height,radius in [(0,-1,.68),(.12,-.05,1),(.24,.78,cap)]:
        for i in range(7):
            a=start+angle+tau*i/7
            u=cos(a)*radius*rand(.8,1.1); v=sin(a)*radius*rand(.84,1.1)
            hh=height+u*.24+rand(-.18,.19)
            bm.verts.new((x+u*w+hh*lean,y+v*d,z+hh*h))
    bmesh.ops.convex_hull(bm,input=list(bm.verts))
    if bevel>0:
        bmesh.ops.bevel(bm,geom=[e for e in bm.edges if e.is_manifold and e.calc_face_angle()>.54],
                        offset=min(bevel,h*.12,w*.12),segments=1,affect='EDGES',clamp_overlap=True)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.normal_update();bm.verts.index_update()
    pts=[v.co.copy() for v in bm.verts]
    faces=[];colors=[]
    for f in bm.faces:
        height=(f.calc_center_median().z-z)/h
        band=max(0,min(len(palette)-1,int((.45+height*.36+.22*f.normal.z)*len(palette))))
        faces.append(tuple(v.index for v in f.verts))
        colors.append(tone(rgb(palette[band]),rand(.93,1.07)))
    emit(pts,faces,colors,kind)
    bm.free()

def leaves(p,angle,length,width,drop,palette,fold=.08):
    """Bent spears and drooping leaves, with a folded midrib."""
    p=V(p);pts=[p];faces=[];colors=[]
    for n,t in enumerate((.36,.69)):
        m=polar(p,angle,t*length,drop*t+length*sin(t*pi)*.29)
        w=width*(1 if n==0 else .7)
        pts.extend([polar(m,angle-pi/2,w),m+UP*fold,polar(m,angle+pi/2,w)])
    pts.append(polar(p,angle,length,drop))
    faces=[(0,1,2),(0,2,3),(1,4,5,2),(2,5,6,3),(4,7,5),(5,7,6)]
    emit(pts,faces,[rgb(palette[j]) for j in (0,1,1,2,2,3)],1)

def rosette(p,scale,pal,count):
    for i in range(count):
        f=i/count
        leaves(p,2.4*i,scale*rand(.65,1)*(1-f*.65),scale*.148,
               scale*(.15+f*.97),pal,scale*.073)

def coral(p,r,a,levels):
    axis=V((cos(a),sin(a)*.44,1))
    q=V(p)+axis*(r*.36)
    t=q+V((cos(a+.43),sin(a)*.34,1))*(r*.35)
    ridge([p,q,t],[r*.102,r*.067,r*.025],[0xd45345,0xff935e,0xffb480,0xf47050],4,1)
    if levels:
        coral(t,r*.7,a+rand(.5,.96),levels-1)
        coral(q,r*.59,a-1.46,levels-1)

def palm(p,length,lean):
    """Sea wind has folded the oldest leaves against the new crown."""
    p=V(p)
    tip=p+V((lean,0,length))
    bark=[0x414039,0x9f7951,0xd7b073,0x8c6951,0x563834]
    ridge([p,p.lerp(tip,.27)+V((.1,.05,0)),p.lerp(tip,.72)+V((-.07,.11,0)),tip],
          [.115,.079,.068,.105],bark,7,twist=.32)
    for i in range(11):
        a=2.4*i
        r=length*rand(.63,1.16)
        h=length*(.38-.096*i)
        pts=[tip]; faces=[]; cols=[]
        for j in range(1,10):
            t=j/9
            q=polar(tip,a,t*r,h*t+.27*length*sin(pi*t))
            q.x+=lean*t*.45
            w=.122*length*sin(t*pi)**.69*(.54 if (i+2*j)%5==1 else 1)
            pts.extend([polar(q,a-pi/2,w,rand(-.092,0)),q,polar(q,a+pi/2,w,rand(-.092,0))])
            k=len(pts)-3
            faces.extend([(0,k,k+1),(0,k+1,k+2)] if j==1 else
                         [(k-3,k,k+1,k-2),(k-2,k+1,k+2,k-1)])
            c=rgb(0x115b50).lerp(rgb(0xbadb56),t**1.43)
            cols.extend([tone(c,rand(.59,.9)),tone(c,rand(1,1.27))])
        emit(pts,faces,cols,1)

def tidepool():
    global part
    # An undercut limestone blowhole. The foot on the surf side is set
    # well forward so that the opening remains visible from the long diagonal.
    shore=[0x132e43,0x315863,0x658985,0xb2b293,0xe4d6b4]
    shell=[0x213e4c,0x496467,0x748477,0xb3b297,0xf1d9a6]
    grass=[0x11383a,0x39592f,0x669032,0x93b53b,0xacb949]
    stone((-1.01,-.11,-.08),(.81,.6,.84),.12,shore)
    stone((1.14,.37,-.18),(.63,.55,.69),-.03,shore)
    ridge([(-1.12,-.12,-.38),(-1.07,-.07,.43),(-.97,-.01,.98),(-.68,.03,1.24),
           (-.19,.09,1.36),(.33,.17,1.31),(.74,.26,1.12),(1.04,.29,.76),(1.09,.31,.29),(1.19,.3,-.24)],
          [.45,.47,.37,.29,.236,.245,.265,.286,.327,.44],
          [0x53675c,0xcac598,0xead8ad,0x95a47e,0x87a18a,0x557780,0x34596b,0x254254,0x24465a,0x374f60],
          10,flat=1.32,noise=.154)
    stone((-.96,-.22,.8),(.53,.53,.48),.08,shore)
    stone((-.9,.02,1.19),(.65,.58,.335),.09,shell)
    stone((-.48,.02,1.39),(.68,.43,.231),.04,grass,cap=.89)
    stone((.49,.13,1.29),(.62,.43,.242),-.11,shell,cap=.85)
    stone((1.06,.25,.76),(.402,.48,.352),-.09,shell)
    stone((1.3,-.02,.14),(.517,.426,.39),.08,shore)
    stone((1.11,.19,.975),(.4,.48,.153),-.06,grass)
    palm((-.725,-.15,1.46),.949,-.513)
    part=1
    rosette((1.01,.16,1.02),.372,[0x175654,0x438361,0x91ca71,0xe8df7f],13)
    rosette((-.16,-.03,1.516),.332,[0x105454,0x487b63,0x99c960,0xc1d878],9)
    coral((1.35,-.234,.4),.591,2.11,3)
    coral((1.52,-.28,.31),.324,1.68,2)
    for j in range(9):
        x=-1.01+.11*j
        h=rand(.18,.41)
        ridge([(x,-.06,1.52),(x+.04,-.286,1.49),(x+.08,-.39,1.397-h)],
              [.071,.049,.008],[0x134946,0x38804d,0x87ae43,0xc7d94a],5,1)
    rosette((-.95,-.4,.882),.417,[0x184c46,0x418363,0x8ccc68,0xdbe879],10)
    # A fan of coral, sea purslane and the damp upper lip of the arch.
    state=rng.getstate()
    coral((1.42,-.235,.352),.522,-.93,3)
    for j in range(4):
        t=j/3
        coral((1.374+.131*t,-.264,.329),.489-.118*t,-2+.706*j,2)
    rosette((-.686,-.211,1.495),.356,[0x134732,0x356d36,0x67a34a,0xacca65],11)
    for j in range(4):
        stone((1.25+.075*j,-.136-.059*j,.17-.068*j),(.269,.216,.163),-.037,shore,bevel=0)
    stone((-.936,-.374,.325),(.514,.358,.315),-.086,shore)
    rng.setstate(state)
    part=2
    stone((0,0,-.18),(.85,.53,.45),-.16,shore)
    stone((.59,-.11,-.19),(.49,.47,.34),-.12,shore)
    rosette((.1,-.09,.14),.56,[0x104054,0x2e836b,0x99ba55,0xf9e88d],12)
    part=3
    coral((.53,-.29,.08),.35,.69,2)
    rosette((-.52,-.14,.09),.34,[0x0b3f52,0x438a86,0x68c77a,0xecd65b],9)

def veinrock(p,sz,lean,magmatic=False):
    """Sharp inclined fault slabs with broken striation and mineral seams."""
    x,y,z=p;w,d,h=sz
    if magmatic:
        rows=[(-1,.97,0x211932),(-.39,1,0x35213a),(-.32,.98,0xff5517),
              (-.24,.94,0x5d2336),(.76,.8,0x30293e),(.95,.65,0x755171),(1,.53,0x4d435e)]
    else:
        rows=[(-1,1,0x542239),(-.37,1.06,0x8b3434),(-.19,1,0xd77347),(-.13,.95,0x4c2c37),
              (-.08,.965,0x2bb4a9),(-.03,.98,0x6a4035),(.23,1.02,0xbc5136),(.56,.96,0xe58044),
              (.64,.95,0xf3ab59),(.81,.94,0xc34c33),(.94,.89,0xef8746),(1,.77,0xffb568)]
    contour=[(cos(a)*rand(.82,1.15),sin(a)*rand(.87,1.06),rand(-.06,.06)) for a in [tau*j/10 for j in range(10)]]
    verts=[];faces=[];colors=[]
    for k,(e,r,col) in enumerate(rows):
        for j,(u,v,jitter) in enumerate(contour):
            t=e-.32*u+.18*v+jitter
            verts.append(V((x+u*w*r+t*lean,y+v*d*r,z+h*t)))
            if k:
                i=k*10+j;n=k*10+(j+1)%10
                faces.append((i-10,n-10,n,i))
                colors.append(tone(rgb(col),rand(.84,1.08)))
    faces.append(tuple(range(len(verts)-10,len(verts))))
    colors.append(rgb(0x5b476d if magmatic else 0xf7ac64))
    emit(verts,faces,colors)

def shard(p,w,h,lean,palette,kind=2):
    p=V(p);tip=p+V((lean,.02,h));m=p.lerp(tip,.69)
    verts=[];faces=[];cols=[]
    for k in range(5):
        a=k*tau/5
        verts.extend([polar(p,a,w),polar(m,a,w*.89,cos(a)*w*.67)])
    verts.append(tip)
    for k in range(5):
        i=2*k;j=(i+2)%10
        faces.extend([(i,j,j+1,i+1),(i+1,j+1,10)])
        cols.extend([rgb(palette[k%len(palette)]),rgb(palette[(k+1)%len(palette)])])
    emit(verts,faces,cols,kind)

def sandstone():
    global part
    # The soft orange bed is scoured away below a red ironstone cap.
    red=[0x5d2940,0x8c3335,0xd7623c,0xe19a5c]
    jasper=[0x542336,0x912f29,0xdb6037,0xe3834a,0xfbab56]
    patina=[0x1e3342,0x2d4e48,0x457167,0x79987e]
    turquoise=[0x114754,0x216666,0x3fb9af,0x8ee3d2,0x1c8a82]
    veinrock((-.44,.14,-.19),(1,.71,.631),-.17)
    veinrock((.73,.11,-.14),(.72,.51,.521),-.123)
    veinrock((-.68,.24,.95),(.433,.42,.795),.12)
    veinrock((-1.08,.36,1.06),(.375,.308,.71),.11)
    # Cantilever the cap and cut one fault through its broad face.
    cap_start=len(points)
    veinrock((-.749,.167,1.723),(.761,.467,.198),-.076)
    for v in points[cap_start:]:
        v.z+=.154*(v.x+.75)+.096*sin(v.x*6+v.y*.8)
        v.x+=.132*(v.y-.14)+.081*sin(v.y*9+.21)
    stone((-.413,.27,1.876),(.39,.336,.214),.083,jasper)
    stone((-.478,-.211,.726),(.46,.41,.331),.129,red)
    stone((-.521,-.264,.879),(.51,.475,.175),.046,patina)
    stone((.129,.48,.822),(.465,.345,.78),-.21,red)
    stone((.89,.022,.315),(.495,.54,.48),-.06,jasper)
    stone((.34,-.281,.175),(.791,.414,.334),-.16,patina)
    for j in range(8):
        a=2.4*j
        shard(polar((.225,-.387,.342),a,.221),rand(.081,.176),.997-.091*j,.438*cos(a)+.21,turquoise)
    part=1
    for j in range(11):
        a=2.4*j
        shard(polar((.291,-.383,.367),a,.341),rand(.04,.087),rand(.142,.317),.156*cos(a)+.06,turquoise)
    for j in range(5):
        a=2.4*j
        shard(polar((-.694,-.411,.978),a,.117),rand(.038,.078),.36-.051*j,.17*cos(a)-.064,turquoise)
    for p,r in [((1.22,.09,.061),.44),((1.4,-.276,.006),.37),((-1.37,-.06,.354),.282),((.22,-.644,.052),.245)]:
        stone(p,(r,r*.71,r*.613),-.12,red,bevel=.026)
    state=rng.getstate()
    for q,w,h in [((-1.21,.153,1.51),.366,.206),((-.679,-.198,1.21),.382,.112),
                  ((.838,-.252,.572),.415,.149),((1.04,-.335,.268),.32,.178),
                  ((.267,-.613,.197),.523,.162)]:
        stone(q,(w,w*.81,h),-.044,jasper,bevel=0)
    rng.setstate(state)
    part=2
    veinrock((.08,.03,-.21),(.84,.45,.61),-.16)
    part=3
    for j in range(3):
        shard((-.16+j*.14,-.23,.19),.11,.58-.094*j,-.21+.19*j,turquoise)

def melt(path,radii):
    """Cracked crust cools to black along the edges of the spill."""
    points=list(map(V,path))
    verts=[];faces=[];colors=[]
    for i in range((len(path)-1)*4+1):
        k=min(len(path)-2,i//4)
        t=(i-4*k)*.25
        p=points[k].lerp(points[k+1],t)
        n=(points[k+1]-points[k]).cross(V((1,0,0))).normalized()
        r=radii[k]*(1-t)+radii[k+1]*t
        for j in range(10):
            v=j/4.5-1
            edge=abs(v)
            h=r*(1-.77*edge*edge)+rand(-.024,.024)
            verts.append(p+V((r*v*rand(1.28,1.67),0,0))+n*h)
            if i and j:
                a=len(verts)-1
                heat=clamp(1-abs(v-.17*sin(i*.4))*.73+rand(-.32,.195))
                c=rgb([0x59172b,0x94211b,0xd7350d,0xff6411,0xff9117,0xffc33d][int(heat*5)])
                faces.extend([(a-11,a-10,a),(a-11,a,a-1)])
                colors.extend([tone(c,rand(.77,1.08)),tone(c,rand(.86,1.11))])
    emit(verts,faces,colors,2)

def volcano():
    global part
    basalt=[0x1f142c,0x341b32,0x482434,0x43324b,0x775778]
    crust=[0x280f27,0x4b1934,0x9f3522,0xff6a15,0xffbb40]
    fire=[0x8e1820,0xf4360a,0xff8210,0xffd263,0xff7011,0xe52505]
    veinrock((-.09,.13,-.19),(1.33,.78,.74),-.22,True)
    # A collapsed caldera. Stagger the cooling basalt buttresses to leave
    # a gap toward the board where the molten overflow pours across the sill.
    for x,y,h,r,k in [(-.97,.21,1.16,.58,-.32),(-.71,.47,1.81,.514,-.26),
                      (-.38,.71,2.02,.357,-.20),(-.07,.78,1.57,.35,.036),
                      (.444,.61,1.24,.479,.176),(.87,.27,1.06,.46,.29),
                      (.793,-.16,.865,.44,.31),(-.713,-.31,.883,.385,-.23)]:
        stone((x,y,h*.439),(r,r*.69,h*.704),k,basalt,cap=rand(.19,.469))
    stone((-.137,.149,.623),(.858,.719,.366),-.09,crust)
    stone((.063,-.392,.392),(.686,.36,.262),.095,basalt)
    # A molten lip and two rivulets wrapping opposite sides of the chimney.
    melt([(-.202,.38,.838),(-.102,.081,.862),(-.054,-.188,.856),(.11,-.411,.714),
           (.176,-.601,.562),(.109,-.703,.291),(.185,-.748,.111),(.317,-.79,-.035)],
          [.161,.197,.168,.116,.096,.067,.095,.167])
    melt([(.136,.204,.838),(.302,.116,.808),(.414,-.058,.711),(.436,-.287,.58),
           (.552,-.399,.45),(.729,-.456,.18),(.68,-.477,.053)],
          [.091,.123,.071,.082,.068,.044,.006])
    part=1
    for x,y,z,r in [(-.83,.026,1.774,.095),(.837,-.3,1.349,.113),(1.054,-.141,1.11,.072),(-.36,-.46,1.557,.051)]:
        stone((x,y,z),(r,r*.72,r*1.61),-.061,[0xf95617,0x962633,0x402c53,0x705579],3,bevel=0)
    for j in range(15):
        a=2.4*j
        r=rand(.06,.207)
        stone(polar((-.021,.121,.843),a,.51,rand(-.08,.061)),(r,r*.811,r*.93),cos(a)*.059,basalt,bevel=0)
    for x,y,h,r,k in [(-1.14,.17,.511,.412,-.157),(-.977,-.361,.513,.42,-.12),
                      (.911,-.224,.371,.38,.15),(.487,-.573,.176,.277,.112)]:
        stone((x,y,h*.43),(r,r*.874,h*.83),k,basalt)
    part=2
    veinrock((.08,.03,-.21),(.84,.45,.61),-.16,True)
    part=3
    shard((.09,.03,.19),.236,.677,-.26,basalt,0)
    shard((.157,-.12,.21),.078,.281,.091,fire)

def wisteria(p,size,b):
    leafy=[0x0c3d46,0x19675c,0x458743,0xa4c94e]
    for j in range(9):
        leaves(p,b+j*2.4,size*rand(.44,.88),size*.121,size*rand(-.27,.16),leafy,size*.042)
    for j in range(4):
        t=b+j*2.4
        start=polar(p,t,size*rand(.21,.46))
        q=polar(start,t,.065,-size*.32)
        end=polar(q,t,-.05,-size*rand(.39,.75))
        ridge([start,q,end],[.026,size*.067,.013],
              [0x732787,0xe47edb,0xffb0f2,0xb754d8,0x9033a2],5,1)
        for l in range(4):
            at=q.lerp(end,.2*l)
            leaves(at,t+l*2.4,size*.155,size*.068,-size*.19,
                   [0x712d81,0xaa49d1,0xdd63da,0xffbddf],.022)

def crown(p,scale):
    """Interlocking pads of foliage with a cooler shaded underside."""
    pal=[0x082b36,0x10453d,0x2b6b42,0x488d41,0x86ae4e]
    leaf=[0x144743,0x28683b,0x609b38,0xbad95a]
    for j in range(5):
        r=scale*(.61-.058*j)
        a=2.4*j
        q=polar(p,a,scale*.47,scale*rand(.04,.31))
        stone(q,(r,r*.86,r*.517),r*.13,pal,bevel=0,cap=.69)
        for l in range(3):
            x=polar(q,l*2.4,r*.326,r*.319)
            leaves(x,l*2.4,r*rand(.76,1.37),r*.188,r*rand(-.373,.271),leaf,r*.077)

def oldwood():
    global part
    bark=[0x623844,0x462b42,0x9f5d43,0xd08a52,0x99603a,0x66323d,0x49233b,0x47373e,0xab653f]
    moss=[0x103e42,0x235f47,0x528336,0x90b743,0xcde768]
    stone((-.57,.04,-.23),(.89,.67,.58),.16,moss)
    stone((.73,-.1,-.19),(.86,.53,.49),.21,moss)
    ridge([(-1,.14,-.31),(-.94,.12,.37),(-.66,.08,.95),(-.41,.16,1.24),(-.07,.15,1.48),
           (.44,.11,1.56),(1,.26,1.67),(1.61,.13,1.57)],
          [.55,.54,.42,.34,.29,.23,.17,.035],bark,11,twist=.43)
    # A storm-split pollard: the live stem climbs back over the hollow root.
    ridge([(-.674,.121,.877),(-.57,.22,1.25),(-.726,.235,1.747),
           (-.48,.251,2.021),(-.117,.167,2.129),(.125,.143,2.422),(.514,.267,2.526)],
          [.286,.266,.216,.15,.104,.069,.024],bark,8,twist=.21)
    ridge([(-.662,.225,1.763),(-.938,.131,2.187),(-1.349,.076,2.312),
           (-1.677,-.082,2.225),(-1.927,-.139,2.259)],
          [.174,.105,.075,.051,.019],bark,7,twist=.248)
    ridge([(-.347,.239,1.991),(-.104,.43,2.148),(.304,.529,2.075),(.782,.633,2.214)],
          [.118,.082,.044,.021],bark,6,twist=.27)
    crown((-.554,.211,2.168),.806)
    crown((-1.492,.019,2.219),.58)
    crown((.312,.147,2.469),.622)
    crown((1.102,.207,1.682),.786)
    # The lower loop is separate from the trunk, leaving a real opening.
    ridge([(-.66,.16,.71),(-.34,-.17,.53),(-.02,-.31,.68),(.12,-.32,.96),(-.06,-.29,1.08),
           (-.28,-.27,1.06),(-.31,-.27,.91),(-.23,-.32,.84)],
          [.29,.205,.167,.138,.107,.088,.066,.018],bark,8,twist=.33)
    ridge([(-.93,.11,.53),(-1.14,.13,.91),(-1.02,.09,1.57),(-1.13,.04,1.86),(-1.53,-.12,2.04)],
          [.32,.24,.16,.113,.025],bark,7,twist=.31)
    ridge([(-.67,-.18,.73),(-.27,-.42,.33),(.24,-.43,.28),(.51,-.29,.37),(.94,-.19,.32),(1.74,-.04,-.19)],
          [.237,.18,.132,.118,.09,.025],bark,9,twist=.53)
    for j in range(4):
        a=2.7+j*.89
        base=(-.97,.06,.81)
        root=[polar(base,a+t*.18,.09+.38*t,-.33*t) for t in range(4)]
        ridge(root,[.19,.154,.09,.024],bark,6,twist=.63)
    part=1
    ridge([(-1.2,-.19,.13),(-1.01,-.37,.49),(-.73,-.37,.78),(-.44,-.15,1.29),
           (-.09,-.06,1.62),(.49,.04,1.76),(.92,.22,1.81)],
          [.058,.067,.087,.075,.124,.072,.036],moss,6,1)
    for j,p in enumerate([(-1.27,-.02,1.89),(-.67,.12,1.36),(.18,.06,1.73),(.77,.12,1.74),(1.38,.18,1.59)]):
        wisteria(p,rand(.51,.87),.6*j)
    wisteria((.493,.211,2.421),.548,-.43)
    wisteria((-1.536,-.125,2.212),.472,-.84)
    # An aerial root searching for the lower bank and its paired tendril.
    ridge([(1.147,.146,1.694),(1.342,.093,1.38),(1.281,-.094,.927),
           (1.109,-.159,.576),(1.21,-.218,.159),(1.488,-.321,-.083)],
          [.092,.086,.06,.044,.053,.022],bark,6,twist=.254)
    ridge([(1.152,.132,1.645),(1.26,.162,1.306),(1.147,.089,.991),
           (1.152,-.119,.78),(1.341,-.056,.608),(1.35,.012,.437)],
          [.038,.025,.028,.023,.017,.008],moss,5,1)
    mushroom=[0x7c352b,0xb3422c,0xec6125,0xff9a3c,0xffde93]
    for h,x,r in [(.421,-.721,.139),(.566,-.94,.191),(.751,-1.026,.122)]:
        stone((x,-.389,h),(r,r*.847,r*.34),-.035,mushroom,bevel=0,cap=.93)
    rosette((.89,-.14,.24),.45,moss,10)
    # The two overhanging boughs catch more sunlight. Break up their edges
    # with broad sprays without introducing a fourth animation channel.
    state=rng.getstate()
    for base in [(-1.396,-.055,2.408),(-.357,.061,2.349),(.353,.08,2.632),(1.178,.069,1.839)]:
        for j in range(11):
            a=2.4*j
            p=polar(base,a,.158,-.039)
            leaves(p,a,rand(.212,.482),rand(.054,.096),rand(-.282,.093),
                   [0x15534a,0x2a7753,0x85b648,0xbcd867],.028)
    rng.setstate(state)
    part=2
    stone((-.03,.08,-.21),(.83,.57,.54),-.04,moss)
    ridge([(-1,.04,-.25),(-.63,-.16,.31),(-.3,.02,.52),(.14,.02,.45),(.45,-.14,.22),(.75,-.08,-.2)],
          [.17,.19,.13,.107,.079,.03],bark,8,twist=.5)
    rosette((-.56,0,.32),.51,moss,9)
    part=3
    wisteria((.12,0,.44),.6,-.3)

# Bake the near-field bounce onto exposed facets: blue light beneath the
# limestone, mineral reflection, cool skylight and fire on the crater walls.
# The small satellite accents are placed away from those local light sources.
bounce_lights={
    tidepool:[((.06,-.12,.18),1.37,0x0c4653)],
    sandstone:[((.34,-.48,.795),1.18,0x002632)],
    oldwood:[((.553,-.273,1.17),1.41,0x042329)],
    volcano:[((-.16,.123,1.01),1.28,0xa13306),((.19,-.66,.536),.78,0x7c1e03)]
}

def encode(build):
    # Bake directional light, contact and self-shadowing with Blender's BVH.
    # Shade each edge independently to preserve the glint on cut stone.
    mesh=bpy.data.meshes.new('Rim')
    mesh.from_pydata(points,[],indices)
    mesh.update()
    # Large and small landmarks are instanced separately along the coast.
    # Bake visibility independently so neither picks up a phantom shadow.
    trees=[]
    groups=[0]*len(points)
    for group in (0,1):
        faces=[f for f,paint in zip(indices,paints) if paint[2]//2==group]
        for f in faces:
            for i in f:groups[i]=group
        trees.append(BVHTree.FromPolygons(points,faces,all_triangles=True))
    key=V((-.58,-.45,.93)).normalized()
    sky=[V((cos(i*2.4),sin(i*2.4),.28+(i%4)*.44)).normalized() for i in range(10)]
    out=bytearray(pack('<HH',len(points),len(indices)))
    for vert in mesh.vertices:
        tree=trees[groups[vert.index]]
        p=vert.co
        offset=p+UP*.018+vert.normal*.012
        blocked=0
        for ray in sky:
            dist=tree.ray_cast(offset,ray,1.16)[3]
            if dist is not None:
                blocked+=clamp(1-dist/1.16)
        shade=1-.32*blocked/len(sky)
        if tree.ray_cast(offset,key,2.4)[0] is None:shade+=.06
        else:shade-=.08
        shade*=.76+.24*clamp((p.z+.25)*2.49)
        out.extend(pack('<hhhB',*(round(q*4096) for q in p),round(218*shade)))
    for face,(col,kind,part) in zip(mesh.polygons,paints):
        n=face.normal
        sun=max(0,n.dot(key))
        k=.675+.17*max(n.z,0)+.31*sun
        if kind==1:k=.84+.22*sun
        if kind>=2:k=.96+.12*sun
        c=col*k
        if kind<2 and part<2:
            for source,radius,color in bounce_lights[build]:
                ray=V(source)-face.center
                if ray.length<radius:
                    incidence=clamp(n.dot(ray.normalized()))
                    c+=rgb(color)*((1-ray.length/radius)*(.23+.77*incidence))
        c=tone(c,1)
        out.extend(pack('<HHHBBBB',*face.vertices,*(round(q) for q in c),kind|(part<<2)))
    print(mesh.name,len(points),'vertices,',len(indices),'triangles')
    bpy.data.meshes.remove(mesh)
    return out

bpy.ops.wm.read_factory_settings(use_empty=True)
data=bytearray(b'RIM1')
for build in (tidepool,sandstone,oldwood,volcano):
    points=[];indices=[];paints=[];part=0
    build()
    data.extend(encode(build))
assert len(data)<250000
Path(__file__).with_name('landmarks.bin').write_bytes(data)
print('Wrote',len(data),'bytes.')
