import {installBriefing} from './briefing.mjs';
import {installOrders210} from "../orders210/install.mjs";
import {installReward210} from "../reward210/install.mjs";
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {installStrategy210} from '../strategy210/install.mjs';
import {installArt210} from '../art210/install.mjs';
import {installEntry210} from '../entry210/install.mjs';
import {alignStudy} from './roster.mjs';
import {installDisplay} from './display.mjs';

// Resolve every integration site before writing any changes into the player.
export async function installRelease210(root){
  const edits=new Map();
  const read=file=>edits.get(file)??readFileSync(join(root,file),'utf8');
  const write=(file,content)=>edits.set(file,content);
  alignStudy(read,write);
  await installStrategy210(read,write);
  installArt210(read,write);
  installEntry210(read,write);
  installDisplay(read,write);
  installOrders210(read,write);
  installReward210(read,write);
  installBriefing(read,write);
  for(const [file,content] of edits)writeFileSync(join(root,file),content);
}
