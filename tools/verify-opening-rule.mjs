// The only authorized core-rule difference from the previous frozen engine is opening order.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const file='dist/territos/battle-v15.js',original=execFileSync('git',['show',base+':'+file],{encoding:'utf8'});
const before="  // The first seat of each saved squad belongs to its captain.\n  for(const [side,pile] of [state.library,state.enemyLibrary].entries()){\n    const otherMembers=pile.splice(1);\n    shuffle(otherMembers,scenario.deckRandom?.[side]);\n    pile.push(...otherMembers);\n  }",after="  // Captain identity stays in squadIds[side][0]; all five cards share the opening shuffle.\n  for(const [side,pile] of [state.library,state.enemyLibrary].entries()){\n    shuffle(pile,scenario.deckRandom?.[side]);\n  }";
assert.equal(original.split(before).length,2,'Opening shuffle baseline changed');
const expected=execFileSync('git',['show','36ecaad6b8a6c8c13a8adf415b41082724ec68cb:'+file],{encoding:'utf8'});
assert.equal(expected,original.replace(before,()=>after),'Unexpected pre-mine game-rule change');
console.log('Only approved full-deck opening shuffle differs from frozen simulation; captain identity unchanged');
