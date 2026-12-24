import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appendRoster,candidate} from './roster.mjs';
import {installSkills,skills} from './skills.mjs';

export const paths=JSON.parse(readFileSync(new URL('icons.json',import.meta.url),'utf8'));
export function installIcons(source){
  const anchor='function icon(key){';
  assert.equal(source.split(anchor).length,2,'unexpected icon atlas');
  const symbols={};
  for(const skill of skills){
    const path=paths[skill.id];
    assert.match(path,/^[MLHVQTCSAZmlhvqtcsaz0-9 .,-]+$/);
    assert.ok(!source.includes('"skill-'+skill.id+'"'),'duplicate icon');
    symbols['skill-'+skill.id]='<path d="'+path+'"/>';
  }
  return source.replace(anchor,'Object.assign(symbols,'+JSON.stringify(symbols)+');\n'+anchor);
}

// Isolated review only. Return transformed text without changing the player,
// its release manifest, account data or the friends service.
export function reviewModules(read){
  const files=new Map([
    ['campaign-study.js',candidate],
    ['territos/captains.js',appendRoster],
    ['territos/factions/abilities.js',installSkills],
    ['territos/factions/actives.js',installSkills],
    ['territos/v17/shell.js',installIcons],
  ]);
  return new Map([...files].map(([path,transform])=>[path,transform(read(path))]));
}
