// Same camera, bust and lighting as the approved model identity render.
// Capturing before a token is pressed keeps the original colour and alpha.
globalThis.captureRelief=async id=>{
  const {portrait,sha256}=await window.capture(id);
  const image=new Image();
  image.src='data:image/png;base64,'+portrait;
  await image.decode();
  const canvas=document.createElement('canvas'),side=320;
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  // Keep the same projected scale as the original lens except where a
  // pauldron or weapon would run into the frame. Leave antlers and plumes
  // enough room to sit above the rim when the player tilts the medallion.
  const work=document.createElement('canvas');
  work.width=work.height=image.width;
  const scan=work.getContext('2d');
  scan.drawImage(image,0,0);
  const pixels=scan.getImageData(0,0,image.width,image.height).data;
  const base=image.width/1.5,margin=8;
  let x0=image.width,x1=0,y0=image.height;
  for(let y=0;y<Math.min(image.height,y0+base);y++)for(let x=0;x<image.width;x++){
    if(pixels[(y*image.width+x)*4+3]<128)continue;
    y0=Math.min(y0,y);x0=Math.min(x0,x);x1=Math.max(x1,x);
  }
  const size=Math.max(base,x1-x0+margin*2);
  const sx=Math.min(x0-margin,Math.max(x1+margin-size,(image.width-size)/2));
  const sy=Math.min(y0-11,image.height-size);
  ctx.drawImage(image,sx,sy,size,size,0,0,side,side);
  const url=canvas.toDataURL('image/webp',.95);
  const decoded=new Image();
  decoded.src=url;
  await decoded.decode();
  if(decoded.naturalWidth!==side||decoded.naturalHeight!==side)throw Error('Invalid dimensions '+id);
  ctx.clearRect(0,0,side,side);
  ctx.drawImage(decoded,0,0);
  const samples=ctx.getImageData(0,0,side,side).data;
  let count=0,top=side,left=side,right=0,bottom=0;
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    if(samples[(y*side+x)*4+3]<128)continue;
    count++;
    top=Math.min(y,top);left=Math.min(x,left);
    right=Math.max(x,right);bottom=Math.max(y,bottom);
  }
  const coverage=count/(side*side);
  if(coverage<.04||coverage>.99||top<2)throw Error('Empty, opaque or clipped relief '+id);
  return {source:sha256,coverage,top,left,right,bottom,webp:url.split(',')[1]};
};

// Decoding the encoded layers catches unsupported WebP/alpha and blank
// results before they reach the player. Check every alpha value against the common face.
globalThis.captureLayers=async id=>{
  const files=await globalThis.mintToken(id);
  const canvas=document.createElement('canvas'),side=448;
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const sources=new Map();
  for(const [name,payload] of Object.entries(files)){
    const src=name.endsWith('-back.webp')?({U:'union',B:'black_comet',A:'astra',M:'monarch'})[id[0]]+'-back':id;
    if(!sources.has(src)){
      const original=new Image();
      original.src='territos/v17/tokens/'+src+'.webp';
      await original.decode();
      ctx.clearRect(0,0,side,side);
      ctx.drawImage(original,0,0);
      sources.set(src,ctx.getImageData(0,0,side,side).data);
    }
    const common=sources.get(src);
    const layer=new Image();
    layer.src='data:image/webp;base64,'+payload;
    await layer.decode();
    if(layer.naturalWidth!==side||layer.naturalHeight!==side)throw Error('Layer dimensions '+name);
    ctx.clearRect(0,0,side,side);
    ctx.drawImage(layer,0,0);
    const bytes=ctx.getImageData(0,0,side,side).data;
    let empty=false,paint=false;
    for(let i=3;i<bytes.length;i+=4){
      if(bytes[i]!==common[i])throw Error('Silhouette changed '+name+' at '+i);
      if(!bytes[i])empty=true;
      else if(bytes[i]>=128)paint=true;
    }
    if(id.startsWith('B')){
      // Check enamel at the middle of each recess, after WebP compression.
      for(const [x,y] of [[224,379],[88,129],[359,129]]){
        let original=0,preserved=0;
        for(let j=y-15;j<=y+15;j++)for(let k=x-15;k<=x+15;k++){
          const at=4*(j*side+k);
          if(common[at]>100&&common[at]>2.4*common[at+1]&&common[at]>2*common[at+2]){
            original++;
            if(bytes[at]>1.55*bytes[at+1]&&bytes[at]>1.45*bytes[at+2])preserved++;
          }
        }
        if(original>60&&preserved<original*.72)throw Error('Red enamel lost '+name);
      }
    }
    if(!empty||!paint)throw Error('Missing or opaque token layer '+name);
  }
  return files;
};
