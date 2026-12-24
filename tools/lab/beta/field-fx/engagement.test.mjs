import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {engagementAsset,engagementPalette} from './engagement.mjs';
import {salvoSpacing} from './salvo.mjs';

const {sprite}=JSON.parse(readFileSync(new URL('./engagement.json',import.meta.url),'utf8'));
const player=process.env.CORIUM_PLAYER;
const source=name=>readFileSync(resolve(player,'territos',name+'.js'),'utf8');
const choose=engagementPalette();
function verify(kind){
  const row=choose(kind);
  assert.ok(row&&sprite[row.sprite]&&row.level>0&&row.level<=.55&&row.speed>=.6&&row.speed<1.7,kind);
  return row;
}
test('One bounded asset, separated sprite tails, no replacement of UI or silent cues',()=>{
  assert.ok(engagementAsset().length<275000);
  let end=0;
  for(const [start,length] of Object.values(sprite)){
    assert.ok(start>=end+30&&length>65);end=start+length;
  }
  assert.equal(Object.keys(sprite).length,28);
  assert.ok(end<21500);
  for(const kind of ['step','mineHit','select','miss','cin/FB02/end','cin/FA01/impact'])assert.equal(choose(kind),null);
  for(const type of ['intercept','graze','hit','predicted'])verify('receive/'+type);
  for(const type of ['union','black_comet','astra','monarch','impact','crush','gate','lock'])verify('ultimate/'+type);
  assert.notEqual(choose('cin/SU01/release').sprite,choose('cin/SU01/impact').sprite);
  assert.equal(choose('cin/C01/release').sprite,'swish');
  assert.equal(choose('cin/C01/impact').sprite,'smash');
});
test('All 80 primary and guard cues use the same subshot count as the renderer',{skip:!player},()=>{
  const arms=JSON.parse(source('v17/combat-art').match(/const names=new Map\((\[.*?\])\);/)[1]);
  assert.equal(arms.length,80);
  for(const [id,type] of arms)for(const prefix of ['weapon/','guard/']){
    const kind=prefix+type;
    for(let i=0;i<6;i++){
      const row=verify(kind);
      const gap=row.sprite.startsWith('burst')?.055:row.sprite.startsWith('pair')?.074:0;
      assert.equal(gap,salvoSpacing(id),id);
      if(gap)assert.equal(row.speed,1);
    }
  }
});
test('All 35 releases and the six fallback routes are packaged, hidden traps stay private',{skip:!player},()=>{
  const actives=source('factions/actives'),mix=source('v17/sound');
  new vm.Script(mix);
  assert.ok(mix.includes('engagementPlayed')&&mix.includes('sfx/engagement.mp3'));
  const ids=[...actives.matchAll(/define\((?:\.\.\.\[)?['"]([CSF][ABUM]?\d{2})['"]/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,35);
  for(const id of ids)verify(id==='C09'?'cin/C09/astra/light':'cin/'+id+'/release');
  const privateCheck=actives.indexOf("if(s.id==='FA05'&&u.side&&phase!=='impact')return cue;");
  const route=actives.indexOf("audio('cin/'+s.id+'/'+phase,");
  assert.ok(privateCheck>0&&route>privateCheck);
  for(const id of ['FU03','FB04','FA03','FA04','FM03','FM04']){
    assert.ok(actives.slice(privateCheck,route).includes("'"+id+"'"));
    assert.ok(mix.split(id+':[').length>=3);
  }
  assert.deepEqual(readFileSync(resolve(player,'assets/audio/sfx/engagement.mp3')),engagementAsset());
});
