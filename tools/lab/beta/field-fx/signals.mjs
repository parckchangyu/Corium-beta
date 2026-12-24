// Draw in tactical board coordinates after 3D combat art. This closure owns
// the inspected hauler, never an order, hit record or match save.
export const fallLead=.42,fallTravel=.32;
export function createFieldSignals(landing){
  const focus=new WeakMap();
  let info={};
  function inspect(s,e,x,y){
    if(s.environment?.kind!=='none'||s.phase==='ended')return;
    let worker,nearest=1;
    for(const t of s.troops){
      if(t.side||t.hp<=0)continue;
      const hud=globalThis.CoriumThree?.unitHud?.(t);
      if(hud?.hidden)continue;
      const pos=CombatArt.position(t,e.time),p=CombatArt.foot(e,pos.x,pos.y,t.lane);
      const dx=(x-p.x)/Math.max(10,11*e.scale),dy=(y-p.y+11*e.scale)/Math.max(13,15*e.scale);
      const score=dx*dx+dy*dy;
      if(score<=nearest){nearest=score;worker=t}
    }
    if(worker)focus.set(s,{worker});
  }

  // Project a frozen public board, rechecking contact and the same next-step
  // detour as troopStep. A detour can return to a previous cell so stop at
  // cycles. Do not advance work, orePath caches or simulation time.
  function haul(s,t){
    if(t.mode!=='back'||t.returnedRound===s.round||t.activeEffects?.bind?.until>s.elapsed)return [];
    const goals=border(s.site[t.side]),field=buildOreDistances(goals),seen=new Set();
    const rivals=s.troops.filter(u=>u.side!==t.side&&canHoldTrooperContact(u));
    const blocked=new Set(s.captains.filter(u=>u.live&&u.side!==t.side).map(cellKey));
    const route=[];let at=t,detour;
    while(field[cellKey(at)]>0&&!seen.has(cellKey(at))){
      if(rivals.some(u=>trooperCanReach(at,u)))break;
      seen.add(cellKey(at));
      const step=d=>neighbors(at.x,at.y).find(p=>p.x>=0&&p.y>=0&&p.x<8&&p.y<8&&d[cellKey(p)]===d[cellKey(at)]-1);
      let next=step(field);
      if(next&&blocked.has(cellKey(next))){
        detour??=buildOreDistances(goals,blocked);
        next=detour[cellKey(at)]>0?step(detour):null;
      }
      if(!next||seen.has(cellKey(next)))break;
      route.push(next);at=next;
    }
    return route;
  }

  function draw(g,e,s,time,selected,w,h){
    info={};
    const env=s.environment;
    if(!env||s.phase==='ended')return;
    const k=Math.max(.77,Math.min(1.52,e.scale)),tau=2*Math.PI;
    const mix=(p,q,r)=>({x:p.x+(q.x-p.x)*r,y:p.y+(q.y-p.y)*r});
    g.save();g.lineJoin=g.lineCap='round';
    function ink(color,width){
      g.strokeStyle='#141c26cb';g.lineWidth=width*k+1.7;g.stroke();
      g.strokeStyle=color;g.lineWidth=width*k;g.stroke();
    }
    function path(points){
      points.forEach((p,i)=>g[i?'lineTo':'moveTo'](p.x,p.y));
    }
    const low=globalThis.CORIUM_VIEW?.quality==='low';
    const still=e.reduced||low||globalThis.CORIUM_VIEW?.particles===false;
    const inspected=focus.get(s);
    if(inspected){
      const t=inspected.worker;
      if(selected||selectedTag||popup||!s.troops.includes(t)||t.hp<=0||env.kind!=='none')focus.delete(s);
      else{
        // Refresh on actual blocker or depot changes, never every render.
        const key=[env.revision,s.site[t.side],s.round,t.mode,cellKey(t),t.activeEffects?.bind?.until>s.elapsed,
          ...s.troops.filter(u=>u.side&&u.hp>0).map(cellKey),'-',...s.captains.filter(u=>u.side&&u.live).map(cellKey),
          '-',...s.wallCells].join('/');
        if(key!==inspected.key){inspected.route=haul(s,t);inspected.key=key}
        const route=inspected.route,pos=CombatArt.position(t,time),p=CombatArt.foot(e,pos.x,pos.y,t.lane);
        const points=route.map(v=>e.gridPoint(v.x,v.y));
        const cargo=t.mode==='back',color=cargo?'#f2c9ff':'#9df8e4';
        if(points.length){
          g.save();g.setLineDash([5*k,4*k]);g.lineDashOffset=still?0:-time*18*k;
          g.beginPath();path([p,...points]);ink(color,2);g.restore();
          const q=points.at(-1);g.beginPath();g.ellipse(q.x,q.y,5*k,3*k,0,0,tau);ink(color,1.8);
        }
        g.beginPath();g.ellipse(p.x,p.y,13*k,6.8*k,0,0,tau);ink(color,1.7);
        const label=cargo?'귀환 중 · 미입고 '+t.carry:t.mode==='mining'?'채굴 중':t.mine==null?'대기 중':'광산 이동 중';
        const hud=globalThis.CoriumThree?.unitHud?.(t)?.bar;
        const size=Math.max(11,Math.round(k*12));
        g.font='700 '+size+'px system-ui';g.textBaseline='middle';g.textAlign='center';
        const half=g.measureText(label).width/2+7,bx=Math.min(w-half-6,Math.max(half+6,p.x));
        let by=(hud?.y??p.y-33*e.scale)-21*k;
        if(by<52)by=Math.min(h-32,p.y+24*k);
        g.beginPath();g.roundRect(bx-half,by-size*.9,half*2,size*1.8,5*k);
        g.fillStyle='#0b1b2af2';g.fill();g.strokeStyle=color;g.lineWidth=1;g.stroke();
        g.fillStyle=color;g.fillText(label,bx,by+.4);
        info.haul={label,route};
      }
    }
    if(env.kind==='vein'){
      for(const idx of [env.next,env.current]){
        const tile=s.mines[idx];if(idx==null||!tile)continue;
        const active=idx===env.current,[x,y]=tile,edges=e.tileOutline(x,y);
        const glow=still?.55:(1+Math.sin(3*time))*.5;
        g.save();g.beginPath();path(edges);g.closePath();
        if(active){
          g.fillStyle='rgba(81,255,197,'+(.065+glow*.09)+')';g.fill();
          ink('#92ffd6',1.7+glow*.82);
          info.resonant=idx;
        }else{
          g.setLineDash([5*k,4*k]);ink('#e3c3ff',1.25);
          info.next=idx;
        }
        g.restore();
      }
    }
    if(env.kind==='rockfall'){
      const falling=info.falling=[];
      for(const rock of env.rocks){
        if(rock.hp<=0||rock.at==null||time<rock.at||time-rock.at>=landing)continue;
        const {x,y}=rock,edges=e.tileOutline(x,y),center=e.gridPoint(x,y);
        falling.push(cellKey(rock));
        g.beginPath();
        for(let j=0;j<4;j++){
          const a=edges[j],b=edges[(j+1)%4];
          path([a,mix(a,b,.38),mix(mix(a,b,.52),center,.27),mix(a,b,.6),b]);
        }
        ink('#ffbf6d',2.6);
        // The engine has already reserved this cell. Telegraph that fact
        // before the physical drop without revealing future random picks.
        const a=still?1:Math.min(1,(time-rock.at)/landing);
        g.beginPath();
        for(const p of edges){
          const outer=mix(center,p,.59-.18*a),inner=mix(center,p,.28-.10*a);
          path([outer,inner]);
        }
        ink('#ffe0a3',2.1);
      }
    }

    // Use the very route the 3D ghost and command renderer are presenting.
    // Never infer hazards from a seed or include undisclosed enemy traps.
    const zone=env.warning;
    if(zone){
      const route=selected?.live&&!selected.side&&(selected.mode==='move'||!selected.mode)
        ?e.plannedMoves.get(selected):null;
      const danger=info.exposed=[];
      const late=s.phase==='action'&&s.left<=2;
      const shade=late&&!still?.5+.5*Math.sin(time*7):.65;
      const lo=zone.x,top=zone.y,end=lo+zone.size,bottom=top+zone.size;
      for(let y=top;y<bottom;y++)for(let x=lo;x<end;x++){
        const crossed=route?.some(p=>p.x===x&&p.y===y);
        if(!crossed&&!late&&!still)continue;
        const corners=e.tileOutline(x,y),center=e.gridPoint(x,y);
        const edges=[y===top,x===end-1,y===bottom-1,x===lo];
        g.beginPath();
        for(let j=0;j<4;j++){
          if(!edges[j]&&!crossed)continue;
          const a=corners[j],b=corners[(j+1)%4];
          path([mix(a,b,.04),mix(a,b,.96)]);
          if(still||crossed)for(const d of [.26,.72]){
            const from=mix(a,b,d);
            path([from,mix(from,center,.19)]);
          }
        }
        ink(crossed?'#ffe291':'#ffa475',crossed?2.6:late?1.75+shade:1.3);
        if(!crossed)continue;
        danger.push(x+y*8);
        const stop=route.at(-1);
        if(x===stop.x&&y===stop.y){
          info.exposedEnd=cellKey(stop);
          // Only a unit still here at the end of action takes the pulse.
          // Ring the destination and use simple slashes for transit cells.
          g.beginPath();g.ellipse(center.x,center.y,12*k,8*k,0,0,tau);
          ink('#ff9867',1.9);
        }
        // Two compact slash cuts leave the destination icon and path visible.
        g.beginPath();
        for(const n of [-1,1]){
          const x=center.x+n*4*k,y=center.y;
          g.moveTo(x-2*k,y+5*k);g.lineTo(x+2*k,y-5*k);
        }
        ink('#ffdb7a',2.7);
      }
    }
    // These circles read the actual remaining status. An existing, longer
    // bind or a propagated mark is never drawn with a fresh two-second timer.
    for(const u of s.captains){
      if(!u.live||!u.activeEffects)continue;
      const {mark,bind}=u.activeEffects;
      for(const status of [mark,bind]){
        if(!status||!(status.until>time)||status===bind&&status.id!=='FB01')continue;
        const root=status===bind,remain=status.until-time;
        const at=CombatArt.position(u,time),p=CombatArt.foot(e,at.x,at.y,u.lane);
        const radius=(root?15:19)*k;
        g.beginPath();g.ellipse(p.x,p.y,radius,radius*.55,0,-Math.PI/2,-Math.PI/2+tau*Math.min(1,remain/2));
        ink(root?'#ffb465':'#92ebff',1.8);
        (info.timers??=[]).push({kind:root?'bind':'mark',id:u.id,remain});
      }
    }
    g.restore();
  }
  return {draw,inspect,clear:s=>focus.delete(s),info:()=>info};
}

export function world(s,one){
  s=one(s,'const TerritosWorld = (() => {','const TerritosWorld = (() => {\n'+createFieldSignals+'\n  const fieldSignals=createFieldSignals('+(fallLead+fallTravel)+');');
  s=one(s,'.24*(1-current.left/30)', '.24*clamp(1-current.left/CFG.command)');
  s=one(s,'      commandMarks(g,e,current,time);','      commandMarks(g,e,current,time);\n      fieldSignals.draw(g,e,current,time,selection,w,h);');
  return one(s,'return {tacticalView,stampUnit,skillArt,','return {fieldSignals,tacticalView,stampUnit,skillArt,');
}

// Apply the same public-event timeline to the Three.js mesh, its shadow
// and its impact dust. Reduced motion still shows the settled rock at once.
export function landingArt(s,one){
  s=one(s,'const drop=!e.reduced&&r?.at!=null?clamp((time-r.at)/.32):1;',
    `const age=r?.at!=null&&!e.reduced?time-r.at:Infinity;
    o.body.visible=age>=${fallLead};
    const drop=clamp((age-${fallLead})/${fallTravel});`);
  return one(s,'dt-(falling&&moving?.32:0)','dt-(falling&&moving?'+(fallLead+fallTravel)+':0)');
}
export function landingFloor(s,one){
  return one(s,'clamp((time-rock.at)/.32)','clamp((time-rock.at-'+fallLead+')/'+fallTravel+')');
}

export function inspection(s,one){
  s=one(s,'function handleTap(x,y) {','function handleTap(x,y) {\n  if(state)TerritosWorld.fieldSignals.clear(state);');
  const end='  if (cp) {showCaptain(cp);return}\n  hidePanels();';
  return one(s,end,end+'\n  TerritosWorld.fieldSignals.inspect(state,env,x,y);');
}
