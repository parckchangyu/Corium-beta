// v1.200 BOLD PIXEL terrain materials. All transformations are presentation-only.
const BoldPixelTerrain=(()=>{
  const sectors=['quay','quarry','grove','core'];
  const surfaceSize=896;
  const variants=[[0,0,1],[0,.17,.81],[.20,0,.79],[.03,.23,.75],[.23,.22,.76]];
  const surfaces=new WeakMap(), skins=new WeakMap(), coastalFloors=new WeakMap(), coastalEdges=new WeakMap(), inlandFloors=new WeakMap(), inlandEdges=new WeakMap(), objectAtlases=new WeakMap();
  function canvas(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    // The existing texture contract accepts image-shaped CanvasImageSource objects.
    Object.defineProperties(c,{naturalWidth:{get:()=>c.width},naturalHeight:{get:()=>c.height},complete:{value:true}});
    return c;
  }
  const ready=im=>!!im?.complete&&im.naturalWidth>0;
  const validAtlas=image=>ready(image)&&[192,384].includes(image.naturalWidth)&&image.naturalWidth===image.naturalHeight;
  function surface(image,stage,id,coastal=false){
    if(!validAtlas(image)||!Number.isInteger(stage)||stage<1||stage>20)return null;
    const index=coastal&&id==='quay'?0:sectors.indexOf(id);
    if(index<0||coastal&&id!=='quay')return null;
    let cache=surfaces.get(image);if(!cache){cache=new Map();surfaces.set(image,cache)}
    const key=id+'/'+stage+'/'+coastal;if(cache.has(key))return cache.get(key);
    const cell=image.naturalWidth/2,[ox,oy,extent]=variants[(stage-1)%5];
    const n=Math.floor(cell*extent),sx=index%2*cell+Math.floor(ox*cell),sy=Math.floor(index/2)*cell+Math.floor(oy*cell);
    // One continuous authored crop for each operation: no mirrored repetition or tile seams.
    const result=canvas(surfaceSize,surfaceSize),out=result.getContext('2d');out.imageSmoothingEnabled=false;
    out.drawImage(image,sx,sy,n,n,0,0,surfaceSize,surfaceSize);
    if(cache.size>=3)cache.delete(cache.keys().next().value);cache.set(key,result);
    return result;
  }
  function coastalFloor(image){
    if(!validAtlas(image))return null;
    if(coastalFloors.has(image))return coastalFloors.get(image);
    const n=image.naturalWidth/2,result=canvas(512,512),g=result.getContext('2d');
    g.imageSmoothingEnabled=false;g.drawImage(image,0,n,n,n,0,0,512,512);
    coastalFloors.set(image,result);return result;
  }
  function coastalEdge(image,original){
    if(!validAtlas(image)||!ready(original)||original.naturalWidth<512||original.naturalHeight<512)return null;
    const cached=coastalEdges.get(image);if(cached?.original===original)return cached.result;
    const n=image.naturalWidth/2,result=canvas(512,512),g=result.getContext('2d');
    g.imageSmoothingEnabled=false;
    // Existing renderer atlas contract: rock wall 0–255, dock 256–383, transparent rim props 384–511.
    g.drawImage(image,n,0,n,n,0,0,512,256);
    g.drawImage(image,n,n,n,n,0,256,512,128);
    g.drawImage(original,0,384,512,128,0,384,512,128);
    result.coriumAuthored=true;result.coriumStaticSprite=true;result.coriumSpriteKind='decoration';
    coastalEdges.set(image,{original,result});return result;
  }
  const inlandIndex=id=>['quarry','grove','core'].indexOf(id);
  const validInlandAtlas=image=>ready(image)&&[576,1152].includes(image.naturalWidth)&&image.naturalHeight===image.naturalWidth*2/3;
  function inlandFloor(image,id){
    const index=inlandIndex(id);if(index<0||!validInlandAtlas(image))return null;
    let cache=inlandFloors.get(image);if(!cache){cache=new Map();inlandFloors.set(image,cache)}
    if(cache.has(id))return cache.get(id);
    const n=image.naturalWidth/3,size=n===384?768:512,result=canvas(size,size),g=result.getContext('2d');
    g.imageSmoothingEnabled=false;g.drawImage(image,index*n,n,n,n,0,0,size,size);
    result.coriumScenic=true;cache.set(id,result);return result;
  }
  function inlandEdge(image,original,id){
    const index=inlandIndex(id);
    if(index<0||!validInlandAtlas(image)||!ready(original)||original.naturalWidth<512||original.naturalHeight<512)return null;
    let cache=inlandEdges.get(image);if(!cache){cache=new Map();inlandEdges.set(image,cache)}
    const cached=cache.get(id);if(cached?.original===original)return cached.result;
    const result=canvas(512,512),g=result.getContext('2d');
    g.imageSmoothingEnabled=false;
    // New authored wall, retaining dock and transparent rim-prop rows.
    const n=image.naturalWidth/3;g.drawImage(image,index*n,0,n,n,0,0,512,256);
    g.drawImage(original,0,256,512,256,0,256,512,256);
    result.coriumAuthored=true;result.coriumStaticSprite=true;result.coriumSpriteKind='decoration';cache.set(id,{original,result});return result;
  }
  const horizon={
    quay:['#052d3b','#073b49','#0b4b58','#125e69','#1b7880','#4fa5a5'],
    quarry:['#241e28','#38272c','#4d3334','#68423b','#875344','#a36a50'],
    grove:['#102b2b','#193b35','#284b3c','#3d6044','#58764d','#83915b'],
    core:['#18182b','#24223a','#343047','#48405a','#62506e','#80638e']
  };
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const clamp=x=>Math.max(0,Math.min(255,x));
  // Work on individual 128px sprite cells rather than downsampling an entire atlas.
  // The slot, damage row, sprite foot and occupied alpha silhouette remain stable.
  function spriteCells(image,out,sourceY,rows,destinationY=sourceY){
    const cell=128,res=64,tile=canvas(res,res),g=tile.getContext('2d',{willReadFrequently:true});
    const columns=Math.floor(image.naturalWidth/cell);
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const sx=col*cell,sy=sourceY+row*cell;
      g.clearRect(0,0,res,res);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium';
      g.drawImage(image,sx,sy,cell,cell,0,0,res,res);
      const data=g.getImageData(0,0,res,res),p=data.data,mask=new Uint8Array(res*res);
      for(let i=0;i<mask.length;i++)mask[i]=p[i*4+3]>=104?1:0;
      for(let y=0;y<res;y++)for(let x=0;x<res;x++){
        const i=y*res+x,k=i*4;
        if(!mask[i]){p[k]=p[k+1]=p[k+2]=p[k+3]=0;continue}
        const l=p[k]*.2126+p[k+1]*.7152+p[k+2]*.0722;
        const edge=(x>0&&!mask[i-1])||(x<res-1&&!mask[i+1])||(y>0&&!mask[i-res])||(y<res-1&&!mask[i+res]);
        const lit=y>0&&!mask[i-res];
        for(let c=0;c<3;c++){
          let value=(l+(p[k+c]-l)*1.16-128)*1.09+128;
          if(edge)value=value*(lit?.92:.74)+(c===2?7:2);
          p[k+c]=clamp(Math.round(value/12)*12);
        }
        p[k+3]=255;
      }
      g.putImageData(data,0,0);
      out.clearRect(sx,destinationY+row*cell,cell,cell);
      out.imageSmoothingEnabled=false;
      out.drawImage(tile,0,0,res,res,sx,destinationY+row*cell,cell,cell);
    }
  }
  function objectAtlas(image,id){
    if(!ready(image))return image;
    if(image.naturalWidth!==640||![128,256,384].includes(image.naturalHeight))return skin(image,'objects',id);
    if(objectAtlases.has(image))return objectAtlases.get(image);
    const result=canvas(image.naturalWidth,image.naturalHeight),out=result.getContext('2d');
    spriteCells(image,out,0,image.naturalHeight/128);
    result.coriumSpriteCells=true;objectAtlases.set(image,result);return result;
  }
  function skin(image,kind,id){
    if(!ready(image))return image;
    if(skins.has(image))return skins.get(image);
    const w=image.naturalWidth,h=image.naturalHeight;
    // Preserve all atlas frame boundaries and transparent sprite anchors.
    const factor=kind==='objects'?2:4,small=canvas(Math.max(1,Math.round(w/factor)),Math.max(1,Math.round(h/factor)));
    const g=small.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium';
    g.drawImage(image,0,0,small.width,small.height);
    const data=g.getImageData(0,0,small.width,small.height),p=data.data;
    const palette=horizon[id]?.map(rgb),bands=[15,30,48,68,95];
    for(let i=0;i<p.length;i+=4){
      if(!p[i+3])continue;
      const l=p[i]*.2126+p[i+1]*.7152+p[i+2]*.0722;
      if(kind==='floor'&&palette){
        let j=0;while(j<bands.length&&l>bands[j])j++;
        [p[i],p[i+1],p[i+2]]=palette[j];
      }else{
        // Keep the original material's hue, but remove photo-like fine texture and smooth tonal noise.
        for(let c=0;c<3;c++)p[i+c]=clamp(Math.round((l+(p[i+c]-l)*1.14-128)*1.05/16+8)*16);
      }
    }
    g.putImageData(data,0,0);
    const result=canvas(w,h),out=result.getContext('2d');out.imageSmoothingEnabled=false;out.drawImage(small,0,0,w,h);
    if(kind==='edge'&&w===512&&h===512){spriteCells(image,out,384,1);result.coriumStaticSprite=true;result.coriumSpriteKind='decoration'}
    skins.set(image,result);return result;
  }
  return {validAtlas,validInlandAtlas,surface,skin,coastalFloor,coastalEdge,inlandFloor,inlandEdge,objectAtlas};
})();
