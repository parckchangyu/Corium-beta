import {createReadStream,readFileSync,realpathSync,statSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PIN} from './player-transform.mjs';
const ROOT=fileURLToPath(new URL('../online-player-build/',import.meta.url));
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIME={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.wav':'audio/wav','.mp3':'audio/mpeg','.m4a':'audio/mp4','.glb':'model/gltf-binary','.bytes':'application/octet-stream','.txt':'text/plain; charset=utf-8'};
export function playerAvailable(root=ROOT){try{const b=JSON.parse(readFileSync(path.join(root,'online-build.json'),'utf8'));return b.source===PIN.source&&b.pages===PIN.pages&&b.balance===PIN.balance&&existsSync(path.join(root,'index.html'))}catch{return false}}
export function assetPath(pathname,root=ROOT){
 if(!/^\/game\/(assets|territos)\/[a-zA-Z0-9_./-]+$/.test(pathname))return null;
 const parts=pathname.slice('/game/'.length).split('/');
 if(parts.some(x=>!x||x==='.'||x==='..'||x.startsWith('.')))return null;
 let canonicalRoot;try{canonicalRoot=realpathSync(root)}catch{return null}
 const file=path.resolve(canonicalRoot,...parts),ext=path.extname(file);
 if(!Object.hasOwn(MIME,ext)||!file.startsWith(canonicalRoot+path.sep))return null;
 try{const actual=realpathSync(file);if(actual!==file||!statSync(actual).isFile())return null;return {file:actual,type:MIME[ext]}}catch{return null}
}
export function servePlayer(req,res,identity,{root=ROOT}={}){
 if(!['GET','HEAD'].includes(req.method))return false;
 const pathname=req.url.split('?')[0];
 if(pathname!=='/game'&&!pathname.startsWith('/game/'))return false;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'};
 const reply=(status,body,type='text/plain; charset=utf-8',extra={})=>{res.writeHead(status,{...headers,'Content-Type':type,...extra});res.end(req.method==='HEAD'?undefined:body);return true};
 if(pathname==='/game')return reply(308,'','text/plain',{Location:'/game/'});
 if(!playerAvailable(root))return reply(503,'온라인 Three.js 빌드 준비 중');
 if(pathname==='/game/'||pathname==='/game/index.html'){
  if(!identity||!UUID.test(identity.id))return reply(303,'','text/plain',{Location:'/launch'});
  const html=readFileSync(path.join(root,'index.html'),'utf8').replace('__CORIUM_ONLINE_ID__',identity.id);
  return reply(200,html,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'"});
 }
 const asset=assetPath(pathname,root);if(!asset)return reply(404,'Not found');
 const size=statSync(asset.file).size;let from=0,to=size-1,code=200;
 const range=req.headers.range;
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!m||!m[1]&&!m[2]||size===0)return reply(416,'','text/plain',{'Content-Range':'bytes */'+size});
  if(!m[1]){const n=Number(m[2]);if(!Number.isSafeInteger(n)||n<=0)return reply(416,'','text/plain',{'Content-Range':'bytes */'+size});from=Math.max(0,size-n)}
  else{from=Number(m[1]);if(m[2])to=Math.min(size-1,Number(m[2]))}
  if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<0||from>to||from>=size)return reply(416,'','text/plain',{'Content-Range':'bytes */'+size});
  code=206;
 }
 res.writeHead(code,{...headers,'Cache-Control':'public, max-age=300','Content-Type':asset.type,'Content-Length':Math.max(0,to-from+1),'Accept-Ranges':'bytes',...(code===206?{'Content-Range':'bytes '+from+'-'+to+'/'+size}:{})});
 if(req.method==='HEAD'||size===0){res.end();return true}
 const stream=createReadStream(asset.file,{start:from,end:to});stream.on('error',()=>res.destroy());stream.pipe(res);return true;
}
