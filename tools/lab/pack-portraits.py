"""Attach small, network-independent copies of the actual BETA portraits."""
import base64
from io import BytesIO
import json
from pathlib import Path
import sys

from PIL import Image

root = Path(sys.argv[1]) / 'territos'
mirror = root / 'v16' / 'portraits'
mirror.mkdir(exist_ok=True)
previews = {}
for team in 'UBAM':
    for index in range(1, 21):
        uid = f'{team}{index:02d}'
        path = root / 'v17' / 'portraits' / f'{uid}.webp'
        data = path.read_bytes()
        with Image.open(BytesIO(data)) as face:
            output = BytesIO()
            face.resize((48, 48), Image.Resampling.LANCZOS).save(output, 'WEBP', quality=82)
        (mirror / path.name).write_bytes(data)
        previews[uid] = 'data:image/webp;base64,' + base64.b64encode(output.getvalue()).decode('ascii')

# Called once during packaging and again after the approved GLB render.
# Keep the existing URL API and avoid a second download at startup.
script = root / 'v16' / 'portraits.js'
source = script.read_text(encoding='utf-8')
start, end = '/* portrait previews */', '/* end previews */'
if source.count(start) != 1 or source.count(end) != 1:
    raise RuntimeError('Missing BETA portrait preview markers')
table = json.dumps(previews, separators=(',', ':'))
script.write_text(source.split(start)[0] + start + table + end + source.split(end)[1], encoding='utf-8')
print(f'Portrait previews: {len(previews)} units, {len(table)} bytes')
