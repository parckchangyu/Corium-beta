"""Capture the approved miniature roster as transparent, full-colour reliefs.

Usage: python tools/lab/beta/treasury/render-relief.py PLAYER EVIDENCE
Only generated WebP files go into the player. The capture scripts and the
model provenance report stay outside the distribution.
"""
import base64
import hashlib
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def write_webp(path, payload):
    raw = base64.b64decode(payload, validate=True)
    assert raw[:4] == b'RIFF' and raw[8:12] == b'WEBP', path
    path.write_bytes(raw)
    return {'sha256': hashlib.sha256(raw).hexdigest(), 'size': len(raw)}


def render(player, evidence):
    here = Path(__file__).resolve().parent
    identity = here.parents[2] / 'art/elite-codex/identity-render.html'
    manifest = json.loads((player / 'assets/three/elite-glb-manifest.json').read_text())
    expected = {f'{prefix}{i:02d}' for prefix in 'UBAM' for i in range(1, 21)}
    models = manifest['models'] + manifest['monarch']
    assert len(models) == len(expected) and {m['id'] for m in models} == expected
    assert len({m['sha256'] for m in models}) == len(models)
    output = player / 'territos/v17/tokens/relief'
    output.mkdir(parents=True, exist_ok=True)
    layers = output.with_name('regalia')
    layers.mkdir(exist_ok=True)
    evidence.mkdir(exist_ok=True, parents=True)
    report = {}
    regalia = {}
    factions = set()
    # The original stage checks the hash on each loaded GLB, places its actual
    # head joint, and disposes the WebGL resources when the capture completes.
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(player))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        origin = f'http://127.0.0.1:{server.server_port}'
        # Widen only the working copy of the lens. Model, lighting, original
        # renderer, full-size codex portraits and metal tokens stay untouched.
        stage = identity.read_text()
        lens = 'const portrait=grab(focus,half,.29,.11);'
        assert stage.count(lens) == 1, 'Codex lens changed'
        stage = stage.replace(lens, 'const portrait=grab(focus,half*1.5,.29,.11);')
        page.route(origin + '/relief.html', lambda route: route.fulfill(body=stage, content_type='text/html'))
        page.route(origin + '/_token-materials.js', lambda route: route.fulfill(
            path=identity.with_name('token-materials.js'), content_type='text/javascript'))
        page.goto(origin + '/relief.html')
        page.wait_for_function('window.ready===true', timeout=90000)
        page.add_script_tag(path=here / 'mint.js')
        page.add_script_tag(path=here / 'relief-capture.js')
        for model in sorted(models, key=lambda m: m['id']):
            uid = model['id']
            frame = page.evaluate('id => captureRelief(id)', uid)
            assert frame['source'] == model['sha256'], uid
            frame.update(write_webp(output / (uid + '.webp'), frame.pop('webp')))
            report[uid] = frame
            # Six original-size foils per unit plus a shared reverse per
            # non-common rank on the first encounter with each faction.
            files = page.evaluate('id => captureLayers(id)', uid)
            names = {f'{uid}-{r}.webp' for r in range(1, 7)}
            if uid[0] not in factions:
                names.update(f'{uid[0]}{r}-back.webp' for r in range(1, 7))
                factions.add(uid[0])
            assert set(files) == names, (uid, names.symmetric_difference(files))
            for name, payload in files.items():
                regalia[name] = write_webp(layers / name, payload)
            if len(report) % 20 == 0:
                print(f'{len(report)} / 80 reliefs, {len(regalia)} layers', flush=True)
        assert len(regalia) == 504
        assert set(regalia) == {path.name for path in layers.glob('*.webp')}
        assert not errors, errors
        # Sample the production DOM for all 28 die/grade combinations.
        review = browser.new_page(viewport={'width': 1680, 'height': 960})
        review.goto(origin + '/', wait_until='load', timeout=90000)
        review.evaluate("""()=>{
          const sheet=document.createElement('div');
          sheet.id='reviewFaces';
          sheet.style.cssText='display:grid;grid-template-columns:repeat(7,240px);position:fixed;inset:0;z-index:2147483647;background:#0b1623';
          for(const prefix of 'UBAM'){
            const u=unitById(prefix+'01');
            for(let grade=0;grade<7;grade++){
              const item=document.createElement('div');
              item.innerHTML=tokenFront(u,true,grade)+tokenBack(u,null,true,grade);
              sheet.append(item);
            }
          }
          document.body.append(sheet);
        }""")
        review.wait_for_function("""()=>document.querySelectorAll('#reviewFaces [data-minted]').length===48""",timeout=20000)
        review.evaluate("""()=>{
          for(const pair of document.querySelector('#reviewFaces').children){
            const [front,back]=pair.children;
            if(front.dataset.coat!==back.dataset.coat)throw Error('Mismatched grades');
            if(front.dataset.coat){
              for(const face of [front,back])if(!face.querySelector('img').src.includes('/regalia/'))throw Error('Common image on promoted face');
              const id=back.dataset.reverse,r=front.dataset.coat;
              if(!front.style.getPropertyValue('--foil').includes(id+'-'+r+'.webp')||
                 !back.style.getPropertyValue('--foil').includes(id[0]+r+'-back.webp'))
                throw Error('Wrong foil face '+id);
            }
            back.style.display='none';
          }
        }""")
        review.screenshot(path=evidence / 'grades-front.png')
        review.evaluate("""()=>{
          for(const pair of document.querySelector('#reviewFaces').children){
            pair.firstElementChild.style.display='none';
            pair.lastElementChild.style.display='block';
          }
        }""")
        review.screenshot(path=evidence / 'grades-reverse.png')
        review.close()
        browser.close()
        server.shutdown()
    assert set(report) == expected
    assert len({r['sha256'] for r in report.values()}) == len(report)
    (evidence / 'relief-report.json').write_text(json.dumps(report, indent=2) + '\n')
    (evidence / 'regalia-report.json').write_text(json.dumps(regalia, indent=2) + '\n')
    print('80 distinct approved models, 504 layers,',
          sum(r['size'] for r in (*report.values(), *regalia.values())), 'bytes')


if __name__ == '__main__':
    render(*(Path(arg).resolve() for arg in sys.argv[1:3]))
