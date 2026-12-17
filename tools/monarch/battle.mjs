// Shared four-faction engine. Only the rehearsal installs the isolated profile and reward adapters.
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build,installBooks,version} from './stage.mjs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {tuneGuard} from './guard-balance.mjs';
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
  src=one(src,'const mine=state.mines[objective??state.environment.current??',
    "const mine=state.mines[objective??state.environment.current??(cp.faction==='union'&&state.captains.some(u=>u.live&&u!==cp&&u.side===cp.side)?0:null)??");
  // Stage-one terrain must not force both LAB players into a one-elite tutorial.
  // Campaign opponents use campaignOrders. Only the independent LAB and
  // reference controller reach this legacy formation limit.
  src=one(src,'const level=[1,2,3,3,3,4,4,5,6,6,7,7,8,8,9,9,9,9,9,10][stage-1]??10;',
    'const level=state.campaignDifficulty?campaignLevel():10;');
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
      const arriving=opponents.some(u=>basicAttackInRange(at,u,range)&&lineOfSight(at,u,false,null,cp));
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
  await installBattle(out,false);
}
export async function seasonBeta(out,buildVersion=version){
  const meta=JSON.parse(await readFile(join(out,'three-build.json')));
  if(meta.version!==buildVersion||meta.renderer!=='three')throw Error('Unexpected Three BETA build');
  await installBooks(out,meta,true);
  await installBattle(out,true,meta.version);
}
async function installBattle(out,beta,engineVersion=version){
  const patch=async(path,fn)=>{
    const file=join(out,path),src=await readFile(file,'utf8'),next=fn(src);
    if(src===next)throw Error('Adapter not applied: '+path);
    await writeFile(file,next);
  };
  // The BETA portal owns saves, campaign unlocks and per-faction starters.
  for(const [path,fn] of Object.entries(playFiles)){
    if(beta&&[season,rewards,rewardUI,expedition,commander].includes(fn))continue;
    await patch('territos/'+path,beta&&fn===render?src=>render(src,true):fn);
  }
  // LAB's readEconomy loads registry defaults in isolation. Match those
  // to the live release table before hashing and packaging the study worker.
  const heavyStrikeCooldown=3;
  if(beta)await patch('territos/factions/actives.js',src=>{
    const start="define('C01','강타','Heavy Strike','damage','enemy',1,0,1.20,0,.25,";
    return one(src,start+'2,',start+heavyStrikeCooldown+',');
  });
  let additions,units,revision;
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
    release.engineVersion=engineVersion;release.balanceVersion=beta?'1.400':'1.400-trial';
    if(beta){
      release.economy.carrierHP=800;
      release.economy.skills.C01.cooldownRounds=heavyStrikeCooldown;
      // Fraction of each occupant's current HP removed when Steel Wing lands.
      release.economy.tactics.steelwing=1;
    }
    release.economy.factions.union.perAlly=.30;
    release.economy.factions.monarch={stride:10,inherit:20};
    release.economy.strategies.monarch={};
    units=tune([...roster,...additions],{snipers:beta});
    if(beta)tuneGuard(units);
    revision=createHash('sha256').update(JSON.stringify({units,economy:release.economy})).digest('hex');
    if(beta)release.balanceVersion=revision;
    const header='globalThis.CORIUM_RELEASE=Object.freeze('+JSON.stringify(release)+');\n';
    return header+'const UNITS = '+JSON.stringify(units,null,2)+';\n'+src.slice(b);
  });
  for(let n=1;n<=20;n++){
    const file='M'+String(n).padStart(2,'0')+'.webp';
    await copyFile(new URL('portraits/'+file,import.meta.url),join(out,'territos/v17/portraits',file));
  }
  await patch('territos/v16/portraits.js',s=>one(s,'return crest(id)||portraits.get(id)','return portraits.get(id)'));
  await patch('territos/v17/shell.js',s=>one(s,'=>crest(u.id)||tokenBase+',beta?'=>tokenBase+':"=>u.faction==='monarch'?(back?crest(u.id):PortraitArt.url(u.id)):tokenBase+"));
  if(!beta)await patch('territos/v17/elite-dossier-viewer.js',s=>one(s,"if(id.startsWith('M')){","if(id.startsWith('M')){status.textContent='2D 원화 · 3D 변환 대기';"));
  if(beta){
    await patch('territos/v17/shell.js',s=>one(s,'세 세력의 캐리어','네 세력의 캐리어'));
    await patch('index.html',s=>one(s,'.knightReview img{height:48%', '.knightReview img{height:62%;border-radius:6px'));
    // Preserve the original GLB signatures while reflecting the 1.400 balance in the asset metadata.
    let unitArtHash;
    await patch('assets/three/unit-art-v1313.json',s=>{
      const data=JSON.parse(s);
      data.monarch=units.filter(u=>u.faction==='monarch').map(({id,name,role,attack_type,faction})=>({id,name,role,attack_type,faction}));
      for(const d of data.units){
        const u=units.find(u=>u.id===d.id);
        // The v1.313 fallback derives its dimensions from historical class,
        // HP and armor. Those geometry inputs must not follow a balance patch.
        const prior={U14:'제어',U18:'지원',B02:'수호',B03:'수호'};
        d.attack_type=u.attack_type;
        d.geometry={guard:(prior[d.id]??d.role)==='수호',hp:d.stats.hp,defense:d.stats.defense};
        d.role=u.role;
        for(const stat of ['hp','atk','defense','rng','mov','spd','cost'])d.stats[stat]=u[stat];
      }
      const next=JSON.stringify(data)+'\n';
      unitArtHash=createHash('sha256').update(next).digest('hex');
      return next;
    });
    await patch('three-build.json',s=>JSON.stringify({...JSON.parse(s),playableRoster:units.length,
      balanceRevision:revision,unitArtHash,monarchArt:'3D',activeSkills:23,passiveSkills:25},null,2)+'\n');
    if(process.env.GITHUB_SHA)await patch('beta-build.json',s=>JSON.stringify({...JSON.parse(s),balance:revision})+'\n');
    return;
  }
  await patch('index.html',s=>one(s,'1.400 · 도감 검토','1.400 · 4세력 시험판')
    .replace('class="version"','class="version" data-playtest="local"')
    .replace('.knightReview img{height:48%', '.knightReview img{height:62%;border-radius:6px')
    .replace(/<script src="\.\/territos\/v17\/beta-entry\.js[^"]*"><\/script>/,''));
  await patch('three-build.json',s=>JSON.stringify({...JSON.parse(s),reviewOnly:false,playtest:true,playableRoster:80,monarchArt:'2D'},null,2)+'\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await play(process.argv[2],process.argv[3]);
