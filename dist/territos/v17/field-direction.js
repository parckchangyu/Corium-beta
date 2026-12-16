// Keep the local miniature's queued pose separate from the last public facing.
// A redraw at the same clock (including pause) must never advance this curve.
const arc=delta=>Math.atan2(Math.sin(delta),Math.cos(delta));
export function commandTurn(row,p,now,preview,enabled){
  const yaw=row.g.rotation.y;
  let turn=row.previewTurn;
  if(!enabled||!row.faced||!Number.isFinite(row.lastYaw)||turn&&now<turn.last){
    row.previewTurn=null;
    return;
  }
  if(!turn&&!preview)return;
  if(!turn||Math.abs(arc(yaw-turn.to))>1e-6){
    const from=row.lastYaw,delta=arc(yaw-from);
    turn=row.previewTurn={from,to:yaw,delta,at:now,span:.103+.083*Math.abs(delta)/Math.PI};
  }
  turn.last=now;
  const t=Math.min(1,(now-turn.at)/turn.span);
  if(t>=1||Math.abs(turn.delta)<1e-6){
    if(!preview)row.previewTurn=null;
    return;
  }
  row.g.rotation.y=turn.from+turn.delta*t*t*(3-2*t);
  // The eyes and shoulders arrive before the supporting leg.
  p.turnProgress=t;p.turn=turn.delta;
  p.lookAhead=Math.sin(Math.PI*t)*Math.max(-1,Math.min(1,turn.delta/1.57));
}
