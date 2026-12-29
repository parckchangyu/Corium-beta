import {readFile} from 'node:fs/promises';

// Install after the canonical motion, friend, lighting and terrain adapters.
// The battle and its worker never load anything from this module.
export async function installRender(patch,one){
  const files=await Promise.all(['render-gear.js','render-rig.js','render-units.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')));
  await patch('territos/v17/expedition.js',s=>one(s,'  function crest(id){',
    '  globalThis.CoriumHouseSeal=id=>houses[id]?.seal;\n  function crest(id){'));
  await patch('territos/v17/three-renderer.js',source=>{
    let s=source;
    const sub=(a,b)=>{s=one(s,a,b)};
    const before=(a,b)=>sub(a,b+'\n'+a);
    const after=(a,b)=>sub(a,a+'\n'+b);
    before('  function actors(i,e,current,time,showcase){',files.join('\n'));
    after('unitArt=await loadEliteArt(T,unitPlan,root);','      if(!preview)Platoon.catalog();');
    sub('if(!Number.isFinite(size.z)||size.z/size.x<2.7||size.z>3.80||size.x>1.35||size.y>1.18)',
        "if(!meta?.attachment&&(!Number.isFinite(size.z)||size.z/size.x<2.7||size.z>3.80||size.x>1.35||size.y>1.18))");
    sub('if(available&&time-u.at>=0','if((available||u.members?.length)&&time-u.at>=0');
    before('    const keep=new Set(live);','    Platoon.reconcile(i,live);');
    after('      const faction=u.faction||current.teams[u.side],troop=!u.id;',`
      if(troop&&u.members?.length&&!showcase&&!e.preview){
        const exit=terminal.get(u),p=exit?u:positions?.get(u)??CombatArt.position(u,time);
        if(!exit&&positions&&!positions.has(u))positions.set(u,p);
        Platoon.frame(i,e,current,u,faction,p,time,exit);
        continue;
      }`);
    sub('row.scale*=1.115;row.g.scale.multiplyScalar(1.115)','Platoon.elite(row,faction)');
    after("row.g.name='planned-movement:'+u.id;row.g.userData.plannedGhost=true;",'        Platoon.elite(row,u.faction||current.teams[u.side]);');
    const fill='function packFill(u,row,time,elapsed,point,block,low){';
    if(s.includes(fill))after(fill,`
  if(row.platoon){
    for(const n of row.platoon){
      const member=u.members.find(m=>m.index===n.index);
      if(!n.cargo||!n.pivot.visible||!(member?.hp>0))continue;
      packFill({...u,progress:member.progress},{g:row.g,body:n.deck,cargo:n.cargo,exit:row.exit},time,elapsed,point,block,low);
    }
    return;
  }`);
    after('function clearModelSelection(row){','    if(row.platoon)Platoon.release(row);');
    after('row.selected=!!on;',`    if(row.eliteScale&&row.outline?.material){
      const c=side?0xff9178:0x87e9ff,r=(on?.347:.302)/row.scale;
      row.outline.material.color.setHex(on?0xdbff8e:c);
      row.outline.material.opacity=on?.98:.72;
      row.outline.scale.set(r,r,.045/row.scale);
      row.outline.visible=row.g.visible&&!row.exit&&!row.g.userData.plannedGhost&&!(row.g.userData.dropHeight>.1);
      return;
    }`);
    if(s.includes('unitArt?.freeGpu300?.();'))after('unitArt?.freeGpu300?.();','  Platoon.freeGpu();');
    sub('function dispose(){for(const input of [...instances.keys()])release(input);',
        'function dispose(){for(const input of [...instances.keys()])release(input);Platoon.dispose();');
    sub('function actorInfo(){return last?','function squadInfo(){return Platoon.info(last)}\n  function actorInfo(){return last?');
    sub('unitArtInfo,actorInfo,mineInfo,','unitArtInfo,actorInfo,squadInfo,mineInfo,');
    // Keep the crew color and depth separate even at DPR=1 when fighting
    // alongside an elite. Ordinary crew pixels retain their original alpha.
    sub('const refine=crewRatio>Math.max(1,ratio)&&i.actors.children.some(',
      'const refine=(crewRatio>Math.max(1,ratio)||i.hasPlatoons&&i.hasFieldElites)&&i.actors.children.some(');
    sub('uniforms:{colorMap:{value:target.texture},depthMap:{value:target.depthTexture}},',
      'uniforms:{colorMap:{value:target.texture},depthMap:{value:target.depthTexture},eliteMask:{value:pp.mask.texture},eliteDepth:{value:pp.mask.depthTexture},focus:{value:new T.Vector4()},enableCrewFade:{value:0}},');
    sub('          uniform sampler2D colorMap,depthMap;\n          void main(){',
      '          uniform sampler2D colorMap,depthMap,eliteMask,eliteDepth;\n          uniform vec4 focus;uniform float enableCrewFade;\n          void main(){');
    after('            ${crewStyle.shader}',`
            if(enableCrewFade>.5){
              vec4 elite=texture2D(eliteMask,vUv);
              float nearFocus=1.-smoothstep(.35,1.,length((vUv-focus.xy)*focus.zw));
              float overlap=step(.5,elite.a)*step(gl_FragDepth,texture2D(eliteDepth,vUv).r);
              gl_FragColor.rgb*=1.-.28*nearFocus;
              gl_FragColor.a*=mix(1.-.20*nearFocus,mix(.32,.16,step(.8,elite.r)),overlap);
            }`);
    after('    const {target,scene}=pp.crew;',`    const fade=pp.crew.material.uniforms;
    fade.enableCrewFade.value=i.hasPlatoons&&i.hasFieldElites?1:0;
    fade.focus.value.copy(pp.focus);`);
    // Selection and persistent silhouette share one depth-tested mask.
    // Non-selected pixels are gray. Selected pixels are white.
    before('      if(chosen||!pp.maskReady){',`      pp.focus??=new T.Vector4();
      pp.focus.set(-4,-4,1,1);
      if(chosen){
        const head=chosen.g.position.clone();head.y+=chosen.scale*.48;head.project(cam);
        const d=Math.max(.01,PIX*i.e.scale*1.63);
        pp.focus.set(.5+.5*head.x,.5+.5*head.y,w/d,h/d);
      }
      const silhouettes=[];
      if(i.hasFieldElites&&!i.e.preview){
        for(const row of i.actorsByUnit.values())if(row.eliteScale&&row.g.visible&&!row.exit&&row!==chosen)silhouettes.push(row);
      }
      const many=silhouettes.length>0;
      if(many){
        pp.material.uniforms.selectionEnabled.value=1;
        pp.material.uniforms.selectionWindow?.value.set(0,0,1,1);
      }`);
    sub('if(chosen||!pp.maskReady){','if(chosen||many||!pp.maskReady||pp.hadSilhouette){');
    before('      if(chosen){\n        for(const obj of i.actors.children)',`      pp.hadSilhouette=!!chosen||many;
      if(many){
        const roots=new Set(silhouettes.map(row=>row.g));
        for(const obj of i.actors.children)if(obj.visible&&!roots.has(obj)){hidden.push(obj);obj.visible=false}
        for(const row of silhouettes)for(const obj of row.g.children)if(obj.visible&&obj!==row.body){hidden.push(obj);obj.visible=false}
        try{
          pp.maskMaterial.color.setScalar(.21);scene.overrideMaterial=pp.maskMaterial;r.render(scene,cam);
        }finally{pp.maskMaterial.color.setScalar(1);scene.overrideMaterial=original.override;restoreHidden()}
      }`);
    sub('float edge=0.;float z=1.;','float edge=0.;float accent=0.;float z=1.;');
    sub('edge=1.;z=min(z,sd);','edge=1.;accent=max(accent,texture2D(selectionMap,uv).r);z=min(z,sd);');
    sub('gl_FragColor=vec4(.83,.98,.61,1.);','gl_FragColor=accent>.8?vec4(.83,.98,.61,1.):vec4(.70,.87,.95,.44);');
    return s;
  });
}
