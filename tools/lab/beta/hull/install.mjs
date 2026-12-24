// Range is evaluated in cells. The lock, queued line and strike terminate on
// the rendered ship, whose clearance varies with faction and camera rotation.
export async function installHull(patch,one){
  await patch('territos/v16/world.js',s=>{
    s=one(s,"if(!basicAttackSight(from,target,cp.order.structure==='rock',null,cp))continue;",`const hull=cp.order.structure==='carrier';
        if(hull?!carrierAim(cp,cp.order.side,from):!basicAttackSight(from,target,cp.order.structure==='rock',null,cp))continue;`);
    s=one(s,"const a=e.gridPoint(from.x,from.y),b=e.gridPoint(target.x,target.y);",
      "const a=e.gridPoint(from.x,from.y),b=hull?pose(e,cp.order.side):e.gridPoint(target.x,target.y);");
    s=one(s,"}else if(!basicAttackSight(attackOrigin(u),aim,u.order.structure==='rock',null,u))continue;",
      `}else if(u.order.structure==='carrier'){
          if(!carrierAim(u,u.order.side))continue;
        }else if(!basicAttackSight(attackOrigin(u),aim,u.order.structure==='rock',null,u))continue;`);
    s=one(s,"const p=e.gridPoint(aim.x,aim.y),r=6*s;",
      "const p=u.order.structure==='carrier'?pose(e,u.order.side):e.gridPoint(aim.x,aim.y),r=6*s;");
    return one(s,`g.strokeStyle='#ffb37e';g.lineWidth=2*s;g.beginPath();g.ellipse(p.x,p.y-13*s,26*s,10*s,0,0,Math.PI*2);g.stroke();`,
      `g.strokeStyle='#ffb37e';g.lineWidth=Math.max(1.5,2*s);g.beginPath();
      if(target&&p.visual?.hull?.length){
        const points=p.visual.hull;
        const left=Math.min(...points.map(q=>q.x)),right=Math.max(...points.map(q=>q.x));
        const top=Math.min(...points.map(q=>q.y)),bottom=Math.max(...points.map(q=>q.y));
        const d=Math.min(9*s,(bottom-top)*.22);
        for(const x of [left,right])for(const y of [top,bottom]){
          g.moveTo(x+(x===left?d:-d),y);g.lineTo(x,y);g.lineTo(x,y+(y===top?d:-d));
        }
      }else g.ellipse(p.x,p.y,26*s,10*s,0,0,Math.PI*2);
      g.stroke();`);
  });
  await patch('assets/three/strike-art.js',s=>{
    s=one(s,'export function drawStrike(sh,t,row,{point,lanePoint,','export function drawStrike(sh,t,row,{point,lanePoint,bay,');
    return one(s,`const a=point(sh.x,sh.y,.46),target=sh.targetLane!=null&&lanePoint?
   lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.467);`,
      `const hull=sh.tx<0||sh.tx>7||sh.ty<0||sh.ty>7;
 const a=point(sh.x,sh.y,.46),target=(hull?bay?.(1-sh.side):null)??(sh.targetLane!=null&&lanePoint?
   lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.467));`);
  });
}
