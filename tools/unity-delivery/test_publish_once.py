"""Exercise the Pages lock's publication decisions offline, with a local Git remote."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
SHA = "a" * 40
RUN = "45"
REPO = "parckchangyu/Corium-beta"
RELEASE = f"r-{SHA}-{RUN}"


class PublishOnce(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.pages = self.root / "pages"
        self.site = self.root / "candidate"
        self.events = self.root / "events"
        self.summary = self.root / "summary"
        self.pages.mkdir()
        self.events.touch()
        self.env = dict(PATH=f"{self.root}:{os.defpath}", HOME=str(self.root),
                        GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_NOSYSTEM="1",
                        GIT_CONFIG_GLOBAL="/dev/null", GH_TOKEN="fixture", QA=str(self.root),
                        GITHUB_REPOSITORY=REPO, GITHUB_ACTOR="parckchangyu", GITHUB_REF="refs/heads/main",
                        GITHUB_STEP_SUMMARY=str(self.summary), TICKET="d" * 24, SOURCE_SHA=SHA,
                        RUN=RUN, EDITOR="6000.6.12f1", PAGES=str(self.pages), SITE=str(self.site))
        self.git("init", "-q", "--bare", str(self.root / "origin"))
        self.git("init", "-q", "-b", "gh-pages")
        self.git("config", "user.name", "QA")
        self.git("config", "user.email", "qa@example.org")
        self.git("remote", "add", "origin", (self.root / "origin").as_uri())
        (self.pages / "unity-beta").mkdir()
        (self.pages / "unity-beta/revision.json").write_text('{"source":"previous","run":1}')
        self.commit()
        for script in ("publish.sh", "stage-player.sh", "receive.sh"):
            shutil.copyfile(HERE / script, self.root / script)
        (self.site / "Build").mkdir(parents=True)
        models = self.site / "StreamingAssets/Corium"
        models.mkdir(parents=True)
        for n in range(168):
            (models / f"{n}.glb").write_text("model")
        refs = ["CoriumGame.js", "StreamingAssets"]
        (self.site / refs[0]).write_text("player")
        for ext in ("loader.js", "framework.js", "data", "wasm"):
            refs.append("Build/Web." + ext)
            (self.site / refs[-1]).write_text("first")
        (self.site / "index.html").write_text('<meta name="corium-native" content="1">\n' + "\n".join(map(json.dumps, refs)))
        self.stub("gh", """
case "$*" in
  "api repos/$GITHUB_REPOSITORY/git/ref/heads/unity-v2000 --jq .object.sha")
    echo source >> "$QA/events"
    if [[ -f $QA/moved ]]; then echo moved; else echo "$SOURCE_SHA"; fi ;;
  "api repos/$GITHUB_REPOSITORY/git/ref/heads/gh-pages --jq .object.sha")
    git --git-dir="$QA/origin" rev-parse refs/heads/gh-pages ;;
  "api --method POST repos/$GITHUB_REPOSITORY/pages/builds --silent")
    echo publish >> "$QA/events"
    rm -rf "$QA/live"
    cp -R "$PAGES" "$QA/live" ;;
  "api repos/$GITHUB_REPOSITORY/actions/runs/$RUN")
    jq -n --arg sha "$SOURCE_SHA" --arg repo "$GITHUB_REPOSITORY" --arg path "$WORKFLOW" '
      {actor:{login:"parckchangyu"},event:"push",conclusion:"success",
       head_repository:{full_name:$repo},head_branch:"unity-v2000",head_sha:$sha,$path}' ;;
  *) exit 55 ;;
esac
""")
        self.stub("pack.sh", """
echo pack >> "$QA/events"
[[ -z ${MOVE_AFTER_PACK:-} ]] || touch "$QA/moved"
jq -n --arg unity "$SOURCE_SHA" --argjson run "$RUN" '
  {version:"2.003",release:"0123456789abcdef01",$unity,$run,renderer:"unity",
   presentation:"unity-only",engine:"abc",friend:{renderer:"unity",engine:"abc"}}' > release.json
echo 'src="battle.js?rev=0123456789abcdef01"' >> unity-beta/index.html
""")
        self.stub("confirm.sh", """
echo confirm >> "$QA/events"
cmp release.json "$QA/live/release.json"
""")
        self.stub("curl", r"""
[[ $4 == https://parckchangyu.github.io/Corium-beta/unity-beta/* && $5 == -o ]]
file=${4#*/unity-beta/}
file=${file%%\?*}
file=${file:-index.html}
[[ $file != *.wasm ]] || echo wasm >> "$QA/events"
cp "$QA/live/unity-beta/$file" "$6"
""")
        self.stub("sleep", "exit 53")  # A failed live comparison terminates on its first retry.

    def git(self, *args):
        return subprocess.check_output(["git", *args], env=self.env, cwd=self.pages, text=True).strip()

    def commit(self):
        self.git("add", ".")
        self.git("commit", "-qm", "fixture")
        self.git("push", "-q", "origin", "HEAD:gh-pages")

    def stub(self, name, code):
        file = self.root / name
        file.write_text("#!/bin/bash\nset -euo pipefail\n" + code)
        file.chmod(0o755)

    def execute(self, script="publish.sh", success=True, **env):
        self.events.write_text("")
        run = subprocess.run(["bash", self.root / script], cwd=self.root, env={**self.env, **env},
                             text=True, capture_output=True, timeout=30)
        self.assertEqual(run.returncode == 0, success, run.stdout + run.stderr)
        return self.events.read_text().splitlines()

    def test_second_machine_keeps_original_player_and_verifies_live_bytes(self):
        self.assertEqual(self.execute(), ["source", "pack", "source", "publish", "confirm", "wasm"])
        head = self.git("rev-parse", "HEAD")
        (self.site / "Build/Web.wasm").write_text("other editor output")
        self.assertEqual(self.execute(EDITOR="6000.3.30f1"), ["source", "confirm", "wasm"])
        self.assertEqual(self.git("rev-parse", "HEAD"), head)
        self.assertEqual(self.git("status", "--porcelain"), "")
        self.assertEqual(json.loads((self.pages / "unity-beta/revision.json").read_text())["editor"],
                         self.env["EDITOR"])
        (self.root / "live/unity-beta" / RELEASE / "Build/Web.wasm").write_text("wrong")
        self.assertEqual(self.execute(success=False), ["source", "confirm", "wasm"])
        (self.root / "live/release.json").write_text("{}")
        self.assertEqual(self.execute(success=False), ["source", "confirm"])

    def test_obsolete_source_dirty_or_stale_pages_cannot_skip(self):
        self.execute()
        moved = self.root / "moved"
        moved.touch()
        self.assertEqual(self.execute(success=False), ["source"])
        moved.unlink()
        (self.pages / "unexpected").touch()
        self.assertEqual(self.execute(success=False), [])
        self.git("add", ".")
        self.git("commit", "-qm", "local only")
        self.assertEqual(self.execute(success=False), ["source"])

    def test_wrong_release_paths_and_metadata_fail_closed(self):
        self.execute()
        player = self.pages / "unity-beta"
        page = player / "index.html"
        original = page.read_text()
        page.write_text(original.replace(RELEASE, "wrong/" + RELEASE))
        self.commit()
        self.assertEqual(self.execute(success=False), ["source"])
        page.write_text(original)
        (self.pages / "release.json").write_text("{}")
        self.commit()
        self.assertEqual(self.execute(success=False), ["source"])

    def test_source_is_rechecked_after_packaging(self):
        self.assertEqual(self.execute(success=False, MOVE_AFTER_PACK="1"), ["source", "pack", "source"])

    def test_new_run_has_its_own_release(self):
        self.execute()
        self.assertEqual(self.execute(RUN="46"), ["source", "pack", "source", "publish", "confirm", "wasm"])

    def test_link_editor_versions(self):
        workflow = ".github/workflows/unity-v2000.yml"
        for version in ("6000.7.1f1", "6000.6.12f1", "6000.3.30f1"):
            with self.subTest(version=version):
                self.summary.write_text("")
                self.execute("receive.sh", KIND="connected", WORKFLOW=workflow, EDITOR=version)
                self.assertIn("Unity " + version + ",", self.summary.read_text())
                self.assertIn("CORIUM Link connected", self.summary.read_text())
        for version in ("6000.7.1f10", "6000.7.1b1", "6000.7.1f1-extra", "6000.7.*"):
            with self.subTest(rejected=version):
                self.summary.write_text("")
                self.execute("receive.sh", success=False, KIND="connected", WORKFLOW=workflow, EDITOR=version)
                self.assertEqual(self.summary.read_text(), "")

    def test_unity_67_publication_records_actual_editor(self):
        self.assertEqual(self.execute(EDITOR="6000.7.1f1"),
                         ["source", "pack", "source", "publish", "confirm", "wasm"])
        self.assertEqual(json.loads((self.pages / "unity-beta/revision.json").read_text())["editor"],
                         "6000.7.1f1")

    def test_status_is_platform_neutral_and_source_workflow_is_required(self):
        workflow = ".github/workflows/unity-v2000.yml"
        self.execute("receive.sh", KIND="connected", WORKFLOW=workflow)
        self.assertIn("CORIUM Link connected", self.summary.read_text())
        self.assertNotIn("Windows", self.summary.read_text())
        self.summary.write_text("")
        self.execute("receive.sh", success=False, KIND="connected", WORKFLOW=".github/workflows/other.yml")
        self.assertEqual(self.summary.read_text(), "")


if __name__ == "__main__":
    unittest.main()
