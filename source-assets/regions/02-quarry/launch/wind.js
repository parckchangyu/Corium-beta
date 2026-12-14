// Call before drawing the opaque terrain, with the game's projected origin and pixels per world unit.
function valleyWind(ctx,t,view,reduced=false){
 if(reduced)return
 const {k,x,y}=view
 ctx.save();ctx.translate(x,y);ctx.scale(k,k)
 for(let i=0;i<45;i++){
  const f=(i*.618034+t*(.017+(i%5)*.002))%1
  const u=32*f-16,v=7*Math.sin(i*97)+Math.sin(i+t*.55)*.31
  ctx.save();ctx.translate(u,v);ctx.rotate(-.18+.19*Math.sin(i+t*.2));ctx.scale(2.3+i%4,.38+.19*(i%6))
  let g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(255,198,147,.21)');g.addColorStop(.55,'rgba(243,176,132,.085)');g.addColorStop(1,'rgba(255,176,133,0)')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 for(let j=0;j<310;j++){
  const f=(j*.75487766+t*(.012+.003*(j%6)))%1
  ctx.globalAlpha=(.39+.28*Math.sin(t*1.9+j))*Math.sin(f*Math.PI)
  ctx.fillStyle=j%4?'#ffdbad':'#ed9858'
  ctx.beginPath();ctx.arc(30*f-15,7.5*Math.cos(j*33.21)+.28*Math.sin(t+j*7)-f*1.4,.007+.004*(j%4),0,Math.PI*2);ctx.fill()
 }
 ctx.restore()
}
// Small bursts shed from the lower rock ledges. Reserve a full tile around the playing surface.
function cliffDust(ctx,t,{x,y,k},reduced){
 if(reduced)return
 ctx.save();ctx.translate(x,y);ctx.scale(k,k)
 for(const side of [-1,1]){
  for(let i=0;i<56;i++){
   const age=(t/(4.8+1.1*side)+.34*side+1.7-(i%14)*.012-Math.floor(i/14)*.22)%1
   if(age>.54)continue
   const a=age/.54, u=side*(4.16+Math.floor(i/14)*.43+.23*Math.sin(i*38.8)+.7*a),v=4.04-.49*Math.abs(u)+a*(1.22+.46*Math.cos(i))
   ctx.globalAlpha=Math.sin(Math.PI*a)*.11
   ctx.save();ctx.translate(u,v);ctx.scale(.11+.68*a,.08+.36*a)
   const g=ctx.createRadialGradient(0,0,0,0,0,1)
   g.addColorStop(0,'#ffc38a');g.addColorStop(1,'rgba(211,130,76,0)')
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
   ctx.globalAlpha=Math.sin(Math.PI*a)*.75;ctx.fillStyle=i%3?'#edb27b':'#8a4b36'
   ctx.fillRect(u+.26*Math.cos(i*7),v+a*a*.81,.019,.026)
  }
 }
 ctx.restore()
}
