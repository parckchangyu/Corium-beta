import { floorArt } from './art.js';
import { CAPTAINS, MAP, gates } from './config.js';

// Original pixel-art battlefield. The world stays in integer tile coordinates;
// only this projection rotates. Art and hit targets share the same geometry.
const TAU=Math.PI*2, HALF=42, RISE=22;
// Frame the island, ships and landing pads inside the persistent HUD insets.
const VIEW_W=770, VIEW_H=445, VIEW_CX=500, VIEW_CY=261;
const TEAM=[{main:'#43b8d2',light:'#a7edf2',shade:'#235572',dark:'#183647',signal:'#75e5ee'}, {main:'#d56f54',light:'#ffd0a4',shade:'#813e40',dark:'#472b35',signal:'#ff9e7d'}];
const FACTION_PALETTE={
 union:{main:'#5486bd',light:'#b5d5ed',shade:'#2d506c',dark:'#1c3044',signal:'#80dceb'},
 blackcomet:{main:'#a85348',light:'#e2b79a',shade:'#593c39',dark:'#30282c',signal:'#f78c71'},
 astra:{main:'#607d58',light:'#c6cea1',shade:'#46583a',dark:'#2d3c2c',signal:'#a8ecc2'},
};
const capById=new Map(CAPTAINS.map((c,i)=>[c.id,{...c,index:i}]));
const seed=(n)=>{n=Math.imul(n^0x45d9f3b,0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);
const eq=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;

function poly(c,pts,fill,stroke=null,width=1){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(Math.round(p.x),Math.round(p.y)):c.moveTo(Math.round(p.x),Math.round(p.y)));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function line(c,pts,color,width=1){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(Math.round(p.x),Math.round(p.y)):c.moveTo(Math.round(p.x),Math.round(p.y)));c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function pointIn(p,vs){let ok=false;for(let i=0,j=vs.length-1;i<vs.length;j=i++){const a=vs[i],b=vs[j];if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))ok=!ok}return ok}
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function ellipse(c,x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,TAU);c.fill()}
function text(c,s,x,y,size,col,weight=600,align='center'){c.fillStyle=col;c.font=`${weight} ${size}px Pretendard, sans-serif`;c.textAlign=align;c.textBaseline='middle';c.fillText(s,Math.round(x),Math.round(y))}
function canvas(w,h){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;return [cv,ctx]}

const spriteCache=new Map(), portraitCache=new Map();
function spriteCaptain(captainId,team=0){
 const cfg=capById.get(captainId)||{index:0};const id=`${captainId}:${team}`;if(spriteCache.has(id))return spriteCache.get(id);
 const [im,c]=canvas(64,72),T=FACTION_PALETTE[cfg.faction]||TEAM[team];const type=cfg.portraitIndex??cfg.index%10;
 const dark='#13232d',steel='#647883',lit='#c1cfc6',joint='#253e49',rubber='#121c24';
 const R=(x,y,w,h,co)=>rect(c,x,y,w,h,co);
 const P=(a,col,edge=dark)=>poly(c,a.map(([x,y])=>({x,y})),col,edge,1);
 // Distinct silhouettes: shielded bulwark, assault rifle, recon harness,
 // long-barrel marksman, sentry, skirmisher, ranger, breacher, artillery, blade.
 const heavy=[0,4,7,8].includes(type),sniper=[3,6].includes(type),light=[2,5,9].includes(type);
 const torsoW=heavy?24:light?16:20,tx=32-torsoW/2;
 // Rear backpack and antennae.
 R(31,19,14,21,dark);R(34,20,10,15,joint);R(36,22,7,4,steel);R(36,29,7,1,dark);
 if(light){R(38,8,2,13,dark);R(39,7,1,10,lit);R(41,5,2,3,T.signal)}
 if(heavy){R(22,14,21,7,dark);R(24,15,16,4,steel);R(26,16,4,2,T.light)}
 // Hip and articulated legs, staggered three-quarter stance.
 R(23,42,18,10,dark);R(25,43,14,5,joint);R(29,45,6,3,steel);
 P([[21,47],[29,49],[28,61],[17,61],[18,55]],rubber);
 P([[35,47],[44,45],[46,58],[35,62],[33,57]],rubber);
 R(20,49,7,5,steel);R(35,48,8,6,steel);
 R(20,55,6,8,T.shade);R(37,55,7,7,T.shade);
 R(21,55,3,2,T.light);R(37,55,4,2,T.main);
 P([[16,60],[25,60],[29,64],[27,67],[13,67],[13,64]],dark);
 P([[35,61],[45,58],[50,62],[48,65],[35,68],[32,66]],dark);
 R(14,63,12,3,steel);R(15,63,7,1,lit);R(36,63,10,3,T.shade);R(37,62,7,1,T.main);
 // Armor chest, bevel planes and panel seams.
 P([[tx,25],[tx+9,19],[tx+torsoW+3,24],[tx+torsoW,40],[32,47],[tx-1,39]],dark);
 P([[tx+1,26],[tx+9,21],[tx+torsoW+1,25],[32,31]],T.light);
 P([[tx+1,27],[31,32],[31,44],[tx+1,38]],T.main);
 P([[32,32],[tx+torsoW,26],[tx+torsoW-1,39],[32,44]],T.shade);
 R(tx+4,30,6,2,lit);R(tx+4,33,5,6,T.shade);R(tx+5,34,2,3,T.light);
 R(28,39,3,3,'#efbf6f');R(33,35,6,1,dark);R(34,38,4,1,dark);
 R(24,24,10,2,steel);R(30,24,4,2,'#e5ebe0');
 // Neck and helmet.
 R(26,15,13,9,dark);P([[25,10],[31,7],[39,11],[40,20],[31,23],[25,19]],dark);
 P([[26,11],[31,9],[38,12],[31,15]],T.light);P([[26,13],[31,16],[31,20],[26,18]],steel);
 P([[32,15],[38,12],[39,18],[32,21]],T.shade);R(28,15,3,3,T.signal);R(32,16,5,2,T.signal);R(33,16,4,1,'#effffe');
 R(25,13,2,5,T.shade);R(39,13,2,5,dark);R(38,20,3,3,steel);
 // Left pauldrons and arms.
 const shoulder=heavy?12:8;
 P([[tx-shoulder+2,23],[tx-2,20],[tx+3,25],[tx+1,35],[tx-shoulder+1,31]],dark);
 P([[tx-shoulder+3,24],[tx-2,22],[tx+1,25],[tx-4,28]],T.light);
 P([[tx-shoulder+2,26],[tx-4,29],[tx-4,34],[tx-shoulder+2,31]],T.main);
 R(tx-8,33,7,10,joint);R(tx-8,36,6,5,steel);R(tx-7,42,7,5,dark);R(tx-6,42,4,3,T.shade);
 // Right pauldrons.
 P([[43,23],[49,20],[55,25],[53,34],[44,35]],dark);
 P([[44,24],[49,22],[53,25],[48,28]],T.light);P([[49,29],[54,26],[52,32],[48,34]],T.shade);
 R(46,33,6,10,joint);R(46,35,7,5,T.main);R(46,41,7,5,dark);
 if(type===0||type===4){
  // Heavy riot shield, large read at a glance.
  P([[4,32],[13,28],[24,33],[23,53],[14,59],[4,53]],dark);
  P([[6,33],[13,31],[21,35],[20,50],[14,55],[6,51]],T.main);
  P([[14,32],[21,35],[20,50],[14,54]],T.shade);R(8,35,11,2,T.light);R(9,40,8,2,'#183942');R(10,46,7,5,steel);
  R(49,36,12,7,dark);R(50,36,10,2,steel);R(57,37,5,3,T.shade);R(60,38,3,2,'#f4cf83');
 }else if(sniper){
  P([[30,38],[34,35],[56,38],[61,42],[59,47],[33,43]],dark);
  R(36,38,19,3,steel);R(40,37,14,1,lit);R(52,40,12,3,joint);R(60,39,4,5,T.shade);
  R(40,33,9,3,dark);R(42,32,5,2,T.signal);R(32,43,4,8,dark);R(33,44,2,4,T.main);
  if(type===3){P([[19,28],[25,38],[21,52],[11,51],[15,34]],'#59747c');R(15,45,4,4,'#87958c')}
 }else if(type===9){
  P([[43,42],[46,39],[59,53],[61,65],[54,61]],dark);P([[46,42],[48,42],[58,57],[59,62],[56,59]],'#c5f1dd');
  R(12,39,5,14,dark);R(13,40,2,12,T.signal);
 }else if(type===8){
  P([[36,14],[43,8],[55,13],[56,22],[48,25],[37,21]],dark);P([[39,14],[43,11],[53,15],[49,19]],steel);R(44,8,14,4,dark);R(45,8,12,2,lit);
  R(49,36,10,8,dark);R(50,36,8,3,T.main);R(57,35,3,9,steel);
 }else if(type===7){
  R(43,35,18,11,dark);R(45,36,14,5,steel);R(46,36,11,2,lit);R(57,40,7,4,joint);
  R(7,22,4,15,'#c69351');R(8,22,2,10,'#e8c77e');
 }else{
  P([[30,38],[36,34],[55,37],[59,41],[56,45],[36,43]],dark);
  R(35,37,17,3,steel);R(38,36,10,1,lit);R(53,39,10,3,dark);R(60,39,3,2,T.shade);
  R(41,42,4,7,dark);R(42,43,2,4,T.main);R(34,39,4,2,'#d0a255');
 }
 // Individual regimental equipment above shared articulated armor.
 const brass='#cbb68b', patina='#607773';
 if(type===0){for(let n=0;n<3;n++){R(8+n*3,46-n*2,3,4,brass);R(9+n*3,47-n*2,1,2,'#e8d9ad')}R(9,52,9,2,dark)}
 if(type===1){for(let n=0;n<5;n++){R(22+n*2,28+n*2,3,4,dark);R(23+n*2,28+n*2,1,3,brass)}}
 if(type===2){P([[14,26],[7,16],[9,11],[21,24]],patina);R(8,12,2,7,T.signal);R(36,9,6,3,brass)}
 if(type===3){P([[17,24],[23,18],[29,23],[23,39],[12,48],[14,31]],patina);R(16,30,4,2,brass);R(13,41,4,2,steel)}
 if(type===4){R(13,7,2,24,brass);P([[15,7],[26,8],[23,13],[15,14]],T.shade);R(16,9,5,2,brass)}
 if(type===5){P([[20,20],[28,16],[36,21],[27,29],[24,25],[20,30],[16,25],[13,27]],'#a59f88');R(21,21,6,2,'#e1d8b6')}
 if(type===6){P([[11,29],[7,22],[16,15],[24,19],[18,24]],steel);R(12,20,7,2,T.signal);R(44,32,8,2,brass)}
 if(type===7){for(let i=0;i<3;i++){R(9+i*3,13+i,4,12,dark);R(10+i*3,14+i,2,4,brass)}}
 if(type===8){for(let n=0;n<3;n++){R(8+n*4,17,4,9,dark);R(8+n*4,17,3,3,brass)}R(47,13,7,2,T.signal)}
 if(type===9){P([[17,24],[21,18],[29,22],[25,36],[14,45],[18,35],[11,39]],'#566e78');R(15,37,3,1,T.light)}
 for(const [xx,yy] of [[20,54],[37,55],[27,43]]){R(xx,yy,5,2,rubber);R(xx+1,yy,2,1,lit)}
 // Unique painted insignia / tiny exposed fasteners.
 [[24,27],[36,26],[23,39],[38,39]].forEach(([x,y])=>R(x,y,1,1,'#d7e5dd'));
 R(17,26,2,3,type%2?'#efe7c1':'#f6bb67');
 // Faction silhouettes remain readable on the small battlefield.
 if(cfg.faction==='blackcomet'){
  P([[13,22],[18,20],[20,33],[14,30],[11,34]],'#8a3d37');
  R(34,12,7,3,'#9b4540');R(25,33,7,2,'#bf9b76');R(26,34,2,2,'#51423b');
  line(c,[{x:40,y:22},{x:45,y:27},{x:43,y:34}], '#bc8766',2);
 }
 if(cfg.faction==='astra'){
  P([[23,16],[17,12],[22,21],[27,23]],'#b4ae83');P([[39,15],[45,12],[41,22],[37,23]],'#d2c9a2');
  R(27,13,11,10,'#b3ad89');R(29,16,3,2,T.signal);R(35,16,3,2,T.signal);R(31,21,5,2,'#544e37');
  for(const side of [-1,1]){
   const x=32+side*6;
   line(c,[{x,y:13},{x:x+side*3,y:7},{x:x+side*4,y:1}], '#c6b688',2);
   line(c,[{x:x+side*2,y:8},{x:x+side*7,y:6},{x:x+side*8,y:3}], '#b8ad7f',2);
  }
  P([[17,23],[24,25],[25,35],[16,32]],'#636445');R(17,26,2,6,'#b1a779');
  R(35,29,7,3,'#856a45');R(38,30,2,7,T.signal);R(45,38,9,2,'#9c8454');
 }
 spriteCache.set(id,im);return im;
}
function spriteTrooper(team=0,frame=0,carry=false,variant=0,faction=null){const id=`t${team}:${frame%2}:${carry}:${variant}:${faction}`;if(spriteCache.has(id))return spriteCache.get(id);const [im,c]=canvas(20,25),T=FACTION_PALETTE[faction]||TEAM[team];
 rect(c,5,15,4,7,'#172a34');rect(c,11,15,4,7,'#172a34');rect(c,4,21+(frame%2),6,2,'#556c75');rect(c,11,21-(frame%2),6,2,T.shade);
 rect(c,4,8,12,9,'#132b37');rect(c,5,9,7,6,T.main);rect(c,12,10,3,6,T.shade);rect(c,5,8,7,2,T.light);rect(c,6,4,9,6,'#263d48');rect(c,7,3,7,3,T.light);rect(c,8,7,6,2,T.signal);
 rect(c,2,10,3,7,T.shade);rect(c,15,12,5,3,'#152a33');rect(c,16,12,4,1,'#b3c6c8');
 const accent=['#c4b588','#789da1','#c78761','#779588','#a69caf','#8b9daf'][variant];
 rect(c,5,15,9,2,'#36454a');rect(c,8,15,2,2,'#d2be94');rect(c,6,11,2,3,accent);
 if(variant===0||variant===4){rect(c,3,2,1,8,'#748a83');rect(c,2,1,2,2,T.signal)}
 if(variant===1||variant===5){rect(c,5,4,11,2,'#94a69c');rect(c,13,6,3,3,accent)}
 if(variant===2){rect(c,8,2,4,4,accent);rect(c,14,9,4,4,'#7d6d57')}
 if(variant===3){rect(c,2,8,3,9,'#5c6c68');rect(c,1,9,4,2,accent)}
 if(faction==='astra'){line(c,[{x:7,y:5},{x:5,y:1},{x:3,y:0}],'#b9b285',1);line(c,[{x:13,y:5},{x:15,y:1},{x:17,y:0}],'#b9b285',1);rect(c,6,11,8,2,'#8a7852')}
 if(faction==='blackcomet'){rect(c,6,3,9,2,'#ab5549');rect(c,3,4,4,2,'#764239')}
 if(carry){rect(c,0,9,4,7,'#504677');rect(c,1,8,3,4,'#b8a0ef');rect(c,2,7,1,3,'#ede0ff')}
 spriteCache.set(id,im);return im}

const portraitAtlases=new Map();
function loadPortraitAtlas(faction='union'){
 if(portraitAtlases.has(faction)||typeof Image==='undefined')return portraitAtlases.get(faction);
 const atlas=new Image();portraitAtlases.set(faction,atlas);
 atlas.onload=()=>{portraitCache.clear();if(typeof window!=='undefined')window.dispatchEvent(new Event('corium-portraits-ready'))};
 const file=faction==='union'?'captain-portraits-v11.png':`${faction}-portraits-v13.png`;
 atlas.src=new URL(`./assets/${file}`,import.meta.url).href;return atlas;
}
export function captainPortrait(captainId,team=0){
 const cfg=capById.get(captainId),faction=cfg?.faction||'union',atlas=loadPortraitAtlas(faction);
 const k=`${captainId}:${team}`;if(portraitCache.has(k))return portraitCache.get(k);
 const [im,c]=canvas(224,224),T=FACTION_PALETTE[faction]||TEAM[team];c.scale(2,2);
 rect(c,0,0,112,112,'#172b35');for(let y=0;y<112;y+=4)rect(c,0,y,112,1,'#1b3440');
 poly(c,[{x:0,y:80},{x:112,y:6},{x:112,y:112},{x:0,y:112}],T.dark);
 c.imageSmoothingEnabled=false;c.drawImage(spriteCaptain(captainId,team),7,3,52,46,-8,-9,137,124);
 if(atlas?.naturalWidth&&cfg){
  const ix=cfg.portraitIndex??cfg.index%10,w=atlas.naturalWidth/5,h=atlas.naturalHeight/2;
  c.drawImage(atlas,(ix%5)*w,Math.floor(ix/5)*h,w,h,0,0,112,112);
 }
 rect(c,0,108,112,4,T.main);rect(c,4,4,17,2,T.light);rect(c,4,4,2,17,T.light);
 const url=im.toDataURL('image/png');portraitCache.set(k,url);return url;
}

// Public UI helper: portraits use the same original sprite as field units.
export const portrait=captainPortrait;

export class Battlefield{
 constructor(canvasElement){
  this.canvas=canvasElement;this.ctx=this.canvas.getContext('2d',{alpha:false});
  this.now=0;this.angle=0;this.state=null;this.ui={};this.hits=[];this.hover=null;
  this.zoom=1;this.panX=0;this.panY=0;this.insets={top:0,bottom:0,left:0,right:0};this.pulses=[];
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(this.canvas);this.resize();
 }
 resize(){const b=this.canvas.getBoundingClientRect();this.width=Math.max(1,b.width);this.height=Math.max(1,b.height);this.dpr=Math.min(window.devicePixelRatio||1,2);this.canvas.width=Math.round(this.width*this.dpr);this.canvas.height=Math.round(this.height*this.dpr);this.ctx.imageSmoothingEnabled=false;this.layout()}
 layout(){const i=this.insets,w=Math.max(1,this.width-i.left-i.right),h=Math.max(1,this.height-i.top-i.bottom);
  this.scale=Math.min(w/VIEW_W,h/VIEW_H)*this.zoom;
  const limitX=w*.29+Math.max(0,VIEW_W*this.scale-w)/2,limitY=h*.29+Math.max(0,VIEW_H*this.scale-h)/2;
  this.panX=clamp(this.panX,-limitX,limitX);this.panY=clamp(this.panY,-limitY,limitY);
  this.ox=i.left+w/2+this.panX-VIEW_CX*this.scale;this.oy=i.top+h/2+this.panY-VIEW_CY*this.scale;
 }
 setInsets(i){for(const k of ['left','top','right','bottom'])this.insets[k]=Math.max(0,Number(i?.[k])||0);this.layout()}
 panBy(dx,dy){this.panX+=dx;this.panY+=dy;this.layout()}
 zoomAt(factor,clientX,clientY){if(!(factor>0))return;const r=this.canvas.getBoundingClientRect(),x=(clientX??r.left+this.width/2)-r.left,y=(clientY??r.top+this.height/2)-r.top;
  const next=clamp(this.zoom*factor,.65,2.8),ratio=next/this.zoom;
  this.panX+=(x-this.ox-VIEW_CX*this.scale)*(1-ratio);this.panY+=(y-this.oy-VIEW_CY*this.scale)*(1-ratio);this.zoom=next;this.layout();
 }
 resetView(){this.zoom=1;this.panX=0;this.panY=0;this.layout()}
 getView(){return {zoom:this.zoom,panX:this.panX,panY:this.panY}}
 screenPoint(x,y,z=0){const p=this.world(x,y,z),r=this.canvas.getBoundingClientRect();return {x:r.left+this.ox+p.x*this.scale,y:r.top+this.oy+p.y*this.scale}}
 setHover(hit){this.hover=hit}
 pulseAt(x,y,kind='command'){this.pulses.push({x,y,kind,t:this.now});if(this.pulses.length>8)this.pulses.shift()}
 destroy(){this.ro.disconnect()}
 pick(clientX,clientY){const b=this.canvas.getBoundingClientRect(),p={x:(clientX-b.left-this.ox)/this.scale,y:(clientY-b.top-this.oy)/this.scale};
  // A deployment click always addresses its highlighted ground gate. The
  // hovering ship's upper bridge can overlap it in the isometric projection.
  if(this.ui.deployId&&this.state&&!this.state.players[0].transit){for(const g of gates(this.state.players[0].site))if(pointIn(p,this.tile(g.x,g.y)))return {kind:'tile',x:g.x,y:g.y}}
  if(this.ui.guardMode){for(const entry of this.hits)if(entry.hit.kind==='tile'&&pointIn(p,entry.poly))return entry.hit}
  let ghost=null;
  for(let i=this.hits.length-1;i>=0;i--){const entry=this.hits[i];if(!pointIn(p,entry.poly))continue;
   if(entry.preview){ghost??=entry.hit;continue}
   if(entry.hit.kind==='captain')return entry.hit;
   return ghost||entry.hit;
  }
  return ghost||{kind:'empty'}}
 world(x,y,z=0){const a=x-3.5,b=y-3.5,co=Math.cos(this.angle),si=Math.sin(this.angle),u=a*co-b*si,v=a*si+b*co;return {x:500+(u-v)*HALF,y:286+(u+v)*RISE-z}}
 tile(x,y,inset=0,z=0){const r=.5-inset;return [[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(([a,b])=>this.world(a,b,z))}
 currentAngle(state){const p=state.players[0];if(!p)return 0;if(p.transit){const tr=p.transit,delta=((tr.to-tr.from+6)%4)-2;return (tr.from+delta*ease(1-tr.remaining/(tr.total||5)))*Math.PI/2}return p.site*Math.PI/2}
 sitePose(site){const a=Math.PI/2-site*Math.PI/2;return {x:3.5+Math.cos(a)*4.57,y:3.5+Math.sin(a)*4.57,nx:Math.cos(a),ny:Math.sin(a),tx:Math.sin(a),ty:-Math.cos(a)}}
 carrierPose(p){let site=p.site;if(p.transit){const tr=p.transit,d=((tr.to-tr.from+6)%4)-2;site=tr.from+d*ease(1-tr.remaining/(tr.total||5))}const pose=this.sitePose(site);return {...pose,x:pose.x+pose.nx*.38,y:pose.y+pose.ny*.38}}
 local(p,u,v,z=0){return this.world(p.x+u*p.tx+v*p.nx,p.y+u*p.ty+v*p.ny,z)}
 localPoly(p,coords,z=0){return coords.map(([u,v])=>this.local(p,u,v,z))}
 addHit(poly,hit,preview=false){this.hits.push({poly,hit,preview})}
 render(state,ui={},nowSeconds=0){
  this.captureDepartures(state);this.state=state;this.ui=ui;this.now=nowSeconds;
  if(this.lastTick!==state.elapsed||this.clockPaused!==state.paused){this.lastTick=state.elapsed;this.tickSeen=nowSeconds;this.clockPaused=state.paused}
  this.visualTime=state.elapsed+(state.paused||state.phase==='ended'||state.phase==='ready'?0:clamp(nowSeconds-this.tickSeen,0,.05));
  this.angle=this.currentAngle(state);this.hits=[];
  const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,this.width,this.height);c.fillStyle='#0c2633';c.fillRect(0,0,this.width,this.height);c.translate(this.ox,this.oy);c.scale(this.scale,this.scale);c.imageSmoothingEnabled=false;
  this.ocean();
  const tiles=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++)tiles.push({x,y,p:this.world(x,y)});tiles.sort((a,b)=>a.p.y-b.p.y);
  this.coast();
  if(this.terrainAngle!==this.angle){
   const [layer,paint]=this.terrainLayer||canvas(1000,570);paint.clearRect(0,0,1000,570);
   this.ctx=paint;for(const t of tiles)this.ground(t.x,t.y);this.ctx=c;
   this.terrainLayer=[layer,paint];this.terrainAngle=this.angle;
  }else for(const t of tiles)this.addHit(this.tile(t.x,t.y),{kind:'tile',x:t.x,y:t.y});
  c.drawImage(this.terrainLayer[0],0,0);
  for(let s=0;s<4;s++)this.pad(s);
  this.overlays();
  // Draw scenery and units in one depth list so tall pixels can hide behind rocks.
  const objects=[];for(const m of MAP.mines)objects.push({kind:'mine',data:m,p:this.world(m.x,m.y)});for(const o of MAP.obstacles)objects.push({kind:'obstacle',data:o,p:this.world(o.x,o.y)});

  this.recent=new Map();
  for(const ev of state.events||[])if(state.elapsed-ev.t<Math.max(2,ev.duration||0))this.recent.set(ev.type+':'+ev.unitId,ev);
  this.duels=this.engagements();
  for(const u of state.units){if(u.x<0||u.hp<=0)continue;
   const pos=this.motion(u),p=this.world(pos.x,pos.y,pos.z);
   let off={x:0,y:0};if(u.kind==='trooper'){const slot=Number(String(u.id).replace(/\D/g,''))%3;off=[{x:-10,y:-3},{x:10,y:1},{x:-1,y:6}][slot]||off}const dodge=this.duels.find(d=>d.defender.id===u.id);
   if(dodge){off.x+=dodge.side*dodge.dodge*11;off.y+=dodge.dodge*3}
   this.lastPositions.set(u.id,{...pos,ox:off.x,oy:off.y});objects.push({kind:'unit',data:u,p:{x:p.x+off.x,y:p.y+off.y},depth:p.y+off.y});
  }
  for(let team=0;team<2;team++){const pose=this.carrierPose(state.players[team]),p=this.world(pose.x,pose.y);objects.push({kind:'carrier',data:{team,pose},p,depth:p.y})}
  objects.sort((a,b)=>(a.depth??a.p.y)-(b.depth??b.p.y));
  for(const obj of objects){if(obj.kind==='mine')this.mine(obj.data,obj.p);else if(obj.kind==='obstacle')this.obstacle(obj.data,obj.p);else if(obj.kind==='unit')this.unit(obj.data,obj.p);else this.carrier(obj.data.team,obj.data.pose)}
  this.plans();this.effects();
  c.setTransform(this.dpr,0,0,this.dpr,0,0);
 }
 ocean(){const c=this.ctx;const g=c.createRadialGradient(500,280,70,500,320,610);g.addColorStop(0,'#234551');g.addColorStop(.55,'#123441');g.addColorStop(1,'#091e2d');c.fillStyle=g;c.fillRect(-500,-500,2000,1600);
  const t=this.now*.64;
  for(let i=0;i<260;i++){
   const row=Math.floor(i/13),col=i%13,drift=Math.sin(t*.5+row)*5;
   const x=col*105-160+seed(i*13+3)*82+drift,y=row*37-75+seed(i*23+5)*23;
   const swell=Math.sin(t+row*.65+col*.72),w=10+seed(i*73+15)*35;
   const lip=[{x:x-w,y:y+2},{x:x-w*.45,y:y+1},{x,y:y-2-swell*2},{x:x+w*.42,y:y-2-swell},{x:x+w,y:y+1}];
   poly(c,[...lip,{x:x+w*.29,y:y+4},{x:x-w*.55,y:y+5}],swell>.1?'#224b58':'#183c4b');
   if(swell>.25){
    for(let j=0;j<5;j++){const f=seed(i*347+j*23+53),crestY=y-1-swell*2+Math.abs(f-.5)*4;
     rect(c,x+(f-.5)*w*1.35,crestY,2+seed(i*13+j)*6,1,swell>.76?'#83aaa3':'#50777d')}
   }
   if(swell>-.15){line(c,lip.slice(1,4),swell>.7?'#547d80':'#365f69',1);rect(c,x+w*.52,y+2,5,1,'#345864')}
  }
 }
 coast(){const c=this.ctx,corners=[[-.5,-.5],[7.5,-.5],[7.5,7.5],[-.5,7.5]];
  for(let side=0;side<4;side++){
   const a=corners[side],b=corners[(side+1)%4],dx=(b[0]-a[0])/8,dy=(b[1]-a[1])/8;
   const shore=(k,d)=>this.world(a[0]+dx*k+dy*d,a[1]+dy*k-dx*d,-19);
   for(let n=0;n<32;n++){
    const k=n*.25,w=.09+seed(n*11+side*143)*.23,phase=this.now*1.8+n*.47+side;
    const crest=w+.13+.09*Math.sin(phase);
    poly(c,[shore(k,0),shore(k+.26,0),shore(k+.26,w+.13),shore(k+.12,w+.21),shore(k,w+.09)],'#315b60');
    poly(c,[shore(k,0),shore(k+.26,0),shore(k+.24,w),shore(k+.11,w+.08),shore(k,.07)],n%4?'#4d6462':'#64736b');
    if(Math.cos(phase)>-.55)line(c,[shore(k,crest),shore(k+.1,crest+.05),shore(k+.22,crest-.02)],'#a0c4b7',2);
   }
  }
 }
 ground(x,y){const c=this.ctx,top=this.tile(x,y),bottom=this.tile(x,y,0,-18),depths=top.map((p,i)=>({i,depth:(p.y+top[(i+1)%4].y)/2})).sort((a,b)=>a.depth-b.depth);
  for(const {i} of depths){const j=(i+1)%4;if((top[i].y+top[j].y)/2<this.world(x,y).y-1)continue;poly(c,[top[i],top[j],bottom[j],bottom[i]],i%2?'#34483b':'#435541','#243e38');
   const apron=(i===0&&y===0)||(i===1&&x===7)||(i===2&&y===7)||(i===3&&x===0);
   if(apron){
    const pt=(t,h)=>({x:top[i].x+(top[j].x-top[i].x)*t,y:top[i].y+(top[j].y-top[i].y)*t+h});
    poly(c,[pt(0,1),pt(1,1),pt(1,5),pt(0,5)],'#7a8174');
    for(let k=0;k<3;k++){const left=k/3,right=(k+1)/3;poly(c,[pt(left,6),pt(right-.02,6),pt(right-.03,15),pt(left+.07,17)],k%2?'#4c605c':'#576761');line(c,[pt(left+.1,7),pt(left+.14,12),pt(right-.1,14)],'#334a49',1)}
    if((x+y)%3===0){line(c,[pt(.08,5),pt(.32,13),pt(.58,15),pt(.83,8)],'#1f3439',2);line(c,[pt(.08,4),pt(.32,12),pt(.58,14),pt(.83,7)],'#ad9270',1)}
   }
   for(let k=0;k<4;k++){const t=.12+k*.23,a={x:top[i].x+(top[j].x-top[i].x)*t,y:top[i].y+(top[j].y-top[i].y)*t};rect(c,a.x,a.y+4+(k%2)*4,3+(k%3)*3,3,k%2?'#657055':'#243c35')}
  }
  floorArt(c,(a,b)=>this.world(a,b),x,y);
  this.addHit(top,{kind:'tile',x,y});
 }
 pad(site){const c=this.ctx,state=this.state,p=this.sitePose(site),occupied=state.players.findIndex(v=>v.site===site&&!v.transit),ours=state.players[0],delta=(site-ours.site+4)%4,adj=delta===1||delta===3;
  const possible=state.phase==='command'&&occupied<0&&site!==state.players[1].site&&adj&&!ours.transit&&!ours.deployments?.length&&!state.units.some(u=>u.team===0&&u.order?.type==='withdraw');const chosen=state.phase==='command'&&ours.move===site;
  const coords=[[-2.7,-.5],[2.7,-.5],[2.7,.5],[-2.7,.5]],shape=this.localPoly(p,coords,-3),under=this.localPoly(p,coords,-9);
  poly(c,under,'#162a32','#1f404a');poly(c,shape,'#213740','#42606a');
  // Berth railings, landing lamps and hazard striped edges.
  for(let k=-2.6;k<2.65;k+=.32){let q=this.local(p,k,.41,-1);rect(c,q.x-2,q.y-1,4,2,occupied===1?'#b9684d':possible?'#6babb3':'#53696a');q=this.local(p,k,-.42,0);rect(c,q.x-2,q.y-1,3,2,'#b0a56f')}
  const border=chosen?'#f5d28b':possible?'#77c8cf':'#4d707c';c.setLineDash(chosen?[7,4]:[4,6]);poly(c,this.localPoly(p,[[-2.5,-.34],[2.5,-.34],[2.5,.34],[-2.5,.34]],0),null,border,chosen?2:1);c.setLineDash([]);
  if(occupied<0){const mid=this.local(p,0,0,3);text(c,`SITE ${'ABCD'[site]}`,mid.x,mid.y,12,possible?'#9dd8dc':'#607c86',700);if(chosen)text(c,'이동 예약',mid.x,mid.y+17,10,'#f7db9e',600)}
  const hit=this.localPoly(p,[[-2.9,-.65],[2.9,-.65],[2.9,.65],[-2.9,.65]],0);this.addHit(hit,{kind:'site',site});
  if(this.hover?.kind==='site'&&this.hover.site===site&&possible){poly(c,shape,'#6dc8d91e','#a7f2eb',1.5)}
 }
 overlays(){const c=this.ctx,s=this.state,u=this.ui,sel=s.units.find(v=>v.id===u.selection?.id);
  for(const p of u.reachable||[]){if(MAP.mines.some(m=>eq(m,p))||MAP.obstacles.some(o=>eq(o,p)))continue;poly(c,this.tile(p.x,p.y,.055,1),'#65d5da1e','#83e2df55',.7)}
  if(u.showAttackRange){for(const p of u.attackRange||[])poly(c,this.tile(p.x,p.y,.065,2),'#cf89562a','#ffcd8aad',1);if(u.attackOrigin)poly(c,this.tile(u.attackOrigin.x,u.attackOrigin.y,.14,3),null,'#ffe9ae',2)}
  if(u.showRoutes&&u.selection?.kind==='carrier'){c.setLineDash([2,5]);for(const t of s.units)if(t.team===0&&t.kind==='trooper'&&t.x>=0&&t.route?.length)line(c,[t,...t.route].map(p=>this.world(p.x,p.y,2)),'#d0eece6b',1);c.setLineDash([])}
  for(const p of u.attackPositions||[])poly(c,this.tile(p.x,p.y,.08,2),'#f5c96a25','#edc77888',1);
  // All four gate tiles stay visible only at an actually docked carrier.
  s.players.forEach((p,team)=>{if(p.transit)return;for(const g of gates(p.site)){const pts=this.tile(g.x,g.y,.05,1);poly(c,pts,team?'#d5775110':'#74e5e61a');c.setLineDash([5,3]);poly(c,pts,null,TEAM[team].signal,1.3);c.setLineDash([]);const q=this.world(g.x,g.y);const center=this.tile(g.x,g.y,.31,1);if(u.deployId&&team===0){poly(c,center,'#a8f1d51e','#a8f1d5',1);line(c,[{x:q.x-4,y:q.y},{x:q.x+4,y:q.y}],'#d6ffee',1);line(c,[{x:q.x,y:q.y-3},{x:q.x,y:q.y+3}],'#d6ffee',1)}}});
  if(u.showAttackRange)for(const entry of u.attackTargets||[]){const unit=s.units.find(v=>v.id===entry.id);if(unit&&unit.team===1){c.setLineDash(entry.approach?[3,3]:[]);poly(c,this.tile(unit.x,unit.y,.13,4),null,'#ffbd85',2);c.setLineDash([])}}
  if(this.hover?.kind==='tile'){poly(c,this.tile(this.hover.x,this.hover.y,.035,2),'#ffffff0b','#e8edd18c',1)}
  for(const unit of s.units){
   if(unit.kind!=='captain'||unit.x<0||unit.hp<=0)continue;
   if(unit.guard)this.guardMark(unit.guard,TEAM[unit.team].signal,false);
   if(s.phase==='command'&&unit.team===0&&unit.order?.type==='guard')this.guardMark(unit.order.target,'#efbf78',true);
  }
  if(u.guardMode&&u.guardPreview)this.guardMark(u.guardPreview,u.guardPreview.valid===false?'#ff836b':'#ffe1a5',true);
  if(s.phase!=='command')return;
  const target=s.units.find(v=>v.id===u.focusTarget&&v.kind==='captain'&&v.hp>0);
  if(target){poly(c,this.tile(target.x,target.y,.06,3),'#fa805e2e','#ffb193',2);const p=this.world(target.x,target.y,3);[[0,-15],[28,0],[0,15],[-28,0]].forEach(([dx,dy])=>rect(c,p.x+dx-2,p.y+dy-1,4,2,'#ffe2b6'));if(sel){const from=sel.order?.dest||sel;c.setLineDash([2,5]);line(c,[this.world(from.x,from.y,4),p],'#efb07e',1);c.setLineDash([])}}
  for(const unit of s.units){if(unit.team!==0||!unit.order||unit.x<0)continue;const order=unit.order;if(order.dest){const a=this.world(unit.x,unit.y,2),b=this.world(order.dest.x,order.dest.y,2);c.setLineDash([5,4]);const path=order.path||[];let pts=path.length?[a,...path.map(v=>this.world(v.x,v.y,2))]:[a,b];line(c,pts,unit.id===sel?.id?'#fee4a6':'#f1d99877',1.6);c.setLineDash([]);poly(c,this.tile(order.dest.x,order.dest.y,.2,3),null,'#f3d995',1.3);if(order.type==='withdraw'){const dock=this.carrierPose(s.players[0]);c.setLineDash([3,5]);line(c,[b,this.world(dock.x,dock.y,25)],'#f4c8ef',2);c.setLineDash([])}}
   if(order.targetId){const target=s.units.find(v=>v.id===order.targetId);if(target){const a=this.world(order.dest?.x??unit.x,order.dest?.y??unit.y,4),b=this.world(target.x,target.y,4);c.setLineDash([2,5]);line(c,[a,b],'#ffad8588',1);c.setLineDash([])}}
  }
  for(const d of s.players[0].deployments||[]){poly(c,this.tile(d.x,d.y,.12,4),'#81d4e629','#a4eaf3',1.5);const p=this.world(d.x,d.y);text(c,'출격',p.x,p.y+2,9,'#d0f7fa',700)}
  if(s.players[0].move!==null&&s.players[0].move!==undefined){const start=this.carrierPose(s.players[0]),end=this.sitePose(s.players[0].move);const points=[];let d=((s.players[0].move-s.players[0].site+6)%4)-2;for(let i=0;i<=16;i++){let ps=this.sitePose(s.players[0].site+d*i/16);points.push(this.world(ps.x,ps.y,2))}c.setLineDash([4,5]);line(c,points,'#f2d18e',1.4);c.setLineDash([])}
 }
 mine(m,p){const c=this.ctx;ellipse(c,p.x,p.y+2,30,12,'#303a36');
  // A small extraction foundation with metallic access ports on four sides.
  const foundation=this.tile(m.x,m.y,.15,3);poly(c,foundation,'#464d49','#b4a87a',1);poly(c,this.tile(m.x,m.y,.23,4),'#323b3b','#687575');
  for(const [dx,dy] of [[-.32,0],[.32,0],[0,-.32],[0,.32]]){const q=this.world(m.x+dx,m.y+dy,5);rect(c,q.x-3,q.y-2,6,3,'#8f987d');rect(c,q.x-2,q.y-1,3,1,'#d1ba7a')}
  const rig=MAP.mines.findIndex(v=>v.id===m.id);
  const pump=this.world(m.x-.21,m.y-.2),height=22+rig*3;
  for(const dx of [-11,10]){
   rect(c,pump.x+dx-2,pump.y-height,4,height,'#34464a');rect(c,pump.x+dx-1,pump.y-height,1,height,'#adb2a1');
   for(let i=0;i<3;i++)rect(c,pump.x+dx-2,pump.y-height+i*7,4,2,'#bd9c65')
  }
  line(c,[{x:pump.x-12,y:pump.y-height},{x:pump.x+12,y:pump.y-height-4}],'#4f5956',4);
  line(c,[{x:pump.x-10,y:pump.y-height-2},{x:pump.x+11,y:pump.y-height-6}],'#c2b18d',1);
  const chunks=[[[-17,0,11],[15,3,13],[-2,-3,22],[5,7,9]],[[-15,-1,18],[0,-4,14],[12,3,25],[-4,7,10]],[[-15,0,8],[-5,-2,27],[13,3,17],[2,8,10]]][rig]||[];
  chunks.forEach(([x,y,h],i)=>{const xx=p.x+x,yy=p.y+y;poly(c,[{x:xx-7,y:yy},{x:xx-5,y:yy-h-8},{x:xx+1,y:yy-h-12},{x:xx+8,y:yy-h+1},{x:xx+7,y:yy+3},{x:xx,y:yy+7}],'#634586','#302f4b');poly(c,[{x:xx-5,y:yy-h-8},{x:xx+1,y:yy-h-12},{x:xx,y:yy+4},{x:xx-7,y:yy}],'#bea2de');poly(c,[{x:xx+1,y:yy-h-12},{x:xx+8,y:yy-h+1},{x:xx+7,y:yy+3},{x:xx,y:yy+4}],'#8155a3');line(c,[{x:xx-4,y:yy-h-7},{x:xx-5,y:yy-6}],'#f1d4fc',1);rect(c,xx+2,yy-h+3,2,4,'#d1a0fa')});
  // Sparse animated crystal dust; no large neon bloom obscures tiles.
  for(let i=0;i<3;i++){const t=(this.now*.4+i*.33)%1,x=p.x-17+i*15+Math.sin(this.now+i)*3,y=p.y-16-t*29;c.globalAlpha=Math.sin(t*Math.PI)*.6;rect(c,x,y,2,2,'#dfc9ff')}c.globalAlpha=1;
  const num=MAP.mines.findIndex(v=>v.id===m.id)+1;text(c,`${num}`,p.x+24,p.y-23,10,'#e6d4f9',800);rect(c,p.x+20,p.y-17,9,1,'#936bad');
 }
 obstacle(o,p){const c=this.ctx;if(['forest','tree','trees'].includes(o.type)){this.tree(p.x-11,p.y+1,0);this.tree(p.x+12,p.y-1,1);this.tree(p.x+1,p.y+10,2)}else{
  ellipse(c,p.x+1,p.y+5,28,12,'#394b3a');
  const outcrop=(o.x===1?0:2)+(o.y===1?0:1);
  for(const [dx,dy,w,h] of [[[ -13,5,17,18],[12,4,20,24],[1,-2,24,36]],[[-12,2,23,29],[11,2,22,19],[1,8,15,13]],[[-14,4,16,13],[5,-2,24,31],[16,7,14,17]],[[7,-4,27,27],[-10,2,21,21],[9,7,16,12]]][outcrop]){const x=p.x+dx,y=p.y+dy;poly(c,[{x:x-w/2,y},{x:x-w/2+2,y:y-h+8},{x:x-2,y:y-h},{x:x+w/2-3,y:y-h+4},{x:x+w/2,y:y-3},{x:x+2,y:y+5}],'#536665','#384c44');poly(c,[{x:x-w/2+2,y:y-h+8},{x:x-2,y:y-h},{x:x+2,y:y-h+7},{x:x-1,y:y-2},{x:x-w/2,y}],'#87978b');poly(c,[{x:x-2,y:y-h},{x:x+w/2-3,y:y-h+4},{x:x+2,y:y-h+7}],'#b1b9a0');line(c,[{x:x+2,y:y-h+8},{x:x+5,y:y-12},{x:x+3,y:y-6}],'#314b44');rect(c,x-w/2+4,y-h+12,3,2,'#b1b9a0');rect(c,x+4,y-9,4,3,'#415749');rect(c,x-8,y+1,7,2,'#8c955f');
   for(let n=0;n<11;n++){const xx=x+(seed(n*31+h)-.5)*w*.72,yy=y-h*.67+seed(n*7+h)*h*.53;rect(c,xx,yy,n%3+1,1,n%3?'#607570':'#9cac96')}
  }
 }}
 tree(x,y,k){const c=this.ctx;rect(c,x-2,y-13,4,15,'#4b4834');rect(c,x-1,y-11,1,11,'#99885c');
  for(let layer=0;layer<4;layer++){const base=y-4-layer*8,w=12-layer*2;poly(c,[{x:x-w,y:base},{x:x-w+3,y:base-6},{x:x-2,y:base-13},{x,y:base-20},{x:x+w-2,y:base-5},{x:x+w,y:base}],layer%2?'#375d3f':'#416b43','#294c39');poly(c,[{x:x-w+2,y:base-1},{x:x-w+5,y:base-6},{x,y:base-19},{x:x-1,y:base-1}],layer%2?'#698c4f':'#789655');rect(c,x-w+4,base-3,5,1,'#9baa65');rect(c,x+2,base-5,4,2,'#254a36');rect(c,x-4,base-8,2,2,'#a8b26b')}
 }
 unit(u,p){const c=this.ctx,T=TEAM[u.team],selected=this.ui.selection?.kind==='captain'&&this.ui.selection.id===u.id,hover=this.hover?.kind==='captain'&&this.hover.id===u.id;
  if(u.kind==='captain'){
   ellipse(c,p.x+1,p.y+3,24,10,'#132c32aa');if(selected||hover){const points=this.tile(u.x,u.y,.11,2);poly(c,points,selected?'#6cd9e91d':'#bfd8d712',T.signal,selected?1.8:1);const ctr=this.world(u.x,u.y);[[0,-13],[24,0],[0,13],[-24,0]].forEach(([dx,dy])=>rect(c,ctr.x+dx-2,ctr.y+dy-1,4,2,'#dbfff3'));}
   this.drawCaptain(u,p);
   const hp=clamp(u.hp/(u.maxHp||capById.get(u.captainId)?.hp||1));rect(c,p.x-21,p.y-67,42,5,'#101f29');rect(c,p.x-20,p.y-66,Math.round(hp*40),3,u.team?'#e38b6e':'#acd99b');rect(c,p.x-20,p.y-66,Math.round(hp*40),1,u.team?'#ffcbb5':'#d2ecc0');
   if(selected){poly(c,[{x:p.x-4,y:p.y-79},{x:p.x+4,y:p.y-79},{x:p.x,y:p.y-74}],'#f6dba0');}
   if(this.ui.focusTarget===u.id){for(const [x,y,sx,sy] of [[-27,-68,1,1],[27,-68,-1,1],[-27,5,1,-1],[27,5,-1,-1]]){line(c,[{x:p.x+x,y:p.y+y+sy*7},{x:p.x+x,y:p.y+y},{x:p.x+x+sx*7,y:p.y+y}],'#ffc297',2)}}
   if(this.state.phase==='command'&&u.team===0&&u.order){const col=u.order.type==='attack'?'#ecc18d':u.order.type==='withdraw'?'#d4aedc':'#8bdae0';rect(c,p.x+24,p.y-42,5,5,'#142b34');rect(c,p.x+25,p.y-41,3,3,col)}
   this.addHit([{x:p.x-28,y:p.y-64},{x:p.x+30,y:p.y-64},{x:p.x+30,y:p.y+7},{x:p.x-28,y:p.y+7}],{kind:'captain',id:u.id});
  }else{
   ellipse(c,p.x,p.y+1,9,4,'#17363aaa');const working=u.status==='mining',walking=this.stepping(u),stride=walking?Math.sin(this.now*17+Number(String(u.id).slice(1))):0,frame=stride>0?1:0;const lift=working?Math.sin(this.now*9)*1.2:Math.abs(stride)*1.8;c.drawImage(spriteTrooper(u.team,frame,!!u.carry,Number(String(u.id).replace(/\D/g,''))%6,this.state.players[u.team].faction),Math.round(p.x-10+stride),Math.round(p.y-21-lift));if(working){const swing=Math.sin(this.now*9),tip={x:p.x+10+swing*4,y:p.y-10+swing*7};line(c,[{x:p.x+3,y:p.y-9},tip],'#d1c9a4',2);line(c,[{x:tip.x-2,y:tip.y-2},{x:tip.x+3,y:tip.y+2}],'#425765',3)}
   if((u.status==='mining'||(u.progress>0&&!u.carry))&&u.progress>0){rect(c,p.x-6,p.y-25,12,2,'#162a31');rect(c,p.x-6,p.y-25,Math.max(1,Math.round(12*clamp(u.progress))),1,T.signal)}
   if(u.status==='mining'&&Math.sin(this.now*8+String(u.id).length)>0.65){rect(c,p.x+9,p.y-10,2,1,'#f2dab3');rect(c,p.x+11,p.y-12,1,2,'#bfb4ee')}
   if(u.hp<u.maxHp&&u.status==='fighting'){rect(c,p.x-5,p.y-25,10,1,'#18303a');rect(c,p.x-5,p.y-25,Math.round(10*u.hp/u.maxHp),1,T.main)}
  }
 }
 carrier(team,p,ghostSite=null){const c=this.ctx,state=this.state,pl=state.players[team],faction=pl.faction||'union',T=FACTION_PALETTE[faction]||TEAM[team],wood=faction==='astra',pirate=faction==='blackcomet',selected=this.ui.selection?.kind==='carrier'&&this.ui.selection.team===team,hover=this.hover?.kind==='carrier'&&this.hover.team===team;const z=26+Math.sin(this.now*1.45+team*2)*1.4;
  const hull=wood?[[-2.8,0],[-2.35,-.44],[-1.5,-.62],[1.7,-.59],[2.48,-.3],[2.92,0],[2.48,.3],[1.7,.59],[-1.5,.62],[-2.35,.44]]:[[-2.8,-.3],[-2.5,-.61],[2.17,-.61],[2.78,-.23],[2.78,.23],[2.25,.6],[-2.5,.6],[-2.8,.3]];
  if(ghostSite===null){
   for(let i=0;i<17;i++){const t=(this.now*.45+i/17)%1,side=i%2?1:-1;
    const aft=pl.transit?-2.4-t*1.45:-2.3+(i%8)*.62;
    const spread=side*(.59+t*(pl.transit?1.2:.48));
    const a=this.local(p,aft,spread,-18),b=this.local(p,aft+.21+t*.18,spread+.03*side,-19);
    c.globalAlpha=(1-t)*.65;line(c,[a,b],i%3?'#8bb8b2':T.main,2);}
   c.globalAlpha=1;
  }
  const shadow=this.localPoly(p,hull,-7);poly(c,shadow,'#071922bb');
  const outer=this.localPoly(p,hull,z),lower=this.localPoly(p,hull,z-13);
  // Armor band with physically vertical sidewalls, not a rotated flat bitmap.
  const sides=hull.map((_,i)=>({i,depth:(outer[i].y+outer[(i+1)%hull.length].y)/2})).sort((a,b)=>a.depth-b.depth);
  for(const {i} of sides){const j=(i+1)%hull.length;if((outer[i].y+outer[j].y)/2<this.world(p.x,p.y,z).y-2)continue;poly(c,[outer[i],outer[j],lower[j],lower[i]],i%2?T.dark:wood?'#655238':pirate?'#4e3d37':'#354c57','#10212d');}
  poly(c,outer,wood?'#92794c':pirate?'#6b4c44':'#597a86',selected||hover?T.light:'#a2b8ac',selected?1.7:1);
  poly(c,this.localPoly(p,[[-2.57,-.38],[2.1,-.38],[2.48,-.13],[2.48,.17],[2.1,.38],[-2.57,.38]],z+1),wood?'#524b32':pirate?'#3c3535':'#253d47',wood?'#b6a16f':'#6d9097');
  // Parallel runway panels, hangar bays and painted chevrons.
  for(let i=0;i<14;i++){const u=-2.3+i*.33;poly(c,this.localPoly(p,[[u,-.27],[u+.27,-.27],[u+.27,.27],[u,.27]],z+2),wood?(i%3?'#8c7750':'#6a5c3e'):pirate?(i%3?'#5d5048':'#7f5b4d'):(i%3?'#415d67':'#536e72'),'#283f4b',.65);const q=this.local(p,u+.04,.03,z+3),q2=this.local(p,u+.18,.03,z+3);line(c,[q,q2],'#bdc6a4',1.4)}
  for(let i=0;i<10;i++){const u=-2.1+i*.45;let q=this.local(p,u,.54,z+1);rect(c,q.x-2,q.y-1,4,2,'#dec78a');q=this.local(p,u,-.54,z+1);rect(c,q.x-1,q.y-1,2,2,T.signal)}
  // Four intake/engine pods with layered metal and cyan / amber exhaust.
  const pods=[[-2.25,-.48],[-2.25,.48],[1.93,-.48],[1.93,.48]].sort((a,b)=>this.local(p,...a).y-this.local(p,...b).y);
  for(const [u,v] of pods){this.box(p,u,v,.57,.43,z+3,9,wood?'#91a67c':pirate?'#827467':'#7c969c',wood?'#4f6346':pirate?'#493d3b':'#314d5e',wood?'#d4d5a2':'#bfd0c3');const q=this.local(p,u,v,z-12);const glow=3+Math.sin(this.now*8+u)*1;rect(c,q.x-7,q.y-1,14,3,T.signal);rect(c,q.x-4,q.y+2,8,glow,T.main);rect(c,q.x-2,q.y+5,4,2,'#c7f4e9');
   for(let vane=0;vane<5;vane++){
    const pos=u-.20+vane*.095;
    line(c,[this.local(p,pos,v-.14,z+13),this.local(p,pos,v+.13,z+13)],'#314953',2);
    line(c,[this.local(p,pos+.025,v-.14,z+13),this.local(p,pos+.025,v+.13,z+13)],'#acbaaf',1);
   }
  }
  for(const flank of [-1,1]){
   const visible=this.local(p,0,flank*.62,z).y>this.local(p,0,0,z).y;
   if(!visible)continue;
   for(let i=0;i<10;i++){const a=-2.24+i*.46,edge=flank*.61;
    poly(c,[this.local(p,a,edge,z-2),this.local(p,a+.40,edge,z-2),this.local(p,a+.33,edge,z-9),this.local(p,a+.05,edge,z-9)],i%3?(wood?'#65553b':pirate?'#574341':'#43565c'):T.shade,'#243943',.75);
    for(let k=0;k<3;k++){const w=this.local(p,a+.07+k*.09,edge,z-4);rect(c,w.x,w.y,2,1,k===1?'#a2b6ad':T.main)}
   }
  }
  // Asymmetric raised command bridge and communications mast.
  this.box(p,-.35,.23,1.1,.44,z+4,13,'#466370','#243a4b','#adc2c0');this.box(p,-.35,.23,.77,.32,z+17,5,'#83999a','#466471','#cbd3bf');
  for(let i=0;i<4;i++){const q=this.local(p,-.72+i*.22,.43,z+15);rect(c,q.x-3,q.y-2,6,3,T.signal);rect(c,q.x-2,q.y-2,4,1,'#e0ffec')}
  const mast=this.local(p,-.65,.34,z+28);line(c,[mast,{x:mast.x,y:mast.y-14}],'#a9b8ac',1);rect(c,mast.x-2,mast.y-15,4,2,'#cf8e67');
  const radar=this.local(p,.07,.32,z+24);line(c,[radar,{x:radar.x+6,y:radar.y-6}],'#c6c9ae',2);rect(c,radar.x+2,radar.y-9,9,3,'#90acaf');
  // Small cargo boxes and forward deck lights.
  this.box(p,1.3,.03,.42,.42,z+3,5,team?'#a3775b':'#789692','#3d555a','#bcc5a7');this.box(p,-1.55,.05,.42,.34,z+3,4,'#a19c6b','#5d6654','#d3c88e');
  if(pirate){
   const base=this.local(p,.48,.02,z+6),tip=this.local(p,.48,.02,z+54);
   line(c,[base,tip],'#9a8870',3);
   const a=this.local(p,.48,.02,z+50),b=this.local(p,1.46,.02,z+35),d=this.local(p,.48,.02,z+25);
   poly(c,[a,b,d],'#9f4640','#d2a074',1);line(c,[a,d],'#e3b983',1);
   for(let i=0;i<5;i++){const q=this.local(p,-1.85+i*.67,-.47,z+7);line(c,[q,{x:q.x-4,y:q.y-8}],'#a88f74',2)}
   this.box(p,1.35,-.1,.7,.37,z+5,5,'#847563','#4f3a34','#c4ae83');
  }
  if(wood){
   const a=this.local(p,-.3,.22,z+10),b=this.local(p,-.3,.22,z+48);
   line(c,[a,b],'#7a6140',6);line(c,[a,{x:b.x-2,y:b.y}],'#c2b07c',2);
   for(const side of [-1,1]){
    const q={x:b.x+side*20,y:b.y-5},r={x:b.x+side*29,y:b.y-15};
    line(c,[{x:b.x,y:b.y+14},q,r],'#b6a06c',3);
    const gem=[{x:q.x,y:q.y-10},{x:q.x+5,y:q.y-3},{x:q.x,y:q.y+7},{x:q.x-4,y:q.y-3}];
    poly(c,gem,T.signal,'#e5eed0',1);
   }
   for(let i=0;i<5;i++){const q=this.local(p,-1.9+i*.9,.48,z+5);ellipse(c,q.x,q.y,7,3,'#61734c');rect(c,q.x-1,q.y-2,3,3,T.signal)}
  }
  // The ship's silhouette is clickable; an enclosing rectangle would swallow
  // the gate tiles beside its diagonal hull and make deployment ambiguous.
  if(ghostSite!==null){this.addHit(outer,{kind:'site',site:ghostSite},true);return}this.addHit(outer,{kind:'carrier',team});this.addHit(lower,{kind:'carrier',team});
  this.addHit(this.localPoly(p,[[-.95,-.04],[.22,-.04],[.22,.48],[-.95,.48]],z+22),{kind:'carrier',team});
  const label=this.local(p,0,.8,-6);text(c,`${team?'HOSTILE':'CARRIER'} · ${'ABCD'[pl.transit?pl.transit.to:pl.site]}`,label.x,label.y+9,11,team?'#e7a18a':'#b2d9dc',700);
  if(pl.transit){rect(c,label.x-22,label.y+19,44,2,'#263e49');rect(c,label.x-22,label.y+19,44*(1-pl.transit.remaining/pl.transit.total),2,T.signal)}
 }
 box(p,u,v,w,d,z,h,top,side,light){const c=this.ctx,coords=[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]],a=this.localPoly(p,coords,z+h),b=this.localPoly(p,coords,z);const ord=a.map((x,i)=>({i,y:(x.y+a[(i+1)%4].y)/2})).sort((x,y)=>x.y-y.y);for(const o of ord){const i=o.i,j=(i+1)%4;poly(c,[a[i],a[j],b[j],b[i]],side,'#1a303c',.6)}poly(c,a,top,light,.7)}
 captureDepartures(state){
  if(this.state!==state||this.matchSeed!==state.seed||this.lastTick>state.elapsed){
   this.lastPositions=new Map();this.departures=new Map();this.matchSeed=state.seed;this.pulses=[];
  }
  for(const [id,origin] of this.departures)if(state.elapsed-origin.t>1)this.departures.delete(id);
  for(const e of state.events||[]){
   if(!['deposit','withdraw','death'].includes(e.type)||state.elapsed-e.t>.85||this.departures.has(e.id))continue;
   const start=this.lastPositions.get(e.unitId)||e.from||e.to;
   if(start)this.departures.set(e.id,{...start,t:e.t});
  }
  this.lastPositions.clear();
 }
 departurePoint(e,t=0,ship=null){
  const a=this.departures.get(e.id)||e.from||e.to,f=ease(t);
  const p=ship?this.world(a.x+(ship.x-a.x)*f,a.y+(ship.y-a.y)*f,(a.z||0)*(1-f)+Math.sin(t*Math.PI)*16+24*f):this.world(a.x,a.y,a.z||0);
  return {x:p.x+(a.ox||0)*(1-f),y:p.y+(a.oy||0)*(1-f)};
 }
 event(u,type){return this.recent.get(type+':'+u.id)}
 stepDuration(u){const e=this.event(u,'move');return u.kind==='captain'?(e?.duration||.36):Math.max(.1,(u.moveAt||0)-(u.lastMove||0))}
 stepping(u){return Number.isFinite(u.lastMove)&&(this.visualTime??this.state.elapsed)-u.lastMove<this.stepDuration(u)}
 motion(u){const now=this.visualTime??this.state.elapsed;let x=u.x,y=u.y,z=0;
  if(this.stepping(u)&&Number.isFinite(u.prevX)&&u.prevX>=0){const t=clamp((now-u.lastMove)/this.stepDuration(u));x=u.prevX+(x-u.prevX)*t;y=u.prevY+(y-u.prevY)*t}
  const e=this.event(u,u.kind==='captain'?'deploy':'launch');
  if(e){const t=clamp((now-e.t)/(e.duration||.55));if(t<1){if(u.kind==='trooper'){const dock=this.sitePose(e.site??this.state.players[u.team].site);x=dock.x+(e.to.x-dock.x)*t;y=dock.y+(e.to.y-dock.y)*t;z=24*(1-t)+16*Math.sin(Math.PI*t)}else z=70*(1-ease(t))}}
  return {x,y,z}
 }
 guardMark(tile,color,pending){
  if(!tile)return;
  const c=this.ctx,points=this.tile(tile.x,tile.y,.13,3);
  c.save();if(pending)c.setLineDash([3,3]);poly(c,points,pending?'#e8aa5719':'#4f74782e',color,1.6);c.setLineDash([]);
  for(const v of points){rect(c,v.x-2,v.y-1,4,2,color)}
  const p=this.world(tile.x,tile.y,4);
  for(const side of [-1,1])line(c,[{x:p.x+side*9,y:p.y-3},{x:p.x+side*5,y:p.y},{x:p.x+side*9,y:p.y+3}],color,1.5);
  c.restore()
 }
 engagements(){
  const s=this.state;if(s.phase!=='action')return [];
  const duels=[];
  for(const attacker of s.units){
   if(attacker.hp<=0||attacker.x<0||attacker.status!=='attacking')continue;
   const ev=this.event(attacker,'engage');if(!ev||!(ev.duration>0))continue;
   const f=(this.visualTime-ev.t)/ev.duration;if(f<0||f>=1)continue;
   const defender=s.units.find(u=>u.id===ev.targetId&&u.x>=0&&u.hp>0);if(!defender)continue;
   const beat=f<.50?.25:.64,delta=(f-beat)*ev.duration;
   const dodge=delta>-.10&&delta<.35?Math.sin(Math.PI*(delta+.10)/.45):0;
   const side=(this.world(attacker.x,attacker.y).x<this.world(defender.x,defender.y).x?1:-1)*(beat===.25?1:-1);
   duels.push({attacker,defender,f,beat,delta,dodge,side})
  }
  return duels;
 }
 nearMiss(d){
  if(d.delta<0||d.delta>.26)return;
  const c=this.ctx,shooter=this.lastPositions.get(d.attacker.id),target=this.lastPositions.get(d.defender.id);
  if(!shooter||!target)return;
  const a=this.world(shooter.x,shooter.y,29+shooter.z),b=this.world(target.x,target.y,38+target.z);
  a.x+=Math.sign(b.x-a.x||1)*22;b.x-=d.side*20;b.y+=d.beat===.25?-17:25;
  const at=f=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
  for(const delay of [0,.083]){
   const t=(d.delta-delay)/.135;if(t<0||t>1)continue;
   line(c,[at(Math.max(0,t-.24)),at(t)],d.attacker.team?'#ebb187':'#b7e0db',1.5);
   if(t<.5){rect(c,a.x-3,a.y-2,8,3,'#ffde98');rect(c,a.x,a.y-4,3,7,'#ffffce')}
  }
 }
 drawCaptain(u,p){const c=this.ctx,spr=spriteCaptain(u.captainId,u.team),walk=this.stepping(u),step=walk?Math.sin(this.now*14):0;
  const shot=this.event(u,'shot'),kick=shot?Math.max(0,1-(this.state.elapsed-shot.t)/.24):0,aim=u.status==='attacking',bob=walk?Math.abs(step)*3:Math.sin(this.now*2.4+u.x)*.9;
  const duel=this.duels?.find(d=>d.attacker.id===u.id),feint=duel&&duel.delta>=0&&duel.delta<.17?Math.sin(duel.delta/.17*Math.PI):0;
  const target=duel?.defender||(kick?shot?.to:null)||u.guard||(aim&&this.state.phase==='action'?this.state.units.find(t=>t.id===u.order?.targetId):null);
  let facing=u.team?-1:1;if(target)facing=this.world(target.x,target.y).x>=p.x?1:-1;
  else if(walk&&u.prevX!==undefined)facing=this.world(u.x,u.y).x>=this.world(u.prevX,u.prevY).x?1:-1;
  c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(facing,1);
  for(const [sx,dir] of [[0,1],[32,-1]]){const stride=step*dir,dx=Math.round(stride*3),dy=Math.round(Math.max(0,stride)*4);c.drawImage(spr,sx,48,32,24,sx-32+dx,-14-dy,32,24)}
  const sinceShot=shot?this.visualTime-shot.t:2,reload=sinceShot>.22&&sinceShot<.78?Math.sin((sinceShot-.22)/.56*Math.PI):0;
  const crouch=duel?2+Math.sin(duel.f*Math.PI)*2:0;
  c.drawImage(spr,0,0,64,48,-32+Math.round(step*1.5-kick*5-feint*4+(aim?2:0)),-62-Math.round(bob)+Math.round(crouch+reload*4),64,49);
  c.restore();
 }
 ghost(captainId,x,y,alpha,hit){const c=this.ctx,p=this.world(x,y);c.save();c.globalAlpha=alpha;c.drawImage(spriteCaptain(captainId,0),Math.round(p.x-32),Math.round(p.y-62));c.restore();
  if(hit)this.addHit([{x:p.x-18,y:p.y-56},{x:p.x+19,y:p.y-56},{x:p.x+20,y:p.y-4},{x:p.x-18,y:p.y-4}],hit,true)
 }
 plans(){const s=this.state,u=this.ui,c=this.ctx,own=s.players[0];if(s.phase!=='command')return;
  if(own.move!=null){c.save();c.globalAlpha=u.selection?.kind==='carrier' ? .54 : .34;this.carrier(0,this.carrierPose({site:own.move}),own.move);c.restore()}
  for(const v of s.units){if(v.team!==0||v.kind!=='captain'||!v.order?.dest||v.x<0)continue;const d=v.order.dest,selected=u.selection?.id===v.id;
   if(v.order.type==='withdraw'){const dock=this.carrierPose(own),p=this.world(v.x*.45+dock.x*.55,v.y*.45+dock.y*.55,18);c.save();c.globalAlpha=.45;c.drawImage(spriteCaptain(v.captainId,0),p.x-32,p.y-62);c.restore();text(c,'철수',p.x,p.y+8,10,'#f6def1')}
   else if(!eq(v,d))this.ghost(v.captainId,d.x,d.y,selected ? .59 : .40,{kind:'captain',id:v.id});
   if(v.order.targetId){const target=s.units.find(o=>o.id===v.order.targetId&&o.hp>0);if(target){const p=this.world(target.x,target.y,34);c.setLineDash([3,5]);line(c,[this.world(d.x,d.y,32),p],selected?'#ffe2ab':'#f3b58db3',1.5);c.setLineDash([]);c.strokeStyle='#f9bd94';c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,9,0,TAU);c.stroke()}}
  }
  for(const d of own.deployments||[])this.ghost(d.captainId,d.x,d.y,.52,{kind:'deployment',captainId:d.captainId,x:d.x,y:d.y});
  const d=u.deployPreview;if(d&&Number.isFinite(d.x)&&Number.isFinite(d.y)){poly(c,this.tile(d.x,d.y,.05,3),d.valid?'#abf5d045':'#ff796e34',d.valid?'#c3ffe2':'#ffa598',2);if(d.valid)this.ghost(d.captainId,d.x,d.y,.72,null)}
  this.pulses=this.pulses.filter(v=>this.now-v.t<.55);for(const v of this.pulses){const t=clamp((this.now-v.t)/.55);c.save();c.globalAlpha=1-t;poly(c,this.tile(v.x,v.y,.3-.28*t,3),null,['error','invalid'].includes(v.kind)?'#ff9579':'#ffebbd',2);c.restore()}
 }
 effects(){const c=this.ctx,s=this.state;for(const d of this.duels||[])this.nearMiss(d);for(const e of s.events||[]){const age=(this.visualTime??s.elapsed)-e.t;if(age<0||age>.85)continue;
  c.save();
  if(e.type==='shot'&&e.from&&e.to&&age<.38){
   const origin=this.lastPositions.get(e.unitId),end=this.lastPositions.get(e.targetId);
   const fallen=(s.events||[]).find(v=>v.type==='death'&&v.unitId===e.targetId&&v.t===e.t);
   const impact=end||(fallen&&this.departures.get(fallen.id))||e.to;
   const source=origin||e.from,smallTarget=(fallen?.kind||s.units.find(u=>u.id===e.targetId)?.kind)==='trooper';
   const a=this.world(source.x,source.y,(source.z||0)+(e.kind==='trooper'?11:29));
   const b=this.world(impact.x,impact.y,(impact.z||0)+(smallTarget?13:31)),t=clamp(age/.14);
   a.x+=(source.ox||0);a.y+=source.oy||0;b.x+=impact.ox||0;b.y+=impact.oy||0;
   a.x+=Math.sign(b.x-a.x||1)*(e.kind==='trooper'?6:19);
   const at=f=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
   if(age<.16){line(c,[at(Math.max(0,t-.48)),at(t)],e.team?'#ffa77e':'#f4efad',3);if(age<.07)ellipse(c,a.x,a.y,6,4,'#fff0b9')}
   if(age>.09){const t=clamp((age-.09)/.29);c.globalAlpha=1-t;for(let i=0;i<6;i++){const ang=i*TAU/6,r=3+t*13;line(c,[{x:b.x+Math.cos(ang)*r,y:b.y+Math.sin(ang)*r},{x:b.x+Math.cos(ang)*(r+4),y:b.y+Math.sin(ang)*(r+4)}],'#ffe5a6',2)}}
  }
  if(e.type==='loot'&&e.from&&e.to){
   const t=clamp(age/.70),a=this.world(e.from.x,e.from.y,12),b=this.world(e.to.x,e.to.y,38);
   const x=a.x+(b.x-a.x)*ease(t),y=a.y+(b.y-a.y)*ease(t)-Math.sin(Math.PI*t)*16;
   c.globalAlpha=1-clamp((age-.52)/.33);poly(c,[{x,y:y-5},{x:x+4,y},{x,y:y+4},{x:x-4,y}],'#c8abed','#fbedff');
   if(t>.4)text(c,'+'+e.amount,x+10,y-9,10,'#f3d4ff',750);
  }
  if(e.type==='death'&&(e.to||e.from)){const t=clamp(age/.68),p=this.departurePoint(e);c.globalAlpha=1-t;
   c.save();c.translate(p.x,p.y);c.rotate((e.team?1:-1)*ease(t)*1.4);const cap=e.kind==='captain';c.drawImage(cap?spriteCaptain(e.captainId,e.team):spriteTrooper(e.team,0,false,0,this.state.players[e.team].faction),cap?-32:-10,cap?-62:-21);c.restore();
   for(let i=0;i<9;i++){const a=i*TAU/9,r=t*30;rect(c,p.x+Math.cos(a)*r,p.y+Math.sin(a)*r*.55-Math.sin(t*Math.PI)*16,3,3,i%2?'#b7bac0':'#dfb47c')}
  }
  if(e.type==='deploy'&&e.to&&age>.31&&age<.85){const t=(age-.31)/.54;c.globalAlpha=1-t;poly(c,this.tile(e.to.x,e.to.y,.38-.38*t),null,'#b9def0',2)}
  if((e.type==='withdraw'||e.type==='deposit')&&(e.from||e.to)){const ship=this.sitePose(e.site??s.players[e.team].site),t=clamp(age/(e.duration||.6)),p=this.departurePoint(e,t,ship);c.globalAlpha=1-t*.85;
   if(t<1){const cap=e.type==='withdraw';c.drawImage(cap?spriteCaptain(e.captainId,e.team):spriteTrooper(e.team,0,true,0,this.state.players[e.team].faction),Math.round(p.x-(cap?32:10)),Math.round(p.y-(cap?62:21)))}
   if(e.type==='deposit'){c.globalAlpha=1-clamp(age/.85);text(c,'+'+(e.amount||10),p.x,p.y-20-age*16,11,'#f4df9c',750)}
  }
  c.restore()
 }}
}
