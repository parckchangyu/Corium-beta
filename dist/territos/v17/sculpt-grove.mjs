// The two colonies are rooted in the buttresses beside the tall trees.
// u follows the lip, v follows its depth. Tilt the corolla up towards
// the canopy so its outer petals cascade down the exposed slope.
export function grove({corner,stage,rand,tri,quad,beam,animate}){
  const {cos,sin,PI}=Math,tau=2*PI;
  const phase=stage-11;
  const at=(u,y,v)=>[3.76+.69*u+.61*v,y,5.48+.69*u-.61*v];
  function drop([x,y,z],r,h,base,tip){
    const ring=[[x-r,y,z],[x,y,z+r],[x+r,y,z],[x,y,z-r]];
    for(let k=0;k<4;k++){
      const a=ring[k],b=ring[(k+1)%4];
      tri(a,b,[x,y+h,z],base,.9+.12*k,.48);
      tri(a,b,[x,y-h*.63,z],tip,1,.88);
    }
  }
  // Interleaved bark ridges and turquoise sap under the overhangs.
  function root(u,v,h,w){
    for(const side of [-1,1]){
      const a=at(u+side*.4,-.11,v+.025);
      const b=at(u+side*.27,h*.53,v+.115*side);
      const c=at(u+side*.105,h*.82,v-.06*side);
      const d=at(u,h,v);
      beam(a,b,w*.51,w*.77,0x33293c,6);
      beam(b,c,w*.77,w*.73,0x584159,6);
      beam(c,d,w*.73,w*.41,0x39615b,6);
      const crest=p=>[p[0],p[1]+w*.64,p[2]];
      beam(crest(b),crest(c),w*.09,w*.18,0x67b7b4,4,.35);
    }
  }
  // Paired folded leaflets on arched spines. Large basal leaves break
  // up the silhouette where the central stem meets the forest floor.
  function fern(u,v,y,dir,length){
    const point=(t,b=0,rise=0)=>at(u+dir*t*length,
      y+length*(.45*sin(t*2.53)+dir*t*.18+rise),v+length*(b-.12*t));
    for(let j=0;j<6;j++){
      const t=j/6,w=(.14+.15*sin(PI*t))*(1-.45*t);
      const p=point(t),q=point(t+.168);
      beam(p,q,.018-.002*j,.016-.002*j,0x74a76b,3);
      for(const side of [-1,1]){
        const tip=point(t+.23,w*side,.054);
        const fold=point(t+.12,w*.65*side,.106);
        tri(p,fold,q,side===1?0x247476:0x315c61);
        tri(fold,q,tip,0x64ae90);
        tri(p,tip,fold,side===1?0x407765:0x4a9e8e);
      }
    }
  }
  function rosette(u,v,y,scale){
    for(let j=0;j<9;j++){
      const a=j*2.4,len=scale*(.66+.42*rand()),x=cos(a)*len,z=sin(a)*len*.6;
      const base=at(u,y,v),rib=at(u+x*.52,y+len*.42,v+z*.52);
      const tip=at(u+x,y+len*.39+.2*x-.2*z,v+z);
      for(const side of [-1,1]){
        const edge=at(u+x*.63+side*z*.35,y+len*.22,v+z*.63-side*x*.15);
        tri(base,rib,edge,side===1?0x274a55:0x1d4041);
        tri(edge,rib,tip,side===1?0x47967a:0x2f746a);
      }
    }
  }
  function orchid(){
    const opening=[.91,.97,.95,.84,1.07][phase];
    const hue=[0x9758b3,0xb95799,0x8050bc,0x6651cb,0xc168ac][phase];
    const tip=[0xefa5fc,0xffacdd,0xe7a6ff,0xc9a2ff,0xffbeec][phase];
    root(0,0,.45,.2);
    rosette(-.05,.04,.31,.65);
    animate(2);
    // Each petal has a raised keel, two rolled wings and a narrow lip.
    // The second whorl is staggered so the lower one peeks through.
    for(let ring=0;ring<2;ring++){
      const count=ring?6:9;
      for(let j=0;j<count;j++){
        const angle=tau*(j+.4*ring)/count+.41*phase;
        const radius=(ring?.43:.68)*opening*(.92+.16*rand());
        const lift=(ring?.26:.15)+.05*rand();
        function p(a,b,h){
          const u=radius*(a*cos(angle)-b*sin(angle));
          const v=radius*(a*sin(angle)+b*cos(angle))*.69;
          return at(u,.45+.33*u-.29*v+h,v);
        }
        const base=p(0,0,0),back=p(.41,0,lift*.43),keel=p(.8,0,lift*.74);
        const end=p(1,0,lift);
        for(const side of [-1,1]){
          const w=(ring?.35:.245)*side;
          const a=p(.39,.72*w,lift*.28),b=p(.72,w,lift*.95);
          const c=p(.87,w*.62,lift*1.07),rib=p(.76,.1*w,lift*.82);
          tri(base,back,a,ring?0xf48881:0x663873,1,.2);
          tri(a,back,b,hue,ring?1.28:.88,.15);
          tri(b,back,rib,hue,side===1?1.36:1,.28);
          tri(back,rib,keel,ring?0xffbc94:0xdd82d5,1,.46);
          quad(b,rib,end,c,ring?tip:0xcf87e6,side===1?1:.82,.36);
          tri(rib,keel,end,tip,1,.66);
          tri(b,c,p(.86,.74*w,lift*.8),0x9b5bb2);
        }
        if(!ring&&j%3===0){
          const dew=[end[0],end[1]-.16,end[2]];
          beam(end,dew,.013,.006,0xbd87c7,3);
          drop(dew,.034,.063,0x858fdb,0xffdfb4);
        }
      }
    }
    for(let i=0;i<8;i++){
      const a=i*2.4,u=i?.14*cos(a):0,v=i?.093*sin(a):0;
      const pollen=at(u,(i?.716+.026*rand():.79)+u*.32-v*.26,v);
      beam(at(0,.46,0),pollen,.022,.012,0xf3a458,4,.44);
      drop(pollen,i?.041:.064,.052,0xffbb4b,0xffec9e);
    }
    animate(0);
  }
  function cap(u,v,h,r,warm){
    const scale=.9+.12*rand(),turn=rand()*tau;
    const color=warm?0xb2579c:0x437cac;
    const rim=warm?0xffaecb:0x72efd2;
    const base=at(u-.12*r,-.11,v+.12*r);
    const joint=at(u+.18*r,h*.46,v);
    const head=at(u,h,v);
    beam(base,joint,.27*r,.15*r,0x503f66,6);
    beam(joint,head,.15*r,.19*r,0xab8cb3,6);
    const n=r>.3?14:9;
    const rings=[[],[],[],[]];
    for(let i=0;i<n;i++){
      const a=turn+tau*i/n,x=r*cos(a),z=r*sin(a)*.79;
      const k=.95+.12*rand();
      const p=(m,lift)=>at(u+x*m,h+lift*r*scale+m*(.12*x-.035*z),v+z*m);
      rings[0].push(p(k,-.12+.06*cos(i*2.1)));
      rings[1].push(p(k*.94,.017));
      rings[2].push(p(.68,.3+.045*sin(a*3)));
      rings[3].push(p(.33,.46));
    }
    const crown=at(u-.035*r,h+.55*scale*r,v);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const [a,b,c,d]=rings;
      tri(head,a[i],a[j],i%2?0xad8ece:0x61466c,1,.28);
      quad(a[i],a[j],b[j],b[i],rim,1,.8);
      quad(b[i],b[j],c[j],c[i],warm?0x7e3f85:0x365484,.95+.22*rand());
      quad(c[i],c[j],d[j],d[i],color,.9+.33*rand(),.28);
      tri(d[i],d[j],crown,warm?0xf49cc7:0x72c2cc,1,.29);
      if(r>.19&&i%3===0){
        drop(c[i],.068*r,.062*r,rim,rim);
        if(r>.35){
          const dew=[a[i][0],a[i][1]-r*(.26+.39*rand()),a[i][2]];
          beam(a[i],dew,.009,.005,0x55869a,3,.34);
          drop(dew,.026,.057,0x6ae2d4,0xc0fdf6);
        }
      }
    }
  }
  if(corner===0){
    orchid();
    fern(-.06,.13,.16,-1,.84);
    fern(-.19,.12,.18,1,.63);
    cap(-.77,.11,.25,.162,false);
  }else if(corner===2){
    root(.03,.02,.38,.183);
    rosette(-.19,-.05,.15,.58);
    cap(.15,.025,.635,.442,false);
    cap(-.39,-.065,.467,.307,true);
    cap(-.76,.027,.272,.22,false);
    cap(.14,-.32,.381,.19,true);
    fern(-.15,-.145,.124,-1,.71);
    fern(-.1,-.19,.205,1,.66);
  }else{
    // Lower colonies below the pollards, leaving different negative
    // spaces when looking across the two ends of the grove.
    const offset=corner===1?-.28:.12;
    rosette(offset,.11,.19,.48);
    cap(offset,.21,.43,.21,corner===1);
    cap(offset-.3,.11,.31,.18,corner!==1);
    fern(offset,.12,.16,corner===1?1:-1,.66);
  }
}
