import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {paths,reviewModules,installIcons} from './review.mjs';
import {skills} from './skills.mjs';
import {units,appendRoster} from './roster.mjs';

const read=p=>readFileSync(join(process.env.CORIUM_PLAYER,p),'utf8');
const files=reviewModules(read);
function rosterOf(source){
  const marker='const UNITS = ',from=source.indexOf(marker)+marker.length;
  return JSON.parse(source.slice(from,source.indexOf('\n];',from)+2));
}
test('Original indices, loadouts and all 80 definitions remain unchanged on both paths',()=>{
  for(const [path,source] of files)new Function(source);
  const old=rosterOf(read('territos/captains.js')),all=rosterOf(files.get('territos/captains.js'));
  assert.equal(old.length,80);
  assert.deepEqual(all.slice(0,80),old);
  assert.deepEqual(all.slice(80).map(u=>u.id),units.map(u=>u.id));
  assert.deepEqual(rosterOf(files.get('campaign-study.js')),all);
  assert.throws(()=>appendRoster(files.get('territos/captains.js')));
});
test('Eight unique combat icons and no overwrites',()=>{
  const source=files.get('territos/v17/shell.js');
  assert.equal(new Set(Object.values(paths)).size,8);
  for(const {id} of skills)assert.ok(source.includes('"skill-'+id+'"')&&source.includes(paths[id]));
  assert.throws(()=>installIcons(source),/duplicate/);
});
