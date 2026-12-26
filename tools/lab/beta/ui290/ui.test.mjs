import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext,Script} from 'node:vm';
import {readyFilter290,groupShards290,previewSeat290,resultShortcut290} from './interaction.mjs';

test('285 · only owned units who can promote appear in the ready filter',()=>{
  const source=readFileSync(new URL('../elite-growth.js',import.meta.url),'utf8');
  const growth=runInNewContext(source+';EliteGrowth');
  const {cost}=growth.status({},'a');
  const data={growth:{a:{level:1,fragments:cost},b:{level:1,fragments:cost-1},
    c:{level:30,promoted:false},d:{level:30,promoted:true},e:{level:1,fragments:cost}}};
  const before=structuredClone(data);
  assert.deepEqual(Object.keys(data.growth).filter(id=>
    readyFilter290(id,key=>key!=='e',key=>growth.status(data,key))),['a']);
  assert.deepEqual(data,before);
});

test('286 · dragging previews the exact bench replacement and never reassigns captain',()=>{
  const ids=Object.freeze(['U01','U05','U04','U02','U03']);
  for(const [index,out] of ids.entries())assert.equal(previewSeat290(ids,out,'U07'),index||-1);
  for(const [out,id] of [['U99','U07'],['U02','U02'],['U02','U05'],['U02',null],[null,'U07']])
    assert.equal(previewSeat290(ids,out,id),-1);
});

test('287 · the same recruit, shards and practice drops stay separate, in first-seen order',()=>{
  const drop=(id,fragments=10)=>({id,duplicate:true,fragments});
  const items=[{id:'U01'},drop('U02'),drop('U01',5),drop('U02',15),{...drop('U02'),practice:true},
    drop('B02'),drop('U01'),{id:'A19',practice:true},drop('M15'),drop('U02')];
  const before=structuredClone(items);
  for(let k=0;k<5;k++){
    const view=groupShards290(items);
    assert.deepEqual(view.map(r=>r.id),['U01','U02','U01','U02','B02','A19','M15']);
    assert.deepEqual(view[1],{...drop('U02',35),count290:3});
    assert.deepEqual(view[2],{...drop('U01',15),count290:2});
    const total=rows=>rows.reduce((sum,r)=>sum+(r.fragments||0),0);
    assert.equal(total(view),total(items));
  }
  assert.deepEqual(items,before);
});

test('289 · stale, tutorial and unrecorded outcomes cannot open the review shortcut',()=>{
  const match={winner:1,matchMode:'campaign',fieldRecord:{rounds:[{}]}};
  let reports=0,reviews=0,blocked=false,busy=false;
  const context={state:match,LandscapeGate:{blocked:()=>blocked},menu:'home',
    document:{createElement:()=>({setAttribute(){},dataset:{},remove(){button=undefined}}),querySelector:()=>busy},
    openBattleReport(){reports++;context.menu='result'},
    $:key=>key==='viewRounds'&&{click(){reviews++}}};
  const bind=runInNewContext(resultShortcut290.toString()+';resultShortcut290',context);
  let button,onclose;
  const layer={querySelector:()=>null,append:b=>button=b,open:true,
    addEventListener(name,fn,opts){assert.equal(name,'close');assert.ok(opts.once);onclose=fn}};
  for(const m of [null,{...match,winner:null},{...match,matchMode:'friend'},
    {...match,matchMode:'tutorial'},{...match,fieldRecord:{rounds:[]}}])bind(layer,m);
  assert.equal(button,undefined);
  bind(layer,match);
  const click=()=>button.onclick({stopPropagation(){}});
  blocked=true;click();blocked=false;
  context.state={...match};click();context.state=match;
  layer.open=false;click();layer.open=true;
  assert.equal(reports,0);
  busy=true;click();assert.equal(reports,1);assert.equal(reviews,0);
  busy=false;click();assert.equal(reviews,1);
  onclose();assert.equal(button,undefined);
});

test('281–290 · assembled player contains the UI hooks and original confirmation routes',
  {skip:!process.env.CORIUM_PLAYER},()=>{
    const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
    for(const [file,keys] of Object.entries({
      'territos/v17/shell.js':['reserveDrag290(b,deck','data-merge-shards','data-apply','data-arrival',
        'recentMenu290','resultShortcut290(layer,state)','previewSeat290'],
      'territos/v17/tactics.js':['data-waiting','b.dataset.alert','cancel.dataset.intent','data-info-elite'],
      'territos/v17/expedition.js':['readyFilter290(u,owned','data-reset-house','data-next-growth'],
      'beta-portal.js':['data-point-now','quickDrill','data-resume-lesson','TrainingLedger.graduated','rrRetry']
    })){
      const text=read(file);new Script(text,{filename:file});
      for(const key of keys)assert.ok(text.includes(key),file+' missing '+key);
    }
    assert.match(read('beta-portal.css'),/prefers-reduced-motion:no-preference[\s\S]*lidProgress290/);
  });
