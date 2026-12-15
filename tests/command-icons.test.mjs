import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../dist/territos/v17/three-renderer.js',import.meta.url),'utf8');
const place=vm.runInNewContext(source.slice(source.indexOf('function placeCommandIcons('),
  source.indexOf('function buildUnitHud('))+';placeCommandIcons');

// Projected GLB poses on stage 1, columns 2–6 on rows 4 and 3.
// Head x/y, HP top and face radius in CSS pixels.
const formations={
  667:[[277.7,110.5,89.8,5.5],[305.6,125.7,105.9,5.1],[334.5,138.7,119.5,5.1],
    [362.3,154.4,135.9,4.8],[391.2,169.3,150.9,4.9],[307.7,89,67.4,5.6],
    [334.7,107.6,84.9,5.4],[360.4,126.6,106.1,5],[390.6,141.9,121.3,5.1],[417.8,156.3,131,6]],
  844:[[347,135.6,111.6,7.1],[384.1,155.9,132.6,6.8],[422.8,173.3,151.1,6.8],
    [459.9,194.3,172.4,6.5],[498.9,214.6,192.8,6.5],[387.8,107.2,81,7.7],
    [423.1,131.7,104.2,7.3],[457.6,157.2,133.2,6.6],[496.8,177.4,154.7,6.4],[533.8,196.8,167.3,7.4]]
};
function unit([x,headY,y,headRadius],i){
  const icons=[];
  if(i%5===0)icons.push({kind:'crown',x:i?x:x-7.5,y:y-10,size:12});
  if(i<5)icons.push({kind:'command',text:'!',x:i?x:x+7.5,y:y-10,size:12});
  return [i,{x,headY,headRadius,bar:{x:x-13.5,y,width:27,height:3},icons,
    rect:{left:x-15.5,right:x+15.5}}];
}

for(const width of [667,844])test('5v5 orders clear back-rank faces at '+width+'px',()=>{
  const hud=new Map(formations[width].map(unit)),original=structuredClone(hud);
  place(hud,null,width);
  for(const [id,h] of hud){
    assert.deepEqual(h.bar,original.get(id).bar);
    assert.deepEqual(h.icons.filter(i=>i.kind==='crown'),original.get(id).icons.filter(i=>i.kind==='crown'));
    for(const i of h.icons.filter(i=>i.kind==='command')){
      assert.ok(i.x>=h.bar.x&&i.x<=h.bar.x+h.bar.width);
      assert.ok(i.x-6>=h.rect.left&&i.x+6<=h.rect.right);
      for(const {x,headY,headRadius,bar} of hud.values()){
        assert.ok(Math.hypot(x-i.x,headY-i.y)>headRadius+3);
        assert.ok(i.y+6<=bar.y-1.5||i.y-6>=bar.y+bar.height+1.5||
          i.x+3<=bar.x-1.5||i.x-3>=bar.x+bar.width+1.5);
      }
    }
  }
});

test('idle sway keeps an order on the same side, then releases it when the lane opens',()=>{
  for(const text of ['!','✓','⛨']){
    let previous;
    for(const sway of [-.3,.3,-.3,.3,40]){
      const hud=new Map([unit([100,130,110,5],1),unit([100+sway,100,80,5],6)]);
      const icon=hud.get(1).icons[0];icon.text=text;
      place(hud,previous,667);
      if(sway===40)assert.equal(icon.x,100);
      else if(previous)assert.equal(icon.x,previous.get(1).icons[0].x);
      else assert.ok(Math.abs(icon.x-100)>10);
      previous=hud;
    }
  }
});
