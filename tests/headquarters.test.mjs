import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {navigation} from '../tools/lab/beta/headquarters/install.mjs';

const base=new URL('../tools/lab/beta/headquarters/',import.meta.url);
const book=JSON.parse(await readFile(new URL('season1.ko.json',base),'utf8'));

test('BETA home and in-page navigation keep the original IDs and the agreed reading order',()=>{
  assert.deepEqual(navigation.map(item=>item.slice(0,3)),[
    ['stages','menuStages','작전 선택'],['training','menuTraining','훈련'],['archive','menuArchive','전술 교범'],
    ['deck','menuDeck','스쿼드 편성'],['elites','menuElites','세력 본부'],
    ['skills','menuSkills','스킬 교본'],['shop','menuShop','보급고'],['settings','menuSettings','설정']
  ]);
});

test('S1 has six illustrated records per faction with a shared discovery and no named adversary',async()=>{
  assert.equal(book.season,1);
  assert.deepEqual(book.factions.map(f=>f.id),['union','black_comet','astra','monarch']);
  assert.match(book.prologue.join(' '),/네 세력은 같은 순간/);
  assert.match(book.prologue.join(' '),/억 단위/);
  for(const f of book.factions){
    assert.deepEqual(f.entries.map(e=>e.label),['기원','문명','신념','출항','도착','교전']);
    assert.equal(f.belief,f.entries[2].keyword);
    assert.ok(f.slogan);
    for(const [i,entry] of f.entries.entries()){
      const no=String(i+1).padStart(2,'0');
      assert.equal(entry.id,`s1-${f.id}-${no}`);
      assert.equal(entry.art,`art/${f.id}/${no}.webp`);
      assert.ok(entry.title&&entry.keyword&&entry.paragraphs.length>=2);
      assert.ok(['left','right'].includes(entry.textSide));
      assert.doesNotMatch(entry.paragraphs.join(' '),/[<>]|레버넌트|구조대/);
      const image=await readFile(new URL(entry.art,base));
      assert.equal(image.toString('ascii',8,12),'WEBP');
      assert.equal(image.readUInt32LE(4)+8,image.length);
    }
    const last=JSON.stringify(f.entries.at(-1));
    for(const other of book.factions)if(other!==f)assert.ok(!last.includes(other.name));
  }
});
