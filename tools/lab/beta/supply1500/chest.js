// The shop renders one still of the same chest used in the reveal. Coordinates
// are in low-resolution pixels. +Y is up and +Z faces the front clasps.
const SupplyChest=(()=>{
  // Recess, enamel shadow, body, lid, edge, luminous trim, polished metal.
  const alloys={
    mixed:      ['#0a101d','#172337','#32445a','#52677b','#85949a','#ffc96b','#ffe8b0'],
    union:      ['#081b32','#143655','#225985','#3e8cba','#87cbe5','#60e7ff','#d7faff'],
    black_comet:['#210e1c','#46192a','#8e2c32','#cb4941','#f28460','#ff8066','#ffe2ac'],
    astra:      ['#0a2025','#103e3c','#236452','#459366','#92c88b','#aff58b','#f1ffc0'],
    monarch:    ['#191729','#373448','#737083','#aaaab4','#eae2db','#f1bd61','#fff6da']
  };
  const metal=['#090f1c','#202638','#404c5c','#718094','#beccda'];
  const gold=['#331e19','#623b26','#a4662c','#e2a747','#ffe095'];
  const brand='M11 1 6 12 1 16l10 7-4-9 6-9 7 9-5 3 2 4 7-6L15 1z';
  const previews=new Map(),stamps=new Map();
  const alloy=id=>alloys[id]||alloys.mixed;
  const tone=id=>alloy(id)[5];
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));

  function paint(canvas,id,t){
    const still=t==null;
    t??=0;
    const g=canvas.getContext('2d'),p=alloy(id),rim=id==='mixed'||id==='monarch'?gold:metal;
    const cx=canvas.width/2,cy=canvas.height/2+(still?-10:11);
    g.clearRect(0,0,canvas.width,canvas.height);
    // Align with open.mp3. A brief latch kick precedes the pressure release.
    const fall=still?0:18*(1-clamp(t/.15)**2)-3*Math.sin(Math.PI*clamp((t-.15)/.13));
    const rise=clamp((t-1.07)/.37);
    const angle=1.85*(1-(1-rise)**2)-.07*Math.sin(Math.PI*clamp((t-1.44)/.14));
    const burst=smooth((t-.87)/.32),beam=smooth((t-1.09)/.35);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const lift=3*smooth((t-.87)/.2);
    let hinged=false;
    // Rigid rotation about the two rear hinge pins. Project to an oblique
    // isometric camera, then snap to the pixel grid for the in-game dot style.
    function project(x,y,z){
      if(hinged){
        const dy=y*cos+(z+35)*sin,dz=(z+35)*cos-y*sin;
        y=dy+lift;z=dz-35;
      }
      return [Math.round(cx+.89*x-.456*z),Math.round(cy+.28*x+.55*z-.786*(y+fall))];
    }
    function face(color,...points){
      g.beginPath();
      for(const pt of points)g.lineTo(...project(...pt));
      g.closePath();g.fillStyle=color;g.fill();
      g.lineWidth=.65;g.strokeStyle=color;g.stroke();
    }
    const front=(color,x,y,z,w,h)=>face(color,[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]);
    const side=(color,x,y,z,d,h)=>face(color,[x,y,z],[x,y,z+d],[x,y+h,z+d],[x,y+h,z]);
    const top=(color,x,y,z,w,d)=>face(color,[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]);
    const above=()=>!hinged||.616*cos>.70*sin;
    function box(colors,x,y,z,w,h,d){
      if(above())top(colors[3],x,y+h,z,w,d);
      else top(colors[1],x,y,z,w,d);
      side(colors[1],x+w,y,z,d,h);
      front(colors[2],x,y,z+d,w,h);
      front(colors[4],x,y+h-1,z+d,w,1);
      side(colors[3],x+w,y+h-1,z,d,1);
    }
    function halo(x,y,r,color,strength){
      g.save();g.globalAlpha=strength;
      const glow=g.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,color);glow.addColorStop(1,color+'00');
      g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);g.restore();
    }
    function emblem(y,size,color){
      const half=size/2,z=above()?-half:half;
      const [x0,y0]=project(-half,y,z),[a,b]=project(half,y,z),[c,d]=project(-half,y,-z);
      const path=Expedition.supplySeal(id),unit=path?64:24;
      if(!stamps.has(id))stamps.set(id,new Path2D(path||brand));
      g.save();g.setTransform((a-x0)/unit,(b-y0)/unit,(c-x0)/unit,(d-y0)/unit,x0,y0);
      g.fillStyle=color;g.fill(stamps.get(id),'evenodd');g.restore();
    }
    // The cut of the armour also identifies each faction without the tint.
    // Side details stay fixed while both engraved lid rails follow the hinge.
    function sidePanel(){
      if(id==='mixed'||id==='union'){
        for(let z=-17;z<21;z+=6){
          side(p[3],59,-30,z,3,16);side(p[0],59,-29,z,3,16);
        }
        if(id==='union')for(const z of [-30,24]){
          side(p[3],59,-34,z,6,26);side(p[4],59,-34,z,2,26);
          for(const y of [-32,-12])side(p[1],59,y,z+2,2,2);
        }
      }else if(id==='black_comet'){
        face(p[0],[59,-33,-32],[59,-34,-5],[59,-9,6],[59,-13,-31]);
        face(p[3],[59,-31,-32],[59,-31,-6],[59,-9,6],[59,-13,-31]);
        face(p[2],[59,-32,0],[59,-32,31],[59,-11,31],[59,-9,7]);
        for(let k=0;k<6;k++)side(k%2?rim[2]:rim[4],59,-32+k*4,-4+k*2,4,2);
        for(const z of [8,17])face(gold[3],[59,-29,z],[59,-29,z+5],[59,-14,z+12],[59,-14,z+7]);
      }else if(id==='astra'){
        for(const k of [-1,1])for(const z of [0,11,22]){
          const a=k*z;
          face(p[2],[59,-34,a],[59,-22,a+k*10],[59,-9,a],[59,-22,a+k*3]);
          face(p[4],[59,-34,a],[59,-22,a+k*10],[59,-23,a+k*6]);
        }
        face(p[5],[59,-31,0],[59,-22,4],[59,-12,0],[59,-22,-4]);
      }else if(id==='monarch'){
        for(const z of [-32,-16,0,16]){
          side(p[3],59,-33,z,13,24);side(p[4],59,-13,z,13,4);
          face(p[2],[59,-33,z],[59,-33,z+13],[59,-15,z+13]);
          side(gold[3],59,-33,z+10,3,24);
        }
      }
    }
    function rails(){
      if(id==='mixed')return;
      for(const x of [-47,37]){
        top(p[0],x,14,-32,10,64);
        if(id==='union'){
          top(p[3],x+2,14,-32,6,64);
          for(const z of [-18,-10,8,16])top(p[5],x+2,14,z,6,3);
        }else if(id==='black_comet'){
          for(let z=-32;z<=16;z+=16)
            face(gold[3],[x,14,z+6],[x,14,z+14],[x+10,14,z+8],[x+10,14,z]);
        }else if(id==='astra'){
          for(let z=-31;z<31;z+=16)
            face(p[4],[x+5,14,z],[x+10,14,z+6],[x+5,14,z+16],[x,14,z+6]);
        }else if(id==='monarch'){
          top(gold[3],x+4,14,-32,2,64);
          for(let z=-30;z<=18;z+=16)top(p[4],x+1,14,z,8,12);
        }
      }
    }

    g.fillStyle='#03071588';g.beginPath();g.ellipse(cx,cy+37,69,23,.14,0,Math.PI*2);g.fill();
    if(burst)halo(cx,cy-20,115,p[5],burst*.53);
    // Base skid, inset panels, side vents and the wraparound metal frame.
    box(metal,-56,-46,-34,112,6,68);
    box(p,-57,-41,-35,114,40,70);
    front(p[1],-55,-38,35,110,32);
    front(p[2],-54,-36,35,108,29);
    for(const x of [-54,23]){
      front(p[0],x,-32,35,31,19);front(p[1],x+1,-31,35,29,17);
      front(p[3],x+2,-31,35,27,2);
      for(let k=0;k<3;k++)front(p[0],x+4,-27+k*4,35,23,2);
    }
    box(metal,-59,-43,-37,118,5,74);
    for(const x of [-59,49]){
      box(metal,x,-44,-37,10,42,74);
      front(p[2],x+2,-38,37,6,31);
      front(p[4],x+2,-35,37,1,25);
      if(x>0){
        side(p[1],59,-35,-34,68,28);
        sidePanel();
      }
      for(const y of [-43,-10]){
        box(rim,x-1,y,30,12,8,9);
        front(rim[0],x+3,y+3,39,3,3);front(rim[4],x+3,y+5,39,2,1);
      }
    }
    for(const x of [-37,26]){
      box(metal,x,-43,35,11,41,4);
      front(p[0],x+2,-42,39,7,40);front(p[3],x+3,-40,39,5,36);
      front(p[2],x+4,-41,39,4,35);
    }
    front(p[0],-20,-33,35,40,20);front(p[3],-19,-32,35,38,18);
    front(p[1],-19,-31,35,38,17);front(p[0],-14,-27,35,28,8);
    for(let i=0;i<5;i++)front(i<2+Math.floor(burst*3)?p[5]:p[2],-12+i*5,-25,35,4,4);
    box(metal,-59,-6,-37,118,6,74);
    top(p[0],-52,0,-30,104,60);top(p[1],-47,0,-26,94,52);
    if(burst){
      top(p[5],-50,0,-28,100,56);top('#fffde9',-47,0,-26,94,52);
      front(p[5],-56,-2,37,112,2);side(p[5],59,-2,-35,70,2);
    }

    hinged=true;
    box(p,-59,0,-37,118,14,74);
    front(p[1],-59,0,37,118,4);side(p[0],59,0,-37,74,4);
    front(p[5],-53,4,37,106,2);side(p[3],59,4,-32,64,2);
    if(above()){
      top(p[1],-55,14,-33,110,66);
      top(p[2],-54,14,-32,108,64);
      rails();
      for(const x of [-58,47]){
        box(rim,x,12,-37,11,5,74);
        top(rim[1],x+2,17,-27,7,54);
        for(const z of [-33,30])top(rim[0],x+4,17,z,3,3);
      }
      for(const x of [-37,26]){
        box(metal,x,13,-37,11,4,74);
        top(p[3],x+2,17,-36,7,72);
        top(p[4],x+2,17,-36,2,72);
        for(const z of [-31,-27,25,29])top(p[1],x+2,17,z,7,2);
      }
      // A dark lacquer panel lets the house insignia stay legible at 80px.
      top(rim[4],-25,14,-29,50,58);top(p[0],-24,14,-28,48,56);
      top(p[1],-22,14,-26,44,52);
      emblem(14,46,p[0]);emblem(16,46,p[5]);
      for(const x of [-23,20])for(const z of [-27,24])top(p[6],x,14,z,3,3);
    }else{
      top(p[0],-55,0,-32,110,64);top(p[3],-52,0,-30,104,60);
      top(p[1],-50,0,-28,100,56);emblem(0,43,p[6]);
      for(const x of [-46,31])for(const z of [-23,21])top(p[5],x,0,z,15,2);
    }
    for(const x of [-59,49]){
      box(rim,x-1,0,30,12,15,9);
      front(rim[3],x,2,39,2,11);front(rim[0],x+3,6,39,3,3);
      front(rim[4],x+3,8,39,2,1);
    }
    for(const x of [-37,26]){
      const click=smooth((t-(x<0?.45:.6))/.09),y=-12+12*click,z=39+2*click;
      box(metal,x,3,35,11,13,4);
      box(rim,x-1,y,z-2,13,20-8*click,5);
      front(rim[0],x+1,y+3,z+3,9,6);
      front(click>.5?p[6]:p[5],x+2,y+5,z+3,7,3);
      if(click)halo(...project(x+5,y+6,z+3),14,p[5],Math.sin(click*Math.PI));
    }
    hinged=false;
    if(beam){
      g.save();g.globalCompositeOperation='lighter';
      halo(cx,cy-12,77,p[5],beam*.7);halo(cx,cy-2,48,'#fffbdb',beam);
      const shaft=g.createLinearGradient(0,cy-92,0,cy);
      shaft.addColorStop(0,p[5]+'00');shaft.addColorStop(.66,p[5]);shaft.addColorStop(1,p[6]);
      g.fillStyle=shaft;
      for(let i=0;i<7;i++){
        const x=cx+(i-3)*23;
        g.globalAlpha=beam*(i%2?.4:.25);
        g.beginPath();g.moveTo(cx+(i-3)*10,cy);g.lineTo(x-8,cy-92);g.lineTo(x+3,cy-92);g.fill();
      }
      if(globalThis.CORIUM_VIEW?.particles!==false){
        g.globalAlpha=beam;g.fillStyle=p[6];
        for(let i=0;i<41;i++){
          const s=(i*.354+t*(.64+.046*(i%7)))%1;
          g.fillRect(Math.round(cx+Math.sin(i*42)*(29+56*s)),Math.round(cy-s*101),i%2+1,i%3+1);
        }
      }
      g.restore();
    }
  }
  function preview(id){
    if(!previews.has(id)){
      const canvas=document.createElement('canvas');canvas.width=154;canvas.height=144;
      paint(canvas,id);previews.set(id,canvas.toDataURL());
    }
    return previews.get(id);
  }
  return {paint,preview,tone};
})();
