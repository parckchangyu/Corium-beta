"""Isolated pinned img2threejs development source installation and input probe.
No model inference, external image upload, credentials, or production changes.
Run from the repository root. Tool home and output are outside the game tree.
"""
import argparse, hashlib, json, os, pathlib, subprocess, sys
P=pathlib.Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--tool-home",type=P,required=True)
p.add_argument("--evidence",type=P,required=True)
args=p.parse_args()
root=P(__file__).resolve().parents[2]
home=args.tool_home.expanduser().resolve()
out=args.evidence.expanduser().resolve()
assert home!=root and root not in home.parents, "Use an isolated tool home outside the checkout"
assert out!=root and root not in out.parents, "Use an evidence path outside the checkout"
assert home!=out and home not in out.parents and out not in home.parents
out.mkdir(parents=True,exist_ok=True)
home.mkdir(parents=True,exist_ok=True)
lock=json.loads((root/"tools/art/img2threejs-lock.json").read_text())
env={**os.environ,"GIT_TERMINAL_PROMPT":"0","GIT_CONFIG_NOSYSTEM":"1","GIT_CONFIG_GLOBAL":"/dev/null"}
# The source plugin interface works directly with a pinned harness checkout;
# deliberately avoid mutating the real Codex/Claude host or installing npm globals.
env.pop("GITHUB_TOKEN",None);env.pop("GH_TOKEN",None);env.pop("HF_TOKEN",None)
env["IMG2_HOME"]=str(home/"img2")
env["HF_HOME"]=str(home/"hf-isolated")
def run(cmd,**kw):
    return subprocess.run(cmd,check=True,env=env,text=True,**kw)
def checkout(item,target):
    target.parent.mkdir(parents=True,exist_ok=True)
    if target.exists():
        raise RuntimeError("Refusing to overwrite existing tool checkout "+str(target))
    target.mkdir()
    run(["git","init","--quiet",str(target)])
    run(["git","-C",str(target),"fetch","--no-tags","--depth=1","https://github.com/"+item["repo"]+".git",item["commit"]],timeout=180)
    run(["git","-C",str(target),"checkout","--quiet","--detach","FETCH_HEAD"])
    actual=run(["git","-C",str(target),"rev-parse","HEAD"],capture_output=True).stdout.strip()
    assert actual==item["commit"]
    return actual
paths={"base":home/"base","harness":home/"img2/harness","img2glb":home/"img2/plugins/img2glb","character":home/"img2/plugins/character"}
installed={k:checkout(lock[k],path) for k,path in paths.items()}
assert (paths["base"]/"SKILL.md").is_file()
assert (paths["harness"]/"img2_core/__init__.py").is_file()
assert (paths["img2glb"]/"SKILL.md").is_file()
assert (paths["character"]/"SKILL.md").is_file()
# Input is the existing immutable illustrated portrait, not a field-model render.
portrait=root/"dist/territos/v17/portraits/U01.webp"
assert portrait.is_file()
probe=out/"portrait-probe.json"
run([sys.executable,str(paths["base"]/"forge/stage1_intake/probe_image.py"),str(portrait),"--out",str(probe)])
workspace=out/"pilot-workspace"
workspace.mkdir()
result=run([sys.executable,str(paths["img2glb"]/"tools/img2glb.py"),"--probe","--image",str(portrait),"--workspace",str(workspace)],capture_output=True)
plan=json.loads(result.stdout)
assert plan["kind"]=="img2.probe" and plan["plugin"]=="img2glb"
(out/"glb-probe.json").write_text(json.dumps(plan,indent=2)+"\n")
# Prove that the offline probe did NOT silently generate/approve a fake mesh.
assert not list(workspace.rglob("*.glb"))
gate=subprocess.run([sys.executable,str(paths["img2glb"]/"tools/gate_glb_artifact.py"),"--workspace",str(workspace),"--input",str(portrait)],env=env,text=True,capture_output=True)
verdict=json.loads(gate.stdout)
assert gate.returncode==1 and verdict["status"]=="fail",verdict
(out/"empty-artifact-gate.json").write_text(json.dumps(verdict,indent=2)+"\n")
report={"installedSourceCommits":installed,"scope":"isolated development source checkouts; no active coding agent registered","reference":"U01 illustrated portrait, existing 256x256 upper-body art","referenceSha256":hashlib.sha256(portrait.read_bytes()).hexdigest(),"inputProbe":json.loads(probe.read_text()),"glbProbePassed":True,"actualGLBGenerated":False,"rigValidated":False,"gameModified":False,"nextInput":"Full-body front/three-quarter/side/back reference based on same portrait and authoritative roster; unseen details must be authored and labeled.","liveProvider":"Hosted TRELLIS, requires separate live generation and dependency/quota check"}
(out/"installation-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
print(json.dumps(report,indent=2,ensure_ascii=False))
