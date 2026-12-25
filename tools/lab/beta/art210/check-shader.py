"""Compile the assembled per-rig material and pixel batch in an isolated browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import sys

assets = Path(sys.argv[1]) / 'assets' / 'three'
code = (assets / 'elite-glb-loader-v1.js').read_text()
life = (assets / 'battle-life.js').read_text()
field = (assets.parent.parent / 'territos' / 'v17' / 'three-renderer.js').read_text()

def part(source, start, end):
    a = source.index(start)
    return source[a:source.index(end, a)]

helpers = part(code, 'function contactLight(', 'function gradeInlay(')
helpers += part(life, 'function shadeCloth(', '\n}') + '\n}\n'
helpers += part(field, 'function scorchedDeck(', 'function drawFinaleCargo(')
shader = part(code, 'const ore={value:new T.Vector4(', 'if(!row.art.trooper)scene.traverse(')
script = """async () => {
  const T=await import('./three.module.min.js');
  const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true});
  const gl=r.getContext(),scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,5,-5,.1,50);
  camera.position.set(0,6,11);camera.lookAt(0,0,0);
  const light=new T.HemisphereLight(0xffffff,0xffffff,2);scene.add(light);
  const id='U01',row={art:{u:{role:'수호'}}},insignia=()=>0x77aadd;
""" + helpers + shader + """
  const test=new T.Mesh(new T.SphereGeometry(1,32,20));scene.add(test);
  const layer=createFinaleCarriers(T),i={fx:new T.Group(),input:{id:'stage'},ships:[],actorsByUnit:new Map()};
  scene.add(i.fx);
  const data={phase:'action',elapsed:1,troops:[],carrierHP:[800,800]};
  const hit={impact:{x:4,y:3,sx:4,sy:5,result:'predicted',loss:40,at:1}};
  function sample(){
    r.render(scene,camera);
    const p=new Uint8Array(4);
    gl.readPixels(canvas.width/2,canvas.height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
    return [...p];
  }
  const results=[];
  for(const [w,h] of [[568,320],[844,390]]){
    r.setSize(w,h);
    for(const M of [T.MeshBasicMaterial,T.MeshStandardMaterial]){
      test.material=owned(new M({color:0x356483}));
      contactLight(contactAxis.value,contactTint.value,hit,1,false);
      const before=sample();
      contactLight(contactAxis.value,contactTint.value,hit,1.01,true);
      const lit=sample();
      contactLight(contactAxis.value,contactTint.value,hit,1.25,true);
      const after=sample();
      if(lit[0]<=before[0]||String(after)!==String(before))throw Error(JSON.stringify({before,lit,after}));
      results.push({w,h,type:test.material.type,before,lit,after});
    }
    for(const stage of [1,6,11,16]){
      layer.update(i,{stage},data,1.04,false);sample();
      if(i.fx.children.length!==1||!i.fx.children[0].visible||r.info.render.calls!==2)throw Error('batch');
    }
    layer.update(i,{stage:1,reduced:true},data,1.04,false);sample();
    if(r.info.render.calls!==1)throw Error('reduced');
  }
  layer.dispose();r.dispose();return results;
}"""
with sync_playwright() as p:
    chromium = os.environ.get('CORIUM_CHROMIUM')
    browser = p.chromium.launch(executable_path=chromium, args=['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'])
    try:
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type=='error' else None)
        def route(req):
            file = req.request.url.split('/')[-1]
            if file in ('three.module.min.js','three.core.min.js'):
                req.fulfill(path=assets / file, content_type='application/javascript')
            elif file=='':
                req.fulfill(body='<canvas></canvas>',content_type='text/html')
            else:
                req.abort()
        page.route('**/*',route)
        page.goto('http://localhost/')
        try:
            print(page.evaluate(script))
        finally:
            assert not errors, errors
    finally:
        browser.close()
