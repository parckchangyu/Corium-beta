"""Observe the running player over wall time. Store periodic heap and match samples."""
import argparse
import json
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('build',type=Path)
parser.add_argument('output',type=Path)
parser.add_argument('--minutes',type=float,default=30)
a=parser.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=a.build))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-precise-memory-info'])
    p=b.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#homeStart').tap()
    p.evaluate("""()=>{window.soakStart=n=>{stage=n;start({mode:'campaign'});state.ready[0]=true};
      soakStart(1);CORIUM_VIEW.fps=30; window.soakRound=1}""")
    rows=[]
    begin=time.monotonic()
    while True:
        age=time.monotonic()-begin
        sample=p.evaluate("""()=>({elapsed:state.elapsed,round:state.round,phase:state.phase,stage,heap:performance.memory.usedJSHeapSize,
          units:state.captains.length,particles:particles.length,receipts:state.skillCues.length})""")
        rows.append(dict(seconds=round(age,1),**sample))
        a.output.write_text(json.dumps(dict(samples=rows,errors=errors),indent=2)+'\n')
        if age>=a.minutes*60:break
        p.evaluate("""()=>{if(state.phase==='ended'){document.querySelector('#outcomeLayer[open]')?.close();
          soakStart(1+(stage+4)%20)}else if(state.phase==='command')state.ready[0]=true}""")
        time.sleep(min(12,max(.1,a.minutes*60-age)))
    assert not errors,errors
    b.close()
server.shutdown()
