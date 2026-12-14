import sys
from pathlib import Path
import base64,subprocess
root=Path(__file__).resolve().parent
html=(root/'index.src').read_text().replace('CAMERA_JS',(root/'camera.js').read_text()).replace('WIND_JS',(root/'wind.js').read_text())
for n in ('mesa','range'):
 p=root/'art'/(n+'.webp')
 if '--cached' not in sys.argv:subprocess.run(['convert',str(p.with_suffix('.png')),'-quality','94',str(p)],check=True)
 html=html.replace(n.upper()+'_IMG','data:image/webp;base64,'+base64.b64encode(p.read_bytes()).decode())
(root/'CORIUM-Quarry-Launch.html').write_text(html)
