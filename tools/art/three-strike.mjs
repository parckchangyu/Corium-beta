// Keep the source's primary contact when the same tick also hits a neighbour.
// Every recipient still gets its own impact, shot, damage, audio and effects.
export function adaptThreeStrike(source){
  const anchors=[
    ["function animateStrike(source,target,counter=false,aim=null,result=null) {",
     "function animateStrike(source,target,counter=false,aim=null,result=null,spread=false) {"],
    ["animateStrike(source,target,counter,hit.aim,hit.result);",
     "animateStrike(source,target,counter,hit.aim,hit.result,hit.spread);"],
    ["source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접'};",
     "if(!spread||source.strike?.at!==now)source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접',result};"]
  ];
  for(const [from,to] of anchors){
    if(source.split(from).length!==2)throw Error('Expected one strike adapter anchor: '+from);
    source=source.replace(from,to);
  }
  return source;
}
