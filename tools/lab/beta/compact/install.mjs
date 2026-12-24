import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

// Wrap only the visible captions. Keep every name, skill ID, spoken label,
// order counter and coach target exactly as supplied by the player.
export async function installCompact(output){
  const path=join(output,'territos/v17/tactics.js'),styles=join(output,'beta-portal.css');
  let source=await readFile(path,'utf8');
  function one(from,to){
    assert.equal(source.split(from).length,2,'Compact dock anchor: '+from);
    source=source.replace(from,()=>to);
  }
  one('</i>${s.name||s.id}</button>','</i><span>${s.name||s.id}</span></button>');
  one("${['이동','공격','경계'][i]}</button>","<span>${['이동','공격','경계'][i]}</span></button>");
  const css=await readFile(styles,'utf8')+'\n'+await readFile(new URL('compact.css',import.meta.url),'utf8');
  await writeFile(path,source);
  await writeFile(styles,css);
}
