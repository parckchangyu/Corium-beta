import {integrate} from './integrate.mjs';
// Only the BETA builder includes the account panel and local what-if worker.
// No service role, administrator credential or research dataset is bundled.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {driveMatch,seeded} from '../sim.mjs';
export async function installPortal(root,version){
  const local=name=>readFile(new URL(name,import.meta.url),'utf8');
  const read=name=>readFile(join(root,name),'utf8');
  const write=(name,text)=>writeFile(join(root,name),text);
  const html=(await read('index.html')).replace(/<link rel="stylesheet" href="\.\/beta-portal\.css[^"]*">/,'').replace(/<script src="\.\/beta-portal\.js[^"]*"><\/script>/,'');
  await integrate(read,write,local);
  const factions=Array.from(html.matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g),m=>m[1]);
  if(factions.length<5)throw Error('Missing registry');
  const files=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
    'territos/v17/combat-art.js','territos/battle-v15.js'];
  const worker=`const element={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}};
  const document={getElementById:()=>element},window={};
  function renderMenu(){} function updateHUD(){} function uiSound(){}
  ${seeded}
  ${driveMatch}\n`+(await Promise.all(files.map(read))).join('\n;\n')+'\n;\n'+await local('study-worker.js');
  await write('campaign-study.js',worker);
  const switchBank=JSON.parse(await local('switch/manifest.json'));
  const sfxFile='assets/audio/sfx-manifest.json',audio=JSON.parse(await read(sfxFile));
  await mkdir(join(root,'assets/audio/sfx'),{recursive:true});
  for(const name of ['action','command']){
    const id='switch-'+name,record=switchBank.assets[id],file=id+'.wav';
    const bytes=await readFile(new URL('./switch/'+file,import.meta.url));
    if(record.file!=='assets/audio/sfx/'+file||createHash('sha256').update(bytes).digest('hex')!==record.sha256)
      throw Error('Phase sample mismatch '+id);
    await write(record.file,bytes);
    audio.assets[id]=record;
  }
  for(const key of ['phaseUp','phaseDown'])audio.cues[key]=switchBank.cues[key];
  await write(sfxFile,JSON.stringify(audio));
  await write('beta-portal.css',await local('portal.css'));
  const endpoint='https://xydkckvtcemvgrparqjk.supabase.co/functions/v1/corium-beta';
  const clips={},media=JSON.parse(await local('films/manifest.json'));
  for(const key of ['intro','orbit','quay','quarry','grove','core']){
    const file=new URL('./films/'+key+'.mp4',import.meta.url);
    const data=await readFile(file),entry=media.films.find(f=>f.key===key);
    if(!entry||data.length!==entry.bytes||createHash('sha256').update(data).digest('hex')!==entry.sha256)
      throw Error('Unexpected beta video '+key);
    await write('corium-'+key+'.mp4',data);
    clips[key]='./corium-'+key+'.mp4?v='+version;
  }
  const emblem=(await read('territos/v17/shell.js')).match(/brand:'(<path [^']+>)'/)?.[1];
  if(!emblem)throw Error('Missing CORIUM brand');
  const intro=(await local('intro.html')).replace('__EMBLEM__',emblem).replace('__INTRO__',clips.intro||'');
  delete clips.intro;
  await write('beta-portal.js',await local('viewport.js')+'\n'+(await local('portal.js')).replace('__BUILD__',version).replace('__ENDPOINT__',endpoint)
    .replace('/* SCENERY */',await local('scenery.js')).replace('__CLIPS__',JSON.stringify(clips)));
  await write('index.html',html.replace('</head>','<link rel="stylesheet" href="./beta-portal.css?v='+version+'"></head>')
    .replace('<body>','<body>'+intro)
    .replace('</body>','<script src="./beta-portal.js?v='+version+'"></script></body>'));
}
