// One patch for both TrooperCorps copies. No renderer, wall clock, random
// stream or hidden order participates in choosing a target or a step.
export function improveCombatAI(source){
  const marker='  // Contact reports for the current formation only.';
  const start=source.indexOf('const TrooperCorps=globalThis.TrooperCorps=');
  const end=source.indexOf('function makeCaptain(id,side,x,y)',start);
  if(start<0||end<start)throw Error('Missing squad runtime');
  let core=source.slice(start,end);
  if(core.includes(marker))return source;
  function edit(a,b){
    if(core.split(a).length!==2)throw Error('Unexpected combat AI anchor '+a.slice(0,72));
    core=core.replace(a,()=>b);
  }
  function span(a,b,body){
    const from=core.indexOf(a),to=core.indexOf(b,from+a.length);
    if(from<0||to<=from)throw Error('Missing combat AI section '+a);
    edit(core.slice(from,to),body+'\n');
  }

  // Navigation still uses the original shortest-path field, collision rules
  // and travel time. Only autonomous squads avoid immediate reversals.
  edit('    if(!next)return;',`    if(!next)return;
    if(combat&&t.directive===-1&&next.x===t.ix&&next.y===t.iy&&
       state.elapsed-t.stepAt<2.5*speed(t)){
      // Prefer an equal route. A deliberate retreat under fire is urgent.
      const alt=nexts.find(p=>p!==next&&field[cellKey(p)]===d-1&&clear(p));
      if(alt)next=alt;
      else if(!tactical.get(t)?.reposition)return;
    }`);
  edit('  function assist(t,m){',marker+`
  // Weak keys keep observations out of the opposing seat and replays.
  const tactical=new WeakMap();
  const vision={guard:4,rush:4,fire:3,control:4,sniper:5,support:3,mining:2};
  function observed(a,v){
    const r=a.id?Math.max(3,a.rng||1):vision[a.role]||3;
    return attackDistance(a,v)<=r&&lineOfSight(a,v,false,null,a,v);
  }
  function triage(a){
    const wound=missing(a);
    if(!wound)return 0;
    // Weight living members' most serious wound, rather than counting
    // the absent as patients or ranking by a heavy squad's max health.
    let critical=0;
    for(const m of a.members)if(m.hp>0)critical=Math.max(critical,1-m.hp/m.maxhp);
    return critical*8+Math.min(1,wound/a.maxhp)*3+
      (a.carry>0?1.5:0)+(a.hp/a.maxhp<.4?2:0);
  }
  function assist(t,m){`);
  edit('      const n=missing(a);','      const n=triage(a);');
  edit('    const aim=(!best||t.directive===3)&&hullAim(t,1-t.side);',
    `    const raid=t.directive===-1&&t.duty==='push'&&t.role==='rush'&&t.hp>=t.maxhp*.4;
    const aim=(!best||t.directive===3||raid)&&hullAim(t,1-t.side);`);
  // A squad can always answer a close visible contact. A sniper firing
  // through cover first needs a spotter. Split excess volleys where a
  // second target is available without changing damage or hit timing.
  edit(`        const assigned=t.duty==='intercept'&&t.focusKey===focusId(v);
        const score=rank(t,v)+attackDistance(t,v)*.24-(assigned?1.3:0);`,
    `        const report=tactical.get(t);
        if(t.role==='sniper'&&!lineOfSight(t,v,false,null,t,v)&&
           (!report?.contacts.has(v)||report.contacts.get(v)!==cellKey(v)))continue;
        const assigned=t.duty==='intercept'&&t.focusKey===focusId(v);
        const lane=attackDistance(t,v),hp=v.id?v.curhp:v.hp;
        let inbound=0;
        for(const h of hits)if(h.target===v&&h.source?.side===t.side)inbound+=h.damage||0;
        const pressure=report?.pressure.get(v)||0;
        // Avoid overkill and leave the screen to intercept, but engage a
        // nearby threat immediately even before the next formation update.
        let score=rank(t,v)+lane*.24-(assigned?2:0)+(inbound>=hp?32:0);
        if(pressure>=2&&t.role!=='rush')score-=1.7;
        if(t.role==='control'&&v.role==='rush')score-=1.2;
        if(t.role==='sniper'&&lane>1)score-=1;
        if(t.role==='fire'&&report?.clusters.has(v))score-=2;
        if(t.directive===-1&&hp-inbound>0&&hp-inbound<=t.members[0].atk)score-=1.1;`);
  edit('    delete t.post;delete t.duty;delete t.focusKey;',
       '    delete t.post;delete t.duty;delete t.focusKey;tactical.delete(t);');
  edit('    state.nextFrontAt=state.elapsed+.75;','    state.nextFrontAt=state.elapsed+.5;');
  span('    const enemies=scene.filter(', '    const protectedCells=', `    const allies=friends.filter(v=>(v.id||v.role==='mining')&&!inHomeBerth(v));
    const home=border(state.site[side]);
    const own=oreDistance('dock'+state.site[side],home),foe=distances(side,carrier());
    const tasks=[],open=new Set(troops.filter(t=>t.directive===-1)),count=open.size;
    const add=(priority,duty,v=null)=>tasks.push({priority,duty,v,index:tasks.length});
    // Scouts share only observed coordinates. No projected path, selected
    // destination, or knowledge of a hidden unit can influence these posts.
    const enemies=scene.filter(v=>v.side!==side&&!baseImmune(v)&&(!v.id||state.phase==='action')&&
      (friends.some(a=>observed(a,v))||home.some(p=>attackDistance(p,v)<=3&&lineOfSight(p,v,false,null,null,v))));
    const contacts=new Map(enemies.map(v=>[v,cellKey(v)]));
    const pressure=new Map(),clusters=new Set(),alarm=new Map();
    const cells=[],occupied=new Set([...friends,...enemies].map(cellKey));
    const risk=new Uint16Array(fieldSize()**2);
    for(const v of enemies){
      const miner=v.role==='mining',r=v.rng||1;
      const hull=!miner&&home.some(p=>attackDistance(v,p)<=r);
      const contact=troops.some(t=>attackDistance(t,v)<=t.rng);
      let danger=hull?3:0;
      if(!miner){
        for(const a of allies){
          const d=attackDistance(a,v);
          if(d>r+1)continue;
          const urgency=d<=r?3:2;
          danger=Math.max(danger,urgency);
          if(!alarm.has(a)||d<attackDistance(a,alarm.get(a)))alarm.set(a,v);
        }
        // Shared influence map: avoid a melee rush or overlapping weapons.
        // Bound work to weapon reach rather than rescanning for every bid.
        for(let y=Math.max(0,v.y-r-1);y<=Math.min(fieldSize()-1,v.y+r+1);y++)
          for(let x=Math.max(0,v.x-r-1);x<=Math.min(fieldSize()-1,v.x+r+1);x++){
            const p={x,y},d=attackDistance(p,v);
            if(d<=r&&!basicAttackInRange(v,p,r))continue;
            risk[cellKey(p)]+=d<=1?5:d<=r?3:1;
          }
      }
      if(enemies.some(w=>w!==v&&attackDistance(w,v)<=1))clusters.add(v);
      pressure.set(v,danger);
      const forward=own[cellKey(v)]<=foe[cellKey(v)]+1;
      add(hull?121:danger===3?111:danger?98:contact?79:miner?v.carry?64:49:forward?69:57,'intercept',v);
      if(danger===3&&count>=5)add(73,'intercept',v);
    }
    for(const a of allies){
      // A threatened miner and an exposed commander may each have an escort.
      add(alarm.has(a)?88:a.carry?78:a.id?67:63,'escort',a);
    }
    for(const a of friends)if(a.members&&!inHomeBerth(a)){
      const need=triage(a);
      if(need)add(76+need*3,'aid',a);
    }
    const pushes=Math.max(1,Math.ceil(count/4));
    for(let i=0;i<pushes;i++)add(i?41:count>=3?66:53,'push');
    tasks.sort((a,b)=>b.priority-a.priority||a.index-b.index);
`);
  edit('      const origin=cellKey(t),reach=postField(t),melee=t.rng===1;',`      const origin=cellKey(t),reach=postField(t),melee=t.rng===1;
      const auto=t.directive===-1,prior=tactical.get(t);
      const focus=v?focusId(v):null,same=t.duty===duty&&t.focusKey===focus;
      const danger=risk[origin]>=5;
      const flank=t.role==='rush'&&(duty==='push'||duty==='intercept');
      const file=state.site[side]%2?'y':'x';
      const wing=t[file]<(fieldSize()-1)*.5?-1:1;
      const cover=alarm.get(v);
      const room=t.role==='sniper'?1.1:t.role==='support'?1.2:t.role==='fire'?.85:.62;`);
  edit('        const depth=own[k]-foe[k];',`        const depth=own[k]-foe[k];
        if(auto){
          if(same&&t.post===k)n-=2.2;
          if(k===origin&&(!danger||melee))n-=2.1;
          if(p.x===t.ix&&p.y===t.iy&&state.elapsed-t.stepAt<1.7*speed(t))n+=2;
          if(!melee)n+=Math.min(12,risk[k])*room;
          else if(t.role==='guard')n+=Math.max(0,risk[k]-7)*.32;
          if(flank){
            // Rush squads approach on their nearer wing. A second runner
            // reserves a different lane without changing a manual assault.
            const lateral=p[file]-(v?v[file]:(fieldSize()-1)*.5);
            n+=Math.max(0,1-wing*lateral)*1.25+density[k]*.9;
          }
        }`);
  edit("          if(escort)n+=(melee?-1:1)*depth*.55;",`          if(escort){
            n+=(melee?-1:1)*depth*.55;
            if(cover&&t.role==='guard')n+=attackDistance(p,cover)*2.4;
          }
          if(auto&&duty==='intercept'&&!melee&&d<t.rng)n+=(t.rng-d)*3;
          if(auto&&duty==='aid')n+=Math.max(0,depth)*.45;`);
  edit('      open.delete(t);',`      tactical.set(t,{contacts,clusters,pressure,
        since:same&&prior?prior.since:state.elapsed,
        reposition:auto&&!melee&&danger&&risk[best.k]+2<risk[origin]});
      open.delete(t);`);
  edit('    const escortLimit=Math.max(1,Math.floor(count/3));',
       '    const escortLimit=Math.max(1,Math.ceil(count/3));');
  edit('    for(const {duty,v,priority} of tasks){',`    // Preserve a usable assignment until a genuine change in the fight.
    // Relieve a damaged runner, but let a healthy one finish the flank.
    const emergency=tasks.some(job=>job.priority>=110);
    let assault=0;
    for(const t of [...open]){
      const last=tactical.get(t);
      if(!last)continue;
      const age=state.elapsed-last.since;
      if(t.duty==='push'&&t.role==='rush'&&t.hp>=t.maxhp*.4&&
         (!emergency||count>=4)&&assault<pushes){
        assign(t,'push',null);assault++;continue;
      }
      const unit=t.duty==='intercept'?enemies.find(v=>focusId(v)===t.focusKey):
        t.duty==='aid'||t.duty==='escort'?friends.find(v=>focusId(v)===t.focusKey):null;
      if(!unit)continue;
      if(t.duty==='intercept'&&(age<1.65||canReach(t,unit)||pressure.get(unit)>=2)){
        assign(t,'intercept',unit);
      }else if(t.duty==='aid'&&missing(unit)>0&&(age<2||canReach(t,unit))){
        assign(t,'aid',unit);
      }else if(t.duty==='escort'&&!inHomeBerth(unit)&&escorts<escortLimit&&
        (alarm.has(unit)||!emergency&&age<2.4)){
        assign(t,'escort',unit);covered.add(unit);escorts++;
      }
    }
    for(const {duty,v,priority} of tasks){
      if(duty==='push'&&assault>=pushes)continue;
      if(duty==='aid'&&troops.some(t=>!open.has(t)&&t.duty==='aid'&&t.focusKey===focusId(v)))continue;`);
  edit("      assign(best,duty,v);","      assign(best,duty,v);if(duty==='push')assault++;");
  edit("      if(duty==='escort'&&(escorts>=escortLimit||covered.has(v)))continue;",
       "      if(duty==='escort'&&(escorts>=escortLimit||covered.has(v)&&count<5))continue;");
  edit("      if(duty==='push'&&count>=3&&open.size===1)continue;",
       "      if(duty==='push'&&count>=3&&open.size===1&&intercepts.length>1)continue;");
  edit(`        if(intercepts.filter(a=>!dist(a,v)).length>=(count>=4?2:1))continue;`,
       `        if(intercepts.filter(a=>!dist(a,v)).length>=(count>=5&&pressure.get(v)===3?2:1))continue;`);
  edit(`        let n=Math.max(0,d-t.rng)*t.pace;
        if(t.duty===duty&&t.focusKey===(v?focusId(v):null))n-=3;`,
    `        let n=Math.max(0,d-t.rng);
        const previous=tactical.get(t);
        if(t.duty===duty&&t.focusKey===(v?focusId(v):null))n-=3.5;
        else if(previous&&state.elapsed-previous.since<1.65&&priority<95)n+=3;
        if(duty!=='aid'&&t.role==='support'&&count>1)n+=3;
        if(duty==='push'&&t.hp<t.maxhp*.4)n+=6;`);
  edit(`          if(priority>=100&&t.role==='guard')n-=2;`,`          if(priority>=95&&t.role==='guard')n-=6;
          if(v.role==='rush'&&t.role==='control')n-=3;
          if(clusters.has(v)&&t.role==='fire')n-=2;
          if(t.role==='sniper'&&(v.role==='support'||v.role==='fire'))n-=2;`);
  edit("        if(!stacked&&!relief&&!directed){t.move=0;return}",
    `        // A ranged unit may back away while firing. Do not pull a
        // manual defender off its point or break an active hull attack.
        const reposition=outOfPlace&&t.directive===-1&&tactical.get(t)?.reposition;
        const raid=outOfPlace&&t.directive===-1&&t.duty==='push'&&t.role==='rush'&&
          t.hp>=t.maxhp*.4&&!hullAim(t,1-t.side);
        if(!stacked&&!relief&&!directed&&!reposition&&!raid){t.move=0;return}`);
  return source.slice(0,start)+core+source.slice(end);
}
