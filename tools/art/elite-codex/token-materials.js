// Bake the approved bust in the token's relief material. This build-only pass
// does not introduce a model loader, a shader or an extra request in the game.
const side=448;
function surface(){
  const c=document.createElement('canvas');
  c.width=c.height=side;
  return c.getContext('2d',{willReadFrequently:true});
}
function metal(ctx,colors){
  const g=ctx.createLinearGradient(50,50,398,396);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}
function shield(ctx){
  // A pointed escutcheon with two raised rims, six studs and an enamel field.
  const path=new Path2D('M224 14 Q286 52 405 62 L393 226 Q384 346 224 434 Q64 346 55 226 L43 62 Q162 52 224 14 Z');
  const brass=['#8d5e23','#fff6cb','#bb853f','#ffdf91','#8f5a24','#fae2a1','#765028'];
  const bevel=['#2a1912','#846232','#35221a','#9d7d4d','#301d11'];
  function plate(scale,fill){
    ctx.save();ctx.translate(224,224);ctx.scale(scale,scale);ctx.translate(-224,-224);
    ctx.fillStyle=fill;ctx.fill(path);ctx.restore();
  }
  const enamel=ctx.createRadialGradient(178,118,18,220,210,218);
  ['#465167','#292f41','#151a25','#080d14'].forEach((c,i)=>enamel.addColorStop(i/3,c));
  for(const [s,color] of [[1,'#150e0b'],[.989,metal(ctx,brass)],[.966,metal(ctx,bevel)],[.949,metal(ctx,brass)],[.892,'#35251a'],[.877,metal(ctx,brass)],[.866,enamel]])plate(s,color);
  ctx.save();ctx.clip(path);
  for(const sign of [-1,1]){
    ctx.save();ctx.translate(224,0);ctx.scale(sign,1);
    for(let i=0;i<6;i++){
      const y=132+i*30;
      ctx.strokeStyle='#f6d69c68';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.moveTo(130-i*5,y);ctx.quadraticCurveTo(135-i*5,y+17,120-i*5,y+30);
      ctx.quadraticCurveTo(107-i*5,y+16,130-i*5,y);ctx.stroke();
    }
    for(const [x,y] of [[160,78],[149,222],[82,353]]){
      const g=ctx.createRadialGradient(x-2,y-3,0,x,y,7);
      ['#ffffdf','#d6a456','#714421','#170f0a'].forEach((c,i)=>g.addColorStop(i/3,c));
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,7,0,2*Math.PI);ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle=metal(ctx,brass);
  ctx.fill(new Path2D('M194 53 L212 62 L224 41 L236 62 L254 53 L246 76 H202 Z M202 79 H246 V83 H202 Z'));
  ctx.fill(new Path2D('M224 354 L241 375 L224 397 L207 375 Z'));
  ctx.fillStyle='#511827';ctx.fill(new Path2D('M224 361 L235 375 L224 389 L213 375 Z'));
  ctx.fillStyle='#d56b61';ctx.fill(new Path2D('M224 361 L222 374 L213 375 Z'));ctx.restore();
  let seed=137;
  const pixels=ctx.getImageData(0,0,side,side),data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*(data[i]>80?34:13);
    for(let c=0;c<3;c++)data[i+c]+=grain;
  }
  ctx.putImageData(pixels,0,0);
}
const encode=ctx=>ctx.canvas.toDataURL('image/webp',.96).split(',')[1];
export async function pressToken(id,model){
  const royal=id[0]==='M',base=surface(),cast=surface();
  if(royal)shield(base);
  else{
    const leaf=new Image();leaf.src='./territos/v17/tokens/astra-back.webp';await leaf.decode();
    base.save();base.translate(side,0);base.scale(-1,1);base.drawImage(leaf,0,0,side,side);base.restore();
  }
  const back=id==='M01'?encode(base):null;
  const width=royal?302:282;
  cast.drawImage(model,(side-width)/2,royal?74:69,width,width);
  const relief=cast.getImageData(0,0,side,side),rgb=relief.data;
  const texture=base.getImageData(0,0,side,side).data;
  const light=new Float32Array(side*side);
  for(let i=0;i<light.length;i++){
    const j=4*i;
    light[i]=(.25*rgb[j]+.65*rgb[j+1]+.1*rgb[j+2])/255;
  }
  const palette=royal?[[35,22,18],[178,135,76],[255,247,213]]:[[7,35,27],[121,151,74],[249,234,144]];
  for(let i=0;i<light.length;i++){
    const j=i*4;
    if(!rgb[j+3])continue;
    const x=i%side,y=Math.floor(i/side);
    // Fade shoulders into the tapered field. Keep antlers inside the leaf.
    const taper=royal?Math.min(134,133-(y-245)*.49):Math.min(115,52+(y-70)*.65,120-(y-246)*.79);
    const edge=Math.min(taper-Math.abs(x-224),y-(royal?83:60),(royal?350:333)-y);
    const feather=Math.max(0,Math.min(1,edge/(y>265?35:14)));
    const sheen=(light[i+side+1]-light[i-side-1])*.86;
    const v=Math.min(1,Math.max(0,light[i]*1.18+sheen+(texture[j+1]-40)/560));
    const b=v<.5?0:1,t=v*2-b;
    for(let c=0;c<3;c++)rgb[j+c]=palette[b][c]*(1-t)+palette[b+1][c]*t;
    rgb[j+3]*=feather*texture[j+3]/255*.96;
  }
  cast.putImageData(relief,0,0);
  base.globalCompositeOperation='source-atop';base.shadowColor='#060a07e6';base.shadowBlur=5;
  base.shadowOffsetX=2;base.shadowOffsetY=4;base.drawImage(cast.canvas,0,0);
  return {token:encode(base),back};
}
