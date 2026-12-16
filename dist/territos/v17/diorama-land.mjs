// Game coordinates are in tiles, elevations in the projected pixels of a
// 42:23 orthographic cell. Each surface is sampled just once per stage.
// The rendered triangles, feet, foliage, rocks and shadows reuse the same bed.
const cache=new Map();
const unit=42*Math.SQRT2*Math.cos(Math.asin(23/42));
const soft=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
export function land(stage){
 if(!Number.isInteger(stage)||stage<1||stage>20)throw new RangeError("Unsupported map stage");
 if(cache.has(stage))return cache.get(stage);
 const R=Math.floor((stage-1)/5),m=(stage-1)%5;
 // A different dominant fold, direction and width in each mission.
 const [angle,shift,widen]=[[0,0,1],[.36,.28,1.05],[-.64,-.19,.94],
                           [.79,.085,.97],[-.33,.37,1.09]][m];
 const ca=Math.cos(angle),sa=Math.sin(angle);
 const n=85,bed=new Float32Array(n*n);
 function hill(x,y,a,b,u,v,turn=0,power=2){
    const c=Math.cos(turn),s=Math.sin(turn);
    const i=((x-a)*c+(y-b)*s)/u,j=((y-b)*c-(x-a)*s)/v;
    return Math.exp(-Math.pow(i*i+j*j,power*.5));
 }
 function z(x,y){
   const {sin,cos}=Math,t=soft(Math.min(x,y,7-x,7-y)/1.08);
   const u=3.5+((x-3.5)*ca-(y-3.5)*sa)*widen+.122*sin(y*3.31+.64*x)+.053*sin(5*x-2*y)+shift;
   const v=3.5+((y-3.5)*ca+(x-3.5)*sa)/widen+.16*sin(x*2.91-.67*y)+.042*cos(4.28*y+3*x)-shift*.73;
   const B=(...args)=>hill(u,v,...args);
   let y0=0;
   // Dunes, quarried shelves, moss hummocks, caldera.
   if(R===0) y0=10.4*B(1.91,2.66,1.96,.84,-.73)+9.3*B(5.22,4.28,1.8,.97,-.74)-4.9*B(3.64,3.62,2.87,.66,-.82)+3.6*B(4.3,1,1.1,.53);
   if(R===1) y0=10.6*B(2.23,2.1,1.62,1.12,-.57,3.5)+9.8*B(5.33,4.3,.9,1.72,.7,3)-5.2*B(3.3,3.8,2.1,1.28,-.53)+4.8*B(1.43,5.52,.86,.97)+4.1*B(4.75,1.4,1.34,.61,-.19);
   if(R===2) y0=8.2*B(2,3.9,1.17,1.81,.43)+10*B(4.97,2.22,1.27,1.63,.25)+6.2*B(2.25,1.23,1,.84)+5.9*B(4.2,5.7,1.72,.77)+1.7*sin(u*2.8+v*2.3)-4.1*B(3.4,3.3,3.25,.68,.83);
   if(R===3) y0=9.7*B(1.83,2.21,1.28,1.36,-.63,3)+8.3*B(4.93,1.93,1.32,.96,.1,3.5)+10.1*B(4.73,5.07,1.9,.85,-.47,3.1)+6*B(1.2,5.24,1.08,.93)+1.45*sin(3.2*u+2*v)-5.3*B(3.6,3.68,1.36,1.7);
   if(R===1||R===3)y0-=.47*sin(y0*1.43);
   const ripple=sin(6.7*x-2.3*y)*cos(5.3*y+.5*x)+.41*sin(9.1*y+5*x);
   // Keep very fine relief out of the middle of a unit's stance.
   const center=soft(Math.hypot(x-Math.round(x),y-Math.round(y))/.38);
   return t*(y0+.43*ripple*center);
 }
 let lo=0,hi=0,slope=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=i+n*j;bed[k]=z(i/12,j/12);const t=bed[k];
    lo=Math.min(lo,t);hi=Math.max(hi,t);
    if(i&&j){
     const nw=bed[k-n-1],ne=bed[k-n],sw=bed[k-1],se=t;
     const rise=R===0?Math.max(Math.hypot(ne-nw,se-ne),Math.hypot(se-sw,sw-nw)):Math.max(Math.hypot(ne-nw,sw-nw),Math.hypot(se-sw,se-ne));
     slope=Math.max(slope,12*rise);
    }
 }
 // Keep projected slopes below 23*sqrt(2) at any heading. The height cap
 // leaves the feet inside the straight selectable diamond, including diagonals.
 const factor=Math.min(1,27.5/slope,11/hi);
 function height(x,y){
   if(x<=0||y<=0||x>=7||y>=7)return 0;
   x*=12;y*=12;
   const i=x|0,j=y|0,k=i+j*n,u=x-i,v=y-j,a=bed[k],b=bed[k+1],c=bed[k+n],d=bed[k+n+1];
   // The Blender coast and inland grid use opposite triangulation.
   if(R===0)return factor*(u>=v?a+(b-a)*u+(d-b)*v:a+(c-a)*v+(d-c)*u);
   return factor*(u+v<=1?a+u*(b-a)+v*(c-a):d+(1-u)*(c-d)+(1-v)*(b-d));
 }
 const field=Object.freeze({base:0,min:lo*factor,max:hi*factor,slope:slope*factor,height,standingHeight:height,tileHeight:height,edges:Object.freeze([]),levels:Object.freeze([0]),divisions:12});
 cache.set(stage,field);return field;
}
// Tilt the lighting along the true relief. Keep terrain highlights in world space as the camera rotates.
export function grade(g,stage){
 const p=g.getAttribute('position'),n=p.count,h=land(stage).height,d=1/12,colors=new Float32Array(3*n);
 for(let k=0;k<n;k++){
   const x=p.getX(k)+3.5,y=p.getZ(k)+3.5;
   if(x<=0||x>=7||y<=0||y>=7){colors[3*k]=colors[3*k+1]=colors[3*k+2]=1;continue}
   const mx=h(x-d,y),px=h(x+d,y),my=h(x,y-d),py=h(x,y+d),z=h(x,y);
   const incidence=((px-mx)*.92+(py-my)*.65)/(2*d*unit);
   const hollow=soft((-z+1)/5), ridge=soft((z-1)/8);
   const occlusion=Math.min(.15,Math.max(0,(mx+px+my+py-4*z)*.41));
   const light=Math.max(.44,Math.min(1.54,1+incidence*2.35+ridge*.135-hollow*.12-occlusion));
   colors.set([light*(1+.06*ridge-.14*hollow),light*(1+.02*hollow),light*(1+.13*hollow-.06*ridge)],3*k);
 }
 return colors;
}
