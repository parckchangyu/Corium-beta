import {mkdir,copyFile,readFile,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {resolve} from 'node:path';
const [source,out]=process.argv.slice(2);
if(!source||!out||resolve(out).startsWith(resolve(source)))throw Error('use a fresh directory outside the engine');
await mkdir(out);
await mkdir(join(out,'territos/v17'),{recursive:true});
for(const path of ['index.html','territos/captains.js','territos/v17/environment.js','territos/v17/combat-art.js'])
  await copyFile(join(source,path),join(out,path));
await cp(join(source,'territos/factions'),join(out,'territos/factions'),{recursive:true});
const mod=name=>readFile(new URL(name,import.meta.url),'utf8');
const routes=runInNewContext(await mod('routes.js')+';SeasonRoutes');
const season=await readFile(join(source,'territos/v17/season.js'),'utf8');
const factions=runInNewContext(season+';Object.keys(SQUAD_STARTERS)');
const squads=Object.fromEntries(factions.map(id=>[id,routes[id].start]));
await writeFile(join(out,'territos/v17/season.js'),season.replace(/const SQUAD_STARTERS=.*?;/,'const SQUAD_STARTERS='+JSON.stringify(squads)+';'));
const engine=await readFile(join(source,'territos/battle-v15.js'),'utf8');
await writeFile(join(out,'territos/battle-v15.js'),engine+(engine.includes('function campaignProfile(')&&!engine.includes('const FieldStudy=')?'\n;'+await mod('field-study.js'):''));
