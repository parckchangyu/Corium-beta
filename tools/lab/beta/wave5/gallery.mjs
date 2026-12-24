import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {join} from 'node:path';
const [dir,images,out]=process.argv.slice(2);
if(!dir||!images||!out)throw Error('node gallery.mjs DATA_DIR IMAGE_DIR_OR_DASH OUTPUT_FILE');
const json=(name,fallback)=>{const p=join(dir,name+'.json');if(fallback&&!existsSync(p))return fallback;return JSON.parse(read(p,'utf8'))};
const source=json('units'),skills=json('skills'),centers=json('centers',{}),icons=json('icons',{});
const units=source.map(u=>Object.fromEntries(['id','name','age','concept','weapon','face','look','story','role','hp','attack','defense','speed','cost','range','move','skills'].map(k=>[k,u[k]])));
const F=['U','B','A','M'];
const assets={};
function add(key){
 if(images==='-')return false;
 for(const ext of ['webp','jpg','jpeg','png','JPG','PNG','WEBP','JPEG']){
   const file=join(images,key+'.'+ext);if(!existsSync(file))continue;
   const b=read(file),mime=b[0]===255&&b[1]===216?'jpeg':b.toString('ascii',1,4)==='PNG'?'png':b.toString('ascii',8,12)==='WEBP'?'webp':null;
   if(!mime)throw Error('Invalid image '+file);
   assets[key]='data:image/'+mime+';base64,'+b.toString('base64');return true;
 }
 return false;
}
for(const f of F){
 const ids=Array.from({length:5},(_,i)=>f+(i+21));
 if(ids.some(id=>units.filter(u=>u.id===id).length!==1))throw Error('Expected '+ids.join(', '));
 add(f); add(f+"Field");
 for(const id of ids)add(id);
}
const payload=JSON.stringify({units,skills,icons,centers,assets}).replace(/</g,'\\u003c');
const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c]));
const plain=units.map(u=>'<article><h2>'+esc(u.name)+' · '+esc(u.role)+'</h2><p>'+esc([u.concept,u.weapon,u.face].filter(Boolean).join(' · '))+'</p><p>'+esc(u.story)+'</p></article>').join('');
const html=`<!doctype html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#080e15"><meta name="color-scheme" content="dark">
<title>CORIUM · 엘리트 원화·설정집</title>
<style>
*{box-sizing:border-box}html{--accent:#91ddff;--a:145,221,255;--fg:#eff6fa;--soft:#a8b9c8;--muted:#93a7b8;--line:#a8bfd62c;--mono:ui-monospace,"SFMono-Regular",Consolas,monospace;background:#070c12;color:var(--fg);font:15px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans CJK KR","Malgun Gothic",sans-serif;-webkit-text-size-adjust:100%;font-synthesis:none}
body{margin:0;background:radial-gradient(ellipse 70% 30rem at 20% 0%,rgba(var(--a),.095),transparent),linear-gradient(115deg,#0a131c,#060b11 69%);min-height:100vh;min-height:100dvh;letter-spacing:-.015em}
main{max-width:1530px;padding:max(24px,env(safe-area-inset-top)) max(clamp(20px,4vw,60px),env(safe-area-inset-right)) max(32px,env(safe-area-inset-bottom)) max(clamp(20px,4vw,60px),env(safe-area-inset-left));margin:auto}
button{font:inherit;letter-spacing:inherit;border:none;padding:0;background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
[hidden]{display:none!important}
h1,h2,h3,dl,dt,dd,p{margin:0}svg{width:22px;height:22px;flex-shrink:0}
header,.brand,nav,nav button,.tag,.mode,.swap,.sideTop,.line,.panel h3,.detailTop,.caption,.skill h3,.common,.nameLine,.close{display:flex;align-items:center}
header,.line,.sideTop,.detailTop,.caption{justify-content:space-between}
header{gap:18px}
.brand{font:700 clamp(17px,1.6vw,23px) Arial,sans-serif;letter-spacing:.18em;gap:10px}
.brand svg{width:1.23em;height:1.23em;color:#d9fa99}
h1{font:600 15px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif;color:#d1dce5;letter-spacing:-.02em;border-left:1px solid #496072;padding-left:18px;margin-left:6px}
.vol,.count,.kicker,.uid,.indicator,.serial{font:12px var(--mono);color:var(--soft);letter-spacing:.08em}
.vol{color:#c4d1dd}
nav{gap:clamp(15px,3.4vw,56px);border-bottom:1px solid var(--line);margin-top:19px}
nav button{position:relative;gap:8px;padding:14px 0;color:var(--soft);font-weight:600;white-space:nowrap;font-size:16px}
nav button[aria-pressed=true]{color:var(--accent)}
nav button[aria-pressed=true]:after{content:"";position:absolute;bottom:-1px;left:0;right:0;background:var(--accent);height:2px;box-shadow:0 0 14px rgba(var(--a),.34)}
.count{margin-left:auto;font-size:11px}
.layout{display:grid;grid-template-columns:minmax(0,1.66fr) minmax(366px,1fr);align-items:start;gap:clamp(18px,2.6vw,44px);margin-top:clamp(22px,2.4vw,34px)}
.layout.noart{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);max-width:1260px;margin-left:auto;margin-right:auto}
.line{gap:8px;min-height:38px;margin-bottom:16px}
.tag{gap:10px}.tag svg{width:26px;height:26px;color:var(--accent)}.tag h2{font-size:22px;letter-spacing:-.04em;line-height:1.2}.kicker{color:var(--accent);letter-spacing:.15em;font-size:11px;padding-top:3px}
.mode,.swap{gap:5px}
.mode button,.swap button,.close{border:1px solid var(--line);border-radius:5px;height:35px;min-width:36px;display:grid;place-items:center;font-size:13px;color:var(--soft)}
.mode button{padding:0 12px}.mode button[aria-pressed=true]{color:var(--accent);border-color:rgba(var(--a),.55);background:rgba(var(--a),.08)}.mode button:last-child svg,.swap svg{width:17px;height:17px}
.mode button:last-child{padding:0}
.gallery{position:relative;width:100%;background:#010202;border:1px solid var(--line);border-radius:10px 10px 0 0;overflow:hidden}
.group{display:block;width:100%;height:auto}
.zones{position:absolute;inset:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}
.zones button,.individual,.faceCard{position:relative}
.zones button[aria-pressed=true]:after,.individual[aria-pressed=true]:after,.faceCard[aria-pressed=true]:after{content:'';position:absolute;inset:auto 12% 0;background:var(--accent);height:3px;box-shadow:0 -3px 14px rgba(var(--a),.7)}
.faces,.individuals,.picks{display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}
.individual{width:100%;display:flex;align-items:center;background:black}
.individual img{display:block;width:100%;height:auto;aspect-ratio:2/3;object-fit:contain}
.faceCard{position:relative;aspect-ratio:1/1.2;overflow:hidden;display:block;border-right:1px solid #23313c}
.faceCard:last-child{border:none}.faceCard .crop{position:absolute;inset:0}
.crop{position:relative;overflow:hidden;display:block;background:#010304}
.crop img{position:absolute;display:block;height:auto;max-width:none}
.picks{background:#101a24;border:1px solid var(--line);border-top:none;border-radius:0 0 10px 10px;overflow:hidden}
.picks button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:14px 3px;line-height:1.32;border-right:1px solid var(--line);text-align:center}
.picks button:last-child{border-right:none}.picks button[aria-pressed=true]{background:rgba(var(--a),.105);color:var(--accent)}
.picks b{font-size:clamp(12px,1.07vw,16px);font-weight:650;word-break:keep-all}
.picks small,.profile small{font-size:12px;color:var(--soft);line-height:1.5}
.picks .serial{font-size:11px;letter-spacing:.055em;color:var(--soft)}
.picks button[aria-pressed=true] .serial{color:var(--accent)}
.caption{color:var(--soft);font-size:13px;gap:10px;margin-top:14px}
.caption span:first-child{color:var(--accent);font-weight:600}
.profiles{display:grid;gap:7px}
.profile{display:grid;grid-template-columns:39px minmax(0,1fr) minmax(0,.85fr);align-items:center;text-align:left;gap:13px;border-radius:8px;border:1px solid #809eb323;background:#0d1822a8;padding:15px 17px}
.badge{position:relative;display:grid;place-items:center;gap:3px;color:var(--soft);align-content:center}.badge svg{width:22px;height:22px}
.uid{font-size:11px;color:inherit}
.profile b{font-size:17px;line-height:1.42;letter-spacing:-.03em}
.profile strong{font-size:14px;color:#d4dee6;line-height:1.46;font-weight:550;word-break:keep-all}
.profile .col{display:grid;gap:4px}.profile .end{text-align:right}
.profile[aria-pressed=true]{border-color:rgba(var(--a),.46);background:linear-gradient(110deg,rgba(var(--a),.13),rgba(var(--a),.025));box-shadow:inset 3px 0 var(--accent)}
.profile[aria-pressed=true] .badge,.profile[aria-pressed=true] b{color:var(--accent)}
.panel{width:100%;min-width:0;position:relative;background:linear-gradient(145deg,rgba(var(--a),.07),transparent 55%),#0e1721de;border:1px solid var(--line);border-radius:12px;padding:clamp(20px,2vw,30px);box-shadow:0 12px 35px #02050624;word-break:keep-all;overflow-wrap:anywhere}
.panel:before{content:'';position:absolute;top:-1px;left:24px;width:48px;background:var(--accent);height:2px}
.indicator{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--accent);letter-spacing:.09em}
.indicator span{width:1px;height:12px;background:#7491a155}
.indicator b{font:600 13px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif;letter-spacing:0}
.detailTop{gap:12px}
.nameLine{gap:12px;margin:9px 0 5px;align-items:baseline}
.nameLine h2{font-size:clamp(25px,2.4vw,36px);line-height:1.28;letter-spacing:-.045em}
.age{font-size:14px;color:var(--soft);white-space:nowrap}
.concept{color:var(--accent);font-size:15px;line-height:1.6;font-weight:600;margin-bottom:15px}
.story{color:#e1eaf0;font-size:15px;line-height:1.78;margin-bottom:18px;letter-spacing:-.017em}
.details{display:grid;gap:9px;border-block:1px solid var(--line);padding:16px 0}
.details div{display:grid;grid-template-columns:auto minmax(0,1fr);gap:13px;align-items:baseline}
dt{font-size:12px;color:var(--muted)}.details dt{width:32px}.details dd{color:#d6e3ed;font-size:14px;line-height:1.65}
.details div:first-child dd{font-weight:650;color:var(--fg)}
.details dd em{font-style:normal;color:var(--accent);white-space:nowrap;font-size:13px;margin-left:8px}
.skill{margin-top:17px}.skill h3{font-size:16px;letter-spacing:-.025em;gap:8px}
.skill h3 svg{width:21px;height:21px;color:var(--accent)}
.skill h3 span{margin-left:auto;font-size:12px;font-weight:500;letter-spacing:0;color:var(--accent)}
.skill p{color:#cad8e3;line-height:1.7;font-size:14px;margin-top:7px}
.common{gap:10px;color:#cbd9e3;line-height:1.6;font-size:13px;margin-top:13px}.common small{font-size:12px;color:var(--muted)}
.stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:3px;border-top:1px solid var(--line);margin-top:16px;padding-top:13px}
.stats dt{font-size:11px}.stats dd{font-size:15px;font-weight:650;font-variant-numeric:tabular-nums;margin-top:4px}
.stats div:not(:first-child){text-align:center}
dialog{position:fixed;inset:0;max-width:100vw;max-height:100vh;max-height:100dvh;width:100vw;height:100vh;height:100dvh;color:var(--fg);border:0;background:#05080cfa;margin:0;padding:0;overflow:hidden}
dialog::backdrop{background:black}dialog[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
dialog .line{padding:max(10px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 0 max(14px,env(safe-area-inset-left));margin-bottom:6px}
dialog .line p{font-size:16px;font-weight:600;letter-spacing:-.025em}
#large{display:grid;place-items:center;min-height:0;overflow:hidden}
#large img.single{height:100%;width:100%;max-height:100%;object-fit:contain;min-height:0}
#large .crop{height:100%;max-width:100%;min-height:0}
dialog .swap{justify-content:center;gap:20px;padding:7px 10px max(10px,env(safe-area-inset-bottom))}dialog .swap button{width:52px;height:38px}
dialog .swap p{font:13px var(--mono);color:var(--accent)}
body.expand{overflow:hidden}
@media(hover:hover){button:hover{background:rgba(var(--a),.06);color:var(--accent)}nav button:hover{background:none}.zones button:hover{background:linear-gradient(transparent 85%,rgba(var(--a),.13))}}
@media(min-width:961px){.left{position:sticky;top:18px}}
@media(max-width:1060px){.layout{gap:18px;grid-template-columns:minmax(0,1.45fr) minmax(336px,1fr)}.panel{padding:18px}.profile{padding:14px 10px;gap:9px}.profile b{font-size:16px}.profile strong{font-size:13px}.profile small{font-size:11px}.tag{gap:7px}.tag h2{font-size:19px}.tag .kicker{font-size:10px}.mode button{font-size:12px;padding:0 10px}.details div{gap:8px}}
@media(max-width:960px){main{padding:18px max(18px,env(safe-area-inset-right)) 26px max(18px,env(safe-area-inset-left))}.layout,.layout.noart{grid-template-columns:minmax(0,1fr);max-width:790px;margin:20px auto 0}.picks b{font-size:14px}.picks button{padding:11px 3px}.panel{padding:23px}.line{margin-bottom:11px}.caption{margin-top:10px}.profile{padding:11px 14px;grid-template-columns:36px minmax(0,1fr) minmax(0,1fr)}.profile b{font-size:16px}.profile strong,.profile small{font-size:13px}.profile .col{gap:3px}.stats dd{font-size:16px}.profile strong{font-weight:600}.profile .end small{font-size:12px}.count{display:none}nav{justify-content:space-between;gap:10px}nav button{font-size:15px}nav svg{width:20px}.story{font-size:15px}}
@media(max-height:520px) and (orientation:landscape) and (min-width:680px){
main{padding:12px max(13px,env(safe-area-inset-right)) 16px max(13px,env(safe-area-inset-left))}
header{display:none}nav{margin-top:0;justify-content:flex-start;gap:32px}nav button{padding:5px 0 11px;font-size:14px}
.layout,.layout.noart{grid-template-columns:minmax(0,1.35fr) minmax(280px,1fr);gap:12px;margin:13px 0 0;max-width:none}.layout.noart{grid-template-columns:minmax(0,1fr) minmax(300px,1.12fr)}.left{position:sticky;top:8px}
.profile{padding:8px 9px;gap:8px;grid-template-columns:26px minmax(0,1fr) minmax(0,.95fr)}.profile b{font-size:14px}.profile .col{gap:2px}.profile strong{font-size:12px}.profile small,.profile .end small{font-size:11px}.badge svg{width:18px;height:18px}.uid{font-size:10px}.panel{padding:14px}.tag .kicker,.picks small,.caption{display:none}.line{min-height:31px;margin-bottom:8px}.mode button,.swap button{height:30px;min-width:31px}.picks b{font-size:12px}.picks button{padding:9px 2px}.nameLine h2{font-size:23px}.story,.details dd,.skill p{font-size:13px}.nameLine{margin-top:5px}.concept{font-size:13px;margin-bottom:9px}.story{margin-bottom:12px}.details{padding:12px 0;gap:7px}.stats dd{font-size:14px}
}
@media(max-width:560px){main{padding:max(16px,env(safe-area-inset-top)) 13px max(24px,env(safe-area-inset-bottom))}.brand{gap:7px;font-size:16px}.brand h1{font-size:13px;margin-left:3px;padding-left:11px}.vol{font-size:10px;letter-spacing:.03em}nav{margin-top:13px;gap:5px}nav button{font-size:13px;gap:5px;padding:11px 0}nav button svg{width:16px;height:16px}.layout,.layout.noart{margin-top:15px;gap:15px}.line{margin-bottom:8px;min-height:32px}.tag svg{width:19px;height:19px}.tag h2{font-size:16px}.mode button{height:32px;min-width:32px;padding:0 8px}.mode{gap:4px}.caption{font-size:12px}.caption span:last-child{max-width:62%;text-align:right;word-break:keep-all;line-height:1.45}
.picks b.dynasty{max-width:4.3em}.picks b{font-size:12px;word-break:keep-all;min-height:2.64em;display:flex;align-items:center;justify-content:center;text-wrap:balance}.picks .serial{font-size:10px}.picks small{display:none}.picks button{gap:3px;padding:8px 3px}.panel{padding:17px}.story{font-size:14px;line-height:1.75;margin-bottom:14px}.details{padding:13px 0}.details dd,.skill p{font-size:13px}.stats dd{font-size:14px}.stats dt{font-size:11px}.details dt{width:30px}.nameLine h2{font-size:25px}.nameLine{margin:5px 0 3px}.concept{font-size:14px;margin-bottom:10px}
.profiles{gap:5px}.profile{grid-template-columns:26px minmax(0,1fr) minmax(0,.87fr);padding:8px 10px;gap:9px}.profile b{font-size:14px}.profile strong{font-size:12px;font-weight:550}.profile small,.profile .end small{font-size:11px}.uid{font-size:10px}.badge svg{width:18px;height:18px}.profile .col{gap:2px}}
@media(max-width:380px){main{padding-inline:10px}.brand{font-size:15px}.vol{display:none}nav button{font-size:12px;gap:4px}nav button svg{width:15px}.tag .kicker{display:none}.panel{padding:14px}.profile{gap:7px;padding:8px 7px}.profile b{font-size:13px}.profile strong{font-size:11px}.picks b{font-size:11px}.caption span:last-child{font-size:11px}.nameLine h2{font-size:23px}.stats dd{font-size:13px}}
@media(max-width:440px){.mode button{padding-inline:8px;min-width:28px}.mode{gap:4px}.tag h2{font-size:16px}.vol{display:none}.tag .kicker{display:none}.tag{gap:5px}}
@media(max-width:350px){.mode button{padding-inline:6px}.mode button:last-child{padding:0}.tag svg{display:none}.tag h2{font-size:15px}}
</style></head><body><main>
<header><div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path d="M2 19 16 1l14 18-9 9-3-4 6-6-8-10-8 10 8 13z"/></svg>CORIUM<h1>엘리트 원화·설정집</h1></div><div class="vol">WAVE 05　/　2D · R2</div></header>
<nav aria-label="세력"></nav>
<div class="layout"><section class="left"><div class="line"><div class="tag"></div><div class="mode"></div></div><div id="art"></div><div class="caption"></div></section>
<section class="panel" aria-live="polite" hidden></section></div>
<noscript>${plain}</noscript>
</main>
<dialog aria-label="전신 보기"><div class="line"><p></p><button class="close" aria-label="닫기" autofocus></button></div><div id="large"></div><div class="swap"></div></dialog>
<script type="application/json" id="data">${payload}</script><script>
const {units,skills,icons,assets,centers}=JSON.parse(document.getElementById('data').textContent);
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),el=(tag,className,parent,value)=>{const x=document.createElement(tag);if(className)x.className=className;if(value!=null)x.textContent=value;parent.append(x);return x};
function svg(parent,path){
 const part=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(part.namespaceURI,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))part.setAttribute(k,v);
 p.setAttribute('d',path);part.append(p);parent.append(part);
}
function btn(p,label,fn,icon,pressed){
 const b=el('button','',p);b.setAttribute('aria-label',label);b.onclick=fn;
 if(icon)svg(b,icon);else b.textContent=label;
 if(pressed!=null)b.setAttribute('aria-pressed',pressed);
 return b;
}
const factions={
 U:['연합군','UNION','145,215,255','M3 5l9-3 9 3v9l-9 8-9-8zM7 10l5-3 5 3M7 15l5-3 5 3'],
 B:['블랙코멧','BLACK COMET','255,150,122','M22 2l-4 9 4-2-5 10a8 8 0 1 1-12-10l8-6-2 5zM8 13l4 4m0-4-4 4'],
 A:['아스트라','ASTRA','133,232,180','M12 22V11M12 18l-8-5-2-8m6 10V7M12 18l8-5 2-8m-6 10V7M12 12 9 7l3-5 3 5z'],
 M:['모나크','MONARCH','246,207,137','M2 6l6 5 4-8 4 8 6-5-3 11H5zM6 21h12M12 11v3']
};
const roleIcons={'수호':factions.U[3],'돌격':'M5 4l8 8-8 8m7-16 8 8-8 8','지원':'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z','저격':'M12 4a8 8 0 1 1-.01 0M12 1v6m0 10v6M1 12h6m10 0h6M12 11v2','화력':'M11 2 4 13h6l-1 9 11-13h-7l2-7z','제어':'M8 3 3 9l5 3-5 3 5 6m8-18 5 6-5 3 5 3-5 6M12 6v12'};
const common={C01:'강타',C09:'긴급 회피',C08:'격노',C07:'보호막',C05:'속박',C04:'넉백',C03:'돌진'};
const nav=$('nav'),tag=$('.tag'),mode=$('.mode'),panel=$('.panel'),art=$('#art'),caption=$('.caption'),dialog=$('dialog'),large=$('#large');
let side='U',pos=0,showFaces=false,field=true,list=[],hasArt=false;
const step=n=>select((pos+n+5)%5);
for(const [f,[ko,en,tone,icon]] of Object.entries(factions)){
 const b=btn(nav,ko,()=>{if(f!==side){side=f;pos=0;refresh();}},icon);b.dataset.f=f;b.append(ko);
}
el('span','count',nav,'20 ELITES');
function fieldMode(){return field&&assets[side+"Field"]}
function sheet(){return fieldMode()||assets[side]}
function coord(u,i,single){
 const raw=(fieldMode()&&centers[u.id+"Field"])||centers[u.id]||centers[side]?.[i]||{};
 const c=Array.isArray(raw)?{x:raw[0],y:raw[1],width:raw[2]}:raw;
 return {clip:c.clip,x:c.x??(single?50:i*20+10),y:c.y??22,w:c.width??(single?46:9),span:c.span??20,cx:c.center??(single?50:i*20+10)};
}
function crop(parent,u,i,face){
 const single=!!assets[u.id],c=coord(u,i,single),wrap=el('span','crop',parent),img=el('img','',wrap);
 img.alt=u.name+(face?' 얼굴':' 전신');
 Object.assign(img.style,{left:'50%',top:'50%',width:(10000/(face?c.w:c.span))+'%',transform:'translate(-'+(face?c.x:c.cx)+'%,-'+(face?c.y:50)+'%)'});
 if(!face&&c.clip)wrap.style.clipPath=c.clip;
 if(!face)img.onload=()=>{wrap.style.aspectRatio=img.naturalWidth*c.span/100+'/'+img.naturalHeight};
 img.src=assets[u.id]||sheet();
 return wrap;
}
function selectButton(parent,u,i,cls){
 const b=btn(parent,u.name,()=>{if(i===pos&&hasArt)openLarge();else select(i)});
 b.textContent='';b.dataset.index=i;b.className=cls;return b;
}
function refresh(){
 list=units.filter(u=>u.id[0]===side).sort((x,y)=>x.id.localeCompare(y.id));
 const [ko,en,tone,icon]=factions[side],root=document.documentElement.style;
 root.setProperty('--accent','rgb('+tone+')');root.setProperty('--a',tone);
 for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.f===side);
 tag.replaceChildren();svg(tag,icon);el('h2','',tag,ko);el('span','kicker',tag,en);
 hasArt=!!assets[side]||list.every(u=>assets[u.id]);
 $('.layout').classList.toggle('noart',!hasArt);
 mode.replaceChildren();art.replaceChildren();caption.hidden=!hasArt;
 if(hasArt){
   if(assets[side+'Field']){
      btn(mode,'원화',()=>{field=false;showFaces=false;refresh()},null,!showFaces&&!field);
      btn(mode,'전장',()=>{field=true;showFaces=false;refresh()},null,!showFaces&&field);
    }else btn(mode,'전신',()=>{showFaces=false;refresh()},null,!showFaces);
    btn(mode,side==='M'?'투구':'얼굴',()=>{showFaces=!showFaces;refresh()},null,showFaces);
   btn(mode,'선택한 대원 크게 보기',openLarge,'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M4 4l6 6m4 4 6 6');
   const gallery=el('div','gallery',art);
   if(showFaces){
     const boxes=el('div','faces',gallery);
     list.forEach((u,i)=>crop(selectButton(boxes,u,i,'faceCard'),u,i,true));
   }else if(assets[side]){
     const img=el('img','group',gallery);img.src=sheet();img.alt=ko+' · '+list.map(u=>u.name).join(', ');
     const zones=el('div','zones',gallery);
     list.forEach((u,i)=>selectButton(zones,u,i,''));
   }else{
     const boxes=el('div','individuals',gallery);
     list.forEach((u,i)=>{const img=el('img','',selectButton(boxes,u,i,'individual'));img.src=assets[u.id];img.alt=u.name});
   }
   const picks=el('div','picks',art);
   list.forEach((u,i)=>{
    const b=selectButton(picks,u,i,'');el('span','serial',b,u.id);const text=el('b','',b,u.name);if(side==='M')text.className='dynasty';el('small','',b,u.role);
   });
 }else{
   el('span','serial',mode,'05 ELITES');
   const profiles=el('div','profiles',art);
   list.forEach((u,i)=>{
     const b=selectButton(profiles,u,i,'profile'),badge=el('div','badge',b),left=el('div','col',b),right=el('div','col end',b);
     svg(badge,roleIcons[u.role]||icon);el('i','uid',badge,u.id);
     el('b','',left,u.name);el('small','',left,u.concept||u.role);
     el('strong','',right,u.weapon||u.role);el('small','',right,u.role+' · '+u.range+'칸');
   });
 }
 select(pos);
}
function arrows(parent,center){
 btn(parent,'이전 대원',()=>step(-1),'m15 5-7 7 7 7');
 if(center)el('p','',parent,center);
 btn(parent,'다음 대원',()=>step(1),'m9 5 7 7-7 7');
}
function select(i){
 const was=panel.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
 pos=i;const u=list[i],talent=skills.find(s=>u.skills.includes(s.id));
 for(const b of art.querySelectorAll('[data-index]'))b.setAttribute('aria-pressed',String(b.dataset.index==i));
 caption.replaceChildren();el('span','',caption,u.name+' · '+u.role);el('span','',caption,u.weapon||u.concept);
 panel.hidden=false;panel.replaceChildren();
 const head=el('div','detailTop',panel),ind=el('div','indicator',head,u.id);
 el('span','',ind);el('b','',ind,u.role);arrows(el('div','swap',head));
 const line=el('div','nameLine',panel);el('h2','',line,u.name);
 if(side!=='M'&&u.age!=null)el('span','age',line,u.age+'세');
 if(u.concept)el('p','concept',panel,u.concept);
 el('p','story',panel,u.story);
 const d=el('dl','details',panel);
 for(const [key,value] of [['무기',u.weapon],[(side==='M'?'투구':'인상'),u.face],['장비',u.look]]){
   if(!value)continue;const row=el('div','',d);el('dt','',row,key);const data=el('dd','',row,value);
   if(key==='무기')el('em','',data,'사거리 '+u.range+'칸');
 }
 if(talent){
   const s=el('div','skill',panel),h=el('h3','',s);svg(h,icons[talent.id]||factions[side][3]);h.append(talent.name);
   el('span','',h,talent.automatic?'즉시 자동':'직접 조준');el('p','',s,talent.description);
 }
 const c=el('div','common',panel);el('small','',c,'공통');c.append(u.skills.filter(id=>common[id]).map(id=>common[id]).join(' · '));
 const stats=el('dl','stats',panel);
 for(const [k,v] of [['체력',u.hp],['공격',u.attack],['방어',Math.round(u.defense*100)+'%'],['속도',u.speed],['이동',u.move+'칸'],['출격',u.cost]]){
   const row=el('div','',stats);el('dt','',row,k);el('dd','',row,v);
 }
 if(was)Array.from(panel.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===was)?.focus({preventScroll:true});
 if(dialog.open)updateLarge();
}
function updateLarge(){
 const u=list[pos];large.replaceChildren();
 $('dialog .line p').textContent=u.id+'　'+u.name;
 if(assets[u.id]){const img=el('img','single',large);img.alt=u.name;img.src=assets[u.id]}
 else crop(large,u,pos,false);
 $('dialog .swap p').textContent='0'+(pos+1)+' / 05';
}
function openLarge(){
 if(!hasArt)return;
 updateLarge();document.body.classList.add('expand');dialog.showModal();
}
arrows($('dialog .swap'),'01 / 05');
svg($('.close'),'M5 5l14 14M19 5 5 19');
$('.close').onclick=()=>dialog.close();
dialog.onclose=()=>document.body.classList.remove('expand');
document.addEventListener('keydown',ev=>{
 if(ev.altKey||ev.ctrlKey||ev.metaKey)return;
 if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){ev.preventDefault();step(ev.key==='ArrowLeft'?-1:1)}
});
refresh();
</script></body></html>`;
write(out,html);console.log('Created',out,units.length,'elites',Object.keys(assets).length,'images',Buffer.byteLength(html),'bytes');
