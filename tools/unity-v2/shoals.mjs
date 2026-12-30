// The dry shelf, broken rock stacks, root skirts and foam use the existing
// district's depth & stencil pass. No extra materials, colliders or draw calls.
// Authored in cells. The central four sites on each edge remain clear.
export function shoals(mesh,stage,low){
  const {sin,cos,PI,min,max}=Math, tau=PI*2;
  const biome=Math.floor((stage-1)/5),op=(stage-1)%5,wood=biome===2,hot=biome===3;
  let seed=17931+stage*9389;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  // Four local palettes from wet recess to exposed lip.
  const [base,body,lip,cap,vein]=[
    [0x142e43,0x6c827d,0xc1b485,0xe9d6a8,0x52c2c7],
    [0x3f2036,0xae4e37,0xd98751,0xffca85,0x46bcac],
    [0x123344,0x274741,0x528e47,0x98c349,0x7be6b3],
    [0x211834,0x423449,0x81545a,0x655269,0xff6520]
  ][biome];
  function tri(a,b,c,h,k,ambient=1,shades=[1,1,1]){
    const rgb=[h>>16,h>>8&255,h&255];
    for(const [j,p] of [a,b,c].entries()){
      mesh.points.push(...p);
      for(const value of rgb)mesh.tones.push(min(1,value/255*ambient*shades[j]));
      mesh.motion.push(k);
    }
  }
  function cluster(cx,cz,radius,height,orientation,rx,rz){
    const along=(x,y,z)=>[cx+x*cos(orientation)-z*sin(orientation),y,cz+x*sin(orientation)+z*cos(orientation)];
    // A stack of nonconcentric, chipped beds. Shared vertices across
    // adjacent shelves keep the basalt seam attached through a full orbit.
    function stack(center,scale,h,offset,main){
      const n=hot?6:low?6:8;
      const beds=main&&!low?[[-.69,.94],[-.18,1.04],[.14,.91],[.49,.8],[.54,.835],[.84,.77],[1,.68]]:
        [[-.65,1],[.09,1.01],[.77,.81],[1,.68]];
      const corners=Array.from({length:n},(_,j)=>[offset+tau*j/n,(hot?.98:.81)+random()*(hot?.04:.33),random()-.5]);
      let prev;
      for(let i=0;i<beds.length;i++){
        const [y,w]=beds[i],top=i===beds.length-1;
        const ring=corners.map(([a,d,s])=>{
          const r=scale*w*d;
          return [center[0]+r*cos(a)+.11*scale*y,h*y+(top?.084:.123)*s*scale,center[2]+.84*r*sin(a)+.09*scale*y];
        });
        if(prev)for(let j=0;j<n;j++){
          const next=(j+1)%n,u=corners[j][0];
          const l=.74+.27*cos(u+1.9)+.12*random();
          const mineral=main&&i===4&&(hot||biome===1&&j%3!==0);
          const tone=mineral?vein:top?lip:i===1?base:body;
          const tag=mineral?2:5.55;
          tri(prev[j],prev[next],ring[j],tone,tag,l,[.53,.64,1.08]);
          tri(ring[j],prev[next],ring[next],tone,tag,l,[1.08,.64,.96]);
          if(top)tri(ring[j],ring[next],[center[0],h+.039,center[2]],cap,5.55,.87+.15*cos(u+.63),[.94,1.12,1]);
        }
        prev=ring;
      }
    }
    stack([cx,0,cz],radius,height,orientation,true);
    for(let j=0;j<(low?1:3);j++){
      const a=j*2.39996+op;
      stack(along(cos(a)*radius*.83,0,.63*sin(a)*radius),radius*(.35+.15*random()),
        height*(.34+.46*random()),a,false);
    }
    if(!biome){
      // Two displaced breakers curl only around the far wall of a reef.
      for(let i=0;i<(low?1:2);i++){
        let last;
        for(let j=0;j<=12;j++){
          const a=j*PI/8-.75+i*.47,b=(1.08+i*.22+random()*.14)*radius;
          const q=at=>[cx+rx*at*cos(a)*(cx===6.12?.84:1),-.235+.026*sin(a*5),cz+rz*.88*at*sin(a)];
          const v=[q(b),q(b+.084*radius*(1.+.7*sin(7*a)))];
          if(last){tri(last[0],last[1],v[0],0x9ddcce,4);tri(last[1],v[0],v[1],0x69bbbd,4)}
          last=v;
        }
      }
    }
    if(wood||!biome){
      const root=along(.035,height-.07,0);
      for(let j=0;j<(low?6:11);j++){
        const a=2.39996*j+orientation;
        const l=(.57+.42*random())*radius;
        const at=(t,w,h)=>[root[0]+l*(cos(a)*t-sin(a)*w),root[1]+h*l,root[2]+l*(sin(a)*t+cos(a)*w)];
        const m=at(.41,0,.49),tip=at(.92,0,.17+.48*random());
        for(let sign of [-1,1]){
          const edge=at(.54,sign*.168,.305);
          tri(root,m,edge,wood?0x24806f:0x217f69,1,1,[.58,1.14,.9]);
          tri(m,edge,tip,wood?(j%4===0?0xf3a9dd:0x91ca6a):0x9aba5c,1,sign>0?.97:.78,[.95,.64,1.12]);
        }
      }
    }else if(!low){
      const axis=hot?-.12:.31;
      for(let j=0;j<3;j++){
        const a=j*2.39996;const o=along(.23*cos(a),height*.87,.25*sin(a));
        const top=[o[0]+axis*cos(a),o[1]+height*(.34+random()*.73),o[2]+axis*sin(a)];
        for(let k=0;k<5;k++){
          const q=x=>[o[0]+.112*cos(x*tau/5),o[1],o[2]+.112*sin(x*tau/5)];
          tri(q(k),q(k+1),top,hot?(k===1?vein:body):vein,hot&&k!==1?5.55:2,.84,[.4,.69,1.29]);
        }
      }
    }
  }
  const sites=[
    [6.12,-3.88+.116*(op-2),.82,.21],[-4.06,6.26,.76,.33],
    [3.49,6.23,.66,.31],[-6.13,-3.61,.68,.46],
    [6.57,4.76,.81,.49],[-4.58,-6.61,.8,.56],
    [-6.88,3.51,.59,.47],[4.15,-6.74,.69,.28],
    [6.83,-5.44,.54,.38],[-3.03,-6.22,.46,.19]
  ];
  const limit=low?4:sites.length;
  for(let i=0;i<limit;i++){
    const [x,z,r,h]=sites[i];
    const bias=.15*sin(i*4+op*1.73);
    cluster(x+(i?bias:0),z,r,h*(hot?1.72:biome===1?1.37:1),op+i*5.1,Math.sign(x),Math.sign(z));
  }
}
