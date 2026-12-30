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

def tidepool():
    global part
    # A pierced tongue of wave-cut stone, patterned in cold sea-green layers.
    shore=[0x132e43,0x315863,0x658985,0xc6bb90,0xe6d6ad]
    stone((-.96,.14,-.22),(.65,.62,.74),.02,shore)
    stone((.84,.13,-.23),(.68,.53,.55),-.14,shore)
    ridge([(-1.1,.05,-.42),(-.98,.05,.28),(-.79,.09,.8),(-.46,.12,1.07),
           (-.07,.16,1.15),(.29,.08,1.04),(.51,.0,.75),(.77,-.01,.19),(.96,.02,-.32)],
          [.47,.47,.4,.33,.29,.25,.23,.3,.43],
          lambda i,j: [0x53675c,0xcac598,0xead8ad,0x85a473,0x87a18a,0x557780,0x34596b,0x254254,0x24465a,0x374f60][j],
          10,flat=1.24,noise=.145)
    stone((-.81,-.23,.52),(.57,.37,.37),.13,shore)
    stone((.97,-.24,.07),(.67,.41,.42),.08,shore)
    # Split the bridge into an eroded lintel and a wider windward foot.
    # Keep the inner arch open from both long diagonals of the board.
    state=rng.getstate()
    shell=[0x213e4c,0x496467,0x748477,0xb3b297,0xf1d9a6]
    grass=[0x17463b,0x527236,0x93ac49,0xb2c85a,0xe3d769]
    stone((.88,.09,.29),(.53,.54,.45),-.11,shell)
    stone((.62,.1,.65),(.49,.5,.29),-.11,shell)
    stone((.34,.07,.97),(.41,.49,.32),-.09,shell)
    stone((-.64,.16,1.02),(.51,.54,.31),-.19,shell)
    stone((-.18,.08,1.235),(.52,.4,.18),.03,grass,cap=.91)
    stone((.65,-.21,.83),(.29,.22,.14),-.08,grass,cap=.81)
    stone((.86,.24,.588),(.43,.28,.19),-.03,grass)
    part=1
    rosette((.77,.15,.68),.44,[0x175654,0x438361,0x91ca71,0xe8df7f],13)
    rosette((.5,-.31,.9),.31,[0x105454,0x487b63,0x99c960,0xc1d878],9)
    coral((.83,.43,.66),.32,-.6,2)
    coral((.43,.36,1.09),.36,.5,2)
    for j in range(7):
        x=-.41+.105*j
        h=rand(.14,.45)
        ridge([(x,.21,1.37),(x+.04,.445,1.32),(x+.08,.459,1.24-h)],
              [.061,.048,.008],[0x134946,0x38804d,0x87ae43,0xc7d94a],5,1)
    rng.setstate(state)
    coral((.81,-.44,.3),.54,2.11,3)
    coral((1.11,-.4,.24),.38,1.68,2)
    ridge([(-1.07,-.32,.14),(-.91,-.31,.54),(-.66,-.25,.96),(-.37,-.2,1.21),(-.12,-.16,1.31)],
          [.042,.077,.056,.047,.01],[0x346b49,0x8aae51,0xcee768],5,1)
    rosette((-.68,-.03,1.17),.61,[0x134e56,0x22776c,0x76bf70,0xe4ed96],13)
    rosette((-.95,-.4,.64),.37,[0x184c46,0x418363,0x8ccc68,0xdbe879],10)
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

def cauldron(magma):
    global part
    pal=[0x551e33,0xc32f16,0xff721d,0xffce53,0xffab21] if magma else [0x166578,0x209e9e,0x59e1c4,0xbffff1,0x22c0bf]
    veinrock((-.43,.12,.39),(.91,.66,1.14 if magma else .93),-.25,magma)
    veinrock((.63,.11,-.09),(.79,.56,.74),-.29,magma)
    veinrock((-.5,-.41,-.1),(.63,.26,.67),-.11,magma)
    stone((1.21,.07,-.16),(.48,.42,.51),-.21,
          [0x25192f,0x412439,0x564668,0x95738b] if magma else [0x5d2940,0x8c3335,0xd7623c,0xe19a5c])
    part=1
    if magma:
        # Skewed splinters floating apart above a lit fault.
        for i,(x,y,z,r) in enumerate([(-.91,0,2.13,.16),(.71,-.09,1.36,.21),(1.1,-.11,.91,.09),(-.36,-.46,1.61,.052)]):
            stone((x,y,z),(r,r*.72,r*1.61),-.11,[0xf95617,0x962633,0x402c53,0x705579],3,.013)
        spine=[(-.96,-.19,1.66),(-.84,-.4,1.45),(-.65,-.58,1.19),(-.7,-.63,.95),(-.41,-.64,.68),(-.31,-.69,.51)]
        ridge(spine,[.03,.06,.027,.046,.065,.01],pal,5,2)
    for j in range(5):
        a=j*2.4
        shard(polar((.27,-.39,.25),a,.15),.082+.024*(j%2),(.55 if magma else .79)-j*.071,
              .31*cos(a)+.095,pal)
    part=2
    veinrock((.08,.03,-.21),(.84,.45,.61),-.16,magma)
    part=3
    for j in range(3):
        shard((-.16+j*.14,-.23,.19),.11,.58-.094*j,-.21+.19*j,pal)

def wisteria(p,size,b):
    leafy=[0x144547,0x2e8268,0x7ab644,0xcae36a]
    for j in range(9):
        leaves(p,b+j*2.4,size*rand(.44,.88),size*.16,size*rand(-.26,.1),leafy,size*.06)
    for j in range(4):
        t=b+j*2.4
        start=polar(p,t,size*rand(.21,.46))
        q=polar(start,t,.065,-size*.32)
        end=polar(q,t,-.05,-size*rand(.39,.75))
        ridge([start,q,end],[.026,size*.094,.013],
              [0x732787,0xe47edb,0xffb0f2,0xb754d8,0x9033a2],5,1)
        for l in range(4):
            at=q.lerp(end,.2*l)
            leaves(at,t+l*2.4,size*.155,size*.068,-size*.19,
                   [0x712d81,0xaa49d1,0xdd63da,0xffbddf],.022)

def oldwood():
    global part
    bark=[0x623844,0x462b42,0x9f5d43,0xd08a52,0x99603a,0x66323d,0x49233b,0x47373e,0xab653f]
    moss=[0x103e42,0x235f47,0x528336,0x90b743,0xcde768]
    stone((-.57,.04,-.23),(.89,.67,.58),.16,moss)
    stone((.73,-.1,-.19),(.86,.53,.49),.21,moss)
    ridge([(-1,.14,-.31),(-.94,.12,.37),(-.66,.08,.95),(-.41,.16,1.24),(-.07,.15,1.48),
           (.44,.11,1.56),(1,.26,1.67),(1.61,.13,1.57)],
          [.55,.54,.42,.34,.29,.23,.17,.035],bark,11,twist=.43)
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
    rosette((.89,-.14,.24),.45,moss,10)
    part=2
    stone((-.03,.08,-.21),(.83,.57,.54),-.04,moss)
    ridge([(-1,.04,-.25),(-.63,-.16,.31),(-.3,.02,.52),(.14,.02,.45),(.45,-.14,.22),(.75,-.08,-.2)],
          [.17,.19,.13,.107,.079,.03],bark,8,twist=.5)
    rosette((-.56,0,.32),.51,moss,9)
    part=3
    wisteria((.12,0,.44),.6,-.3)

def encode():
    # Bake directional light, contact and self-shadowing with Blender's BVH.
    # Shade each edge independently to preserve the glint on cut stone.
    mesh=bpy.data.meshes.new('Rim')
    mesh.from_pydata(points,[],indices)
    mesh.update()
    tree=BVHTree.FromPolygons(points,indices,all_triangles=True)
    key=V((-.58,-.45,.93)).normalized()
    sky=[V((cos(i*2.4),sin(i*2.4),.28+(i%4)*.44)).normalized() for i in range(10)]
    out=bytearray(pack('<HH',len(points),len(indices)))
    for vert in mesh.vertices:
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
        c=tone(col,k)
        out.extend(pack('<HHHBBBB',*face.vertices,*(round(q) for q in c),kind|(part<<2)))
    print(mesh.name,len(points),'vertices,',len(indices),'triangles')
    bpy.data.meshes.remove(mesh)
    return out

bpy.ops.wm.read_factory_settings(use_empty=True)
data=bytearray(b'RIM1')
for build in (tidepool,lambda:cauldron(False),oldwood,lambda:cauldron(True)):
    points=[];indices=[];paints=[];part=0
    build()
    data.extend(encode())
assert len(data)<250000
Path(__file__).with_name('landmarks.bin').write_bytes(data)
print('Wrote',len(data),'bytes.')
