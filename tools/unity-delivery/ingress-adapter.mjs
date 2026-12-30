import assert from 'node:assert/strict';

// The native stage supplies the projected HUD and contact cue. Avoid an
// old second landing when the battle resets entryAt upon both ready votes.
export function installIngress(get,put){
  function patch(path,anchor,insert){
    const source=get(path);
    // Repacking can pair yesterday's parent with a fresh child, or vice
    // versa. Each file has a separate installation boundary.
    if(source.includes(insert))return;
    assert.equal(source.split(anchor).length,2,'Missing or ambiguous deployment anchor in '+path);
    put(path,source.replace(anchor,()=>insert));
  }
  const hud='function drawNativeUnitHud(g,u,h,time,trooper,e){';
  patch('territos/v16/stage-view.js',hud,hud+`
    if(Number.isFinite(h.ingressAlpha)){
      if(h.ingressAlpha<=0)return;
      g.save();g.globalAlpha*=h.ingressAlpha;
      try{paintDeployedHud(g,u,h,time,trooper,e)}finally{g.restore()}
      return;
    }`);
  const cue="if(e.kind==='landing'&&(!u.live||u.stepAt!=null||u.impact||u.strike))continue;";
  patch('territos/battle-v15.js',cue,
    "if(e.kind==='landing'&&(globalThis.CoriumIngress?.owns(state,u)||!u.live||u.stepAt!=null||u.impact||u.strike))continue;");
  const stage='if(camera?.authored&&!camera.unityActor){';
  const separate=`// Shift only the display copy. Keep cx/cy, gait, headings and timers.
    if(camera?.crewOffsets)for(const p of camera.crewOffsets){
      const group=actors.find(a=>!a.id&&a.side===p.side&&a.serial===p.serial);
      if(group&&Number.isFinite(p.x)&&Number.isFinite(p.y)){group.x=p.x;group.y=p.y}
    }
    `;
  const launch=`if(camera?.poses)for(const p of camera.poses){
      if(p.member!==-1||!p.ingress)continue;
      const unit=actors.find(a=>a.id===p.id&&a.side===p.side&&a.serial===p.serial);
      if(!unit)continue;
      if(p.ingress>0&&!unit.moving&&['idle','deploy','guard'].includes(unit.motion)){
        unit.motion='deploy';unit.motionAt=time-.70*p.ingress;
      }else if(unit.motion==='deploy'){
        unit.motion=unit.moving?'walk':'idle';
      }
    }
    `+stage;
  const field='unity-beta/battle.js';
  patch(field,get(field).includes(launch)?launch:stage,separate+launch);
}
