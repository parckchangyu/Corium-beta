// One release for the existing PWA, authenticated lobby, Unity and both friendly seats.
// Always start with the verified game packages. Repeated assembly must be byte stable.
import {releaseVersion} from './release-version.mjs';
import {existsSync,readFileSync as read,writeFileSync as write,rmSync,copyFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {readyShell,readyRuntime} from './ready.mjs';
import {stageGait} from './gait-patch.mjs';
import {installEffects} from './effect-clock.mjs';
import {attachRemote} from './remote.mjs';
import {recoverMiners} from './miner-recovery.mjs';
import {updateTraining} from './squad-training.mjs';
import {tenGrid} from './ten-grid.mjs';
import {lockedTraining} from './locked-training.mjs';
import {guardWeapons} from './weapon-guards.mjs';
import {stepSeconds,eliteTempo} from './pace.mjs';
import {enablePhaseOrders} from './phase-orders.mjs';
import {unityTileOutcomes} from './tile-outcomes.mjs';
import {polishSquadGait} from './squad-gait.mjs';
import {buildFigureArt} from './figure-art.mjs';
import {installFieldCuts} from './field-cuts.mjs';
import {installCombatAudio} from './combat-audio.mjs';
import {squadDock} from './squad-dock.mjs';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]),generator=resolve(process.argv[3]);
const get=file=>read(join(root,file),'utf8'),put=(file,body)=>write(join(root,file),body);
const src=file=>read(new URL(file,import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value).digest('hex');
const json=file=>JSON.parse(get(file));
tenGrid(root);
await enablePhaseOrders(root);
const manifest=json('assets/identity/beta/manifest.webmanifest');
assert.equal(manifest.id,'../../../?app=corium-beta');
assert.equal(manifest.start_url,'../../../');
const web=json('three-build.json'),beta=json('beta-build.json'),u=json('unity-beta/revision.json');
assert.equal(web.source,beta.source);
assert.match(web.source,/^[a-f0-9]{40}$/);
assert.match(u.source,/^[a-f0-9]{40}$/);
assert.match(u.version,/^2\.\d{3}$/);
assert(Number.isSafeInteger(u.run)&&u.run>0);
assert.deepEqual([web.corps.board,web.corps.mines,web.corps.roles],[10,3,7]);
const rel='r-'+u.source+'-'+u.run;
const current=get('index.html');
const renew=current.includes('data-beta-pages')&&!current.includes('data-corium-release=');
const archive='base-shell.txt';
if(renew) put(archive,current);
const base=get(archive);
assert(base.includes('data-beta-pages')&&base.includes('beta-portal.js'));
const raw=get('unity-beta/index.html');
if(!raw.includes('data-unified-boot'))put('unity-beta/boot.txt',raw);
const rawUnity=get('unity-beta/boot.txt');
assert(rawUnity.includes(rel+'/CoriumGame.js'));
const capable=rawUnity.includes('<meta name="corium-online" content="1">');
const stage=rawUnity.includes('<meta name="corium-stage" content="1">');
const previous=process.env.CORIUM_PREVIOUS_RELEASE
  ?JSON.parse(read(process.env.CORIUM_PREVIOUS_RELEASE,'utf8'))
  :existsSync(join(root,'release.json'))?json('release.json'):null;
const engine=hash(get('campaign-study.js'));
const {generate}=await import(pathToFileURL(join(generator,'generate.mjs')));
const tmp=join(root,'unity-beta/staged-rules.js');
await generate(join(root,'campaign-study.js'),tmp);
// The squad simulation reports a sequence of one-cell walks, without the
// entry/exit flags used by elite paths. Keep a constant travel rate through
// intermediate cells. The feet ease separately in squad-gait.mjs.
function throughStep(text){
  const old='const f=t<rampIn?',smooth='const f=troop||unit.motion?.autoMove&&chain&&!chain.regroup?t:t<rampIn?';
  const next=text.replace(old,smooth);
  assert.equal(next.split(smooth).length,2);
  return next;
}
const rules=throughStep(readyRuntime(unityTileOutcomes(read(tmp,'utf8'))));
put('territos/v17/combat-art.js',throughStep(get('territos/v17/combat-art.js')));
if(process.env.CORIUM_JS)write(process.env.CORIUM_JS,rules);
rmSync(tmp);
const adapted=attachRemote(rules);
const ctx={};
runInNewContext(adapted,ctx,{timeout:8000,contextCodeGeneration:{strings:false,wasm:false}});
assert.equal(JSON.parse(ctx.CoriumGame.Lobby()).units.length,80);
assert.equal(JSON.parse(ctx.CoriumGame.Lobby()).goal,5000);
assert.equal(typeof ctx.CoriumGame.BindRemote,'function');
for(let stage=1;stage<=20;stage++){
  const s=JSON.parse(ctx.CoriumGame.Start(JSON.stringify({stage})));
  assert.equal(s.goal,5000);assert.equal(s.mines.length,3);assert.equal(s.houses.length,2);assert.equal(s.actors.length,2);
  assert.equal(s.stage,stage);
}
const landscapes=['coast','quarry','grove','core'].map(name=>{
  const art=read(new URL('./terrain/'+name+'.webp',import.meta.url));
  put('terrain-'+name+'.webp',art);
  return hash(art);
});
const landmarks=src('landmarks.js').replace('__LANDMARK_DATA__',
  read(new URL('./terrain/landmarks.bin',import.meta.url)).toString('base64'));
const id=hash([...['unity-field.js','unity-gallery.mjs','native-poses.js','ingress.js','ingress-adapter.mjs','native-player.mjs'].map(src),hash(landmarks),...landscapes,hash(src('effect-clock.mjs')),hash(src('ready.mjs')),hash(src('gait-patch.mjs')),hash(src('release-version.mjs')),u.source,u.run,web.source,engine,hash(adapted),...['pose-clock.js','combat-audio.mjs','field-cuts.mjs','choreography.js','elite-action.js','combat-motion.js','skill-strokes.js','bearing.js','frontier.js','tile-art.js','return-pose.js','glass.css','entry.js','entry.css','field-intel.js','squad-inspector.js','skill-fx.js','weapon-guards.mjs','squad-dock.mjs','squad-gait.mjs','phase-orders.mjs','ten-grid.mjs','locked-orders.mjs','locked-training.mjs','pace.mjs','return-march.mjs','combat-ai.mjs','miner-recovery.mjs','squad-training.mjs','figure-art.mjs','crew-surface.mjs','elite-skin.mjs','camera.js','poses.js','pinch.js','host.js','ground-material.js','biome-surface.js','boot.js','assemble.mjs'].map(src)].join('|')).slice(0,18);
const delivery=process.env.CORIUM_DELIVERY_SOURCE;
const version=releaseVersion(previous,id,delivery,u.version);
const build=body=>body.replaceAll('__VERSION__',version).replaceAll('__BUILD__',id);
const prefetch=[...rawUnity.matchAll(/(?:codeUrl|dataUrl):'([^']+)'/g)].map(m=>'./unity-beta/'+m[1]);
assert.equal(prefetch.length,2);
assert(prefetch.every(v=>v.startsWith('./unity-beta/'+rel+'/Build/')));
const change=(s,needle,repl)=>{
  assert.equal(s.split(needle).length,2,'Unexpected delivery anchor '+needle.slice(0,60));
  return s.replace(needle,()=>repl);
};
const clean=rawUnity.replaceAll(u.version,version).replace(/src="r-[\da-f]{40}-\d+\/CoriumGame\.js[^"]*"/,'src="battle.js?rev='+id+'"');
assert.notEqual(clean,rawUnity);
let boot=change(clean,'<script>\nconst statusLine=', '<script data-unified-boot>\n'+build(src('boot.js')+'\n'+src('biome-surface.js')+'\n'+src('ground-material.js'))+'\n</script>\n<script>\nconst statusLine=');
boot=change(boot,'devicePixelRatio:Math.min(1.5,devicePixelRatio)','devicePixelRatio:window.CoriumFieldRatio()');
boot=change(boot,".then(()=>document.querySelector('main').remove())",".then(window.CoriumStageStarted)");
boot=change(boot,'if(!window.CoriumGame||', 'if(!window.CoriumStage){}else if(!window.CoriumGame||');
boot=change(boot,".catch(e=>statusLine.textContent='실행 오류 · '+e);",
  ".catch(()=>{window.coriumStageFailed=1});");
boot=change(boot,"{statusLine.textContent='게임 파일을 읽을 수 없습니다.", "{window.coriumStageFailed=1;statusLine.textContent='게임 파일을 읽을 수 없습니다.");
// Never mutate the verified Unity package or compound the geometry pass.
// Only ship a new model URL when the source or art recipe actually changes.
const art='art-'+hash(rel+'|'+src('figure-art.mjs')+'|'+src('crew-surface.mjs')+'|'+src('elite-skin.mjs')).slice(0,12);
const original=join(root,'unity-beta',rel,'StreamingAssets/Corium');
const figures=join(root,'unity-beta',art,'Corium');
assert.deepEqual(buildFigureArt(original,figures),{elites:80,troopers:84});
for(const faction of ['union','black_comet','astra','monarch']){
  const file='carrier-'+faction+'.glb';
  copyFileSync(join(original,file),join(figures,file));
}
assert.equal(readdirSync(figures).filter(f=>f.endsWith('.glb')).length,168);
boot=change(boot,"streamingAssetsUrl:'"+rel+"/StreamingAssets'","streamingAssetsUrl:'"+art+"'");
for(const name of readdirSync(join(root,'unity-beta'))){
  if(/^art-[a-f0-9]{12}$/.test(name)&&name!==art)
    rmSync(join(root,'unity-beta',name),{recursive:true,force:true});
}
put('unity-beta/battle.js',adapted);
put('unity-beta/index.html',boot);
const init='<script>history.replaceState(history.state,"","./"+location.search+location.hash)</script>';
const entry='<div id="coriumEntry" role="status" aria-label="전장 준비 중" hidden>'+
  '<div class="entryMark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 1 6 12 1 16l10 7-4-9 6-9 7 9-5 3 2 4 7-6L15 1z"/></svg>CORIUM</div>'+
  '<i class="entryTrack"></i></div>';
const shell=readyShell(base).replace('data-beta-pages','data-beta-pages data-corium-release="'+id+'"')
  .replace(/v[12]\.\d{3} · BETA/,'v'+version+' · BETA')
  .replace(/\| v[12]\.\d{3}<\/title>/,'| v'+version+'</title>')
  .replace(/beta-portal.js\?v=[^"]+/,'beta-portal.js?v='+version+'&rev='+id)
  .replace(/battle-v15.js\?[^"]+/, 'battle-v15.js?rev='+id)
  .replace(/three-renderer.js\?[^"]+/, 'stage-renderer.js?rev='+id)
  .replace(/v16\/world.js\?[^"]+/, 'v16/stage-view.js?rev='+id)
  .replace(/(tactics|combat-art|skill-book|actives|expedition|season|environment|shell)\.js\?[^"]+/g,(_,script)=>script+'.js?rev='+id)
  .replace('</head>',()=>'<style id="corium-glass">'+src('glass.css')+src('entry.css')+'</style></head>')
  .replace(/<\/body>/,entry+'<script src="./online.js?rev='+id+'"></script></body>');
assert(shell.includes('stage-renderer.js?rev=')&&shell.includes('stage-view.js?rev='));
assert(shell.includes('id="drawer"')&&shell.includes('id="tags"')&&shell.includes('id="menuDeck"'));
{
  const portal=get('beta-portal.js');
  assert(portal.includes('wss://corium-friends.onrender.com/play')&&portal.includes('FriendField.receive(next,silent)'));
  put('beta-portal.js',change(portal,"const build='"+web.version+"',endpoint=","const build='"+version+"',endpoint="));
}
let input=get('territos/battle-v15.js');
if(!input.includes('CoriumSquadInspector?.tap')){
  input=change(input,'function hidePanels(){pointer.preview=', 'function hidePanels(){globalThis.CoriumSquadInspector?.close();pointer.preview=');
  input=change(input,'  if (cp) {showCaptain(cp);return}',`  if (cp) {showCaptain(cp);return}
  if(!selection?.mode&&globalThis.CoriumSquadInspector?.tap(x,y,tile))return;`);
}
if(!input.includes('globalThis.CoriumEntry?.hold')){
  const before="  const reel=typeof BattleCinema!=='undefined'?BattleCinema.frame(now):null;";
  input=change(input,before+'\n  if(document.hidden||LandscapeGate.blocked()||globalThis.CoriumRecovery?.hold(now)){',
    "  if(globalThis.CoriumEntry?.hold && !document.hidden&&!LandscapeGate.blocked()&&globalThis.CoriumEntry.hold(now)){BattleFrameClock.reset();frameRemainder=0;return}\n"+before+
    "\n  if(document.hidden||LandscapeGate.blocked()||(!globalThis.CoriumEntry&&globalThis.CoriumRecovery?.hold(now))){");
}
const loop=input.replace('  if(document.documentElement.dataset.onlineUnity){last=now;return}\n','');
const begin=loop.indexOf('  const [a,b]=fingers.values()'),end=loop.indexOf("\n}\nc.addEventListener('lostpointercapture'",begin);
assert(begin>0&&end>begin&&loop.slice(begin,end).includes('gesture.twist'));
const line=loop.indexOf('\n',begin);
put('territos/battle-v15.js',loop.slice(0,line+1)+src('pinch.js').trimEnd()+loop.slice(end));
let renderer=change(polishSquadGait(get('territos/v17/three-renderer.js')),'new T.WebGLRenderer({canvas,antialias:true,alpha:false,',
  "new T.WebGLRenderer({canvas,antialias:true,alpha:input.id==='stage',");
renderer=change(renderer,'i.headlands=i.scenery&&isCoast(e.stage)?',`
    i.frontier=i.input.id==='stage'&&!e.preview&&e.master&&e.boardSize===10&&e.stage>=1&&e.stage<=20
      ?globalThis.CoriumFrontier?.mount(T,i,e,ownMesh,cliffTexture):null;
    i.headlands=i.scenery&&isCoast(e.stage)?`);
renderer=change(renderer,'actorPixelPass(i,w,h);i.lastSubmitMs=',`
          i.stagePresented=!showcase&&!e.preview&&input.id==='stage'&&
             !!globalThis.CoriumPaintStage?.(i,e,current,time,w,h);
          if(i.stagePresented)globalThis.CoriumTacticalLayer(i,e,current);
          else actorPixelPass(i,w,h);
          i.lastSubmitMs=`);
renderer=change(renderer,'if(i.gridLine)drawPixelGrid(g,i,e,showcase);else i.overlayGridSegments=0;',`
      if(!showcase&&!e.preview&&input.id==='stage'&&globalThis.CoriumStraightGrid){
        globalThis.CoriumStraightGrid(g,e,gridAppearance(e,false));i.overlayGridSegments=2*(i.boardSize+1);
      }else if(i.gridLine)drawPixelGrid(g,i,e,showcase);else i.overlayGridSegments=0;`);
renderer=change(renderer,'i.reliefGridLine.material.opacity=i.gridAppearance.inner;', "i.reliefGridLine.material.opacity=input.id==='stage'&&!showcase?0:i.gridAppearance.inner;");
// Route the existing pose solver through the personal P-series clips before
// the legacy skill fallback. Preserve its joint locks, foot IK and blend timing.
const module=(text,old,name)=>change(text,old+'.js?rev='+web.source,name+'.js?rev='+id);
// Match the displayed Black Comet hull and its tap polygon. The
// simulation continues to use its existing four berth cells.
renderer=change(renderer,"externalCarriers.has(faction)?1.085:1","externalCarriers.has(faction)?(1.2/COAST_HULL_SCALE):1");
renderer=change(renderer,'  function actors(i,e,current,time,showcase){',`
  function actors(i,e,current,time,showcase){
    const onStage=i.input.id==='stage'&&!showcase&&!e.preview&&current.winner==null;
    const poseTail=onStage?globalThis.CoriumPoseClock.frame(current):0;`);
renderer=change(renderer,'movement.fieldPositions(live,terminal,time,CombatArt.position,statuses,current.teams)',
  'movement.fieldPositions(live,terminal,time+poseTail,CombatArt.position,statuses,current.teams)');
renderer=change(renderer,'else unitArt.animate(row,u,p,time,e.reduced,showcase,current);',`else {
        const display=onStage&&fieldElite&&!launch?globalThis.CoriumPoseClock.sample(u,p,time,current,poseTail):null;
        if(display)unitArt.animate(row,display.u,display.p,display.time,e.reduced,showcase,display.battle);
        else unitArt.animate(row,u,p,time,e.reduced,showcase,current);
      }`);
renderer=module(renderer,'elite-glb-loader-v1','stage-loader');
renderer=module(renderer,'skill-objects','stage-objects');
const deploymentRef='./deployment.js?rev='+web.source;
const objects=get('assets/three/skill-objects.js');
assert.equal(objects.split(deploymentRef).length,3);
put('assets/three/stage-objects.js',objects.replaceAll(deploymentRef,'./stage-deployment.js?rev='+id));
// Mark the exact pass that drew the arrival. This also covers a detached
// pack when its pilot has left the field. No extra scan or per-actor timers.
let deployment=change(get('assets/three/deployment.js'),'    const a=h.yaw,p=h.ground,t=clamp(age/LAND)',
 '    paint.arriving=true;\n    const a=h.yaw,p=h.ground,t=clamp(age/LAND)');
deployment=change(deployment,'    const ship=paint.hull?.(h.side);',
  '    paint.arriving=true;\n    const ship=paint.hull?.(h.side);');
// A wider twin engine silhouette and a pair of curved cooling trails keep
// the detached vehicle legible even when it crosses the same squad twice.
deployment=change(deployment,'const size=k*(1-smooth((t-.87)/.13));',
 'const size=k*(1.18+.29*peel)*(1-smooth((t-.87)/.13));');
deployment=change(deployment,'    const power=(.71+',`    if(paint.particles&&paint.ribbon&&age>.018){
      const tail=Math.min(age,age>LAND?.124:.083);
      const tip=packFlight(h,age-tail,dock);
      const mid=packFlight(h,age-tail*.5,dock);
      const port=v=>local(v.p,v.yaw,.167*s*v.size,-.204*v.size*Math.cos(v.pitch),-.204*v.size*Math.sin(v.pitch));
      const q=port(mid),end=port(tip);
      paint.ribbon(t=>{
        const a=1-t;
        return off(nozzle,(q.x-nozzle.x)*2*t*a+(end.x-nozzle.x)*t*t,
          (q.y-nozzle.y)*2*t*a+(end.y-nozzle.y)*t*t,
          (q.z-nozzle.z)*2*t*a+(end.z-nozzle.z)*t*t);
      },.033*size,0xff963c,.72*clamp(age/.12));
    }
    const power=(.71+`);
deployment=change(deployment,'side*(.16+.151*deploy)','side*(.16+.205*deploy)');
deployment=change(deployment,'const scale=smooth(t/.31)*(1-.18*f)*fade;',
 'const scale=1.16*smooth(t/.31)*(1-.18*f)*fade;');
put('assets/three/stage-deployment.js',deployment);
renderer=change(renderer,'i.skillObjects.draw(current,time,paint,i.actorsByUnit);',
 'i.skillObjects.draw(current,time,paint,i.actorsByUnit);i.stageArrival=!!paint.arriving;');
renderer=change(renderer,'const progress=(time-w.at)/span;',`const progress=(time-w.at)/span;
        if(progress>=0&&progress<1){
          const a=row.g.rotation.y-row.pivotFrom;
          p.sightTurn={arc:Math.atan2(Math.sin(a),Math.cos(a)),t:progress};
        }`);
renderer=change(renderer,'row.g.rotation.y=row.turnFrom+p.turn*f;',`
        const regroup=fieldElite?globalThis.CoriumFieldPolish?.turn(u,p):null;
        row.g.rotation.y=row.turnFrom+p.turn*(regroup??f);`);
// The same ground-history sample feeds both render paths. Keep the wet rim,
// gravel, leaves and cinders on the original boot clock through a phase change.
let climate=change(get('assets/three/field-weather.js'),"chain.at!==u.stepAt||state.phase==='command'",
  "chain.at!==u.stepAt||state.phase==='command'&&!chain?.regroup");
climate=change(climate,'const {traces,steps}=record.sample(s,t);',`const {traces,steps}=record.sample(s,t);
      i.stageSteps=visible?steps:null;i.stageWind=w;`);
put('assets/three/stage-weather.js',climate);
renderer=module(renderer,'field-weather','stage-weather');
renderer=change(renderer,'if(!e.preview&&!showcase)sightHints(g,e,current);',`
      if(i.stagePresented&&!showcase&&!e.preview&&!e.reduced&&!e.sequence&&i.stageSteps?.length)
        globalThis.CoriumFieldPolish?.tracks(g,e,i,time,climate.surfaceContact,low);
      globalThis.CoriumSkillFX?.draw(g,e,current,time,shots,i);
      if(!e.preview&&!showcase){
        globalThis.CoriumSquadInspector?.frame(i,e,current,g);
        sightHints(g,e,current);
      }`);
// The WebGL fallback used to compress every deposit and rock whenever
// the camera put a soldier behind it. Keep the full sculpt and the genuine
// rockfall, impact and fracture cues at all camera angles.
renderer=change(renderer,
  'for(const r of rocks||[])if(!list.some(p=>p.x===r.x&&p.y===r.y))',
  'for(const r of rocks||[])if(!isCoast(e.stage)&&!list.some(p=>p.x===r.x&&p.y===r.y))');
renderer=change(renderer,'if(isCoast(e.stage)&&coastPlan)coastScatter(i,e,current);',
  'if(isCoast(e.stage)&&coastPlan&&!i.coastDecor)coastScatter(i,e,current);');
const propsStart=renderer.indexOf('    if(i.region)regional.animateProps(i.props,current,e,time);');
const propsEnd=renderer.indexOf("    const corona=materials.get('ore-halo');",propsStart);
assert.ok(propsStart>=0&&propsEnd>propsStart&&renderer.slice(propsStart,propsEnd).includes('prop.scale.y=k;'));
renderer=renderer.slice(0,propsStart)+`    if(i.region){
      regional.animateProps(i.props,current,e,time);
      for(const prop of i.props.children){
        const body=prop.userData.rock?.body;
        if(body)body.scale.y=1;
      }
    }
`+renderer.slice(propsEnd);
put('territos/v17/stage-renderer.js',renderer);
put('assets/three/stage-loader.js',module(get('assets/three/elite-glb-loader-v1.js'),'union-action-polish','stage-action'));
let poses=change(get('assets/three/union-action-polish.js'),'variant=poseSkill(motion.skillId,casting,progress,c,set,v=>{shift=v});',
 `variant=globalThis.CoriumCombatMotion?.pose(motion.skillId,casting,progress,c,set,v=>{shift=v})||
       poseSkill(motion.skillId,casting,progress,c,set,v=>{shift=v});`);
poses=change(poses,' finishMotion(id,plan,motion,bodyTime,now);',` finishMotion(id,plan,motion,bodyTime,now);
 if(motion.skillId)globalThis.CoriumCombatMotion?.grip(plan,motion.skillId,name==='cast',progress);`);
poses=change(poses,'   carryWound302(id,plan,u,p,now,battle);',`   carryWound302(id,plan,u,p,now,battle);
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   globalThis.CoriumFieldPolish?.body(plan,u,p,now);
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced)
   {
     globalThis.CoriumEliteAction?.apply(id,plan,u,p,now,battle,motion);
     globalThis.CoriumSkillStrokes?.apply(id,plan,u,p,now,battle,motion,progress);
     globalThis.CoriumBearing?.apply(id,plan,u,p,now,battle,motion);
   }`);
// The first visible frame can be well into a cue on a busy mobile GPU.
// Anchor the splice to the actual cue and constrain ambiguous IK rotations
// before either the local rig or the Unity stage reads its joint palette.
poses=change(poses,'r.transition={at:now,span:plan.blend,planted:r.planted,',
  `const cue=field?globalThis.CoriumEliteAction?.splice(plan,u,motion,r.time,now):null;
   r.transition={at:cue??now,span:plan.blend,planted:r.planted,`);
poses=change(poses,' if(field)settleUpperBody(T,r,plan,u,p,now,row.g);',
  ` if(field)settleUpperBody(T,r,plan,u,p,now,row.g);
 globalThis.CoriumEliteAction?.settle(r,plan,u,now,field);`);
put('assets/three/stage-action.js',stageGait(poses,get,put,module));
squadDock(root);
guardWeapons(root);
updateTraining(root);
lockedTraining(root);
for(const file of ['beta-portal.js','territos/v17/expedition.js'])put(file,recoverMiners(get(file)));
// Keep staging on a single flat tactical coordinate system. The scenery and
// posed units retain the original surface height. Picks invert that same plane.
// Let the diamond occupy more of a landscape screen. Keep the far tile
// below the health bars and move the right corner away from the log. The
// shared projection drives Unity, decals, picks, film moves and pinch.
const framed=change(change(change(get('territos/v16/world.js'),
  '(w-left-right)/870,(h-top-bottom)/492','(w-left-right)/844,(h-top-bottom)/514'),
  'const x=(left+w-right)*.5,y=(top+h-bottom)*.5+fit*12;',
  'const x=w*.5+(left-right)*.30,y=(top+h-bottom)*.5-fit*7;'),
  'defaultZoom:1.10,introZoom:1}', 'defaultZoom:1.14,introZoom:.96}');
const world=change(framed,'    return {boardSize,scale,zoom,rotation,time,reduced,sequence,stage:number,state:scene,surface,master,plane,point,pick,gridPoint,pickGrid,gridPath,tileOutline,gridSegments};',`
    if(!showcase && !globalThis.CORIUM_SKILL_PREVIEW){
      const flat=(x,y)=>{
        const p=unproject(x,y),a=Math.floor(p.x+.5),b=Math.floor(p.y+.5);
        return a<0||b<0||a>=boardSize||b>=boardSize?{x:-1,y:-1}:{x:a,y:b};
      };
      const outline=(x,y)=>[plane(x-.5,y-.5),plane(x+.5,y-.5),plane(x+.5,y+.5),plane(x-.5,y+.5)];
      return {boardSize,scale,zoom,rotation,time,reduced,sequence,stage:number,state:scene,surface,master,plane,point,
        gridPoint:plane,pick:flat,pickGrid:flat,tileOutline:outline,
        gridPath:(a,b,c,d)=>[plane(a,b),plane(c,d)],
        gridSegments:(x,y)=>{const p=outline(x,y);return p.map((a,k)=>[a,p[(k+1)%4]])}};
    }
    return {boardSize,scale,zoom,rotation,time,reduced,sequence,stage:number,state:scene,surface,master,plane,point,pick,gridPoint,pickGrid,gridPath,tileOutline,gridSegments};`);
// Keep the canvas marks as a fallback if the ground pass is unavailable.
const groundDocks=change(change(world,'        const at=dockedSite(current,side);',
  '        if(e.groundMarks)break;\n        const at=dockedSite(current,side);'),
  'if(selectedTag)for(const v of border(current.site[0]))',
  'if(selectedTag&&!e.groundMarks)for(const v of border(current.site[0]))');
const intelTiles=change(groundDocks,'      globalThis.DockWatch?.draw(g,e,current);',
  '      globalThis.CoriumIntel?.ranges(g,e,current,tileLine);\n      globalThis.DockWatch?.draw(g,e,current);');
const intelHud=change(intelTiles,'      fieldSignals.draw(g,e,current,time,selection,w,h);',
  '      globalThis.CoriumIntel?.shipments(g,e,current,w,h);\n      fieldSignals.draw(g,e,current,time,selection,w,h);');
put('territos/v16/stage-view.js',change(intelHud,'  function drawNativeUnitHud(g,u,h,time,trooper,e){',`  function drawNativeUnitHud(g,u,h,time,trooper,e){
    // Keep the pack's climb and summoning circle clear for a fraction
    // of a second. Real damage, targeting and selection stay readable.
    if(!trooper&&!e.reduced&&!e.preview&&u.live!==false&&u.curhp>=u.hp&&
       !u.impact&&!u.strike&&u.stepAt==null&&!(typeof selection!=='undefined'&&selection===u)){
      const age=time-u.entryAt,land=u.faction==='monarch'?.38:u.faction==='black_comet'?.88:.58;
      if(age>=0&&age<land+.14){
        if(age<land)return;
        g.save();g.globalAlpha*=Math.min(1,(age-land)/.14);
        try{paintDeployedHud(g,u,h,time,trooper,e)}finally{g.restore()}
        return;
      }
    }
    paintDeployedHud(g,u,h,time,trooper,e);
  }
  function paintDeployedHud(g,u,h,time,trooper,e){`));
assert(get('beta-portal.js').includes("const build='"+version+"',endpoint="));
const host=build(src('host.js')).replaceAll('__CAPABLE__',stage?'yes':'no').replace('__PREFETCH__',JSON.stringify(prefetch));
put('online.js',landmarks+'\n;\n'+['choreography.js','elite-action.js','combat-motion.js','skill-strokes.js','bearing.js','frontier.js','tile-art.js','return-pose.js','skill-fx.js','field-intel.js','squad-inspector.js'].map(src).join('\n;\n')+'\n;\n'+src('camera.js')+'\n'+src('pose-clock.js')+'\n'+src('poses.js')+'\n'+host+'\n'+src('entry.js'));
installEffects(root);
put('command.html',shell.replace('<head>','<head>'+init));
put('index.html',shell);
installFieldCuts(get,put);
installCombatAudio(get,put,id);
put('sw.js',get('sw.js').replace('fetch(event.request).catch','fetch(event.request,{cache:"no-cache"}).catch'));
const record={version,release:id,delivery:previous?.release===id?previous.delivery:delivery,art,goal:5000,stepSeconds,eliteStepSeconds:stepSeconds/eliteTempo,eliteTempo,interface:'account',renderer:stage?'unity':'three',unity:u.source,run:u.run,web:web.source,engine,friend:{engine,protocol:1,renderer:stage&&capable?'unity':'three'},corps:web.corps};
put('three-build.json',JSON.stringify({...web,webVersion:web.webVersion??web.version,version,release:id,engine,unity:u.source},null,2)+'\n');
put('beta-build.json',JSON.stringify({...beta,version,release:id,engine,unity:u.source})+'\n');
put('release.json',JSON.stringify(record,null,2)+'\n');
console.log('CORIUM',version,id,'Unity',u.source,'friends',record.friend.renderer,engine);
