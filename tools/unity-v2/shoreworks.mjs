// Secondary silhouettes on the outer ridge, opposite the tall landmarks.
// Local +X runs out from the bank, +Z along it. Bake into the existing
// depth-clipped mesh so camera turns cannot cover a cell, unit or carrier.
export function shoreworks(mesh,stage,low) {
  const region=Math.floor((stage-1)/5),op=(stage-1)%5;
  const {cos,sin,PI}=Math,tau=PI*2;
  const cx=6.16,cz=-3.88+.116*(op-2);
  const add=(a,b,d=1)=>a.map((v,i)=>v+d*b[i]);
  const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
  const unit=a=>a.map(x=>x/Math.hypot(...a));
  function tri(a,b,c,h,s=1,tag=5,gain=[1,1,1]){
    const rgb=[h>>16,(h>>8)&255,h&255];
    for(const [j,[x,y,z]] of [a,b,c].entries()){
      mesh.points.push(cx+x,y,cz+z);
      for(const value of rgb)mesh.tones.push(Math.min(1,value/255*s*gain[j]));
      mesh.motion.push(tag);
    }
  }
  function quad(a,b,c,d,h,s=1,tag=5){
    tri(a,b,c,h,s,tag);tri(c,d,a,h,s,tag);
  }
  // Faceted timbers, forged hardware, tapered roots and fluted columns.
  function shaft(a,b,w,r,h,n=4,tag=5,twist=PI/4){
    const axis=unit(add(b,a,-1)),u=unit(cross(axis,Math.abs(axis[1])>.85?[0,0,1]:[0,1,0])),v=cross(axis,u);
    const at=t=>add(u.map(f=>f*cos(t)),v,sin(t));
    const step=tau/n;
    for(let i=0;i<n;i++){
      const t=twist+i*step,p=at(t),q=at(t+step),m=at(t+step/2);
      const A=add(a,p,w),B=add(a,q,w),C=add(b,q,r),D=add(b,p,r);
      const s=.78+.38*Math.max(0,-.49*m[0]+.74*m[1]-.46*m[2]);
      if(w)tri(A,B,C,h,s,tag,[.79,.79,1]);
      if(r){
        tri(C,D,A,h,s,tag,[1,1,.79]);
        tri(b,D,C,h,1.12,tag);
      }
    }
  }
  function post(x,z,y0,y1,w,r,h,n=6,tag=5){shaft([x,y0,z],[x,y1,z],w,r,h,n,tag)}
  function plank(x,y,z,w,d,h,c){
    const a=[x-w,y,z-d],b=[x+w,y,z-d],e=[x+w,y,z+d],f=[x-w,y,z+d];
    const p=[a,b,e,f],down=[0,-h,0];
    quad(...p,c);
    for(let i=0;i<4;i++){
      const m=p[i],q=p[(i+1)%4];
      quad(m,q,add(q,down),add(m,down),c,[.82,.62,.48,.73][i]);
    }
  }
  const gold=0xdca253,iron=0x405164;
  function lamp(x,y,z,glass,tag=11){
    post(x,z,y,y+.06,.137,.115,iron);
    post(x,z,y+.06,y+.23,.084,.103,glass,low?4:6,tag);
    post(x,z,y+.23,y+.33,.152,.042,gold);
  }
  if(region===0){
    // Breakwater of split cedar. A tidal gauge and a pennant signal a
    // second working berth, with rope stretched between copper bollards.
    for(const z of [-.47,.47]){
      plank(-.02,.025,z,1.08,.078,.18,0x633726);
      for(const x of [-.62,.83]){
        post(x,z,-.52,.30,.102,.078,0x815138);
        post(x,z,.25,.32,.095,.098,gold);
      }
      const n=low?4:8;
      for(let i=0;i<n;i++){
        const p=t=>[-.62+1.45*t,.273-.148*sin(t*PI),z];
        shaft(p(i/n),p((i+1)/n),.023,.023,0xf7c887,3);
      }
    }
    for(let i=0;i<11;i++)plank(i*.188-.973,.097+sin(i*5.8)*.009,0,.089,.63+.035*sin(i+op),.081,
      [0xcb8d50,0xb6733f,0xe2ab67,0x956546][(i+op)%4]);
    const mast=.68,high=1.03+.09*(op%3);
    post(mast,-.13,.097,high+.08,.047,.026,0x553431,5);
    for(let i=0;i<3;i++)post(mast,-.13,.23+i*.21,.34+i*.21,.052,.052,0xffe3b8,5);
    const a=[mast,high,-.13],b=[mast,high-.335,-.13],c=[mast+.34,high-.19,-.28];
    tri(a,b,c,0x178498,1,1);tri(a,c,[mast+.69,high-.165,-.33],0xffbd62,1,1);
    if(!low)for(let i=0;i<3;i++)plank(-.36+.27*i,.32,-.24,.123,.125,.22,[0x934032,0xd4964c,0x266877][i]);
    lamp(.83,.32,.47,0xffd268);
  }else if(region===1){
    // Suspended red-iron trestle, loaded tram and diagonal cable bracing.
    for(const s of [-1,1]){
      const z=.398*s;
      shaft([-.85,-.3,z],[.98,.05,z],.105,.08,0x8b4529);
      for(const x of [-.43,.84])shaft([x,-.43,z],[x,.1,z],.12,.08,iron);
      plank(.03,.15,z,1.15,.045,.1,0x83909a);
    }
    for(let i=0;i<8;i++)plank(-.94+i*.282,.068,0,.09,.58,.105,0x804331);
    const x=.18+op*.061;
    for(const z of [-.36,.36])for(const dx of [-.3,.3]){
      shaft([x+dx,.25,z-.058],[x+dx,.25,z+.058],.144,.144,iron,low?5:8);
      if(!low)shaft([x+dx,.25,z],[x+dx,.25,z*1.30],.061,.052,gold,6);
    }
    plank(x,.44,0,.52,.372,.124,0x302538);
    for(let s of [-1,1]){
      quad([x-.44,.4,s*.32],[x+.44,.4,s*.32],[x+.59,.803,s*.44],[x-.59,.803,s*.44],0xc5652d);
      quad([x+s*.44,.4,-.32],[x+s*.44,.4,.32],[x+s*.59,.803,.44],[x+s*.59,.803,-.44],0x82432d);
      plank(x,.832,s*.44,.628,.042,.084,gold);
      plank(x+s*.59,.832,0,.046,.44,.084,gold);
      for(const dx of [-.32,.32])shaft([x+dx,.39,s*.332],[x+dx,.844,s*.46],.039,.039,iron);
    }
    for(let i=0;i<(low?5:10);i++) {
      const q=i*2.4,dx=i*.043;
      shaft([x+dx*cos(q),.52,.26*sin(q)],[x+(dx+.096)*cos(q),1.18-.34*dx+.083*sin(i+op),.3*sin(q)],
        .228,.044,i%3===0?0x69e3d1:0x266075,5,i%3===0?2:5);
    }
    post(1.037,.43,.10,.38,.069,.055,iron);lamp(1.037,.38,.43,0xff8c2d);
  }else if(region===2){
    // Flower island: curled aerial root, double whorl of folded petals and
    // a warm heart. Wind bends both sides of each midrib together.
    const stem=[.4,.6,.03];
    for(let i=0;i<(low?4:7);i++){
      const a=i*2.4;
      const p=[.16+.66*cos(a),-.19,.46*sin(a)];
      const m=[.16+.39*cos(a),.24+.1*sin(a),.36*sin(a)];
      shaft(p,m,.23,.175,0x452b32,5);shaft(m,stem,.17,.077,0x99562d,5);
    }
    for(let i=0;i<(low?11:19);i++){
      const a=i*2.4+stage*.8,r=i<6?.48:i<11?.77:1.02;
      const green=i>=11;
      const origin=[.38,green?.27:.58,0];
      const pt=(t,y,w)=>add(origin,[r*t*cos(a)-w*sin(a),y,r*t*sin(a)+w*cos(a)]);
      const k=green?.397:i<6?.174:.245,h=green?-.15:i<6?.63:.28;
      const tip=pt(1,h+.091*sin(5*a),0),mid=pt(.6,h*.58+.13,0);
      const tint=green?0x74bf6a:i<6?0xffb6c5:0xe863a5;
      for(let s of [-1,1]){
        const q=pt(.5,h*.39+.06,k*s);
        tri(origin,q,mid,green?0x27816c:0xae4083,1,1,[.53,.89,1.2]);
        tri(mid,q,tip,tint,s<0?.86:1,1,[.91,.8,1.3]);
      }
    }
    post(.38,0,.6,1.04,.115,.054,0xffce61,6,11);
    if(!low)for(let i=0;i<7;i++){
      const a=i*2.4;post(.4+.8*cos(a),.69*sin(a),-.15,.255+.09*sin(a),.093,.013,0x95efbd,5,2);
    }
  }else{
    // A split furnace suspended between paired obsidian fins, with a
    // floating coal inside an inlaid copper yoke.
    for(let i=0;i<8;i++){
      const a=i*2.4,r=.71-.25*cos(i*3);
      const h=.20+.27*cos(a)**2,x=.29+r*cos(a),z=.65*sin(a);
      post(x,z,-.47,h-.052,.372,.26,0x46314b,6);
      post(x,z,h-.052,h,.26,.23,i%3?0x765166:0xe38036,6,i%3?5:2);
    }
    const n=low?12:20;
    const ring=(t,r,d)=>[.62+.707*(cos(t)*r+d),.734+r*sin(t),.707*(d-cos(t)*r)];
    for(let i=0;i<n;i++){
      if(i===1||i===Math.floor(n*.5)-2)continue;
      const a=i*tau/n,b=a+tau/n*.965;
      for(let j of [-1,1])quad(ring(a,.694,j*.112),ring(a,.517,j*.112),ring(b,.517,j*.112),ring(b,.694,j*.112),i%4?0x89442d:0xe39745,.94);
      quad(ring(a,.517,-.114),ring(a,.517,.114),ring(b,.517,.114),ring(b,.517,-.114),0xff6b15,1,11);
      quad(ring(a,.694,-.114),ring(a,.694,.114),ring(b,.694,.114),ring(b,.694,-.114),0x5f4f61);
    }
    for(const s of [-1,1]){
      const x=.62+s*.54,z=-s*.54;
      post(x,z,.03,.7,.24,.149,0x59485f);
      post(x,z,.62,.74,.186,.173,gold);
    }
    post(.62,0,.52,.78,.004,.217,0xfa5620,5,14);
    post(.62,0,.78,1.13,.217,.001,0xffbd3a,5,14);
  }
}
