import {installCommands} from './lab/beta/unique784/commands.mjs';
import {installActionDock} from './lab/beta/unique784/command-dock.mjs';
import {installCommandGuide} from './lab/beta/unique784/command-guide.mjs';
import {installTempo} from './lab/beta/unique784/tempo.mjs';
import {install779} from './lab/beta/return779/install.mjs';
import {install784} from './lab/beta/unique784/install.mjs';
import {install400} from './lab/beta/field400/install.mjs';
import {installEnergy} from './lab/beta/energy305/install.mjs';
import {installSupply} from './lab/beta/supply1500/install.mjs';
import {installOnboarding} from './lab/beta/onboarding/install.mjs';
import {installSniperAim} from './lab/beta/sniper-rules.mjs';
import {installSniperUI} from './lab/beta/sniper-ui.mjs';
import {installSniperBook} from './lab/beta/sniper-book.mjs';
import {installRecovery} from './lab/beta/recovery.mjs';
import {installProgressionUpgrade} from './lab/beta/progression-upgrade.mjs';
import {installCampaignUpgrade} from './lab/beta/campaign-upgrade.mjs';
import {installLaunchUpgrade} from './lab/beta/launch-upgrade.mjs';
import {installFieldUpgrade} from './lab/beta/field-upgrade.mjs';
import {installRivals} from './lab/beta/rivals/install.mjs';
import {installFieldAI} from './lab/beta/field-ai/install.mjs';
import {installFieldFX} from './lab/beta/field-fx/install.mjs';
import {installFieldUX} from './lab/beta/field-ux/install.mjs';
import {installAcademy} from './lab/beta/academy/install.mjs';
import {installCompact} from './lab/beta/compact/install.mjs';
import {installSmooth} from './lab/beta/smooth/install.mjs';
import {installCommand50} from './lab/beta/command50/install.mjs';
import {installInterface} from './lab/beta/interface/install.mjs';
import {installFeed} from './lab/beta/feed/install.mjs';
import {installFriends} from './lab/beta/friends/install.mjs';
import {installHangar} from './lab/beta/hangar/install.mjs';
import {installTreasury} from './lab/beta/treasury/install.mjs';
import {installCover} from './lab/beta/cover/install.mjs';
import {installCommand} from './lab/beta/command/install.mjs';
import {installMobile} from './lab/beta/mobile-upgrade.mjs';
import {installSniperArt} from './lab/beta/sniper-art.mjs';
import {installTutorial} from './lab/beta/tutorial/install.mjs';
import {installMotionReceipts} from './art/motion-receipts.mjs';
import {installVolleyMotion} from './art/volley-motion.mjs';
import {installBattleRead} from './art/battle-read.mjs';
import {installReadImpact} from './art/read-impact.mjs';
import {adaptReadSound} from './art/read-sound.mjs';
import {installFinale} from './art/finale.mjs';
import {stageMonarch} from './monarch/models.mjs';
import {seasonBeta} from './monarch/battle.mjs';
import {installPortal} from './lab/beta/install.mjs';
// Build the canonical Three.js BETA using the exact released game logic and save formats.
// The PUBLIC release pipeline remains untouched. This is a build-time source adapter,
// not a Pixi compatibility renderer: the emitted app never loads Pixi.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,cp,mkdir,rm,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {adaptThreeAudio} from './art/three-audio.mjs';
import {adaptThreePicking,adaptThreeHealth} from './art/three-picking.mjs';
import {installHull} from './lab/beta/hull/install.mjs';
import {installLegacyCopy} from './lab/beta/legacy/copy.mjs';
import {installLegacyVisual} from './lab/beta/legacy/visual.mjs';
import {installMotion180} from './lab/beta/motion180/install.mjs';
import {installCollection180} from './lab/beta/collection180/install.mjs';
import {installTactics180} from './lab/beta/tactics180/install.mjs';
import {installField180} from './lab/beta/field180/install.mjs';
import {installRelease250} from './lab/beta/release250/install.mjs';
import {installStrategy260} from './lab/beta/strategy260/install.mjs';
import {installCombat270} from './lab/beta/combat270/install.mjs';
import {installMaps280} from './lab/beta/maps280/install.mjs';
import {installUI290} from './lab/beta/ui290/install.mjs';
import {installFight303} from './lab/beta/fight303/install.mjs';
import {installEnv303} from './lab/beta/env303/install.mjs';
import {installContact303} from './lab/beta/contact303/install.mjs';
import {installInjury302} from './lab/beta/injury302/injury.mjs';
import {installCrew302} from './lab/beta/injury302/crew.mjs';
import {installCampaign301} from './lab/beta/campaign301/install.mjs';
import {installRelease300} from './lab/beta/release300/install.mjs';
import {installRelease210} from './lab/beta/release210/install.mjs';
import {installDodgeCopy} from './lab/beta/dodge/copy.mjs';
import {installDodgeInput} from './lab/beta/dodge/input.mjs';
import {installDodgeRules} from './lab/beta/dodge/rules.mjs';
import {adaptThreeStrike,attackSounds} from './art/three-strike.mjs';
import {stageBetaRoster} from './art/roster-v4/beta.mjs';
const output=path.resolve(process.argv[2]||'build/three-beta');
const native=path.resolve(process.argv[3]||'');
const vendor=path.resolve(process.argv[4]||'');
if(!process.argv[3]||!process.argv[4])throw Error('Usage: build-three-pages.mjs OUTPUT VERIFIED_NATIVE_ASSETS THREE_PACKAGE_DIRECTORY');
const sha=b=>createHash('sha256').update(b).digest('hex');
const asset=(...p)=>path.join(output,...p);
const script='territos/v17/three-renderer.js';
const baseline='31917d3c159c939d18ce5f3079c9c868c9d88529';
const revision=process.env.GITHUB_SHA||'local';
assert(revision==='local'||/^[0-9a-f]{40}$/.test(revision));
const meshHash='57542ef5e2170fb24867eb36a85294dffed448bf767e8adc85f1ba1fa859e398';
const floorHash='ece78668d38752c9989f156de6278d679ea7609bd92ecf286fd60aa4b71bc849';
const mesh=await readFile(path.join(native,'coastal.bytes')),floor=await readFile(path.join(native,'painted-floor.png')),stage=await readFile(path.join(native,'stage1.json'));
assert.equal(sha(mesh),meshHash);assert.equal(sha(floor),floorHash);
const m=JSON.parse(stage),b=JSON.parse(await readFile('dist/territos/v17/terrain/coastal-master-v020/runtime.json'));
assert.equal(m.sourceCommit,baseline);assert.equal(m.version,'1.241.0');assert.deepEqual(m.heights,b.heights.flat());
const pkg=JSON.parse(await readFile(path.join(vendor,'package.json')));
assert.equal(pkg.name,'three');assert.equal(pkg.version,'0.180.0');assert.equal(pkg.license,'MIT');
execFileSync(process.execPath,['tools/build-beta-pages.mjs',output],{stdio:'inherit',env:process.env});
function one(s,a,b){const at=s.indexOf(a);assert(at>=0,'Adapter anchor missing: '+a.slice(0,120));assert(s.indexOf(a,at+a.length)===-1,'Adapter anchor duplicated: '+a.slice(0,120));return s.slice(0,at)+b+s.slice(at+a.length)}
function span(s,a,b,insert){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,'Adapter section missing '+a+' / '+b);return s.slice(0,i)+insert+s.slice(j)}
async function patch(file,fn){const p=asset(file),s=await readFile(p,'utf8'),out=fn(s);assert(out!==s,'No adapter change '+file);await writeFile(p,out)}
await mkdir(asset('assets/three'),{recursive:true});
for(const n of ['three.module.min.js','three.core.min.js'])await cp(path.join(vendor,'build',n),asset('assets/three',n));
await cp(path.join(vendor,'LICENSE'),asset('assets/three','THREE-LICENSE.txt'));
for(const [name,data] of [['coastal.bytes',mesh],['painted-floor.png',floor],['stage1.json',stage]])await writeFile(asset('assets/three',name),data);
const coastPlanSource=path.join('source-assets','three','coastal-tiles-v1302.json');
await cp(coastPlanSource,asset('assets/three','coastal-tiles-v1302.json'));
const coastCatalogHash=sha(await readFile(coastPlanSource));
execFileSync(process.env.CORIUM_MAP_PYTHON||'python3',['tools/art/three-coastal-exterior.py',path.join(native,'coastal.bytes'),asset('assets/three')],{stdio:'inherit'});
const exterior=JSON.parse(await readFile(asset('assets/three','coastal-exterior-v1303.json')));
assert.equal(exterior.sourceSha256,meshHash);assert.equal(exterior.sourceTriangles,63516);
assert.equal(sha(await readFile(asset('assets/three','coastal-shore-v1303.png'))),exterior['coastal-shore-v1303.png']);
execFileSync(process.env.CORIUM_MAP_PYTHON||'python3',['tools/art/three-coastal-pixel-v1306.py',coastPlanSource,asset('assets/three')],{stdio:'inherit'});
const pixel=JSON.parse(await readFile(asset('assets/three','coastal-pixel-v1306.json')));
assert.equal(pixel.presets,27);assert.equal(pixel.texelsPerTile,64);
for(const [name,info] of Object.entries(pixel.files))assert.equal(sha(await readFile(asset('assets/three',name))),info.sha256);
const coastArtHash=pixel.files['coastal-pixel-floor-v1306.png'].sha256;
for(const name of ['coastal-cliff-v1303.png','coastal-sand-v1303.png','painted-floor.png'])await rm(asset('assets/three',name),{force:true});
// Validate the individual art brief against the approved authoritative roster.
const unitArtSource=path.join('source-assets','three','unit-art-v1313.json');
const unitArtBytes=await readFile(unitArtSource),unitPlan=JSON.parse(unitArtBytes);
const rosterSource=await readFile('dist/territos/captains.js','utf8');
const roster=JSON.parse(rosterSource.slice(rosterSource.indexOf('['),rosterSource.indexOf('];')+1));
assert.equal(unitPlan.revision,'unit-v1313');assert.equal(unitPlan.units.length,60);assert.equal(unitPlan.troopers.length,3);
assert.equal(new Set(unitPlan.units.map(u=>u.id)).size,60);
for(const u of roster){const d=unitPlan.units.find(x=>x.id===u.id);assert(d,'Missing unit design '+u.id);
  for(const k of ['name','faction','role','attack_type','specialty'])assert.equal(d[k],u[k],u.id+' '+k);
  for(const k of ['hp','atk','defense','rng','mov','spd','cost'])assert.equal(d.stats[k],u[k],u.id+' '+k);
  assert.equal(d.brief,u.art);assert.deepEqual(d.skills,u.activeSkills);assert.deepEqual(d.passives,u.personalPassives);
}
const unitArtHash=sha(unitArtBytes);
await writeFile(asset('assets/three','unit-art-v1313.json'),unitArtBytes);
await cp('dist/territos/v17/unit-art-v1313.js',asset('assets/three','unit-art-v1313.js'));
const mercerSource=await readFile('source-assets/three/U01-mercer-face-detail.glb');
assert.equal(sha(mercerSource),'cac8e01ca31020bdd33b852cf6199a493390ad72faf07a2ffb04790bfbedf17d','Approved Mercer GLB missing or altered');
await writeFile(asset('assets/three','U01-mercer-face-detail.glb'),mercerSource);
await cp('dist/territos/v17/mercer-glb-v1314.js',asset('assets/three','mercer-glb-v1314.js'));
await cp('dist/territos/v17/crew-motion.js',asset('assets/three','crew-motion.js'));
await cp('dist/territos/v17/elite-glb-loader-v1.js',asset('assets/three','elite-glb-loader-v1.js'));
await cp('dist/territos/v17/elite-motion-events.js',asset('assets/three','elite-motion-events.js'));
for(const file of ['basic-attacks.js','field-weather.js','battle-life.js','field-direction.js','combat-choreography.js','elite-performance.js','life-motion.js','walk-cycle.js','elite-character.js','field-company.js','field-strain.js','field-alert.js','equipment-motion.js','field-culture.js','final-pose.js','spectacle.js','field-finish.js','strike-art.js','skill-sculptures.js','skill-objects.js','monarch-squire.js','impact-art.js','combat-footwork.js','deployment.js','armament.js','field-action.js','skill-art.js'])await cp('dist/territos/v17/'+file,asset('assets/three',file));
for(const file of ['basic-attacks.js','field-weather.js','battle-life.js','field-direction.js','elite-performance.js','life-motion.js','walk-cycle.js','elite-character.js','field-company.js','field-strain.js','field-alert.js','equipment-motion.js','field-culture.js','final-pose.js','spectacle.js','field-finish.js','strike-art.js','skill-sculptures.js','skill-objects.js','monarch-squire.js','impact-art.js','combat-footwork.js','deployment.js','armament.js'])execFileSync(process.execPath,['--check',asset('assets/three',file)],{stdio:'inherit'});
for(const file of ['field-light.js','coast-relief.js','region-scenery.js','union-action-polish.js','forced-motion.js','status-motion.js',
    'turn-step.js','field-presence.js','volley-motion.js','combat-rest.js']){
  await cp('dist/territos/v17/'+file,asset('assets/three',file));
  execFileSync(process.execPath,['--check',asset('assets/three',file)],{stdio:'inherit'});
}
const externalElites=await stageBetaRoster(process.cwd(),asset('assets/three'),unitPlan);
await stageMonarch(process.cwd(),asset('assets/three'),externalElites);
const carrierCfg=JSON.parse(await readFile('source-assets/three/carriers/manifest.json','utf8'));
assert.deepEqual(carrierCfg.models.map(m=>m.id),['union','black_comet','astra','monarch']);
assert.equal(carrierCfg.models[0].sha256,'315f1816f239cadd23ed7f4fc12c10426d571f4b3f27566d1924e1f99232e4b0');
await mkdir(asset('assets/three/carriers'),{recursive:true});
for(const spec of carrierCfg.models){
  assert.equal(spec.file,'carriers/'+spec.id+'.glb');assert.equal(spec.scope,'beta');
  const bytes=await readFile('source-assets/three/'+spec.file);
  assert.equal(sha(bytes),spec.sha256);assert.equal(bytes.length,spec.bytes);
  assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(8),spec.bytes);
  assert.ok(spec.triangles>0&&spec.triangles<=20000);
  await writeFile(asset('assets/three',spec.file),bytes);
}
for(const id of ['union','black_comet','astra','monarch']){
  const file='carriers/banner-'+id+'.webp';
  await cp('source-assets/three/'+file,asset('assets/three',file));
  const sky='carriers/sky-'+id+'.webp';
  await cp('source-assets/three/'+sky,asset('assets/three',sky));
}
await writeFile(asset('assets/three/carrier-glb-manifest.json'),JSON.stringify(carrierCfg,null,2)+'\n');
await cp('dist/territos/v17/union-carrier.js',asset('assets/three/union-carrier.js'));
for(const name of ['elite-dossier-viewer.js','elite-dossier-loader.js','elite-dossier.css'])await cp('dist/territos/v17/'+name,asset('territos/v17',name));
for(const name of ['loaders/GLTFLoader.js','utils/BufferGeometryUtils.js','utils/SkeletonUtils.js']){
  const dest=asset('assets/three','examples/jsm',name);
  await mkdir(path.dirname(dest),{recursive:true});
  const code=await readFile(path.join(vendor,'examples/jsm',name),'utf8');
  await writeFile(dest,code.replace(/from\s+(['"])three\1/g,"from '../../../three.module.min.js'"));
}
// Ship runtime art only. The Blender project files stay out of the player.
await cp('dist/territos/v17/region-art.mjs',asset('assets/three/region-art.mjs'));
await mkdir(asset('assets/three/regions'),{recursive:true});
await cp('source-assets/three/regions/opening.webp',asset('assets/three/regions/opening.webp'));
for(const name of ['quarry','grove','core'])for(let view=0;view<4;view++){
  const file=name+'-'+view+'.webp';
  const bytes=await readFile(path.join('source-assets/three/regions',file));
  assert.equal(bytes.toString('ascii',8,12),'WEBP',file);
  await writeFile(asset('assets/three/regions',file),bytes);
}
const direction=await readFile('dist/territos/v17/action-direction.js','utf8')+'\n'+await readFile('dist/territos/v17/battle-art.js','utf8');
await writeFile(asset(script),direction+'\n'+await readFile(path.join('dist',script),'utf8'));
// URL queries on the entry scripts do not propagate to ES module imports.
// Pin the dossier, renderer and their shared animation graph to one revision.
// Leave the pinned Three.js distribution, models and textures on their own URLs.
const artModules=(await readdir(asset('assets/three'))).filter(name=>/^[\w-]+\.js$/.test(name));
const pinModule=(_,prefix,name)=>{
  assert(artModules.includes(name),'Missing player module '+name);
  return prefix+name+'?rev='+revision;
};
await patch(script,s=>s.replace(/(import\(new URL\(['"])([\w-]+\.js)(?:\?[^'"]*)?(?=['"])/g,pinModule));
for(const file of ['territos/v17/elite-dossier-viewer.js',...artModules.map(name=>'assets/three/'+name)]){
  const s=await readFile(asset(file),'utf8');
  const pinned=s.replace(/(\bfrom\s+['"](?:\.\/|\.\.\/\.\.\/assets\/three\/))([\w-]+\.js)(?:\?[^'"]*)?(?=['"])/g,pinModule);
  if(s!==pinned)await writeFile(asset(file),pinned);
}
await cp('dist/territos/v17/three-theme.css',asset('territos/v17/three-theme.css'));
await patch('index.html',s=>{
  const remove=['pixi-compositor','pixi-vfx','pixi-map','coastal-master-v020'];
  for(const name of remove){const pattern=new RegExp('<script src="\\./territos/v17/'+name+'\\.js(?:\\?[^"]*)?"><\\/script>','g');assert(pattern.test(s),'Missing old renderer '+name);s=s.replace(pattern,'')}
  s=one(s,'<script src="./territos/v16/world.js','<script src="./'+script+'?v=1.796"></script><script src="./territos/v16/world.js');
  s=one(s,'</head>','<link rel="stylesheet" href="./territos/v17/three-theme.css?v=1.796"><link rel="stylesheet" href="./territos/v17/elite-dossier.css?v=1.796"></head>');
  s=one(s,'<script src="./territos/v17/expedition.js','<script src="./territos/v17/elite-dossier-loader.js?v=1.796"></script><script src="./territos/v17/expedition.js');
  s=s.replace(/v1\.241/g,'v1.796').replace(/<span class="version">([^<]+)<\/span>/,'<span class="version">v1.796 · BETA</span>');
  s=one(s,'<head>','<head><link rel="preload" as="image" href="./assets/three/regions/opening.webp?v=grove-7" crossorigin="anonymous">');
  s=one(s,'<meta name="apple-mobile-web-app-capable" content="yes">','<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">');
  s=one(s,'TURN-BASED TACTICS','SIMULTANEOUS COMMAND TACTICS');
  // The old home-screen app shares these root URLs. Never reuse cached Pixi scripts.
  s=s.replace(/<script\b[^>]*\bsrc="\.\/[^"]+"[^>]*>|<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\.\/[^"]+"[^>]*>/g,tag=>tag.replace(/((?:src|href)=")([^"]+)"/,(_,prefix,url)=>prefix+url+(url.includes('?')?'&':'?')+'rev='+revision+'"'));
  // No old runtime Pixi loader or legacy pre-rendered coastal camera atlas.
  assert(!/<script[^>]+(?:pixi-|coastal-master-v020)/i.test(s));
  return s;
});
await patch('territos/v16/world.js',s=>{
  s=one(s,'masterAPI=globalThis.CoriumCoastalMaster;','masterAPI=globalThis.CoriumThree?.surfaceAPI;');
  s=one(s,'master?masterAPI.surface():','master?masterAPI.surface(number):');
  // Manual yaw is relative to the moving carrier. Projection, inverse picking
  // and all overlays consume the same angle, with a fixed camera elevation.
  s=one(s,'    const a=rotation*Math.PI/2,c=Math.cos(a),s=Math.sin(a);',
    '    if(!showcase&&Number.isFinite(cam.orbit))rotation+=cam.orbit;\n    const a=rotation*Math.PI/2,c=Math.cos(a),s=Math.sin(a);');
  s=one(s,'const fixed=globalThis.CoriumCoastalMaster?.carrierAnchor(env,travel.site,datum);','const fixed=null; // 3D native world anchors, no baked view atlas');
  s=one(s,'return {...shown,wx,wy,yaw,axis:Math.sin(yaw)*Math.cos(yaw)>=0?1:-1,','const p={...shown,wx,wy,yaw,axis:Math.sin(yaw)*Math.cos(yaw)>=0?1:-1,');
  s=one(s,'thrust:travel.power,reduced:env.reduced,siteGround:!!outer};','thrust:travel.power,reduced:env.reduced,siteGround:!!outer};\n    return globalThis.CoriumThree?.carrierVisual(env,side,p)??p;');
  s=one(s,'const h=pose(e,side),s=e.scale;','const h=pose(e,side),s=e.scale;\n    if(h.visual)return {x:h.x,y:h.y-5*s}; // adjusted native hull center, no legacy sprite lift');
  s=one(s,'      current.mines.forEach((tile,i)=>mineMarker(g,e,tile,i,current.mineSelection[0][i],current));','');
  s=one(s,'    const f=ease(t),lift=Math.sin(Math.PI*t)*8*e.scale;',[
    '    const entry=outbound&&globalThis.CoriumThree?.surfaceAPI?.passage?.(u);',
    '    if(entry)return {...entry,t,depth:entry.y,knee:0,walk:0,dir:Math.sign(foot.x-door.x)||1};',
    '    const f=ease(t),lift=Math.sin(Math.PI*t)*8*e.scale;'
  ].join('\n'));
  // Three paints these marks directly on the ground. Keep the Pixi path in dist.
  s=span(s,'  // Use the same projected grid as command picking.','  function rockChips(','');
  s=one(s,'      drawMineAccess(g,e,current);','');
  s=span(s,'  function render(input,w,h,scene,number,cam,time,showcase,resolution) {','  function paintWorld(',[
    '  function render(input,w,h,scene,number,cam,time,showcase,resolution) {',
    '    if(!(w>1&&h>1))return;',
    '    const ratio=resolution??1;',
    '    const presentation=!showcase&&scene?globalThis.PresentationBridge?.sync(scene,number):null;',
    '    if(!showcase&&scene)globalThis.CoriumDirection?.advance(scene,time,!!motionPreference?.matches||!!globalThis.CORIUM_VIEW?.reduceMotion,typeof BattleCinema!=="undefined"&&!!BattleCinema.at(scene));',
    '    paintWorld(input,w,h,scene,number,cam,time,showcase,presentation,ratio);',
    '  }',''
  ].join('\n'));
  s=one(s,'function paintWorld(g,w,h,scene,number,cam,time,showcase,presentation=null) {','function paintWorld(input,w,h,scene,number,cam,time,showcase,presentation=null,ratio=1) {');
  s=one(s,'rangeMode:!showcase&&selection?.live?', 'rangeMode:!showcase&&selection?.live&&selection.side===0?');
  s=span(s,'    TerrainArt.ocean(g,w,h,time,number,terrain);','    if(!showcase){\n      for(const side of [0,1]){',[
    '    e.gridMode=!showcase&&(selectedTag||commandVisualReport.rangeMode)?"targeting":"idle";',
    '    e.mineOpacity=(selection?.mode||selectedTag)?0.38:popup==="carrier"?1:0.82;',
    '    const g=globalThis.CoriumThree.begin(input,w,h,ratio,e,current,time,showcase,showcase?[]:shots);',
    '    if(!g)return;',
    '    // 2D overlay only: planning marks, paths, numerical labels and UI.',
    ''
  ].join('\n'));
  // The map art remains visible beneath inactive berth markers; active targeting is unchanged.
  s=one(s,"const edge=side?'#ff9e7ca1':'#78dfd3c9',wash=side?'#ec8a682d':'#50c4bb37';","const focus=!!selectedTag||popup==='carrier';const edge=focus?(side?'#ff9e7ca1':'#78dfd3c9'):(side?'#ff9e7c45':'#78dfd350'),wash=focus?(side?'#ec8a682d':'#50c4bb37'):(side?'#ec8a6809':'#50c4bb0b');");
  s=one(s,"if(!globalThis.CoriumThree){g.save();g.globalAlpha=.38;FigureArt.draw(g,{...p,scale:s,unit:cp,faction:cp.faction,facing:1,time});g.restore();}","// Native translucent destination model is drawn by CoriumThree.");
  s=span(s,'    const objects=[];\n    if(!showcase&&typeof SignatureFX','    if(!showcase){\n      if(popup===',[
    '    // Existing overlay calculations are retained, but their legacy sprite draw methods are never called.',
    '    const objects=[...current.captains.filter(u=>u.live).map(u=>stampUnit(g,e,u,time,false,showcase,own,enemy)),...current.troops.filter(u=>u.hp>0).map(u=>stampUnit(g,e,u,time,true,showcase,own,enemy))];',
    '    if(!showcase)formationArt(g,e,current,time);',
    ''
  ].join('\n'));
  s=span(s,"      for(const cp of current.boarders||[])returnToken(g,e,cp,time);","      for(const object of objects)object.drawOverlay?.();",[
    '      for(const cp of current.boarders||[])returnToken(g,e,cp,time); // UI token transition',
    ''
  ].join('\n'));
  // The live deployment list owns combat text. Keep the separate skill
  // demonstration and tactical targeting graphics intact.
  s=span(s,'    if(h.note){','    g.restore();\n  }\n  function stampUnit','');
  s=span(s,'      if(!showcase){\n        const note=u.feedback','      if(!showcase && !trooper){','');
  s=span(s,'      for(const [unit,hit] of current.damageCues||[]){','      regionEffects(g,e,visualMap?', '');
  s=one(s,'      skillLabels(g,e,current,time,w,h,captions);','');
  s=one(s,'      regionEffects(g,e,visualMap?{...current,environment:{...current.environment,cues:visualMap.environmentCues}}:current,time);','      // Environment effects are native 3D meshes in CoriumThree.');
  s=one(s,'      const captions=globalThis.CoriumDirection?.captions?.(current,w,h,time,globalThis.CoriumThree?.unitHud||(()=>null));','');
  s=one(s,'g.globalAlpha=1;outcomeArt(g,e);shadeEdges(g,w,h);','g.globalAlpha=1;shadeEdges(g,w,h);');
  return s;
});
// Keep baseline battle source intact. Only the emitted presentation hitbox
// follows the actual 3D carrier hull; gameplay commands and simulation are unchanged.
await patch('territos/battle-v15.js',s=>one(s,'const e=viewEnv(),p=TerritosWorld.pose(e,side),dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;','const e=viewEnv(),p=TerritosWorld.pose(e,side);if(p.visual)return globalThis.CoriumThree.carrierHit(p,x,y);const dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;'));
// The playable battlefield accepts rotation only. Keep cinematic framing and
// the legacy reference player independent of live camera input.
const cameraInput=await readFile('tools/lab/beta/battle-camera.js','utf8');
await patch('territos/battle-v15.js',s=>{
  s=span(s,'function setZoom(value) {','function viewEnv()', '');
  s=span(s,"c.addEventListener('wheel',","if($('homeCam'))",
    "c.addEventListener('wheel',e=>e.preventDefault(),{passive:false});\n");
  s=one(s,'let down=null;','let down=null;\n'+cameraInput);
  s=one(s,'  c.setPointerCapture(e.pointerId);','  c.setPointerCapture(e.pointerId);\n  if(fieldGesture(e))return;');
  for(const type of ['pointermove','pointerup']){
    const event=`c.addEventListener('${type}',e=>{`;
    s=one(s,event,event+'\n  if(fieldGesture(e))return;');
  }
  return one(s,"c.addEventListener('pointercancel',()=>{","c.addEventListener('pointercancel',e=>{if(fieldGesture(e))return;");
});
// Stable ID filenames remain intact; the query prevents an installed BETA
// from using a cached pre-redesign portrait or token face.
// Output-only presentation metadata. Preserve all authoritative source files and
// all damage, position, phase, resource and targeting calculations.
await patch('territos/battle-v15.js',adaptThreeStrike);
await patch('territos/battle-v15.js',adaptThreeAudio);
await patch('territos/v17/combat-art.js',s=>{
  s=span(s,'  const rows={','  // Pelvis','');
  return span(s,'  const names=new Map();','  function trace(',`  const names=new Map(${JSON.stringify(attackSounds())});\n`);
});
await patch('territos/factions/actives.js',s=>one(s,"...(phase==='release'?{label:s.name,caster:u.deployment}:{}),id:s.id","...(phase==='release'?{label:s.name}:{}),caster:u.deployment,id:s.id"));
await patch('territos/factions/abilities.js',s=>one(s,'if(t.id)t.curhp+=actual;else t.hp+=actual;','if(t.id)t.curhp+=actual;else t.hp+=actual;if(actual>0)t.healedAt=state.elapsed;'));
await patch('territos/factions/astra.js',s=>one(s,"if(amount>0){u.curhp+=amount;FieldAbilities.cue('resonance',u,amount)}","if(amount>0){u.curhp+=amount;u.healedAt=state.elapsed;FieldAbilities.cue('resonance',u,amount)}"));
const recoverPortraits=await readFile('tools/lab/beta/portrait-recovery.js','utf8');
await patch('territos/v16/portraits.js',s=>{
  s=one(s,"u.id+'.webp'","u.id+'.webp?v=1503'");
  return one(s,'  function url(id) {',`  (${recoverPortraits})(portraits, /* portrait previews */{}/* end previews */);
  function url(id) {`);
});
await patch('territos/v17/shell.js',s=>{
  s=one(s,"visuals.back:u.id+'.webp')","visuals.back:u.id+'.webp')+'?v='+(u.id[0]==='M'?1423:1419)");
  return one(s,"function renderMenu(keepDeckPosition=false){","function renderMenu(keepDeckPosition=false){\n  if(menu==='stages')globalThis.CoriumThree?.prefetchElites?.(deck.slice());");
});
await patch('territos/v16/world.js',s=>one(s,"'./territos/v17/tokens/'+u.id+'.webp'","'./territos/v17/tokens/'+u.id+'.webp?v='+(u.id[0]==='M'?1423:1419)"));
await patch('territos/v17/skill-book.js',s=>{
  s=one(s,'elite-motion|pixi-compositor|pixi-vfx|pixi-map|figures','elite-motion|three-renderer|figures');
  // Prefer a linked or filtered holder, otherwise show U01 in the emergency evade demonstration.
  return one(s,'holder:caster?.id??s.holders[0]?.id',"holder:caster?.id??(s.id==='C09'&&s.holders.find(u=>u.id==='U01')||s.holders[0])?.id");
});
await patch('territos/v17/skill-demo.js',s=>{
  s=span(s,'  function paint(){','  function projection(',[
    '  function paint(){',
    '    const width=c.clientWidth,height=c.clientHeight;if(!width||!height||!state)return;',
    '    paintScene(width,height,Math.min(devicePixelRatio||1,2));',
    '  }',''
  ].join('\n'));
  s=one(s,"  function paintScene(g,width,height){\n    g.fillStyle='#10232c';g.fillRect(0,0,width,height);","  function paintScene(width,height,dpr){");
  s=one(s,"    const e={preview:true,point:project,gridPoint:project,scale,rotation:0,time,state,reduced:globalThis.CORIUM_VIEW.reduceMotion};","    const e={preview:true,stage:0,point:project,plane:project,gridPoint:project,scale,rotation:0,time,state,reduced:globalThis.CORIUM_VIEW.reduceMotion};\n    const g=CoriumThree.begin(c,width,height,dpr,e,state,time,false,shots);if(!g)return;");
  s=one(s,"evade?'#426357':aim?'#685e42':dock||mine?'#524961':area?'#3f5146':range?'#23404a':'#1a303a'","evade?'#9ff9a64d':aim?'#e8da8450':dock||mine?'#bd98df33':area?'#93d99c40':range?'#76bbd025':'#1a303a00'");
  s=span(s,"    if(typeof SignatureFX!=='undefined')SignatureFX.field(g,e,state,time,objects);","    for(const object of objects)object.drawOverlay?.();","    // The 5×5 miniature uses the same Three.js model, motion and effect pipeline.\n");
  s=span(s,'    const art=all().map(u=>u.id?EliteMotion.preload','  function resume(){','  }\n');
  s=one(s,"addEventListener('corium-pixi-ready'","addEventListener('corium-three-ready'");
  s=one(s,'globalThis.CoriumPixi?.dispose();','globalThis.CoriumThree?.dispose();');
  return s;
});
await patch('territos/v17/tactics.js',s=>one(s,"const view=globalThis.CoriumPixi?.grainStatus?.();","const view=null; // native 3D geometry replaces baked coastal grain sizes"));
// Retain the installed BETA PWA's original identity, scope, icons and save keys.
const manifest=JSON.parse(await readFile(asset('assets/identity/beta/manifest.webmanifest'),'utf8'));
assert.equal(manifest.id,'../../../?app=corium-beta');
assert.equal(manifest.scope,'../../../');assert.equal(manifest.start_url,'../../../');
const commander=await readFile(asset('territos/commander.js'),'utf8');
const transfer=await readFile(asset('transfer.html'),'utf8');
assert(commander.includes('beta_corium_profiles_v15')&&transfer.includes('beta_corium_profiles_v15'),'Original BETA profile storage key changed');
const redirect=target=>'<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CORIUM BETA · 주소 통합</title></head><body><p>기존 CORIUM BETA 주소로 이동합니다. <a href="'+target+'">게임 열기</a></p><script>location.replace(new URL('+JSON.stringify(target)+',location.href).href+location.search+location.hash);</script></body></html>\n';
await mkdir(asset('three-beta'),{recursive:true});
await writeFile(asset('three-beta/index.html'),redirect('../'));
await writeFile(asset('three-beta/transfer.html'),redirect('../transfer.html'));
// Do not ship old renderer code, Pixi library, or old 16-view coastal texture atlas.
for(const n of ['pixi-map.js','pixi-compositor.js','pixi-vfx.js','coastal-master-v020.js'])await rm(asset('territos/v17',n),{force:true});
for(const n of ['pixi-8.23.0.min.js','pixi-8.23.0-LICENSE.txt'])await rm(asset('assets/vendor',n),{force:true});
await rm(asset('territos/v17/terrain/coastal-master-v020'),{force:true,recursive:true});
// Keep preexisting UI/menu assets and data until their visual redesign is approved.
await writeFile(asset('three-build.json'),JSON.stringify({source:revision,base:baseline,version:'1.796',renderer:'three',three:'0.180.0',nativeTriangles:63516,meshHash,floorHash,coastArtHash,coastCatalogHash,mapRevision:'pixel-v1306',exteriorRevision:'pixel-v1306',sourceShore:exterior,pixel,coastalTilePresets:27,gridPresentation:{idle:.16,targeting:.23,action:.075,showcase:.08,outline:'separate'},unitArtRevision:'unit-v1313',unitArtHash,unitArtDesigns:84,mechanicalCrew:'T-monarch-squire-01',externalElites,mercerGLB:{fallback:true,sha256:sha(mercerSource),bytes:mercerSource.length,unit:'U01',triangles:18718,bones:6,texture:1024},ultimateSkills:4,carrierArtRevision:'fleet-v1413 + carrier-v1308 fallbacks',carrierDesigns:{monarch:'Trojan orbital carrier',union:'Union assault dropship',astra:'antlered wooden ark',black_comet:'salvaged steampunk pirate ship'},carrierKeyColors:{monarch:'#e3cea0',union:'#59cce9',astra:'#a4e69d',black_comet:'#e97e70'},carrierVisualClearance:{stage:1,minGap:.12,scale:.86,externalScaleMultiplier:{black_comet:1.085},hitbox:'projected native hull'},simulation:'40s command settled in fixed steps immediately after both ready, 3s response floor on move/attack, full opening shuffle, spaced fixed deposits with mirrored opening-axis work tiles, noncombatant foremen, troop-only crew attacks and one-cell allied displacement; control-class prediction criticals immobilize elites for the following action phase; S1 asymmetric costs, four factions and Monarch succession',balanceRevision:'1b5d4d34644aa5a877064bd646f98392baa5bba559d42082c6b2f7be48d162ca',art:'80 elites, 3 humanoid crews (1079 clips) and 1 articulated Monarch ore shuttle. Monarch concept portraits with rigged battle and dossier models. 360 dossier; Union textured GLB dropship and assault-drop presentation; larger portrait-free dossier, HD field, unforced opening captain, distinct rich/small mine models; approved GLBs warmed before deployment, hidden pending real-model pose; selective nearest actor/carrier pixel layer with depth-aware compositing and projected health/status HUD; line-only reserved orders, real-model movement ghost; 20 Union motion profiles with 60 attack variations and blended poses; shared miniature filter and outline-only selection, subtle terrain pixels, two-finger camera yaw and zoom',signaturePilot:['U01','B08','A01'],portraitStyle:'miniature-5-model',tokenStyle:'miniature-5-model'},null,2)+'\n');
for(const f of ['territos/battle-v15.js','territos/v16/world.js','territos/v17/skill-demo.js','territos/v17/skill-book.js','territos/v16/portraits.js','territos/v17/shell.js','assets/three/unit-art-v1313.js','assets/three/mercer-glb-v1314.js','assets/three/elite-glb-loader-v1.js','assets/three/elite-motion-events.js','assets/three/union-action-polish.js','assets/three/combat-choreography.js','assets/three/field-action.js','assets/three/skill-art.js','territos/factions/actives.js','territos/factions/abilities.js','territos/factions/astra.js',script])execFileSync(process.execPath,['--check',asset(f)],{stdio:'inherit'});
await seasonBeta(output,'1.796');
execFileSync(process.env.CORIUM_MAP_PYTHON||'python3',['tools/lab/pack-portraits.py',output],{stdio:'inherit'});
execFileSync(process.execPath,['--check',asset('territos/v16/portraits.js')],{stdio:'inherit'});
// The four royal actives are installed by the seasonal adapter after the
// legacy signature registry. Route them through the same phase mixer.
await patch('territos/factions/actives.js',s=>one(s,
  "if(typeof SignatureFX!=='undefined'&&SignatureFX.observe(state,cue,s,u,t,instant))return cue;",
  `if(['FM01','FM02','SM01','SM02'].includes(s.id)){
      if(!(instant&&phase==='cast'))audio('cin/'+s.id+'/'+phase,phase==='cast'?u:t);
      return cue;
    }
    if(typeof SignatureFX!=='undefined'&&SignatureFX.observe(state,cue,s,u,t,instant))return cue;`));
await installPortal(output,'1.796');
await patch('territos/battle-v15.js',adaptThreePicking);
await patch('territos/v16/world.js',adaptThreeHealth);
await installFinale(patch,one);
await installBattleRead(patch,one);
await installVolleyMotion(patch,one);
await installReadImpact(patch,one);
await installMotionReceipts(patch,one);
await patch('territos/v17/sound.js',adaptReadSound);
await cp('tools/lab/beta/supply1500/audio',asset('assets/audio/supply'),{recursive:true});
await installSupply(patch,one);
await installOnboarding(patch,one);
await installTutorial(patch,one);
await installSniperAim(patch);
await installSniperUI(patch,one);
await installSniperBook(patch,one);
await installSniperArt(patch,one);
await installRecovery(patch,one);
await installProgressionUpgrade(patch,one);
await installCampaignUpgrade(patch,one);
await installLaunchUpgrade(patch,one);
await installFieldUpgrade(patch,one);
await installMobile(patch,one);
await installCover(patch,one);
await installCommand(patch,one);
await installTreasury(patch,one);
await installHangar(patch,one);
await installRivals(patch,one);
await installFieldAI(patch,one);
await installFieldFX(output);
await installFieldUX(output);
await installAcademy(patch,one);
await installCommand50(patch,one);
await installSmooth(output);
await installCompact(output);
await installInterface(patch);
await installFeed(output);
await installDodgeRules(patch,one);
await installFriends(output);
await installHull(patch,one);
await installDodgeInput(patch,one);
await installDodgeCopy(patch,one);
await installLegacyCopy(patch,one);
await installLegacyVisual(patch,one);
await installMotion180(output);
await installCollection180(output);
await installTactics180(output);
await installField180(output);
await installRelease210(output);
await installRelease250(output);
await installStrategy260(output);
await installCombat270(output);
await installMaps280(output);
await installUI290(output);
await installRelease300(output);
await installCampaign301(output);
await installInjury302(output);
await installCrew302(output);
await installContact303(output);
await installEnv303(output);
await installFight303(output);
await installEnergy(patch,one);
await install400(patch,one);
await install779(patch,one);
await install784(patch,one);
await installTempo(patch,one);
await installCommands(patch,one);
await installActionDock(patch,one);
await installCommandGuide(patch,one);
// CI exercises the historical campaign against its pinned fixtures first.
// Every normal build, and the CI artifact after this regression pass, includes the new rules.
if(!process.argv.includes('--legacy-regression')){
  const {installTroopers}=await import('./lab/beta/trooper/install.mjs');
  await installTroopers(output);
}
for(const f of ['territos/factions/abilities.js','assets/three/combat-choreography.js','assets/three/skill-art.js','territos/v17/rewards.js','beta-portal.js','territos/commander.js','territos/factions/roles.js','territos/factions/actives.js','territos/v17/skill-catalog.js','territos/v17/skill-demo.js','assets/three/skill-art.js','territos/v17/skill-book.js','territos/v17/tactics.js','assets/three/impact-art.js','assets/three/strike-art.js','assets/three/field-finish.js','territos/v17/feedback.js','territos/v17/sound.js','territos/v16/world.js','campaign-study.js','territos/factions/monarch.js','territos/battle-v15.js','territos/v17/three-renderer.js','territos/v17/expedition.js','territos/v17/shell.js'])execFileSync(process.execPath,['--check',asset(f)],{stdio:'inherit'});
if(process.argv.includes('--field-review')){
  // Keep review packages out of the canonical Pages publishing path.
  const metadata=JSON.parse(await readFile(asset('three-build.json'),'utf8'));
  const review='P112';
  await writeFile(asset('REVIEW_ONLY.txt'),'CORIUM '+review+' · local field review only\n');
  await writeFile(asset('three-build.json'),JSON.stringify({...metadata,review})+'\n');
  await patch('index.html',s=>one(s,'<span class="version">v'+metadata.version+' · BETA</span>',
    '<span class="version">v'+metadata.version+' · '+review+'</span>'));
}
console.log('Three.js BETA built:',output);
