import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

test('Shader sources do not declare geometry or interpolation keywords as identifiers',()=>{
  const root=fileURLToPath(new URL('../../unity/Corium/Assets/Corium/',import.meta.url));
  const shaders=readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.shader'));
  assert.ok(shaders.some(p=>p.endsWith('Ground.shader')));
  // DXC rejects e.g. float line even in a helper reachable only via a pixel pass.
  const reserved=/\b(?:float|fixed|half|int|uint|bool)(?:[234](?:x[234])?)?\s+(line|point|triangle|lineadj|triangleadj|linear|nointerpolation|centroid|sample|noperspective|precise|uniform|shared|register|vector|matrix)\b/g;
  for(const path of shaders){
    const source=readFileSync(join(root,path),'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
    assert.deepEqual(source.match(reserved)||[],[],path);
  }
});

test('district lighting reaches the web terrain before the full-resolution bed and contact pass',()=>{
  const s=readFileSync(new URL('../../unity/Corium/Assets/Corium/World/Resources/Corium/V2Field/Ground.shader',import.meta.url),'utf8');
  const vertex=s.slice(s.indexOf('v2f vert('),s.indexOf('TRANSFER_SHADOW(o)'));
  const pixel=s.slice(s.indexOf('float glyph('));
  assert.match(vertex,/o\.shade\s*\*=\s*districtLight\(o\.tile\)/);
  assert.doesNotMatch(pixel,/\b(?:districtLight|districtSurface|_RimSeconds|_Mineral)\b/);
  assert.match(pixel,/zoneColor\(c,i\.tile\)\s*\*\s*i\.shade\s*\*\s*_TerrainTint\.rgb/);
  assert.match(pixel,/markings\(c,i\.grid,pixelScale\)/);
});
