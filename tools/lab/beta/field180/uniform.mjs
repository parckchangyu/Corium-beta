// In the dossier, add one fine inlay per ten levels. Promotion keeps the
// gold surround on the deployed model, including after a level reset.
// Use the existing metal mask. No texture, rig or shared material edits.
export function gradeInlay(level,promoted){
  return promoted?4:level>=30?3:level>=20?2:level>=10?1:0;
}
export function uniform(loader,viewer,detail){
  const insert='const enamelBand={value:';
  loader('export function insignia(id)',gradeInlay+'\nexport function insignia(id)');
  loader(insert,'const inlay={value:0};\n   '+insert);
  loader('shader.uniforms.enamelBand=enamelBand;',
    'shader.uniforms.enamelBand=enamelBand;shader.uniforms.inlay=inlay;');
  loader('uniform float enamelBand;', 'uniform float enamelBand,inlay;');
  const edge='diffuseColor.rgb+=enamel*mask*smoothstep(.62,.98,panel)*.042;';
  loader(edge,edge+`
          if(inlay>.5){
            float seam=crHeight-enamelBand;
            float line=abs(seam);
            if(inlay>1.5)line=min(line,abs(seam-.046));
            if(inlay>2.5)line=min(line,abs(seam+.046));
            float stitch=1.-smoothstep(.009,.017,line);
            vec3 thread=inlay>3.5?vec3(1.26,.76,.21):vec3(.18)+enamel*.94;
            diffuseColor.rgb=mix(diffuseColor.rgb,thread,mask*stitch*.69);
          }`);
  loader('row.external={scene,skins,shadow,dissolve,bounce,ore,drift,materials,',
    'row.external={scene,skins,shadow,dissolve,bounce,ore,drift,materials,inlay,');
  const dress='if(u.promoted&&!row.external.regalia)dressUniform(row,u.id);';
  loader(dress,'row.external.inlay.value=gradeInlay(u.uniformLevel,u.promoted);\n   '+dress);
  const outfits="art.animate(row,{id,promoted:host.dataset.promoted==='true',side:0,serial:0,carry:0,mode:'to'},{moving:false},0,true,true);";
  viewer(outfits,`const uniformPose=()=>`+outfits.replace('{id,promoted:', '{id,uniformLevel:Number(host.dataset.uniformLevel),promoted:')+'uniformPose();');
  viewer("v.resize=new ResizeObserver(resize);",`v.uniform=new MutationObserver(()=>{if(!v.closed){uniformPose();requestDraw()}});
  v.uniform.observe(host,{attributeFilter:['data-uniform-level']});
  v.resize=new ResizeObserver(resize);`);
  viewer('v.resize?.disconnect();','v.resize?.disconnect();v.uniform?.disconnect();');
  const seal='id="eliteExhibit" data-promoted="';
  detail(seal,'id="eliteExhibit" data-uniform-level="${owned(u)?g.level:1}" data-promoted="');
  const lv="const lv=$('eliteLevel');";
  detail(lv,"pane.querySelector('#eliteExhibit').dataset.uniformLevel=String(next.level);\n        "+lv);
}
