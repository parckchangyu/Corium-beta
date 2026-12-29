"""Offline tests with a file-only git fixture and stubbed HTTP, npm and Node."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

GATE = Path(__file__).resolve().with_name("friend-gate.sh")
REPO = "parckchangyu/Corium-beta"
SERVER = "server/friends-1620"
WORKER = "tools/lab/beta/friends/campaign-study.js"
HOOK = "https://api.render.com/deploy/srv-dcmdk6jl550s738c1fd0?key=offline-fixture-only"


class FriendGate(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.pages = self.root / "pages"
        self.pages.mkdir()
        self.origin = self.root / "origin"
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.env = dict(PATH=os.defpath, HOME=str(self.root), GIT_ALLOW_PROTOCOL="file",
                        GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL="/dev/null",
                        GITHUB_REPOSITORY=REPO, GITHUB_REF="refs/heads/main",
                        QA=str(self.root), REAL_GIT=shutil.which("git"))
        self.git("init", "-q", "--bare", str(self.origin))
        self.git("init", "-q", "-b", SERVER)
        self.git("config", "user.name", "QA")
        self.git("config", "user.email", "qa@example.org")
        self.git("remote", "add", "origin", self.origin.as_uri())
        path = self.pages / WORKER
        path.parent.mkdir(parents=True)
        path.write_bytes(b"old\n")
        (path.parent / "server.mjs").write_bytes(b"unchanged\n")
        self.git("add", ".")
        self.git("commit", "-qm", "original")
        self.git("push", "-q", "origin", SERVER)
        self.before = self.remote("rev-parse", SERVER)
        self.git("checkout", "-q", "--orphan", "gh-pages")
        self.git("rm", "-qrf", "tools")
        self.worker = self.pages / "campaign-study.js"
        self.worker.write_bytes(b"old\n")
        (self.pages / "index.html").write_text("before")
        self.git("add", ".")
        self.git("commit", "-qm", "pages")
        (self.pages / "index.html").write_text("staged")
        self.git("add", "index.html")
        self.stage = self.git("write-tree")
        self.stub("git", """
if [[ $1 == remote && $2 == get-url ]]; then
    if [[ $3 == --push && -n ${OTHER:-} ]]; then echo https://github.com/other/project; exit; fi
    echo https://github.com/parckchangyu/Corium-beta.git
    exit
fi
if [[ $1 == push ]]; then echo push >> "$QA/events"; fi
exec "$REAL_GIT" "$@"
""")
        self.stub("npm", """
[[ $* == 'ci --ignore-scripts --no-fund --no-audit' ]]
echo ci >> "$QA/events"
""")
        self.stub("node", """
[[ $CORIUM_PLAYER == . && $* == '--test engine.test.mjs view.test.mjs server.test.mjs squads.test.mjs' ]]
cmp campaign-study.js "$QA/pages/campaign-study.js"
echo test >> "$QA/events"
if [[ $MODE == move ]]; then
    "$REAL_GIT" --git-dir="$QA/origin" update-ref -d refs/heads/server/friends-1620
fi
[[ $MODE != bad ]]
""")
        self.stub("sleep", "exit 0")
        self.stub("curl", """
if [[ $* == *POST* ]]; then
    [[ $* != *key=* ]]
    read -r config
    [[ $config == 'url = "HOOK_FIXTURE"' ]]
    echo hook >> "$QA/events"
    printf 202
    exit
fi
[[ $* == *'https://corium-friends.onrender.com/healthz' ]]
while [[ $1 != -D ]]; do shift; done
file=$2
echo read >> "$QA/events"
digest=$DIGEST
case "$MODE" in
  offline) exit 28 ;;
  badstatus) printf 'X-Corium-Engine: %s\\r\\n' "$digest" > "$file"; printf 503; exit ;;
  duplicate) printf 'X-Corium-Engine: %s\\r\\nX-Corium-Engine: %s\\r\\n' "$digest" "$digest" > "$file"; printf 200; exit ;;
  wake) [[ $(wc -l < "$QA/events") -gt 4 ]] || exit 28 ;;
  stale) digest=$STALE ;;
  delayed) grep -q '^hook$' "$QA/events" || digest=$STALE ;;
esac
printf 'HTTP/1.1 200 Connection established\\r\\n\\r\\nHTTP/2 200\\r\\nx-CoRiuM-enGine: %s\\r\\n\\r\\n' "$digest" > "$file"
printf 200
""".replace("HOOK_FIXTURE", HOOK))
        self.env["PATH"] = str(self.bin) + ":" + self.env["PATH"]

    def stub(self, name, body):
        stub = self.bin / name
        stub.write_text("#!/bin/bash\nset -eu\n[[ ! -v CORIUM_FRIENDS_DEPLOY_HOOK ]]\n" + body)
        stub.chmod(0o755)

    def git(self, *args):
        return subprocess.check_output([self.env["REAL_GIT"], *args], cwd=self.pages,
                                       env=self.env, text=True).strip()

    def remote(self, *args):
        return self.git("--git-dir=" + str(self.origin), *args)

    def run_gate(self, mode="ok", changed=False, succeeds=True, **env):
        if changed:
            self.worker.write_bytes(b"tested\r\nworker")
        digest = hashlib.sha256(self.worker.read_bytes()).hexdigest()
        args = dict(self.env, MODE=mode, DIGEST=digest, STALE="1"*64, **env)
        result = subprocess.run(["bash", "-x", str(GATE), str(self.pages)], cwd=self.root,
                                env=args, capture_output=True, text=True, timeout=20)
        output = result.stdout + result.stderr
        self.assertNotIn("offline-fixture-only", output)
        self.assertEqual(result.returncode == 0, succeeds, output)
        self.assertEqual(self.git("write-tree"), self.stage)
        self.assertEqual((self.pages / "index.html").read_text(), "staged")
        self.assertEqual(self.git("worktree", "list", "--porcelain").count("worktree "), 1)
        log = self.root / "events"
        return log.read_text().splitlines() if log.exists() else []

    def test_identical_skips_every_write(self):
        self.assertEqual(self.run_gate(CORIUM_FRIENDS_DEPLOY_HOOK=HOOK), ["read"])
        self.assertEqual(self.before, self.remote("rev-parse", SERVER))

    def test_pushes_only_worker_and_preserves_exact_bytes(self):
        events = self.run_gate("wake", changed=True, CORIUM_FRIENDS_DEPLOY_HOOK=HOOK)
        self.assertEqual(events[:3], ["ci", "test", "push"])
        self.assertNotIn("hook", events)
        self.assertEqual(self.remote("rev-parse", SERVER+"^"), self.before)
        self.assertEqual(self.remote("diff", "--name-only", self.before, SERVER), WORKER)
        self.assertEqual(self.remote("rev-parse", SERVER+":"+WORKER), self.git("hash-object", "campaign-study.js"))

    def test_delayed_hook_only_once_no_redundant_commit(self):
        events = self.run_gate("delayed", CORIUM_FRIENDS_DEPLOY_HOOK=HOOK)
        self.assertGreater(events.index("hook"), 10)
        self.assertEqual(events.count("hook"), 1)
        self.assertNotIn("push", events)

    def test_stale_live_blocks_even_after_hook(self):
        events = self.run_gate("stale", succeeds=False, CORIUM_FRIENDS_DEPLOY_HOOK=HOOK)
        self.assertEqual(events.count("hook"), 1)

    def test_unavailable_and_ambiguous_health_fail_closed(self):
        for mode in ("offline", "duplicate", "badstatus"):
            with self.subTest(mode=mode):
                events = self.run_gate(mode, succeeds=False, CORIUM_FRIENDS_DEPLOY_HOOK=HOOK)
                self.assertNotIn("hook", events)
                self.assertNotIn("push", events)

    def test_refuses_other_repo_or_job(self):
        for env in (dict(OTHER="1"), dict(GITHUB_REF="refs/heads/test"), dict(GITHUB_REPOSITORY="a/b")):
            self.assertFalse(self.run_gate(succeeds=False, **env))

    def test_rejects_foreign_hook(self):
        self.assertNotIn("hook", self.run_gate("stale", succeeds=False,
                         CORIUM_FRIENDS_DEPLOY_HOOK=HOOK.replace("srv-dcmdk", "srv-other")))

    def test_rejects_test_failure_or_concurrent_change(self):
        for mode in ("bad", "move"):
            events = self.run_gate(mode, changed=True, succeeds=False)
            self.assertIn("test", events)
            self.assertNotIn("push", events)


if __name__ == "__main__":
    unittest.main()
