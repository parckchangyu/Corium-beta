"""Replay 13 motion states on the full player roster. Add --film to record the skills."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json, re, sys, shutil, subprocess, os
root,out=map(lambda p:Path(p).resolve(),sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
preview=root/'_roster-motion-qa.html'
assert not preview.exists()
spec=Path(__file__).with_name('motion.html')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
shutil.copyfile(spec,preview)
try:
    game=Path('dist/territos')
    roster=json.JSONDecoder().raw_decode((game/'captains.js').read_text().split(' = ',1)[1])[0]
    names={u['id']:u['name'] for u in roster}
    skill={}
    for line in (game/'factions/actives.js').read_text().splitlines():
        if not line.strip().startswith("define('"):continue
        fields=line.strip()[7:].replace("'","").split(',')
        id,label,_,effect=fields[:4]
        skill[id]=dict(skill=id,label=label,effect=effect,cast=float(fields[9]),
            delay={'SU01':1.1,'FB02':.8,'FA01':1,'SB02':.74}.get(id))
    def unit(id,key=None):
        item=dict(id=id,name=names[id])
        if key is None:return dict(**item,label='기본 공격과 치명타',detail='준비 · 접촉 · 회수')
        assert key in next(u for u in roster if u['id']==id)['activeSkills']
        data=skill[key]
        return dict(**item,**data,detail=key+'　/　'+('즉시' if not data['cast'] else f"준비 {data['cast']:g}초"))
    pages=[('기본 공격', [unit(id) for id in ['U03','B08','A04']])]
    for title,ids in [
        ('전진과 이탈','U07/C01 B06/C03 A08/C09'),
        ('위치 제어','U01/C04 B04/C04 A13/C05'),
        ('자가 강화','U17/C07 B03/C08 A18/C07'),
        ('전술과 견인','U16/FU01 B13/FB01 A01/FA02'),
        ('세력 기술','U02/FU02 B11/FB02 A17/FA01'),
        ('세력 전용 Ⅰ','U13/SU01 B08/SB01 A05/SA01'),
        ('세력 전용 Ⅱ','U17/SU02 B14/SB02 A11/SA02')]:
        pages.append((title,[unit(*k.split('/')) for k in ids.split()]))
    pages.append(('트루퍼　/　채굴과 운반',[dict(id='T-'+f,name=n,label=style,detail='채굴 · 적재 · 이동') for f,n,style in
        [('union','연합군','잠금식 운반대'),('black_comet','블랙코멧','폐선 화물틀'),('astra','아스트라','직조 씨방')]]))
    assert set(skill)=={u['skill'] for _,units in pages for u in units if 'skill' in u}
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        pg=b.new_page(viewport=dict(width=1080,height=608))
        errors=[]
        pg.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
        pg.goto(f'http://127.0.0.1:{server.server_port}/{preview.name}')
        pg.wait_for_function("window.ready===true",timeout=30000)
        result=pg.evaluate('testAll()')
        manifest=json.loads((root/'assets/three/elite-glb-manifest.json').read_text())
        expect=63+len(manifest.get('monarch',[]))
        assert len(result)==expect and expect in (63,83),len(result)
        crew_states='idle walk mine haul attack hit heal mine'
        if len(manifest.get('troopers',[]))==3:crew_states+=' death'
        for id,states in result.items():
            required=crew_states if id.startswith('T-') else 'idle walk guard attack critical hit heal deploy cast skill dodge death retreat'
            assert states==required.split(),(id,states)
        print(f'Verified {expect-3} x 13 elite poses, 3 x {len(crew_states.split())} crew samples',flush=True)
        (out/'observations.json').write_text(json.dumps(result,indent=2))
        film='--film' in sys.argv
        if film:
            encoder=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','24','-i','-','-vcodec','libx264','-crf','17','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'CORIUM-motion.mp4')],stdin=subprocess.PIPE)
        try:
            for index,(title,units) in enumerate(pages):
                pg.evaluate('(d)=>selectPage(d)',dict(title=title,units=units,page=index,total=len(pages)))
                for frame in range(60) if film else [26]:
                    pg.evaluate('(t)=>window.frame(t)',frame/60)
                    if frame==26:pg.screenshot(path=str(out/f'sample-{index}.png'))
                    if film:encoder.stdin.write(pg.screenshot(type='png'))
                print(title,flush=True)
        finally:
            if film:
                encoder.stdin.close()
                assert encoder.wait()==0
        assert not errors,errors
        b.close()
finally:
    server.shutdown()
    preview.unlink(missing_ok=True)
