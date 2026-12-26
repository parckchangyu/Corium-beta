// Read-only battle surfaces. No targeting, cooldown or simulation RNG calls.
const EnergyHUD=(()=>{
  const active=()=>globalThis.CoriumEnergy?.enabled()===true;
  const amount=u=>Math.max(0,Math.min(100,Math.floor(CoriumEnergy.value(u))));
  function pulse(u){
    const p=u.energyPulse;
    return p&&state.phase==='action'&&p.at<=state.elapsed&&state.elapsed-p.at<.65?p:null;
  }
  function condition(u){
    if(CoriumEnergy.stunned(u))return '기절';
    if(CoriumEnergy.casting(u))return '시전 중';
    if(pulse(u))return '발동';
    return amount(u)===100?'준비':'자동';
  }
  function chip(u){
    const id=CoriumEnergy.skill(u),s=id&&FieldAbilities.skillFor(u,id);
    if(!s)return '';
    // Using the existing info route keeps the auto skill out of the drag,
    // reservation, tap-to-cast and controller focus paths.
    return '<button type="button" data-energy-skill="'+id+'" data-info-elite="active/'+id+'" aria-label="'+s.name+' · 자동 스킬 정보">'+
      '<strong>'+icon(s.icon||'spark')+'<b></b><small></small></strong>'+
      '<span>'+s.name+'</span><i aria-hidden="true"></i></button>';
  }
  function sync(u,m){
    const card=m.querySelector('[data-energy-skill]');
    if(!card)return;
    const n=amount(u),tag=condition(u);
    if(card.dataset.energy===String(n)&&card.dataset.conditionState===tag)return;
    card.dataset.energy=String(n);
    card.dataset.conditionState=tag;
    card.style.setProperty('--energy-fill',n+'%');
    card.querySelector('b').textContent=tag;
    card.querySelector('small').textContent=n+'%';
    card.setAttribute('aria-description','에너지 '+n+' / 100 · '+tag);
  }
  function detail(s){
    const extra=CoriumEnergy.detail(s.id);
    const lead=s.brief||s.description;
    return [lead,extra].filter(Boolean).join(' · ');
  }
  function orderLine(dock,u,scene){
    let line=dock.querySelector('.orderStrip');
    if(!u.live||u.side||u.mode||scene.winner!=null||!['command','action'].includes(scene.phase)){
      line?.remove();return;
    }
    const planning=scene.phase==='command';
    const keys=u.commands||[],key=keys[0],goal=u.order;
    // Display only the one order the player actually issued. Boarding is a
    // follow-up at a friendly berth, and autonomous fire is not an order.
    let label,kind=key||'auto';
    if(key==='guard')label='경계 · 인접 8칸 방어';
    else if(key==='attack'){
      if(goal?.structure==='carrier')label='캐리어 공격';
      else if(goal?.structure==='rock')label='바위 공격';
      else{
        const occupant=goal?.to&&foeAt(u,goal.to);
        const bonus=scene.economy.tactics.predicted;
        const reward=!goal?.occupied&&bonus>1&&(planning||occupant?.id);
        label='예측 공격 · '+(reward?'엘리트 적중 시 '+bonus+'배':
          occupant?'지정 칸 고정':'적 진입 대기');
      }
    }else if(keys.includes('withdraw'))label='기지 도착 후 철수';
    else if(planning&&inOrderBerth(u,u.route?.at(-1)||u))
      label=key==='move'?'기지로 배치':'기지 대기 · 전장에 배치하세요';
    else if(!planning&&inHomeBerth(u)&&currentCommand(u)!=='move')label='기지 대기';
    else if(!planning&&u.motion?.freeAimCancelled)label='회피 후 교전';
    else{
      const n=planning?Math.floor(FieldAbilities.stat(u,'mov')):u.autoMoveLeft;
      const budget=Number.isFinite(n)?' · 자율 이동 '+Math.max(0,n)+'칸':'';
      if(planning){
        const steps=u.route?.length||0;
        label=key==='move'?(steps?'배치 '+steps+'칸':'제자리')+budget:'자동 전투'+budget;
      }else{
        kind='auto';
        label=(u.motion?.autoMove?'자동 접근':currentCommand(u)==='move'?'이동 중':
          goal?.autoAdvance&&!goal.freeDone?'자동 공격':'자동 전투')+budget;
      }
    }
    if(!planning&&Number.isFinite(u.autoShotsLeft)&&!keys.includes('withdraw'))
      label+=' · 남은 '+Math.max(0,u.autoShotsLeft)+'타';
    const signature=kind+'|'+label;
    if(line?.dataset.sequence===signature)return;
    const doc=dock.ownerDocument;
    if(!line){
      line=doc.createElement('div');line.className='orderStrip singleOrder';
      line.setAttribute('role','status');line.setAttribute('aria-atomic','true');
      line.append(doc.createElement('span'));dock.append(line);
    }
    line.firstChild.dataset.step=kind;line.firstChild.textContent=label;
    line.dataset.sequence=signature;
    line.setAttribute('aria-label',(planning&&key?'명령 예약 · ':'')+label);
  }
  function aimLabel(u,move){
    const replacing=u.commands?.length?'확정 시 교체 · ':'';
    return replacing+(move?'배치할 칸 선택':'공격할 칸 고정 · 빈칸은 진입 대기')+'　×';
  }
  function plate(g,u,b){
    const n=amount(u),r=n/100,h=Math.max(1.9,Math.min(3,b.height*.62));
    const y=b.y+b.height+1.5;
    g.fillStyle='#071327';g.fillRect(b.x-1.5,y,b.width+3,h+1);
    if(n){
      g.fillStyle=n===100?'#ffe976':'#60b6ff';
      g.fillRect(b.x,y,b.width*r,h);
      if(n<100){g.fillStyle='#c8f4ff';g.fillRect(b.x+Math.max(0,b.width*r-1),y,Math.min(1,b.width*r),h)}
    }
    if(pulse(u)||CoriumEnergy.casting(u)){
      g.fillStyle='#c6f2ff';
      g.fillRect(b.x-1.5,y-1,1.5,h+2);g.fillRect(b.x+b.width,y-1,1.5,h+2);
    }
  }
  function signs(g,u,b,t,e){
    if(state.phase!=='action')return;
    const p=pulse(u);
    // A public cast receipt is the only position we show. Never advertise
    // an enemy's hidden orders, trap sites or predicted future location.
    if(p&&!u.side&&u===selection&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
       p.id!=='FA05'&&p.id!=='SB02'&&(p.x!==u.x||p.y!==u.y)){
      const q=e.point(p.x,p.y),r=Math.max(8,Math.min(18,14*e.scale));
      g.save();g.translate(q.x,q.y);g.scale(1,.56);
      g.strokeStyle='#a7edff';g.lineWidth=2.6;
      g.globalAlpha*=e.reduced ? .9 : 1-(state.elapsed-p.at)/.65;
      for(let i=0;i<4;i++){
        g.beginPath();g.arc(0,0,r,i*Math.PI/2-.38,i*Math.PI/2+.38);g.stroke();
      }
      g.restore();
    }
    if(!CoriumEnergy.stunned(u))return;
    const cx=b.x+b.width/2,cy=b.y-8;
    const orbit=Math.min(13,b.width*.35),size=Math.min(4.5,orbit*.41);
    g.save();g.strokeStyle='#352007';g.lineWidth=1.7;g.fillStyle='#ffe573';
    for(let j=0;j<3;j++){
      const a=j*Math.PI*2/3+(e.reduced ? .4 : t*4.6);
      const x=cx+orbit*Math.cos(a),y=cy+2.7*Math.sin(a);
      g.beginPath();
      for(let k=0;k<10;k++){
        const angle=k*Math.PI/5-Math.PI/2,r=size*(k%2 ? .47 : 1);
        const px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;
        if(!k)g.moveTo(px,py);else g.lineTo(px,py);
      }
      g.closePath();g.stroke();g.fill();
    }
    g.restore();
  }
  return {active,chip,sync,detail,plate,signs,condition,orderLine,aimLabel};
})();
