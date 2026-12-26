"""Exercise the public login trial in an isolated, offline Chromium context."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
import os
import sys

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


root, out = map(Path, sys.argv[1:3])
out.mkdir(parents=True, exist_ok=True)
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root.resolve())))
Thread(target=server.serve_forever, daemon=True).start()
errors, requests = [], []


def intercept(route):
    req = route.request
    if urlparse(req.url).hostname == "127.0.0.1" and req.method == "GET":
        route.continue_()
    else:
        requests.append((req.method, urlparse(req.url).hostname))
        route.abort()


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
            '--disable-dev-shm-usage', '--ignore-gpu-blocklist'])
        context = browser.new_context(viewport={"width": 667, "height": 320},
                                      has_touch=True, is_mobile=True, locale="ko-KR")
        context.route("**/*", intercept)
        p = context.new_page()
        p.set_default_timeout(60000)
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.goto(f"http://127.0.0.1:{server.server_port}/?portal=1", wait_until="domcontentloaded")
        p.locator('#guestConvoy').wait_for()
        if p.locator('#skipBoot').is_visible():
            p.locator('#skipBoot').tap()
        p.screenshot(path=out/'trial-login.png')
        p.wait_for_function('activeProfile===LOCAL_COMMAND && !!profileData')
        before = p.evaluate('JSON.stringify(profileData)')
        p.locator('#guestConvoy').tap()
        p.wait_for_function("state?.matchMode==='tutorial' && CoriumThree.state().frames>1")
        for choice, won in [('대기',False), ('경계',True), ('예측 공격',True)]:
            p.wait_for_selector('#training[data-step="0"]')
            assert p.evaluate("state.elapsed===0 && state.troops.length===1 && state.troops[0].carry===20 && state.corium[0]===7980")
            if not won:
                p.screenshot(path=out/'escort.png')
            p.locator('button.trainMark').tap()
            p.locator('.trainCoach').get_by_text(choice, exact=True).tap()
            assert p.evaluate("state.elapsed===0")
            p.locator('.trainCoach').get_by_text('준비 완료', exact=True).tap()
            p.wait_for_selector('#training[data-step="4"]')
            assert p.evaluate('state.winner===0 && state.corium[0]===8000') == won, choice
            if not won:
                assert p.evaluate('state.corium[0]===7980')
            if choice == '예측 공격':
                p.screenshot(path=out/'final-delivery.png')
            else:
                p.locator('.trainCoach').get_by_text('다시 지휘').tap()
                p.set_viewport_size({"width":844,"height":390})
        p.locator('.trainCoach').get_by_text('체험 종료').tap()
        p.locator('#guestConvoy').wait_for()
        assert p.evaluate('!state && !Training.active() && activeProfile===LOCAL_COMMAND')
        assert p.evaluate('JSON.stringify(profileData)') == before
        assert not requests, requests
        assert not errors, errors
        print('First operation OK · 3 decisions, 2 layouts, no remote traffic')
        browser.close()
finally:
    server.shutdown()
    server.server_close()
