// Use the visible troop pose (including lane/rig offsets), then the exact
// hatch transform used for ordinary receipts. No targeting or path changes.
function drawFinaleCargo(i,e,current,time,showcase){
  i.finaleCargo=0;
  if(showcase||e.preview||i.input.id!=='stage'||!current.corium||typeof BattleFinale==='undefined')return;
  const info=BattleFinale.read(current,CFG.goal);
  BattleFinale.hud(current,info,e.reduced);
  globalThis.CoriumFinaleSound?.update(current,info.pressure);
  if(globalThis.CORIUM_VIEW?.particles===false)return;
  const gold=0xffdb82;
  for(const t of info.loads){
    const row=i.actorsByUnit.get(t);
    if(!row?.g.visible)continue;
    i.finaleCargo++;
    const foot=row.g.position.clone(),chip=row.cargo?.visible?
      row.cargo.getWorldPosition(new T.Vector3()):foot.clone().add(new T.Vector3(0,.42,0));
    const beat=e.reduced?.5:.5+.5*Math.cos(time*4.55);
    foot.y+=.052;
    pulse(i,foot,gold,.255+.04*beat,.52+beat*.26);
    spark(i,chip,gold,.104+beat*.027,.70);
    if(!e.reduced){
      chip.y+=.15+.032*beat;
      spark(i,chip,0xfff4d4,.04+.014*beat,.84);
    }
  }
  if(!info.deposits.length||e.sequence?.kind!=='result'||e.reduced)return;
  const age=e.sequence.age;
  // A single arcing trail per final load. Impact rings are shared per ship
  // even if several troopers unload in the same simulation step.
  const hit=new Set();
  for(const t of info.deposits){
    const ship=i.ships[t.side];if(!ship)continue;
    const to=ship.g.localToWorld(new T.Vector3(0,ship.size.y*.48,0));
    const start=worldFoot(e,t,t.lane);start.y+=.30;
    const arc=n=>{
      const p=clamp(n),q=start.clone().lerp(to,p*p*(3-2*p));
      q.y+=Math.sin(p*Math.PI)*.66;
      return q;
    };
    const travel=(age-.07)/.62;
    if(travel<1){
      const tip=arc(travel);
      spark(i,tip,0xfff3bd,.125,.98);
      spark(i,tip,0xce8fff,.18,.33);
      for(let k=0;k<4;k++){
        const a=travel-k*.055;
        if(a>0)beam(i,arc(a),arc(a-.055),k<2?gold:0xc498ff,.037-.006*k,.85-.16*k);
      }
    }else if(!hit.has(t.side)){
      hit.add(t.side);
      const p=clamp((age-.69)/.55),fade=(1-p)**2;
      pulse(i,to,gold,.17+.90*p,fade);
      pulse(i,to,0xb89aff,.15+.57*p,fade*.83,true);
      spark(i,to,0xffebb0,.25*fade,fade);
      for(let k=0;k<7;k++){
        const a=k*2.4;
        const q=to.clone().add(new T.Vector3(Math.cos(a)*p*.49,Math.sin(p*Math.PI)*(.24+.06*k),Math.sin(a)*p*.49));
        spark(i,q,k%2?gold:0xf5dcff,.057*(1-p),1-p);
      }
    }
  }
}
