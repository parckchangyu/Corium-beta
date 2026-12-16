// All four corners of the active stage share a static vertex buffer. No
// scene nodes, hit areas or animation timers are allocated per component.
import {coast} from './sculpt-coast.mjs';
import {quarry} from './sculpt-quarry.mjs';
import {grove} from './sculpt-grove.mjs';
import {core} from './sculpt-core.mjs';

const {cos,sin,hypot,PI}=Math;
const recipes=[coast,quarry,grove,core];
const linear=new Float32Array(256);
for(let j=0;j<256;j++){
  const v=j/255;
  linear[j]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
}

export function sculptureData(stage){
  const recipe=recipes[Math.floor((stage-1)/5)];
  if(!recipe||!Number.isInteger(stage))throw new RangeError('Unsupported map stage');
  const xyz=[],rgb=[],light=[],moving=[];
  let motion=0;
  let sx,sz,seed;
  function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
  // A convex wedge outside each berth keeps complete faces clear of the
  // approach. tan(elevation) is ~.655, so even a corner viewed head-on
  // cannot cast its silhouette onto the play area at any camera angle.
  function vertex([x,y,z]){
    z=Math.max(4.08,z);
    return [sx*Math.max(x,2.865,.56*z+.04),Math.min(y,(z-4.03)*.61),sz*z];
  }
  function tri(a,b,c,color,k=1,glow=0){
    a=vertex(a);b=vertex(b);c=vertex(c);
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
    const l=c[0]-a[0],m=c[1]-a[1],n=c[2]-a[2];
    let x=v*n-w*m,y=w*l-u*n,z=u*m-v*l;
    const len=hypot(x,y,z);
    if(len<1e-9)return;
    // Face winding flips at reflected corners. Treat each plane as a
    // two-sided surface and recover the skyward side before baking light.
    const d=(y<0?-1:1)/len;
    x*=d;y*=d;z*=d;
    const sun=Math.abs(x*-.51+y*.77+z*.39);
    const shade=k*((.53+.56*sun+.19*y)*(1-glow)+1.28*glow);
    const r=linear[color>>16&255],g=linear[color>>8&255],b0=linear[color&255];
    for(const p of [a,b,c]){
      const foot=Math.max(0,1-Math.max(0,p[1])/.4)*(1-glow);
      xyz.push(...p);
      rgb.push(r*shade*(1-.27*foot),g*shade*(1-.22*foot),b0*shade*(1-.11*foot));
      light.push(glow);moving.push(motion);
    }
  }
  function quad(a,b,c,d,hex,k=1,glow=0){
    tri(a,b,c,hex,k,glow);tri(a,c,d,hex,k,glow);
  }
  function beam(a,b,ra,rb,hex,sides=6,glow=0){
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const len=hypot(x,y,z);if(len<1e-7)return;
    x/=len;y/=len;z/=len;
    const u=hypot(x,z),nx=u>1e-6?z/u:1,nz=u>1e-6?-x/u:0;
    const rings=[[],[]];
    for(let j=0;j<sides;j++){
      const q=2*PI*j/sides,c=cos(q),s=sin(q);
      const dx=c*nx+s*y*nz,dy=s*(z*nx-x*nz),dz=c*nz-s*y*nx;
      for(let i=0;i<2;i++){
        const p=i?b:a,r=i?rb:ra;
        rings[i].push([p[0]+dx*r,p[1]+dy*r,p[2]+dz*r]);
      }
    }
    const [start,end]=rings;
    for(let j=0;j<sides;j++){
      const n=(j+1)%sides;
      quad(start[j],start[n],end[n],end[j],hex,1,glow);
      if(j&&j<sides-1){
        if(ra)tri(start[0],start[j],start[n],hex,.86,glow);
        if(rb)tri(end[0],end[j],end[n],hex,1.08,glow);
      }
    }
  }
  for(let corner=0;corner<4;corner++){
    sx=corner===0||corner===3?1:-1;sz=corner<2?-1:1;
    seed=0x95ecd6+corner*0x2e6589+stage*0xa43cd;
    motion=0;
    recipe({corner,stage,rand,tri,quad,beam,animate:value=>{motion=value}});
  }
  return {xyz:new Float32Array(xyz),rgb:new Float32Array(rgb),light:new Float32Array(light),moving:new Uint8Array(moving)};
}
