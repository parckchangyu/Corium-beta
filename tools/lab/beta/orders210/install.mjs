// One summary of the selected friendly unit's committed sequence. Never look
// at opponents, pending gestures or the unconfirmed route under a drag.
export function orderStrip(dock,unit,scene,resolveSkill){
  let strip=dock.querySelector('.orderStrip');
  const keys=scene.phase==='command'&&scene.winner==null&&scene.matchMode!=='tutorial'&&
    unit.live&&unit.side===0&&!unit.mode?unit.commands:null;
  if(!keys?.length){
    strip?.remove();
    return;
  }
  const steps=unit.route?.length||0;
  const signature=[unit.id,steps,unit.order?.structure||'',...keys].join('|');
  if(strip?.dataset.sequence===signature)return;
  const doc=dock.ownerDocument;
  if(!strip){
    strip=doc.createElement('div');
    strip.className='orderStrip';
    strip.setAttribute('role','status');
    strip.setAttribute('aria-atomic','true');
    dock.append(strip);
  }
  const fragments=[],words=[];
  for(const key of keys){
    let label,kind=key;
    if(key==='guard')label='경계';
    else if(key==='move')label=steps?'이동 '+steps+'칸':'제자리';
    else if(key==='withdraw')label='철수';
    else if(key==='attack')label=unit.order?.structure==='carrier'?'캐리어 공격':
      unit.order?.structure==='rock'?'바위 공격':'공격';
    else if(key.startsWith('skill/')){
      label=resolveSkill(unit,key.slice(6))?.name||'스킬';kind='skill';
    }else continue;
    if(words.length){
      const arrow=doc.createElement('i');
      arrow.setAttribute('aria-hidden','true');arrow.textContent='→';fragments.push(arrow);
    }
    const node=doc.createElement('span');
    node.dataset.step=kind;node.textContent=label;fragments.push(node);words.push(label);
  }
  if(!words.length){strip.remove();return}
  strip.replaceChildren(...fragments);strip.dataset.sequence=signature;
  strip.setAttribute('aria-label','예약 순서 '+words.join(', '));
}

// Use projected segment lengths. An edge-on or shortened segment never
// extends into the neighbouring tile. No endpoint, tile or pick geometry.
export function orderChevron(g,a,b,s,attack){
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(!(length>10&&s>0))return;
  const size=Math.min(length*.19,6.5,Math.max(3.1,4.2*s));
  const at=attack?.57:.5;
  g.save();g.translate(a.x+at*dx,a.y+at*dy);g.rotate(Math.atan2(dy,dx));
  g.setLineDash([]);g.lineJoin='round';g.lineCap='round';g.globalAlpha=.98;
  g.beginPath();g.moveTo(-size*.58,-size*.81);g.lineTo(size*.61,0);g.lineTo(-size*.58,size*.81);
  g.strokeStyle='#081c26';g.lineWidth=Math.max(3.2,size*.98);g.stroke();
  g.strokeStyle=attack?'#ffb38a':'#e5f5b4';g.lineWidth=Math.max(1.8,size*.52);g.stroke();
  g.restore();
}

const style=`
/* Float above the existing dock. Its .8 scale, button grid, touch rectangles
   and the layout of the map overlays are deliberately unchanged. */
#app #modal.open.eliteDock .orderStrip{
  display:flex;align-items:center;justify-content:center;position:absolute;left:50%;
  bottom:calc(100% + 7px);transform:translateX(-50%);box-sizing:border-box;
  width:max-content;max-width:min(68vw,96%);pointer-events:none;user-select:none;
  gap:clamp(4px,.85vw,10px);padding:4px 10px;border-radius:3px;
  background:linear-gradient(90deg,#051727cd,#071e31f5 26%,#071e31f5 74%,#051727cd);
  color:#edf8ff;font:700 clamp(13px,1.6vw,15px)/1.18 system-ui;
  text-shadow:0 1px 2px #04131e;letter-spacing:-.025em;white-space:nowrap
}
#app #modal.open.eliteDock .orderStrip span{display:block;min-width:0;text-overflow:ellipsis;overflow:hidden}
#app .orderStrip [data-step=move]{color:#e5f5b4}
#app .orderStrip [data-step=attack]{color:#ffb38a}
#app .orderStrip [data-step=skill]{color:#a5f8f1}
#app .orderStrip [data-step=guard]{color:#9cdaff}
#app .orderStrip i{flex:none;color:#abc8d6;font-style:normal}
#app #modal.open.eliteDock .orderStrip [data-step=move]{flex:none}
#app:is([data-training],.draggingToken,.fieldReel) #modal.open.eliteDock .orderStrip,
#app:has(#elitePopover,#heldSkillTip:not([hidden]),#aimCancel:not([hidden]),#drawer.open,#battleTools:not([hidden]),#outcomeLayer[open]) #modal.open.eliteDock .orderStrip{display:none}
@media(max-width:500px){
  /* The narrow layout has two rows of buttons. Retain the bottom safe
     area and let the dock grow up to contain both complete hit boxes. */
  #app #modal.open.actionDock.eliteDock{max-height:none}
  #app #modal.open.eliteDock .orderStrip{gap:3px;padding-inline:5px;max-width:62vw;bottom:calc(100% + 15px)}
}
`;

export function installOrders210(read,write){
  const tactics='territos/v17/tactics.js',world='territos/v16/world.js',css='beta-portal.css';
  function patch(src,key,after){
    if(src.split(key).length!==2)throw Error('orders210 hook missing or ambiguous '+key.slice(0,64));
    return src.replace(key,()=>after);
  }
  let dock=read(tactics),board=read(world);
  const caption='function syncCaptain(){';
  dock=patch(dock,caption,orderStrip+'\n'+caption);
  const live='  CaptainHUD.sync(cp,m);';
  dock=patch(dock,live,live+'\n  orderStrip(m,cp,state,(unit,id)=>FieldAbilities.skillFor(unit,id));');
  const plans='  function plannedMoveVisuals(scene,showcase){';
  board=patch(board,plans,orderChevron+'\n'+plans);
  const turn='          g.translate((a.x+b.x)/2,(a.y+b.y)/2);g.rotate(angle);';
  board=patch(board,turn,`          if(focused&&current.matchMode!=='tutorial'){
            g.restore();orderChevron(g,a,b,s,false);
            previous=tile;continue;
          }
`+turn);
  const fire="        g.save();g.strokeStyle='#ffac83';g.globalAlpha=focused?.96:.62;g.setLineDash([4*s,3*s]);g.lineWidth=Math.max(1,1.45*s);\n        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.restore();";
  board=patch(board,fire,fire+"\n        if(focused&&current.matchMode!=='tutorial')orderChevron(g,a,b,s,true);");
  const skin=read(css);
  if(skin.includes('.orderStrip'))throw Error('orders210 already installed');
  write(tactics,dock);write(world,board);write(css,skin+style);
}
