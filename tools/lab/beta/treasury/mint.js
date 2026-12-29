// Bake only reflected colour. Each pass starts from the common token at
// native resolution, with its original framing, relief and coverage.
;(()=>{
  const sides={U:'union',B:'black_comet',A:'astra',M:'monarch'};
  // Common, silver, gold, sapphire, amethyst, emerald, holographic.
  const metals=[null,
    ['080f1b','26323e','596d7f','a8bdcc','e3e9ee','fffdf7'],
    ['160a04','452209','915313','e39d2c','ffe697','ffffed'],
    ['050c1f','0c2349','185195','408ddc','9fe2ff','f4fdff'],
    ['10071b','311848','653692','ae6bd9','f2baff','fff6ec'],
    ['001613','02372f','047056','1bc594','93ffde','fffee5'],
    ['0b0d20','212343','505c86','8faacc','cfe8fa','ffffff']
  ].map(p=>p?.map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))));
  const side=448,clamp=x=>Math.min(1,Math.max(0,x));
  function table(p){
    return Array.from({length:1024},(_,i)=>{
      const x=i*4.999/1023,j=Math.floor(x);
      return p[j].map((v,k)=>v+(p[j+1][k]-v)*(x-j));
    });
  }
  async function read(name){
    const image=new Image();
    image.src='territos/v17/tokens/'+name+'.webp';
    await image.decode();
    if(image.naturalWidth!==side||image.naturalHeight!==side)throw Error('Original size '+name);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=side;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.drawImage(image,0,0);
    return c.getImageData(0,0,side,side);
  }
  // Keep the original enamel and inlays on both faces. Fade the mask
  // across compressed edges so the foil still follows the relief.
  function accent(f,x,y,r,g,b){
    const cyan=clamp((g-r-12)/22)*clamp((b-r-16)/21);
    if(f==='B'){
      const dx=x-224,dy=y-224,rad=Math.hypot(dx,dy);
      if(rad<139||rad>202)return 0;
      const arc=Math.cos(3*Math.atan2(dx,dy));
      // Three red enamel recesses at 2, 6 and 10 o'clock, and verdigris.
      return Math.max(clamp((arc-.28)*5)*clamp((r-1.58*g-12)/35)*clamp((r-b-17)/27),clamp((g-r-3)/19)*clamp((b-r+2)/14));
    }
    if(f==='M')return clamp((y-349)/8)*clamp((25-Math.abs(x-224))/5)*clamp((r-g-10)/22)*clamp((b-g+3)/11);
    if(f==='U')return cyan*clamp((Math.max(Math.abs(x-224)*1.4,Math.abs(y-247))-111)/16);
    // Astra's green leaf is the metal substrate. Protect the turquoise
    // veins, sunlit serrations and the copper stem, not the whole leaf.
    if(y>346&&r>g)return clamp((r-g-3)/18)*clamp((r-b)/18);
    const edge=clamp((Math.hypot(x-224,(y-220)*.85)-122)/29);
    return Math.max(clamp((g-r-15)/19)*clamp((b-r-3)/11),edge*clamp((g-b-54)/28)*clamp((r-73)/35));
  }
  function foil(original,faction,rank){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=side;
    const c=canvas.getContext('2d'),out=c.createImageData(side,side);
    const src=original.data,d=out.data,lut=table(metals[rank]);
    const prism=rank===6,gain={A:1.23,M:1.08,U:1.04,B:1.02}[faction];
    // Diamond-cut foil facets. A shared optical axis keeps the fine grooves
    // and concentrated highlights continuous across each die.
    const facets=new Float32Array(side*side),stars=new Float32Array(side*side);
    let seed=rank*137+faction.charCodeAt(0);
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const u=(x+y*.57)/23,v=(y-x*.57)/23;
      const a=Math.floor(u),b=Math.floor(v),k=(u-a)+(v-b)>1?7:19;
      const hash=(Math.imul(a*179+b*607+k,2654435761)>>>8)/16777216;
      facets[y*side+x]=hash;
    }
    for(let j=0;j<90+rank*32;j++){
      const x=0|noise()*side,y=0|noise()*side;
      const size=j<17+rank*4?9+rank+noise()*12:2+noise()*3;
      if(y<10||Math.hypot(x-224,y-214)<83)continue;
      const intensity=.49+noise()*.63;
      for(let dy=-Math.floor(size);dy<=size;dy++)for(let dx=-Math.floor(size);dx<=size;dx++){
        if(x+dx<0||x+dx>=side||y+dy<0||y+dy>=side)continue;
        const u=dx+dy*.12,v=dy-dx*.12,r=Math.sqrt(u*u+v*v),fall=clamp(1-r/size);
        const ray=fall**2/(1+Math.min(u*u,v*v)*1.6);
        const flare=1/(1+r*r*.32);
        stars[(y+dy)*side+x+dx]+=intensity*(ray+flare);
      }
    }
    for(let i=0;i<src.length;i+=4){
      d[i+3]=src[i+3];
      if(!d[i+3])continue;
      const x=(i/4)%side,y=Math.floor(i/4/side);
      const keep=accent(faction,x,y,src[i],src[i+1],src[i+2]);
      const lum=(.27*src[i]+.62*src[i+1]+.11*src[i+2])/255;
      const base=clamp(lum*gain),ang=(x+.54*y)/side;
      const wave=.5+.5*Math.cos(ang*13.4+rank*.28);
      const stripe=wave**11,grain=((Math.imul(i+11,2654435761)>>>8)/16777216-.5);
      const glint=(.5+.5*Math.cos((x+.54*y)*2.2))**5;
      const f=facets[i/4],outer=clamp((Math.hypot(x-224,y-220)-68)/60);
      const axis=ang*18.6+.48*rank;
      const flare=(.5+.5*Math.cos(axis))**22;
      const facetspec=(f**6-.13)*(.045+.022*rank)*(.29+.71*outer);
      const shine=(.17*stripe+.086*wave-.067+.037*glint+.027*grain+.135*flare+facetspec)*Math.min(1,base*5);
      const light=stars[i/4];
      const v=clamp(base*.98+.06*Math.sqrt(base)+shine);
      const tone=lut[Math.round(v*1023)];
      for(let k=0;k<3;k++){
        const phase=ang*14.5+.56*Math.sin(y*.023)+.47*(f-.5)*outer+k*2.0944;
        const spectral=prism?Math.sin(phase)*Math.sin(v*Math.PI)*(.84+.16*wave)*96:0;
        const metal=tone[k]+spectral+.09*(src[i+k]-lum*255)+light*285;
        d[i+k]=metal+(src[i+k]-metal)*keep;
      }
    }
    c.putImageData(out,0,0);
    return canvas.toDataURL('image/webp',.96).split(',')[1];
  }
  const seen=new Set();
  globalThis.mintToken=async id=>{
    const f=id[0],files={},front=await read(id);
    const back=seen.has(f)?null:await read(sides[f]+'-back');
    for(let r=1;r<=6;r++){
      files[id+'-'+r+'.webp']=foil(front,f,r);
      if(back)files[f+r+'-back.webp']=foil(back,f,r);
    }
    seen.add(f);return files;
  };
})();
