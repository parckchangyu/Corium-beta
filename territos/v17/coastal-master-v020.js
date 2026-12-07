// V021 HD coastal master: true 2240x1600 scenery and 288px prop renders. Presentation only.
// V022: select one of 16 actual Blender views, never switch to legacy art during carrier travel.
globalThis.CoriumCoastalMaster=(()=>{
  const ROOT='./territos/v17/terrain/coastal-master-v020/';
  // The BETA-only entry script defaults to master art. Preserve an explicit
  // comparison/fallback URL (?coastalMaster=0) and existing preview links.
  const requested=typeof location!=='undefined'&&new URLSearchParams(location.search).get('coastalMaster')!=='0';
  const mod=(x,n)=>(x%n+n)%n,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const tag=i=>String(i).padStart(2,'0'),TAU=Math.PI*2;
  let data=null,loadState=requested?'loading':'disabled',failure='',images={},stats={frames:0,waterFrame:-1,windFrame:-1,heading:null,props:0,propCells:[],activeView:null,heldFrames:0,transitFrames:0};
  function fixedHeading(rotation){
    const n=Math.round(rotation);return Number.isFinite(rotation)&&Math.abs(rotation-n)<1e-6?mod(n,4):null;
  }
  function heightAt(heights,x,y){
    // Same continuous field as the v013 Blender surface, centered at
    // integer gameplay coordinates; outer rows/columns share the datum.
    if(x<=0||y<=0||x>=7||y>=7)return 0;
    const i=Math.floor(x),j=Math.floor(y),u=smooth((x-i-.15)/.70),v=smooth((y-j-.15)/.70);
    return (heights[j][i]*(1-u)+heights[j][i+1]*u)*(1-v)+(heights[j+1][i]*(1-u)+heights[j+1][i+1]*u)*v;
  }
  function surfaceFor(heights){
    const all=heights.flat();
    return Object.freeze({base:0,min:Math.min(...all),max:Math.max(...all),terraceRange:Math.max(...all)-Math.min(...all),
      divisions:12,step:1/12,edges:Object.freeze([]),levels:Object.freeze([...new Set(all)].sort((a,b)=>b-a)),
      height:(x,y)=>heightAt(heights,x,y),standingHeight:(x,y)=>heightAt(heights,x,y),
      tileHeight:(x,y)=>heights[Math.round(y)]?.[Math.round(x)]??0,
      light:(x,y)=>clamp((heightAt(heights,x+.1,y)-heightAt(heights,x-.1,y)+heightAt(heights,x,y+.1)-heightAt(heights,x,y-.1))/5,-1,1)});
  }
  function regularGrid(plane,unproject){
    // One plane, one inverse, no raised or distorted cell polygons.
    const tileOutline=(x,y)=>[[x-.5,y-.5],[x+.5,y-.5],[x+.5,y+.5],[x-.5,y+.5]].map(([a,b])=>plane(a,b));
    const pick=(sx,sy)=>{const q=unproject(sx,sy),x=Math.floor(q.x+.5),y=Math.floor(q.y+.5);
      return x>=0&&x<8&&y>=0&&y<8?{x,y}:{x:-1,y:-1}};
    return Object.freeze({point:plane,tileOutline,segments:(x,y)=>{const p=tileOutline(x,y);return p.map((a,i)=>[a,p[(i+1)%4]])},pick});
  }
  let surface=null;
  const readyHeadings=new Set(),headingLoads=new Map(),failedHeadings=new Set(),lastUse=new Map();
  const sharedNames=['props','glow','waves'];let touch=0;
  const nearestView=rotation=>mod(Math.round(rotation*4),16);
  const viewRotation=index=>index/4;
  const headingNames=index=>index%4===0?['land'+index/4,'waterBase'+index/4,'wind'+index/4]:['orbitLand'+index,'orbitWater'+index];
  const byteSize=name=>{const v=data?.images?.[name];return v?v.width*v.height*4:0};
  const residentBytes=()=>Object.keys(images).reduce((n,name)=>n+byteSize(name),0);
  const MAX_RESIDENT=72*1024*1024;
  const isTransit=(scene,time,reduced)=>!reduced&&scene?.voyages?.some(leg=>leg&&time-leg.at>=0&&time-leg.at<1.2);
  function trimHeadings(keep){
    for(const index of [...readyHeadings].sort((a,b)=>(lastUse.get(a)||0)-(lastUse.get(b)||0))){
      if(readyHeadings.size<=3&&residentBytes()<=MAX_RESIDENT)break;
      if(index===keep||index===stats.activeView)continue;
      readyHeadings.delete(index);lastUse.delete(index);
      for(const name of headingNames(index))delete images[name];
    }
  }
  function validate(m){
    if(m.schema!==1||m.grid?.[0]!==8||m.grid?.[1]!==8||m.heights?.length!==8||
       m.heights.some(row=>row.length!==8||row.some(z=>!Number.isFinite(z)||Math.abs(z)>12))||
       m.views?.length!==4||m.props?.heading_count!==8||m.water?.frames!==24||m.wind?.frames!==12||
       m.qualityRevision!=='tiles-v022'||m.orbitCount!==16||m.orbitViews?.length!==12||m.landDensity!==2||m.renderSize?.[0]!==2240||m.renderSize?.[1]!==1600||
       m.props?.native_scale!==.5||m.water?.frameSize!==256||m.maxActiveTextureBytes>48*1024*1024||
       !Array.from({length:4},(_,i)=>m.images['land'+i]).every(v=>v?.width===2240&&v?.height===1600)||
       !m.views.every(v=>v.windFrames.every(p=>Array.isArray(p)&&p.length>0&&p.length<450))||
       !m.orbitViews.every(v=>Number.isInteger(v.index)&&v.index%4!==0&&v.index>0&&v.index<16&&m.images['orbitLand'+v.index]?.width===1680&&m.images['orbitLand'+v.index]?.height===1200&&m.images['orbitWater'+v.index]?.width===840&&m.images['orbitWater'+v.index]?.height===600)||
       new Set(m.orbitViews.map(v=>v.index)).size!==12||
       !m.views.every((v,i)=>v.turn===i&&v.windFrames.length===12&&v.carrierAnchors.length===4))throw Error('Invalid coastal master package');
    return m;
  }
  function loadImage(name){
    if(images[name])return Promise.resolve(images[name]);
    const dim=data.images[name];
    if(!dim||!Number.isInteger(dim.width)||!Number.isInteger(dim.height)||dim.width>4096||dim.height>4096)throw Error('HD texture dimensions '+name);
    return new Promise((resolve,reject)=>{
      const im=new Image();im.decoding='async';im.coriumStaticSprite=true;
      im.coriumSpriteKind=name==='props'?'prop':name==='glow'?'vfx':name.startsWith('wind')?'coastal-wind':name.startsWith('water')||name==='waves'?'coastal-water':'coastal-land';
      im.onload=()=>{if(im.naturalWidth!==dim.width||im.naturalHeight!==dim.height)reject(Error('Dimension mismatch '+name));else resolve(im)};
      im.onerror=()=>reject(Error('Missing HD coastal texture '+name));
      im.src=ROOT+dim.file+'?sha='+dim.sha256.slice(0,16);
    });
  }
  function ensureView(index){
    if(!requested||!data||!Number.isInteger(index)||index<0||index>15)return Promise.resolve(false);
    if(readyHeadings.has(index)){lastUse.set(index,++touch);return Promise.resolve(true)}
    if(failedHeadings.has(index))return Promise.resolve(false);
    if(headingLoads.has(index))return headingLoads.get(index);
    if(headingLoads.size>=2)return Promise.resolve(false);
    const names=headingNames(index);
    const loading=Promise.all(names.map(loadImage)).then(ims=>{
      names.forEach((name,i)=>{images[name]=ims[i]});readyHeadings.add(index);lastUse.set(index,++touch);
      trimHeadings(index);return true;
    }).catch(error=>{
      failedHeadings.add(index);failure=String(error?.message||error);
      console.warn('[CORIUM master HD]',failure);return false;
    }).finally(()=>headingLoads.delete(index));
    headingLoads.set(index,loading);return loading;
  }
  // Preserve the original public quarter-heading helper used by existing QA.
  const ensureHeading=turn=>Number.isInteger(turn)&&turn>=0&&turn<4?ensureView(turn*4):Promise.resolve(false);
  function preload(){
    if(!requested)return Promise.resolve(false);
    return fetch(ROOT+'runtime.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('coastal runtime missing');return r.json()}).then(async m=>{
      data=validate(m);surface=surfaceFor(data.heights);
      const shared=await Promise.all(sharedNames.map(loadImage));sharedNames.forEach((name,i)=>images[name]=shared[i]);
      if(!await ensureView(0))throw Error('Initial HD view unavailable');
      loadState='ready';return true;
    }).catch(error=>{failure=String(error?.message||error);loadState='failed';images={};data=null;surface=null;readyHeadings.clear();console.warn('[CORIUM master HD]',failure);return false});
  }
  if(requested)preload();
  function resolveRotation(stage,rotation,scene,time,reduced,showcase=false){
    if(loadState!=='ready'||stage!==1||showcase)return rotation;
    const index=nearestView(rotation);
    const leg=scene?.voyages?.[0],travelling=!!(leg&&!reduced&&time-leg.at>=0&&time-leg.at<1.2);
    // Prefetch the first intermediate and destination of a queued own
    // carrier order during COMMAND. During ACTION, read ahead one view.
    const order=!travelling&&scene?.events?.find(e=>e.type==='carrier'&&e.side===0&&Number.isInteger(e.site));
    if(!readyHeadings.has(index))ensureView(index);
    if(travelling&&readyHeadings.has(index)){
      const target=nearestView(-scene.site[0]),next=mod(index-Math.sign(leg.delta),16);
      if(index!==target)ensureView(next);
    }else if(order&&Number.isInteger(scene.site?.[0])){
      const from=scene.site[0],delta=mod(order.site-from+2,4)-2;
      if(delta!==0){ensureView(mod(nearestView(-from)-Math.sign(delta),16));ensureView(nearestView(-order.site))}
    }
    if(readyHeadings.has(index)){lastUse.set(index,++touch);return viewRotation(index)}
    // A slow fetch or missing orbit image may delay the visual turn, but
    // it must NEVER switch the stage back to the old renderer/coordinates.
    const hold=readyHeadings.has(stats.activeView)?stats.activeView:[...readyHeadings][0];
    if(hold!==undefined){stats.heldFrames++;return viewRotation(hold)}
    return rotation;
  }
  function modeFor(stage,rotation,scene,time,reduced,showcase=false){
    return loadState==='ready'&&stage===1&&!showcase&&Math.abs(rotation*4-Math.round(rotation*4))<1e-6&&readyHeadings.has(nearestView(rotation));
  }
  function state(){return {requested,status:loadState,failure,activeFrames:stats.frames,heading:stats.heading,
    waterFrame:stats.waterFrame,windFrame:stats.windFrame,propDraws:stats.props,propCells:stats.propCells.slice(),gridCells:64,assetBytes:data?.compressedBytes||0,
    qualityRevision:data?.qualityRevision||null,landSize:data?.renderSize||null,propRenderSize:data?.props?.source_frame_size||null,loadedHeadings:[...readyHeadings],maxActiveTextureBytes:data?.maxActiveTextureBytes||0,orbitCount:data?.orbitCount||0,activeView:stats.activeView,heldFrames:stats.heldFrames,transitFrames:stats.transitFrames,residentTextureBytes:residentBytes(),scope:'16 actual view headings; keep HD art during transit, other stages unchanged'}}
  function phase(time,period,count,reduced){return reduced?0:mod(Math.floor((Number.isFinite(time)?time:0)*1000/period*count),count)}
  function view(e){const index=nearestView(e.rotation);return index%4===0?{...data.views[index/4],index,land:'land'+index/4,water:'waterBase'+index/4,wind:'wind'+index/4}:{index,turn:index/4,land:'orbitLand'+index,water:'orbitWater'+index,wind:null}}
  function anchor(e){return e.plane(3.5,3.5)}
  function imageAt(g,im,e){
    const p=anchor(e),s=e.scale;
    g.drawImage(im,p.x-560*s,p.y-400*s,1120*s,800*s);
  }
  function hdRect(rect,offset,density,origin,scale){
    const [rx,ry,rw,rh]=rect,[x,y]=offset,d=1/density;
    return [rx,ry,rw,rh,origin.x+(x*d-560)*scale,origin.y+(y*d-400)*scale,rw*d*scale,rh*d*scale];
  }
  function propRect(frame,nativeScale,point,scale){
    const [rx,ry,w,h]=frame.rect,[x,y]=frame.anchor,k=nativeScale*scale;
    return [rx,ry,w,h,point.x-x*k,point.y-y*k,w*k,h*k];
  }
  function worldAt(e,x,y,z=0){const p=e.plane(x+3.5,y+3.5);return {x:p.x,y:p.y-z*e.scale}}
  function drawBackground(g,w,h,time,e){
    if(!e.master)return false;
    const v=view(e),p=anchor(e),s=e.scale;
    g.save();g.imageSmoothingEnabled=false;g.fillStyle='#0b4156';g.fillRect(0,0,w,h);
    imageAt(g,images[v.water],e);
    const frame=phase(time,4000,24,e.reduced),T=data.water.frameSize,sx=frame%6*T,sy=Math.floor(frame/6)*T;
    // World-periodic water texture, projected by the same 42:23 affine
    // basis as the board. Bounds are finite even while pinching/panning.
    const angle=e.rotation*Math.PI/2,c=Math.cos(angle),sn=Math.sin(angle),z=data.water.zNative;
    const un=(xx,yy)=>{const a=(xx-p.x)/(42*s),b=(yy-p.y+z*s)/(23*s);return [(c+sn)*a/2+(c-sn)*b/2,(sn-c)*a/2+(c+sn)*b/2]};
    const corners=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>un(x,y));
    const lo=[0,1].map(i=>Math.floor(Math.min(...corners.map(q=>q[i]))/8));
    const hi=[0,1].map(i=>Math.floor(Math.max(...corners.map(q=>q[i]))/8));
    if((hi[0]-lo[0]+1)*(hi[1]-lo[1]+1)<=100){
      for(let j=lo[1];j<=hi[1];j++)for(let i=lo[0];i<=hi[0];i++){
        const a=worldAt(e,i*8,j*8,z),b=worldAt(e,(i+1)*8,j*8,z),q=worldAt(e,i*8,(j+1)*8,z);
        g.save();g.transform((b.x-a.x)/T,(b.y-a.y)/T,(q.x-a.x)/T,(q.y-a.y)/T,a.x,a.y);
        g.drawImage(images.waves,sx,sy,T,T,0,0,T,T);g.restore();
      }
    }
    // Three independently advancing wash and crest bands.
    const clock=e.reduced?0:mod(time/4,1);
    for(const [site,points] of Object.entries(data.foam)){
      for(const off of [0,.5]){
        const f=mod(clock+off,1),opacity=Math.sin(Math.PI*f);
        const pt=(t,d,extra=0)=>{const q=4+d+.38-.34*f+extra+.036*Math.sin(t*7+TAU*f)+.012*Math.sin(t*21-TAU*f);
          const xy=site==='A'?[-t,q]:site==='B'?[q,t]:site==='C'?[t,-q]:[-q,-t];return worldAt(e,...xy,z)};
        for(const [ink,width,alpha,extra] of [['104,195,188',3.4,.18,.035],['219,247,232',1.2,.72,0],['192,231,221',.64,.32,.075]]){
          g.strokeStyle='rgba('+ink+','+(alpha*opacity).toFixed(3)+')';g.lineWidth=Math.max(.45,width*s);
          g.beginPath();
          for(let j=0;j<points.length-1;j++){
            const [a,da]=points[j],[b,db]=points[j+1],n=Math.max(8,Math.ceil((b-a)*24));
            for(let k=0;k<n;k++){
              const u=k/n,v=(k+.90)/n,t=a+(b-a)*u;
              if(Math.sin(t*17+TAU*f)+.45*Math.sin(t*32-TAU*f)<-.58)continue;
              const A=pt(t,da+(db-da)*u,extra),B=pt(a+(b-a)*v,da+(db-da)*v,extra);
              g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);
            }
          }
          g.stroke();
        }
      }
    }
    g.restore();stats.waterFrame=frame;return true;
  }
  function drawBase(g,e){
    if(!e.master)return false;
    const v=view(e),p=anchor(e),s=e.scale;
    const phaseIndex=phase(e.time,4000,12,e.reduced),patches=v.wind?v.windFrames[phaseIndex]:[];
    g.save();g.imageSmoothingEnabled=false;
    imageAt(g,images[v.land],e);
    for(const f of patches)g.drawImage(images[v.wind],...hdRect(f.rect,f.offset,data.landDensity,p,s));
    g.restore();
    stats.frames++;stats.activeView=v.index;stats.heading=v.turn;stats.windFrame=phaseIndex;stats.props=0;stats.propCells=[];if(isTransit(e.state,e.time,e.reduced))stats.transitFrames++;lastUse.set(v.index,++touch);trimHeadings(v.index);return true;
  }
  function drawGrid(g,e){
    if(!e.master)return false;
    g.save();g.strokeStyle='rgba(40,46,30,.46)';g.lineWidth=Math.max(.65,.92*e.scale);g.beginPath();
    for(let k=0;k<=8;k++){
      const x=k-.5,a=e.gridPoint(x,-.5),b=e.gridPoint(x,7.5),c=e.gridPoint(-.5,x),d=e.gridPoint(7.5,x);
      g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.moveTo(c.x,c.y);g.lineTo(d.x,d.y);
    }
    g.stroke();g.restore();return true;
  }
  function frameFor(e,x,y,kind){
    const positions=kind==='mine'?e.state.mines:e.state.obstacles;
    const at=positions?.findIndex(p=>p[0]===x&&p[1]===y)??-1;
    const i=at>=0?at:mod(x*17+y*13,3);
    const key=kind+'-'+tag(i%3),f=data.props.assets[key]?.frames[mod(Math.round(e.rotation*2),8)];
    return {frame:f,index:i};
  }
  // RegionEnvironment records ALL starting obstacles as rocks, including
  // undamaged ordinary cover in the coastal region. Metadata presence alone
  // must not route those cells back to the legacy sprite atlas.
  // Keep the existing damage, falling-rock and resonance art for states
  // the independent coastal atlas does not contain.
  function usesMasterProp(kind,resonant=false,rock=null){
    if(!['mine','obstacle'].includes(kind)||resonant)return false;
    if(!rock)return true;
    return kind==='obstacle'&&rock.at==null&&rock.hitAt==null&&
      Number.isFinite(rock.hp)&&Number.isFinite(rock.maxHP)&&rock.maxHP>0&&rock.hp===rock.maxHP;
  }
  function drawProp(g,e,x,y,kind,time,resonant=false,rock=null){
    if(!e.master||!usesMasterProp(kind,resonant,rock))return false;
    const {frame:f,index}=frameFor(e,x,y,kind);if(!f)return false;
    const p=e.point(x,y),s=e.scale;
    g.save();g.imageSmoothingEnabled=false;
    if(kind==='mine'){
      const k=mod(phase(time,2000,8,e.reduced)+index*2,8);
      const glow=data.props.glow,[w,h]=glow.frame_size;
      g.drawImage(images.glow,...propRect({rect:[k*w,0,w,h],anchor:glow.anchor},glow.native_scale,p,s));
    }
    g.drawImage(images.props,...propRect(f,data.props.native_scale,p,s));
    if(kind==='mine'&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
      const f=mod(time/4+index*.31,1);g.globalAlpha=Math.sin(Math.PI*f)**2*.7;g.fillStyle='#ebc8ff';
      g.fillRect(p.x+Math.sin(TAU*f+index)*10*s,p.y-(26+22*f)*s,Math.max(.8,2*s),Math.max(.8,2*s));
    }
    g.restore();stats.props++;stats.propCells.push(kind+':'+x+','+y);return true;
  }
  function crown(e,x,y){
    if(!e.master)return null;
    const f=frameFor(e,x,y,'mine').frame;if(!f)return null;
    const p=e.point(x,y);return {x:p.x,y:p.y+f.crown_native_px*e.scale};
  }
  function nominalAnchor(site,rotation,datum=0){
    const a=site*Math.PI/2,sn=Math.sin(a),cs=Math.cos(a),r=5.15/(Math.abs(sn)**5+Math.abs(cs)**5)**.2;
    const u=r*sn,v=r*cs,t=rotation*Math.PI/2,c=Math.cos(t),s=Math.sin(t);
    return [42*(u*(c+s)+v*(s-c)),23*(u*(c-s)+v*(c+s))-datum-16];
  }
  function interpolatedAnchor(views,site,rotation,datum=0){
    const a=Math.floor(site),b=Math.floor(rotation),u=site-a,v=rotation-b;
    const p=nominalAnchor(site,rotation,datum);
    // Interpolate only the solved berth correction on top of the actual
    // rounded-square trajectory. Do not cut across the map at corners.
    for(const [i,wi] of [[a,1-u],[a+1,u]])for(const [j,wj] of [[b,1-v],[b+1,v]]){
      const q=views[mod(j,4)].carrierAnchors[mod(i,4)],n=nominalAnchor(i,j,datum),w=wi*wj;
      p[0]+=(q[0]-n[0])*w;p[1]+=(q[1]-n[1])*w;
    }
    return p;
  }
  function carrierAnchor(e,site,datum=0){
    if(!e.master||!Number.isFinite(site))return null;
    const q=interpolatedAnchor(data.views,site,e.rotation,datum),p=anchor(e);
    return {x:p.x+q[0]*e.scale,y:p.y+q[1]*e.scale};
  }
  return Object.freeze({requested,modeFor,resolveRotation,state,ensureHeading,ensureView,nearestView,viewRotation,interpolatedAnchor,hdRect,propRect,fixedHeading,heightAt,surfaceFor,regularGrid,usesMasterProp,surface:()=>surface,drawBackground,drawBase,drawGrid,drawProp,crown,carrierAnchor});
})();
