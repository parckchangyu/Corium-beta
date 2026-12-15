// Build-time presentation only. Keep the shared combat and settlement rules intact.
// Run after adaptThreeStrike, which supplies the elite footstep argument.
export function adaptThreeAudio(source){
  const edits=[
    ["kind==='step'&&position?.id?position:null",
     "(kind==='step'&&position?.id)||kind==='field/gear'?position:null"],
    // A rock can be several cells away. The attack starts at the actor,
    // while RegionEnvironment already plays rockBreak at the actual obstacle.
    ["audio(weaponCue(cp,cp.attack_type==='근접'?'slash':'shot'),aim);",
     "audio(weaponCue(cp,cp.attack_type==='근접'?'slash':'shot'),cp);"]
  ];
  for(const [from,to] of edits){
    if(source.split(from).length!==2)throw Error('Expected one audio adapter anchor: '+from);
    source=source.replace(from,to);
  }
  return source;
}
