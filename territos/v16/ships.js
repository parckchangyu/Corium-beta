// Orthographic miniature shipyard. One depth-tested pixel sprite is baked per
// hull and view. Engine plumes, navigation lamps and pennants animate in flight.
const ShipArt = (() => {
  const tilt = 23 / 42;
  const width = 312, height = 214, originX = 156, originY = 132;
  const sprites = new Map();
  const palette = {
    union: {
      hull:'#33587b', deep:'#172c44', mid:'#567c95', band:'#d3a05b', deck:'#5a7380',
      edge:'#a9bab5', cabin:'#8b9e9e', roof:'#c7cfbc', glass:'#214958', trim:'#c9a867',
      stripe:'#c9d0b7', dark:'#253c45', container:'#708279', lamp:'#9df4f3'
    },
    black_comet: {
      hull:'#ae4436', deep:'#452d33', mid:'#cf6244', band:'#d8ac75', deck:'#8b7055',
      edge:'#c29c79', cabin:'#aa5543', roof:'#aa9d84', glass:'#2d4d55', trim:'#cf9e59',
      stripe:'#d5bb93', dark:'#423c39', container:'#8b4c3b', lamp:'#ffb872'
    },
    astra: {
      hull:'#906744', deep:'#423929', mid:'#b28b51', band:'#bfa36b', deck:'#8c8053',
      edge:'#c4ad79', cabin:'#65926b', roof:'#96b68b', glass:'#1f5d51', trim:'#b4a474',
      stripe:'#b4c09d', dark:'#3d5042', container:'#667c54', lamp:'#a2f5ba'
    }
  };

  // a,b are the two horizontal components of the hull's longitudinal axis.
  function project(a,b,u,v,z) {
    return [originX+a*u-b*v,originY+tilt*(b*u+a*v)-z,b*u+a*v+2*tilt*z];
  }
  function bake(faction,aView,bView) {
    const colors = palette[faction];
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(width,height);
    const rgba = image.data, depths = new Float32Array(width*height).fill(-1e6);
    const timber = faction === 'astra';
    const salvaged = faction === 'black_comet';
    const tint = new Map();
    function rgb(hex) {
      if (!tint.has(hex)) {
        const n = parseInt(hex.slice(1),16);
        tint.set(hex,[n>>16,(n>>8)&255,n&255]);
      }
      return tint.get(hex);
    }
    function tri(a,b,c,color,material) {
      const ax=b[0]-a[0], ay=b[1]-a[1], az=b[2]-a[2];
      const bx=c[0]-a[0], by=c[1]-a[1], bz=c[2]-a[2];
      const nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx;
      const length=Math.hypot(nx,ny,nz);
      if (!length) return;
      const p=project(aView,bView,...a), q=project(aView,bView,...b), r=project(aView,bView,...c);
      const det=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]);
      if (Math.abs(det)<.01) return;
      // Orient the normal toward the visible side, including thin sail/rail faces.
      const sign = nx*bView+ny*aView+nz*2*tilt<0 ? -1 : 1;
      const top = Math.max(0,nz*sign/length);
      const nxScreen=(aView*nx-bView*ny)*sign/length;
      const light=material==='light' ? 1.2 : .74+.29*top-.16*nxScreen;
      const base=rgb(color);
      const x0=Math.max(0,Math.floor(Math.min(p[0],q[0],r[0])));
      const x1=Math.min(width-1,Math.ceil(Math.max(p[0],q[0],r[0])));
      const y0=Math.max(0,Math.floor(Math.min(p[1],q[1],r[1])));
      const y1=Math.min(height-1,Math.ceil(Math.max(p[1],q[1],r[1])));
      for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
        const dx=x+.5-p[0], dy=y+.5-p[1];
        const v=(dx*(r[1]-p[1])-dy*(r[0]-p[0]))/det;
        const w=((q[0]-p[0])*dy-(q[1]-p[1])*dx)/det;
        if(v<-.0001||w<-.0001||v+w>1.0001) continue;
        const depth=p[2]+v*(q[2]-p[2])+w*(r[2]-p[2]), index=y*width+x;
        if(depth<depths[index]-.015) continue;
        depths[index]=depth;
        let grain=0;
        if(material!=='light' && material!=='glass'){
          const u=a[0]+ax*v+bx*w, cross=a[1]+ay*v+by*w, z=a[2]+az*v+bz*w;
          let noise=Math.imul(Math.floor(u*1.7),73856093)^Math.imul(Math.floor(cross*1.7),19349663)^Math.imul(Math.floor(z*1.7),83492791);
          noise=Math.imul(noise^(noise>>>14),1274126177);
          grain=((noise>>>24)/255-.5)*12;
          if(material==='wood') grain+=4*Math.sin(cross*2.4+z*2.9+Math.sin(u*.22))+1.5*Math.sin(u*.44);
          if(material==='plate' && (noise>>>27)===29) grain+=7;
        }
        const i=index*4;
        rgba[i]=base[0]*light+grain; rgba[i+1]=base[1]*light+grain; rgba[i+2]=base[2]*light+grain; rgba[i+3]=255;
      }
    }
    function poly(points,color,mat='plate') {
      for(let j=1;j<points.length-1;j++) tri(points[0],points[j],points[j+1],color,mat);
    }
    function box(u,v,z,l,w,h,top,side=top,mat='plate') {
      const a=[u,v,z],b=[u+l,v,z],c=[u+l,v+w,z],d=[u,v+w,z];
      const A=[u,v,z+h],B=[u+l,v,z+h],C=[u+l,v+w,z+h],D=[u,v+w,z+h];
      poly([a,b,B,A],side,mat);poly([b,c,C,B],side,mat);
      poly([c,d,D,C],side,mat);poly([d,a,A,D],side,mat);poly([A,B,C,D],top,mat);
    }
    function beam(a,b,r,color,mat='plate',sides=5,rEnd=r){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], len=Math.hypot(dx,dy,dz);
      if(!len)return;
      const horizontal=Math.hypot(dx,dy);
      const ux=horizontal?dy/horizontal:1, uy=horizontal?-dx/horizontal:0;
      const vx=-dz*uy/len,vy=dz*ux/len,vz=(dx*uy-dy*ux)/len;
      const low=[],high=[];
      for(let i=0;i<sides;i++){
        const t=i*2*Math.PI/sides+.31,c=Math.cos(t),s=Math.sin(t);
        const offset=[c*ux+s*vx,c*uy+s*vy,s*vz];
        low.push(a.map((n,j)=>n+offset[j]*r));
        high.push(b.map((n,j)=>n+offset[j]*rEnd));
      }
      for(let i=0;i<sides;i++) poly([low[i],low[(i+1)%sides],high[(i+1)%sides],high[i]],color,mat);
      poly(high,color,mat);poly(low,color,mat);
    }

    // Serrated salvage plating, broad flight deck, and a separately lofted living keel.
    const stations = timber ?
      [[-93,1],[-83,8],[-66,14],[-43,17],[-13,18],[19,17],[44,15],[72,10],[91,2],[98,.5]] :
      salvaged ?
      [[-88,10],[-82,15],[-69,19],[-40,23],[-10,17],[20,22],[51,19],[73,16],[88,9],[96,1]] :
      [[-88,12],[-82,16],[-69,17],[-40,19],[-10,19],[20,19],[51,17],[73,16],[88,11],[93,9]];
    const layers=[[-3,-1.3,colors.deep],[0,.3,colors.deep],[2,1,colors.band],[3,1.2,colors.hull],
                  [9,1.6,colors.mid],[10,2.2,colors.deep],[13,1.8,colors.hull],[16,1,colors.edge]];
    const sheer=u=>timber ? Math.pow(Math.abs(u)/95,2.5)*6 : Math.max(0,(Math.abs(u)-63)*.075);
    function hullAt(u,v,z) { return [u,v,z+sheer(u)]; }
    for(let i=0;i<stations.length-1;i++){
      const [u,w]=stations[i],[U,W]=stations[i+1];
      for(const sign of [-1,1]){
        for(let j=0;j<layers.length-1;j++){
          const [z,a,col]=layers[j],[Z,b]=layers[j+1];
          poly([hullAt(u,sign*Math.max(.4,w+a),z),hullAt(U,sign*Math.max(.4,W+a),z),hullAt(U,sign*Math.max(.4,W+b),Z),hullAt(u,sign*Math.max(.4,w+b),Z)],col,timber?'wood':'plate');
        }
      }
      poly([hullAt(u,-w-1,16),hullAt(U,-W-1,16),hullAt(U,W+1,16),hullAt(u,w+1,16)],colors.deck,timber?'wood':'plate');
    }
    for(const i of [0,stations.length-1]){
      const [u,w]=stations[i];
      poly([hullAt(u,-w,-3),hullAt(u,w,-3),hullAt(u,w+1,16),hullAt(u,-w-1,16)],colors.hull);
    }
    function halfBeam(u){
      const i=stations.findIndex(([a],j)=>j<stations.length-1&&u>=a&&u<=stations[j+1][0]);
      if(i<0) return 0;
      const [a,w]=stations[i],[b,W]=stations[i+1];return w+(W-w)*(u-a)/(b-a);
    }
    function deckPlate(u,v,l,w,col,z=16.15){
      poly([[u,v,z+sheer(u)],[u+l,v,z+sheer(u+l)],[u+l,v+w,z+sheer(u+l)],[u,v+w,z+sheer(u)]],col);
    }
    function capstan(u,v,z) {
      beam([u,v,z],[u,v,z+1.8],2.25,colors.dark,'plate',8);
      beam([u,v,z+1.8],[u,v,z+4],1.5,colors.edge,'plate',8);
      beam([u,v,z+4],[u,v,z+4.8],2.1,colors.trim,'plate',8);
    }
    if(!timber){
      for(let u=-70;u<=74;u+=10){
        for(const s of [-1,1]){
          const b=halfBeam(u), next=halfBeam(u+5); 
          poly([hullAt(u,s*(b+2),5),hullAt(u+5,s*(next+2),5),hullAt(u+5,s*(next+2),8.2),hullAt(u,s*(b+2),8.2)],(u+70)%20===0?colors.deep:colors.hull);
          for(const k of [0,4]){
            const U=u+k,W=halfBeam(U);
            box(U,s*(W+2.15)-.35,7+sheer(U),.7,.7,.65,colors.edge);
          }
          if((u+70)%20===0) {
            beam(hullAt(u,s*(b+1),5),hullAt(u+2,s*(halfBeam(u+2)+2.5),13),1.25,colors.dark);
            beam(hullAt(u,s*(b+2),6),hullAt(u+2,s*(halfBeam(u+2)+3),12),.5,colors.edge);
          }
        }
      }
      for(let u=-77;u<82;u+=7){
        const w=Math.min(halfBeam(u),halfBeam(u+1.25))-1;
        deckPlate(u,-w,1,w*2,colors.deep);
        if(u%3===0) deckPlate(u+.9,-w,.55,w*2,colors.edge);
      }
      // Thin open railings only where the mooring deck has clear walking space.
      for(const s of [-1,1]){
        for(let u=-74;u<=71;u+=8){
          const end=u+8, p=hullAt(u,s*(halfBeam(u)-.7),16);
          const q=hullAt(end,s*(halfBeam(end)-.7),16);
          beam(p,[p[0],p[1],p[2]+3.6],.52,colors.edge);
          beam([p[0],p[1],p[2]+3.6],[q[0],q[1],q[2]+3.6],.5,colors.edge);
        }
        capstan(72,s*8,18);
      }
    }
    function bridge(u,v,z,l,w,h) {
      box(u-.8,v-1,z,l+1.6,w+2,2,colors.edge,colors.deep);
      box(u,v,z+1,l,w,h-1,colors.cabin,colors.cabin);
      for(let i=1.5;i<l-3;i+=4.2) for(const sideV of [v-.12,v+w+.12]){
        const y=sideV;
        poly([[u+i,y,z+h-5],[u+i+3.15,y,z+h-5],[u+i+3.15,y,z+h-1.75],[u+i,y,z+h-1.75]],colors.glass,'glass');
        poly([[u+i+.4,y,z+h-2.65],[u+i+2.85,y,z+h-2.65],[u+i+2.85,y,z+h-2.1],[u+i+.4,y,z+h-2.1]],'#91b0ac','glass');
      }
      for(let j=1;j<w-2;j+=4) for(const x of [u-.1,u+l+.1]){
        poly([[x,v+j,z+h-5],[x,v+j+3,z+h-5],[x,v+j+3,z+h-1.5],[x,v+j,z+h-1.5]],colors.glass,'glass');
      }
      box(u-1.2,v-1,z+h,l+2.4,w+2,1.4,colors.roof,colors.deep);
      for(let i=0;i<3;i++)box(u+2+i*3,v+1.6,z+h+1.4,1.2,4,.5,colors.dark);
    }
    function shippingBox(u,v,z,l,w,h,col){
      box(u-.6,v-.5,z,l+1.2,w+1,1.1,colors.dark);
      box(u,v,z+1,l,w,h,col);
      for(let i=1.5;i<l-1;i+=3) {
        box(u+i,v-.22,z+1.3,.6,w+.44,h-.5,col);
        box(u+i,v+.6,z+1+h,.85,w-1.2,.45,col);
      }
      for(const off of [.5,l-1.2]) box(u+off,v+.3,z+1+h,.8,w-.6,.6,colors.trim);
    }
    function ladder(u,v,z,top) {
      for(const j of [-1.7,1.7])beam([u+j,v,z],[u+j,v,top],.42,colors.trim);
      for(let k=z+.8;k<top;k+=2.1)beam([u-1.7,v,k],[u+1.7,v,k],.34,colors.trim);
    }
    function mast(u,v,z,h,radar=true) {
      beam([u,v,z],[u,v,z+h],.72,colors.dark,'plate',6);
      beam([u-3,v,z+h-5],[u+3,v,z+h-5],.48,colors.edge);
      beam([u,v-2.8,z+h-3],[u,v+2.8,z+h-3],.4,colors.edge);
      if(radar){
        box(u-3.6,v-.8,z+h-6.8,7.2,1.6,1.2,colors.cabin);
        beam([u-4,v+2,z],[u,v,z+h*.7],.35,colors.edge);
      }
    }
    function exhaust(u,v,z) {
      box(u,v,z,5.4,4.4,6.2,colors.mid,colors.dark);
      box(u-.36,v-.36,z+5.2,6.1,5.1,1.8,colors.edge,colors.deep);
      box(u+.45,v+.45,z+7,4.5,3.5,.2,'#172b31');
    }
    if(faction==='union'){
      // Bridge, engineering section and blue-grey flight deck of a survey tender.
      box(-69,-12.5,17,34,23,6,colors.mid,colors.hull);
      bridge(-63,-9.7,23,22,15,7.2);
      bridge(-60,-7.3,31.8,16,11.5,6.8);
      mast(-55,-2,40,13); exhaust(-36,-10,17); exhaust(-36,-3.8,17);
      ladder(-49,10.9,17,25);
      shipAntenna(-63,8,24);
      box(-27,-15,16.2,72,29.5,3.2,colors.dark);
      box(-27,-14.5,19.3,72,28.5,.9,'#52686f',colors.edge);
      for(const v of [-12.5,11.7]) box(-24,v,20.22,66,.55,.13,'#d5c79f');
      for(let u=-21;u<43;u+=8)box(u,-.4,20.24,4.3,.7,.13,'#cfceae');
      for(let i=0;i<5;i++) {
        box(33+i*1.65,-7,20.25,.78,13,.14,'#b6c4b7');
        box(-23+i*1.65,-6.5,20.25,.72,12,.14,'#a4b4ad');
      }
      // Compact folded landing craft and equipment lockers, clear cross-deck path.
      box(-9,-8,20.4,13,4.4,2,'#a6b9b7',colors.hull);
      poly([[-8,-9.8,21],[-3,-12,21],[3,-9.1,21],[-3,-5,21]],colors.edge);
      box(-7,-7.4,22.4,4,2.4,1.5,colors.glass);
      shippingBox(48,-9,16.6,13,7,4.2,'#7e9185'); shippingBox(49,1,16.6,10,6.5,3.4,'#9b9378');
      box(64,-3,17.2,6,6,2.6,colors.edge,colors.deep);
      beam([67,0,21],[76,0,21],1.2,colors.mid);
    } else if(salvaged){
      box(-71,-12,17,36,23,4.3,colors.cabin,colors.deep);
      bridge(-65,-10,21.3,25,18,10);
      bridge(-59,-8.2,32.6,16,11,6);
      mast(-54,-3,40,14,false); exhaust(-68,1,22); exhaust(-68,7.2,22);
      box(-43,-11.5,17,8,12,5,colors.hull);ladder(-49,8.7,17,31.4);
      // Salvage hold with mismatched containers and timber securing battens.
      for(const d of [[-31,-13,15,9,6,'#ab714f'],[-13,-13,16,10,7,'#636e6e'],
                      [-28,-1,21,12,6,'#986c51'],[-5,0,19,12,4,'#ad9675'],
                      [6,-13,14,9,5,'#81765d'],[29,-12,13,8,5,'#9f6147'],
                      [45,1,12,8,4,'#61776a']]){
        const [u,v,l,w,h,col]=d;shippingBox(u,v,16.5,l,w,h,col);
      }
      shippingBox(-27,0,23.4,15,9,4.4,'#b18960');
      // Cantilevered gantry crane with triangular bracing and a suspended hook.
      box(25,7.2,16.8,8,8,3.5,colors.dark);
      beam([29,11,20],[29,11,23.5],3.1,colors.trim);
      for (const delta of [-1.8,1.8]) {
        beam([29,11+delta,23],[25,11+delta,39],1.1,colors.trim);
        beam([25,11+delta,39],[9,6.5+delta,40],.95,colors.trim);
        beam([29,11+delta,23],[9,6.5+delta,40],.55,colors.dark);
        beam([25,11+delta,39],[20,10+delta,34],.45,colors.trim);
        beam([20,10+delta,34],[15,8+delta,40],.45,colors.trim);
      }
      beam([9,6.5,40],[9,6.5,29],.4,colors.dark);
      beam([9,6.5,29],[11.8,6.5,28],.75,colors.trim);
      box(52,-9,17,12,9,2,colors.cabin);
      capstan(63,-1.5,17);capstan(-76,3,18);
      for(const v of [-19.2,19.2]){
        box(-14,v-1.5,6,26,3,5,colors.cabin,colors.deep);
        for(let n=0;n<4;n++)box(-12+n*6,v-1.7,6.3,1.3,3.4,4.5,colors.trim);
      }
    } else {
      // Carved wooden ark. Shallow terraces, trailing root spars, braided
      // outriggers, a living emerald cradle, and antler-shaped signal masts.
      for(let u=-78;u<=75;u+=7) {
        const v=halfBeam(u)-1;
        for(const sign of [-1,1]){
          const edge=hullAt(u,sign*v,17);
          const inner=hullAt(u+4,sign*(v-4.3),15);
          const lower=hullAt(u+2,sign*(v+1.7),5.4);
          beam(lower,edge,1.25,colors.mid,'wood',5,1.8);
          beam(edge,inner,1.3,colors.edge,'wood',5,.7);
        }
        const b=Math.min(halfBeam(u),halfBeam(u+5))-4;
        deckPlate(u,-b,.65,b*2,'#624e36',16.26);
      }
      for(const s of [-1,1]){
        const root=[[-89,s*4.8,18],[-64,s*17,19],[-34,s*22,16],[7,s*22.5,13],[55,s*18.5,16],[86,s*9,24],[100,s*2,30]];
        branch(root,[1,3,3.2,2.6,2.3,1.8,.1],colors.mid);
        branch(root.map(q=>[q[0],q[1],q[2]+.8]),[.1,.65,.7,.5,.6,.4,.1],'#b3c396');
        for(const [u,v,z] of [[-51,s*17,20],[16,s*18,18],[70,s*10,23]]){
          branch([[u,v,z],[u-3,v+s*1.8,z+6],[u-8,v+s*2,z+9]],[1.5,.9,.12],colors.mid);
        }
      }
      function shelter(u,v,z,l,w,h){
        const rings=[[u,v,z],[u+l*.16,v-w*.72,z+h*.68],[u+l*.5,v-w,z+h],[u+l*.82,v-w*.7,z+h*.85],[u+l,v,z+h*.43]];
        for(const s of [-1,1]){
          for(let i=0;i<4;i++){
            const a=rings[i],b=rings[i+1],aEdge=[a[0],v+s*(v-a[1]),a[2]],bEdge=[b[0],v+s*(v-b[1]),b[2]];
            const aRidge=[a[0],v,a[2]+(i===0||i===4?0:3.5)],bRidge=[b[0],v,b[2]+(i+1===4?0:3.5)];
            poly([aEdge,bEdge,bRidge,aRidge],i%2?'#668361':'#77916a','wood');
            beam(aEdge,bEdge,.7,colors.trim);
            beam(aEdge,aRidge,.38,'#b3c29a');
          }
        }
      }
      for(const u of [-56,-39]){
        for(const v of [-8,8])beam([u,v,17],[u-1,v*.72,28.5],1.65,colors.mid,'wood',6,1);
      }
      shelter(-71,0,21,43,13,11);
      shelter(39,0,18,34,11,7);
      for(const v of [-9.5,9.5]){
        for(const u of [-58,-51,-44])beam([u,v,20],[u,v,23],1.05,'#7ae8b2','light',6,.8);
      }
      for(const u of [-24,20]){
        for(const s of [-1,1]){
          branch([[u,s*12,17],[u-3,s*11,24],[u-7,s*9,30],[u-13,s*6,32]],[2.2,1.6,1.05,.1],colors.mid);
          branch([[u-5,s*10,27],[u-2,s*8,33],[u-4,s*7,36]],[1,.7,.1],colors.trim);
        }
      }
      beam([0,0,17],[0,0,20],10.5,colors.deep,'wood',8,11);
      beam([0,0,20],[0,0,22.5],9,colors.trim,'plate',8,8);
      const green=['#73d59b','#47bb92','#9be1a4','#4dba90','#78d7ab','#329d84'];
      crystal(0,0,21.5,7.4,24,green);
      crystal(-5.8,5,21,3.1,10,green);crystal(4,-4.7,22,3.4,11.5,green);
      branch([[-67,1,29],[-71,0,36],[-76,-1.5,41],[-82,-2,44]],[1.8,1.4,.8,.1],colors.mid);
      branch([[-73,-.6,38],[-71,-2.2,43],[-72,-3,46]],[1,.6,.1],colors.trim);
    }
    if(faction==='union') {
      // Four induction pods and angular outriggers carry the low flight deck.
      for(const u of [-48,38])for(const side of [-1,1]){
        const v=side*26;
        poly([[u-12,side*15,9],[u+12,side*15,9],[u+7,v,7],[u-9,v,7]],colors.mid);
        box(u-10,v-3.6,1.5,21,7,5,colors.hull,colors.deep);
        box(u-8,v-3.9,5.6,15.5,7.8,2.5,colors.edge,colors.hull);
        beam([u,v,2.2],[u,v,-2.6],4.5,colors.dark,'plate',8,3.5);
        beam([u,v,-2.6],[u,v,-3.2],3.1,'#71d8ee','light',8);
        for(let i=0;i<3;i++)box(u-6+i*3,v-2,8.2,1.2,4,.4,colors.dark);
      }
      for(const sign of [-1,1]){
        const panel=[[18,sign*17,8],[46,sign*16,9],[44,sign*25,7],[34,sign*32,6],[15,sign*26,6]];
        poly(panel.map(([x,y,z])=>[x,y,z-3]),colors.deep);
        for(let j=0;j<panel.length;j++){
          const a=panel[j],b=panel[(j+1)%panel.length];
          poly([a,b,[b[0],b[1],b[2]-3],[a[0],a[1],a[2]-3]],colors.hull);
        }
        poly(panel,'#758a91');
        poly([[17,sign*24.8,6.5],[33.5,sign*30.4,6.5],[34,sign*29.3,6.8],[18.2,sign*24,6.8]],colors.trim);
      }
      // High-visibility landing chevrons and regiment tail marking.
      for(const u of [-12,12]){
        deckPlate(u,-11,7,.8,'#e8d8a4',20.4);
        deckPlate(u,10.4,7,.8,'#e8d8a4',20.4);
      }
      for(const v of [-10,8])box(76,v,18,7.4,2,.8,'#dbe4ce');
    } else if(salvaged){
      // A patched, wind-raked triangular panel and two different scrap engines.
      // The gantry carries a split red sail on a welded foremast.
      beam([18,-8,21],[13,-9,53],1.25,colors.dark,'plate',6,.7);
      beam([9,-10,49],[32,-10,44],.8,colors.trim);
      const panels=[
        [[13,-10,49],[22,-10,46.5],[27,-8,26],[14,-8,32]],
        [[22.8,-10,46.3],[31.5,-10,44.4],[38,-7,24],[28,-8,27]]
      ];
      for(const panel of panels)poly(panel,'#a64239');
      poly([[18,-10.3,44],[25,-10.3,42.4],[26,-9.9,36.6],[22.2,-10.1,38.2],[20,-10.2,35.5]],'#d3b795');
      beam([31.5,-10,44],[44,-13,18],.34,colors.trim);
      // Raised diagonal salvage bowsprit with an open jaw of unequal steel tines.
      for(const side of [-1,1]){
        beam([73,side*8,17],[89,side*6,22],2.1,colors.deep,'plate',5,3.4);
        beam([89,side*6,22],[104,side*3,26+(side===1?3:0)],3.1,colors.mid,'plate',5,.3);
      }
      const a=[-52,-3,54],b=[-38,-3.6,36],c=[-57,-3.6,39];
      poly([a,b,c],'#802f31');
      poly([[-52.2,-3.7,50],[-48,-3.9,43],[-52,-3.95,41],[-54,-3.72,43]],'#d8bca0');
      for(let i=0;i<2;i++){
        const u=i?45:-45, v=i?24:-26;
        beam([u-8,v,8],[u+8,v,8],i?7:5.8,i?'#777f76':'#955b3d','plate',8);
        for(const n of [-5,1,6])beam([u+n,v,8],[u+n+1.2,v,8],i?7.5:6.3,colors.deep,'plate',8);
        beam([u,v,5],[u,v,-3],4.1,colors.dark,'plate',7,5.5);
        beam([u,v,-2.9],[u,v,-3.8],4.4,'#ff9e54','light',7);
        beam([u-9,v*.68,10],[u-6,v,10],2,colors.trim);
        beam([u+8,v*.68,12],[u+4,v,12],2,colors.mid);
      }
      for(const u of [16,24,54]) {
        poly([[u,18.8,9],[u+6,17.4,9],[u+7,18,14],[u-1,19,14]],u===24?'#526d75':'#c6784f');
      }
    } else {
      // Foliage rises in separate leaf fans, with roots hanging beneath the keel.
      const leaf=(x,y,z,dx,dy,dz,width)=>{
        const mid=[x+dx*.48,y+dy*.48,z+dz*.57],tip=[x+dx,y+dy,z+dz];
        poly([[x,y,z],[mid[0]-dy*.10,mid[1]+width,mid[2]],tip], '#649466','wood');
        poly([[x,y,z],tip,[mid[0]+dy*.10,mid[1]-width,mid[2]-1]], '#416f53','wood');
        beam([x,y,z],tip,.4,'#92bd77','wood',4,.08);
      };
      // Two crown boughs curl over the deck. Broad translucent leaves read at phone scale.
      for(const [u,direction] of [[-43,-1],[35,1]])for(const sign of [-1,1]){
        const root=[u,sign*12,18],elbow=[u+direction*6,sign*18,31];
        const fork=[u+direction*13,sign*17,42],tip=[u+direction*25,sign*12,48];
        branch([root,elbow,fork,tip],[3.6,2.7,1.7,.35],colors.mid);
        branch([elbow,[u+direction*2,sign*23,38],[u-direction*7,sign*23,45]],[1.8,1.1,.2],colors.mid);
        for(const [x,y,z] of [fork,tip]) {
          leaf(x,y,z,direction*12,sign*8,3,3.2);
          leaf(x,y,z,-direction*5,-sign*7,4,2.7);
        }
      }
      for(const u of [-70,-32,32,72])for(const sign of [-1,1]){
        const v=sign*(u===72?8:13);
        const top=[u+5,v+sign*6,u===-70?41:33];
        branch([[u,v,17],[u+1,v+sign*4,25],top],[2.4,1.6,.6],colors.mid);
        for(let j=0;j<3;j++)leaf(...top,-12+j*8,sign*(4+j*2),4+j,2.4);
        branch([[u,v,3],[u-2,v+sign*3,-3],[u-3,v+sign*2,-9],[u-7,v,-13]],[2.2,1.7,.9,.12],colors.mid);
      }
    }
    function branch(points,radii,col) {
      for(let i=0;i<points.length-1;i++)beam(points[i],points[i+1],radii[i],col,'wood',6,radii[i+1]);
    }
    function crystal(u,v,z,r,h,swatches){
      const lower=[],middle=[],upper=[];
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3+.2,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
        lower.push([u+dx*.55,v+dy*.55,z]); middle.push([u+dx,v+dy,z+h*.34]);upper.push([u+dx*.68,v+dy*.68,z+h*.76]);
      }
      for(let j=0;j<6;j++){
        const k=(j+1)%6, col=swatches[j];
        poly([lower[j],lower[k],middle[k],middle[j]],col);
        poly([middle[j],middle[k],upper[k],upper[j]],col,'glass');
        poly([upper[j],upper[k],[u+1.1,v-.4,z+h]],swatches[k],'light');
      }
    }
    function shipAntenna(u,v,z) {
      beam([u,v,z],[u,v,z+7],.66,colors.mid);
      beam([u-3,v-1.5,z+7.5],[u+2.8,v+2.3,z+8.5],1.8,colors.roof,'plate',8);
    }
    ctx.putImageData(image,0,0);canvas.coriumStaticSprite=true;canvas.coriumSpriteKind='carrier';
    return canvas;
  }

  const frames=64,atlas=new Map(),views=new Map();
  const berthRows={union:0,black_comet:1,astra:2};
  const periods={union:5.5,black_comet:4.85,astra:5.85};
  let berths;
  function heading(i){return i*2*Math.PI/frames}
  function bakeHeading(id,i){const yaw=heading(i);return bake(id,Math.SQRT2*Math.cos(yaw),Math.SQRT2*Math.sin(yaw))}
  function preload(id){
    if(!atlas.has(id)){const im=loadMotionSheet('./territos/v17/figures/'+id+'-hulls.webp');atlas.set(id,im)}
    return atlas.get(id);
  }
  function floating(id,side,clock,lift,roll,reduced){
    if(reduced)return {bob:-lift,lean:0};
    const phase=clock*2*Math.PI/periods[id]+side*1.87;
    return {bob:2.4*Math.sin(phase)+.32*Math.sin(2*phase+.4)-lift,lean:roll+.006*Math.sin(phase-.6)};
  }
  const scars=new WeakMap(),nativeDamageImages=new Map();
  function nativeDamage(id,stage,berth){
    const key=berth?'berths-damage-'+stage:'hull-'+id+'-damage-'+stage;
    let im=nativeDamageImages.get(key);
    if(im)nativeDamageImages.delete(key);
    else {im=loadMotionSheet('./assets/native-renderer/'+key+'.webp');im.coriumSpriteKind='carrier'}
    nativeDamageImages.set(key,im);
    while(nativeDamageImages.size>6)nativeDamageImages.delete(nativeDamageImages.keys().next().value);
    return im.complete&&im.naturalWidth>0?im:null;
  }
  // Stable model-space damage anchors follow the ship through every heading and berth.
  const breaks=[[34,12,12],[-26,-15,9],[9,20,6],[-43,10,11],[36,-16,8],[-15,19,3],[56,2,9],[1,-19,12],[-48,-9,8]];
  function damagedHull(sprite,stage,frame,id,ox,oy){
    let cached=scars.get(sprite);
    if(cached?.stage===stage)return cached.image;
    const image=document.createElement('canvas');image.width=sprite.width;image.height=sprite.height;
    const g=image.getContext('2d');g.drawImage(sprite,0,0);
    const yaw=frame*2*Math.PI/frames,a=Math.SQRT2*Math.cos(yaw),b=Math.SQRT2*Math.sin(yaw);
    const patch=(points,color)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
    for(let n=0;n<stage;n++){
      const [u,v,z]=breaks[n],[x,y]=project(a,b,u,v,z);
      g.save();g.translate(Math.round(x-ox),Math.round(y-oy));g.scale(1+(stage-n)*.065,1+(stage-n)*.055);
      g.globalCompositeOperation='source-atop';
      patch([[-6,-1],[-4,-4],[0,-2],[3,-5],[6,-1],[3,1],[4,4],[-2,2],[-5,3]],palette[id].deep);
      patch([[-5,1],[-1,0],[3,2],[6,0],[3,4],[-1,1]],palette[id].edge);
      g.globalCompositeOperation='destination-out';patch([[-4,-1],[-1,-3],[1,-1],[4,-2],[2,1],[-1,2]],'#000');
      g.restore();
    }
    image.coriumStaticSprite=true;image.coriumSpriteKind='carrier';scars.set(sprite,{stage,image});return image;
  }
  function ejectFragments(ctx,at,hits,clock,reduced,id){
    if(globalThis.CORIUM_VIEW?.particles===false)return;
    if(globalThis.CoriumPixi?.isRecording(ctx)){
      const items=[];for(const hit of hits){const age=clock-hit.at;if(age<0||age>=.72)continue;const t=age/.72,[u,v,z]=breaks[(hit.serial-1)%breaks.length],[cx,cy]=at(u,v,z),count=reduced?1:globalThis.CORIUM_VIEW?.quality==='low'?3:5;for(let i=0;i<count;i++){const a=hit.serial*1.73+i*2.4,r=(reduced?6:24+i*4)*t;items.push({x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r*.47+(reduced?4:32)*t*t-19*Math.sin(t*Math.PI),t,angle:a+t*(reduced?0:2),crystal:hit.lost>0&&i%2===0})}}
      globalThis.CoriumPixi.drawLocalVfx(ctx,'ship-fragments',{items,reduced,faction:id},clock);return;
    }
    for(const hit of hits){
      const age=clock-hit.at;if(age<0||age>=.72)continue;
      const t=age/.72,[u,v,z]=breaks[(hit.serial-1)%breaks.length],[cx,cy]=at(u,v,z);
      const count=reduced?1:globalThis.CORIUM_VIEW?.quality==='low'?3:5;
      ctx.save();ctx.globalAlpha=1-t*t;
      for(let i=0;i<count;i++){
        const crystal=hit.lost>0&&i%2===0,a=hit.serial*1.73+i*2.4;
        const r=(reduced?6:24+i*4)*t,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.47+(reduced?4:32)*t*t-19*Math.sin(t*Math.PI);
        ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(a+t*(reduced?0:2));
        ctx.fillStyle=crystal?'#b966eb':palette[id].deep;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(3,0);ctx.lineTo(0,5);ctx.lineTo(-2,1);ctx.closePath();ctx.fill();
        ctx.fillStyle=crystal?'#f9d0ff':palette[id].edge;ctx.fillRect(-1,-2,2,3);ctx.restore();
      }
      ctx.restore();
    }
  }
  function draw(ctx,{x,y,scale,axis,face,yaw,faction,side,time,lift=0,thrust=0,roll=0,hatch=0,reduced=false,overSea=true,integrity=1,impacts=[],sinking=0,siteGround=false}){
    if(!(scale>0))return;
    const id=Object.hasOwn(palette,faction)?faction:'union',clock=Number.isFinite(time)?time:0;
    yaw??=Math.atan2(face*axis,face);
    const frame=(Math.round(yaw*frames/(2*Math.PI))%frames+frames)%frames;
    const a=Math.SQRT2*Math.cos(yaw),b=Math.SQRT2*Math.sin(yaw);
    berths??=loadMotionSheet('./territos/v17/figures/berths.webp');
    const resting=frame%16===8,hasBerths=berths.complete&&berths.naturalWidth>0;
    const image=resting&&hasBerths?null:preload(id);
    const full=image?.complete&&image.naturalWidth>0;
    const k=(Math.round((frame-8)/16)*16+8+frames)%frames;
    const native=globalThis.CoriumPixi?.isRecording(ctx);
    let sprite,sourceRect,ox=0,oy=0;
    if(!full&&hasBerths){
      const row=[(k-8)/16*width,berthRows[id]*height,width,height];
      if(native){sprite=berths;sourceRect=row}
      else sprite=motionCutout(views,id+'|dock|'+k,berths,...row,40);
    }else if(full){
      const [sx,sy,w,h,left,top]=HullViews[id][frame];
      if(native){sprite=image;sourceRect=[sx,sy,w,h]}
      else sprite=motionCutout(views,id+'|'+frame,image,sx,sy,w,h,40);
      ox=left;oy=top;
    }else if(!native&&berths.complete&&image?.complete){
      // Both network assets failed. The original geometry remains available offline.
      const key=id+'|'+k;
      if(!sprites.has(key))sprites.set(key,bakeHeading(id,k));
      sprite=sprites.get(key);
    }
    const {bob,lean}=floating(id,side||0,clock,lift,roll,reduced);
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    const at=(u,v,z)=>{const p=project(a,b,u,v,z);return [p[0]-originX,p[1]-originY]};
    function path(coords,ink,closed=false,weight=1){
      ctx.beginPath();coords.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      if(closed){ctx.closePath();ctx.fillStyle=ink;ctx.fill();}
      else{ctx.lineWidth=weight;ctx.strokeStyle=ink;ctx.stroke();}
    }
    const footprint=[[-92,-5],[-76,-19],[-33,-22],[35,-21],[75,-16],[98,0],[78,13],[40,22],[-57,23],[-82,14]];
    // Keel and ground shadow are separated by the docking altitude. There is no wake.
    if(overSea||siteGround){
      const ground=footprint.map(([u,v])=>{const p=at(u,v,siteGround?-16:-33);return [p[0]+13,p[1]+3]});
      const penumbra=1.02+Math.max(0,-bob)*.002;
      path(ground.map(([u,v])=>[u*penumbra,v+2]),'rgba(3,17,27,.18)',true);
      ctx.globalAlpha=.94+Math.min(0,bob)*.014;
      path(ground,'rgba(2,13,24,.50)',true);
      path(ground.map(([u,v])=>[u*.87+1,v*.87+3]),'rgba(2,13,22,.36)',true);
    }
    if(native&&!reduced&&globalThis.CORIUM_VIEW?.particles!==false){const items=[];for(let j=0;j<(globalThis.CORIUM_VIEW?.quality==='low'?2:5);j++){const f=(clock*(.46+thrust*.7)+j*.37)%1,[x,y]=at(-54+j*22,-13,-20);items.push({x,y,f})}globalThis.CoriumPixi.drawLocalVfx(ctx,'ship-wake',{items,reduced,faction:id,overSea,thrust,worn:1-integrity},clock)}
    if(!native&&!reduced&&globalThis.CORIUM_VIEW?.particles!==false){
      const worn=1-integrity;
      for(let j=0;j<(globalThis.CORIUM_VIEW?.quality==='low'?2:5);j++){
        const f=(clock*(.46+thrust*.7)+j*.37)%1,[x,y]=at(-54+j*22,-13,-20);
        ctx.save();ctx.globalAlpha=(.11+.17*thrust)*Math.sin(f*Math.PI);
        if(overSea){ctx.strokeStyle='#b9eeee';ctx.lineWidth=1.45;
          ctx.beginPath();ctx.ellipse(x,y,4+20*f,2+6*f,0,.1,2.85);ctx.stroke()}
        else{ctx.fillStyle='#dbc8ae';ctx.fillRect(x-(5+26*thrust)*f,y+6*f,3+f*3,1.7)}
        if(worn>.35){
          ctx.globalAlpha=.2*worn*Math.sin(f*Math.PI);ctx.fillStyle='#383b43';
          ctx.beginPath();ctx.arc(x+f*11,y-37-21*f,3+f*7,0,Math.PI*2);ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha=1;ctx.translate(0,bob);ctx.rotate(lean);
    // Sample the final translation at subpixel precision; the hull itself is baked pixel art.
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
    const jets=id==='union'?[[-48,-26],[-48,26],[38,-26],[38,26]]:id==='black_comet'?[[-45,-26],[45,24]]:[[-32,13],[32,-13]];
    const plume=id==='astra'?'127,244,165':id==='black_comet'?'255,163,75':'89,219,250';
    if(native){const items=jets.map(([u,v])=>{const [x,y]=at(u,v,-2.8);return {x,y,length:17+thrust*13+2.6*Math.sin(clock*6+u)-bob*.20}});globalThis.CoriumPixi.drawLocalVfx(ctx,'ship-plume',{items,reduced,faction:id},clock)}
    else for(const [u,v] of jets){
      const [px,py]=at(u,v,-2.8),length=17+thrust*13+2.6*Math.sin(clock*6+u)-bob*.20;
      const light=ctx.createLinearGradient(px,py,px,py+length);
      light.addColorStop(0,'rgba('+plume+',.91)');light.addColorStop(.48,'rgba('+plume+',.44)');light.addColorStop(1,'rgba('+plume+',0)');
      path([[px-2.8,py],[px+2.8,py],[px+1.5,py+length],[px-1.4,py+length+1]],light,true);
      ctx.fillStyle='rgba('+plume+',.7)';ctx.fillRect(Math.round(px),Math.round(py+length+2),1,1.5);
    }
    if(sprite){
      const stage=Math.min(9,Math.ceil((1-integrity)*9));
      if(native&&sourceRect){
        if(stage>0)sprite=nativeDamage(id,stage,!full)||sprite;
        const [sx,sy,w,h]=sourceRect;
        ctx.drawImage(sprite,sx,sy,w,h,ox-originX,oy-originY,w,h);
      }else{
        if(stage>0)sprite=damagedHull(sprite,stage,full?frame:k,id,ox,oy);
        ctx.drawImage(sprite,ox-originX,oy-originY);
      }
    }
    if(hatch>.01){
      const door=[[-14,-3],[4,-3],[4,3],[-14,3]].map(([u,v])=>at(u,v,21));
      path(door,'#17242b',true);const lamp=at(-5,2,22);
      ctx.fillStyle=side?'#ffd498':'#caffd9';ctx.fillRect(lamp[0]-4,lamp[1],8*hatch,1.8);
    }
    if(native){const items=jets.filter(([u,v])=>v*a>=0).map(([u,v])=>{const [x,y]=at(u,v,-4.5);return {x,y}});globalThis.CoriumPixi.drawLocalVfx(ctx,'ship-flare',{items,reduced,faction:id},clock)}
    else for(const [u,v] of jets){
      if(v*a<0)continue;
      const [px,py]=at(u,v,-4.5);
      const flare=ctx.createRadialGradient(px,py+1,0,px,py+1,6);
      flare.addColorStop(0,'rgba('+plume+',.92)');flare.addColorStop(.36,'rgba('+plume+',.48)');flare.addColorStop(1,'rgba('+plume+',0)');
      ctx.fillStyle=flare;ctx.fillRect(px-6,py-5,12,12);
      ctx.fillStyle=id==='astra'?'#daffd9':id==='union'?'#c6fbff':'#fff1b8';ctx.fillRect(px-1.9,py,3.8,1.3);
    }
    if(native&&sinking>0&&!reduced){const items=[];for(let j=0;j<5;j++){const f=(sinking-j*.12)/.48;if(f<=0||f>=1)continue;const [x,y]=at(-61+29*j,(j%2-.5)*15,21);items.push({x,y,f,r:Math.sin(f*Math.PI)*(13+j%3*4),seed:j})}globalThis.CoriumPixi.drawLocalVfx(ctx,'ship-sink',{items,reduced,faction:id},clock)}
    else if(sinking>0&&!reduced){
      for(let j=0;j<5;j++){
        const f=(sinking-j*.12)/.48;if(f<=0||f>=1)continue;
        const [x,y]=at(-61+29*j,(j%2-.5)*15,21);
        const r=Math.sin(f*Math.PI)*(13+j%3*4);
        ctx.save();ctx.globalAlpha=.8*(1-f);
        ctx.fillStyle='#493f45';ctx.beginPath();ctx.arc(x+f*5,y-19*f,r,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#ffc376';ctx.fillRect(x-r*.38,y-r*.70,r*.73,r);
        ctx.fillStyle='#fff0b7';ctx.fillRect(x-r*.17,y-r*.40,r*.36,r*.5);ctx.restore();
      }
    }
    if(id!=='astra') {
      const u=id==='union'?-55:-54, v=id==='union'?-2:-3, z=id==='union'?52:53.2;
      const [px,py]=at(u,v,z);
      const breeze=Math.sin(clock*3+thrust*.9)+thrust;
      path([[px,py],[px+5,py+.7+breeze*.4],[px+11,py-.5-breeze*.6],[px+8,py+2.1],[px+10,py+3.2+breeze*.5],[px+4,py+4.3],[px,py+3.1]],id==='union'?'#76b9cd':'#c05c42',true);
      path([[px+.4,py],[px+4.5,py+.8+breeze*.4]],id==='union'?'#bce0db':'#e2a778',false,.7);
    }
    for(const [u,v,z] of [[69,-8,19.4],[-78,9.2,20]]) {
      const p=at(u,v,z);ctx.fillStyle=side===0?'#9be5e4':'#f8ad80';
      ctx.globalAlpha=.65+.35*Math.cos(clock*2.5+(u>0?0:1));
      ctx.fillRect(Math.round(p[0]),Math.round(p[1]),1.5,1.2);
    }
    // Same faction can fight on both sides; hull markings therefore encode team by shape.
    ctx.globalAlpha=1;
    const [mx,my]=at(28,-1,24);
    ctx.strokeStyle='#192b32';ctx.lineWidth=3.5;
    if(side===0){
      for(const d of [-2,1]){ctx.strokeRect(mx+d,my,1,4);ctx.fillStyle='#defff2';ctx.fillRect(mx+d,my,1,4)}
    }else{
      path([[mx-3,my],[mx,my+4],[mx+3,my]],'#2f2829',false,3.7);
      path([[mx-3,my],[mx,my+4],[mx+3,my]],'#ffd3ac',false,1.6);
    }
    ejectFragments(ctx,at,impacts,clock,reduced,id);
    ctx.restore();
  }
  return {draw,preload,bakeHeading,floating};
})();
