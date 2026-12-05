import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const root=new URL('../dist/territos/v17/terrain/',import.meta.url);
const code=readFileSync(new URL('bold-pixel.js',root),'utf8');
const bytes=readFileSync(new URL('bold-pixel-materials.webp',root));
test('remaster material is a packed 192px WebP',()=>{
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(bytes.toString('ascii',12,16),'VP8 ');
  assert.equal(bytes.readUInt16LE(26)&0x3fff,192);
  assert.equal(bytes.readUInt16LE(28)&0x3fff,192);
});
test('all 20 surfaces use the correct authored region, five variants and a bounded cache',()=>{
  function makeCanvas(){
    const draws=[],moves=[];
    const c={width:0,height:0,draws,moves};
    c.getContext=()=>({save(){},restore(){},translate(x,y){moves.push([x,y])},scale(){},
      drawImage(...a){draws.push(a)}});
    return c;
  }
  const art=vm.runInNewContext(code+';BoldPixelTerrain',{document:{createElement:makeCanvas}});
  const image={complete:true,naturalWidth:192,naturalHeight:192};
  const regions=['quay','quarry','grove','core'];
  const seen=new Set();
  for(let stage=1;stage<=20;stage++){
    const i=Math.floor((stage-1)/5),id=regions[i],result=art.surface(image,stage,id);
    assert.equal(result.naturalWidth,896);assert.equal(result.naturalHeight,896);assert.equal(result.complete,true);
    const native=result.draws[0][0];
    assert.equal(native.width,224);assert.equal(native.draws.length,25);
    for(const a of native.draws)assert.deepEqual(a.slice(1,5),[i%2*96,Math.floor(i/2)*96,96,96]);
    seen.add(id+JSON.stringify(native.moves));
    assert.equal(art.surface(image,stage,id),result);
  }
  assert.equal(seen.size,20);
  assert.notEqual(art.surface(image,1,'quay'),art.surface(image,5,'quay'));
  assert.equal(art.surface({complete:false},1,'quay'),null);
  assert.equal(art.surface({complete:true,naturalWidth:96,naturalHeight:96},1,'quay'),null);
});
