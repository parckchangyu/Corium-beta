// Screen coordinates and terrain coordinates deliberately share one origin.
// An authored 8-unit surface fits a 10-unit square by expanding X/Z only.
// Units, props, work marks, contact traces and pick rays stay in tile units.
function world(s,one){
  s=one(s,'function camera(w,h,showcase=false) {',`function camera(w,h,showcase=false,n=fieldSize()) {
    if(n===10&&!showcase){
      const compact=h<535,top=compact?30:47,bottom=compact?15:26;
      const left=Math.min(w*.105,compact?63:96),right=compact?13:25;
      const fit=Math.max(.10,Math.min((w-left-right)/870,(h-top-bottom)/492));
      const x=(left+w-right)*.5,y=(top+h-bottom)*.5+fit*12;
      return {x,y,wideX:x,wideY:y,scale:fit/1.10,defaultZoom:1.10,introZoom:1};
    }`);
  s=one(s,'const fit=camera(w,h,showcase),leg=', 'const boardSize=fieldSize(scene),mid=(boardSize-1)/2;\n    const fit=camera(w,h,showcase,boardSize),leg=');
  return s.replace('p.x<8&&p.y<8','p.x<fieldSize(s)&&p.y<fieldSize(s)')
    .replace('danger.push(x+y*8)','danger.push(x+y*fieldSize(s))')
    .replace('u=x-3.5,v=y-3.5;', 'u=x-(fieldSize()-1)/2,v=y-(fieldSize()-1)/2;')
    .replace('u=x-3.5,v=y-3.5;', 'u=x-mid,v=y-mid;')
    .replace('p.x<=7&&p.y>=0&&p.y<=7','p.x<fieldSize(scene)&&p.y>=0&&p.y<fieldSize(scene)')
    .replace('x+=(a-3.5)*beat;y+=(b-3.5)*beat;', 'x+=(a-(fieldSize(scene)-1)/2)*beat;y+=(b-(fieldSize(scene)-1)/2)*beat;')
    .replace('x:3.5+((c+s)','x:mid+((c+s)').replace('y:3.5+((s-c)','y:mid+((s-c)')
    .replace('masterAPI.surface(number)','masterAPI.surface(number,boardSize)')
    .replaceAll('masterAPI.regularGrid(plane,unproject)','masterAPI.regularGrid(plane,unproject,boardSize)')
    .replaceAll('i>=0&&i<8&&j>=0&&j<8','i>=0&&i<boardSize&&j>=0&&j<boardSize')
    .replace('Math.min(7,y+1)','Math.min(boardSize-1,y+1)').replace('Math.min(7,x+1)','Math.min(boardSize-1,x+1)')
    .replace('return {scale,zoom,rotation,time,reduced,sequence,stage:number,','return {boardSize,scale,zoom,rotation,time,reduced,sequence,stage:number,')
    .replace('const radius=5.15/','const mid=(fieldSize(env.state)-1)/2,radius=(mid+1.65)/')
    .replace('wx=3.5+radius*sn,wy=3.5+radius*cs','wx=mid+radius*sn,wy=mid+radius*cs')
    .replace('radius<8;radius++)for(let i=0;i<8;i++)for(let j=0;j<8;j++)','radius<line.boardSize;radius++)for(let i=0;i<line.boardSize;i++)for(let j=0;j<line.boardSize;j++)')
    .replaceAll('...reserve(x,y),side','...reserve(x+1,y+1),side')
    .replace('m.x>7||m.y<0||m.y>7','m.x>=fieldSize(scene)||m.y<0||m.y>=fieldSize(scene)')
    .replace('m.side*64+m.y*8+m.x','m.side*fieldSize(scene)**2+m.y*fieldSize(scene)+m.x');
}

function renderer(s,one){
  const put=(a,b)=>{s=one(s,a,b)};
  put('  const surfaceAPI={',`  const fieldSpan=e=>e?.preview?8:e?.boardSize??e?.state?.boardSize??10;
  const fieldMid=e=>(fieldSpan(e)-1)/2;
  const nativeField=new Map();
  function mappedSurface(stage,n){
    if(n===8)return surfaceAPI.originalSurface(stage);
    if(nativeField.has(stage))return nativeField.get(stage);
    const source=surfaceAPI.originalSurface(stage),scale=8/n;
    const sample=(x,y)=>source.standingHeight((x+.5)*scale-.5,(y+.5)*scale-.5);
    const adapted={...source,standingHeight:sample,height:sample,tileHeight:sample};
    nativeField.set(stage,adapted);
    return adapted;
  }
  const surfaceAPI={`);
  put('    surface:(stage=1)=>','    surface:(stage=1,n=10)=>mappedSurface(stage,n),\n    originalSurface:(stage=1)=>');
  put('regularGrid:(plane,unproject)=>','regularGrid:(plane,unproject,boardSize=10)=>');
  put('x>=0&&x<8&&y>=0&&y<8?{x,y}', 'x>=0&&x<boardSize&&y>=0&&y<boardSize?{x,y}');
  put('p=(e.plane||e.point)(3.5,3.5);','p=(e.plane||e.point)(fieldMid(e),fieldMid(e));');
  put('const paint={point,lanePoint,dangerCells,','const paint={point,mid:fieldMid(e),lanePoint,dangerCells,');
  put('p.x<=7&&p.y<=7;', 'p.x<=9&&p.y<=9;');
  put('m.x>7||m.y>7)))return;', 'm.x>2*paint.mid||m.y>2*paint.mid)))return;');
  put('paint.point(q.x+3.5,q.z+3.5,.029)','paint.point(q.x+paint.mid,q.z+paint.mid,.029)');
  put('Math.atan2(from.y-3.5-p.z,from.x-3.5-p.x)','Math.atan2(from.y-paint.mid-p.z,from.x-paint.mid-p.x)');
  put('scorchedDeck(row,sockets,hit,time,block,low)','scorchedDeck(row,sockets,hit,time,block,low,e)');
  put('scorchedDeck(row,points,hit,time,block,low||i.pacing?.step>0)','scorchedDeck(row,points,hit,time,block,low||i.pacing?.step>0,e)');
  put('rimMotion(e.stage,time,block)','rimMotion(e.stage,time,(x,y,z,...args)=>block(x*i.boardSize/8,y,z*i.boardSize/8,...args))');
  s=s.replaceAll('paint.point(3.5,3.5,.54)','paint.point(paint.mid,paint.mid,.54)')
    .replace('lerp(point(3.5,3.5,.54)','lerp(point(paint.mid,paint.mid,.54)');
  // Objects in world space, including the animated flight path and HP bars.
  // Neither the helmet presets, the original relief nor the demo grid changes.
  s=s.replaceAll(/([+-])3\.5\b/g,(word,sign,offset,source)=>{
    const line=source.slice(source.lastIndexOf('\n',offset)+1,source.indexOf('\n',offset));
    if(line.includes('rim.points')||line.includes('rim.outer')||line.includes('seed=x*73+y*19'))return word;
    if(line.includes('points.push({x:a.getX'))return sign+'fieldMid(i)';
    if(line.includes('return v?projected')||line.includes('function projected(x,y,z'))return sign+'fieldMid(last)';
    return /(?:\b(?:p|g|q|h)\.(?:wx|wy|x|y|z|position)|\bnew T.Vector3\(x-|\b[WX]=x-|\bp.push\(u-|\be\.plane\(x|\bwx=x-)/.test(line)?sign+'fieldMid(e)':word;
  });
  s=s.replaceAll('(4+COAST_HULL_GAP-', '(fieldSpan(e)/2+COAST_HULL_GAP-')
    .replaceAll(/(\.map\([vq]=>[vq]\.[xz]\*(?:ax|az|sign)\)\))-4/g,'$1-fieldSpan(e)/2');
  // The model matrix includes the exact X/Z terrain stretch and no y scale.
  // The floor stencil and its numerals use the final world-space fragment.
  put('workTiles:{value:Array.from({length:4}', 'workTiles:{value:Array.from({length:6}');
  put('uniform vec4 workTiles[4];','uniform vec4 workTiles[6];');
  put('for(int k=0;k<4;k++){\n              if(all(equal(cell,workTiles[k].xy)))','for(int k=0;k<6;k++){\n              if(all(equal(cell,workTiles[k].xy)))');
  put('while(n<4)marks.workTiles.value','while(n<6)marks.workTiles.value');
  put('workGrid=position.xz+vec2(3.5)-position.y*workProjection;',
      "workGrid=(modelMatrix*vec4(position,1.)).xz+vec2('+((i.boardSize-1)/2)+')-position.y*workProjection;");
  put("material.customProgramCacheKey=()=> 'corium-mine-floor-v2';","material.customProgramCacheKey=()=> 'corium-mine-floor-v2-'+i.boardSize;");
  put('          return min(cap,min(strokeDistance(p,tr,br),strokeDistance(p,vec2(-0.054,0.0),vec2(0.106,0.0))));',`          if(n<3.5)return min(cap,min(strokeDistance(p,tr,br),strokeDistance(p,vec2(-0.054,0.0),vec2(0.106,0.0))));
          vec2 ml=vec2(-0.106,0.012),mr=vec2(0.106,0.012);
          if(n<4.5)return min(strokeDistance(p,tr,br),min(strokeDistance(p,tl,ml),strokeDistance(p,ml,mr)));
          return min(cap,min(strokeDistance(p,tl,ml),min(strokeDistance(p,ml,mr),strokeDistance(p,mr,br))));`);
  s=s.replace('Three stencilled numerals','Five stencilled numerals')
    .replace('vec3(0.91,0.81,1.0):vec3(1.0,0.96,1.0)','vec3(1.0,0.87,0.49):vec3(1.0,0.96,1.0)');
  put('if(i.stage===e.stage)return;',`if(i.stage===e.stage&&i.boardSize===fieldSpan(e))return;
    i.boardSize=fieldSpan(e);
    const artScale=e.master&&!e.preview?i.boardSize/8:1;
    i.ground.scale.set(artScale,1,artScale);`);
  s=s.replaceAll('wp=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=', 'wp=(modelMatrix*vec4(position,1.0)).xyz;wp.xz/=length(modelMatrix[0].xyz);gl_Position=');
  put('i.ground.add(g);i.coastDecor=g;', 'i.ground.add(g);i.coastDecor=g;g.scale.set(8/i.boardSize,1,8/i.boardSize);');
  put('for(let y=1;y<=6;y++)for(let x=1;x<=6;x++){','const atlas=q=>Math.floor((q+.5)*8/i.boardSize);\n    for(let y=1;y<i.boardSize-1;y++)for(let x=1;x<i.boardSize-1;x++){');
  put('const k=y*8+x,entry=coastPlan.presets[coastPlan.rows[y][x]];',
      'const k=y*i.boardSize+x,entry=coastPlan.presets[coastPlan.rows[atlas(y)][atlas(x)]];');
  put("const p=[];for(let k=0;k<=8;k++){const a=k-4;p.push(-4,0,a,4,0,a,a,0,-4,a,0,4)}",
      "const p=[],r=fieldSpan(e)/2;for(let k=0;k<=2*r;k++){const a=k-r;p.push(-r,0,a,r,0,a,a,0,-r,a,0,r)}");
  put("line.name='CORIUM logical 8x8 grid';", "line.name='CORIUM logical '+i.boardSize+'x'+i.boardSize+' grid';line.scale.set(8/i.boardSize,1,8/i.boardSize);");
  put('columns:8,rows:8,cells:64,','columns:i.boardSize,rows:i.boardSize,cells:i.boardSize**2,');
  put('cells:coastPlan.rows.flat().length,','cells:i.boardSize**2,sourceCells:coastPlan.rows.flat().length,');
  put('(x===u&&Math.abs(x)===4)||(z===v&&Math.abs(z)===4)','(x===u&&Math.abs(x)===i.boardSize/2)||(z===v&&Math.abs(z)===i.boardSize/2)');
  s=s.replaceAll('{x:0,y:0,n:8}','{x:0,y:0,n:fieldSpan(e)}')
    .replace('x+dx<8&&y+dz>=0&&y+dz<8','x+dx<fieldSpan(e)&&y+dz>=0&&y+dz<fieldSpan(e)')
    .replace('x+dx>7||y+dz<0||y+dz>7','x+dx>=fieldSpan(e)||y+dz<0||y+dz>=fieldSpan(e)')
    .replace('The 8x8 tactical datum','The tactical datum').replace('18 unique, perfectly','The shared, perfectly')
    .replace('Exact 18 datum segments remain','Exact datum segments remain');
  // Keep the small troops visible behind rock silhouettes at the normal
  // game pitch. Only the projected height changes; collision stays untouched.
  put('if(i.region)regional.animateProps(i.props,current,e,time);',`if(i.region)regional.animateProps(i.props,current,e,time);
    if(!e.preview&&i.boardSize===10){
      const a=(e.rotation||0)*Math.PI/2;
      const dx=(Math.cos(a)-Math.sin(a))/Math.SQRT2,dz=(Math.cos(a)+Math.sin(a))/Math.SQRT2;
      for(const prop of i.props.children){
        let k=1;
        const x=prop.position.x+4.5,y=prop.position.z+4.5;
        const attenuate=u=>{
          const vx=x-u.x,vz=y-u.y,gap=vx*dx+vz*dz;
          if(gap<.14||gap>1.66)return;
          const overlap=Math.abs(vx*dz-vz*dx);
          if(overlap<.61)k=Math.min(k,.57+.43*smooth((overlap-.21)/.4));
        };
        for(const t of current.troops)if(t.hp>0)attenuate(t);
        for(const u of current.captains)if(u.live)attenuate(u);
        prop.scale.y=k;
      }
    }`);
  return s;
}

function regional(s,one){
  const toLand=i=>'((ore?.['+i+']??0)-(i.boardSize-1)/2)*8/i.boardSize';
  return one(s,'u.deposits.value[j].set((ore?.[0]??0)-3.5,(ore?.[1]??0)-3.5,ore?power:0);',
    'u.deposits.value[j].set('+toLand(0)+','+toLand(1)+',ore?power:0);')
    .replace('uniform vec3 deposits[3]','uniform vec3 deposits[5]')
    .replace('for(int j=0;j<3;j++){\n        vec2 delta=land-deposits', 'for(int j=0;j<5;j++){\n        vec2 delta=land-deposits')
    .replace('u.deposits={value:Array.from({length:3}', 'u.deposits={value:Array.from({length:5}')
    .replace('for(let j=0;j<3;j++){\n        const ore=e.state', 'for(let j=0;j<5;j++){\n        const ore=e.state');
}
function scenery(s,one){
  return one(s,'const deposits=scene.mines||[];',`const deposits=scene.mines||[];
    const local=q=>(q-(i.boardSize-1)/2)*8/i.boardSize;`)
    .replace("key==='corium-mine-floor-v2'", "key.startsWith('corium-mine-floor-v2')")
    .replace('uniform vec4 mineral[3]','uniform vec4 mineral[5]')
    .replace('uniform vec4 coverRock[7]','uniform vec4 coverRock[16]')
    .replace('for(int j=0;j<3;++j){\n      vec2 d=p-mineral','for(int j=0;j<5;++j){\n      vec2 d=p-mineral')
    .replace('for(int j=0;j<7;++j){','for(int j=0;j<16;++j){')
    .replace('const minerals=Array.from({length:3}','const minerals=Array.from({length:5}')
    .replace('const cover=Array.from({length:7}','const cover=Array.from({length:16}')
    .replace('for(let j=0;j<3;j++){\n      const pos=deposits[j]', 'for(let j=0;j<5;j++){\n      const pos=deposits[j]')
    .replace('(pos?.[0]??0)-3.5,(pos?.[1]??0)-3.5','local(pos?.[0]??0),local(pos?.[1]??0)')
    .replace('pos[0]-3.5,pos[1]-3.5','local(pos[0]),local(pos[1])');
}
function weather(s,one){
  // Contact batches are emitted in logical world space; only static scenery
  // is authored against the smaller relief. Undo the inherited stretch here.
  s=one(s,'function batch(T,group,capacity,name,air){',`function batch(T,group,capacity,name,air,mid=3.5){`);
  s=one(s,'function createWeather(T,i,ground){','function createWeather(T,i,ground){\n  const mid=((i.boardSize??8)-1)/2;');
  s=one(s,"'Battle wear',false)","'Battle wear',false,mid)");
  return s.replace('let count=0;const col=new T.Color();','if(!air&&group.scale)mesh.scale.set(1/group.scale.x,1,1/group.scale.z);\n  let count=0;const col=new T.Color();')
    .replace('p.x<=7+margin&&p.y>=-margin&&p.y<=7+margin','p.x<=9+margin&&p.y>=-margin&&p.y<=9+margin')
    .replace(/([+-])3\.5\b/g,'$1mid')
    .replace('x=p.x+mid+cos(a)*d,y=p.z+mid+sin(a)*d;', 'x=p.x+((i.boardSize??8)-1)/2+cos(a)*d,y=p.z+((i.boardSize??8)-1)/2+sin(a)*d;')
    .replace('x>7.46||y>7.46','x>(i.boardSize??8)-.54||y>(i.boardSize??8)-.54')
    .replace('marginWeather(region,e.stage,t,w,fleck)','marginWeather(region,e.stage,t,w,(x,y,z,...args)=>fleck(x*i.boardSize/8,y,z*i.boardSize/8,...args))')
    .replace('noise(j+1)*7+q','noise(j+1)*2*mid+q').replace('noise(j+82)*7+q','noise(j+82)*2*mid+q');
}
function skillObjects(s,one){
  // The mark's top bit indicates its owner. Reserve seven bits for x + 10y.
  return one(s,'state.wallCells.has(z.y*8+z.x)','state.wallCells.has(z.y*(state.boardSize??8)+z.x)')
    .replace('m.x>7||m.y<0||m.y>7','m.x>=(scene.boardSize??8)||m.y<0||m.y>=(scene.boardSize??8)')
    .replace('m.side*64+m.y*8+m.x','m.side*128+m.y*10+m.x')
    .replace('marks.has(key^64)','marks.has(key^128)');
}
function actorEdges(s,one){
  return one(s,'x<=7&&y>=0&&y<=7','x<=(battle.boardSize??8)-1&&y>=0&&y<=(battle.boardSize??8)-1')
    .replace('const cell=c.y*8+c.x','const cell=c.y*10+c.x')
    .replace('const wind=breeze(Math.max(0,now-lag),x-3.5,y-3.5);','const mid=((battle.boardSize??8)-1)/2,wind=breeze(Math.max(0,now-lag),x-mid,y-mid);');
}
export async function installMapView(patch,one){
  for(const [path,fn] of [
    ['territos/v16/world.js',world],
    ['territos/v17/three-renderer.js',renderer],
    ['assets/three/region-art.mjs',regional],
    ['assets/three/region-scenery.js',scenery],
    ['assets/three/field-weather.js',weather],
    ['assets/three/skill-objects.js',skillObjects],
    ['assets/three/field-strain.js',actorEdges],
    ['assets/three/field-alert.js',actorEdges],
    ['assets/three/field-finish.js',s=>s.replace('paint.point(3.5,3.5,.54)','paint.point(paint.mid??3.5,paint.mid??3.5,.54)')],
    ['assets/three/life-motion.js',s=>s.replace('h.x<=7&&h.y>=0&&h.y<=7','h.x<=(battle.boardSize??8)-1&&h.y>=0&&h.y<=(battle.boardSize??8)-1')],
    ['assets/three/crew-motion.js',s=>s
      .replace('from=u.ix+8*u.iy,to=u.x+8*u.y','from=u.ix+10*u.iy,to=u.x+10*u.y')
      .replace('Math.min(from,to)*64+Math.max(from,to)','Math.min(from,to)*100+Math.max(from,to)')
      .replace('const dx=hit.x-3.5-p.x,dz=hit.y-3.5-p.z','const mid=((battle.boardSize??8)-1)/2,dx=hit.x-mid-p.x,dz=hit.y-mid-p.z')],
    ['assets/three/battle-life.js',s=>s
      .replace('function secondary(id,p,now,yaw){','function secondary(id,p,now,yaw,mid=3.5){')
      .replace('breeze(now,p.x-3.5,p.y-3.5)','breeze(now,p.x-mid,p.y-mid)')],
    ['assets/three/elite-glb-loader-v1.js',s=>s.replace('secondary(u.id,p,time,row.g.rotation.y)','secondary(u.id,p,time,row.g.rotation.y,((battle?.boardSize??8)-1)/2)')]
  ]) await patch(path,s=>fn(s,one));
}
