// Re-shape the existing tracer. The widening seam follows only the
// original snapshot, including the sniper's arc through cover. No second
// line, extra strip, projectile or contact. Endpoints remain identical.
export function tracerWake(kind,t,f){
  const thin=kind==='aim'||kind==='bow',arc=kind==='lob'||kind==='spell';
  const extent=thin?.17:arc?.33:.23;
  const center=.12+.76*(1-(1-t)**(thin?3:arc?1.35:2));
  const dist=Math.min(1,Math.abs(f-center)/extent);
  return (1-dist*dist)**2*(arc?1.21:thin?1.5:.9)*(1-t*t);
}

// Low-power / heavily loaded screens keep the primary ribbon and hit cues.
// Do this in the per-frame decorator budget, never in the gameplay clock.
export function extraBudget(pacing,view){
  if(view?.quality==='low'||pacing?.step>1)return 0;
  return view?.fps===30||pacing?.step>0?8:22;
}

// Damage at 75% becomes a cold split. Heating, curling and exposed inner
// armour follow 50 / 25 / 10%. Socket space keeps it on the moving carrier.
// 6 boxes or fewer fit inside the existing 112-instance pool on both sides.
export function brokenPlate(points,faction,side,tier,ratio,time,block,economy){
  if(!(ratio>0&&ratio<=.75)||tier===4)return;
  const [x,y,z]=points[2],dir=side?-1:1;
  const leaf=faction==='astra',alloy=faction==='monarch';
  const edge=leaf?0xc5ae7c:alloy?0xd9c478:faction==='union'?0x9cacb9:0xb77b55;
  const ember=leaf?0x88efaf:alloy?0xffbc53:faction==='union'?0x65d4fc:0xff8244;
  const gap=.025+tier*.019,angle=dir*(leaf?.65:.34);
  const rise=.085+.04*tier;
  block(x,y+.043,z,.26+gap,.078,.51,0x24232e,angle);
  block(x+gap*dir,y+rise,z+.04,.18,.054,.42,edge,angle,.14+tier*.17);
  if(!tier)return;
  const glow=.85+.18*Math.cos(4.3*time+side);
  block(x-.066*dir,y+.101,z,.064,.036,.33,ember,angle,.06,glow+tier*.31);
  if(economy||tier<2)return;
  block(x-.13*dir,y+.11,z-.12,.086,.077,.29,edge,-angle,.12*tier);
  block(x+.14*dir,y+.16,z+.12,.09,.055,.18,0x524857,angle+.27,.5);
  if(tier===3)block(x-.11*dir,y+.19,z+.1,.047,.127,.066,0xff6840,angle,.28,1.38*glow);
}

// Pan the shared tactical projection, not just the 3D canvas. Do not write
// cam.dx/dy, zoom or orbit. A touch therefore picks exactly the rendered
// tile. This sampler is analytic for pauses, seeks and simultaneous orders.
export function ultimatePan(scene,time,center,rotation,scale,w,h){
  if(scene?.phase!=='action'||scene.winner!=null||scene.matchMode==='tutorial'||
     !scene.ultimateCues?.length||globalThis.CORIUM_SKILL_PREVIEW)return;
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const inside=p=>p?.x>=0&&p.x<=7&&p.y>=0&&p.y<=7;
  let x=0,y=0,total=0;
  for(const cue of scene.ultimateCues){
    const age=time-cue.at,wing=cue.faction==='union',gate=cue.faction==='astra';
    const end=wing?2.69:1.38;
    if(!(age>0&&age<end)||!inside(cue))continue;
    const peak=wing?1.8:gate?.65:cue.faction==='monarch'?.49:.37;
    const beat=ease(age/peak)*(1-ease((age-peak)/(end-peak)));
    let a=cue.x,b=cue.y;
    if(wing||gate){
      if(!cue.tiles?.length)continue;
      let dx=0,dy=0,n=0;
      for(const tile of cue.tiles){
        const t=gate?tile.to:tile;
        if(inside(t)){dx+=t.x;dy+=t.y;n++}
      }
      if(!n)continue;
      const r=wing?ease(age/1.38):ease(age/.85);
      a+=(dx/n-a)*r;b+=(dy/n-b)*r;
    }else if(cue.faction==='black_comet'){
      if(inside(cue.bank)){
        const r=ease((age-.24)/.92);
        a=cue.bank.x+(a-cue.bank.x)*r;b=cue.bank.y+(b-cue.bank.y)*r;
      }
    }else if(cue.faction!=='monarch')continue;
    x+=(a-3.5)*beat;y+=(b-3.5)*beat;total+=beat;
  }
  if(!total)return;
  const angle=rotation*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
  const k=scale/Math.max(1,total);
  const dx=-5*k*(x*(c+s)+y*(s-c)),dy=-3.7*k*(x*(c-s)+y*(c+s));
  const length=Math.hypot(dx,dy);
  const limit=Math.min(15,w*.021,h*.033);
  const gain=limit/Math.max(length,limit,.001);
  center.x+=dx*gain;center.y+=dy*gain;
}

// Separate competing weapon onsets in the same stereo lane. Leave the
// opposite encounter, custom assets, command cues and main contact intact.
export function laneMix(voices,at,sp,kind,rank){
  if(!sp.world||rank>=3||!(kind.startsWith('weapon/')||kind.startsWith('guard/')||
    kind==='step'||kind==='mineHit'))return;
  let competing=0;
  for(const voice of voices){
    if(!voice.sp?.world||!voice.battle)continue;
    const elapsed=at-voice.started;
    if(!(elapsed>=0&&elapsed<.27)||!voice.layers?.size)continue;
    const strength=voice.kind.startsWith('ultimate/')||voice.kind==='read/impact'?1:
      voice.kind.startsWith('receive/')?.74:voice.kind.startsWith('weapon/')?.58:0;
    const lane=Math.max(0,1-Math.abs(voice.sp.pan-sp.pan)*1.8);
    competing=Math.max(competing,strength*lane*(1-elapsed/.27));
  }
  if(!competing)return;
  sp.gain*=1-competing*(kind==='step'||kind==='mineHit'?.55:.28);
  if(sp.reflection!=null)sp.reflection*=1-.66*competing;
}
