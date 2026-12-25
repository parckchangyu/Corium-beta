"""Render the local assembled player. Usage: python check-maps.py PLAYER OUT [STAGE ...]."""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Advance the real renderer at a fixed presentation time. The throwaway profile
# stays in the command phase, including when SwiftShader takes seconds per draw.
PREPARE = """()=>{
  profileData.master=false;
  profileData.owned.union=FactionRegistry.roster('union').map(u=>u.id);
  prefFaction='union';deck=['U01','U02','U03','U04','U05'];showMenu('home');
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);
  window.paintMap=()=>{
    resize();
    cam.paintedAt=state.elapsed+.3;
    TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR);
    const {mode,reason,stage,region,lighting,weather,drawCalls,triangles,lastSubmitMs}=CoriumThree.state();
    return {mode,reason,stage,region,lighting,weather,drawCalls,triangles,lastSubmitMs,
      district:CoriumThree.dioramaInfo(),width:W,height:H,orbit:cam.orbit};
  };
}"""
OPEN = """s=>{
  stage=s;
  startBase({mode:'campaign',campaignMission:true,test:true,sites:[0,2],
    teams:['union','black_comet'],campaignDifficulty:true,skillSides:[],
    enemyDeck:SQUAD_STARTERS.black_comet.slice(),environmentSeed:17});
  BattleCinema.finish();state.pause=false;
  cam.orbit=(s-1)%4;
  document.getElementById('fieldName').textContent=missionTitle(s);
  updateHUD();
  return paintMap();
}"""


def capture(page, folder, stem, stage):
    frame = page.evaluate("paintMap()")
    for _ in range(6):
        if not frame.get("region") or frame["region"]["ready"]:
            break
        page.wait_for_timeout(300)
        frame = page.evaluate("paintMap()")
    assert frame["stage"] == stage and frame["mode"] == "three", frame
    if stage > 5:
        assert frame["region"]["ready"], frame
    assert frame["district"]["region"] == (stage - 1) // 5
    assert frame["district"]["variant"] == (stage - 1) % 5
    assert 0 < frame["district"]["instances"] <= 256
    assert frame["district"]["batches"] == 1
    assert frame["weather"]["air"] <= 54
    page.screenshot(path=folder / f"{stem}.png")
    print(stem, frame["district"]["title"], frame["district"]["instances"], flush=True)
    return frame


def review(player, folder, stages):
    folder.mkdir(exist_ok=True, parents=True)
    errors, report = [], {}
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(player))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CORIUM_CHROMIUM", "/tmp/chromium"),
                                     args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        page = browser.new_page(viewport={"width": 768, "height": 384}, has_touch=True, is_mobile=True)
        page.set_default_timeout(120000)
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
        page.goto(f"http://127.0.0.1:{server.server_port}/", wait_until="load")
        page.wait_for_function("()=>CoriumThree.state().loadState==='ready'&&!!activeProfile")
        page.evaluate(PREPARE)
        for stage in stages:
            page.evaluate(OPEN, stage)
            page.wait_for_timeout(200)
            report[str(stage)] = capture(page, folder, stage, stage)
            if stage in (1, 7, 13, 20):
                page.evaluate("BattleCinema.begin('launch')")
                report[f"{stage}-opening"] = capture(page, folder, f"{stage}-opening", stage)
                page.evaluate("BattleCinema.finish()")
            if stage == 20:
                for label, settings in (("low", {"quality": "low"}), ("still", {"reduceMotion": True}),
                                        ("no-air", {"particles": False})):
                    page.evaluate("o=>{window.priorView=CORIUM_VIEW;window.CORIUM_VIEW={...CORIUM_VIEW,...o}}", settings)
                    frame = capture(page, folder, f"{stage}-{label}", stage)
                    report[f"{stage}-{label}"] = frame
                    assert not frame["district"]["drift"]
                    if label != "no-air":
                        assert frame["district"]["clock"] == 0
                    if label == "low":
                        assert frame["weather"]["air"] <= 23
                    else:
                        assert frame["weather"]["air"] == 0
                    page.evaluate("window.CORIUM_VIEW=window.priorView")
                page.evaluate("""()=>{
                    state={...state,troops:[],captains:[],mines:[],obstacles:[],mineFaces:[],environment:null};
                    cam.orbit=.5;
                }""")
                report["20-floor"] = capture(page, folder, "20-floor", stage)
            (folder / "review.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8")
        browser.close()
        server.shutdown()
    assert not errors, errors


if __name__ == "__main__":
    review(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(),
           [int(v) for v in sys.argv[3:]] or range(1, 21))
