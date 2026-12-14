"""Make the small opening-view atlas after all twelve Blender views have been baked."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]/'source-assets/three/regions'
atlas=Image.new('RGB',(4*336,3*216))
for row,key in enumerate(['quarry','grove','core']):
    for view in range(4):
        with Image.open(root/f'{key}-{view}.webp') as plate:
            assert plate.size==(2016,1296)
            atlas.paste(plate.resize((336,216),Image.Resampling.LANCZOS),(336*view,216*row))
atlas.save(root/'opening.webp',quality=77,method=6)
