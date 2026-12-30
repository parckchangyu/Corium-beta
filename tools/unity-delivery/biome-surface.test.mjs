import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const [surface,patch]=runInNewContext(
  src('biome-surface.js')+'\n'+src('ground-material.js')+'\n;[coriumBiomeSurface,coriumGroundSource]'
);
const light='u_xlat0.xyz = u_xlat7.xyz * vec3(vs_TEXCOORD2);';
const input='uniform mediump sampler2D _MainTex; // _StageGrid _ShadowMapTexture _Cells _ViewA _ViewB vs_TEXCOORD4\n'+
  'void main(){'+light+'paintSelection();}';

test('every operation selects one deterministic material and varies the lighting within each district',()=>{
  const markers=['float chalk=','float oxide=','float moss=','float vent='];
  for(let region=0;region<4;region++){
    const lights=new Set(),cuts=new Set();
    for(let i=1;i<=5;i++){
      const stage=region*5+i;
      const shader=surface(stage);
      assert.equal(shader,surface(stage));
      assert.deepEqual(markers.filter(token=>shader.includes(token)),[markers[region]]);
      const sun=shader.match(/float key=dot\(side,vec2\(([^)]+)\)\)/)[1];
      const [x,z]=sun.split(',').map(Number);
      assert.ok(x>0&&z>0&&Math.hypot(x,z)<1.4);
      lights.add(sun);
      cuts.add(shader.match(/const float operation=([\d.]+)/)[1]);
    }
    assert.equal(lights.size,5);
    assert.equal(cuts.size,5);
  }
});

test('tile cuts stay on the Unity pick datum and weather never shifts the edges or changes depth',()=>{
  for(const low of [false,true])for(let stage=1;stage<=20;stage++){
    const material=surface(stage,low).replace(/\/\/[^\n]*/g,'');
    const relief=material.slice(material.indexOf('const float operation='),material.indexOf('float seat='));
    assert.match(relief,/vec2 grid=vs_TEXCOORD4.xy/);
    assert.match(relief,/float cut=/);
    assert.doesNotMatch(relief,/\b(?:wear|haze|t|coriumAir)\b/);
    assert.doesNotMatch(material,/\b(?:uniform|gl_FragDepth|gl_FragCoord|discard|while|for)\b/);
    const taps=[...material.matchAll(/texture\w*\((\w+),/g)].map(m=>m[1]);
    assert.deepEqual(taps,low?['coriumBed']:['coriumBed','coriumBed']);
    assert.equal(material.includes('dFdx(height)'),!low);
    assert.equal(material.includes('dFdy(height)'),!low);
  }
});

test('the Unity ground pass shades biomes before ore light, occupancy, tactical paint and selection',()=>{
  for(const low of [false,true])for(let stage=1;stage<=20;stage++){
    const material=surface(stage,low);
    const program=patch(input,stage,low);
    const steps=[material,'void main()','vec3 rawBed=bed;','bed=districtStone(','oreDist(p-coriumOre','texture(coriumContact,','=tacticalPaint(',light,'paintSelection();'];
    let cursor=-1;
    for(const step of steps){
      const offset=program.indexOf(step,cursor+1);
      assert.ok(offset>cursor,'missing or reordered '+step.slice(0,32));
      cursor=offset;
    }
    assert.equal(patch(program,stage,low),program);
    assert.doesNotMatch(program,/\b(?:NaN|Infinity|undefined)\b/);
  }
});
