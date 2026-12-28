import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {existsSync} from 'node:fs';

const teams={U:'union',B:'black_comet',A:'astra',M:'monarch'};
const root=process.env.CORIUM_PLAYER;

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const sheet=read('treasury.css');
test('every die uses six material grades, with no draw-time pixel extraction or GLB download',()=>{
  const mint=read('mint.js');
  for(const team of Object.values(teams))assert.ok(mint.includes("'"+team+"'"));
  assert.match(mint,/cast\(hero,img,t\)/);
  assert.match(mint,/wing\(base,t\)/);
  assert.match(mint,/insignia\(trim,t\)/);
  assert.doesNotMatch(read('relief.js'),/getImageData|WebGL|\.glb/);
  assert.ok(sheet.includes('transform-style:preserve-3d'));
  assert.ok(sheet.includes('prefers-reduced-motion:no-preference'));
  if(root){
    const css=readFileSync(join(root,'beta-portal.css'),'utf8');
    assert.ok(css.includes(sheet.trim()));assert.ok(css.includes(read('reveal.css').trim()));
    const dir=join(root,'territos/v17/tokens/regalia');
    // The early compatibility pass runs before the approved GLBs are rendered.
    if(existsSync(dir)){
      for(const f of Object.keys(teams))for(let rank=1;rank<=6;rank++){
        const files=[f+rank+'-die',f+rank+'-trim'];
        for(let i=1;i<=20;i++)files.push(f+String(i).padStart(2,'0')+'-'+rank);
        for(const name of files){
          const data=readFileSync(join(dir,name+'.webp'));
          assert.equal(data.toString('ascii',8,12),'WEBP');
        }
      }
    }
  }
});

test('a missing trim keeps the original. Static, tilted, cached and detached tokens stay independent',async()=>{
  let listener;
  const urls=[],handlers={},reduced={value:true};
  const art={style:{setProperty(){},removeProperty(){}},dataset:{},
    addEventListener(event,fn,opts){assert.equal(opts.passive,true);handlers[event]=fn},
    getBoundingClientRect:()=>({width:200,height:200,left:0,top:0})};
  const document={documentElement:{classList:{contains:()=>false}},
    addEventListener(event,fn,capture){assert.equal(event,'load');assert.equal(capture,true);listener=fn}};
  runInNewContext(read('relief.js'),{document,window:{matchMedia:()=>({matches:reduced.value})},
    URL,Image:class{
      naturalWidth=448;naturalHeight=448;
      async decode(){urls.push(this.src);if(this.src.includes('U3-trim'))throw Error('No trim')}
    }});
  function load(coat,connected=true,reverse=false){
    const record={};
    const parentElement={dataset:{material:'union',coat,reverse:reverse?'U03':''},closest:()=>art,hasAttribute:()=>false,
      style:{setProperty:(k,v)=>record[k]=v}};
    listener({target:{parentElement,isConnected:connected,matches:()=>true,naturalWidth:448,
      src:'https://local.test/play/tokens/U03.webp?v=7'}});
    return {data:parentElement.dataset,record};
  }
  load(0);assert.equal(urls.length,0);
  const back=load(6,true,true),a=load(6),b=load(6),missing=load(3),detached=load(2,false),silver=load(1);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(urls.length,12);
  assert.equal(back.data.minted,'');
  for(const key of ['--die','--trim'])assert.equal(back.record[key],a.record[key]);
  assert.ok(!('--bust' in back.record));
  assert.equal(a.data.minted,'');assert.equal(b.data.relief,'');
  assert.equal(a.record['--bust'],'url("https://local.test/play/tokens/regalia/U03-6.webp?v=1781")');
  assert.equal(silver.data.minted,'');assert.equal(silver.data.relief,undefined);
  for(const t of [missing,detached]){assert.equal(t.data.minted,undefined);assert.deepEqual(t.record,{})}
  handlers.pointermove({clientX:100,clientY:0});
  assert.equal(art.dataset.inspect,undefined);
  reduced.value=false;handlers.pointermove({clientX:100,clientY:0});
  assert.equal(art.dataset.inspect,'');
  handlers.pointercancel();
  assert.equal(art.dataset.inspect,undefined);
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
  const {token,reverse,g}=runInNewContext(block('commander.js','EliteGrowth')+'\n;'+block('v17/rewards.js','TreasuryBook')+'\n;'+
    js.slice(js.indexOf('function vaultEtch(coat)'),js.indexOf('function isOnboardCaptain'))+'\n'+
    js.slice(js.indexOf('function tokenBack('),js.indexOf('function inspectToken('))+';({token:tokenFront,reverse:tokenBack,g:EliteGrowth})',{
    SkillCatalog:{unitSkills:()=>({passive:[],active:[]})},displayAttackSpeed:v=>v,
    FactionRegistry:{get:()=>({token:'S1'})},
    tokenUrl:u=>'tokens/'+u.id+'.webp',RankInsignia:{pin:()=>'<i class="rankClasp"></i>'},
    profileData,unitById:id=>({id,faction:teams[id[0]]}),state,FriendLink:{room:()=>({rule:'equal'})}
  });
  assert.equal(g.ranks.length,7);
  for(const [prefix,faction] of Object.entries(teams))for(let n=1;n<=20;n++){
    const id=prefix+String(n).padStart(2,'0'),u={faction,id,promoted:true,atk:2,defense:.2,spd:4};
    profileData.owned[faction]=[id];
    const plain=token(u);
    assert.doesNotMatch(plain,/data-coat|tokenInlay/);
    g.credit(profileData,id,10000);
    for(let coat=0;coat<g.ranks.length;coat++){
      if(coat)assert.ok(g.advance(profileData,u,g.status(profileData,id).rarity));
      wins[id]=coat===0?999999:0;
      finish[id]=coat===0?3:coat===1?2:1;
      const front=token(u,true),back=reverse(u,null,true);
      const readCoat=html=>Number(html.match(/data-coat="(\d+)"/)?.[1]||0);
      assert.equal(readCoat(back),coat);
      assert.equal(readCoat(reverse(u,null,false)),0);
      assert.equal(readCoat(reverse(u,null,true,6)),6);
      assert.equal(readCoat(reverse(u,null,true,0)),0);
      if(coat)assert.ok(back.includes('data-reverse="'+id+'"')&&back.includes(g.ranks[coat]));
      assert.ok(back.includes('skillMarks')&&!back.includes('tokenBust'));
      assert.equal(token(u,true,coat),front);
      assert.equal(token(u,true,7),front);
      assert.equal(token(u,true,-1),front);
      assert.equal(token(u,true,0),plain);
      assert.equal(token(u,false),plain);
      assert.equal(token(u,false,6),plain);
      assert.ok(token(u,true,6).includes('vaultEtch'));
      assert.equal(token(u,true),front);
      state.matchMode='friend';assert.equal(readCoat(reverse(u,null,true,6)),0);
      assert.doesNotMatch(token(u,true),/data-coat|tokenInlay|rankClasp|data-promoted/);
      state.matchMode=null;
      if(!coat){assert.equal(front,plain);continue}
      assert.ok(front.includes('data-material="'+faction+'"'));
      assert.ok(front.includes('data-coat="'+coat+'"'));
      assert.ok(front.includes('--cut:url(tokens/'+id+'.webp)'));
      assert.match(front,/<img [^>]+><i class="tokenSlab"[^>]*><\/i><i class="tokenBust"[^>]*><\/i><i class="tokenInlay[^"]*" aria-hidden="true"><\/i><i class="rankClasp"/);
      assert.equal(front.includes('vaultEtch'),coat>=4);
    }
    assert.ok(g.change(profileData,u,g.status(profileData,id).rarity,'reset'));
    assert.equal(token(u,true),plain);
  }
});
