// Apply to the finished Three world adapter. The launch reel owns its clock
// and skip button. Both the native camera and pointer unprojection use envFor.
export function adaptMapIntro(source){
  function replace(anchor,body){
    if(source.split(anchor).length!==2)throw Error('Missing or ambiguous launch framing: '+anchor);
    source=source.replace(anchor,body);
  }
  const start='  function launchProgress(sequence,reduced=false){';
  replace(start,`  // Offsets in the 42:23 projection. Rotations below .12 quarter turns
  // stay within one baked view, even on a low-memory cold launch.
  const approaches=[
    {yaw:-.066,x:20,y:2, pull:.025},  // follow the surf across the beach
    {yaw: .047,x:-32,y:-14,pull:.052}, // show the cliff below the plateau
    {yaw: .084,x:9,y:12,pull:.032},    // glide in under the canopy
    {yaw:-.102,x:-24,y:18,pull:.058}   // sweep over the mouth of the basin
  ];
  function approach(fit,number,reel){
    const path=approaches[Math.floor((number-1)/5)];
    if(!path)return 0;
    // The existing .55s wide shot pulls back before the approach. Its
    // original easing settles these offsets at the usual command framing.
    fit.introZoom-=path.pull*ease(reel.age/.55);
    fit.wideX+=fit.scale*path.x;
    fit.wideY+=fit.scale*path.y;
    return path.yaw*(1-ease(reel.age/reel.span));
  }
`+start);
  replace('    const zoom=showcase?1:presentationZoom(fit,cam.zoom,sequence,reduced);',
    `    const autoFrame=sequence?.kind==='launch'&&!reduced&&!Number.isFinite(cam.zoom)
      &&!Number.isFinite(cam.orbit)&&!cam.dx&&!cam.dy ? sequence : null;
    if(autoFrame)rotation+=approach(fit,number,autoFrame);
    const zoom=showcase?1:presentationZoom(fit,cam.zoom,autoFrame);`);
  replace('    const center=presentationCenter(fit,sequence,reduced);',
    '    const center=presentationCenter(fit,autoFrame);');
  return source;
}
