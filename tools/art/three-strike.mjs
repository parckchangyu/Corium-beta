import {attackFitting} from '../../dist/territos/v17/armament.js';
import {bootBeats} from '../../dist/territos/v17/walk-cycle.js';
import {PERFORMANCE} from '../../dist/territos/v17/elite-performance.js';

// Emit the same grip for the classic-script audio mixer, including Monarch.
// This runs in the builder, never per-frame or on the simulation worker.
export function attackSounds(){
  const close={pole:'spear',tool:'spear',claw:'hook',club:'baton'};
  const short={heavy:'auto',dual:'pistol',mount:'cannon',device:'field'};
  const cue=id=>{
    const {kind,family,shot}=attackFitting(id,0);
    if(!shot)return close[family]??family;
    if(kind==='spell')return 'vine';
    if(kind==='bow')return 'bow';
    if(kind==='aim')return 'scope';
    return id==='U17'?'pistol':short[family]??'optic';
  };
  return Object.keys(PERFORMANCE).map(id=>[id,cue(id)]);
}

// Keep the source's primary contact when the same tick also hits a neighbour.
// Every recipient still gets its own impact, shot, damage, audio and effects.
export function adaptThreeStrike(source){
  const anchors=[
    // Keep the shared simulation unchanged. Only the Three.js player
    // aligns elite step audio with the second print and cancels stale cues.
    ['FieldSound.play(kind,spatial);',"FieldSound.play(kind,spatial,kind==='step'&&position?.id?position:null);"],
    ["queueMotionCue(interval*.50,'step',holder,holder.side);","queueEliteStep(holder);"],
    ["    queueMotionCue(cp.stepDuration*.50,'step',cp,cp.side);\n",''],
    ["cp.locomotion.exit=m.status==='moving'&&m.path.length>0;",
     "cp.locomotion.exit=m.status==='moving'&&m.path.length>0;\n    queueEliteStep(cp);"],
    ['function advanceMotionCues(){',`${bootBeats}
function queueEliteStep(unit){
  // Match groundHistory's second print (the braking boot on arrival).
  // The first action tick may have started this step one tick in the past.
  const start=unit.locomotion.entry?0:.045,end=unit.locomotion.exit?0:.045;
  const contact=start+bootBeats(unit).rear*(1-start-end);
  const at=unit.stepAt+unit.stepDuration*contact;
  state.motionCues.push({at,kind:'step',unit,side:unit.side,stepAt:unit.stepAt});
}
function advanceMotionCues(){`],
    ["e.kind==='step'&&(u.id?!u.live:u.hp<=0)","e.kind==='step'&&(u.id?!u.live||u.locomotion?.at!==e.stepAt:u.hp<=0)"],
    ['shots.push({eliteId:source.id,','shots.push({eliteId:source.id,rng:source.rng,take:source.strike?.take,deployment:source.deployment,'],
    ["queueMotionCue(.45,'landing',cp,side,'deploy');",
     "queueMotionCue(({union:.58,black_comet:.58,astra:.58,monarch:.38})[cp.faction]??.45,'landing',cp,side,'deploy');"],
    ["audio('withdraw',cp);queueMotionCue(.64,'boarding',cp,side);",
     "audio('return/'+cp.faction,cp);queueMotionCue(.53,'boarding',cp,side);"],
    ["queueMotionCue(.38,'fall',pos,unit.side);",
     `if(unit.id){
    audio('finish/'+factionOf(unit),pos);
    queueMotionCue(.50,'settle/'+factionOf(unit),pos,unit.side);
  }else queueMotionCue(.23,'fall/'+factionOf(unit),pos,unit.side);`],
    ["    leaveBody(target,source);",`    // Only prolong a pose for a resolved direct strike by this attacker.
    if(target.id&&source.id&&source.strike?.at===state.elapsed&&
       group.some(h=>h.source===source&&h.damage>0&&!h.spread&&!h.skill&&!h.steelwing&&!h.protecting))
      source.strike.finishing=true;
    leaveBody(target,source);`],
    ["audio(berthProtection(target)?'armorHit':'contact',target);",
     "audio(berthProtection(target)?'armorHit':'receive/'+(target.impact?.at===state.elapsed?target.impact.result||'hit':'hit'),target);"],
    ['state.fallen.push({x:pos.x,y:pos.y,sx:from.x,sy:from.y,at:state.elapsed,',
     `state.fallen.push({x:pos.x,y:pos.y,sx:from.x,sy:from.y,at:state.elapsed,
    lastHit:unit.impact?.at===state.elapsed?{...unit.impact}:null,serial:unit.serial,`],
    ["function animateStrike(source,target,counter=false,aim=null,result=null) {",
     `// Presentation history only. Do not include cadence in saves or game stats.
const contactHistory=new WeakMap();
function animateStrike(source,target,counter=false,aim=null,result=null,spread=false) {`],
    ["animateStrike(source,target,counter,hit.aim,hit.result);",
     "animateStrike(source,target,counter,hit.aim,hit.result,hit.spread);"],
    ["source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접'};",
     `if(!spread||source.strike?.at!==now){
    // Stamp the public strike once. A dropped render frame or a second
    // recipient of the same hit cannot advance the animation sequence.
    const prev=source.strike,gap=now-prev?.at;
    // Slow attacks still rotate through all stances. Only recovery uses
    // the elapsed interval to decide how much momentum carries over.
    const beat=gap===0?prev.beat:gap>0?((prev.beat||0)+1)%12:0;
    source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접',result,
      take:gap===0?prev.take??0:gap>0?(prev.take??0)+1:0,
      beat:beat??0,interval:gap===0?prev.interval:gap>0?gap:null};
  }`],
    ["parts[kind]=(parts[kind]||0)+actual;",`parts[kind]=(parts[kind]||0)+actual;
        // Keep the resolved category, even for a fatal hit. A secondary
        // splash or a trooper hit never inherits a prediction bonus.
        const contacts=receipt.contacts??={};
        let beat=contactHistory.get(target);
        if(!beat||beat.at!==receipt.at){
          beat={at:receipt.at,take:beat&&beat.at<receipt.at?(beat.take+1)%4:0};
          contactHistory.set(target,beat);
        }
        const rank={intercept:1,graze:2,hit:3,predicted:4};
        if(!contacts[kind]||contacts[kind].loss<actual){
          const pos=CombatArt.position(hit.source,state.elapsed);
          contacts[kind]={at:receipt.at,take:beat.take,result:kind,sx:pos.x,sy:pos.y,x:receipt.x,y:receipt.y,
            lane:target.id?null:(target.lane??target.variant),loss:actual};
        }
        // All parts keep their VFX. One body plays the strongest reaction.
        target.impact=Object.values(contacts).reduce((a,b)=>rank[b.result]>rank[a.result]?b:a);`]
  ];
  for(const [from,to] of anchors){
    if(source.split(from).length!==2)throw Error('Expected one strike adapter anchor: '+from);
    source=source.replace(from,to);
  }
  return source;
}
