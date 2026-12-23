"""Exercise replay, captain changes and owned reserves in an isolated local build."""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def exercise(browser, origin, width, height, mode, save):
    context = browser.new_context(viewport={"width": width, "height": height},
                                  has_touch=True, is_mobile=True)
    page = context.new_page()
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    ev = page.evaluate

    def shot(name):
        if save:
            page.wait_for_timeout(650)
            page.screenshot(path=str(save / f"rivals-{width}-{name}.png"))

    def tap(selector):
        page.locator(selector).first.tap()

    def open_result(win):
        # End the real player through its victory and atomic settlement paths.
        # This local fixture controls totals so every weekly task can be tested.
        ev("""async win=>{
            BattleCinema.finish();
            const s=state;
            s.round=8; s.corium[win?0:1]=CFG.goal; s.corium[win?1:0]=2100;
            s.richDeposits[0]=240; s.carrierHP[1]=430;
            for(const [i,id] of s.squadIds[1].slice(0,2).entries()){
              const cp=makeCaptain(id,1,i+1,4);
              cp.damageDealt=(i+1)*90;
              s.captains.push(cp);
            }
            const lead=makeCaptain(s.squadIds[0][0],0,5,5);
            lead.eliteKills=1;s.captains.push(lead);
            await end();BattleCinema.finish();openBattleReport();
            await waitForProfileWrites(activeProfile);
        }""", win)
        page.locator("[data-counter]").wait_for()
        assert ev("menu==='result'&&state.receipt&&!!profileData.rewardBook.rivals"), errors

    def conditions():
        return ev("""()=>[state.stageId,state.site,state.squadIds[1],
            state.enemyHand,state.enemyLibrary,state.rival?.picks,
            state.encounter.keys,state.environment.seed]""")

    def hand():
        return ev("[...state.hand,...state.library]")

    def check_dialog():
        assert ev("""()=>{
            const panel=document.querySelector('.rvDesk[open]');
            const body=panel.querySelector('.rvBody');
            const rect=panel.getBoundingClientRect();
            return rect.top>=0&&rect.bottom<=innerHeight+1&&
              panel.scrollWidth<=panel.clientWidth+1&&body.scrollWidth<=body.clientWidth+1;
        }"""), errors

    page.goto(origin)
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
    ev("""async()=>{
      await waitForProfileWrites(activeProfile);
      globalThis.campaignPolicy=async()=>null;
      showMenu('stages');
    }""")
    if mode == "campaign":
        assert ev("""async()=>!!await economicChange(activeProfile, profileData.rewardBook.epoch,d=>{
          d.owned.union.push('U03','U07','U11','U14','U15','U18');
          return true;
        })""")
        tap("#missionBrief")
        tap("#missionCard .rvChip")
        check_dialog()
        tap(".rvDesk [data-close]")
        tap("#missionCard header button")
    else:
        tap("#arenaMode")
        tap('[data-zone="2"]')
        shot("arena")
    tap("#go")
    page.wait_for_function("m=>state?.attempt?.mode===m", arg=mode)
    ev("BattleCinema.finish()")
    original = conditions()
    before = hand()
    attempt = ev("state.attempt.id")
    start_deck = ev("deck")
    open_result(False)
    assert ev("RivalRecord.current(profileData).row.loss===1")
    tap("[data-counter]")
    check_dialog()
    shot("analysis")
    tap("[data-change]")
    check_dialog()
    if mode == "campaign":
        tap('[data-seat="2"]')
        tap('[data-add="U03"]')
        target = start_deck.copy()
        target[2] = "U03"
        action = {start_deck[2]: "U03"}
    else:
        tap(".rvDesk [data-add]")
        target = start_deck.copy()
        target[0], target[1] = target[1], target[0]
        action = {start_deck[0]: target[0], start_deck[1]: target[1]}
    shot("replacement")
    assert ev("deck") == start_deck
    tap(".rvDesk [data-save]")
    page.wait_for_function("state?.encounter?.prior&&state.winner===null")
    ev("BattleCinema.finish()")
    assert ev("state.attempt.id") != attempt
    assert ev("deck") == target
    assert conditions() == original
    assert hand() == [action.get(item, item) for item in before]
    open_result(True)
    assert ev("RivalRecord.current(profileData).row.win===1&&RivalRecord.current(profileData).earned")
    assert ev("profileData.rewardBook.rivals.recent.length===2&&stage===1")
    assert ev("state.encounter.prior.winner===1&&state.winner===0")
    assert page.locator(".rvDiff").count() == 1
    shot("report")
    tap("[data-ledger]")
    check_dialog()
    assert page.locator(".rvRecent li").count() == 2
    shot("ledger")
    tap(".rvDesk [data-close]")
    if mode == "arena":
        tap("#againAI")
        page.wait_for_function("state?.winner===null")
        ev("BattleCinema.finish()")
        assert conditions() == original
    assert ev("profileShape(readProfiles()[activeProfile].data).rewardBook.rivals.recent.length===2")
    assert not errors, errors
    print(f"PASS {mode} {width}x{height} · fresh receipt, seeded replay, one-seat change, personal record")
    context.close()


if __name__ == "__main__":
    build = Path(sys.argv[1]).resolve()
    gallery = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    if gallery:
        gallery.mkdir(exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalFiles, directory=str(build))) as web, sync_playwright() as pw:
        web.handle_error = lambda *_: None
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN"),
                                     args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                           "--disable-dev-shm-usage", "--no-sandbox"])
        origin = f"http://127.0.0.1:{web.server_port}/"
        exercise(browser, origin, 568, 320, "campaign", gallery)
        exercise(browser, origin, 844, 390, "arena", gallery)
        browser.close()
        web.shutdown()
