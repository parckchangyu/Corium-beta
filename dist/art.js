// Reclaimed tidal foundry. These coordinates describe paint and relief on a
// plane. The same geometry is projected for all four carrier viewpoints.
const zoning = [
 'ssbppgss','sbbpcgbs','spmpcgps','pggrrgpp',
 'ppgrrggp','spmccmbs','sbppcgbs','ssgpggss'
];
const finishes = {
 s:['#a59c78','#c5b68e','#766f5e'], b:['#677673','#8b9790','#465955'],
 p:['#88928b','#a9aea0','#65736c'], c:['#748989','#a2b0a6','#50696b'],
 r:['#807e70','#ada593','#4e605c'], g:['#788580','#9aa697','#445956'],
 m:['#827c76','#a29885','#5c6261']
};
function hash(n){n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>13))>>>0)/4294967296}
export function floorArt(ctx,project,x,y){
 const kind=zoning[y][x], [base,light,shade]=finishes[kind], tile=y*8+x;
 const rng=i=>hash(Math.imul(tile+54,73856093)^Math.imul(i+7,19349663));
 const at=(u,v)=>project(x+u-.5,y+v-.5);
 function shape(coords,color,fill=true,width=1){
  ctx.beginPath();coords.forEach(([u,v],i)=>{const p=at(u,v);if(i)ctx.lineTo(Math.round(p.x),Math.round(p.y));else ctx.moveTo(Math.round(p.x),Math.round(p.y))});
  if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 }
 const path=(points,color,width=1)=>shape(points,color,false,width);
 const plate=(u,v,w,h,col)=>shape([[u,v],[u+w,v],[u+w,v+h],[u,v+h]],col);
 const speck=(u,v,w,h,col)=>{const p=at(u,v);ctx.fillStyle=col;ctx.fillRect(Math.round(p.x),Math.round(p.y),w,h)};
 plate(0,0,1,1,shade);plate(.018,.018,.964,.964,base);
 if(kind==='g'){
  plate(.11,.13,.78,.73,shade);
  for(let i=0;i<8;i++){const u=.14+i*.09;plate(u,.15,.037,.68,light);plate(u+.033,.15,.024,.68,'#62726e')}
  plate(.11,.46,.78,.045,base);
 }else if(kind==='r'){
  for(let n=0;n<4;n++)plate(.06,.08+n*.24,.88,.065,shade);
  for(const u of [.18,.72]){plate(u,0,.095,1,'#495650');plate(u+.018,0,.033,1,'#beb8a2')}
 }else if(kind==='c'){
  for(const u of [.22,.3,.37]){plate(u,0,.05,1,shade);plate(u+.012,0,.019,1,'#b0aba0')}
  plate(.17,.63,.3,.07,'#c3a371');plate(.18,.68,.27,.025,'#555950');
  for(let i=0;i<3;i++)plate(.58+i*.095,.18,.044,.16,'#bbab78');
 }else if(kind==='p'){
  const seam=.24+rng(3)*.45;
  path([[0,seam],[1,seam]],shade);path([[.57,0],[.57,seam]],shade);path([[.29,seam],[.29,1]],shade);
  if(rng(22)>.4)path([[.57,.03],[.51,.16],[.55,.23],[.47,.27]],shade);
 }else if(kind==='b'){
  for(let i=0;i<6;i++){const u=.14+(i%3)*.28,v=.24+Math.floor(i/3)*.41,w=.12+rng(i)*.12;
   shape([[u-w*.6,v],[u,v-.12],[u+w,v-.06],[u+w*.75,v+.12],[u,v+.13]],i%2?shade:'#72827c');
   path([[u-w*.6,v],[u,v-.12],[u+w,v-.06]],light)}
 }else if(kind==='s'){
  for(let i=0;i<4;i++){const u=.1+rng(i)*.35,v=.11+i*.21;path([[u,v],[u+.17,v-.035],[u+.34,v+.017]],light)}
 }else{
  for(let i=0;i<3;i++){const u=.15+i*.23;path([[u,.1],[u+.08,.43],[u,.56],[u+.1,.85]],i===1?'#9a8d9e':shade)}
 }
 if((kind==='s'||kind==='p'||kind==='m')&&rng(13)>.48){
  const u=.12+rng(28)*.25,v=.29+rng(35)*.34;
  shape([[u,v],[u+.23,v-.09],[u+.42,v+.02],[u+.31,v+.13],[u+.08,v+.16]],'#647b79');
  path([[u+.07,v+.07],[u+.16,v+.03],[u+.28,v+.04]],'#9fae9e');
 }
 for(let i=0;i<18;i++)speck(.04+rng(i+70)*.92,.05+rng(i+103)*.9,i%4===0?3:1,1,i%2?light:shade);
 if('crg'.includes(kind))for(const [u,v] of [[.06,.08],[.92,.08],[.06,.92],[.92,.92]]){speck(u,v,2,2,shade);speck(u,v,1,1,light)}
 path([[.015,.985],[.015,.015],[.985,.015]],light,.8);
}
