// Isolated renderer for the next few camera headings. Inputs are immutable copies of the current map art.
const document={createElement:()=>new OffscreenCanvas(1,1)};
let current;
function sectorFor(){return {terrain:current.region}}
importScripts('./terrain/relief-data.js','./terrain-relief.js','./coastal-island.js?v=1.200&art=4','./terrain/bold-pixel.js?v=1.200&art=4','./district-art.js?v=1.200&art=4');
DistrictArt.ground=()=>current.images[1];
DistrictArt.relief=()=>current.images[2];
// The player surface helper uses its image loader closure. The worker already owns the decoded texture.
DistrictArt.surface=(g,project)=>{
  const a=project(-1.5,-1.5),b=project(8.5,-1.5),c=project(-1.5,8.5);
  g.save();g.imageSmoothingEnabled=false;g.transform((b.x-a.x)/640,(b.y-a.y)/640,(c.x-a.x)/640,(c.y-a.y)/640,a.x,a.y);
  g.drawImage(current.images[1],0,0,640,640);g.restore();
};
onmessage=({data})=>{
  if(data.images){
    current?.images.forEach(im=>im.close());
    current=data;
    for(const im of data.images)Object.defineProperty(im,'naturalWidth',{value:im.width});
    postMessage({token:data.token,ready:true});return;
  }
  if(data.token!==current?.token)return;
  const kit={edge:current.images[0]};
  const parts=Landform.orbitView(current.stage,kit,data.key/32,()=>new OffscreenCanvas(1,1));
  for(const part of parts)part.canvas=part.canvas.transferToImageBitmap();
  postMessage({...data,parts},parts.map(p=>p.canvas));
};
