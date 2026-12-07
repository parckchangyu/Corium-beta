"""V021 definition pilot: rerender the exact V017 Blender scene, never upscale it.
Preserve V020 shoreline, wind patches, water, props and all tactical geometry.
The candidate is installed in a disposable QA checkout only."""
import sys, json, math, hashlib
from pathlib import Path

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def render(out):
    import bpy
    from mathutils import Vector
    out.mkdir(parents=True, exist_ok=True)
    scene=bpy.context.scene
    cam=scene.camera
    assert bpy.app.version_string.startswith("4.5.16")
    assert cam.data.type=="ORTHO"
    assert abs(cam.data.ortho_scale-1120/(42*math.sqrt(2)))<1e-4
    assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
    grid=bpy.data.collections["15 | Review-only conformal tactical grid"]
    sea=bpy.data.collections["05 | Review-only sea"]
    # Material-only definition adjustment. Never change geometry or camera framing.
    field=bpy.data.objects["V013 shared sloped 8x8 render surface"]
    material=field.data.materials[0]
    assert "V017 illustrated coastal floor" in material.name
    bumps=[n for n in material.node_tree.nodes if n.type=="BUMP"]
    assert bumps
    for n in bumps:
        if not n.inputs["Strength"].is_linked:
            n.inputs["Strength"].default_value=min(.72,n.inputs["Strength"].default_value*1.22)
    scene.render.resolution_x=1680
    scene.render.resolution_y=1200
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGBA"
    scene.render.image_settings.color_depth="8"
    scene.cycles.samples=max(scene.cycles.samples,40)
    scene.cycles.use_denoising=True
    grid.hide_render=True
    elev=math.asin(23/42)
    for turn in range(4):
        az=math.radians(45+90*turn)
        cam.location=Vector((30*math.cos(elev)*math.cos(az),30*math.cos(elev)*math.sin(az),30*math.sin(elev)))
        cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler()
        for name,visible in (("clean",False),("painted",True)):
            sea.hide_render=not visible
            scene.render.film_transparent=not visible
            scene.render.filepath=str(out/f"{name}-{turn:02d}.png")
            bpy.ops.render.render(write_still=True)
        print("Rendered native 1680x1200 heading",turn,flush=True)

def pack(root,raw,review):
    import numpy as np
    from PIL import Image, ImageOps, ImageDraw, ImageFilter
    review.mkdir(parents=True,exist_ok=True)
    base=root/"dist/territos/v17/terrain/coastal-master-v020"
    runtime=base/"runtime.json"
    m=json.loads(runtime.read_text())
    regpath=root/"design/asset-provenance.json"
    reg=json.loads(regpath.read_text())
    group=next(g for g in reg["groups"] if g["id"]=="coastal-master-v020")
    old_layout=json.dumps({k:m[k] for k in ("grid","heights","props","views","water","wind","foam")},sort_keys=True)
    assert m["grid"]==[8,8] and m["stage"]==1
    original_hashes={key:digest(base/v["file"]) for key,v in m["images"].items()}
    assert all(original_hashes[k]==v["sha256"] for k,v in m["images"].items())
    size=(1680,1200)
    results=[]
    for turn in range(4):
        key=f"land{turn}"
        item=m["images"][key]
        path=base/item["file"]
        old=Image.open(path).convert("RGBA")
        assert old.size==(560,400)
        old_hd=old.resize(size,Image.Resampling.NEAREST)
        clean=ImageOps.mirror(Image.open(raw/f"clean-{turn:02d}.png").convert("RGBA"))
        painted=ImageOps.mirror(Image.open(raw/f"painted-{turn:02d}.png").convert("RGBA"))
        assert clean.size==painted.size==size
        assert clean.getchannel("A").getextrema()==(0,255)
        # The V018 sea-on exterior and clean board use different lighting.
        # Preserve that choice, with a very narrow feather instead of a hard edge.
        a=turn*math.pi/2;c,s=math.cos(a),math.sin(a)
        def project(x,y):
            return (840+63*(x*(c+s)+y*(s-c)),600+34.5*(x*(c-s)+y*(c+s)))
        board=Image.new("L",size)
        ImageDraw.Draw(board).polygon([project(x,y) for x,y in [(-4,-4),(4,-4),(4,4),(-4,4)]],fill=255)
        board=board.filter(ImageFilter.GaussianBlur(3))
        board=Image.fromarray(np.minimum(np.array(board),np.array(clean.getchannel("A"))).astype(np.uint8))
        fresh=Image.composite(clean.convert("RGB"),painted.convert("RGB"),board)
        # Protect the original shoreline alpha and exactly the original animated
        # wind-patch coverage. HD foliage/shoreline rerender is a later gate.
        frame=m["views"][turn]["windFrames"][0]
        x,y,w,h=frame["rect"];l,t=frame["offset"]
        atlas=Image.open(base/m["images"][f"wind{turn}"]["file"]).convert("RGBA")
        wind=Image.new("L",old.size)
        wind.paste(atlas.getchannel("A").crop((x,y,x+w,y+h)),(l,t))
        wind=wind.resize(size,Image.Resampling.NEAREST)
        protected=wind.filter(ImageFilter.MaxFilter(19))
        wind_mix=protected.filter(ImageFilter.GaussianBlur(5))
        wind_mix=Image.fromarray(np.maximum(np.array(wind_mix),np.array(wind)).astype(np.uint8))
        alpha=old_hd.getchannel("A")
        interior=alpha.filter(ImageFilter.MinFilter(19)).filter(ImageFilter.GaussianBlur(5))
        # Fade into the original edge and original wind footprint.
        strength=np.minimum(np.array(interior),255-np.array(wind_mix))
        strength=np.where(np.array(wind)>0,0,strength).astype(np.uint8)
        # Do not introduce any new land or touch protected animation pixels.
        strength=np.where(np.array(alpha)==0,0,strength).astype(np.uint8)
        new=Image.composite(fresh,old_hd.convert("RGB"),Image.fromarray(strength)).convert("RGBA")
        new.putalpha(alpha)
        new_ar=np.array(new);old_ar=np.array(old_hd)
        assert np.array_equal(new_ar[:,:,3],old_ar[:,:,3])
        protected_pixels=(np.array(wind)>0)&(np.array(alpha)>0)
        assert np.array_equal(new_ar[protected_pixels],old_ar[protected_pixels])
        assert np.count_nonzero(strength>240)>10000
        new.save(path,lossless=True,method=6)
        item.update(width=size[0],height=size[1],sha256=digest(path))
        group["sha256"][str(path.relative_to(root))]=item["sha256"]
        # Comparable image at the same display scale, not a concept rendering.
        pair=Image.new("RGB",(size[0]*2,size[1]),(12,40,54))
        pair.paste(old_hd,(0,0),old_hd);pair.paste(new,(size[0],0),new)
        pair.resize((1680,600),Image.Resampling.LANCZOS).save(review/f"land-comparison-{turn:02d}.png")
        results.append({"turn":turn,"source_size":list(size),"preserved_wind_pixels":int(protected_pixels.sum()),"native_detail_pixels":int((strength>240).sum()),"sha256":item["sha256"]})
    assert old_layout==json.dumps({k:m[k] for k in ("grid","heights","props","views","water","wind","foam")},sort_keys=True)
    assert all(digest(base/v["file"])==original_hashes[k] for k,v in m["images"].items() if not k.startswith("land"))
    m["compressedBytes"]=sum((base/v["file"]).stat().st_size for v in m["images"].values())
    m["source"]["definitionPilot"]={"terrain_source_run":47612069193,"terrain_source_commit":"48a82eed13a51cdd86f53807d5a81a8235479fad","native_size":list(size),"scope":"HD land interior; original shoreline and wind footprint preserved"}
    runtime.write_text(json.dumps(m,indent=2)+"\n")
    group["source"]+="; V021 candidate: native rerender from same verified Blender source with modest floor relief enhancement, protected original wind and shoreline."
    regpath.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+"\n")
    script=root/"dist/territos/v17/coastal-master-v020.js"
    js=script.read_text()
    assert js.count("rgba(40,46,30,.46)")==1
    script.write_text(js.replace("rgba(40,46,30,.46)","rgba(40,46,30,.27)"))
    (review/"definition-report.json").write_text(json.dumps({"grid_unchanged":True,"water_props_wind_unchanged":True,"views":results,"compressed_bytes":m["compressedBytes"],"scope":"native HD land pilot; fixed-heading Stage 1 only; no release or iPhone approval"},indent=2)+"\n")

if __name__=="__main__":
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else sys.argv[1:]
    if args[0]=="render":render(Path(args[1]))
    elif args[0]=="pack":pack(*map(Path,args[1:4]))
    else:raise ValueError(args)
