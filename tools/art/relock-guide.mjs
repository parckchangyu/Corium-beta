// The installed guide only reads existing decisions. Never send a skill,
// consume a cast, change a tile lock or change an attack receipt here.
export function makeRelockGuide(){
  const movers=new Set(['evade','dash','swap','breakthrough']);
  function options(unit,only){
    const order=unit?.order,aim=unit?.pursuitAim||order;
    if(!aim?.followWindow||!unit.live||unit.side!==0||state.phase!=='action'||state.pause||
      state.winner!=null||order?.kind!=='attack'||currentCommand(unit)!=='attack'||
      unit.attackClosed||!(order.remaining>0))return [];
    const enemy=state.captains.find(other=>other.live&&other.side!==unit.side&&
      other.id===aim.originalId&&other.deployment===aim.originalDeployment);
    if(!enemy||!dist(aim.to,enemy))return [];

    // Only four possible final squares, including an ally for an exchange.
    // Use the same aim resolution and validation as an actual field tap.
    const adjacent=neighbors(enemy.x,enemy.y).filter(p=>dist(p,unit)>0&&
      valid(p.x,p.y)&&!inHomeBerth(unit,p)&&lineOfSight(p,enemy));
    const out=[];
    for(const base of FieldAbilities.activeList(unit)){
      if(!movers.has(base.effect)||only&&only!==base.id)continue;
      // Querying a cooling skill's progress would advance the shared clock.
      if(state.cooldowns[FieldAbilities.key(unit)+'/'+base.id]?.round>state.round)continue;
      if(base.effect==='breakthrough'&&!state.royalMarks?.length)continue;
      const skill=FieldAbilities.skillFor(unit,base.id);
      for(const cell of adjacent){
        const target=SeasonActives.targetAt(unit,skill,cell);
        if(target&&FieldAbilities.valid(unit.side,unit,target,skill.id))
          out.push({skill:skill.id,cell});
      }
    }
    return out;
  }
  function portrait(row,unit){
    const b=row.firstElementChild;
    const count=unit?.order?.remaining;
    const value=count&&options(unit).length?String(count):'';
    if((b.dataset.relock||'')===value)return;
    const effects=row.querySelector('.slotEffects');
    if(!value){
      delete b.dataset.relock;delete effects.dataset.relock;
      b.removeAttribute('aria-description');
      return;
    }
    b.dataset.relock=value;
    effects.dataset.relock='재조준 '+value+'타';
    b.setAttribute('aria-description','이동기로 재조준 가능 · 남은 타격 '+value+'회');
  }
  function buttons(modal,unit){
    const legal=options(unit);
    for(const b of modal.querySelectorAll('[data-skills]')){
      const enabled=legal.some(x=>x.skill===b.dataset.skills);
      if(b.hasAttribute('data-relock')===enabled)continue;
      b.toggleAttribute('data-relock',enabled);
      if(enabled)b.setAttribute('aria-description','재조준 가능');
      else b.removeAttribute('aria-description');
    }
  }
  function paint(g,e,unit,id){
    // Recompute during targeting even if the player opened the skill before
    // the first graze. The exact projected top face also follows orbit/relief.
    for(const {cell:p} of options(unit,id)){
      const corners=e.tileOutline(p.x,p.y),c=e.gridPoint(p.x,p.y);
      g.save();g.lineJoin='round';
      for(const ratio of [.94,.71]){
        g.beginPath();
        corners.forEach(({x,y},i)=>{
          const a=c.x+(x-c.x)*ratio,b=c.y+(y-c.y)*ratio;
          if(i)g.lineTo(a,b);else g.moveTo(a,b);
        });
        g.closePath();
        g.strokeStyle='#093c3fd9';g.lineWidth=Math.max(3,4.1*e.scale);g.stroke();
        g.strokeStyle='#91ffda';g.lineWidth=Math.max(1.5,2.25*e.scale);g.stroke();
      }
      g.restore();
    }
  }
  return Object.freeze({options,portrait,buttons,paint});
}

export async function installRelockGuide(patch,one){
  await patch('territos/v17/tactics.js',s=>{
    const row='portrait(row,u,side,i);',skills='CaptainHUD.sync(cp,m);';
    s=one(s,row,row+'if(!side)RelockGuide.portrait(row,u);');
    s=one(s,skills,skills+'RelockGuide.buttons(m,cp);');
    return 'const RelockGuide=('+makeRelockGuide.toString()+')();\n'+s;
  });
  await patch('territos/v16/world.js',s=>{
    const end="      }else if(planning&&selection.mode==='move'){";
    return one(s,end,
      "        if(!planning&&current===state&&typeof RelockGuide!=='undefined')RelockGuide.paint(g,e,selection,skill.id);\n"+end);
  });
  await patch('territos/v17/three-theme.css',s=>s+`
/* A steady ring leaves critical HP borders, incoming damage and cue icons
   visible. The count occupies only the existing status row beside the image. */
#app #left .slotWrap>button[data-slot][data-relock]{
  box-shadow:0 0 0 1.6px #91ffda,0 0 7px #4ee7b98c
}
#app #left .slotWrap>button.active[data-relock]{outline-offset:2px}
#app #left .slotDetails .slotEffects[data-relock]{grid-auto-columns:max-content}
#app #left .slotEffects[data-relock]::after{
  content:attr(data-relock);pointer-events:none;align-self:center;
  color:#a2ffda;background:#0a3031ed;border-radius:3px;
  padding:0 4px;font:750 clamp(9px,2.7dvh,12px)/1.25 system-ui;
  white-space:nowrap;letter-spacing:-.035em;font-variant-numeric:tabular-nums
}
#app #modal.eliteDock .commandActions button[data-skills][data-relock]{
  color:#a2ffda;box-shadow:inset 0 0 0 1.5px #91ffda;background-color:#15433f
}
`);
}
