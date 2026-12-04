"""Compare a complete, seeded browser battle to the exact archived game's Node runner."""

import argparse
import functools
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = """
import {scenarioFor,simulate,readDeckSize,driveMatch,seeded,readRoster} from './tools/lab/sim.mjs';
import {installEliteObserver} from './tools/lab/elite-observer.mjs';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const engineDir=process.env.CORIUM_PARITY_SOURCE;
const units=readRoster(engineDir);
const release=runInNewContext(readFileSync(engineDir+'/territos/captains.js','utf8')+';globalThis.CORIUM_RELEASE')||{};
const cases=[[1,0,0],[7,2,1],[13,3,0],[20,1,0]].map(([stage,pair,leg])=>{
  const scenario=scenarioFor({units,deckSize:readDeckSize(engineDir),seed:17319,stage},pair,leg);
  Object.assign(scenario,release);scenario.eliteStudy=true;scenario.tacticalStudy=true;
  return {scenario,expected:simulate({units,scenario,engineDir})};
});
const controller='(options) => {const installEliteObserver='+installEliteObserver.toString()+';const seeded='+seeded.toString()+';return ('+driveMatch.toString()+')(options)}';
process.stdout.write(JSON.stringify({cases,controller}));
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source",type=Path,default=ROOT/"dist")
    parser.add_argument("--engine", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--executable", help="Use this installed browser binary.")
    args = parser.parse_args()
    fixture = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", FIXTURE], cwd=ROOT,env={**os.environ,"CORIUM_PARITY_SOURCE":str(args.source.resolve())}))
    handler = functools.partial(QuietHandler, directory=str(args.source))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = getattr(playwright, args.engine).launch(executable_path=args.executable)
        try:
            for case in fixture["cases"]:
                page = browser.new_page(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True)
                faults = []
                page.on("pageerror", lambda error: faults.append(str(error)))
                # Control the clock for both runtimes. Playwright actionability still needs native
                # animation frames, so hold only the game's named frame callback.
                page.add_init_script("""{
                    const raf = window.requestAnimationFrame.bind(window);
                    window.requestAnimationFrame = cb => cb.name === 'frame' ? 0 : raf(cb);
                }""")
                page.goto(f"http://127.0.0.1:{server.server_port}/")
                page.locator("#homeStart").click()
                page.locator("#go").click()
                assert page.evaluate("state.phase==='command' && $('main').classList.contains('hide')")
                actual = page.evaluate(fixture["controller"], case["scenario"])
                expected = case["expected"]
                for key, value in actual.items():
                    assert value == expected[key], (key, value, expected[key])
                assert actual["snapshots"][0][0] == 0 and actual["snapshots"][-1][0] > 600
                assert actual["engineWinner"] is not None, actual
                assert not faults, faults
                print(f"{args.engine} {browser.version}, stage {case['scenario']['stage']}: "
                      f"{actual['reason']}, ore {actual['corium']}, snapshots {actual['snapshots']}")
                page.close()
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
