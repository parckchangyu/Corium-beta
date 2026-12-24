import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('player.js',import.meta.url),'utf8');
for(const [width,height,inset] of [[568,320,0],[844,390,47],[932,430,59],[1536,864,0]]){
  test('Forecast stays in the usable screen and away from the finger and cancel button at '+width,()=>{
    let node,reads=0;
    const box=(left,top,width,height)=>({width,height,top,left,right:left+width,bottom:top+height});
    const cancel=box(width/2-60,height-52,120,44);
    const blockers={aimCancel:cancel,hud:box(0,0,width,47),left:box(inset+6,54,46,height-134)};
    const doc={
      createElement:()=>({style:{},dataset:{},setAttribute(){},getBoundingClientRect(){reads++;return box(0,0,240,51)},remove(){node=null}}),
      getElementById:id=>blockers[id]&&{getBoundingClientRect:()=>blockers[id]},
      body:{append(n){node=n}}
    };
    const env={innerWidth:width,innerHeight:height,document:doc,
      getComputedStyle:()=>({getPropertyValue:p=>/left|right/.test(p)?inset+'px':'0px'})};
    runInNewContext(src,env);
    const ux=env.CoriumFieldUX;
    for(let y=1;y<=height;y+=9)for(let x=0;x<=width;x+=11){
      ux.track({clientX:x,clientY:y});ux.forecast('교차 포화 · 표식 전파','combo');
      const [,l,t]=node.style.transform.match(/translate3d\((\d+)px,(\d+)px,0\)/).map(Number);
      assert.ok(l>=inset&&l+240<=width-inset&&t>=0&&t+51<=height);
      assert.ok(l>x+20||l+240<x-20||t>y+20||t+51<y-20,JSON.stringify([x,y,l,t]));
      assert.ok(t+51<=cancel.top||l>=cancel.right||l+240<=cancel.left);
    }
    assert.equal(reads,1);ux.end();assert.equal(node,null);
  });
}

test('The caption clears the board origin in CSS coordinates, even without a new pointer event',()=>{
  let node,measures=0;
  const env={innerWidth:568,innerHeight:320,
    getComputedStyle:()=>({getPropertyValue:()=>''}),
    document:{createElement:()=>({style:{},dataset:{},setAttribute(){},remove(){},
      getBoundingClientRect(){return {width:170,height:30}}}),
      getElementById:()=>null,body:{append:n=>{node=n}}}};
  const canvas={getBoundingClientRect(){measures++;return {left:15,top:15}}};
  runInNewContext(src,env);
  const ui=env.CoriumFieldUX;
  ui.track({clientX:270,clientY:175});
  ui.forecast('퇴로 각인','valid',[{x:35,y:145}],canvas);
  assert.equal(node.dataset.place,'above');
  ui.forecast('퇴로 각인','valid',[{x:255,y:114}],canvas);
  assert.equal(node.dataset.place,'below');
  assert.equal(measures,1);
});

test('Damage outcomes have distinct silhouettes and the same readable captions without color',()=>{
  const env={},masks=new Set();
  const css=readFileSync(new URL('player.css',import.meta.url),'utf8');
  runInNewContext(src,env);
  for(const [kind,text,shape=kind] of [
    ['predicted','적중'],['hit','타격'],['graze','스침'],['intercept','경계'],['relock','추격'],
    ['evade','회피'],['miss','차단','blocked'],['miss','불발'],['miss','기지 보호',null],
    ['miss','표적 이탈',null],['miss','실명',null],['trait','적중',null]
  ]){
    const label={textContent:text,dataset:{},setAttribute(k,v){this[k]=v}};
    env.CoriumFieldUX.mark(label,{kind,text});
    assert.equal(label.dataset.decision??null,shape);
    if(!shape)continue;
    assert.equal(label['aria-label'],text);
    const rule=css.split('[data-decision='+shape+']::before{')[1].split('}')[0];
    masks.add(rule.match(/clip-path:([^;}]+)/)[1]);
  }
  assert.equal(masks.size,8);
});
