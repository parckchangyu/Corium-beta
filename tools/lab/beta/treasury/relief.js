// Keep the original token visible until every plane of the same rank has
// decoded. The small hand view shares the assets, but never runs a tilt loop.
;(()=>{
  if(typeof document==='undefined'||!document.addEventListener)return;
  const reduced=()=>document.documentElement.classList.contains('reduceFx')||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const active=new WeakSet();
  const pending=new Map();
  function ready(src){
    if(!pending.has(src)){
      const image=new Image();
      image.src=src;
      const task=image.decode().then(()=>{
        if(image.naturalWidth!==448||image.naturalHeight!==448)throw Error('Incomplete token');
        return image;
      }).finally(()=>pending.delete(src));
      pending.set(src,task);
    }
    return pending.get(src);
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
    const token=img.parentElement;
    if(!token)return;
    const art=token.closest('.artifactArt');
    if(art&&!active.has(art)){active.add(art);inspect(art)}
    const r=Number(token.dataset.coat);
    if(!Number.isInteger(r)||r<1||r>6||token.hasAttribute('data-minted'))return;
    const src=img.src,id=token.dataset.reverse||new URL(src).pathname.match(/\/([UBAM]\d{2})\.webp$/)?.[1];
    if(!id)return;
    const url=file=>new URL('regalia/'+file+'.webp?v=1781',src).href;
    const die=id[0]+r;
    const planes=[['--die',die+'-die'],['--trim',die+'-trim']];
    if(!token.dataset.reverse)planes.push(['--bust',id+'-'+r]);
    const layers=await Promise.all(planes.map(([,name])=>ready(url(name))));
    if(!img.isConnected||img.parentElement!==token||img.src!==src||Number(token.dataset.coat)!==r)return;
    for(const [index,[prop]] of planes.entries())
      token.style.setProperty(prop,'url("'+layers[index].src+'")');
    if(r>=2)token.dataset.relief='';
    token.dataset.minted='';
  }
  document.addEventListener('load',e=>{
    if(e.target.matches?.('.tokenFront>img,.tokenReverse>img'))mount(e.target).catch(()=>{});
  },true);
})();
