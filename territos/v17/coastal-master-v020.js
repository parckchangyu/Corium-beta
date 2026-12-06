// v020 coastal master: default Stage 1 art in BETA (v1.238). Presentation only.
// Fixed-heading art is deliberately never stretched to a fractional camera heading.
globalThis.CoriumCoastalMaster=(()=>{
  const ROOT='./territos/v17/terrain/coastal-master-v020/';
  // The BETA-only entry script defaults to master art. Preserve an explicit
  // comparison/fallback URL (?coastalMaster=0) and existing preview links.
  const requested=typeof location!=='undefined'&&new URLSearchParams(location.search).get('coastalMaster')!=='0';
  const mod=(x,n)=>(x%n+n)%n,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const tag=i=>String(i).padStart(2,'0'),TAU=Math.PI*2;
  let data=null,loadState=requested?'loading':'disabled',failure='',images={},stats={frames:0,waterFrame:-1,windFrame:-1,heading:null,props:0,propCells:[]};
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
  function validate(m){
    if(m.schema!==1||m.grid?.[0]!==8||m.grid?.[1]!==8||m.heights?.length!==8||
       m.heights.some(row=>row.length!==8||row.some(z=>!Number.isFinite(z)||Math.abs(z)>12))||
       m.views?.length!==4||m.props?.heading_count!==8||m.water?.frames!==24||m.wind?.frames!==12||
       !m.views.every((v,i)=>v.turn===i&&v.windFrames.length===12&&v.carrierAnchors.length===4))throw Error('Invalid coastal master package');
    return m;
  }
  function preload(){
    if(!requested)return Promise.resolve(false);
    return fetch(ROOT+'runtime.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('coastal runtime missing');return r.json()}).then(async m=>{
      m=validate(m);const rows=Object.entries(m.images);
      await Promise.all(rows.map(([name,dim])=>new Promise((resolve,reject)=>{
        const im=new Image();im.decoding='async';im.coriumStaticSprite=true;
        im.coriumSpriteKind=name==='props'?'prop':name==='glow'?'vfx':name.startsWith('wind')?'coastal-wind':name.startsWith('water')?'coastal-water':'coastal-land';
        im.onload=()=>{if(im.naturalWidth!==dim.width||im.naturalHeight!==dim.height)reject(Error('Dimension mismatch '+name));else{images[name]=im;resolve()}};
        im.onerror=()=>reject(Error('Missing coastal texture '+name));im.src=ROOT+dim.file;
      })));
      data=m;surface=surfaceFor(m.heights);loadState='ready';return true;
    }).catch(error=>{failure=String(error?.message||error);loadState='failed';images={};data=null;surface=null;console.warn('[CORIUM master preview]',failure);return false});
  }
  if(requested)preload();
  function modeFor(stage,rotation,scene,time,reduced,showcase=false){
    if(loadState!=='ready'||stage!==1||showcase||fixedHeading(rotation)===null)return false;
    // Preserve the existing continuous orbit/flight renderer until the
    // next milestone; no snapping of gameplay or camera rotation.
    if(!reduced&&scene?.voyages?.some(leg=>leg&&time-leg.at>=0&&time-leg.at<1.2))return false;
    return true;
  }
  function state(){return {requested,status:loadState,failure,activeFrames:stats.frames,heading:stats.heading,
    waterFrame:stats.waterFrame,windFrame:stats.windFrame,propDraws:stats.props,propCells:stats.propCells.slice(),gridCells:64,assetBytes:data?.compressedBytes||0,
    scope:'stage 1 default BETA art at fixed headings; existing renderer in transit and other stages'}}
  function phase(time,period,count,reduced){return reduced?0:mod(Math.floor((Number.isFinite(time)?time:0)*1000/period*count),count)}
  function view(e){return data.views[fixedHeading(e.rotation)]}
  function anchor(e){return e.plane(3.5,3.5)}
  function imageAt(g,im,e,x=0,y=0,w=560,h=400){
    const p=anchor(e),s=e.scale;g.drawImage(im,p.x+(2*x-560)*s,p.y+(2*y-400)*s,2*w*s,2*h*s);
  }
  function worldAt(e,x,y,z=0){const p=e.plane(x+3.5,y+3.5);return {x:p.x,y:p.y-z*e.scale}}
  function drawBackground(g,w,h,time,e){
    if(!e.master)return false;
    const v=view(e),turn=v.turn,p=anchor(e),s=e.scale;
    g.save();g.imageSmoothingEnabled=false;g.fillStyle='#0b4156';g.fillRect(0,0,w,h);
    imageAt(g,images['waterBase'+turn],e);
    const frame=phase(time,4000,24,e.reduced),sx=frame%6*192,sy=Math.floor(frame/6)*192;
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
        g.save();g.transform((b.x-a.x)/192,(b.y-a.y)/192,(q.x-a.x)/192,(q.y-a.y)/192,a.x,a.y);
        g.drawImage(images.waves,sx,sy,192,192,0,0,192,192);g.restore();
      }
    }
    // Independent broken surf strips, measured beach segments only.
    const clock=e.reduced?0:mod(time/4,1);
    for(const [site,points] of Object.entries(data.foam)){
      for(const off of [0,.5]){
        const f=mod(clock+off,1),opacity=(.14+.54*Math.sin(Math.PI*f));
        g.strokeStyle='rgba(199,235,221,'+opacity.toFixed(3)+')';g.lineWidth=Math.max(.65,1.35*s);
        const pt=(t,d)=>{const q=4+d+.45-.41*f+.025*Math.sin(t*8+TAU*f);
          const xy=site==='A'?[-t,q]:site==='B'?[q,t]:site==='C'?[t,-q]:[-q,-t];
          return worldAt(e,...xy,z)};
        g.beginPath();
        for(let j=0;j<points.length-1;j++){
          const [a,da]=points[j],[b,db]=points[j+1];
          const n=8;
          for(let k=0;k<n;k++){
            const u=k/n,v=(k+.62)/n;if(Math.sin((a+(b-a)*u)*17+TAU*f)<-.45)continue;
            const A=pt(a+(b-a)*u,da+(db-da)*u),B=pt(a+(b-a)*v,da+(db-da)*v);
            g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);
          }
        }
        g.stroke();
      }
    }
    g.restore();stats.waterFrame=frame;return true;
  }
  function drawBase(g,e){
    if(!e.master)return false;
    const v=view(e),turn=v.turn,p=anchor(e),s=e.scale;
    const phaseIndex=phase(e.time,4000,12,e.reduced),f=v.windFrames[phaseIndex],[rx,ry,rw,rh]=f.rect,[x,y]=f.offset;
    g.save();g.imageSmoothingEnabled=false;
    imageAt(g,images['land'+turn],e);
    g.drawImage(images['wind'+turn],rx,ry,rw,rh,p.x+(2*x-560)*s,p.y+(2*y-400)*s,2*rw*s,2*rh*s);
    g.restore();
    stats.frames++;stats.heading=turn;stats.windFrame=phaseIndex;stats.props=0;stats.propCells=[];return true;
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
    const key=kind+'-'+tag(i%3),f=data.props.assets[key]?.frames[fixedHeading(e.rotation)*2];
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
    const p=e.point(x,y),s=e.scale,[rx,ry,rw,rh]=f.rect;
    g.save();g.imageSmoothingEnabled=false;
    if(kind==='mine'){
      const k=mod(phase(time,2000,8,e.reduced)+index*2,8);
      g.drawImage(images.glow,k*72,0,72,72,p.x-72*s,p.y-100*s,144*s,144*s);
    }
    g.drawImage(images.props,rx,ry,rw,rh,p.x-72*s,p.y-100*s,144*s,144*s);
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
  function carrierAnchor(e,site){
    if(!e.master||!Number.isInteger(site))return null;
    const q=view(e).carrierAnchors[mod(site,4)],p=anchor(e);
    return {x:p.x+q[0]*e.scale,y:p.y+q[1]*e.scale};
  }
  return Object.freeze({requested,modeFor,state,fixedHeading,heightAt,surfaceFor,regularGrid,usesMasterProp,surface:()=>surface,drawBackground,drawBase,drawGrid,drawProp,crown,carrierAnchor});
})();
