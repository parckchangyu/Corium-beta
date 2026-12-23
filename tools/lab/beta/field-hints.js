  // Project only friendly commands. Never consult an opponent's queued path.
  function companyHints(g,e,scene,u){
    if(!u?.live||u.side||scene.phase!=='command'||scene!==state||scene.matchMode==='tutorial')return;
    const faction=u.faction;
    if(faction==='monarch'&&u.mode==='move'){
      const routes=moveHighlights(u).routes,seen=new Set();
      for(const m of scene.royalMarks||[]){
        const key=cellKey(m);
        if(seen.has(key)||m.round!==scene.round||m.side!==u.side||m.owner===u.id||!routes.has(key))continue;
        seen.add(key);
        tileLine(g,e,m.x,m.y,'#f1faff','#d5dff328');
        const p=e.gridPoint(m.x,m.y),k=4.2*e.scale;
        g.save();g.strokeStyle='#f5faff';g.lineWidth=1.7;
        for(const y of [-.5,.35]){
          g.beginPath();g.moveTo(p.x-k,p.y+k*y);g.lineTo(p.x,p.y+k*(y-.55));
          g.lineTo(p.x+k,p.y+k*y);g.stroke();
        }
        g.restore();
      }
    }
    if(faction==='union'&&e.plannedMoves.has(u)&&(!u.mode||u.mode==='move')){
      const to=e.plannedMoves.get(u).at(-1),a=e.gridPoint(to.x,to.y);
      g.save();g.strokeStyle='#baf8ed';g.lineWidth=1.65;g.setLineDash([3,3]);
      for(const ally of scene.captains){
        if(ally===u||!ally.live||ally.side!==u.side)continue;
        const at=e.plannedMoves.get(ally)?.at(-1)||ally;
        if(!formationNeighbors(at,to))continue;
        const b=e.gridPoint(at.x,at.y);
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      }
      g.restore();
    }
    if(faction==='black_comet'&&u.mode==='attack'){
      const from=attackOrigin(u),range=FieldAbilities.stat(u,'rng');
      for(const t of scene.troops){
        if(!t.carry||t.hp<=0||t.side===u.side||!basicAttackInRange(from,t,range)||!basicAttackSight(from,t,false,null,u,t))continue;
        const p=e.gridPoint(t.x,t.y),k=Math.max(3,e.scale*4);
        g.save();g.translate(p.x+k*1.8,p.y);g.rotate(Math.PI/4);
        g.fillStyle='#efb5ff';g.strokeStyle='#382046';g.lineWidth=1.5;
        g.fillRect(-k,-k,2*k,2*k);g.strokeRect(-k,-k,2*k,2*k);g.restore();
      }
    }
  }
