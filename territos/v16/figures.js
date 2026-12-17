/* Orthographic miniatures. Dimensions are in battlefield pixels at 1× zoom.
   The sprite cache contains the rendered poses, not adjacent atlas portraits. */
const FigureArt = (() => {
  const sprites = new Map();
  const palettes = {
    union: {
      armor: '#426c91', light: '#719bc3', dark: '#253d55', metal: '#8a9eaa',
      cloth: '#39434b', ink: '#192431', trim: '#dac29a', glow: '#80ebed'
    },
    black_comet: {
      armor: '#a74039', light: '#d75e49', dark: '#633437', metal: '#907665',
      cloth: '#53494b', ink: '#2c2733', trim: '#d5a25f', glow: '#ffab72'
    },
    astra: {
      armor: '#577452', light: '#93a56a', dark: '#4f4135', metal: '#a78961',
      cloth: '#465d51', ink: '#2a3636', trim: '#dbc498', glow: '#90f8bf'
    }
  };
  const humanSkin = ['#be8566','#694534','#ba8b6f','#b88c71','#a56e50','#d0a48c','#936648','#d6a287','#c69b86','#aa7956','#cfa381','#b78a66','#76503b','#aa8061','#bd9477','#ae7e60','#976951','#67432f','#d7a98d','#936c55'];
  const sylvanSkin = ['#baa991','#ae8f80','#c5bca4','#acb4aa','#c3b3a0'];
  const roles = ['수호','돌격','화력','제어','지원'];
  const stride = [0, .72, 1, .45, 0, -.72, -1, -.45];
  const canvasWidth = 98, canvasHeight = 91, originX = 43, originY = 78, resolution = 1.42;
  const colors = new Map();
  function rgb(color) {
    if (!colors.has(color)) {
      const number = Number.parseInt(color.slice(1),16);
      colors.set(color,[number>>16,(number>>8)&255,number&255]);
    }
    return colors.get(color);
  }
  const clampByte = v => Math.max(0,Math.min(255,v));
  const octagon = [[-.5,-.76],[.5,-.76],[1,-.38],[1,.38],[.5,.76],[-.5,.76],[-1,.38],[-1,-.38]];
  const cutBox = [[-.72,-1],[.72,-1],[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72],[-1,-.72]];

  const trooperScale=.72;
  function projectPoint([x,y,z],direction,spine) {
    if(spine){
      const dz=z-17,ox=x;
      x=ox*spine.cos+dz*spine.sin;
      z=17+dz*spine.cos-ox*spine.sin;
    }
    return [originX+(x*.82+y*.57)*direction*resolution,
            originY+(x*.30-y*.427-z*.853)*resolution,x*.49-y*.70+z*.519];
  }
  function spineRotation(angle) {
    return {sin:Math.sin(angle),cos:Math.cos(angle)};
  }

  class Miniature {
    constructor(direction,serial) {
      this.direction = direction;
      this.serial = serial;
      this.image = new ImageData(canvasWidth,canvasHeight);
      this.depth = new Float32Array(canvasWidth*canvasHeight).fill(-Infinity);
    }
    project(point) {
      return projectPoint(point,this.direction,this.spine);
    }
    face(points,color) {
      const p=points[0], q=points[1], r=points[2];
      const a=[q[0]-p[0],q[1]-p[1],q[2]-p[2]], b=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];
      const nx=a[1]*b[2]-a[2]*b[1], ny=a[2]*b[0]-a[0]*b[2], nz=a[0]*b[1]-a[1]*b[0];
      if(nx*.49-ny*.70+nz*.519<=.0001) return;
      const length=Math.hypot(nx,ny,nz);
      const lampX=this.direction===1?-.38:.63, lampY=this.direction===1?-.71:.04;
      const lit=Math.max(0,(nx*lampX+ny*lampY+nz*.75)/length);
      const amount=.56+.46*lit+.13*Math.max(0,nz/length);
      const base=rgb(color);
      const cr=clampByte(base[0]*amount+3*lit),cg=clampByte(base[1]*amount+1),cb=clampByte(base[2]*amount+5*(1-lit));
      const verts=points.map(v=>this.project(v));
      for(let i=1;i<verts.length-1;i++) this.triangle(verts[0],verts[i],verts[i+1],cr,cg,cb);
    }
    triangle(a,b,c,r,g,blue) {
      const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],area=ux*vy-uy*vx;
      if(Math.abs(area)<.02) return;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(canvasWidth-1,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(canvasHeight-1,Math.ceil(Math.max(a[1],b[1],c[1])));
      const image=this.image.data;
      for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
        const dx=x+.5-a[0],dy=y+.5-a[1],u=(dx*vy-dy*vx)/area,v=(ux*dy-uy*dx)/area;
        if(u<-.002||v<-.002||u+v>1.002) continue;
        const index=y*canvasWidth+x,z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
        if(z<this.depth[index]) continue;
        this.depth[index]=z;
        const pat=(x*23+y*37+this.serial*11)%83;
        const grain=pat===2?11:pat<6?-9:((x+y)&1)?1:-1;
        const offset=index*4;
        image[offset]=r+grain;image[offset+1]=g+grain;image[offset+2]=blue+grain;image[offset+3]=255;
      }
    }
    shell(rows,color,section=cutBox) {
      const rings=rows.map(([x,y,z,rx,ry])=>section.map(([a,b])=>[x+a*rx,y+b*ry,z]));
      for(let k=1;k<rings.length;k++) {
        const low=rings[k-1],hi=rings[k];
        for(let i=0;i<hi.length;i++) {
          const j=(i+1)%hi.length;
          this.face([low[i],low[j],hi[j],hi[i]],color);
        }
      }
      this.face(rings.at(-1),color);
    }
    block(x,y,z,length,width,height,color,bevel=.45) {
      const a=length/2,b=width/2,cut=Math.min(a*.35,b*.35,height*.32,bevel);
      this.shell([[x,y,z,a-cut,b-cut],[x,y,z+cut,a,b],[x,y,z+height-cut,a,b],[x,y,z+height,a-cut,b-cut]],color);
    }
    rod(start,end,r,color,tip=r) {
      const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2],len=Math.hypot(dx,dy,dz);
      if(!len) return;
      const d=[dx/len,dy/len,dz/len],h=Math.hypot(dx,dy);
      const u=h?[-dy/h,dx/h,0]:[1,0,0],v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
      const ring=(p,rad)=>Array.from({length:6},(_,i)=>{
        const theta=i*Math.PI/3,ca=Math.cos(theta)*rad,sa=Math.sin(theta)*rad;
        return p.map((w,k)=>w+ca*u[k]+sa*v[k]);
      });
      const lo=ring(start,r),hi=ring(end,tip);
      for(let i=0;i<6;i++) this.face([lo[i],lo[(i+1)%6],hi[(i+1)%6],hi[i]],color);
      this.face(hi,color);this.face(lo.reverse(),color);
    }
    finish() {
      const canvas=document.createElement('canvas');
      canvas.width=canvasWidth;canvas.height=canvasHeight;
      canvas.getContext('2d').putImageData(this.image,0,0);
      return canvas;
    }
  }

  function legs(m,p,wide,step,lift,astra,pirate,serial,crouch=0) {
    for(const side of [-1,1]) {
      const y=side*wide,stepX=side*step*4, ankleZ=side*step<-.3?1.5:0;
      const mech=pirate && side===(serial%2?1:-1);
      m.block(stepX+1.25,y,ankleZ,7.9,4.3,2,p.ink);
      m.block(stepX+1.6,y,ankleZ+1.6,6.9,4.4,2.5,mech?p.metal:p.dark);
      m.block(stepX+4.6,y,ankleZ+1.3,1.7,4.1,1.8,p.metal);
      const foot=[stepX-.4,y,ankleZ+3.7],knee=[1.4+stepX*.6+crouch*.8,y+.4*side,10+Math.max(0,-side*step)-crouch*.33],hip=[-.4,side*(wide-.7),18+lift];
      m.rod(foot,knee,mech?1.3:2.3,mech?p.metal:p.cloth,mech?1.2:2.55);
      m.rod(knee,hip,2.5,p.cloth,3.1);
      m.block(knee[0]+.65,knee[1],knee[2]-1.8,4.3,4.8,3.8,p.armor,1);
      m.block(knee[0]+1.95,knee[1]-.3,5.1+ankleZ,1.1,2.6,4,p.light);
      m.block(.45+stepX*.25,side*(wide+.6),13+lift,4,2.5,3.7,astra?p.dark:p.dark);
      if(mech) m.rod([stepX+.8,y-1.3,3.4],[knee[0]+1.3,y-1.3,8.7],.75,p.trim);
    }
  }

  function body(m,p,role,serial,bodyZ,heavy,astra,pirate) {
    const width=heavy?7.1:5.5;
    m.block(0,0,bodyZ-4.3,6.5,width*1.24,5.2,p.cloth,1);
    m.shell([[0,0,bodyZ,2.6,width*.64],[-.2,0,bodyZ+2,3.6,width*.9],[.2,0,bodyZ+9,4.15,width],[0,0,bodyZ+10.5,2.8,width*.64]],p.armor);
    m.block(0,0,bodyZ-1.1,7.2,width*1.75,2.1,p.ink);
    m.block(3.5,0,bodyZ-.7,1.35,3,1.45,p.trim);
    for(const flank of [-1,1]) {
      m.block(1.5,flank*(width-.5),bodyZ-1.8,2.8,2.8,3.3,astra?p.metal:p.dark);
      m.rod([3.25,flank*(width*.77),bodyZ+8.4],[3.6,flank*(width*.4),bodyZ+1],.57,pirate?p.trim:p.dark);
    }
    m.block(3.5,-1.6,bodyZ+5.6,1.5,width*.82,2.9,p.light);
    m.block(4.3,-2.2,bodyZ+6.5,.65,2.15,.85,p.glow,.13);
    if(astra) {
      for(let i=0;i<3;i++) m.rod([3.7,-4+i*1.3,bodyZ+3.1],[2.9,-1+i*1.3,bodyZ+8.6],.42,p.metal);
    } else {
      for(let i=0;i<3;i++) m.block(-.5,-width+.2,bodyZ+2.4+i*1.2,3.05,1.1,.55,p.dark,.1);
    }
    // Field pack: a distinct radio, medical rig, feed box or compact power cell.
    const tall=role===3||role===4;
    m.block(-4.65,0,bodyZ+.25,4.1,tall?8.4:7.8,tall?10.9:7.4,p.dark,1.1);
    m.block(-6.4,-.55,bodyZ+1.2,1.8,6.3,tall?8.2:5.5,role===4?p.metal:p.armor);
    if(role===3) {
      for(let i=0;i<2;i++) {
        const y=-3.6+i*6.3;
        m.rod([-5,y,bodyZ+8.4],[-7.5-i*2,y,bodyZ+17+i*3],.61,p.metal,.36);
        m.block(-7.5-i*2,y,bodyZ+16.6+i*3,.95,1.1,1.5,p.glow);
      }
    } else if(role===4) {
      for(let i=0;i<2;i++){
        const y=-3.5+i*6.4;
        m.rod([-5.2,y,bodyZ+2],[-5.2,y,bodyZ+12.3+i*.75],1.47,astra?p.armor:p.metal);
        m.block(-5.2,y,bodyZ+9.5,2.6,2.4,1.2,p.glow);
      }
      m.block(-5.8,-4.25,bodyZ+3.8,2.4,1.05,3.5,p.trim);
    } else if(role===2 && serial%4===2) {
      m.rod([-5,2.3,bodyZ+3.2],[-9,2.3,bodyZ+18],2.3,p.ink,2.6);
      m.rod([-8.1,2.3,bodyZ+14.1],[-9.3,2.3,bodyZ+18.7],2.73,p.metal);
    }
    m.block(.4,0,bodyZ+9.1,5.8,6.3,2.7,p.ink,.8);
  }

  function antlers(m,p,z,serial) {
    for (const side of [-1,1]) {
      const spread=1.1+(serial%4)*.7;
      const base=[1.9,side*2.35,z+6];
      const joint=[.4,side*(3.9+spread),z+10.1];
      const crown=[-1.8-(serial%3)*.45,side*(4.8+spread),z+12.4+serial%3];
      m.rod(base,joint,1.02,p.metal,.78);
      m.rod(joint,crown,.79,p.trim,.29);
      m.rod(joint,[1.3,side*(5.2+spread),z+12.3],.68,p.trim,.23);
      if(serial%3!==0) m.rod(crown,[crown[0]-.95,crown[1]+side*.9,crown[2]+1.8],.43,p.trim,.15);
    }
  }
  function head(m,p,serial,z,astra,pirate,trooper) {
    const skin=astra?sylvanSkin[serial%5]:humanSkin[serial%20];
    const enclosed=trooper||(!astra && ![2,7,8,10,12,14,16,18].includes(serial%20));
    m.shell([[1,0,z,2.15,2.6],[1.5,0,z+1.65,3,3.25],[1.1,0,z+5.3,3.05,3.4],[.65,0,z+6.3,2.5,2.9]],skin,octagon);
    m.block(4,0,z+2.9,1.25,1.3,1.6,skin);
    m.block(3.95,-1.55,z+3.75,.62,1.25,.8,p.ink,.08);
    if(astra) {
      const hair=serial%3===1?'#c1b396':p.dark;
      m.shell([[.3,0,z+4.3,3.6,3.7],[.1,0,z+6.7,3.7,3.7],[-.3,0,z+7.65,2.2,2.5]],hair,octagon);
      m.rod([.7,-2.6,z+3.2],[-1.3,-5,z+5.4],1.2,skin,.22);
      m.rod([.7,2.6,z+3.2],[-1.3,5,z+5.4],1.2,skin,.22);
      m.rod([-2.2,-1.6,z+5.6],[-3.2,-2.1,z-1.8],1.4,hair,.6);
      antlers(m,p,z,serial);
    } else if(enclosed) {
      m.shell([[.3,0,z+3,3.5,4.2],[-.15,0,z+5.9,4.2,4.65],[-.3,0,z+7.35,3.6,4.05],[-.4,0,z+8.05,2.35,2.7]],p.armor,octagon);
      m.block(4,-.1,z+3.9,1.3,6.1,1.95,p.ink,.36);
      m.block(4.7,-.75,z+4.75,.6,3.75,.77,p.glow,.12);
      m.block(.1,-3.55,z+1.8,3,1.65,3.1,p.dark);
      m.block(-.2,0,z+7.65,3.5,1.25,.65,pirate?p.trim:p.light,.16);
      if(pirate && serial%2) m.rod([-1.5,-2,z+7.2],[-2.2,-2.5,z+9.5],.8,p.trim,.2);
    } else {
      const hair=serial%5===0?'#a09d9e':serial%7===0?'#ad6f47':'#3e3437';
      m.shell([[0,0,z+4.7,3.5,3.8],[-.1,0,z+6.6,3.55,3.65],[-.4,0,z+7.35,2.65,2.65]],hair,octagon);
      if(serial%3===1) m.rod([-2.4,0,z+5.8],[-4.75,0,z+1.7],1.8,hair,1.15);
      if(pirate||serial%3===0) {
        m.block(2,-2.8,z+3.6,3.2,1.75,2.1,p.dark);
        m.block(3.5,-3.1,z+4.1,.8,1,.82,p.glow,.1);
      }
    }
  }

  function foremanStandard(m,p,faction,z) {
    // The back-mounted standard tilts with the rig through the mining and hauling poses.
    const top=z+23;
    m.rod([-4,2,z+6],[-5,2,top],1.1,p.metal,.9);
    if(faction==='astra'){
      m.rod([-5,2,top-7],[-11,2,top],1.3,p.trim,.55);
      m.face([[-11,2,top],[-16,2,top+1],[-13,2,top-4],[-9,2,top-5]],p.glow);
      m.rod([-5,2,top-4],[-2,2,top+2],1.05,p.trim,.4);
    }else if(faction==='black_comet'){
      m.face([[-5,2,top],[-16,2,top-2],[-11,2,top-4],[-14,2,top-7],[-5,2,top-6]],p.light);
      m.block(-6,1,top-1,4,3,2.5,'#e2ab56');
    }else{
      m.face([[-5,2,top],[-16,2,top],[-13,2,top-3],[-16,2,top-6],[-5,2,top-6]],'#e2cc8e');
      m.face([[-5,1.7,top-2],[-13,1.7,top-2],[-12,1.7,top-4],[-5,1.7,top-4]],p.dark);
    }
  }
  function equipment(m,p,role,serial,z,melee,swing=0,recoil=0) {
    const shoulder = [0,-6.4,z+8], elbow = [3.5-swing*2,-8.2,z+3+recoil], wrist = [7-swing*1.85-recoil*2,-6.4,z+4+recoil];
    m.rod(shoulder,elbow,2.1,p.cloth,2.45);m.rod(elbow,wrist,1.7,p.dark,1.65);
    m.block(0,-6.1,z+7,5.8,4.8,4.9,p.armor,.85);
    m.block(.9,-7.65,z+9.5,3.4,.75,1.6,p.light,.15);
    m.rod([0,6.1,z+8],[3.3,7.2,z+2.6],2.15,p.armor,1.95);
    m.rod([3.3,7.2,z+2.6],[7,2.3,z+4],1.7,p.dark,1.5);
    if(role===0) {
      m.block(4,-9.2,z-5,3.8,3.4,16.5,p.dark);
      m.block(5.1,-9.5,z-4.4,3.2,3.5,14,p.armor,.75);
      m.block(5.2,-11.25,z+.6,2.9,.45,5.4,p.trim,.12);
    }
    if(melee) {
      m.rod([4,-5,z+2],[12,-4,z+5],1.2,p.metal,.95);
      m.rod([10,-4,z+5],[18+serial%3,-3,z+12],1.5,p.light,.3);
    } else {
      const l=role===2?17:10+serial%3;
      m.block(8,-4,z+4.1,l,3.4,3.1,p.ink,.5);
      m.block(9,-4,z+6.2,l*.58,3.4,1.25,p.metal,.2);
      m.rod([10,-4,z+5.4],[10+l,-4,z+5.4],.86,p.metal);
      m.block(10+l,-4,z+4.3,2.8,2.5,2.25,p.dark);
    }
  }

  // One stroke runs from pickup to overhead anticipation, contact at 64%, then recovery.
  // Rows hold normalized time, tool pitch, hand X/Z and upper-body rotation.
  const strokes = [
    [0, .54, 9, 23, .06], [.24, 2.11, 4.5, 28, -.07],
    [.43, 2.32, 3.5, 30, -.12], [.51, 1.87, 7, 29, -.02],
    [.59, .45, 12, 24, .14], [.64, -.51, 14.5, 21.5, .21],
    [.71, -.51, 14.5, 21.5, .21], [.84, -.38, 11, 19.8, .19],
    [1, .54, 9, 23, .06]
  ];
  function strokePose(t) {
    const i=strokes.findIndex(row=>row[0]>=t);
    if(i<=0)return strokes[0];
    const a=strokes[i-1],b=strokes[i],mix=(t-a[0])/(b[0]-a[0]);
    return a.map((value,k)=>value+(b[k]-value)*mix);
  }

  const miningFrames=[0,.08,.16,.24,.31,.37,.43,.48,.53,.58,.61,.64,.71,.77,.84,.92];
  function strokeFrame(t) {
    for(let i=miningFrames.length-1;i>0;i--)if(t>=miningFrames[i])return i;
    return 0;
  }
  function toolShaft(pose) {
    const [,pitch,hx,hz]=pose,cs=Math.cos(pitch),sn=Math.sin(pitch);
    return (s,w=0,y=0)=>[hx+cs*s-sn*w,-3+y,hz+sn*s+cs*w];
  }
  const toothEnds={union:[16.3,-10],black_comet:[15.6,-10],astra:[19,-9]};
  const contactPose=strokePose(.64),contactShaft=toolShaft(contactPose);
  const contactOffsets=Object.fromEntries(Object.entries(toothEnds).map(([faction,tip])=>{
    const [px,py]=projectPoint(contactShaft(...tip),1,spineRotation(contactPose[4]));
    return [faction,{x:(px-originX)*trooperScale/resolution,y:(py-originY)*trooperScale/resolution}];
  }));
  function miningContact(faction,facing,scale=1) {
    const o=contactOffsets[faction]||contactOffsets.union;
    return {x:o.x*(facing<0?-1:1)*scale,y:o.y*scale};
  }

  function workingArm(m,p,side,elbow,hand,z) {
    const shoulder=[0,side*5.5,z+8];
    m.rod(shoulder,elbow,2.65,p.cloth,2.25);
    m.rod(elbow,hand,2.15,p.armor,1.55);
    m.block(shoulder[0],shoulder[1],shoulder[2]-1.35,5.2,4.4,3.8,p.light,.8);
    m.block(hand[0],hand[1],hand[2]-1.25,3.3,3.4,2.85,p.dark,.6);
  }

  function miningRig(m,p,faction,pose,z) {
    const [, ,hx,hz]=pose,tool=toolShaft(pose);
    // s walks the shaft, w runs across its head. Two hands actually meet the grip.
    const grip=tool(0), high=tool(7.5);
    workingArm(m,p,-1,[hx*.38,-8.2,Math.min(z+9,hz-3)],grip,z);
    workingArm(m,p,1,[hx*.43+3,5.9,Math.min(z+12,high[2]-3)],high,z);
    const astra=faction==='astra';
    m.rod(tool(-6),tool(22),1.14,astra?'#8d7154':'#94a4a9',.86);
    m.rod(tool(-6),tool(-2.1),1.36,p.dark);
    m.rod(tool(2.4),tool(5.8),1.26,p.dark);
    if(astra){
      // Forked living-wood mattock with a jade bud set into the crotch.
      m.rod(tool(17),tool(21,-1),2.15,'#ad8657',1.55);
      for(const sign of [-1,1]){
        m.rod(tool(20),tool(23,sign*4),1.8,'#bf9a68',1.16);
        m.rod(tool(23,sign*4),sign<0?tool(...toothEnds.astra):tool(19,9),1.18,'#9cd3a0',.32);
      }
      m.rod(tool(19,0,-.35),tool(23.6,0,-.35),1.58,'#aef7c8',.3);
    }else if(faction==='black_comet'){
      // Salvaged breaker with a blunt counterweight, brass collar and an offset tooth.
      m.rod(tool(17),tool(20.5),2.36,'#c29a5d');
      m.rod(tool(20,4.7),tool(20,-1),3.3,'#935646',2.65);
      m.rod(tool(20,5.8),tool(20,3.8),3.55,'#d69a6c');
      m.rod(tool(20,-1),tool(18,-7),2.65,'#c9b1a0',1.12);
      m.rod(tool(18,-7),tool(...toothEnds.black_comet),1.15,'#ead0a5',.32);
    }else{
      // Standard expedition pick: squared socket, bright chisel and long steel beak.
      m.rod(tool(17.5),tool(20.9),1.96,'#45708a');
      m.rod(tool(20,-1.9),tool(19.7,4.4),2.40,'#b8d6dd');
      m.rod(tool(19.7,4.4),tool(17.1,8.1),1.65,'#d3e7e5',.7);
      m.rod(tool(20,-1.9),tool(19.6,-5.8),2.05,'#98b4c1',1.3);
      m.rod(tool(19.6,-5.8),tool(...toothEnds.union),1.3,'#cbdde1',.28);
    }
  }

  function oreChunk(m,x,y,z,r,h,lean) {
    // Deliberately share the amethyst, rose and ice-pink range with the actual deposit.
    m.shell([[x,y,z,r*.56,r*.48],[x+lean*.45,y,z+h*.32,r,r*.83],
      [x+lean,y,z+h*.74,r*.89,r*.71]],'#dc77fb',octagon);
    m.shell([[x+lean,y,z+h*.74,r*.89,r*.71],[x+lean*1.34-.5,y-.4,z+h,.14,.13]],'#ffd0ff',octagon);
  }

  function haulRig(m,p,faction,z,step,pickup) {
    // The load shares the torso transform and moves as one rigid unit between the hands.
    const astra=faction==='astra',pirate=faction==='black_comet';
    const hx=pirate?8.8:11.6,hy=pirate?-5:0;
    const floor=z+(pirate?.4:astra?-7.5:-6.4)-Math.abs(step)*.45-(1-pickup)*6;
    const w=pirate?5.9:6.3,d=astra?5.9:6.25;
    const wood=astra?'#865f3f':pirate?'#755346':'#4b7187';
    m.block(hx,hy,floor,w*2,d*2,2.8,wood,1.1);
    oreChunk(m,hx-1.8,hy-1.9,floor+1.4,3.6,12.9,-2.2);
    oreChunk(m,hx+2,hy+.3,floor+1.2,4.2,16.5,1.9);
    oreChunk(m,hx+.6,hy+3.3,floor+1.4,2.45,9.9,2.3);
    if(astra){
      // Woven root sling. The curved ribs pass around the visible crystal tips.
      for(const sx of [-1,1])for(const sy of [-1,1]){
        const knot=[hx+sx*(w+.5),hy+sy*(d+.2),floor+5.1];
        m.rod([hx+sx*2,hy+sy*2,floor+.5],knot,1.2,'#b29766');
        m.rod(knot,[hx+sx*(w-.3),hy+sy*1.5,floor+10],.95,'#8a9b63',.66);
      }
    }else{
      const rail=pirate?'#cb9a62':'#c3d7db';
      for(const sy of [-1,1]){
        const y=hy+sy*d;
        m.block(hx,y,floor+1.5,w*2,1.6,3.1,wood,.45);
        m.rod([hx-w,y,floor+6],[hx+w,y,floor+6],.82,rail);
        for(const sx of [-1,1])m.rod([hx+sx*w,y,floor+1],[hx+sx*w,y,floor+6.7],1.06,rail);
      }
      if(pirate){
        m.rod([hx-w,hy-d,floor+1.8],[hx+w,hy-d,floor+6.6],1.08,'#d19a64');
      }else{
        m.block(hx+w,hy,floor+1,1.45,2.8,2.7,'#b3eceb',.2);
      }
    }
    workingArm(m,p,-1,[4,-8.5,z+(pirate?6:0)],[hx,hy-d,floor+5],z);
    workingArm(m,p,1,[4.4,7.6,z+1.3],[hx,hy+d,floor+5],z);
  }

  // Each source cell is a full-body miniature of the portrait with the same stable ID.
  // A narrow silhouette is allowed its natural width. Feet share the same placement anchor.
  const sheets = new Map();
  const cellSize = 120;
  function drawElite(ctx, unit, x, y, scale, facing, time, moving, firing, hit, groundShadow, pose) {
    const art=FactionRegistry.get(unit.faction).visuals, faction=art.rig, serial=FactionRegistry.index(unit.id);
    if (!Number.isInteger(serial) || serial < 0) return false;
    let sheet = sheets.get(faction);
    if (!sheet) {
      sheet = new Image();
      sheet.decoding = 'async';
      sheet.src = './territos/v17/figures/' + faction + '.webp';
      sheets.set(faction, sheet);
    }
    if (!sheet.complete || !sheet.naturalWidth) return false;
    const height = (art.heights?.[serial]||44) * scale;
    const step = moving ? Math.sin(time * 18 + serial) : 0;
    const recoil = firing ? 1.25 * scale : 0;
    const breath = !pose.reduced && groundShadow && !moving && !firing && !hit ? Math.sin(time*1.4+serial)*.024 : 0;
    const bounce = moving ? Math.abs(step)*1.8*scale : 0;
    ctx.save();
    ctx.translate(x, y);
    if(groundShadow){
      ctx.fillStyle = 'rgba(12,20,30,.34)';
      ctx.beginPath();
      ctx.ellipse(1.5 * scale, 1.4 * scale, height * .23, height * .075, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
    if(hit)ctx.filter='brightness(1.35)';
    if(typeof EliteMotion!=='undefined'&&EliteMotion.draw(ctx,unit,height,time,facing<0?-1:1,pose)){
      ctx.restore();return true;
    }
    ctx.scale(facing < 0 ? -1 : 1, 1+breath);
    ctx.rotate(step * .038);
    ctx.imageSmoothingEnabled = true;
    if (hit) ctx.filter = 'brightness(1.5)';
    ctx.drawImage(sheet, serial % 4 * cellSize, Math.floor(serial / 4) * cellSize, cellSize, cellSize,
      -height / 2 - recoil, -height - bounce + scale, height, height);
    ctx.restore();
    return true;
  }

  const fraction=n=>n-Math.floor(n);
  const crewSizes={idle:64,walk:24,carry:24,mine:30,pickup:16,deposit:16,fire:14,hit:10,death:22};
  const crewOffsets={},crewImages=new Map();
  let total=0;for(const [key,count] of Object.entries(crewSizes)){crewOffsets[key]=total;total+=count}
  const cw=62,ch=55;
  function crewStamp(faction,variant,action,frame){
    const foreman=variant===6,serial=foreman?1:variant,p=palettes[faction],pirate=faction==='black_comet',astra=faction==='astra';
    const cycle=['walk','carry','mine','idle'].includes(action);
    const t=frame/(crewSizes[action]-(cycle?0:1)),phase=t*Math.PI*2;
    const gait=action==='walk'||action==='carry',step=gait?Math.sin(phase)*(action==='carry'?.76:1):0;
    const breathing=action==='idle'?Math.sin(phase):0,fall=action==='death'?t*t*(3-2*t):0;
    const pickup=action==='pickup'?t*t*(3-2*t):action==='deposit'?1-t*t*(3-2*t):1;
    const load=['carry','pickup','deposit'].includes(action),work=action==='mine'?strokePose(t):null;
    const recoil=action==='fire'?Math.sin(Math.PI*Math.min(1,t*3))*(1-t):0;
    const hit=action==='hit'?Math.sin(Math.PI*t)*(1-t):0;
    const crouch=fall*9+(1-pickup)*4+hit*2.1;
    const lift=Math.abs(step)*.65-crouch;
    const m=new Miniature(1,serial),z=19+lift+breathing*.35;
    legs(m,p,work?4.15:3.65,step,lift,astra,pirate,serial,crouch);
    let lean=work?work[4]:load?(pirate?.16:-.095)+step*.06+(1-pickup)*.31:-step*.065+breathing*.018;
    lean+=fall*1.17-hit*.21-recoil*.16;
    m.spine=spineRotation(lean);
    body(m,p,1,serial,z,false,astra,pirate);
    m.spine=spineRotation(lean+(fall*.19-hit*.10+breathing*.012));
    head(m,p,serial,z+10.3,astra,pirate,true);
    if(foreman)foremanStandard(m,p,faction,z);
    m.spine=spineRotation(lean-step*.05+fall*.18);
    if(work)miningRig(m,p,faction,work,z);
    else if(load)haulRig(m,p,faction,z,step,pickup);
    else equipment(m,p,1,serial,z,false,step,recoil);
    return m.finish();
  }
  function crewAtlas(faction,variant){
    const sheet=document.createElement('canvas');sheet.width=16*cw;sheet.height=Math.ceil(total/16)*ch;
    const g=sheet.getContext('2d');g.imageSmoothingEnabled=false;
    for(const [key,count] of Object.entries(crewSizes))for(let i=0;i<count;i++){
      const n=crewOffsets[key]+i,stamp=crewStamp(faction,variant,key,i);
      g.drawImage(stamp,5,7,90,80,(n%16)*cw,Math.floor(n/16)*ch,cw,ch);
    }
    return sheet;
  }
  function crewImage(id){
    if(!crewImages.has(id)){
      if(crewImages.size>=14)crewImages.delete(crewImages.keys().next().value);
      const im=loadMotionSheet('./territos/v17/figures/'+id+'.webp');crewImages.set(id,im);
    }
    return crewImages.get(id);
  }
  function drawCrew(ctx,{x,y,scale,faction,foreman,variant=0,facing,time,pose,hit,groundShadow,mining,miningPhase,carrying,loadPhase,moving,stridePhase}){
    const key=faction+'-crew-'+(foreman?6:variant%6),im=crewImage(key);
    if(!im.complete||!im.naturalWidth)return false;
    const id=(variant||0)*.143;
    let action='idle',phase=pose.reduced?0:fraction(time/(4.2+id)+id+(pose.idleOffset||0));
    if(pose.fall!=null){action='death';phase=pose.fall}
    else if(pose.hitAge>=0&&pose.hitAge<.22){action='hit';phase=pose.hitAge/.22}
    else if(pose.attackAge>=0&&pose.attackAge<.19){action='fire';phase=pose.attackAge/.19}
    else if(mining){action='mine';phase=miningPhase}
    else if(carrying&&loadPhase<1){action='pickup';phase=loadPhase}
    else if(pose.deposit>=0&&pose.deposit<1){action='deposit';phase=pose.deposit}
    else if(carrying||moving){action=carrying?'carry':'walk';phase=moving?stridePhase:0}
    const count=crewSizes[action],frame=crewOffsets[action]+Math.min(count-1,Math.max(0,Math.floor(phase*count)));
    const size=trooperScale*scale/resolution;
    ctx.save();ctx.translate(x,y);ctx.scale(facing<0?-1:1,1);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
    if(groundShadow){ctx.fillStyle='rgba(12,26,35,.27)';ctx.beginPath();ctx.ellipse(2*size,1.5*size,(15+Math.abs(pose.walk||0))*size,5.1*size,.11,0,2*Math.PI);ctx.fill()}
    if(hit)ctx.filter='brightness(1.25)';
    if(action==='idle'&&!pose.reduced)ctx.scale(1,1+.022*Math.sin(phase*Math.PI*2));
    ctx.drawImage(im,(frame%16)*cw,Math.floor(frame/16)*ch,cw,ch,(5-originX)*size,(7-originY)*size,90*size,80*size);ctx.restore();
    return true;
  }
  function draw(ctx,{x,y,scale,unit,faction,trooper,facing,time=0,moving,firing,variant,hit,
                     carrying,foreman=false,mining=false,miningPhase,stridePhase,loadPhase=1,groundShadow=true,pose={}}) {
    if (unit && !trooper && drawElite(ctx,unit,x,y,scale,facing,time,moving,firing,hit,groundShadow,pose)) return;
    if(trooper&&drawCrew(ctx,{x,y,scale,faction,foreman,variant,facing,time,pose,hit,groundShadow,mining,miningPhase,carrying,loadPhase,moving,stridePhase}))return;
    const p=palettes[faction] || palettes.union;
    if(globalThis.CoriumPixi?.isRecording(ctx)){
      // A loading or missing atlas never triggers procedural Canvas texture generation.
      const k=scale*(trooper?5:10);
      ctx.save();ctx.translate(x,y);ctx.fillStyle=p.ink;ctx.fillRect(-k,-k*2,k*2,k*2);
      ctx.fillStyle=p.armor;ctx.fillRect(-k*.7,-k*1.7,k*1.4,k*1.4);
      ctx.fillStyle=p.glow;ctx.fillRect(-k*.45,-k*1.55,k*.9,k*.25);ctx.restore();return;
    }
    const serial=unit ? FactionRegistry.index(unit.id) : Math.abs(variant||0)%6;
    const role=unit ? roles.indexOf(unit.role==='저격'?'화력':unit.role) : 1;
    const work=trooper&&mining&&!firing?'mine':trooper&&carrying?'haul':'patrol';
    const gait=fraction(Number.isFinite(stridePhase)?stridePhase:time*(work==='haul'?1.5:1.85)+serial*.14);
    const stroke=fraction(Number.isFinite(miningPhase)?miningPhase:time*1.05+serial*.091);
    const phase=work==='mine'?strokeFrame(stroke):moving?1+Math.floor(gait*8):0;
    const pickup=work==='haul'?Math.round(Math.max(0,Math.min(1,loadPhase))*3)/3:1;
    const direction=facing<0?-1:1, heavy=role===0;
    const key=[faction,serial,role,trooper,foreman,direction,work,phase,pickup].join('/');
    let stamp=sprites.get(key);
    if (!stamp) {
      const m=new Miniature(direction,serial), pirate=faction==='black_comet', astra=faction==='astra';
      const step=work==='mine'?.23:phase?stride[phase-1]*(work==='haul'?.79:1):0;
      const lift=Math.abs(step)*(work==='haul'?1.35:.72);
      const z=19+lift-(1-pickup)*2.5;
      legs(m,p,heavy?4.4:work==='mine'?4.15:3.65,step,lift,astra,pirate,serial);
      const pose=work==='mine'?strokePose(miningFrames[phase]):null;
      if(work!=='patrol'){
        const angle=pose?pose[4]:(pirate?.16:-.095)+step*.035+(1-pickup)*.24;
        m.spine=spineRotation(angle);
      }
      body(m,p,role,serial,z,heavy,astra,pirate);
      head(m,p,serial,z+10.3,astra,pirate,trooper);
      if(foreman)foremanStandard(m,p,faction,z);
      if(pose)miningRig(m,p,faction,pose,z);
      else if(work==='haul')haulRig(m,p,faction,z,step,pickup);
      else equipment(m,p,role,serial,z,unit?.attack_type==='근접');
      stamp=m.finish();stamp.coriumStaticSprite=true;stamp.coriumSpriteKind=trooper?'trooper':'elite';
      // Evict one old pose at a time. A new work gang never discards all warmed poses.
      if(sprites.size>=850)sprites.delete(sprites.keys().next().value);
      sprites.set(key,stamp);
    }
    const size=(trooper ? trooperScale : 1.24)*scale/resolution;
    ctx.save();
    ctx.translate(x,y);ctx.imageSmoothingEnabled=false;
    if(groundShadow){ctx.fillStyle='rgba(12,26,35,.27)';ctx.beginPath();ctx.ellipse(4.3*size,1.5*size,15*size,5.1*size,.11,0,2*Math.PI);ctx.fill();}
    if(hit)ctx.filter='brightness(1.35)';
    ctx.drawImage(stamp,-originX*size-(firing?direction*size:0),-originY*size,canvasWidth*size,canvasHeight*size);
    ctx.restore();
  }
  // Assemble the current pose once. Outline its combined alpha, including the weapon.
  let selectedBody,selectedMask;
  function drawSelected(ctx,figure){
    const gpu=globalThis.CoriumPixi;
    if(gpu?.isRecording(ctx)){
      const {x,y,scale}=figure;
      ctx.save();ctx.fillStyle='rgba(12,20,30,.34)';ctx.beginPath();ctx.ellipse(x+1.5*scale,y+1.5*scale,10.5*scale,3.5*scale,0,0,2*Math.PI);ctx.fill();ctx.restore();
      const outlined=gpu.drawSilhouette(ctx,0xf8eea6,()=>{
        const d=1.5*scale;
        for(const [dx,dy] of [[-d,0],[d,0],[0,-d],[0,d]])draw(ctx,{...figure,x:x+dx,y:y+dy,hit:false,groundShadow:false});
      });
      if(outlined){draw(ctx,{...figure,groundShadow:false});return}
      // A bounded GPU group may be unavailable in an unusually crowded frame.
      // Preserve the actor and selection marker rather than rasterizing its pose.
      draw(ctx,{...figure,groundShadow:false});return;
    }
    if(!selectedBody){
      selectedBody=document.createElement('canvas');selectedBody.width=224;selectedBody.height=192;
      selectedMask=document.createElement('canvas');selectedMask.width=224;selectedMask.height=192;
    }
    const body=selectedBody.getContext('2d'),mask=selectedMask.getContext('2d');
    const {x,y,scale}=figure;
    body.clearRect(0,0,224,192);
    draw(body,{...figure,x:112,y:160,scale:2,groundShadow:false});
    mask.clearRect(0,0,224,192);mask.drawImage(selectedBody,0,0);
    mask.globalCompositeOperation='source-in';mask.fillStyle='#f8eea6';mask.fillRect(0,0,224,192);
    mask.globalCompositeOperation='source-over';
    ctx.save();ctx.translate(x,y);ctx.scale(scale/2,scale/2);
    ctx.fillStyle='rgba(12,20,30,.34)';ctx.beginPath();ctx.ellipse(3,3,21,7,0,0,2*Math.PI);ctx.fill();
    ctx.drawImage(selectedMask,-115,-160);ctx.drawImage(selectedMask,-109,-160);
    ctx.drawImage(selectedMask,-112,-163);ctx.drawImage(selectedMask,-112,-157);
    ctx.drawImage(selectedBody,-112,-160);ctx.restore();
  }
  return Object.freeze({draw,drawSelected,miningContact,crewAtlas,preloadCrew:(faction,variant)=>crewImage(faction+'-crew-'+variant)});
})();
