// The art pass presses each approved GLB bust onto the same 224-dot die
// (render-identities.py and token-materials.js). Separate that relief only
// in the two large viewers. Cards and drag copies keep the original image.
;(()=>{
  if(typeof document==='undefined'||!document.addEventListener)return;
  const reduced=()=>document.documentElement.classList.contains('reduceFx')||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dies=new Map();
  const side=224;
  function surface(){
    const c=document.createElement('canvas');
    c.width=c.height=side;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingEnabled=false;
    return ctx;
  }
  function die(src,material){
    const url=new URL(material+'-back.webp',src);
    url.search=new URL(src).search;
    if(!dies.has(url.href)){
      const image=new Image();
      image.src=url.href;
      dies.set(url.href,image.decode().then(()=>{
        const ctx=surface();
        if(material!=='monarch'){ctx.translate(side,0);ctx.scale(-1,1)}
        ctx.drawImage(image,0,0,side,side);
        return {image,pixels:ctx.getImageData(0,0,side,side).data};
      }).catch(error=>{dies.delete(url.href);throw error}));
    }
    return dies.get(url.href);
  }
  function separate(img,pixels,material){
    const ctx=surface();
    ctx.drawImage(img,0,0,side,side);
    const face=ctx.getImageData(0,0,side,side),data=face.data;
    const mask=new Uint8Array(side*side);
    const lossless=material==='union'||material==='black_comet';
    for(let i=0,j=0;i<mask.length;i++,j+=4){
      if(!data[j+3])continue;
      const x=Math.abs(i%side-112),y=Math.floor(i/side);
      // Only compare inside the original casting. This keeps grain on
      // the shield and leaf from travelling with the raised figure.
      if(material==='monarch'&&(x>Math.min(68,68-(y-123)*.49)||y<41||y>176))continue;
      if(material==='astra'&&(x>Math.min(58,27+(y-35)*.65,62-(y-123)*.79)||y<34||y>167))continue;
      const delta=Math.abs(data[j]-pixels[j])+Math.abs(data[j+1]-pixels[j+1])+Math.abs(data[j+2]-pixels[j+2]);
      mask[i]=+(delta>(lossless?9:30));
    }
    // One-dot majority filter fills tiny holes of matching metal colour.
    let count=0;
    for(let i=0;i<mask.length;i++){
      if(i<=side||i>=mask.length-side-1){data[i*4+3]=0;continue}
      let hits=0;
      for(let j=i-side;j<=i+side;j+=side)hits+=mask[j-1]+mask[j]+mask[j+1];
      if(hits>=5||mask[i]&&hits>=2){
        if(material==='astra')data[i*4+3]*=Math.min(1,(167-Math.floor(i/side))/15);
        count++;
      }
      else data[i*4+3]=0;
    }
    if(count<300||count>21000)return null;
    ctx.putImageData(face,0,0);
    return ctx.canvas;
  }
  function inspect(art){
    const tilt=e=>{
      if(reduced())return;
      const b=art.getBoundingClientRect(),unit=n=>Math.max(-1,Math.min(1,n));
      const x=unit((e.clientX-b.left)*2/b.width-1),y=unit((e.clientY-b.top)*2/b.height-1);
      art.style.setProperty('--tilt-x',x);
      art.style.setProperty('--tilt-y',y);
      art.style.setProperty('--tilt','rotateY('+x*18+'deg) rotateX('+y*-12+'deg)');
      art.style.setProperty('--shine',(50-x*44)+'%');
      art.dataset.inspect='';
    };
    const rest=()=>{
      for(const key of ['--tilt-x','--tilt-y','--tilt','--shine'])art.style.removeProperty(key);
      delete art.dataset.inspect;
    };
    for(const event of ['pointermove','pointerdown'])art.addEventListener(event,tilt,{passive:true});
    for(const event of ['pointerleave','pointercancel','pointerup'])art.addEventListener(event,rest,{passive:true});
  }
  async function mount(img){
    const token=img.parentElement,material=token.dataset.material;
    const art=token.closest('.artifactArt');
    if(!art&&!token.closest('.vaultLens'))return;
    if(art)inspect(art);
    if(!(Number(token.dataset.coat)>=2)||reduced()||img.naturalWidth!==448)return;
    const src=img.src;
    const {image,pixels}=await die(src,material);
    if(!img.isConnected||img.src!==src||token.hasAttribute('data-relief'))return;
    const bust=separate(img,pixels,material);
    if(!bust)return;
    const slab=document.createElement('i');
    slab.className='tokenSlab';
    bust.className='tokenBust';
    bust.setAttribute('aria-hidden','true');
    slab.setAttribute('aria-hidden','true');
    token.style.setProperty('--die','url("'+image.src+'")');
    img.after(slab,bust);
    token.dataset.relief='';
  }
  // A capture listener also sees cached image loads in newly opened dialogs.
  // Unsupported canvas or a missing die leaves the original art untouched.
  document.addEventListener('load',e=>{
    if(e.target.matches?.('.tokenFront>img'))mount(e.target).catch(()=>{});
  },true);
})();
