// One release for the existing PWA, authenticated lobby, Unity and both friendly seats.
// Always start with the verified game packages. Repeated assembly must be byte stable.
import {readFileSync as read,writeFileSync as write,rmSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {attachRemote} from './remote.mjs';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]),generator=resolve(process.argv[3]);
const get=file=>read(join(root,file),'utf8'),put=(file,body)=>write(join(root,file),body);
const src=file=>read(new URL(file,import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value).digest('hex');
const json=file=>JSON.parse(get(file));
const manifest=json('assets/identity/beta/manifest.webmanifest');
assert.equal(manifest.id,'../../../?app=corium-beta');
assert.equal(manifest.start_url,'../../../');
const web=json('three-build.json'),beta=json('beta-build.json'),u=json('unity-beta/revision.json');
assert.equal(web.source,beta.source);
assert.match(web.source,/^[a-f0-9]{40}$/);
assert.match(u.source,/^[a-f0-9]{40}$/);
assert.match(u.version,/^2\.\d{3}$/);
assert(Number.isSafeInteger(u.run)&&u.run>0);
assert.deepEqual([web.corps.board,web.corps.mines,web.corps.roles],[10,3,7]);
const rel='r-'+u.source+'-'+u.run;
const current=get('index.html');
const renew=current.includes('data-beta-pages');
const archive='base-shell.txt';
if(renew) put(archive,current);
const base=get(archive);
assert(base.includes('data-beta-pages')&&base.includes('beta-portal.js'));
const raw=get('unity-beta/index.html');
if(!raw.includes('data-unified-boot'))put('unity-beta/boot.txt',raw);
const rawUnity=get('unity-beta/boot.txt');
assert(rawUnity.includes(rel+'/CoriumGame.js'));
const capable=rawUnity.includes('<meta name="corium-online" content="1">');
const version=u.version;
const engine=hash(get('campaign-study.js'));
const {generate}=await import(pathToFileURL(join(generator,'generate.mjs')));
const tmp=join(root,'unity-beta/staged-rules.js');
await generate(join(root,'campaign-study.js'),tmp);
const rules=read(tmp,'utf8');
if(process.env.CORIUM_JS)copyFileSync(tmp,process.env.CORIUM_JS);
rmSync(tmp);
const adapted=attachRemote(rules);
const ctx={};
runInNewContext(adapted,ctx,{timeout:8000,contextCodeGeneration:{strings:false,wasm:false}});
assert.equal(JSON.parse(ctx.CoriumGame.Lobby()).units.length,80);
assert.equal(typeof ctx.CoriumGame.BindRemote,'function');
for(let stage=1;stage<=20;stage++){
  const s=JSON.parse(ctx.CoriumGame.Start(JSON.stringify({stage})));
  assert.equal(s.mines.length,3);assert.equal(s.houses.length,2);assert.equal(s.actors.length,2);
  assert.equal(s.stage,stage);
}
const id=hash([u.source,u.run,web.source,engine,hash(adapted),...['root.html','host.js','boot.js','assemble.mjs'].map(src)].join('|')).slice(0,18);
const build=body=>body.replaceAll('__VERSION__',version).replaceAll('__BUILD__',id);
const prefetch=[...rawUnity.matchAll(/(?:codeUrl|dataUrl):'([^']+)'/g)].map(m=>'./unity-beta/'+m[1]);
assert.equal(prefetch.length,2);
assert(prefetch.every(v=>v.startsWith('./unity-beta/'+rel+'/Build/')));
const change=(s,needle,repl)=>{
  assert.equal(s.split(needle).length,2,'Unexpected delivery anchor '+needle.slice(0,60));
  return s.replace(needle,()=>repl);
};
const clean=rawUnity.replace(/src="r-[\da-f]{40}-\d+\/CoriumGame\.js[^"]*"/,'src="battle.js?rev='+id+'"');
assert.notEqual(clean,rawUnity);
let boot=change(clean,'<script>\nconst statusLine=', '<script data-unified-boot>\n'+src('boot.js')+'\n</script>\n<script>\nconst statusLine=');
boot=change(boot,".then(()=>document.querySelector('main').remove())",".then(instance=>{window.CoriumQuit=()=>instance.Quit();document.querySelector('main').remove()})");
put('unity-beta/battle.js',adapted);
put('unity-beta/index.html',boot);
const init='<script>history.replaceState(history.state,"","./"+location.search+location.hash)</script>';
let command=base.replace('<head>','<head>'+init).replace(/v[12]\.\d{3} · BETA/,'v'+version+' · BETA')
  .replace(/\| v[12]\.\d{3}<\/title>/,'| v'+version+'</title>')
  .replace(/beta-portal.js\?v=[^"]+/,'beta-portal.js?v='+version+'&rev='+id)
  .replace(/battle-v15.js\?[^"]+/, 'battle-v15.js?rev='+id)
  .replace(/<\/body>/,'<script src="./online.js?rev='+id+'"></script></body>');
if(renew){
  const portal=get('beta-portal.js');
  assert(portal.includes('wss://corium-friends.onrender.com/play')&&portal.includes('FriendField.receive(next,silent)'));
  put('beta-portal.js',change(portal,"const build='"+web.version+"',endpoint=","const build='"+version+"',endpoint="));
  const loop=get('territos/battle-v15.js');
  put('territos/battle-v15.js',change(loop,'  requestAnimationFrame(frame);','  requestAnimationFrame(frame);\n  if(document.documentElement.dataset.onlineUnity){last=now;return}'));
}
assert(get('beta-portal.js').includes("const build='"+version+"',endpoint="));
put('online.js',build(src('host.js')).replaceAll('__CAPABLE__',capable?'yes':'no').replace('__PREFETCH__',JSON.stringify(prefetch)));
put('command.html',command);
put('index.html',build(src('root.html')));
put('sw.js',get('sw.js').replace('fetch(event.request).catch','fetch(event.request,{cache:"no-cache"}).catch'));
const record={version,release:id,renderer:'unity',unity:u.source,run:u.run,web:web.source,engine,friend:{engine,protocol:1,renderer:capable?'unity':'three'},corps:web.corps};
put('three-build.json',JSON.stringify({...web,webVersion:web.webVersion??web.version,version,release:id,engine,unity:u.source},null,2)+'\n');
put('beta-build.json',JSON.stringify({...beta,version,release:id,engine,unity:u.source})+'\n');
put('release.json',JSON.stringify(record,null,2)+'\n');
console.log('CORIUM',version,id,'Unity',u.source,'friends',record.friend.renderer,engine);
