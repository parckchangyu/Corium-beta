import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {finishStyles} from './finishes.mjs';

const teams={U:'union',B:'black_comet',A:'astra',M:'monarch'};
const root=process.env.CORIUM_PLAYER;
const sheet=finishStyles();

test('four shaped inlays × three finishes, each with its own reflection track',()=>{
  const plates=new Set(),tracks=new Set();
  for(const team of Object.values(teams))for(const coat of [1,2,3]){
    const pattern='.tokenFront[data-material="'+team+'"][data-coat="'+coat+'"]>.tokenInlay{';
    const line=sheet.split('\n').find(s=>s.startsWith(pattern));
    assert.ok(line,pattern);
    const images=Array.from(line.matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g),m=>decodeURIComponent(m[1]));
    assert.equal(images.length,2);
    const [plate,light]=images;
    for(const svg of images){
      assert.match(svg,/viewBox="0 0 448 448"/);
      assert.doesNotMatch(svg,/<(?:image|script|filter|foreignObject)|\b(?:href|onload)=/i);
    }
    assert.match(plate,/<linearGradient/);
    assert.match(light,/fill="none" stroke="white"/);
    assert.doesNotMatch(light,/<(?:rect|circle)|fill="(?!none)/);
    plates.add(plate);
    tracks.add(light);
  }
  assert.equal(plates.size,12);
  assert.ok(tracks.size>=8);
  if(root){
    const css=readFileSync(join(root,'beta-portal.css'),'utf8');
    assert.ok(css.includes(sheet.trim()));
    assert.doesNotMatch(css,/\.tokenFront\[data-coat\]::after/);
  }
});

test('player previews and saved finishes stay below promotion pins and off rival tokens',{skip:!root},()=>{
  const js=readFileSync(join(root,'territos/v17/tactics.js'),'utf8');
  const finish={};
  const token=runInNewContext(js.slice(js.indexOf('function vaultEtch(coat)'),js.indexOf('function isOnboardCaptain'))+';tokenFront',{
    tokenUrl:u=>'tokens/'+u.id+'.webp',RankInsignia:{pin:()=>'<i class="rankClasp"></i>'},
    profileData:{rewardBook:{treasury:{finish}}}
  });
  for(const [prefix,faction] of Object.entries(teams))for(let n=1;n<=20;n++){
    const id=prefix+String(n).padStart(2,'0'),u={faction,id,promoted:true};
    const plain=token(u);
    assert.doesNotMatch(plain,/data-coat|tokenInlay/);
    for(const coat of [1,2,3]){
      finish[id]=coat;
      const front=token(u,true);
      assert.ok(front.includes('data-material="'+faction+'"'));
      assert.ok(front.includes('data-coat="'+coat+'"'));
      assert.ok(front.includes('--cut:url(tokens/'+id+'.webp)'));
      assert.match(front,/<img [^>]+><i class="tokenInlay[^"]*" aria-hidden="true"><\/i><i class="rankClasp"/);
      assert.equal(front.includes('vaultEtch'),coat===3);
      assert.equal(token(u,true,coat),front);
      assert.equal(token(u,true,0),plain);
      assert.equal(token(u,false),plain);
    }
  }
});
