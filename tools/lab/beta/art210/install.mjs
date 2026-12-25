import {contactLight,witness,carryBeat,depthMix} from './animation.mjs';
import {scorchedDeck,rimMotion,packFill} from './landscape.mjs';

// Apply after field180. Keep the source and assembled checks independent:
// missing or ambiguous hooks reject the release before any files are written.
export function installArt210(read,write){
  const changed=new Map();
  function edit(file,items){
    let body=read(file);
    for(const [before,after] of items){
      const at=body.indexOf(before);
      if(at<0||at!==body.lastIndexOf(before))throw Error('art210 '+file+' hook '+before.slice(0,52));
      body=body.replace(before,()=>String(after));
    }
    changed.set(file,body);
  }
  const loader='assets/three/elite-glb-loader-v1.js';
  // Per-instance uniforms. Use the skinned normal if the material has one.
  // No shader recompile on first hit. Keep the original pigment under the glow.
  edit(loader,[
    ['function gradeInlay(',contactLight+'\nfunction gradeInlay('],
    ['const inlay={value:0};',`const inlay={value:0};
   const contactAxis={value:new T.Vector4(0,0,0,0)},contactTint={value:new T.Color()};`],
    ['shader.uniforms.ore=ore;',`shader.uniforms.ore=ore;
       shader.uniforms.contactAxis=contactAxis;
       shader.uniforms.contactTint=contactTint;`],
    ["shader.vertexShader='uniform vec4 ore;", "shader.vertexShader='varying float armourLight;uniform vec4 contactAxis,ore;"],
    ['veinGlow=0.;',`veinGlow=0.;
          armourLight=0.;
          if(contactAxis.w>0.){
            #if defined(STANDARD) || defined(LAMBERT) || defined(PHONG)
              float alignment=dot(normalize(transformedNormal),mat3(viewMatrix)*contactAxis.xyz);
            #else
              float alignment=dot(normalize(mat3(modelMatrix)*normal),contactAxis.xyz);
            #endif
            armourLight=contactAxis.w*smoothstep(-.15,.68,alignment);
          }`],
    ["shader.fragmentShader='varying float veinGlow;", "shader.fragmentShader='varying float armourLight;uniform vec3 contactTint;varying float veinGlow;"],
    ['diffuseColor.rgb+=veinGlow*',`diffuseColor.rgb+=contactTint*armourLight*(.23+.55*mask+.22*panel);
          diffuseColor.rgb+=veinGlow*`],
    ['drift,materials,inlay,mixer:', 'drift,materials,inlay,contactAxis,contactTint,mixer:'],
    ['row.external.inlay.value=gradeInlay(',`contactLight(row.external.contactAxis.value,row.external.contactTint.value,u,time,
     !reduced&&!showcase&&(p.field||terminal?.name==='death')&&battle?.phase==='action'&&globalThis.CORIUM_VIEW?.particles!==false);
   row.external.inlay.value=gradeInlay(`]
  ]);

  // Reuse the one instanced damage batch. Carrier finales retain the whole
  // original budget and go first. Rest and reduced-motion displays never
  // animate the rim. The same disposal path owns all instance buffers.
  edit('territos/v17/three-renderer.js',[
    ['function articulate(plan,u,p,time,battle){',witness+'\n'+carryBeat+'\n  function articulate(plan,u,p,time,battle){'],
    ["    const v=plan.delivery;\n    if(plan.name==='walk'",`    witness(plan,u,p,time,battle,rotate);
    const v=plan.delivery;
    if(plan.name==='walk'`],
    ['    const rig=row.external;\n    if(reduced||!u.carry',`    carryBeat(row,u,p,time,reduced);
    const rig=row.external;
    if(reduced||!u.carry`],
    ['function createFinaleCarriers(T){',[scorchedDeck,rimMotion,packFill,'function createFinaleCarriers(T){'].join('\n')],
    ['const limit=112,tiers=', 'const holdPoint=new T.Vector3();\n  let sceneryCount=0;\n  const limit=112,tiers='],
    ['pose.updateMatrix();world.multiplyMatrices(ship.matrixWorld,pose.matrix);\n    batch.setMatrixAt(count,world);',
     'pose.updateMatrix();\n    batch.setMatrixAt(count,ship?world.multiplyMatrices(ship.matrixWorld,pose.matrix):pose.matrix);'],
    ['if(!tier||tier===4&&(!sunk||age>=1.15))continue;',`const hit=current.hullHits?.[side];
      const fresh=enabled&&hp>0&&hp<max&&time>=hit?.at&&time-hit.at<4.8&&current.phase!=='ended';
      if(!fresh&&!tier||tier===4&&(!sunk||age>=1.15))continue;`],
    ['if(!sunk)damage(points,time+side*.37,tier,row.faction);',`if(fresh)scorchedDeck(row,points,hit,time,block,low||i.pacing?.step>0);
      if(!tier)continue;
      if(!sunk)damage(points,time+side*.37,tier,row.faction);`],
    ['    if(!batch)return;\n    batch.count=count;batch.visible=count>0;',`    const hullCount=count;
    ship=null;
    if(enabled&&i.input?.id==='stage'&&!e.sequence&&current.winner==null&&
       current.matchMode!=='tutorial'&&(current.phase==='command'||current.phase==='action')){
      const economy=low||i.pacing?.step>0||i.used>=120;
      if(!batch)mount(i.fx);
      const ceiling=Math.min(limit,count+(economy?12:42));
      for(const u of current.troops||[]){
        if(count>=ceiling)break;
        if(u.mode!=='mining')continue;
        const row=i.actorsByUnit.get(u);
        if(row)packFill(u,row,time,current.elapsed,holdPoint,block,economy);
      }
      if(!economy&&count+24<=limit)rimMotion(e.stage,time,block);
    }
    sceneryCount=count-hullCount;
    if(!batch)return;
    batch.count=count;batch.visible=count>0;`],
    ['count=0;tiers.fill(0);','count=sceneryCount=0;tiers.fill(0);'],
    ['info:()=>({count,tiers:tiers.slice()', 'info:()=>({count:count-sceneryCount,sceneryCount,tiers:tiers.slice()']
  ]);
  // Spatialise existing field cues only. No new voices, timers, sample
  // requests or music changes. Preserve custom replacements and warnings.
  edit('territos/v17/sound.js',[
    ['function spatial(position,rank=1){',depthMix+'\n  function spatial(position,rank=1){'],
    ['    lastSpatial={kind,...sp};',`    if(!override&&battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW)depthMix(sp,kind,rank,density);
    lastSpatial={kind,...sp};`],
    ['howl.stereo?.(sp.pan,id);',"howl.stereo?.(howl===engagementBank&&sprite.startsWith('far')?(sp.reflectedPan??sp.pan):sp.pan,id);"],
    ["layer(engagementBank,'far'+farPlayed%3,1,.134);","layer(engagementBank,'far'+farPlayed%3,1,sp.reflection??.134);"]
  ]);
  for(const [file,body] of changed)write(file,body);
}
