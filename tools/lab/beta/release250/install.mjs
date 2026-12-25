import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {installStrategy250} from '../strategy250/install.mjs';
import {installArts250} from '../arts250/install.mjs';
import {installSeason250} from '../season250/install.mjs';
import {installLedger} from './ledger.mjs';
import {installReplay} from './replay.mjs';
import {installPlayer250} from './player.mjs';

export async function installRelease250(root){
  const edits=new Map();
  const read=file=>edits.get(file)??readFileSync(join(root,file),'utf8');
  const write=(file,content)=>edits.set(file,content);
  await installStrategy250(read,write);
  installLedger(read,write);
  await installArts250(read,write);
  installReplay(read,write);
  installPlayer250(read,write);
  await installSeason250(read,write);
  for(const [file,content] of edits)writeFileSync(join(root,file),content);
}
