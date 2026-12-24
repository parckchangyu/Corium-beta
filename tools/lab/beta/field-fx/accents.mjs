// A short reflection along the edge nearest a confirmed heavy hit. The
// camera matrix, time scale and HUD transform stay fixed, even in a volley.
export function edgeLight(g,e,s,time,w,h){
  if(s.phase!=='action'||e.preview||e.sequence||e.reduced||
      globalThis.CORIUM_VIEW?.particles===false||globalThis.CORIUM_VIEW?.quality==='low')return;
  let event,side,hull=false;
  for(let j=0;j<2;j++){
    const hit=s.hullHits?.[j];
    if(hit?.amount>0&&hit.at<=time&&time-hit.at<.32&&(!event||event.at<hit.at)){
      event=hit;side=j;hull=true;
    }
  }
  if(s.damageCues?.size)for(const [u,hit] of s.damageCues){
    if(!u.id||!(hit.amount>0)||(!hit.critical&&u.live!==false)||
        hit.at>time||time-hit.at>=.32||event&&event.at>=hit.at)continue;
    event=hit;side=u.side;hull=false;
  }
  if(!event)return;
  const p=hull?pose(e,side):e.point(event.x,event.y);
  const dx=p.x-w*.5,dy=p.y-h*.5;
  const stretch=Math.max(Math.abs(dx)/w,Math.abs(dy)/h);
  if(!(stretch>.04&&stretch<.58))return;
  const x=w*.5+dx*.5/stretch,y=h*.5+dy*.5/stretch;
  const t=(time-event.at)/.32,r=Math.min(w,h)*(.24+.12*t);
  const ramp=g.createRadialGradient(x,y,0,x,y,r);
  ramp.addColorStop(0,side?'#ffda84':'#ff8161');
  ramp.addColorStop(1,side?'#ffda8400':'#ff816100');
  g.save();
  g.globalAlpha=(hull?.34:.25)*Math.min(1,t*9)*(1-t)**2;
  g.fillStyle=ramp;g.fillRect(x-r,y-r,r*2,r*2);
  g.restore();
}

// A final, small silhouette per faction. Render only on actual impact,
// after the main effect pool has served every combat and regional cue.
export function impactStrokes(i,s,time,paint){
  if(!paint.particles||paint.reduced||paint.low||s.phase!=='action'||!s.skillCues?.length)return;
  const limit=Math.min(196,i.used+8);
  for(let j=s.skillCues.length-1;j>=0&&i.used+4<=limit;j--){
    const c=s.skillCues[j],age=time-c.at;
    if(c.phase!=='impact'||!(age>=0&&age<.38)||!Number.isFinite(c.x)||!Number.isFinite(c.y)||
        paint.crowding?.get(c)>.4)continue;
    if(c.id!=='SU01'&&c.id!=='FB02'&&c.id!=='FA01'&&c.id!=='SM02')continue;
    const p=paint.point(c.x,c.y,.09),t=age/.38,q=1-(1-t)**3;
    const radius=Math.min(1,c.radius||.58);
    const at=(angle,d,h)=>{
      const v=p.clone();
      v.x+=Math.cos(angle)*radius*d;v.z+=Math.sin(angle)*radius*d;v.y+=h;
      return v;
    };
    for(let n=0;n<4;n++){
      const a=n*Math.PI*.5;
      if(c.id==='SU01'){
        // Four square alignment ticks recoil from the orbital beam.
        paint.beam(at(a,.27+.40*q,.018),at(a,.46+.48*q,.018),0x8edfff,.034,.88*(1-t));
      }else if(c.id==='FB02'){
        // Fragments tumble outward and drop back into the blast.
        const angle=a+n*.18+.45,height=(n%2?1.1:1.8)*t*(1-t);
        paint.beam(at(angle,.18+.53*q,height),at(angle+.14*t,.30+.63*q,height+.11-.2*t),
          n%2?0xff843f:0xffd175,.042,.92*(1-t*t));
      }else if(c.id==='FA01'){
        // Paired shoots turn inward as the seed opens.
        paint.beam(at(a+.28*q,.48,.03),at(a+.68*q,.47-.24*q,.04+.45*q),
          n%2?0x69f6ad:0xcaffba,.034,.84*(1-t));
      }else{
        // A single diamond passes underneath the bell's existing rings.
        const d=.39+.54*q;
        paint.beam(at(a,d,.02),at(a+Math.PI*.5,d,.02),0xffcc65,.028,.82*(1-t));
      }
    }
  }
}

export function lighting(source,one){
  const hook='      commandMarks(g,e,current,time);';
  const head='  function shadeEdges(g,w,h){';
  source=one(source,head,edgeLight.toString()+'\n'+head);
  return one(source,hook,'      edgeLight(g,e,current,time,w,h);\n'+hook);
}

export function strokes(source,one){
  const hook='    i.trails.end();';
  const head='  function regionalDetails(i,e,current,time,paint){';
  source=one(source,head,impactStrokes.toString()+'\n'+head);
  return one(source,hook,'    if(!showcase)impactStrokes(i,current,time,paint);\n'+hook);
}
