// v1.200 BOLD PIXEL terrain materials. All transformations are presentation-only.
const BoldPixelTerrain=(()=>{
  const sectors=['quay','quarry','grove','core'];
  const tiles=96, nativeSize=224, surfaceSize=896;
  const variants=[[0,0],[19,37],[43,11],[61,73],[83,49]];
  const surfaces=new WeakMap(), skins=new WeakMap();
  function canvas(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    // The existing texture contract accepts image-shaped CanvasImageSource objects.
    Object.defineProperties(c,{naturalWidth:{get:()=>c.width},naturalHeight:{get:()=>c.height},complete:{value:true}});
    return c;
  }
  const ready=im=>!!im?.complete&&im.naturalWidth>0;
  function surface(image,stage,id){
    if(!ready(image)||image.naturalWidth!==192||image.naturalHeight!==192)return null;
    const index=sectors.indexOf(id);if(index<0)return null;
    let cache=surfaces.get(image);if(!cache){cache=new Map();surfaces.set(image,cache)}
    const key=id+'/'+stage;if(cache.has(key))return cache.get(key);
    const tile=canvas(nativeSize,nativeSize),g=tile.getContext('2d');g.imageSmoothingEnabled=false;
    const [ox,oy]=variants[(stage-1)%5];
    const sx=index%2*tiles,sy=Math.floor(index/2)*tiles;
    // Sample the authored material in world UV space, with mirrored seams and an operation-specific offset.
    for(let y=-1;y<4;y++)for(let x=-1;x<4;x++){
      const px=x*tiles-ox,py=y*tiles-oy,flipX=(x&1)!==0,flipY=(y&1)!==0;
      g.save();g.translate(px+(flipX?tiles:0),py+(flipY?tiles:0));g.scale(flipX?-1:1,flipY?-1:1);
      g.drawImage(image,sx,sy,tiles,tiles,0,0,tiles,tiles);g.restore();
    }
    const result=canvas(surfaceSize,surfaceSize),out=result.getContext('2d');out.imageSmoothingEnabled=false;
    out.drawImage(tile,0,0,surfaceSize,surfaceSize);
    // Match the existing three-operation residency limit, not twenty full-size textures.
    if(cache.size>=3)cache.delete(cache.keys().next().value);cache.set(key,result);
    return result;
  }
  const horizon={
    quay:['#052d3b','#073b49','#0b4b58','#125e69','#1b7880','#4fa5a5'],
    quarry:['#241e28','#38272c','#4d3334','#68423b','#875344','#a36a50'],
    grove:['#102b2b','#193b35','#284b3c','#3d6044','#58764d','#83915b'],
    core:['#18182b','#24223a','#343047','#48405a','#62506e','#80638e']
  };
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const clamp=x=>Math.max(0,Math.min(255,x));
  function skin(image,kind,id){
    if(!ready(image))return image;
    if(skins.has(image))return skins.get(image);
    const w=image.naturalWidth,h=image.naturalHeight;
    // Preserve all atlas frame boundaries and transparent sprite anchors.
    const factor=4,small=canvas(Math.max(1,Math.round(w/factor)),Math.max(1,Math.round(h/factor)));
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
    skins.set(image,result);return result;
  }
  return {surface,skin};
})();
