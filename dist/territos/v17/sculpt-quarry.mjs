// Old winding gear and an adit on opposite lips of the quarry. Their cross
// sections are built in a local vertical plane. Positive depth faces the cut.
export function quarry(s){
  const {corner,stage,rand,tri,quad,beam}=s;
  const {cos,sin,PI,SQRT1_2:k}=Math;
  const iron=0x342931,blue=0x526267,rust=0x8f4633,brass=0xd69249,edge=0xf4bf71;
  const wheel=corner===2;
  const X=wheel?3.62:3.8,Z=wheel?5.70:5.57;
  function at(u,h,d){
    const v=wheel?-d:d;
    return [X+(u+v)*k,h,Z+(u-v)*k];
  }
  function rod(a,b,r,hex,n=4,glow=0){
    beam(at(...a),at(...b),r,r,hex,n,glow);
  }
  function lamp(u,h,d){
    rod([u,h-.06,d],[u,h+.075,d],.054,iron,6);
    rod([u,h-.041,d],[u,h+.039,d],.058,0xffb338,6,.84);
    rod([u,h+.043,d],[u,h+.068,d],.075,brass,6);
  }

  // A continuous ironstone foundation with ledges left by earlier cuts.
  function toe(u,d,width,depth,h){
    const outline=Array.from({length:7},(_,i)=>{
      const a=i*2*PI/7+.22*rand();
      return [width*cos(a)*(.9+.12*rand()),depth*sin(a)*(.84+.2*rand()),.058*rand()];
    });
    let prev;
    for(const [y,r,color] of [[-.48,1.09],[h-.094,.95,0x64302c],[h-.062,1,0xb6603e],[h,.86,0x85382c]]){
      const row=outline.map(([x,z,t])=>at(u+x*r,y+t,d+z*r));
      for(let j=0;j<7;j++){
        const n=(j+1)%7;
        if(prev)quad(prev[j],prev[n],row[n],row[j],color,.82+.35*rand());
        if(y===h)tri(row[j],row[n],at(u,h+.045,d),0xb96343,.82+.3*rand());
      }
      prev=row;
    }
  }

  if(wheel){
    toe(-.24,.025,.87,.46,.095);
    toe(-.46,-.23,.48,.298,.142);
    toe(.26,-.09,.48,.29,.09);
    toe(-.79,-.32,.31,.235,.252);
    // Two riveted trestles straddle the wheel. A dark inset separates
    // the bronze bearing shoes from the red splayed legs.
    for(const d of [-.166,.159]){
      for(const sign of [-1,1]){
        const foot=sign*.34;
        rod([foot,0,d],[sign*.055,.501,d],.062,iron);
        rod([foot,.09,d+.033],[sign*.065,.488,d+.033],.028,rust);
        rod([foot-.067,.11,d],[foot+.067,.11,d],.062,blue);
      }
      rod([-.286,.187,d],[.286,.187,d],.034,iron);
      rod([-.137,.458,d],[.137,.458,d],.052,blue);
    }
    for(const u of [-.31,.31])rod([u,.139,-.22],[u,.139,.193],.046,iron);

    // Twin flanges with a dark channel, continuous bevels and a separate
    // ring of worn brass shoes. Spokes terminate inside the solid rims.
    s.animate(1);
    const angle=(stage-6)*.178+.041;
    const point=(a,r,d)=>[r*cos(a),.492+r*sin(a),d];
    const ring=(a,r,d)=>at(...point(a,r,d));
    const section=[
      [.35,-.085],[.411,-.085,0xb07540],[.434,-.064,edge],
      [.434,-.039,brass],[.406,-.028,iron],[.406,.028,0x534047],
      [.434,.04,0x986338],[.434,.067,edge],[.412,.086,brass],
      [.368,.086,0xa76434],[.35,.07,edge],[.35,-.085,0x573d37]
    ];
    for(let j=0;j<24;j++){
      const a=angle+j*PI/12,b=a+PI/12;
      for(let n=1;n<section.length;n++){
        const [r,d]=section[n-1],[r2,d2,c]=section[n];
        quad(ring(a,r,d),ring(b,r,d),ring(b,r2,d2),ring(a,r2,d2),c,
          (j===4||j===18?.56:1)*(.92+.13*cos(a*2)));
      }
      if(j%3===0){
        rod(point(a,.047,0),point(a,.368,0),.034,brass);
        rod(point(a,.39,.083),point(a,.39,.103),.019,0xffde92,5);
      }
    }
    s.animate(0);
    rod([0,.492,-.24],[0,.492,.236],.102,iron,10);
    for(const side of [-1,1]){
      rod([0,.492,side*.21],[0,.492,side*.243],.089,brass,8);
      rod([0,.492,side*.22],[0,.492,side*.259],.048,blue,6);
    }
    // The twin wire runs leave the wheel along its tangents and vanish
    // into a cable guide set further along the eroded ledge.
    for(const a of [2.04,2.10]){
      const start=point(a,.411,0),t=(.94+start[0])/sin(a);
      const end=[-.94,start[1]+t*cos(a),0];
      rod(start,end,.014,iron);
      rod(end,[-.94,.025,0],.035,iron);
    }
    rod([-.949,.457,0],[-.695,.457,0],.053,blue);
    lamp(-.737,.534,0);
  }else if(corner===0){
    // A recessed portal under a broken arch of rust-red beds. The bands
    // share chipped corners, with a second, darker frame inside the cut.
    // Broad skirt and dark floor keep the adit grounded over the far cliff.
    toe(-.04,-.19,.97,.59,.12);
    toe(-.36,.37,.43,.44,.16);
    toe(.49,.47,.443,.55,.144);
    // The cut continues into the ore rail spur. This tongue of stratified
    // rock connects the two footprints above the distant canyon texture.
    toe(-.08,.39,.51,.56,.088);
    toe(-.23,.95,.447,.45,.119);
    toe(-.056,1.23,.357,.46,.095);
    toe(-.59,-.06,.43,.34,.38);
    toe(.59,-.04,.43,.41,.41);
    toe(.21,-.36,.53,.29,.34);
    quad(at(-.34,.14,-.26),at(.36,.14,-.26),at(.36,.161,.22),at(-.34,.161,.22),0x2e1b20);
    quad(at(-.295,.125,-.018),at(.295,.125,-.018),at(.295,.483,-.018),at(-.295,.483,-.018),0x150f1a);
    const lip=[[-.339,-.05],[-.319,.42],[-.211,.57],[.011,.64],[.23,.587],[.346,.446],[.361,-.055]];
    const crest=[[-.73,-.125],[-.637,.373],[-.367,.656],[-.038,.787],[.31,.868],[.623,.685],[.747,-.13]];
    const ash=lip.map(([x,y],j)=>[(x+crest[j][0])*.5,(y+crest[j][1])*.5,.02+rand()*.063]);
    const sill=lip.map(([x,h])=>at(x,h,.02));
    const deep=lip.map(([x,h])=>at(.95*x,h*.88,-.202));
    const top=crest.map(([x,h])=>at(x,h,-.087-.043*rand()));
    const mid=ash.map(a=>at(...a));
    const back=crest.map(([x,h])=>at(x*.93,.75*h,-.313));
    for(let j=0;j<lip.length-1;j++){
      const n=j+1;
      const band=(a,b,c)=>quad(a[j],a[n],b[n],b[j],c,.8+.31*rand());
      band(deep,sill,0x41232b);
      band(sill,mid,0x9b4532);
      tri(mid[j],mid[n],top[n],0xca6840,.8+.3*rand());
      band(top,back,0x853c32);
      tri(top[j],top[n],mid[j],0xd38051,.91);
      tri(back[j],back[n],at(0,-.11,-.296),0x572f32);
      tri(deep[j],deep[n],at(0,0,-.21),0x190f1e);
      const a=lip[j],b=lip[n];
      rod([...a,.069],[...b,.069],.069,0x5a3530);
      rod([...a,.116],[...b,.116],.034,j%2?0xc18b55:0xb27b4b);
      rod([a[0]*.862,a[1]*.882,-.113],[b[0]*.862,b[1]*.882,-.113],.026,0x804733);
      rod([...a,.079],[...a,.154],.039,iron,6);
    }
    rod([-.422,.507,.112],[.416,.507,.112],.045,0x635043);
    for(const u of [-.31,.31]){
      rod([u,.32,.126],[u*.58,.429,.126],.03,iron);
      lamp(u,.367,.177);
    }
    toe(-.524,.065,.24,.263,.217);
    toe(.527,.088,.264,.257,.295);
    // The existing cart is on the opposing end of this broken gauge.
    for(const u of [-.163,.163]){
      rod([u,.147,-.134],[u+.04,.235,.565],.027,iron);
      rod([u,.173,-.134],[u+.04,.261,.565],.015,0xc49471);
    }
  }else{
    // On the other corners, loose ore piles and low survey lamps.
    const offset=corner===1?-.285:.2;
    toe(offset,-.055,.406,.235,.285);
    toe(offset+.32,.033,.288,.221,.156);
    rod([offset,.22,0],[offset,.614,0],.04,iron);
    rod([offset-.132,.532,0],[offset+.13,.532,0],.038,rust);
    lamp(offset,.626,0);
  }
}
