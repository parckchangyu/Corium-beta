import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {installIngress} from './ingress-adapter.mjs';
import {installUnityGallery} from './unity-gallery.mjs';

// Switch every entry point together. A player without StageView.air,
// the gallery camera or the native terrain must never receive this schema.
const root=process.argv[2];
const get=path=>readFileSync(join(root,path),'utf8');
const put=(path,value)=>writeFileSync(join(root,path),value);
const src=name=>readFileSync(new URL(name,import.meta.url),'utf8');
if(process.argv.includes('--prepare')){
  // Restore only the importer anchors removed by the final gallery pass.
  const path='territos/v17/skill-book.js';
  put(path,get(path).replace('elite-motion|stage-renderer|figures','elite-motion|three-renderer|stage-renderer|figures')
    .replace('(?:figures|stage-view)','(?:figures|world|stage-view)'));
  process.exit(0);
}
const probe=process.argv.includes('--probe');
const child=get('unity-beta/index.html');
assert.ok(probe||child.includes('name="corium-native" content="1"'),
  'This package requires the Unity field, native rigs and gallery camera');
const id=JSON.parse(get('release.json')).release;
const bridge=s=>s.replaceAll('CoriumThree','CoriumStage').replaceAll('corium-three-ready','corium-unity-ready');
const clip=(s,a,b,body='')=>{
  const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
  assert.ok(i>=0&&j>i,'missing '+a);
  return s.slice(0,i)+body+s.slice(j);
};
const previous=get('online.js');
const first=previous.indexOf('// The existing account application'),end=previous.indexOf('// Keep CPU, command time',first);
assert(first>=0&&end>first);
let host=previous.slice(first,end);
host=clip(host,'  // An elite can be deployed','  window.CoriumPaintStage=',[
  '  window.CoriumStageError=s=>failed.has(s);',
  '  window.CoriumReleaseStage=()=>{failed=new WeakSet();stop()};',''].join('\n'));
host=clip(host,'  // Preserve the familiar','  // Draw one continuous');
host=clip(host,'      camera.poses=CoriumStagePoses','      sample={view,time,camera};',[
  '      camera.air=terrain?.air||0;camera.low=!!terrain?.low;',
  '      camera.inspect=!!window.CoriumInspectJoints;camera.unityActor=true;',
  '      camera.poses=globalThis.CoriumStage.poses(i,e,view,time,camera.air);',
  '      if(i.crewOffsets)camera.crewOffsets=i.crewOffsets;',''].join('\n'));
host=host.replace('const failed=new WeakSet','let failed=new WeakSet')
  .replaceAll("'compatibility'","'failed'")
  .replace("view!==state||e.preview||i.input.id!=='stage'||","(!e.preview&&(view!==state||i.input.id!=='stage'))||")
  .replace('board!==i.canvas||sample?.view!==view','board!==i.canvas||!e.preview&&sample?.view!==view')
  .replace('contacts.update(camera.poses','contacts.update(i.contacts')
  .replace('launchModels(i,child,camera.poses,time);','')
  .replace('if(!frame)open(i);','if(!frame){open(i);camera.low=!!terrain?.low;}')
  .replace('if(!frame&&!state&&','if(!frame&&!globalThis.CORIUM_SKILL_PREVIEW&&!state&&')
  .replace(/^\s*.*(?:CoriumTileArt|CoriumFrontier).*$/gm,'')
  .replace("console.warn('CORIUM field fallback',ex.name)","console.warn('CORIUM field fallback',ex)");
const squad=clip(src('squad-inspector.js'),'    for(const [u,row] of i.actorsByUnit)','        const radius=[0,9,12,16]',[
  '    for(const [u,members] of i.members){','      if(!(u.hp>0))continue;',
  '      for(const {x,y} of members){',''].join('\n'));
let fx=clip(src('skill-fx.js'),'    const i=env.renderer;','  // Each faction stores','    return fallback;\n  }\n');
fx=clip(fx,'    const n=i?.actorsByUnit','  // The plane of a parry',[
  '    const p=i?.members?.get(u)?.find(v=>v.index===m.index);',
  '    if(p)return {x:p.x/scale,y:p.y/scale-[0,14,18,23][u.tier||1]};','  }',''].join('\n'));
const runtime=bridge([src('choreography.js'),
  fx,src('field-intel.js'),squad,src('camera.js'),src('pose-clock.js'),src('ingress.js'),src('native-poses.js'),src('unity-field.js'),host].join('\n;\n'));
assert.doesNotMatch(runtime,/WebGLRenderer|CoriumThree|\.actorsByUnit|\.matrixWorld|\bTHREE\.|launchModels\(/);
put('territos/v17/stage-renderer.js',runtime);
put('online.js',src('entry.js'));
for(const path of ['territos/v16/stage-view.js','territos/battle-v15.js','territos/v17/tactics.js'])put(path,bridge(get(path)));
const stagePath='territos/v16/stage-view.js';
put(stagePath,get(stagePath).replace('// Native translucent destination model is drawn by CoriumStage.',
  'globalThis.CoriumStage.destination(g,p,s,cp,focused);'));
installUnityGallery(get,put,id);
for(const path of ['index.html','command.html'])put(path,get(path)
  .replace(/elite-dossier-loader\.js\?[^"]+/g,'elite-dossier-loader.js?rev='+id)
  .replace('</head>','<style id="unity-stage-css">canvas#stage{background:transparent!important}</style></head>'));
let player=child.replace('parent.location.origin===location.origin','parent.origin===location.origin');
if(child.includes('name="corium-actors" content="1"')){
  // The native materials own pose, atlas filtering, rank, rim light and
  // geology. Do not patch generated GLSL names or compound the hull scale.
  player=clip(player,'// Retain native ore,','function coriumSampling(s){');
  player=clip(player,'// Diffuse bounce and a narrow','function coriumMineInlay(source){');
  player=player.replace('coriumSampling(coriumStrideSource(coriumRimSource(coriumShoreSource(raw),source.stage)))',
      'coriumSampling(coriumShoreSource(raw))')
    .replace('return submit.call(gl,shader,coriumFigureSource(scene,source.stage));','return submit.call(gl,shader,scene);');
  assert.doesNotMatch(player,/corium(?:StrideSource|RimSource|FigureSource|Enamel)\(/);
}
put('unity-beta/index.html',player);
put('unity-beta/battle.js',get('unity-beta/battle.js')
  .replace('if(camera?.authored){','if(camera?.authored&&!camera.unityActor){')
  .replace('fieldId=newId();known.clear();',"if(mode!=='skill-demo'||!state)fieldId=newId();known.clear();"));
installIngress(get,put);
console.log('Unity field, lobby, dossier, and skill exhibit',id);

// The former module tree is only a comparison fixture in CI. The live site
// must not expose an importable library, loader or secondary WebGL renderer.
put('territos/factions/actives.js',bridge(get('territos/factions/actives.js')));
put('unity-beta/battle.js',bridge(get('unity-beta/battle.js')));
put('territos/v16/world.js',bridge(get('territos/v16/world.js')));
for(const name of readdirSync(join(root,'assets/three'),{recursive:true})){
  if(/\.(?:js|mjs)$/i.test(name))rmSync(join(root,'assets/three',name));
}
rmSync(join(root,'territos/v17/three-renderer.js'),{force:true});
const release=JSON.parse(get('release.json'));
release.presentation='unity-only';
put('release.json',JSON.stringify(release,null,2)+'\n');
for(const file of ['index.html','command.html','beta-portal.js','online.js','unity-beta/index.html',
  'unity-beta/battle.js','territos/v16/stage-view.js','territos/battle-v15.js','territos/factions/actives.js',
  ...['stage-renderer','elite-dossier-loader','elite-dossier-viewer','shell','skill-book','skill-demo','tactics'].map(s=>'territos/v17/'+s+'.js')]){
  assert.doesNotMatch(get(file),/WebGLRenderer|CoriumThree|three-renderer|three\.(?:core|module)|\bTHREE\.|assets\/three\/[^"'\s]+\.m?js\b/,file);
}
