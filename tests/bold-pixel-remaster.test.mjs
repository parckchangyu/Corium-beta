import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../dist/territos/v17/',import.meta.url);
const code=name=>readFileSync(new URL(name,root),'utf8');
const helper=code('terrain/bold-pixel.js');
const district=code('district-art.js');
const regions=['quay','quarry','grove','core'];
const sectorFor=stage=>({terrain:regions[Math.floor((stage-1)/5)]});
function makeCanvas(){
  const c={width:0,height:0,draws:[],segments:[]};
  const g={drawImage(...a){c.draws.push(a)},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){},clearRect(){},save(){},restore(){},beginPath(){},moveTo(x,y){c.segments.push(['M',x,y])},lineTo(x,y){c.segments.push(['L',x,y])},stroke(){}};
  c.getContext=()=>g;return c;
}
const document={createElement:makeCanvas};
const art=()=>vm.runInNewContext(helper+';BoldPixelTerrain',{document});
const image=()=>({complete:true,naturalWidth:384,naturalHeight:384});
test('two lossless 384px authored material sheets match the provenance',()=>{
  for(const [name,hash] of [['regional-materials-v2.webp','4efc923350a84aa1fafffad4e27b43562dceed052ea22f09e23d6b6874509797'],['coastal-materials-v2.webp','e896de4f26d2ce7d3e11abd500b7e57c1b1225c0dc30632eb29b2f65f69f260d']]){
    const b=readFileSync(new URL('terrain/'+name,root));
    assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,16),'WEBPVP8L');
    assert.equal(b[20],0x2f);const size=b.readUInt32LE(21);
    assert.equal((size&0x3fff)+1,384);assert.equal(((size>>>14)&0x3fff)+1,384);
    assert.equal(createHash('sha256').update(b).digest('hex'),hash);
  }
});
test('all 20 operations use one continuous crop in the correct region and bound their cache',()=>{
  const a=art(),im=image(),seen=new Set();
  for(let stage=1;stage<=20;stage++){
    const i=Math.floor((stage-1)/5),id=regions[i],surface=a.surface(im,stage,id);
    assert.equal(surface.width,896);assert.equal(surface.height,896);assert.equal(surface.draws.length,1);
    const [sx,sy,w,h,dx,dy,dw,dh]=surface.draws[0].slice(1);
    assert.ok(sx>=i%2*192&&sy>=Math.floor(i/2)*192&&sx+w<=(i%2+1)*192&&sy+h<=(Math.floor(i/2)+1)*192);
    assert.deepEqual([dx,dy,dw,dh],[0,0,896,896]);
    seen.add(JSON.stringify([sx,sy,w,h]));assert.equal(a.surface(im,stage,id),surface);
  }
  assert.equal(seen.size,20);
  const first=a.surface(im,1,'quay');
  for(let stage=2;stage<=4;stage++)a.surface(im,stage,'quay');
  assert.notEqual(a.surface(im,1,'quay'),first);
  assert.equal(a.surface({complete:false},1,'quay'),null);
  assert.equal(a.surface({complete:true,naturalWidth:96,naturalHeight:96},1,'quay'),null);
});
test('coastal atlas retains old rim props and replaces cliff, dock and sea slots',()=>{
  const a=art(),im=image(),old={complete:true,naturalWidth:512,naturalHeight:512},edge=a.coastalEdge(im,old),floor=a.coastalFloor(im);
  assert.deepEqual(edge.draws.map(x=>x.slice(1)),[[192,0,192,192,0,0,512,256],[192,192,192,192,0,256,512,128],[0,384,512,128,0,384,512,128]]);
  assert.equal(edge.draws[2][0],old);assert.equal(a.coastalEdge(im,old),edge);
  assert.deepEqual(floor.draws[0].slice(1),[0,192,192,192,0,0,512,512]);
  assert.equal(a.coastalFloor(im),floor);
});
function loader(mode){
  const images=[];
  class Image{
    constructor(){images.push(this);this.complete=false;this.naturalWidth=0;this.naturalHeight=0}
    set src(v){
      this.url=v;const coast=v.includes('coastal-materials-v2'),regional=v.includes('regional-materials-v2'),inland=/inland-environment-v[23]/.test(v),hi=v.includes('inland-environment-v3');
      if(mode==='pending'&&coast||mode==='inlandpending'&&inland)return;
      const fail=(mode==='allfail'&&(coast||regional))||(mode==='coastfail'&&coast);
      this.complete=true;this.naturalWidth=fail?0:inland?(hi?1152:576):coast||regional?384:v.includes('relief-')?896:v.includes('ground-')?640:512;this.naturalHeight=inland?(hi?768:384):this.naturalWidth;if(v.includes('-objects.webp')){this.naturalWidth=640;this.naturalHeight=v.includes('quarry-objects')?384:128;}
    }
    get src(){return this.url}
  }
  return {a:vm.runInNewContext(helper+';'+district+';DistrictArt',{document,Image,sectorFor}),Image,images};
}
test('runtime loader links all operations, recovers missing sheets and invalidates delayed art',()=>{
  const {a}=loader('ready');
  for(let stage=1;stage<=20;stage++){assert.equal(a.ground(stage),a.relief(stage));assert.equal(a.ready(stage),true)}
  assert.equal(a.kit(1).edge.draws.length,3);assert.equal(a.kit(1).floor.draws.length,1);
  const fallback=loader('coastfail').a;
  assert.match(fallback.ground(1).draws[0][0].src,/regional-materials-v2/);
  const original=loader('allfail').a;
  assert.match(original.ground(1).src,/ground-01/);assert.match(original.relief(1).src,/relief-01/);
  const pending=loader('pending'),stamp=pending.a.stamp(1),ci=pending.images.find(i=>i.src.includes('coastal-materials-v2'));
  assert.equal(pending.a.ready(1),false);ci.complete=true;ci.naturalWidth=ci.naturalHeight=384;
  assert.equal(pending.a.ready(1),true);assert.notEqual(pending.a.stamp(1),stamp);assert.equal(pending.a.kit(1).edge.draws.length,3);
});
test('8x8 rigid grid renders exactly the visible top edges and preserves picking at every stage and cardinal orientation',()=>{
  const {a,Image}=loader('ready');
  const {ta,world}=vm.runInNewContext(
    code('terrain/relief-data.js')+'\n'+code('terrain-relief.js')+'\n'+code('../v16/world.js')+'\n'+code('../v16/terrain.js')+';({ta:TerrainArt,world:TerritosWorld})',
    {document,Image,sectorFor,DistrictArt:a,atob});
  const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
  const on=(a,b,p)=>{
    const d=(b.x-a.x)**2+(b.y-a.y)**2,t=((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/d;
    return Math.abs(cross(a,b,p))<1e-6&&t>=-1e-8&&t<=1+1e-8;
  };
  const inside=(q,p)=>{
    const side=q.map((a,i)=>cross(a,q[(i+1)%4],p));
    return side.every(v=>v>1e-7)||side.every(v=>v< -1e-7);
  };
  let clipped=0;
  for(let stage=1;stage<=20;stage++)for(let turn=0;turn<4;turn++){
    const c=makeCanvas(),scene={site:[(4-turn)%4,2],voyages:[],elapsed:0};
    const e=world.envFor(844,390,scene,stage,false,{zoom:1.42,dx:0,dy:0,pixelRatio:2});
    const tiles=Array.from({length:64},(_,i)=>{
      const x=i%8,y=Math.floor(i/8),z=e.surface.tileHeight(x,y);
      const outline=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([u,v])=>{
        const p=e.plane(x+u,y+v);return {x:p.x,y:p.y-z*e.scale};
      });
      return {x,y,z,outline,segments:e.gridSegments(x,y)};
    });
    ta.grid(c.getContext('2d'),e);
    const expected=[];
    for(const tile of tiles){
      const {x,y,z,outline,segments}=tile,p=e.gridPoint(x,y),hit=e.pickGrid(p.x,p.y);
      assert.equal(hit.x,x);assert.equal(hit.y,y);
      assert.ok(segments.length>0,'visible tile '+stage+'/'+turn+'/'+x+'/'+y);
      for(const [a,b] of segments){
        assert.ok(Math.hypot(b.x-a.x,b.y-a.y)>0);
        assert.ok(outline.some((v,i)=>on(v,outline[(i+1)%4],a)&&on(v,outline[(i+1)%4],b)),'segment belongs to a rigid top edge');
        expected.push(['M',a.x,a.y],['L',b.x,b.y]);
      }
      // Independent projected-polygon samples: higher tops hide lower
      // edge portions, while every visible sampled point must be painted.
      for(let i=0;i<4;i++){
        const a=outline[i],b=outline[(i+1)%4];
        for(const t of [.125,.375,.625,.875]){
          const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
          const hidden=tiles.some(other=>other.z>z&&inside(other.outline,p));
          const painted=segments.some(([u,v])=>on(u,v,p));
          // Exact boundary contacts are intentionally shared by adjacent tops.
          const boundary=tiles.some(other=>other.z>z&&other.outline.some((v,i)=>on(v,other.outline[(i+1)%4],p)));
          if(!boundary)assert.equal(painted,!hidden,'edge visibility '+stage+'/'+turn+'/'+x+'/'+y+'/'+i+'/'+t);
          if(hidden&&!boundary)clipped++;
        }
      }
    }
    assert.deepEqual(c.segments,expected,'Canvas draws the same segments as the terrain projection');
    assert.ok(c.segments.length>128&&c.segments.length<=512);
  }
  assert.ok(clipped>0,'test must exercise actual terrace occlusion');
});

test('inland atlas bytes match the authored source and provenance',()=>{
  const b=readFileSync(new URL('terrain/inland-environment-v2.webp',root));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  assert.equal(createHash('sha256').update(b).digest('hex'),'25a1fa836cfb7235c0dca27af0f81ec3a715931e3638a6828fb5babcbfc98e8a');
});
test('all three inland cliffs and scenic backdrops use the correct atlas panels and preserve old prop rows',()=>{
  const a=art(),im={complete:true,naturalWidth:576,naturalHeight:384},old={complete:true,naturalWidth:512,naturalHeight:512};
  for(let i=0;i<3;i++){
    const id=regions[i+1],edge=a.inlandEdge(im,old,id),floor=a.inlandFloor(im,id);
    assert.equal(edge.coriumAuthored,true);assert.equal(floor.coriumScenic,true);
    assert.deepEqual(edge.draws.map(x=>x.slice(1)),[[i*192,0,192,192,0,0,512,256],[0,256,512,256,0,256,512,256]]);
    assert.equal(edge.draws[1][0],old);assert.deepEqual(floor.draws[0].slice(1),[i*192,192,192,192,0,0,512,512]);
    assert.equal(a.inlandEdge(im,old,id),edge);assert.equal(a.inlandFloor(im,id),floor);
  }
  assert.equal(a.inlandEdge(image(),old,'quarry'),null);
  assert.equal(a.inlandFloor(im,'quay'),null);
});
test('inland delayed loading keeps the fallback and invalidates the cliff cache on arrival',()=>{
  const pending=loader('inlandpending'),before=pending.a.stamp(6),im=pending.images.find(i=>i.src.includes('inland-environment-v3'));
  assert.equal(pending.a.kit(6).edge.coriumAuthored,undefined);
  im.complete=true;im.naturalWidth=1152;im.naturalHeight=768;
  for(let stage=6;stage<=20;stage++){
    assert.equal(pending.a.kit(stage).edge.coriumAuthored,true);assert.equal(pending.a.kit(stage).floor.coriumScenic,true);
    assert.equal(pending.a.ready(stage),true);
  }
  assert.notEqual(pending.a.stamp(6),before);
});

test('sprite-cell processing keeps all original atlas columns, damage rows and caches',()=>{
  const a=art();
  for(const height of [128,384]){
    const original={complete:true,naturalWidth:640,naturalHeight:height};
    const sprite=a.objectAtlas(original,'quarry');
    assert.equal(sprite.coriumSpriteCells,true);assert.equal(sprite.width,640);assert.equal(sprite.height,height);
    assert.equal(sprite.draws.length,5*height/128);
    sprite.draws.forEach((call,i)=>assert.deepEqual(call.slice(1),[0,0,64,64,i%5*128,Math.floor(i/5)*128,128,128]));
    assert.equal(a.objectAtlas(original,'quarry'),sprite);
  }
  const delayed={complete:false,naturalWidth:0,naturalHeight:0};assert.equal(a.objectAtlas(delayed,'quay'),delayed);
});
test('decoration drawing is deterministic, bounded and never writes simulation state',()=>{
  const {a}=loader('ready');
  for(let stage=1;stage<=20;stage++){
    const c=makeCanvas(),s={mines:[[2,2],[3,3],[4,4]],obstacles:[[1,1],[6,6],[3,4]]},before=JSON.stringify(s);
    const env={stage,state:s,scale:1,point:(x,y)=>({x:100*x,y:100*y})};
    a.decorations(c.getContext('2d'),env);
    assert.equal(c.draws.length,5);assert.equal(JSON.stringify(s),before);
    const tiles=c.draws.map(draw=>{
      const [,sx,sy,sw,sh,x,y,w,h]=draw;assert.equal(sy,384);assert.equal(sw,128);assert.equal(sh,128);assert.ok(sx===0||sx===128);assert.ok(stage<=5?w>=24&&w<=32:w>=12&&w<=16);
      return [Math.round((x+w/2)/100),Math.round((y+w*125/128)/100)];
    });
    const blocked=new Set([...s.mines,...s.obstacles].map(v=>v.join('/')));
    assert.ok(tiles.every(p=>p[0]>=1&&p[0]<=6&&p[1]>=1&&p[1]<=6&&!blocked.has(p.join('/'))));
    const c2=makeCanvas();a.decorations(c2.getContext('2d'),env);
    assert.deepEqual(c.draws.map(x=>x.slice(1)),c2.draws.map(x=>x.slice(1)));
  }
});

test('high resolution inland atlas uses 384px panels without enlarging cliff atlas slots',()=>{
  const a=art(),im={complete:true,naturalWidth:1152,naturalHeight:768},old={complete:true,naturalWidth:512,naturalHeight:512};
  const b=readFileSync(new URL('terrain/inland-environment-v3.webp',root));
  assert.equal(createHash('sha256').update(b).digest('hex'),'8f4cb35633c8c5f50b34e8721e362619502324be80c39ebeaee13cd88bb36283');
  for(let i=0;i<3;i++){
    const id=regions[i+1],edge=a.inlandEdge(im,old,id),floor=a.inlandFloor(im,id);
    assert.deepEqual(edge.draws[0].slice(1),[i*384,0,384,384,0,0,512,256]);
    assert.deepEqual(floor.draws[0].slice(1),[i*384,384,384,384,0,0,768,768]);
  }
});
test('the visual plateau matches the unchanged tactical plane and preserves external cliff depth',()=>{
  const land=vm.runInNewContext(code('coastal-island.js')+';Landform',{sectorFor,TerrainRelief:{forStage:stage=>({max:8+stage})}});
  for(let stage=1;stage<=20;stage++){
    const mesh=land.mesh(stage);assert.equal(mesh.topLift,(8+stage)/2);
    assert.ok(mesh.rings[0].every(p=>p.z===mesh.topLift));
    assert.ok(mesh.rings[3].every(p=>p.z===-mesh.style.depth));
    for(let i=0;i<64;i++)for(let tier=1;tier<4;tier++)assert.ok(mesh.rings[tier][i].z<mesh.rings[tier-1][i].z);
  }
});
