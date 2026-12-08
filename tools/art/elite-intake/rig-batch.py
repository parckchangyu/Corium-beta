"""U01 Tripo post-processing only: retain topology, UVs and all original maps.
Generate a 15-joint, 13-clip candidate for visual approval, never overwrite the intake.
Source facing +X -> game facing +Z. The source is one fused surface, so equipment
weights are explicit spatial masks; candidate must pass real visual QA before use.
"""
import argparse, hashlib, json, struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from scipy.sparse import coo_matrix, diags

parser=argparse.ArgumentParser()
parser.add_argument("source",type=Path)
parser.add_argument("output",type=Path)
args=parser.parse_args()
src=args.source.read_bytes()
digest=lambda b:hashlib.sha256(b).hexdigest()
unit=args.source.stem
assert unit in ["U02","U03","U04","U05","U06","U07"]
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
ind=read_accessor(prim["indices"],"<u4",1).reshape(-1,3)
assert len(ind)>0 and len(p)>0
# Proper rotation (determinant +1), uniform scale and ground alignment only.
p=p[:,[2,1,0]]*[-1,1,1]
norm=norm[:,[2,1,0]]*[-1,1,1]
p-=[(p[:,0].min()+p[:,0].max())/2,p[:,1].min(),(p[:,2].min()+p[:,2].max())/2]
p*=1.05/p[:,1].max()
x,y,z=p.T
names=["pelvis","chest","head","right_upper_arm","right_forearm","right_hand","left_upper_arm","left_forearm","left_hand","right_thigh","right_shin","right_foot","left_thigh","left_shin","left_foot"]
parents=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13]
piv=np.array([[0,.41,-.08],[0,.57,-.07],[0,.81,-.075],[-.185,.735,-.075],[-.275,.555,-.065],[-.305,.405,.005],[.18,.735,-.07],[.24,.55,-.07],[.255,.47,.035],[-.105,.375,-.085],[-.145,.21,-.09],[-.17,.075,-.10],[.105,.375,-.085],[.145,.21,-.09],[.17,.075,-.10]])
# Per-unit landmarks from the v1 normalized vertex clouds and rendered silhouettes.
if unit=="U04":
    piv[3:6]=[[-.18,.73,-.05],[-.25,.55,-.025],[-.27,.415,.025]]
elif unit=="U06":
    piv[3:6]=[[-.15,.74,-.025],[-.205,.585,0],[-.23,.485,.02]]
    piv[6:9]=[[.15,.74,-.025],[.19,.60,0],[.23,.485,.02]]
elif unit=="U07":
    piv[3:6]=[[-.19,.74,-.065],[-.27,.60,.025],[-.265,.72,.17]]
    piv[6:9]=[[.19,.74,-.065],[.24,.55,.015],[.24,.47,.13]]
B=len(names)
def smooth(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def segdist(a,b):
    a,b=np.asarray(a),np.asarray(b); d=b-a
    t=np.clip((p-a)@d/(d@d),0,1)
    return np.linalg.norm(p-a-t[:,None]*d,axis=1)
W=np.zeros((len(p),B))
# Broad overlapping body partitions. Rigid plate interiors; only the joints blend.
leg=1-smooth(.35,.45,y)
head=smooth(.765,.845,y)
arm=smooth(.115,.225,np.abs(x))*smooth(.32,.43,y)*(1-smooth(.76,.84,y))*(1-leg)
arm*=1-head
body=np.clip(1-leg-head-arm,0,1)
W[:,0]=body*(1-smooth(.44,.61,y))
W[:,1]=body-W[:,0]
W[:,2]=head
left=smooth(-.025,.025,x)
for upper,fore,hand,side in [(3,4,5,1-left),(6,7,8,left)]:
    w=arm*side
    # Elbow/hand positions differ slightly for shield and baton.
    elbow=smooth(.49,.61,y)
    wrist=1-smooth(.41 if hand==5 else .43,.49 if hand==5 else .54,y)
    W[:,upper]=w*elbow
    W[:,fore]=w*(1-elbow)*(1-wrist)
    W[:,hand]=w*(1-elbow)*wrist
for thigh,shin,foot,side in [(9,10,11,1-left),(12,13,14,left)]:
    w=leg*side
    knee=smooth(.17,.26,y)
    ankle=1-smooth(.07,.13,y)
    W[:,thigh]=w*knee
    W[:,shin]=w*(1-knee)*(1-ankle)
    W[:,foot]=w*(1-knee)*ankle
# Individually fitted equipment regions. Lock rigid hardware to its anchor
# throughout the diffusion solve; the hammer's two-hand grasp uses chest drive.
shield=np.zeros(len(p),dtype=bool)
baton=np.zeros(len(p),dtype=bool)
other=np.zeros(len(p),dtype=bool)
hammer=np.zeros(len(p),dtype=bool)
if unit in ("U02","U03","U04"):
    shield=(x>.205)&(y>.20)&(y<(.76 if unit=="U02" else .85))&((z>.015)|(x>.27))
if unit in ("U02","U03"):
    baton=(segdist([-.30,.43,.04],[-.045,.28,.29 if unit=="U02" else .32])<.067)&(y<.48)&(x<.02)&(~shield)
elif unit=="U04":
    baton=(x<-.225)&(y<.43)&(y>.215)&(~shield)
elif unit=="U05":
    baton=(x<-.235)&(y<.52)&(y>.28)
    other=(x>.235)&(y<.54)&(y>.30)
elif unit=="U06":
    baton=(x<-.225)&(y<.515)&(y>.30)
    other=(x>.225)&(y<.515)&(y>.30)
elif unit=="U07":
    hammer=((x<-.13)&(y>.67)&(z>.12))|((segdist([-.29,.78,.22],[.36,.33,.11])<.065)&(z>.015)&(y>.30))
    hammer|=(x>.25)&(y<.43)&(y>.31)
    # The two hands must not diverge relative to the shared weapon.
    W[hammer]=0;W[hammer,1]=1
W[shield]=0;W[shield,8]=1
W[baton]=0;W[baton,5]=1
W[other]=0;W[other,8]=1
locked=shield|baton|other|hammer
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
# Keep all original buffer bytes (including images and UVs), append rig data.
blob=bytearray(raw)
views=j["bufferViews"]; acc=j["accessors"]
def append(values,dtype,typ,component,bounds=False,target=None):
    a=np.ascontiguousarray(values,dtype=dtype)
    while len(blob)%4:blob.append(0)
    row=dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes)
    if target:row["target"]=target
    views.append(row);blob.extend(a.tobytes())
    r=dict(bufferView=len(views)-1,componentType=component,type=typ,count=len(a))
    if bounds:r.update(min=a.min(axis=0).reshape(-1).tolist(),max=a.max(axis=0).reshape(-1).tolist())
    acc.append(r);return len(acc)-1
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
    if unit=="U07":
        # Both grips stay fixed relative to the chest; the torso and legs drive
        # the hammer arc. No independent wrist swing can tear the fused shaft.
        angles[:,3:9]=0
    if unit=="U04" and name in ("attack","critical","cast","skill"):
        # Shield + pistol: aim/recoil, not an inherited baton swing.
        angles[:,3:6]*=.60
        angles[:,6:9]*=.35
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
    # Dense root contact solve, with full-mesh check (including shield/baton).
    # Preserve the ground plane without altering the underlying battle position.
    keys=[];mins=[];maxstretch=[]
    mask=np.ones(len(p),dtype=bool) if ground_all else y<.16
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
wind=pose(chest=[0,-10,0],right_upper_arm=[10,-8,-9],right_forearm=[-13,0,0],right_hand=[-7,0,0])
swing=pose(chest=[2,18,0],right_upper_arm=[-40,10,8],right_forearm=[-22,0,0],right_hand=[8,0,0],left_upper_arm=[-8,0,0])
if unit=="U07":
    wind=pose(chest=[-8,-14,0],right_upper_arm=[-30,-8,-5],left_upper_arm=[-30,-8,5],right_forearm=[-20,0,0],left_forearm=[-20,0,0])
    swing=pose(chest=[15,18,0],right_upper_arm=[20,0,0],left_upper_arm=[20,0,0],right_forearm=[-8,0,0],left_forearm=[-8,0,0])
elif unit in ("U04",):
    wind=pose(chest=[-2,-3,0],right_upper_arm=[-22,0,0],right_forearm=[-10,0,0])
    swing=pose(chest=[-6,2,0],right_upper_arm=[-30,0,0],right_forearm=[-15,0,0])
elif unit in ("U03","U05"):
    wind=pose(chest=[-2,0,0],right_upper_arm=[-12,0,0],left_upper_arm=[-12,0,0],right_forearm=[-8,0,0],left_forearm=[-8,0,0])
    swing=pose(chest=[-6,0,0],right_upper_arm=[-18,0,0],left_upper_arm=[-18,0,0],right_forearm=[-13,0,0],left_forearm=[-13,0,0])
add("attack",[0,.09,.19,.28,.42],[N,wind,swing,pose(chest=[2,8,0],right_upper_arm=[-18,0,3]),N])
guard=pose(chest=[4,0,0],head=[-4,0,0],left_upper_arm=[-25,0,5],left_forearm=[-16,0,0],left_hand=[4,0,0],right_thigh=[-4,0,0],left_thigh=[-4,0,0],right_shin=[8,0,0],left_shin=[8,0,0])
add("guard",[0,.16,.36],[N,guard,guard])
add("hit",[0,.065,.14,.24],[N,pose(chest=[-9,-5,2],head=[-8,3,0],right_upper_arm=[8,0,0],left_upper_arm=[6,0,0]),pose(chest=[-3,-2,0]),N])
add("dodge",[0,.09,.20,.36],[N,pose(pelvis=[5,0,-10],chest=[2,0,-5],right_thigh=[-14,0,0],right_shin=[19,0,0],left_thigh=[-10,0,0],left_shin=[13,0,0],left_upper_arm=[-15,0,0]),pose(pelvis=[3,0,-4],chest=[2,0,0]),N])
if unit=="U07":
    add("critical",[0,.15,.34,.48,.70],[N,pose(chest=[-19,-24,-6],pelvis=[-4,-8,0],right_thigh=[-7,0,0],left_shin=[8,0,0]),pose(chest=[23,29,7],pelvis=[6,8,0],right_thigh=[-12,0,0],left_thigh=[-9,0,0],right_shin=[18,0,0],left_shin=[15,0,0]),pose(chest=[6,9,0]),N])
elif unit=="U04":
    add("critical",[0,.12,.29,.43,.65],[N,pose(chest=[-2,0,0],right_upper_arm=[-26,0,0],right_forearm=[-16,0,0]),pose(chest=[-8,4,0],right_upper_arm=[-20,0,0],right_forearm=[-22,0,0]),pose(chest=[-3,0,0],right_upper_arm=[-12,0,0]),N])
else:
    add("critical",[0,.12,.29,.43,.65],[N,pose(chest=[-3,-16,0],right_upper_arm=[-50,-6,-12],right_forearm=[-40,0,0]),pose(chest=[11,26,0],right_upper_arm=[-20,12,10],right_forearm=[12,0,0],left_upper_arm=[-12,0,0]),pose(chest=[3,9,0],right_upper_arm=[-13,0,0]),N])
add("heal",[0,.18,.48,.8],[N,pose(chest=[-3,0,0],head=[-7,0,0],right_forearm=[-22,0,0],left_forearm=[-6,0,0]),pose(chest=[-2,0,0],head=[-3,0,0]),N])
add("death",[0,.15,.42,.8],[N,pose(pelvis=[-12,0,-7],chest=[-10,0,0],head=[7,0,0],right_thigh=[-14,0,0]),pose(pelvis=[-52,0,-17],chest=[-7,0,0],right_upper_arm=[10,0,-10],left_upper_arm=[10,0,10]),pose(pelvis=[-83,0,-12],chest=[-6,0,0],head=[9,0,0],right_upper_arm=[8,0,-13],left_upper_arm=[7,0,12])],True)
crouch=pose(pelvis=[5,0,0],chest=[6,0,0],head=[-5,0,0],right_thigh=[-14,0,0],left_thigh=[-14,0,0],right_shin=[24,0,0],left_shin=[24,0,0],left_upper_arm=[-12,0,0])
add("deploy",[0,.17,.48,.7],[crouch,crouch,pose(chest=[-3,0,0],head=[3,0,0]),N])
add("retreat",[0,.16,.36,.58],[N,pose(chest=[0,-12,0],head=[0,-14,0],left_upper_arm=[-8,0,0]),pose(right_thigh=[13,0,0],left_thigh=[-14,0,0],left_shin=[10,0,0]),N])
add("cast",[0,.18,.42],[N,pose(chest=[-3,-5,0],left_upper_arm=[-13,0,0],right_upper_arm=[-12,0,0],right_forearm=[-35,0,0]),pose(chest=[-3,-5,0],left_upper_arm=[-13,0,0],right_upper_arm=[-12,0,0],right_forearm=[-35,0,0])])
add("skill",[0,.14,.32,.62],[pose(chest=[-3,-5,0],left_upper_arm=[-13,0,0],right_upper_arm=[-12,0,0],right_forearm=[-35,0,0]),pose(chest=[6,8,0],left_upper_arm=[-32,0,0],right_upper_arm=[-28,0,0],right_forearm=[-12,0,0]),pose(chest=[3,0,0],left_upper_arm=[-14,0,0]),N])
assert len(motions)==13 and all(m["channels"]>1 for m in motions)
assert blob[:len(raw)]==raw
assert np.allclose(weight.sum(1),1)
# Preserve PBR maps and source material; Three.js handles roughness/lighting.
j["asset"]["generator"]="CORIUM batch source-preserving rig candidate"
while len(blob)%4:blob.append(0)
j["buffers"][0]["byteLength"]=len(blob)
header=json.dumps(j,separators=(",",":"),allow_nan=False).encode();header+=b" "*(-len(header)%4)
out=struct.pack("<4sIIII",b"glTF",2,28+len(header)+len(blob),len(header),0x4e4f534a)+header+struct.pack("<II",len(blob),0x004e4942)+blob
args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_bytes(out)
report=dict(sourceSha256=digest(src),sha256=digest(out),bytes=len(out),triangles=len(ind),vertices=len(p),bones=B,clips=motions,sourceBufferPreserved=True,originalUVsAndMapsPreserved=True,orientation="+X to +Z",height=float(np.ptp(p[:,1])),groundY=float(p[:,1].min()),shieldVertices=int(shield.sum()),batonVertices=int(baton.sum()),weightSumMaxError=float(abs(weight.sum(1)-1).max()),weightRefinement="welded triangle adjacency, 30 steps, rigid hand interiors locked",weldedVertices=int(len(wp)),lockedEquipmentCoreVertices=int(core.sum()),status="batch v2: per-unit hardware mask and pose candidate; visual review pending",approved=False,deployed=False)
args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report))
