// Keep the source's primary contact when the same tick also hits a neighbour.
// Every recipient still gets its own impact, shot, damage, audio and effects.
export function adaptThreeStrike(source){
  const anchors=[
    ["function animateStrike(source,target,counter=false,aim=null,result=null) {",
     `// Presentation history only. Do not include cadence in saves or game stats.
const contactHistory=new WeakMap();
function animateStrike(source,target,counter=false,aim=null,result=null,spread=false) {`],
    ["animateStrike(source,target,counter,hit.aim,hit.result);",
     "animateStrike(source,target,counter,hit.aim,hit.result,hit.spread);"],
    ["source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접'};",
     "if(!spread||source.strike?.at!==now)source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접',result};"],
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
