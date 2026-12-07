"""Assemble the four verified HD views and truly re-rendered model atlas.
Install precisely the existing 15 BETA allowlisted image names, with
updated dimensions/anchors and per-image hashes. Preserve simulation data."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFilter
import numpy as np,sys,json,hashlib,math,shutil
root,heads,props,qa=map(Path,sys.argv[1:5]);qa.mkdir(parents=True,exist_ok=True)
target=root/"dist/territos/v17/terrain/coastal-master-v020"
old=json.loads((target/"runtime.json").read_text())
assert old["grid"]==[8,8] and len(old["images"])==15
m=json.loads(json.dumps(old));m["images"]={};m["qualityRevision"]="hd-v021";m["landDensity"]=2;m["water"]["frameSize"]=256
m["renderSize"]=[2240,1600]
reports=[];images=m["images"]
def put(key,name,path=None):
    dst=target/name
    if path:shutil.copy2(path,dst)
    with Image.open(dst) as im:w,h=im.size
    assert 0<w<=4096 and 0<h<=4096
    images[key]={"file":name,"width":w,"height":h,"sha256":hashlib.sha256(dst.read_bytes()).hexdigest()}
for i in range(4):
    folder=heads/f"heading-{i}";r=json.loads((folder/"heading.json").read_text())
    for n,h in r["files"].items():assert Path(n).name==n and hashlib.sha256((folder/n).read_bytes()).hexdigest()==h,n
    assert r["heading"]==i and r["resolution"]==[2240,1600] and r["grid"]==[8,8]
    assert r["geometry_before"]==r["geometry_after"] and r["protected_board_overlap_pixels"]==0 and r["unique_wind_frames"]>=6
    assert r["board_alpha_coverage"]>.995 and len(r["windFrames"])==12
    assert all(sum(v.values())>=5 for v in r["per_side"].values())
    for key,name in [(f"land{i}",f"wind-clean-land-{i:02d}.webp"),(f"wind{i}",f"wind-patches-{i:02d}.webp"),(f"waterBase{i}",f"water-base-{i:02d}.webp")]:
        put(key,name,folder/name)
    m["views"][i]["windFrames"]=r.pop("windFrames")
    reports.append({k:v for k,v in r.items() if k!="files"})
    shutil.copy2(folder/f"hd-view-{i:02d}.png",qa/f"hd-view-{i:02d}.png")
assert len({r["geometry_before"] for r in reports})==1
assert all(r["new_nonblocking_details"]==reports[0]["new_nonblocking_details"] for r in reports)
# All 48 models are freshly rendered at 288x288 and cropped to their
# true alpha bounds, not enlarged v015 sprites. Subrect anchors account
# for cropping; scale .5 restores the exact 144 native pixel frame.
meta=m["props"];names=list(meta["assets"]);assert len(names)==6
atlas=Image.new("RGBA",(8*144,6*144));sheet=Image.new("RGB",(6*288,308),(24,37,43));d=ImageDraw.Draw(sheet)
for j,name in enumerate(names):
    frames=[]
    for i in range(8):
        im=ImageOps.mirror(Image.open(props/f"{name}-{i:02d}.png").convert("RGBA"));assert im.size==(288,288)
        a=im.getchannel("A");bb=a.getbbox();assert bb and a.getextrema()==(0,255)
        l,t,r,b=bb;assert 2<l<r<286 and 2<t<b<286
        l-=2;t-=2;r+=2;b+=2
        assert r-l<=144 and b-t<=144,(name,i,bb)
        crop=im.crop((l,t,r,b));x=i*144;y=j*144
        atlas.paste(crop,(x,y))
        frames.append({"rect":[x,y,r-l,b-t],"anchor":[144-l,200-t],"crown_native_px":.5*bb[1]-100,"alpha_bounds":list(bb),"source_size":[288,288]})
        if i==0:sheet.paste(im,(j*288,20),im);d.text((j*288+10,5),name,fill=(230,237,233))
    meta["assets"][name]["frames"]=frames
atlas.save(target/"coastal-props.webp",lossless=True,method=4);put("props","coastal-props.webp")
sheet.save(qa/"hd-props-sheet.png")
meta.update({"texture_size":list(atlas.size),"frame_size":[144,144],"source_frame_size":[288,288],"native_scale":.5,"runtime_integration_pending":False})
# True HD light halo (crop to useful area rather than allocate empty 288^2 frames).
gw,gh=160,88;gx,gy=80,44;glow=Image.new("RGBA",(gw*8,gh));yy,xx=np.indices((gh,gw))
r=np.sqrt(((xx-gx)/72)**2+((yy-gy)/36)**2)
for i in range(8):
    a=np.zeros((gh,gw,4),np.uint8);a[:,:,:3]=(185,76,245)
    a[:,:,3]=np.clip(1-r,0,1)**1.8*(85+22*math.sin(i*math.tau/8))
    glow.paste(Image.fromarray(a,"RGBA"),(i*gw,0))
glow.save(target/"corium-glow.webp",lossless=True,method=4);put("glow","corium-glow.webp")
meta["glow"].update({"frame_size":[gw,gh],"anchor":[gx,gy],"native_scale":.5})
# 24-frame spatially and temporally seamless water modulation. Real sea
# beauty supplies shallow depth and color; this atlas supplies only moving
# glints and shadows. High-resolution crests, no noisy full-screen flash.
T=256;Y,X=np.indices((T,T),dtype=np.float32);u=X/T*math.tau;v=Y/T*math.tau
waves=Image.new("RGBA",(T*6,T*4))
for i in range(24):
    t=math.tau*i/24
    a=np.sin(3*u+10*v-t+1.4*np.sin(2*u-v+t)+.6*np.sin(5*u+3*v-2*t))
    b=np.sin(7*u-13*v+2*t+1.1*np.sin(v+2*u-t))
    w=.68*a+.32*b
    breaks=np.clip(.60+.24*np.sin(6*u+3*v-t)+.19*np.sin(3*u-5*v+2*t),0,1)
    crest=np.clip((w-.44)*1.4,0,1)*breaks
    ar=np.empty((T,T,4),np.uint8)
    ar[:,:,:3]=np.where((w>=0)[:,:,None],np.array([137,210,199]),np.array([3,39,62]))
    ar[:,:,3]=np.clip(np.where(w>=0,crest*67,np.abs(w)*19),0,72).astype(np.uint8)
    waves.paste(Image.fromarray(ar,"RGBA"),((i%6)*T,(i//6)*T))
waves.save(target/"water-waves.webp",lossless=True,method=4);put("waves","water-waves.webp")
assert set(images)==set(old["images"]) and len(images)==15
assert m["heights"]==old["heights"] and all(v["carrierAnchors"]==old["views"][v["turn"]]["carrierAnchors"] for v in m["views"])
assert m["foam"]==old["foam"] and m["grid"]==old["grid"]
m["source"]["hd"]={"kind":"original Blender re-render","source_floor_run":47612069193,"source_rig_run":47613892040}
m["compressedBytes"]=sum((target/x["file"]).stat().st_size for x in images.values())
# Active-heading memory bound before runtime. All four views are never
# decoded at once by the new lazy loader.
shared=sum(v["width"]*v["height"]*4 for k,v in images.items() if k in ("props","glow","waves"))
m["maxActiveTextureBytes"]=max(shared+sum(images[k+str(i)]["width"]*images[k+str(i)]["height"]*4 for k in ("land","waterBase","wind")) for i in range(4))
assert m["maxActiveTextureBytes"]<=48*1024*1024,m["maxActiveTextureBytes"]
m["scope"]="HD four-heading default BETA Stage 1, visual-only; continuous transit uses existing renderer"
(target/"runtime.json").write_text(json.dumps(m,indent=2)+"\n")
registry=root/"design/asset-provenance.json";reg=json.loads(registry.read_text())
group=next(g for g in reg["groups"] if g["id"]=="coastal-master-v020")
group["source"]="V021 true 2240x1600 Blender renders from verified v019/v017 original scene, actual packed Poly Haven CC0 scans, newly modeled shore and ground dressing; original v015 models re-rendered at 288x288; independent procedural wave/light and rooted motion."
group["rights"]="CORIUM 자체 생성·가공 원화 및 Poly Haven CC0 재질"
group["sha256"]={str((target/v["file"]).relative_to(root)):v["sha256"] for v in images.values()}
assert set(group["files"])==set(group["sha256"])
registry.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+"\n")
shutil.copy2(target/"runtime.json",qa/"runtime.json")
(qa/"hd-art-report.json").write_text(json.dumps({"views":reports,"renderSize":[2240,1600],"propRenderSize":[288,288],"compressedBytes":m["compressedBytes"],"maxActiveTextureBytes":m["maxActiveTextureBytes"],"geometryPreserved":True,"grid":m["grid"],"heightPreserved":True,"carrierAnchorsPreserved":True},indent=2)+"\n")
print("HD package verified",m["compressedBytes"],"compressed bytes",m["maxActiveTextureBytes"],"active bytes",flush=True)
