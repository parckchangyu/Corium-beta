// Local hooks supply settled HP, never damage before mitigation or overheal.
// Keep transient ink outside the simulation, the save and the network packet.
globalThis.CoriumVitals=(()=>{
  const scenes=new WeakMap(),life=.88;
  function add(scene,u,amount,at=scene.elapsed){
    if(!Number.isFinite(amount)||Math.abs(amount)<1e-6||globalThis.CORIUM_SKILL_PREVIEW)return;
    let active=scenes.get(scene);
    if(!active)scenes.set(scene,active=new Map());
    let pair=active.get(u);
    if(!pair)active.set(u,pair=[null,null]);
    const lane=amount>0?1:0,last=pair[lane];
    // A simultaneous volley uses one number. Never net healing against a hit.
    if(last&&at>=last.at&&at-last.at<.12)amount+=last.amount;
    pair[lane]={at,amount,text:(lane?'+':'-')+Math.max(1,Math.round(Math.abs(amount)))};
  }
  // Remote play never runs local settlement. Compare consecutive public
  // frames only, before reconcile updates the existing actor in place.
  function remote(scene,next,u,v){
    if(next.elapsed<scene.elapsed||next.elapsed-scene.elapsed>life)return;
    const elite=!!v.id,at=next.elapsed;
    const before=elite?u.curhp:u.hp,now=elite?v.curhp:v.hp;
    if(!Number.isFinite(before)||!Number.isFinite(now))return;
    const hit=next.damageCues?.get(v);
    const loss=elite?(v.damageTaken||0)-(u.damageTaken||0):
      hit&&hit.at>scene.elapsed?(hit.amount||0)+(hit.sacrifice||0):0;
    if(loss>0)add(scene,u,-loss,at);
    // Stat upgrades, transformation and recall are not healing.
    const gained=(elite?u.hp===v.hp&&v.live:u.maxhp===v.maxhp&&now>0)?now-before+loss:0;
    const healed=gained>1e-6?gained:0;
    if(healed)add(scene,u,healed,at);
    // The old object survives reconciliation. Its portrait queue is keyed by
    // that object, while the server receipt belongs to the new snapshot.
    if(elite&&(loss>0||healed)&&typeof DeploymentHUD!=='undefined'){
      const receipt=loss>0&&hit?.at>=scene.elapsed&&hit.at<=at?hit:null;
      DeploymentHUD.remote(u,receipt,healed,at);
    }
  }
  function draw(g,e,scene,time,w,h){
    const active=scenes.get(scene);
    if(!active?.size)return;
    const size=Math.max(9,Math.min(12,Math.round(h*.026))),taken=[];
    const hud=u=>globalThis.CoriumThree?.unitHud?.(u);
    function reserve(u){
      const b=hud(u)?.bar;
      if(b)taken.push([b.x-2,b.y-2,b.x+b.width+2,b.y+b.height+2]);
    }
    for(const u of scene.captains)if(u.live)reserve(u);
    for(const u of scene.troops)if(u.hp>0)reserve(u);
    g.save();
    g.font='800 '+size+'px system-ui';g.textAlign='left';g.textBaseline='middle';
    g.strokeStyle='#06111df2';g.lineWidth=2.4;g.lineJoin='round';
    for(const [u,pair] of active){
      const native=hud(u);
      for(let lane=0;lane<2;lane++){
        const event=pair[lane];
        if(!event)continue;
        const age=time-event.at;
        if(age>=life||age<-.01){pair[lane]=null;continue}
        if(native?.hidden)continue;
        let bar=native?.bar;
        if(!bar){
          // A fatal impact removes the model's bar in the same frame.
          const p=scene.damageCues?.get(u)||u;
          const point=e.point(p.x,p.y);
          bar={x:point.x-8,y:point.y-(u.id?42:20)*e.scale,width:16,height:3};
        }
        const width=event.width??=Math.ceil(g.measureText(event.text).width);
        const lift=e.reduced?0:Math.min(7,age*11);
        const mid=bar.y+bar.height/2-lift;
        let x,y;
        for(let i=0;i<8;i++){
          x=Math.round(i%2?bar.x-width-5:bar.x+bar.width+5);
          y=Math.round(mid+[0,-1,1,-2][i>>1]*(size+3));
          if(x<2||x+width>w-2||y<size||y>h-size)continue;
          if(!taken.some(([l,t,r,b])=>x<r+1&&x+width+1>l&&y-size*.5<b&&y+size*.5>t))break;
        }
        x=Math.min(w-width-2,Math.max(2,x));y=Math.min(h-size,Math.max(size,y));
        taken.push([x,y-size*.6,x+width,y+size*.6]);
        g.globalAlpha=Math.min(1,(life-age)/.24);
        g.fillStyle=lane?'#78ff9a':'#ff6969';
        g.strokeText(event.text,x,y);g.fillText(event.text,x,y);
      }
      if(!pair[0]&&!pair[1])active.delete(u);
    }
    g.restore();
  }
  return Object.freeze({add,remote,draw});
})();
