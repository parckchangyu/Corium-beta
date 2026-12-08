// Build the canonical Three.js BETA using the exact released game logic and save formats.
// The PUBLIC release pipeline remains untouched. Three.js world and skill-preview sources
// are maintained directly; only the shared legacy entrypoint and compatibility seams are adapted.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,cp,mkdir,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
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
execFileSync(process.execPath,['tools/build-beta-pages.mjs',output,'--renderer=three'],{stdio:'inherit',env:process.env});
function one(s,a,b){const at=s.indexOf(a);assert(at>=0,'Adapter anchor missing: '+a.slice(0,120));assert(s.indexOf(a,at+a.length)===-1,'Adapter anchor duplicated: '+a.slice(0,120));return s.slice(0,at)+b+s.slice(at+a.length)}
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
await cp(path.join('dist',script),asset(script));
await cp('dist/territos/v17/three-theme.css',asset('territos/v17/three-theme.css'));
await patch('index.html',s=>{
  const remove=['pixi-compositor','pixi-vfx','pixi-map'];
  for(const name of remove){const pattern=new RegExp('<script src="\\./territos/v17/'+name+'\\.js(?:\\?[^"]*)?"><\\/script>','g');assert(pattern.test(s),'Missing old renderer '+name);s=s.replace(pattern,'')}
  s=one(s,'<script src="./territos/v16/world.js','<script src="./'+script+'?v=1.313"></script><script src="./territos/v16/world.js');
  s=one(s,'</head>','<link rel="stylesheet" href="./territos/v17/three-theme.css?v=1.313"></head>');
  s=s.replace(/v1\.241/g,'v1.313').replace(/<span class="version">([^<]+)<\/span>/,'<span class="version">v1.313 · BETA</span>');
  // The old home-screen app shares these root URLs. Never reuse cached Pixi scripts.
  s=s.replace(/<script\b[^>]*\bsrc="\.\/[^"]+"[^>]*>|<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\.\/[^"]+"[^>]*>/g,tag=>tag.replace(/((?:src|href)=")([^"]+)"/,(_,prefix,url)=>prefix+url+(url.includes('?')?'&':'?')+'rev='+revision+'"'));
  // No old runtime Pixi loader or legacy pre-rendered coastal camera atlas.
  assert(!/<script[^>]+(?:pixi-|coastal-master-v020)/i.test(s));
  return s;
});
// These are the exact v1.313 deployed native presentation sources, now maintained directly.
// Copy to the established runtime URLs to preserve browser/save compatibility.
await cp('dist/territos/three-player/world.js',asset('territos/v16/world.js'));
// Keep baseline battle source intact. Only the emitted presentation hitbox
// follows the actual 3D carrier hull; gameplay commands and simulation are unchanged.
await patch('territos/battle-v15.js',s=>one(s,'const e=viewEnv(),p=TerritosWorld.pose(e,side),dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;','const e=viewEnv(),p=TerritosWorld.pose(e,side);if(p.visual)return globalThis.CoriumThree.carrierHit(p,x,y);const dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;'));
// Stable ID filenames remain intact; the query prevents an installed BETA
// from using a cached pre-redesign portrait or token face.
await patch('territos/v16/portraits.js',s=>one(s,"u.id+'.webp'","u.id+'.webp?v=1313'"));
await patch('territos/v17/shell.js',s=>one(s,"visuals.back:u.id+'.webp'","visuals.back:u.id+'.webp?v=1313'"));
await patch('territos/v17/skill-book.js',s=>one(s,'elite-motion|pixi-compositor|pixi-vfx|pixi-map|figures','elite-motion|three-renderer|figures'));
await cp('dist/territos/three-player/skill-demo.js',asset('territos/v17/skill-demo.js'));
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
await writeFile(asset('three-build.json'),JSON.stringify({source:revision,base:baseline,version:'1.313',renderer:'three',three:'0.180.0',nativeTriangles:63516,meshHash,floorHash,coastArtHash,coastCatalogHash,mapRevision:'pixel-v1306',exteriorRevision:'pixel-v1306',sourceShore:exterior,pixel,coastalTilePresets:27,gridPresentation:{idle:.16,targeting:.23,action:.075,showcase:.08,outline:'separate'},unitArtRevision:'unit-v1313',unitArtHash,unitArtDesigns:63,carrierArtRevision:'carrier-v1308',carrierDesigns:{union:'maglev orbital assault railway',astra:'biotech timber arcship',black_comet:'asymmetric gravity-forge citadel'},carrierKeyColors:{union:'#59cce9',astra:'#a4e69d',black_comet:'#e97e70'},carrierVisualClearance:{stage:1,minGap:.12,scale:.86,hitbox:'projected native hull'},simulation:'existing v1.241 JS engine; approved v1.309 deployment prices and Union names retained',balanceRevision:'3ee67c68b8cf0439489a1f31c22c8146e5d3bb2a7ca5719072dbbe178cc0a279',art:'three independently sculpted signature pilot heroes; 60 remaining models exactly preserved; original illustrated portrait/token art retained',signaturePilot:['U01','B08','A01'],portraitStyle:'illustrated-original',tokenStyle:'original-portrait-relief'},null,2)+'\n');
for(const f of ['territos/battle-v15.js','territos/v16/world.js','territos/v17/skill-demo.js','territos/v17/skill-book.js','territos/v16/portraits.js','territos/v17/shell.js','assets/three/unit-art-v1313.js',script])execFileSync(process.execPath,['--check',asset(f)],{stdio:'inherit'});
console.log('Three.js BETA built:',output);
