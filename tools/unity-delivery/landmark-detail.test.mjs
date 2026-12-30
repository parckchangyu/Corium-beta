import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=name=>readFileSync(new URL(name,import.meta.url));
const code=src('landmarks.js').toString().replace('__LANDMARK_DATA__',src('terrain/landmarks.bin').toString('base64'));
const landmark=runInNewContext(code+';CoriumLandmarks');

test('four headland sets survive the mobile tier with their own moving parts and bounded pigments',()=>{
  const channels=[[11,12,15],[8,9,11,15],[10,11,16],[11,13,14,17]];
  for(let region=0;region<4;region++)for(const low of [false,true]){
    const pos=[],rgb=[],mot=[];
    landmark(1+region*5,low,pos,rgb,mot);
    assert.equal(pos.length,3*mot.length);
    assert.equal(rgb.length,pos.length);
    assert.ok(rgb.every(a=>a>=0&&a<=1));
    assert.ok(pos.length/9<13000);
    const ids=new Set(mot.map(Math.floor));
    for(const n of channels[region])assert.ok(ids.has(n));
    assert.equal(ids.has(18),region===2&&!low);
    for(let i=0;i<mot.length;i+=3){
      assert.equal(mot[i],mot[i+1]);
      assert.equal(mot[i],mot[i+2]);
    }
  }
});

test('the gear axle and core armature rotate rigidly outside the playable field and the shader retains orbit clipping',()=>{
  const shader=landmark.vertex('if(drift==1.){}');
  const pivots=Array.from(shader.matchAll(/pivot=vec3\(([^)]+)\)/g),m=>m[1].split(',').map(Number));
  assert.equal(pivots.length,2);
  for(const [stage,kind,i] of [[6,8,0],[16,13,1]]){
    const p=[],c=[],m=[];
    landmark(stage,false,p,c,m);
    const [x,y,z]=pivots[i];
    let radius=0;
    for(let j=0;j<m.length;j++)if(m[j]===kind){
      const dx=p[3*j]-x,dy=p[3*j+1]-y,dz=p[3*j+2]-z;
      if(kind===8){
        const r=Math.hypot((dx-dz)*Math.SQRT1_2,dy);
        radius=Math.max(radius,r);
        // x-z is independent of the offset along the axle.
        assert.ok((z-x)/2-r*Math.SQRT1_2>5);
      }else{
        const r=Math.hypot(dx,dz);
        radius=Math.max(radius,r);
        assert.ok(Math.abs(x)-r>5);
      }
    }
    assert.ok(radius>.62);
  }
  const frontier=src('frontier.js').toString();
  assert.ok(frontier.includes('CoriumLandmarks?.vertex?.(vertexShader)'));
  assert.ok(frontier.includes('CoriumLandmarks?.fragment?.(fragmentShader)'));
  const vertex=landmark.vertex(frontier.slice(frontier.indexOf('const vertexShader='),frontier.indexOf('const fragmentShader=')));
  const fragment=landmark.fragment(frontier.slice(frontier.indexOf('const fragmentShader=')));
  assert.ok(vertex.lastIndexOf('flatPos=p.xz-parallax*p.y')>vertex.indexOf('drift>7.99'));
  assert.ok(fragment.indexOf('if(kind>7.99)')>fragment.indexOf('if(ships<1.)discard'));
});
