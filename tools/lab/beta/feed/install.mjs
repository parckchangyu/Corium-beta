import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

export async function installFeed(output){
  const path=join(output,'territos/v17/tactics.js'),style=join(output,'beta-portal.css');
  const js=await readFile(path,'utf8'),css=await readFile(style,'utf8');
  const source=name=>readFile(new URL(name,import.meta.url),'utf8');
  const hook='function updateHUD(){';
  assert.equal(js.split(hook).length,2,'Exactly one BETA HUD updater');
  assert(!js.includes('globalThis.CoriumFeed='),'Feed already installed');
  const player=await source('player.js');
  const rules=await source('feed.css');
  await writeFile(path,player+'\n'+js.replace(hook,hook+'\n  globalThis.CoriumFeed.observe(state);'));
  await writeFile(style,css+'\n'+rules);
}
