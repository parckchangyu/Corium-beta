// Only the backing buffer of the 3D canvas can step down. The tactical
// overlay, the coordinate system and the simulation keep their full rate.
export function fieldRatio(i,scene,ratio,now,target,playing){
  if(i.current!==scene||!i.pacing||i.pacing.base!==ratio){
    i.pacing={base:ratio,step:0,slow:0,fast:0};
  }
  const p=i.pacing,span=now-p.last;
  p.last=playing?now:undefined;
  if(!playing||!(span>0&&span<500)||p.target!==target){
    p.slow=p.fast=0;p.target=target;
  }else{
    const budget=1000/target;
    // A sustained GPU stall used to be filtered out as a resume gap.
    // Never accelerate the simulation or change the tactical overlay.
    const debt=span>Math.max(100,budget*3)?3:span>budget*1.45?1:-2;
    p.slow=Math.max(0,p.slow+debt);
    p.fast=Math.max(0,p.fast+(span<budget*1.16?1:-6));
    if(p.slow>=30||p.fast>=180){
      p.step=Math.max(0,Math.min(2,p.step+(p.slow>=30?1:-1)));
      p.slow=p.fast=0;
    }
  }
  return ratio<=1?ratio:Math.max(1,ratio*[1,.87,.75][p.step]);
}

// Estimate crowding from coincident events and occupied layers. No new
// samples or effects. The gain follows the mixer's existing master volume.
export function combatDensity(voices,at){
  let recent=0,layers=0;
  for(const voice of voices){
    if(!voice.battle)continue;
    layers+=Math.max(1,voice.layers.size);
    recent+=Math.max(0,1-(at-voice.started)/.45);
  }
  return Math.max(0,Math.min(1,(layers+recent-6)/12));
}
export function crowdGain(voice,density){
  if(!voice.battle||voice.rank>=3||!density)return 1;
  const depth=voice.kind.startsWith('weapon/')?.18:voice.kind.startsWith('receive/')?.24:
    voice.rank===0?.64:voice.rank===1?.42:.30;
  return 1-depth*density;
}
