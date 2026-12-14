// An opt-in rehearsal, never called by the BETA deployment workflow.
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from './stage.mjs';
import vm from 'node:vm';
import {tune} from './balance.mjs';
import {metrics} from './metrics.mjs';
import {one} from './rules.mjs';
import {season,commander,rewards,expedition,rewardUI} from './campaign.mjs';
import {render} from './field-art.mjs';

export function activate(src){
  src=one(src,'active:false,released:false,recruitable:false','active:true,released:true,recruitable:true');
  return one(src,"[...FactionRegistry.active(),FactionRegistry.get('monarch')]","FactionRegistry.active()");
}
export function plunder(src){
  src=one(src,"'적재 중인 적 트루퍼를 처치하면 운반 코리움의 '","'적 일반 트루퍼 처치 시 빈손이면 3코리움을 얻고, 운반 중이면 적재량의 '");
  src=one(src,'victim.side===killer.side||!victim.carry','victim.side===killer.side||victim.foreman');
  return one(src,'const amount=victim.carry*FieldAbilities.settings(killer).cargoRate;',
    'const amount=victim.carry?victim.carry*FieldAbilities.settings(killer).cargoRate:3;');
}
export function battle(src){
  src=one(src,'state.lostCargo+=target.carry-(state.corium[source.side]-before);',
    'state.lostCargo+=Math.max(0,target.carry-(state.corium[source.side]-before));');
  src=one(src,'const mine=state.mines[state.environment.current??',
    "const mine=state.mines[state.environment.current??(cp.faction==='union'&&state.captains.some(u=>u.live&&u!==cp&&u.side===cp.side)?0:null)??");
  // Stage-one terrain must not force both LAB players into a one-elite tutorial.
  src=one(src,'  const level=campaignLevel();','  const level=state.campaignDifficulty?campaignLevel():10;');
  const pool='FactionRegistry.roster(teams[1]).slice(0,DECK_SIZE).map(u=>u.id)';
  src=one(src,pool,"(teams[1]==='monarch'?SQUAD_STARTERS.monarch.slice():"+pool+")");
  src=one(src,'      ShipArt.preload(', "      if(faction==='monarch')continue;\n      ShipArt.preload(");
  src=one(src,'  state.matchMode=scenario.mode',`  state.strategies.monarch??={...strategies.monarch};
  state.factionBalance.monarch??={...FactionRegistry.get('monarch').balance};
  state.royalMarks=[];
  state.matchMode=scenario.mode`);
  src=one(src,'formationNeighbors(u,at)','formationNeighbors(u.route?.at(-1)||u,at)');
  src=one(src,'    if(strategy.formation)',`    if(cp.faction==='union'&&partners.length){
      // A guard can cover the gunner's intended position even while the
      // gunner is in transit. Ranged units prefer to finish behind a guard.
      const protectedLine=partners.some(u=>formationNeighbors(u.route?.at(-1)||u,at)&&
        (u.role==='수호'&&cp.rng>=2||cp.role==='수호'&&u.rng>=2));
      if(protectedLine)score+=1.15;
      if(cp.role==='화력'&&exposed>1)score-=.75;
    }
    if(cp.faction==='monarch'&&path.length){
      // Prefer relay paths that end in a legal attack. Do not reward
      // pointless loops or stepping out into several fields of fire.
      const arriving=opponents.some(u=>basicAttackInRange(at,u,range)&&lineOfSight(at,u));
      const inherited=path.some(p=>Succession.active(cp,p));
      if(arriving||mineDistance[key]>=0&&mineDistance[key]<mineDistance[cellKey(cp)])
        score+=(inherited?1.35:path.length>=2?.52:0)*(exposed>1?.25:1);
      if(cp.role==='돌격'&&arriving&&exposed===1)score+=.65;
    }
    if(strategy.formation)`);
  return metrics(src);
}
export const playFiles={'factions/black_comet.js':plunder,'factions/monarch.js':activate,'v17/season.js':season,'v17/rewards.js':rewards,
  'v17/reward-ui.js':rewardUI,'v17/expedition.js':expedition,'commander.js':commander,'battle-v15.js':battle,
  'v17/three-renderer.js':render};
export async function play(input,out){
  await build(input,out);
  const patch=async(path,fn)=>{
    const file=join(out,path),src=await readFile(file,'utf8'),next=fn(src);
    if(src===next)throw Error('Adapter not applied: '+path);
    await writeFile(file,next);
  };
  for(const [path,fn] of Object.entries(playFiles))await patch('territos/'+path,fn);
  // The lab reads captains.js before it imports any faction modules. Emit
  // exactly the same roster for the lab, the browser and the skill catalog.
  let additions;
  await patch('territos/factions/monarch.js',src=>{
    const split=src.indexOf('UNITS.push(...MonarchRoster);');
    if(split<0)throw Error('Check Monarch definition');
    additions=vm.runInNewContext(src.slice(0,split)+';MonarchRoster');
    return "const MonarchRoster=UNITS.filter(u=>u.faction==='monarch');\n"+src.slice(src.indexOf('FactionRegistry.register('));
  });
  await patch('territos/captains.js',src=>{
    const roster=vm.runInNewContext(src+';UNITS');
    const a=src.indexOf('const UNITS = ['),b=src.indexOf('const ART = {');
    if(a<0||b<=a)throw Error('Check deployed roster format');
    const release=structuredClone(vm.runInNewContext(src+';globalThis.CORIUM_RELEASE'));
    release.engineVersion='1.400';release.balanceVersion='1.400-trial';
    release.economy.factions.union.perAlly=.30;
    release.economy.factions.monarch={stride:10,inherit:20};
    release.economy.strategies.monarch={};
    const header='globalThis.CORIUM_RELEASE=Object.freeze('+JSON.stringify(release)+');\n';
    return header+'const UNITS = '+JSON.stringify(tune([...roster,...additions]),null,2)+';\n'+src.slice(b);
  });
  for(let n=1;n<=20;n++){
    const file='M'+String(n).padStart(2,'0')+'.webp';
    await copyFile(new URL('portraits/'+file,import.meta.url),join(out,'territos/v17/portraits',file));
  }
  await patch('territos/v16/portraits.js',s=>one(s,'return crest(id)||portraits.get(id)','return portraits.get(id)'));
  await patch('territos/v17/shell.js',s=>one(s,'=>crest(u.id)||tokenBase+',"=>u.faction==='monarch'?(back?crest(u.id):PortraitArt.url(u.id)):tokenBase+"));
  await patch('territos/v17/elite-dossier-viewer.js',s=>one(s,"if(id.startsWith('M')){","if(id.startsWith('M')){status.textContent='2D 원화 · 3D 변환 대기';"));
  await patch('index.html',s=>one(s,'1.400 · 도감 검토','1.400 · 4세력 시험판')
    .replace('class="version"','class="version" data-playtest="local"')
    .replace('.knightReview img{height:48%', '.knightReview img{height:62%;border-radius:6px')
    .replace(/<script src="\.\/territos\/v17\/beta-entry\.js[^"]*"><\/script>/,''));
  await patch('three-build.json',s=>JSON.stringify({...JSON.parse(s),reviewOnly:false,playtest:true,playableRoster:80,monarchArt:'2D'},null,2)+'\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await play(process.argv[2],process.argv[3]);
