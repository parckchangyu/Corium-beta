"""Two-seat canonical Pages smoke, with no account credentials or external requests.

SITE=/path/to/pages python3 tools/unity-delivery/check-online.py
Optional CORIUM_FRIEND_SERVER points at a checkout of the friend server's
server.mjs with ws installed. The server always runs with --local.
"""
import argparse
from contextlib import contextmanager
from functools import partial
from hashlib import sha256
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import tempfile
from threading import Thread
import time

from playwright.sync_api import sync_playwright

HOST = '127.0.0.1'
REPO = Path(__file__).resolve().parents[2]
FRIENDS = Path('tools/lab/beta/friends/server.mjs')
DEFAULT_SERVER = REPO.parent / 'server' / FRIENDS
PORTAL = 'beta-portal.js'
ENDPOINT = b'wss://corium-friends.onrender.com/play'


def stage(site, dst, endpoint):
    # Never edit a hardlink. Create the patched portal directly from bytes
    # and link only the unchanged files into our private temporary tree.
    def copy(src, out):
        src = Path(src)
        if src == site / PORTAL:
            data = src.read_bytes()
            if data.count(ENDPOINT) != 1:
                raise ValueError('Expected exactly one production friends endpoint')
            with open(out, 'xb') as stream:
                stream.write(data.replace(ENDPOINT, endpoint.encode('ascii')))
        else:
            try:
                os.link(src, out)
            except OSError:
                shutil.copyfile(src, out)
        return out

    def check(folder, names):
        if any((Path(folder) / name).is_symlink() for name in names if name != '.git'):
            raise ValueError('Do not serve a Pages tree with symlinks')
        return {'.git'}

    shutil.copytree(site, dst, ignore=check, copy_function=copy)
    html = (dst / 'unity-beta/index.html').read_text()
    return bool(re.search(r'<meta\b[^>]*\bname=["\x27]corium-stage["\x27]', html, re.I))


class Files(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm'}

    def log_message(self, *args):
        pass


@contextmanager
def serve(root, server, port):
    if os.getenv('RENDER'):
        raise RuntimeError('The local smoke cannot run on Render')
    env = {**os.environ, 'PORT': str(port), 'CORIUM_PLAYER': str(root)}
    process = subprocess.Popen(['node', str(server), '--local'], env=env)
    try:
        digest = sha256((root / 'campaign-study.js').read_bytes()).hexdigest()
        deadline = time.monotonic() + 20
        while True:
            if process.poll() is not None or time.monotonic() > deadline:
                raise RuntimeError('Local friendly service failed to start')
            conn = HTTPConnection(HOST, port, timeout=2)
            try:
                conn.request('GET', '/healthz')
                response = conn.getresponse()
                assert response.status == 200 and response.getheader('X-Corium-Engine') == digest
                break
            except ConnectionRefusedError:
                time.sleep(.1)
            finally:
                conn.close()
        handler = partial(Files, directory=str(root.parent))
        with ThreadingHTTPServer((HOST, 0), handler) as http:
            http.handle_error = lambda *_: None  # clients close prefetches on navigation
            thread = Thread(target=http.serve_forever, daemon=True)
            thread.start()
            try:
                yield f'http://{HOST}:{http.server_port}/Corium-beta/'
            finally:
                http.shutdown()
                thread.join()
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def wait(page, test, arg=None, timeout=90000):
    page.wait_for_function(test, arg=arg, polling=120, timeout=timeout)


def tap(page, selector):
    page.locator(selector).first.tap(timeout=40000)


def lobby(browser, url, endpoint, errors):
    context = browser.new_context(viewport={'width': 640, 'height': 320},
                                  has_touch=True, is_mobile=True, locale='ko-KR',
                                  service_workers='block', device_scale_factor=1)
    # Do not allow even a misconfigured player to reach the live API.
    origin = url.split('/Corium-beta/')[0] + '/'
    context.route(re.compile('^(?!' + re.escape(origin) + '|data:|blob:).*'),
                  lambda route: route.abort())
    context.route_web_socket(re.compile('^(?!' + re.escape(endpoint) + '$)'),
                             lambda ws: ws.close(code=1008, reason='Loopback only'))
    page = context.new_page()
    page.set_default_timeout(90000)
    page.on('pageerror', lambda exc: errors.append(str(exc)[:500]))
    page.goto(url, wait_until='domcontentloaded')
    wait(page, """()=>!document.querySelector('#coriumBoot')&&
        globalThis.FriendLink?.available()&&!!document.querySelector('.friendLobby')""")
    page.locator('.friendLobby').wait_for(state='visible')
    assert 'portal' not in page.url
    return page


def ready(host, guest):
    tap(guest, '[data-join]')
    wait(guest, "FriendLink.room()?.seat===1")
    wait(host, "FriendLink.room()?.occupied[1]")
    tap(host, '[data-ready]')
    wait(guest, "FriendLink.room()?.ready[0]")
    assert guest.evaluate("!JSON.stringify(FriendLink.room()).includes('squad')")
    tap(guest, '[data-ready]')


def battle(pages, number, native):
    for p in pages:
        wait(p, """n=>FriendField.active()&&state?.matchMode==='friend'&&
             FriendLink.room()?.match===n&&state.winner===null""", number)
        assert p.evaluate("!state.enemyHand.length&&!state.enemyLibrary.length&&state.squadIds[0].length===5")
    for p in pages:
        if native:
            wait(p, """()=>{
              const el=document.querySelector('#corium-match'), w=el?.contentWindow;
              // Model count can match while the loading cover still owns
              // touches, particularly on a rematch with warmed assets.
              if(!document.getElementById('coriumEntry')?.hidden||!w?.coriumBedReady||
                 document.documentElement.dataset.coriumStage!=='unity'||!w?.CoriumStage||
                 w.CoriumOnline!==true||w.coriumView!=='battle'||!w.coriumLoaded||
                 w.coriumLoaded!==w.coriumExpected)return false;
              const frame=JSON.parse(w.CoriumGame.Snapshot());
              const renderer=globalThis.CoriumStage??globalThis.CoriumThree;
              if(w.coriumStageFailed||renderer?.state()?.loadState!=='ready')return false;
              if(w.document.querySelector('meta[name="corium-native"]')){
                if(!globalThis.CoriumStage)throw Error('Missing native field adapter');
                if(frame.camera?.poses?.some(p=>p.joints!=null))
                  throw Error('Parent supplied a native actor joint palette');
              }
              return getComputedStyle(el).opacity==='1'&&getComputedStyle(el).pointerEvents==='none'&&
                frame.boardSize===10&&frame.stage===state.stageId&&frame.matchMode==='friend'&&frame.captain===state.squadIds[0][0]&&
                frame.hand.length===0&&Array.isArray(frame.camera?.poses);
            }""", timeout=130000)
        else:
            wait(p, "()=>(globalThis.CoriumStage??globalThis.CoriumThree)?.state()?.loadState==='ready'")
            assert not p.locator('#corium-match').count()
    print(f'Match {number}: both seats playing on {"Unity WebGL" if native else "web fallback"}', flush=True)


def deploy(page):
    wait(page, """()=>!FriendLink.waiting()&&state.hand.some(id=>deployCost(0,id)<=state.corium[0])""")
    return page.evaluate("""()=>{
        const id=state.hand.find(id=>deployCost(0,id)<=state.corium[0]);
        const berth=border(state.site[0]).find(p=>deploymentCell(0,p));
        if(!berth||!deployElite(0,id,berth))throw Error('Local order was rejected');
        return id;
    }""")


def confirm(pages, ids, native):
    for i, p in enumerate(pages):
        wait(p, """([own,other,native])=>{
            const units=native?JSON.parse(document.querySelector('#corium-match')
                .contentWindow.CoriumGame.Snapshot()).actors:[];
            return [own,other].every((id,side)=>{
                const cp=state.captains.find(u=>u.live&&u.side===side&&u.id===id);
                return !!cp&&(!native||units.some(u=>u.side===side&&u.id===id&&
                    u.serial===cp.deployment&&u.cx===cp.x&&u.cy===cp.y));
            });
        }""", [ids[i], ids[1-i], native], timeout=25000)
    print('Both deployments confirmed from server projections', flush=True)


def skip_command(pages):
    first, second = pages
    for p in pages:
        # Leave enough time to complete the vote, cancellation and two
        # confirmations within a single command phase on a slow renderer.
        wait(p, "()=>state?.phase==='command'&&!FriendLink.waiting()&&state.left>10")
        assert p.locator('#readyBtn').is_enabled()
    tap(first, '#readyBtn')
    wait(first, "()=>state.phase==='command'&&state.ready[0]&&!state.ready[1]")
    wait(second, "()=>state.phase==='command'&&!state.ready[0]&&state.ready[1]")
    tap(first, '#readyBtn')
    for p in pages:
        wait(p, "()=>state.phase==='command'&&state.ready.every(v=>!v)")
    tap(second, '#readyBtn')
    wait(first, "()=>state.phase==='command'&&!state.ready[0]&&state.ready[1]")
    assert first.evaluate("state.left>1")
    before = first.evaluate('[state.round, state.elapsed]')
    tap(first, '#readyBtn')
    voted = time.monotonic()
    # Both seats must enter action before the same deadline. An empty field
    # still runs mining for 30 simulation seconds from release 2.001 onwards.
    for p in pages:
        wait(p, """([r,t])=>state.round===r&&state.phase==='action'&&
            state.ready.every(v=>!v)&&$('readyBtn').hidden&&state.left>21&&
            Math.abs(state.elapsed-t+state.left-30)<.01""", before,
             timeout=max(1,round((voted+8.5-time.monotonic())*1000)))
    print('Two authenticated command votes, cancellation and immediate action confirmed', flush=True)
    for p in pages:
        wait(p, """([r,t])=>state.round===r+1&&state.phase==='command'&&state.left>0&&
            Math.abs(state.elapsed-t-30)<.01&&state.ready.every(v=>!v)&&
            !$('readyBtn').hidden&&!$('readyBtn').disabled""", before,
             timeout=max(1,round((voted+30+8.5-time.monotonic())*1000)))
    print('Full 30-second action and both next-round ready buttons confirmed', flush=True)


def surrender(pages, seat):
    loser = pages[seat]
    loser.evaluate('FriendField.surrender()')
    tap(loser, '#friendBattleSheet button.danger')
    for i, p in enumerate(pages):
        wait(p, """title=>FriendLink.room()?.status==='finished'&&
            document.getElementById('friendHeadline')?.textContent===title""",
             '패배' if i == seat else '승리', timeout=30000)
        assert '기권' in p.locator('#friendBattleSheet p').inner_text()
        assert p.evaluate('!state?.receipt')
    print('Surrender and both result screens confirmed', flush=True)


def play(browser, root, endpoint, native):
    errors, pages = [], []
    try:
        host = lobby(browser, root + '?mode=friends', endpoint, errors)
        pages.append(host)
        tap(host, '[data-create]')
        wait(host, 'FriendLink.room()?.seat===0')
        code = host.evaluate('FriendLink.room().code')
        assert re.fullmatch('[A-Z2-9]{8}', code)
        guest = lobby(browser, root + '#friend=' + code, endpoint, errors)
        pages.append(guest)
        wait(guest, 'FriendLink.room()?.seat===null')
        assert guest.evaluate('FriendLink.room().code') == code
        print('Canonical friend entry and invitation preview confirmed', flush=True)
        ready(host, guest)
        battle(pages, 1, native)
        confirm(pages, [deploy(p) for p in pages], native)
        surrender(pages, 1)
        vote = '#friendBattleSheet [data-rematch]'
        tap(host, vote)
        wait(guest, "FriendLink.room().votes?.[0]&&FriendLink.room().status==='finished'")
        tap(guest, vote)
        battle(pages, 2, native)
        skip_command(pages)
        surrender(pages, 0)
        for p in pages:
            tap(p, '#friendBattleSheet button')
            wait(p, """()=>!FriendField.active()&&!FriendLink.room()&&!state&&
                !!document.querySelector('.friendLobby')&&!location.hash&&!document.querySelector('#corium-match')""")
        assert not errors, errors[:5]
        print('PASS private readiness, rematch, reversed results and return to lobby', flush=True)
    except Exception:
        print('Browser errors:', errors[:5], flush=True)
        for p in browser.contexts:
            for page in p.pages:
                try:
                    print(page.evaluate("""()=>{
                      const w=document.querySelector('#corium-match')?.contentWindow;
                      return {path:location.pathname,room:globalThis.FriendLink?.room()?.status,
                        notice:document.querySelector('.flNotice')?.textContent,
                        result:document.querySelector('#friendHeadline')?.textContent,
                        toast:document.querySelector('#toast')?.textContent,
                        phase:typeof state==='object'?state?.phase:null,unity:w?.coriumView,
                        round:globalThis.FriendField?.active()?state?.round:null,
                        votes:globalThis.FriendField?.active()?state?.ready:null,
                        remaining:globalThis.FriendField?.active()?state?.left:null,
                        loaded:w?.coriumLoaded,expected:w?.coriumExpected,
                        boot:w?.document.querySelector('main p')?.textContent};
                    }"""), flush=True)
                except Exception as diagnostic:
                    # A dead renderer must not mask the actual failing step.
                    print('Cannot inspect this seat:', str(diagnostic)[:200], flush=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path, nargs='?', default=os.getenv('SITE'))
    parser.add_argument('--server', type=Path, default=os.getenv(
        'CORIUM_FRIEND_SERVER', DEFAULT_SERVER if DEFAULT_SERVER.is_file() else REPO / FRIENDS))
    args = parser.parse_args()
    if not args.site:
        parser.error('Pass the assembled site as an argument or set SITE')
    site = args.site.resolve(strict=True)
    server = args.server.resolve(strict=True)
    chrome = os.getenv('CHROME_BIN') or shutil.which('chromium')
    if not chrome:
        parser.error('System chromium not found')
    with socket.socket() as sock:
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
    endpoint = f'ws://{HOST}:{port}/play'
    with tempfile.TemporaryDirectory(prefix='corium-online-') as tmp:
        root = Path(tmp) / 'Corium-beta'
        native = stage(site, root, endpoint)
        with serve(root, server, port) as url, sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=chrome, args=[
                '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
                '--disable-background-networking', '--disable-background-timer-throttling',
                '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
                '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
            try:
                play(browser, url, endpoint, native)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
