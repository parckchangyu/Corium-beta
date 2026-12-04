const TerritosWorld = (() => {
  const sides = [[3.5,8.65],[8.65,3.5],[3.5,-1.65],[-1.65,3.5]];
  const hostileFactions=['union','black_comet','astra'];
  const teamColors=['#6ce1e8','#ff8f70'];
  let displayKey, displayScene;
  function anglePoint(x,y,turn) {
    for(let i=0;i<turn;i++)[x,y]=[y,7-x];
    return {x:(x-y)*42,y:(x+y-7)*23};
  }
  function camera(w,h,showcase=false) {
    if(showcase){
      const compact=h<530, left=w*(compact ? .33 : .35);
      return {x:left+(w-left)*.5,y:h*.51+6,scale:Math.max(.15,Math.min((w-left)*.97/720,h*.91/455))};
    }
    const top=h<535?34:55,bottom=h<535?30:48,left=w<900?60:110,right=w<900?9:23;
    const scale = Math.max(.15, Math.min((w-left-right)/733, (h-top-bottom)/440));
    // The 8×8 isometric deck spans 672 by 368 world pixels.
    const closeScale = Math.min(w * .88 / 672, h * 1.05 / 368);
    return {x:w*.52, y:(h+top-bottom)*.5+9, scale, defaultZoom:Math.max(1,Math.min(2.25,closeScale/scale))};
  }
  function envFor(w,h,scene,number,showcase,cam) {
    const fit=camera(w,h,showcase), rotation=(4-scene.site[0])%4;
    const scale=fit.scale*(showcase?1:Math.max(fit.defaultZoom,cam.zoom??0)), ox=fit.x+(showcase?0:cam.dx),oy=fit.y+(showcase?0:cam.dy);
    return {scale,rotation,stage:number,state:scene, point(x,y){
      const p=anglePoint(x,y,rotation);return {x:ox+p.x*scale,y:oy+p.y*scale};
    }};
  }
  function pose(env,side) {
    const site=env.state.site[side], [x,y]=sides[site], at=env.point(x,y);
    const along=site%2?env.point(x,y+1):env.point(x+1,y);
    return {...at,y:at.y-16*env.scale,axis:(along.x-at.x)*(along.y-at.y)>0?1:-1,face:(along.x>at.x?1:-1)*(site===0||site===3?1:-1)};
  }
  function tableau(number, own, enemy) {
    const key=[number,own,enemy].join('/');
    if(displayScene && key===displayKey)return displayScene;
    displayKey=key;
    const prefix={union:'U',black_comet:'B',astra:'A'};
    const line=makeStage(number), used=new Set([...line.mines,...line.obstacles].map(p=>p.join('/')));
    const reserve=(x,y)=>{for(let radius=0;radius<8;radius++)for(let i=0;i<8;i++)for(let j=0;j<8;j++)
      if(Math.abs(x-i)+Math.abs(y-j)===radius&&!used.has(i+'/'+j)){used.add(i+'/'+j);return {x:i,y:j}}};
    const captains=[[prefix[own]+'01',0,3,5],[prefix[own]+'10',0,2,6],[prefix[enemy]+'09',1,5,2],[prefix[enemy]+'03',1,6,2]].map(([id,side,x,y])=>({...unitById(id),...reserve(x,y),side,live:true,curhp:unitById(id).hp}));
    const troops=[[1,5,0],[2,5,0],[4,5,0],[4,1,1],[5,1,1],[5,3,1]].map(([x,y,side],i)=>({...reserve(x,y),side,foreman:i===0||i===3,variant:i,hp:100,carry:i===2,move:0,mode:'to'}));
    displayScene={...line,site:[0,2],captains,troops,events:[]};
    return displayScene;
  }
  function tileLine(g,e,x,y,color,fill) {
    // Corners of a cell are half a step in both world directions.
    const corners=[e.point(x-.48,y-.48),e.point(x+.48,y-.48),e.point(x+.48,y+.48),e.point(x-.48,y+.48)];
    g.beginPath();corners.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}g.strokeStyle=color;g.lineWidth=Math.max(1.1,1.3*e.scale);g.stroke();
  }
  function mineMarker(g,e,tile,index,enabled) {
    const crown=TerrainArt.mineCrown(e,...tile);
    const fontSize=Math.max(9,Math.min(11,Math.round(8*e.scale)));
    g.save();g.translate(crown.x,crown.y-4);
    g.font='700 '+fontSize+'px system-ui';g.textAlign='center';g.textBaseline='alphabetic';
    const label=String(index+1);
    g.lineWidth=2.5;g.lineJoin='round';g.strokeStyle='#252032';g.strokeText(label,0,0);
    g.fillStyle=enabled?'#fff3ff':'#aeb4bc';g.fillText(label,0,0);g.restore();
  }
  function rockChips(g,p,tip,scale,dir,age){
    if(!(age>=0&&age<.27))return;
    const t=age/.27;
    g.save();g.translate(p.x+tip.x,p.y+tip.y);g.scale(scale*dir,scale);g.globalAlpha=1-t*t;
    for(let i=0;i<3;i++){
      const x=(i-1)*7*t,y=-Math.sin(Math.PI*t)*(3+i*1.8)+t*t*2;
      g.fillStyle=['#d6a2f0','#ffe6ff','#9a86b9'][i];
      g.fillRect(x,y,i===1?2.6:1.5,1.5);
    }
    g.restore();
  }
  function transferOre(g,e,p,side,age){
    if(!(age>=0&&age<.42))return;
    const t=age/.42,s=e.scale*CombatArt.troopSize,ship=pose(e,side);
    const dx=ship.x-p.x,dy=ship.y-p.y,distance=Math.hypot(dx,dy)||1;
    const reach=Math.min(distance,34*s);
    g.save();g.translate(p.x+t*reach*dx/distance,p.y-10*s+t*reach*dy/distance-9*s*Math.sin(t*Math.PI));
    g.scale(s,s);g.globalAlpha=1-t*t;
    g.fillStyle='#b469cb';g.beginPath();g.moveTo(-4,0);g.lineTo(0,-5);g.lineTo(4,-1);g.lineTo(0,4);g.closePath();g.fill();
    g.fillStyle='#ffe1fc';g.fillRect(0,-3,2,3);g.restore();
  }
  function stampUnit(g,e,u,time,trooper,showcase,ownFaction,enemyFaction) {
    const now=time, pose=showcase?u:CombatArt.position(u,now);
    const moving=!showcase && pose.moving;
    let dir=u.side?-1:1;
    if(moving || (!showcase && trooper && u.carry>0 && u.stepAt!=null))dir=e.point(u.x,u.y).x>=e.point(trooper?u.ix:u.sx,trooper?u.iy:u.sy).x?1:-1;
    const scale=e.scale*(trooper?CombatArt.troopSize:1),p=CombatArt.foot(e,pose.x,pose.y,trooper?(u.lane??u.variant):null);
    return {depth:p.y,draw(){
      if(!showcase && !trooper){
        const mine=u.side===0, active=u===selection;
        g.save();g.strokeStyle=active?'#fff0aa':teamColors[u.side];g.lineWidth=(active?2.4:1.2)*scale;
        g.globalAlpha=active?1:.78;g.beginPath();g.ellipse(p.x,p.y+1.7*scale,15*scale,6*scale,0,0,Math.PI*2);g.stroke();
        // A pair of bars belongs to the expedition, a downward chevron to its opponent.
        g.fillStyle=mine?'#d2fffa':'#ffb6a3';
        if(mine) {
          for(const dx of [-4,1])g.fillRect(p.x+dx*scale,p.y+6*scale,3*scale,2*scale);
        }else{
          g.beginPath();g.moveTo(p.x-4*scale,p.y+5*scale);g.lineTo(p.x+4*scale,p.y+5*scale);g.lineTo(p.x,p.y+9*scale);g.fill();
        }
        g.restore();
      }
      if(!showcase && trooper){
        g.save();g.strokeStyle=teamColors[u.side];g.lineWidth=Math.max(1,1.65*scale);
        g.beginPath();
        if(u.side===0)g.ellipse(p.x,p.y+1.5*scale,8.5*scale,3.4*scale,0,.2,Math.PI-.2);
        else {g.moveTo(p.x-6*scale,p.y+1.5*scale);g.lineTo(p.x,p.y+5*scale);g.lineTo(p.x+6*scale,p.y+1.5*scale)}
        g.stroke();g.restore();
      }
      if(u.boss){
        // A broken, slowly orbiting signal ring stays behind the silhouette.
        g.save();g.translate(p.x,p.y+2*scale);g.scale(scale,scale*.44);
        g.lineWidth=2;g.strokeStyle='#ffc471';
        for(let i=0;i<3;i++){
          const angle=time*.85+i*Math.PI*2/3;
          g.beginPath();g.arc(0,0,21,angle,angle+1.14);g.stroke();
        }
        g.restore();
      }
      const countering = !showcase && !trooper && u.counterUntil > now;
      const target=countering ? u.counterTarget : !moving&&e.state.phase==='action'&&e.state.time>=3 ? u.order?.target : null;
      if(target)dir=e.point(target.x,target.y).x>p.x?1:-1;
      const working=trooper&&!showcase&&u.mode==='mining'&&e.state.mineSelection[u.side][u.mine];
      if(working){
        const ore=e.state.mines[u.mine];
        dir=e.point(ore[0],ore[1]).x>p.x?1:-1;
      }
      const motion=showcase?null:CombatArt.motion(u,e,now);
      if(motion){
        g.save();g.translate(p.x+motion.dx,p.y+motion.dy);g.rotate(motion.tilt);g.translate(-p.x,-p.y);
        if(motion.facing)dir=motion.facing;
      }
      const faction=u.faction||(u.side?enemyFaction:ownFaction);
      const mining=working&&!motion?.facing;
      FigureArt.draw(g,{...p,scale:u.boss?scale*1.13:scale,unit:trooper?null:u,faction,
        trooper,foreman:u.foreman,facing:dir,time:showcase?time:now,moving,firing:!!motion?.facing,variant:u.variant||0,side:u.side,hit:!showcase && now-u.impact?.at<.10,carrying:u.carry||0,
        mining,miningPhase:mining?CombatArt.miningCycles(u.progress+(now-e.state.elapsed)*(u.workRate||0),u.variant)%1:0,
        stridePhase:moving?Math.min(1,(now-u.stepAt)/(u.stepDuration||.47)):0,
        loadPhase:u.loadedAt==null?1:Math.min(1,(now-u.loadedAt)/.38)});
      if(mining&&now-u.chippedAt<.27)rockChips(g,p,FigureArt.miningContact(faction,dir,scale),scale,dir,now-u.chippedAt);
      if(trooper&&!showcase&&now-u.unloadedAt<.42)transferOre(g,e,p,u.side,now-u.unloadedAt);
      if(motion)g.restore();
      if(!showcase){
        const note=u.feedback&&now-u.feedback.at<1.2?u.feedback:null;
        const hit=u.lastDamage,age=note?now-note.at:now-hit?.at;
        if(note||age<.48){
          g.save();g.globalAlpha=note?1:Math.max(0,1-age/.48);g.textAlign='center';
          g.font='bold '+Math.max(10,11*scale)+'px system-ui';g.lineWidth=2.6;g.strokeStyle='#13232b';g.fillStyle=note?'#ffe3a2':'#fff2de';
          const text=note?note.text:'−'+hit.amount,y=p.y-(trooper?37:64)*scale-age*12;
          g.strokeText(text,p.x,y);g.fillText(text,p.x,y);g.restore();
        }
      }
      if(!showcase && !trooper){
        const width=(u.boss?32:25)*scale, height=Math.max(2,2.8*scale);
        const ypos=p.y-(u.faction==='astra'?53:47)*scale*(u.boss?1.13:1);
        g.fillStyle='#1a292ee8';g.fillRect(p.x-width/2-1,ypos-1,width+2,height+2);
        g.fillStyle='#e2e9b7';g.fillRect(p.x-width/2,ypos,width*Math.max(0,(u.displayhp??u.curhp)/u.hp),height);
        g.fillStyle=teamColors[u.side];g.fillRect(p.x-width/2,ypos,width*Math.max(0,u.curhp/u.hp),height);
        if(countering){
          g.save();g.textAlign='center';g.textBaseline='bottom';g.lineJoin='round';
          g.font='bold '+Math.max(10,10*scale)+'px system-ui';g.lineWidth=Math.max(2,2.6*scale);
          g.strokeStyle='#14212c';g.fillStyle=teamColors[u.side];
          g.strokeText('반격',p.x,ypos-3*scale);g.fillText('반격',p.x,ypos-3*scale);g.restore();
        }
        if(u.boss){
          for(let segment=1;segment<4;segment++){
            g.fillStyle='#372d35';g.fillRect(p.x-width/2+segment*width/4,ypos,Math.max(1,scale),height);
          }
          // Crown badge is visible at the overview camera and shares the health bar's anchor.
          g.save();g.translate(p.x-width*.5-6*scale,ypos+height*.4);const size=Math.max(.86,scale);g.scale(size,size);
          g.lineJoin='round';g.lineWidth=2.8;g.strokeStyle='#30242d';g.fillStyle='#ffcf79';
          g.beginPath();g.moveTo(-5,-3);g.lineTo(-2,-1);g.lineTo(0,-5.3);g.lineTo(2,-1);g.lineTo(5,-3);g.lineTo(3.6,3);g.lineTo(-3.6,3);g.closePath();
          g.stroke();g.fill();g.restore();
        }
      }
      if(trooper&&!showcase){
        const width=15*scale,height=Math.max(1.8,2.2*scale);
        const top=p.y-(29+(u.variant%3===0?3:0))*scale;
        if(u.foreman){
          const x=p.x-width/2-5*scale;
          g.save();g.lineJoin='round';g.beginPath();
          for(const dy of [-2.5,1]){
            const y=top+dy*scale;g.moveTo(x-2.6*scale,y+1.4*scale);
            g.lineTo(x,y-scale);g.lineTo(x+2.6*scale,y+1.4*scale);
          }
          g.strokeStyle='#263035';g.lineWidth=3.2*scale;g.stroke();
          g.strokeStyle='#ffe1a0';g.lineWidth=1.5*scale;g.stroke();g.restore();
        }
        const recovery=now-u.healedAt;
        if(recovery>=0&&recovery<.65){
          g.save();g.globalAlpha=1-recovery/.65;g.fillStyle='#a8ffd6';
          const y=top-4*scale-recovery*9*scale;
          g.fillRect(p.x-3*scale,y,6*scale,2*scale);g.fillRect(p.x-scale,y-2*scale,2*scale,6*scale);
          g.restore();
        }
        g.fillStyle='#101b23';g.fillRect(p.x-width/2-1,top-1,width+2,height+2);
        g.fillStyle=teamColors[u.side];g.fillRect(p.x-width/2,top,width*Math.max(0,Math.min(1,u.hp/u.maxhp)),height);
      }
    }};
  }
  function render(g,w,h,scene,number,cam,time,showcase) {
    if(!(w>1&&h>1))return;
    const gate=showcase && $('authGate');
    const atLogin=Boolean(gate && !gate.classList.contains('hidden'));
    const own=atLogin?'union':prefFaction, enemy=atLogin?'black_comet':hostileFactions[(number+1)%3];
    const current=showcase?tableau(number,own,enemy):scene, e=envFor(w,h,current,number,showcase,cam), s=e.scale;
    TerrainArt.ocean(g,w,h,time,number);TerrainArt.base(g,e);
    if(number<=3)CoastalIsland.surf(g,e,time);
    if(!showcase){
      if(selectedTag)for(const v of border(current.site[0])){
        if(deploymentCell(0,v))tileLine(g,e,v.x,v.y,'#97eee0','#589e913c');
      }
      const planning=current.phase==='command'&&selection?.live&&!selection.side;
      let preview;
      if(planning&&selection.mode==='move'){
        const routes=movementRoutes(selection);
        for(const path of routes.values())if(path.length){
          const to=path.at(-1);tileLine(g,e,to.x,to.y,'#92dfd680','#54d1c62a');
        }
        if(pointer.preview)preview=routes.get(cellKey(pointer.preview));
        for(const [x,y] of [...current.mines,...current.obstacles]){
          if(dist(selection,{x,y})<=selection.mov)tileLine(g,e,x,y,'#b37f7975','#73362b21');
        }
      }else if(planning&&selection.mode==='attack'){
        const origin=selection.route.at(-1)||selection;
        for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(valid(x,y)&&dist(origin,{x,y})<=selection.rng){
          tileLine(g,e,x,y,'#eda48199','#bb5f3a20');
        }
      }
      if(current.phase==='command')for(const cp of current.captains){
        if(!cp.live||cp.side!==0)continue;
        const route=cp===selection&&preview?preview:cp.route,origin=route.at(-1)||cp;
        let previous=cp;
        for(const tile of route){
          const a=e.point(previous.x,previous.y),b=e.point(tile.x,tile.y);
          const angle=Math.atan2(b.y-a.y,b.x-a.x);
          g.save();g.strokeStyle='#e1edb5';g.lineWidth=1.5*s;
          g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
          g.translate((a.x+b.x)/2,(a.y+b.y)/2);g.rotate(angle);
          g.beginPath();g.moveTo(-3*s,-3*s);g.lineTo(s,0);g.lineTo(-3*s,3*s);g.stroke();g.restore();
          previous=tile;
        }
        if(route.length){
          const p=e.point(origin.x,origin.y);tileLine(g,e,origin.x,origin.y,'#e9d9a3','#d4bb7930');
          g.save();g.globalAlpha=.38;FigureArt.draw(g,{...p,scale:s,unit:cp,faction:cp.faction,facing:1,time});g.restore();
        }
        const target=cp.order?.target||cp.order?.to;
        if(!target||cp.order.target&&!target.live)continue;
        const a=e.point(origin.x,origin.y),b=e.point(target.x,target.y);
        g.save();g.strokeStyle='#ff996f';g.setLineDash([4*s,4*s]);g.lineWidth=1.7*s;
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.restore();
        tileLine(g,e,target.x,target.y,'#ff996f','#d86e443d');
      }
    }
    const objects=[];
    const resonantMine=!showcase&&number>=7&&number<=9?current.mines[(current.round-1)%3]:null;
    for(const [kind,tiles] of [['mine',current.mines],['obstacle',current.obstacles]])for(const tile of tiles){
      const [x,y]=tile;
      objects.push({depth:e.point(x,y).y,draw:()=>TerrainArt.prop(g,e,x,y,kind,time,tile===resonantMine)});
    }
    for(let side=0;side<2;side++){const p=pose(e,side);objects.push({depth:p.y,draw:()=>ShipArt.draw(g,{...p,scale:s,side,faction:side?enemy:own,time})})}
    if(!showcase)for(const body of current.fallen)objects.push(CombatArt.fallen(g,e,body,time));
    for(const cp of current.captains)if(cp.live)objects.push(stampUnit(g,e,cp,time,false,showcase,own,enemy));
    for(const tr of current.troops)if(tr.hp>0)objects.push(stampUnit(g,e,tr,time,true,showcase,own,enemy));
    objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
    if(!showcase){
      if(popup==='carrier' && current.phase==='command')for(let site=0;site<4;site++){
        if(current.site.includes(site)||Math.abs(site-current.site[0])===2)continue;
        const cells=border(site),a=e.point(cells[0].x,cells[0].y),b=e.point(cells[3].x,cells[3].y);
        const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
        g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle='#e4f5dd';
        g.lineWidth=1.5;g.fillStyle='#17363cda';g.beginPath();g.arc(0,0,10,0,Math.PI*2);g.fill();g.stroke();
        g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f3f6e7';g.font='bold 12px system-ui';g.fillText('ABCD'[site],0,.3);g.restore();
      }
      for(const sh of shots)CombatArt.drawStrike(g,e,sh,time-current.elapsed);
      CombatArt.drawParticles(g,e,particles,time-current.elapsed);
      current.mines.forEach((tile,i)=>mineMarker(g,e,tile,i,current.mineSelection[0][i]));
      g.globalAlpha=1;
    }
  }
  return {camera,anglePoint,envFor,pose,render};
})();
