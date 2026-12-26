import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {finishStyles} from './finishes.mjs';

const teams={U:'union',B:'black_comet',A:'astra',M:'monarch'};
const root=process.env.CORIUM_PLAYER;
const sheet=finishStyles();
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const swatches=[null,'#9daec4','#0e9bff','#ac65ff','#ff87e2','#fd411a','#18fff0'];

test('all four dies have six unique alloys, cuts and moving light tracks',()=>{
  const plates=new Set(),tracks=new Set();
  for(const team of Object.values(teams))for(let coat=1;coat<swatches.length;coat++){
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
    assert.ok(plate.includes('stop-color="'+swatches[coat]+'"'));
    assert.equal(plate.includes('id="g"'),coat>=4);
    if(coat===4)assert.match(plate,/stop-color="#4affef"/);
    if(coat===6)assert.match(plate,/M0 0C-13 -15/);
    assert.match(light,/fill="none" stroke="white"/);
    assert.doesNotMatch(light,/<(?:rect|circle)|fill="(?!none)/);
    plates.add(plate);
    tracks.add(light);
  }
  assert.equal(plates.size,24);
  assert.equal(tracks.size,24);
  assert.doesNotMatch(sheet,/data-coat="[07]"/);
  if(root){
    const css=readFileSync(join(root,'beta-portal.css'),'utf8');
    assert.ok(css.includes(sheet.trim()));
    assert.ok(css.includes('transform-style:preserve-3d'));
    assert.doesNotMatch(css,/\.tokenFront\[data-coat\]::after/);
  }
});

test('only large rare+ viewers separate relief; reduced motion and ordinary taps stay intact',async()=>{
  let listener,requests=0;
  const reduced={value:true};
  const handlers={};
  const art={style:{setProperty(){},removeProperty(){}},dataset:{},
    addEventListener(event,fn,opts){assert.equal(opts.passive,true);handlers[event]=fn},
    getBoundingClientRect:()=>({width:200,height:200,left:0,top:0})};
  const document={documentElement:{classList:{contains:()=>false}},
    addEventListener(event,fn,capture){assert.equal(event,'load');assert.equal(capture,true);listener=fn}};
  runInNewContext(read('relief.js'),{document,window:{matchMedia:()=>({matches:reduced.value})},
    URL,Image:class{decode(){requests++;return Promise.reject(Error('No die'))}}});
  function load(coat,view){
    const parentElement={dataset:{material:'union',coat},closest:selector=>selector===view?art:null};
    listener({target:{parentElement,matches:()=>true,naturalWidth:448,src:'https://local.test/U03.webp'}});
  }
  load(6,'.artifactArt');
  reduced.value=false;
  load(1,'.vaultLens');
  load(2,'.inHand');
  assert.equal(requests,0);
  handlers.pointermove({clientX:100,clientY:0});
  assert.equal(art.dataset.inspect,'');
  handlers.pointercancel();
  assert.equal(art.dataset.inspect,undefined);
  load(2,'.vaultLens');
  assert.equal(requests,1);
  await new Promise(resolve=>setImmediate(resolve));
});

test('the 80 heroes use manual promotions and preserve pins; equal rooms, opponents and previews never grant skins',{skip:!root},()=>{
  const js=readFileSync(join(root,'territos/v17/tactics.js'),'utf8');
  assert.ok(js.includes(read('relief.js').trim()));
  function block(file,name){
    const code=readFileSync(join(root,'territos',file),'utf8');
    const start=code.indexOf('const '+name+'=(()=>{'),end=code.indexOf('\n})();',start);
    assert.ok(start>=0&&end>start,name);
    return code.slice(start,end+6);
  }
  const profileData={growth:{},owned:{},rewardBook:{treasury:{wins:{},finish:{}}}};
  const {wins,finish}=profileData.rewardBook.treasury;
  const state={matchMode:null};
  const {token,g}=runInNewContext(block('commander.js','EliteGrowth')+'\n;'+block('v17/rewards.js','TreasuryBook')+'\n;'+
    js.slice(js.indexOf('function vaultEtch(coat)'),js.indexOf('function isOnboardCaptain'))+';({token:tokenFront,g:EliteGrowth})',{
    tokenUrl:u=>'tokens/'+u.id+'.webp',RankInsignia:{pin:()=>'<i class="rankClasp"></i>'},
    profileData,unitById:id=>({id,faction:teams[id[0]]}),state,FriendLink:{room:()=>({rule:'equal'})}
  });
  assert.equal(g.ranks.length,swatches.length);
  for(const [prefix,faction] of Object.entries(teams))for(let n=1;n<=20;n++){
    const id=prefix+String(n).padStart(2,'0'),u={faction,id,promoted:true};
    profileData.owned[faction]=[id];
    const plain=token(u);
    assert.doesNotMatch(plain,/data-coat|tokenInlay/);
    g.credit(profileData,id,10000);
    for(let coat=0;coat<swatches.length;coat++){
      if(coat)assert.ok(g.advance(profileData,u,g.status(profileData,id).rarity));
      wins[id]=coat===0?999999:0;
      finish[id]=coat===0?3:coat===1?2:1;
      const front=token(u,true);
      assert.equal(token(u,true,coat),front);
      assert.equal(token(u,true,7),front);
      assert.equal(token(u,true,-1),front);
      assert.equal(token(u,true,0),plain);
      assert.equal(token(u,false),plain);
      assert.equal(token(u,false,6),plain);
      assert.ok(token(u,true,6).includes('vaultEtch'));
      assert.equal(token(u,true),front);
      state.matchMode='friend';
      assert.doesNotMatch(token(u,true),/data-coat|tokenInlay|rankClasp|data-promoted/);
      state.matchMode=null;
      if(!coat){assert.equal(front,plain);continue}
      assert.ok(front.includes('data-material="'+faction+'"'));
      assert.ok(front.includes('data-coat="'+coat+'"'));
      assert.ok(front.includes('--cut:url(tokens/'+id+'.webp)'));
      assert.match(front,/<img [^>]+><i class="tokenInlay[^"]*" aria-hidden="true"><\/i><i class="rankClasp"/);
      assert.equal(front.includes('vaultEtch'),coat>=4);
    }
    assert.ok(g.change(profileData,u,g.status(profileData,id).rarity,'reset'));
    assert.equal(token(u,true),plain);
  }
});
