"""Exercise CORIUM's sound settings, Web Audio output, rotation and mute on a local build."""
import argparse
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
LANDSCAPE = {"width": 844, "height": 390}
PORTRAIT = {"width": 390, "height": 844}

PROBE = """(() => {
  const AudioConstructor = window.Audio;
  window.songs = [];
  window.Audio = function (...args) {
    const audio = new AudioConstructor(...args);
    audio.addEventListener('playing',()=>window.song=audio);
    songs.push(audio);
    return audio;
  };
  window.sampleDurations = [];
  window.shelves=[];
  const filter=BaseAudioContext.prototype.createBiquadFilter;
  BaseAudioContext.prototype.createBiquadFilter=function(){const node=filter.call(this);shelves.push(node);return node};

  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (args.length === 3) sampleDurations.push(args.slice(1));
    return start.apply(this, args);
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target === this.context.destination && !window.meter) {
      const meter = window.meter = this.context.createAnalyser();
      connect.call(this, meter);
      window.peak = 0;
      const buffer = new Float32Array(meter.fftSize);
      setInterval(() => {
        meter.getFloatTimeDomainData(buffer);
        for (const value of buffer) window.peak = Math.max(peak, Math.abs(value));
      }, 8);
    }
    return connect.call(this, target, ...rest);
  };
})();"""


class StaticFiles(SimpleHTTPRequestHandler):
    def do_GET(self):
        # SimpleHTTPRequestHandler omits byte ranges; mobile media seeks use them.
        path = Path(self.translate_path(self.path))
        match = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))
        if not (path.suffix == ".m4a" and match and path.is_file()):
            return super().do_GET()
        size = path.stat().st_size
        start = int(match[1])
        end = min(size - 1, int(match[2])) if match[2] else size - 1
        if start > end:
            self.send_error(416)
            return
        self.send_response(206)
        self.send_header("Content-Type", "audio/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end-start+1))
        self.end_headers()
        with path.open("rb") as audio:
            audio.seek(start)
            self.wfile.write(audio.read(end-start+1))

    def log_message(self, *args):
        pass


def check_loop(page):
    # Verify playback enters the tail before waiting for the native loop back to the head.
    assert page.evaluate("song.loop && song.duration>165 && song.duration<182")
    page.evaluate("song.currentTime=song.duration-3")
    page.wait_for_function("!song.seeking && song.currentTime>160", timeout=10_000)
    page.wait_for_function("!song.paused && !song.seeking && song.currentTime>.02 && song.currentTime<3", timeout=16_000)


def check_recovery(browser, url):
    context=browser.new_context(viewport=LANDSCAPE,is_mobile=True,has_touch=True,service_workers="block")
    try:
        context.add_init_script(PROBE)
        context.route("**/beyond-the-unknown.m4a*",lambda route:route.fulfill(status=404,body="missing"))
        page=context.new_page();page.goto(url);page.touchscreen.tap(6,15)
        page.wait_for_function("window.song&&song.currentSrc.includes('first-light.m4a')&&song.currentTime>.2")
        page.evaluate("window.cursor=song.currentTime;window.dispatchEvent(new Event('pagehide'))")
        assert page.evaluate("songs.every(s=>s.paused)")
        page.evaluate("window.dispatchEvent(new Event('pageshow'))")
        page.wait_for_function("song.currentTime>cursor+.1")
        page.locator('#homeStart').tap();page.locator('#go').tap()
        page.wait_for_function("song.currentSrc.includes('violet-horizon')&&song.currentTime>.1")
        page.evaluate("window.cursor=song.currentTime;stage=5;FieldMusic.update()")
        page.wait_for_function("song.currentTime>cursor+.2")
        page.evaluate("for(const level of [6,16,11,6]){stage=level;FieldMusic.update()}")
        page.wait_for_function("song.currentSrc.includes('red-machinery')&&song.currentTime>1.6")
        page.wait_for_function("songs.length===2&&songs.filter(a=>!a.paused).length===1&&song.currentSrc.includes('red-machinery')",timeout=5_000)
        print("404 recovery, pagehide/pageshow, same-region continuity and interrupted crossfades passed.",flush=True)
    finally:
        context.close()


def check(browser, url):
    context = browser.new_context(viewport=LANDSCAPE, is_mobile=True, has_touch=True)
    try:
        context.add_init_script(PROBE)
        page = context.new_page()
        page.set_default_timeout(10_000)
        requests, errors = [], []
        page.on("request", lambda request: requests.append(request.url))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        settings = page.locator("[data-page=settings]")
        assert page.evaluate("FieldMusic.enabled")
        page.wait_for_function("songs.some(a=>a.src.includes('beyond-the-unknown'))")
        settings.tap()
        page.wait_for_function("window.song && song.currentTime>.05")
        page.locator("#homeLink").tap()
        settings.tap()
        page.wait_for_function("sampleDurations.length > 0 && peak > .001")

        music = page.locator("#toggleMusic")
        effects = page.locator("#toggleSound")
        assert music.get_attribute("aria-pressed") == "true"
        page.wait_for_function("window.song && !song.paused && song.currentTime > .25")
        page.wait_for_timeout(450)
        page.evaluate("peak = 0")
        page.wait_for_function("peak > .001")
        check_loop(page)
        position = page.evaluate("song.currentTime")
        page.set_viewport_size(PORTRAIT)
        page.wait_for_function("song.paused")
        page.set_viewport_size(LANDSCAPE)
        page.wait_for_function("(position) => song.currentTime > position + .10", arg=position)

        effects.tap()
        page.wait_for_function("mute && !song.paused")
        page.evaluate("window.mutedSamples=sampleDurations.length;FieldSound.play('select')")
        assert page.evaluate("mutedSamples===sampleDurations.length")
        effects.tap()
        page.locator("#homeLink").tap()
        page.locator("#homeStart").tap()
        page.evaluate("""() => {
          window.workPlayback = new Set();
          const play = audio;
          audio = function(kind, pan) {
            const start = sampleDurations.length;
            play(kind, pan);
            if (sampleDurations.length > start) workPlayback.add(kind);
          };
        }""")
        page.locator("#go").tap()
        page.wait_for_function("song.currentSrc.includes('violet-horizon') && song.currentTime > .4")
        page.wait_for_function("songs.filter(s=>!s.paused).length===2")
        page.wait_for_function("songs.filter(s=>!s.paused).length===1&&shelves.some(n=>n.type==='lowshelf'&&n.gain.value<-1)")
        page.evaluate("window.beforeAction=song.currentTime;window.qaFighter=makeCaptain('U05',0,3,3);window.qaTarget=makeCaptain('A01',1,4,3);state.captains.push(qaFighter,qaTarget);planAttack(qaFighter,qaTarget,qaTarget);phaseAction()")
        page.wait_for_function("shelves.some(n=>n.type==='lowshelf'&&n.gain.value>.2)&&song.currentTime>beforeAction")
        page.wait_for_function("['mineHit','pickup','haul','deposit'].every(cue => workPlayback.has(cue))",
                               timeout=60_000)
        page.locator("#pauseBtn").tap()
        page.wait_for_function("song.paused")
        page.wait_for_timeout(700)
        rounds = page.evaluate("""async () => {
          const rounds = [];
          for (let round = 0; round < 3; round++) {
            const start = sampleDurations.length;
            for (const cue of ['mineHit','pickup','haul','deposit']) {
              FieldSound.play(cue, .3);
              FieldSound.play(cue, .3);
            }
            rounds.push(sampleDurations.slice(start).map(row => row[0]));
            await new Promise(done => setTimeout(done, 800));
          }
          return rounds;
        }""")
        assert all(len(row) == 4 for row in rounds), f"Duplicate/absent work sounds: {rounds}"
        assert len(set(offset for row in rounds for offset in row)) == 12, "Missing sample variation"
        page.locator("#pauseBtn").tap()
        page.wait_for_function("!song.paused")
        page.locator("#tacticsMenu").tap()
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#lobbyBtn").tap()
        page.wait_for_function("song.currentSrc.includes('beyond-the-unknown') && song.currentTime > .2")
        page.evaluate("unlocked=20")
        for stage, title in [(6, 'red-machinery'), (11, 'living-resonance'), (16, 'beneath-the-core')]:
            page.locator("#homeStart").tap()
            page.locator(f'[data-stage="{stage}"]').tap()
            page.locator("#go").tap()
            page.wait_for_function("title => song.currentSrc.includes(title) && song.currentTime > .3", arg=title)
            check_loop(page)
            page.locator("#tacticsMenu").tap()
            page.locator("#musicBtn").tap()
            page.wait_for_function("song.paused && !mute")
            page.locator("#soundBtn").tap()
            page.locator("#musicBtn").tap()
            page.wait_for_function("!song.paused && mute")
            page.locator("#soundBtn").tap()
            page.once("dialog", lambda dialog: dialog.accept())
            page.locator("#lobbyBtn").tap()
            page.wait_for_function("song.currentSrc.includes('beyond-the-unknown') && song.currentTime > .15")
        settings.tap()
        music.tap()
        page.wait_for_function("song.paused")
        count = sum("corium-cues" in item for item in requests)
        assert count == 1, f"SFX bank requested {count} times"
        assert page.evaluate("songs.length===2&&songs.every(s=>s.paused)")
        assert not errors, errors
        print(f"Browser {browser.version}: local sample decoded and played, AAC stream advanced, "
              "five scene scores, four new AAC loop boundaries, a live troop mining and depositing cargo, "
              "12 work variants, event throttling, portrait pause/resume, "
              "independent field music and SFX switches passed.")
    finally:
        context.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("engine", choices=("chromium", "webkit"))
    cli.add_argument("--executable", help="Optional path to an installed browser")
    cli.add_argument("--url", help="Optional active BETA game URL")
    args = cli.parse_args()
    handler = partial(StaticFiles, directory=str(ROOT / "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = getattr(playwright, args.engine).launch(executable_path=args.executable)
        try:
            url=args.url or f"http://127.0.0.1:{server.server_port}/"
            check_recovery(browser,url)
            check(browser,url)
        finally:
            browser.close()
            server.shutdown()
