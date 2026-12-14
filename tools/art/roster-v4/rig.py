"""Rig existing Artlist and Higgsfield Tripo H3.1 exports for the season one review build.

Usage: python3 rig.py path/to/U01.glb output/U01.glb
The 15-joint coordinate convention, weight diffusion and base clips are
adapted from elite-wave3. Original artwork and intake GLBs stay untouched.
"""
import argparse, hashlib, json, struct, subprocess
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from scipy.sparse import coo_matrix, diags

parser=argparse.ArgumentParser()
parser.add_argument("source",type=Path)
parser.add_argument("output",type=Path)
args=parser.parse_args()
if args.source.resolve()==args.output.resolve():raise ValueError("Cannot replace source")
src=args.source.read_bytes()
digest=lambda b:hashlib.sha256(b).hexdigest()
unit=args.source.stem
fitFile=Path(__file__).with_name('fit.json')
if unit.startswith('M'):fitFile=Path(__file__).resolve().parents[2]/'monarch'/'fit.json'
profiles=json.loads(fitFile.read_text())
cfg=profiles[unit]
assert digest(src)==cfg['sha256'], "Input differs from the fitted mesh"
assert src[:4]==b'glTF' and len(src)==struct.unpack_from('<I',src,8)[0]
n=struct.unpack_from("<I",src,12)[0]
j=json.loads(src[20:20+n])
raw=src[28+n:]
assert len(j["meshes"])==len(j["nodes"])==1 and not j.get("skins")
prim=j["meshes"][0]["primitives"][0]
def view(index):
    v=j["bufferViews"][index]
    start=v.get("byteOffset",0)
    return raw[start:start+v["byteLength"]]
def read_accessor(index,dtype,width):
    a=j["accessors"][index]
    v=j["bufferViews"][a["bufferView"]]
    assert not v.get("byteStride")
    return np.frombuffer(view(a["bufferView"]),dtype=dtype,count=a["count"]*width,offset=a.get("byteOffset",0)).reshape(-1,width).copy()
p=read_accessor(prim["attributes"]["POSITION"],"<f4",3)
norm=read_accessor(prim["attributes"]["NORMAL"],"<f4",3)
index_dtype={5121:"u1",5123:"<u2",5125:"<u4"}[j["accessors"][prim["indices"]]["componentType"]]
ind=read_accessor(prim["indices"],index_dtype,1).reshape(-1,3)
assert len(ind)>0 and len(p)>0
# Proper rotation (determinant +1), uniform scale and ground alignment only.
p=p[:,[2,1,0]]*[-1,1,1]
norm=norm[:,[2,1,0]]*[-1,1,1]
# Correct the stance of angled references before measuring attachment boxes.
yaw=cfg.get('yawDeg',0)
if yaw:
    rot=Rotation.from_euler('y',yaw,degrees=True)
    p=rot.apply(p)
    norm=rot.apply(norm)
p-=[(p[:,0].min()+p[:,0].max())/2,p[:,1].min(),(p[:,2].min()+p[:,2].max())/2]
# Profiles are measured in source space at unit bounding-box height.
# Centre on the stance, not the overall width of off-axis equipment.
cx,h,span,arm_r,arm_l=cfg["fit"]
scale=1/h
p[:,0]-=cx
p*=scale
x,y,z=p.T
names=["pelvis","chest","head","right_upper_arm","right_forearm","right_hand","left_upper_arm","left_forearm","left_hand","right_thigh","right_shin","right_foot","left_thigh","left_shin","left_foot"]
parents=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13]
B=len(names)
hip=.46; shoulder=.745
def median_depth(mask):
    return float(np.median(z[mask])) if np.any(mask) else 0.
cz=median_depth((abs(x)<.12)&(y>.29)&(y<.52))
hz=median_depth((abs(x)<.068)&(y>.825)&(y<.958))
z-=cz
hz-=cz
piv=[[0,hip,0],[0,.64,0],[0,.82,hz]]
for side,hand in [(-1,arm_r),(1,arm_l)]:
    px=(hand[0]-cx)*scale
    py=hand[1]*scale
    pz=median_depth((abs(x-px)<.034)&(abs(y-py)<.048))
    sx=side*span*scale
    ex=(px+sx)/2+side*(.017 if py<.56 else .06)
    ey=.595 if py<.56 else py-.075
    ez=median_depth((abs(x-ex)<.036)&(abs(y-ey)<.051))
    piv.extend([[sx,shoulder,0],[ex,ey,ez],[px,py,pz]])
for side in (-1,1):
    mask=(y<.09)&(x*side>.03)&(x*side<.195)
    ankle=np.median(x[mask]) if mask.any() else side*.14
    az=median_depth(mask)-.015
    piv.extend([[side*.078,.445,0],[(ankle+side*.078)*.5,.242,.012+az*.55],[ankle,.072,az]])
piv=np.array(piv)
def smooth(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def segdist(a,b):
    a,b=np.asarray(a),np.asarray(b); d=b-a
    t=np.clip((p-a)@d/(d@d),0,1)
    return np.linalg.norm(p-a-t[:,None]*d,axis=1)
W=np.zeros((len(p),B))
# Arm influence follows bent arms down to the wrist. Each side has its own
# outside contour, which keeps long capes and outer armour on the torso.
leg=1-smooth(.38,.5,y)
head=smooth(.745,.846,y)*(1-smooth(.095,.165,abs(x))*(1-smooth(.825,.91,y)))
left=smooth(-.022,.022,x)
for upper,fore,hand,side in [(3,4,5,1-left),(6,7,8,left)]:
    distances=np.stack([segdist(piv[upper],piv[fore]),segdist(piv[fore],piv[hand]),np.linalg.norm(p-piv[hand],axis=1)],axis=1)
    dmin=distances.min(1)
    w=side*(1-head)*(1-smooth(.078,.14,dmin))*smooth(span*scale*.4,span*scale*1.1,abs(x))
    w*=smooth(min(.32,piv[hand,1]-.1),min(.404,piv[hand,1]-.015),y)
    q=np.exp(-(distances-dmin[:,None])/.029)
    q/=q.sum(1,keepdims=True)
    W[:,[upper,fore,hand]]=w[:,None]*q
body=1-W.sum(1)-head
W[:,2]=head
W[:,0]=body*(1-leg)*(1-smooth(.476,.62,y))
W[:,1]=body*(1-leg)-W[:,0]
for thigh,shin,foot,side in [(9,10,11,1-left),(12,13,14,left)]:
    w=leg*side*body
    knee=smooth(.18,.30,y);ankle=1-smooth(.062,.13,y)
    W[:,thigh]=w*knee;W[:,shin]=w*(1-knee)*(1-ankle);W[:,foot]=w*(1-knee)*ankle
locked=np.zeros(len(p),bool)
def rigid(mask,bone):
    W[mask]=0;W[mask,bone]=1;locked[mask]=True
# Additional anchors for single-piece props, longer garments and horns.
# Each box is in the input mesh coordinate system with ground y=0.
sx=x/scale+cx
sy=y/scale
for bone,x0,x1,y0,y1,*depth in cfg.get("boxes",[]):
    m=(sx>x0)&(sx<x1)&(sy>y0)&(sy<y1)
    if depth:m&=(z>depth[0])&(z<depth[1])
    rigid(m,bone)
# Every welded position must have finite normalized influences.
empty=W.sum(1)<1e-10;W[empty,1]=1
# Coincident UV seam vertices get identical weights.
unique,inv=np.unique(p.round(5),axis=0,return_inverse=True)
weights_sum=np.zeros((len(unique),B)); np.add.at(weights_sum,inv,W)
W=weights_sum[inv]
joint=np.argsort(-W,axis=1,kind="stable")[:,:4]
weight=np.take_along_axis(W,joint,axis=1)
assert np.all(weight.sum(axis=1)>0)
weight/=weight.sum(axis=1,keepdims=True)
# V2: diffuse joint transitions along the actual welded triangle connectivity,
# not through space (which would mix nearby but separate armor surfaces).
# Lock the two-ring rigid hand/equipment interior; preserve the authored poses,
# original positions, UV seams and topology. All root contact keys below are
# recomputed using these refined weights.
_, first, welded = np.unique(p.round(5), axis=0, return_index=True, return_inverse=True)
wp = p[first]
initial = np.zeros((len(p), B))
np.put_along_axis(initial, joint, weight, axis=1)
base = initial[first]
edges = np.unique(np.sort(welded[ind][:, [[0,1],[1,2],[2,0]]].reshape(-1,2), axis=1), axis=0)
edges = edges[edges[:,0] != edges[:,1]]
a,b = edges.T
strength = 1 / np.maximum(np.linalg.norm(wp[a]-wp[b],axis=1), .005)
adj = coo_matrix((np.r_[strength,strength], (np.r_[a,b],np.r_[b,a])), shape=(len(wp),len(wp))).tocsr()
adj = diags(1/np.maximum(np.asarray(adj.sum(1)).ravel(),1e-12)) @ adj
dominant = base.argmax(1)
rigid_hand = (base.max(1)>.999) & np.isin(dominant,[5,8])
same = (adj @ np.eye(B)[dominant])[np.arange(len(wp)),dominant]
core = rigid_hand & (same>.999)
core &= (adj @ core.astype(float))>.999
core |= locked[first]
refined = base.copy()
for _ in range(30):
    refined = .55*refined + .45*(adj @ refined)
    refined[core] = base[core]
order = np.argsort(-refined,axis=1,kind="stable")[:,:4]
values = np.take_along_axis(refined,order,axis=1)
values /= values.sum(1,keepdims=True)
joint,weight = order[welded],values[welded]
assert np.allclose(weight.sum(1),1) and np.allclose(refined[core],base[core])
# Repack just the referenced buffers. Keep topology and UVs. Reduce the
# texture budget for the web player without flattening the PBR material.
blob=bytearray()
views=[];acc=[]
old_views=j['bufferViews'];old_acc=j['accessors']
j['bufferViews']=views;j['accessors']=acc
def pack_image(data,size,quality):
    return subprocess.run(['convert','-limit','thread','1','-','-resize',str(size)+'x'+str(size)+'>','-strip','-sampling-factor','4:4:4','-quality',str(quality),'jpg:-'],input=data,capture_output=True,check=True).stdout
for i,img in enumerate(j['images']):
    v=old_views[img['bufferView']];o=v.get('byteOffset',0)
    data=pack_image(raw[o:o+v['byteLength']],1024 if i==0 else 512,94 if i==0 else 90)
    while len(blob)%4:blob.append(0)
    img.update(bufferView=len(views),mimeType='image/jpeg')
    views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
    blob.extend(data)
def append(values,dtype,typ,component,bounds=False,target=None):
    a=np.ascontiguousarray(values,dtype=dtype)
    while len(blob)%4:blob.append(0)
    row=dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes)
    if target:row["target"]=target
    views.append(row);blob.extend(a.tobytes())
    r=dict(bufferView=len(views)-1,componentType=component,type=typ,count=len(a))
    if bounds:r.update(min=a.min(axis=0).reshape(-1).tolist(),max=a.max(axis=0).reshape(-1).tolist())
    acc.append(r);return len(acc)-1
a=old_acc[prim['attributes']['TEXCOORD_0']]
v=old_views[a['bufferView']]
uv=np.frombuffer(raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),dtype='<f4',count=2*len(p)).reshape(-1,2)
assert len(p)<65536 and np.allclose(uv.clip(0,1),uv,atol=.001)
prim['attributes']={'TEXCOORD_0':append(uv,'<f4','VEC2',5126,False,34962)}
prim['indices']=append(ind.reshape(-1),'<u2','SCALAR',5123,False,34963)
prim["attributes"].update(POSITION=append(p,"<f4","VEC3",5126,True,34962),NORMAL=append(norm,"<f4","VEC3",5126,False,34962),
  JOINTS_0=append(joint,"<u2","VEC4",5123,False,34962),WEIGHTS_0=append(weight,"<f4","VEC4",5126,False,34962))
j["nodes"][0].update(name=unit,skin=0)
for i,name in enumerate(names):
    q=dict(name=name,translation=(piv[i] if parents[i]<0 else piv[i]-piv[parents[i]]).tolist())
    children=[k+1 for k,par in enumerate(parents) if par==i]
    if children:q["children"]=children
    j["nodes"].append(q)
ib=np.tile(np.eye(4),(B,1,1));ib[:,3,:3]=-piv
j["skins"]=[dict(name=unit+" armor rig",joints=list(range(1,B+1)),skeleton=1,inverseBindMatrices=append(ib,"<f4","MAT4",5126))]
j["scenes"][0]["nodes"]=[0,1]
j["animations"]=[]
# Authored motion offsets in degrees on anatomical local joints, no gameplay translation.
# One-shot clips settle to neutral; guard and death intentionally hold their final pose.
def motion(name,times,poses,ground_all=False):
    times=np.asarray(times,dtype=float)
    angles=np.zeros((len(times),B,3))
    for k,pose in enumerate(poses):
        for bone,xyz in pose.items():angles[k,names.index(bone)]=xyz
    # Long props and a tightly fitted coat use shorter arcs.
    angles[:,3:9]*=cfg.get("armGain",.72)
    if name=='walk': angles[:,3:9]*=.64
    if cfg.get("coat"): angles[:,9:]*=.58
    dense=np.unique(np.r_[times,np.linspace(0,times[-1],int(np.ceil(times[-1]*60))+1)])
    local=np.stack([Slerp(times,Rotation.from_euler("xyz",angles[:,i],degrees=True))(dense).as_matrix() for i in range(B)],axis=1)
    qs=[Rotation.from_euler("xyz",angles[:,i],degrees=True).as_quat() for i in range(B)]
    ids=append(times,"<f4","SCALAR",5126,True)
    samplers=[];channels=[]
    def channel(node,path,i,o):
        channels.append(dict(sampler=len(samplers),target=dict(node=node,path=path)))
        samplers.append(dict(input=i,output=o,interpolation="LINEAR"))
    for i in range(B):
        if np.any(angles[:,i]):
            channel(i+1,"rotation",ids,append(qs[i],"<f4","VEC4",5126))
    # Include low carried props in the ground solve. Use all vertices for a fall.
    # Preserve the ground plane without altering the underlying battle position.
    keys=[];mins=[]
    mask=np.ones(len(p),dtype=bool) if ground_all else (y<.23)
    v=p[mask];jj=joint[mask];ww=weight[mask]
    for lm in local:
        R=np.empty_like(lm);T=np.empty_like(piv)
        for i,par in enumerate(parents):
            if par<0:R[i]=lm[i];T[i]=piv[i]
            else:R[i]=R[par]@lm[i];T[i]=T[par]+R[par]@(piv[i]-piv[par])
        transformed=np.zeros_like(v)
        for lane in range(4):
            idx=jj[:,lane];transformed+=(np.einsum("nij,nj->ni",R[idx],v-piv[idx])+T[idx])*ww[:,lane,None]
        bottom=float(transformed[:,1].min())
        keys.append(piv[0]-[0,bottom,0]);mins.append(bottom)
    gt=append(dense,"<f4","SCALAR",5126,True)
    channel(1,"translation",gt,append(keys,"<f4","VEC3",5126))
    j["animations"].append(dict(name=name,samplers=samplers,channels=channels))
    return dict(name=name,duration=float(times[-1]),channels=len(channels),groundCorrectionMax=max(abs(v) for v in mins))
N={}
def pose(**kw):return kw
motions=[]
def add(name,t,frames,all_vertices=False):motions.append(motion(name,t,frames,all_vertices))
add("idle",[0,.6,1.2,1.8,2.4],[N,pose(chest=[1,1,0],head=[-1,2,0],right_upper_arm=[1,0,0]),N,pose(chest=[-1,-1,0],head=[1,-2,0]),N])
add("walk",[0,.15,.30,.45,.60],[N,pose(pelvis=[0,3,0],right_thigh=[-19,0,0],right_shin=[12,0,0],right_foot=[6,0,0],left_thigh=[17,0,0],left_shin=[9,0,0],right_upper_arm=[8,0,0],left_upper_arm=[-5,0,0]),N,pose(pelvis=[0,-3,0],left_thigh=[-19,0,0],left_shin=[12,0,0],left_foot=[6,0,0],right_thigh=[17,0,0],right_shin=[9,0,0],right_upper_arm=[-8,0,0],left_upper_arm=[5,0,0]),N])
# Role accents and hand dominance are fed by the individual mesh profile.
primary=cfg.get("primary","right")
secondary='left' if primary=='right' else 'right'
flip=1 if primary=='right' else -1
def reach(upper,lower,other,torso,twist,nod):
    return {primary+'_upper_arm':[upper,0,0],primary+'_forearm':[lower,0,0],
            secondary+'_upper_arm':[other,0,0],'chest':[torso,twist*flip,0],'head':[nod,-twist*.4*flip,0]}
role=cfg["role"]
duration,wind,swing={
    "수호":(.52,(-6,-5,-9,-5,-10,3),(-32,-16,-15,11,12,-5)),
    "돌격":(.41,(9,5,-12,-8,-14,5),(-42,-12,11,15,13,-6)),
    "화력":(.47,(-34,-20,-12,4,-3,-6),(-49,-15,-9,-6,4,2)),
    "제어":(.54,(-12,-8,-9,6,-7,5),(-33,-12,-20,-5,8,-5)),
    "지원":(.57,(-15,-9,-8,2,-5,6),(-23,-8,-14,-4,6,-3)),
    "트루퍼":(.57,(-28,-16,-4,-7,-4,-6),(8,0,0,16,4,9))
}[role]
wind=reach(*wind);swing=reach(*swing);recovery=reach(-8,-3,-5,1,2,0)
timing=np.array([0,.23,.47,.67,1])*duration
add("attack",timing,[N,wind,swing,recovery,N])
guard=pose(chest=[4,0,0],head=[-4,0,0],left_upper_arm=[-25,0,5],left_forearm=[-16,0,0],left_hand=[4,0,0],right_thigh=[-4,0,0],left_thigh=[-4,0,0],right_shin=[8,0,0],left_shin=[8,0,0])
add("guard",[0,.16,.36],[N,guard,guard])
add("hit",[0,.065,.14,.24],[N,pose(chest=[-9,-5,2],head=[-8,3,0],right_upper_arm=[8,0,0],left_upper_arm=[6,0,0]),pose(chest=[-3,-2,0]),N])
add("dodge",[0,.09,.20,.36],[N,pose(pelvis=[5,0,-10],chest=[2,0,-5],right_thigh=[-14,0,0],right_shin=[19,0,0],left_thigh=[-10,0,0],left_shin=[13,0,0],left_upper_arm=[-15,0,0]),pose(pelvis=[3,0,-4],chest=[2,0,0]),N])
def amplified(p,factor):
    return {k:[v*factor for v in xyz] for k,xyz in p.items()}
add("critical",[0,.15,.30,.45,.68],[N,amplified(wind,1.15),amplified(swing,1.35),recovery,N])
add("heal",[0,.18,.48,.8],[N,pose(chest=[-3,0,0],head=[-7,0,0],right_forearm=[-22,0,0],left_forearm=[-6,0,0]),pose(chest=[-2,0,0],head=[-3,0,0]),N])
add("death",[0,.15,.42,.8],[N,pose(pelvis=[-12,0,-7],chest=[-10,0,0],head=[7,0,0],right_thigh=[-14,0,0]),pose(pelvis=[-52,0,-17],chest=[-7,0,0],right_upper_arm=[10,0,-10],left_upper_arm=[10,0,10]),pose(pelvis=[-83,0,-12],chest=[-6,0,0],head=[9,0,0],right_upper_arm=[8,0,-13],left_upper_arm=[7,0,12])],True)
crouch=pose(pelvis=[5,0,0],chest=[6,0,0],head=[-5,0,0],right_thigh=[-14,0,0],left_thigh=[-14,0,0],right_shin=[24,0,0],left_shin=[24,0,0],left_upper_arm=[-12,0,0])
add("deploy",[0,.17,.48,.7],[crouch,crouch,pose(chest=[-3,0,0],head=[3,0,0]),N])
add("retreat",[0,.16,.36,.58],[N,pose(chest=[0,-12,0],head=[0,-14,0],left_upper_arm=[-8,0,0]),pose(right_thigh=[13,0,0],left_thigh=[-14,0,0],left_shin=[10,0,0]),N])
cast=reach(-14,-12,-15,4,-5,8)
release=reach(-33,-16,-24,-7,8,-6)
add("cast",[0,.18,.42],[N,cast,cast])
add("skill",[0,.14,.32,.62],[cast,release,recovery,N])
assert len(motions)==13 and all(m["channels"]>1 for m in motions)
assert np.isfinite(p).all() and np.isfinite(weight).all()
assert np.allclose(weight.sum(1),1)
# Preserve PBR maps and source material; Three.js handles roughness/lighting.
j["asset"]["generator"]="CORIUM season 1 preview"
while len(blob)%4:blob.append(0)
j["buffers"][0]["byteLength"]=len(blob)
header=json.dumps(j,separators=(",",":"),allow_nan=False).encode();header+=b" "*(-len(header)%4)
out=struct.pack("<4sIIII",b"glTF",2,28+len(header)+len(blob),len(header),0x4e4f534a)+header+struct.pack("<II",len(blob),0x004e4942)+blob
args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_bytes(out)
report=dict(sourceSha256=digest(src),sha256=digest(out),bytes=len(out),triangles=len(ind),vertices=len(p),bones=B,clips=motions,originalUVsPreserved=True,orientation="+X to +Z",height=float(np.ptp(p[:,1])),groundY=float(p[:,1].min()),weightSumMaxError=float(abs(weight.sum(1)-1).max()),weldedVertices=int(len(wp)),lockedEquipmentCoreVertices=int(core.sum()),rigProfile=unit,pivots=piv.tolist(),status="review",approved=False,deployed=False)
if yaw:report["yawDeg"]=yaw
args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n")
print(unit,digest(out),len(out))
