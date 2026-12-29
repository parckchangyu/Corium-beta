// Single post-build adapter for the live engine and its isolated campaign worker.
// Old lesson scripts use absolute coordinates. They keep their authored board.
import {installMapView} from './map-view.mjs';

function seasonMap(n,training=false){
  if(training)return {...lessonLayout(n),boardSize:8};
  // Clockwise NW, NE, SE, SW. A half-turn exchanges the small mines in
  // pairs. The four middle cells alternate ownership of the rich deposit.
  // Each pair of cover positions is mirrored around the board centre.
  const plans=[
    [44,32,73, [14,35]], [54,23,62,[41,15,36]], [45,32,73,[42,14,51]],
    [45,22,63,[14,24,52]], [55,23,72,[41,15,36,24]],
    [54,22,72,[15]], [55,32,73,[41,14]], [45,23,62,[14,52]],
    [44,22,63,[14,35]], [54,23,72,[14,24,52]],
    [45,22,72,[15,33,52]], [44,23,62,[41,15,36]],
    [44,32,73,[15,42,36,24]], [54,22,63,[14,52,24]],
    [55,23,72,[41,15,52,35]],
    [45,22,72,[15,33,52,24]], [45,23,62,[14,24,52,33]],
    [54,32,73,[41,15,36,24]], [55,22,63,[42,14,35,24]],
    [45,23,72,[14,24,52,33,41]]
  ];
  const [rich,nw,ne,cover]=plans[n-1];
  const cell=k=>[Math.floor(k/10),k%10];
  return {boardSize:10,mines:[rich,nw,ne,99-nw,99-ne].map(cell),
    obstacles:cover.flatMap(k=>[cell(k),cell(99-k)])};
}

function phaseMap(source,one) {
  let s=one(source,'function seasonMap(n){',seasonMap.toString()+'\nfunction lessonLayout(n){');
  return s.replace('공명이 세 광산을 순환합니다','공명이 다섯 광산을 순환합니다')
    .replace('// Fixed per-stage deposits:', '// Scripted lessons only. Fixed per-stage deposits:');
}

function footprint(s) {
  return s.replaceAll('target.x>7||target.y>7','target.x>=fieldSize()||target.y>=fieldSize()')
    .replaceAll('p.x<8&&p.y>=0&&p.y<8','p.x<fieldSize()&&p.y>=0&&p.y<fieldSize()');
}

function hazards(s,one) {
  // Validate connectivity against the actual layout, including isolated
  // terrain QA and lesson previews without a live battle.
  s=one(s,'function connected(mines,obstacles){','function connected(mines,obstacles){\n    const n=mines.length===3?8:10;');
  const part=s.slice(s.indexOf('function connected(mines,obstacles){'),s.indexOf('function drop(env){'));
  s=one(s,part,part.replaceAll('y*8+x','y*n+x').replaceAll('64','n*n')
    .replace('open[i]%8,open[i]>>3','open[i]%n,Math.floor(open[i]/n)')
    .replace('x>7||y<0||y>7','x>=n||y<0||y>=n').replace('x<8&&y>=0&&y<8','x<n&&y>=0&&y<n'));
  return one(s,'order:[0,1,2],','order:Array.from({length:state?.mines?.length||5},(_,i)=>i),')
    .replace('const walls=Array.from(state.wallCells,k=>[k%8,k>>3]);',
      'const n=fieldSize(),walls=Array.from(state.wallCells,k=>[k%n,Math.floor(k/n)]);')
    .replace('for(let y=0;y<8;y++)for(let x=0;x<8;x++){','for(let y=0;y<n;y++)for(let x=0;x<n;x++){')
    .replace('!reserved.has(y*8+x)','!reserved.has(y*n+x)')
    .replace('if(r===1)for(let i=2;i>0;i--)','if(r===1)for(let i=env.order.length-1;i>0;i--)')
    .replace('Math.floor((r-1)/rule.period)%3','Math.floor((r-1)/rule.period)%env.order.length')
    .replace('env.order[(i+1)%3]','env.order[(i+1)%env.order.length]')
    .replaceAll('pick(env,9-size)','pick(env,fieldSize()+1-size)');
}

function engine(s,one){
  s=one(s,'function makeStage(n){return seasonMap(n)}',`function fieldSize(scene=state){
  return scene?.boardSize??(globalThis.CORIUM_SKILL_PREVIEW||scene?.matchMode==='tutorial'?8:10);
}
function makeStage(n,training=false){return seasonMap(n,training)}`);
  s=one(s,'settings=makeStage(stage);',"settings=makeStage(stage,scenario.mode==='tutorial');");
  s=one(s,'mines:settings.mines,obstacles:settings.obstacles,','mines:settings.mines,boardSize:settings.boardSize,obstacles:settings.obstacles,');
  const old=s.match(/const border=\(site\)=>\{let out=\[\];.*?return out\};/)?.[0];
  s=one(s,old,`const border=(site)=>{
  const n=fieldSize(),out=[];
  for(let i=n/2-2;i<n/2+2;i++){
    if(site===0)out.push({x:i,y:n-1});
    if(site===1)out.push({x:n-1,y:i});
    if(site===2)out.push({x:i,y:0});
    if(site===3)out.push({x:0,y:i});
  }
  return out
};`);
  s=one(s,'return site===0||site===2?(y===(site===0?7:0)&&x>=2&&x<=5):(x===(site===1?7:0)&&y>=2&&y<=5);',
    `const n=fieldSize(),lo=n/2-2,hi=n/2+1;
  return site===0||site===2?(y===(site===0?n-1:0)&&x>=lo&&x<=hi):(x===(site===1?n-1:0)&&y>=lo&&y<=hi);`);
  s=one(s,"openingSite%2?(x<4?'W':'E'):(y<4?'N':'S');",
    "openingSite%2?(x<(mines.length===5?5:4)?'W':'E'):(y<(mines.length===5?5:4)?'N':'S');");
  s=s.replaceAll('y*8+x','y*fieldSize()+x').replaceAll(/\b([npt])\.y\*8\+\1\.x/g,'$1.y*fieldSize()+$1.x')
    .replaceAll(/\b([xyv])<8\b/g,'$1<fieldSize()')
    .replaceAll(/\btile\.([xy])>=8/g,'tile.$1>=fieldSize()')
    .replaceAll('Math.min(7,origin.','Math.min(fieldSize()-1,origin.')
    .replace('Array.from({length:64},(_,i)=>({x:i%8,y:i>>3}))','Array.from({length:fieldSize()**2},(_,i)=>({x:i%fieldSize(),y:Math.floor(i/fieldSize())}))')
    .replaceAll('*64+key','*fieldSize()**2+key').replaceAll('<0?64:','<0?fieldSize()**2:')
    .replace('new Int16Array(64)','new Int16Array(fieldSize()**2)')
    .replace('across all three mines','across all mines');
  return s;
}

function portal(s,one){
  // Do not touch the fixed-coordinate Training lesson scripts.
  s=one(s,'const key=(x,y)=>x+8*y;','const key=(x,y)=>x+fieldSize()*y;')
    .replace('const solid=new Uint8Array(64)','const solid=new Uint8Array(fieldSize()**2)')
    .replace('const x=k%8,y=k>>3;','const x=k%fieldSize(),y=Math.floor(k/fieldSize());')
    .replace('a>7||b<0||b>7','a>=fieldSize()||b<0||b>=fieldSize()')
    .replace('const states=[0,1,2].map(i=>s.missionStats.origins.has(i)?2:0);','const states=s.mines.map((_,i)=>s.missionStats.origins.has(i)?2:0);')
    .replace('Math.round(p.y)*8+Math.round(p.x)','Math.round(p.y)*fieldSize()+Math.round(p.x)')
    .replace('docks:s.site.slice(),rocks:s.obstacles.map(([x,y])=>y*8+x)','docks:s.site.slice(),rocks:s.obstacles.map(([x,y])=>y*fieldSize(s)+x)')
    .replace("const cells=Array.from({length:64},()=>make(grid,'div','rrTile'));",
      "const n=fieldSize(s),cells=Array.from({length:n*n},()=>make(grid,'div','rrTile'));\n      grid.style.gridTemplate='repeat('+n+',minmax(0,1fr)) / repeat('+n+',minmax(0,1fr))';")
    .replace("make(square(y*8+x),'i','rrMine'","make(square(y*n+x),'i','rrMine'")
    .replace("lineLayer.setAttribute('viewBox','0 0 80 80')","lineLayer.setAttribute('viewBox','0 0 '+(10*n)+' '+(10*n))")
    .replace('for(const [k,n] of [[before[2],1],[at,2]]){','for(const [k,point] of [[before[2],1],[at,2]]){')
    .replace("line.setAttribute('x'+n,k%8*10+5);line.setAttribute('y'+n,Math.floor(k/8)*10+5);",
      "line.setAttribute('x'+point,k%n*10+5);line.setAttribute('y'+point,Math.floor(k/n)*10+5);");
  return s;
}

export async function installMap(patch,one){
  for(const [path,fn] of [
    ['territos/v17/season.js',phaseMap],
    ['territos/v17/environment.js',hazards],
    ['territos/factions/abilities.js',footprint],
    ['territos/factions/actives.js',footprint],
    ['territos/battle-v15.js',engine],
    ['campaign-study.js',(s,c)=>engine(footprint(hazards(phaseMap(s,c),c)),c)],
    ['beta-portal.js',portal],
    ['territos/v17/shell.js',s=>s
      .replace("Array.from({length:9},(_,i)=>'M0 '+i+'h8M'+i+' 0v8')","Array.from({length:11},(_,i)=>'M0 '+i+'h10M'+i+' 0v10')")
      .replace('보라색 소형 광산 2곳','보라색 소형 광산 4곳')
      .replace('matrix(.71 .40 -.71 .40 0 -3.2)','matrix(.568 .32 -.568 .32 0 -3.2)')
      .replace('<rect width="8" height="8" fill="currentColor"','<rect width="10" height="10" fill="currentColor"')
      .replace('세 광산에서 각각 한 번 이상','서로 다른 광산 3곳에서 각각 한 번 이상')]
  ]) await patch(path,s=>fn(s,one));
  await installMapView(patch,one);
}
