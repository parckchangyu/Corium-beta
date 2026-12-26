import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// The direction comes from the hit record. All offsets are expressed in
// tile lengths along the current camera plane, leaving the HUD untouched.
// Rebuild the small batch from resolved contacts on each render, even on seek.
export function makeCuts303(T,parent,fitWeapon,pose){
  const limit=2304;
  const geo=new T.BufferGeometry(),material=new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthTest:false,depthWrite:false,
    toneMapped:false,side:T.DoubleSide
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geo,material),tint=new T.Color();
  geo.setDrawRange(0,0);mesh.name='CORIUM contact cuts';mesh.visible=false;mesh.frustumCulled=false;
  mesh.renderOrder=5;parent.add(mesh);
  const xyz=new T.BufferAttribute(new Float32Array(3*limit),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(4*limit),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgba);
  const right=new T.Vector3(),up=new T.Vector3(),dir=new T.Vector3();
  let base,n=0,marks=0,scale,cos,sin;
  function vertex(x,y,alpha){
    const a=(x*cos-y*sin)*scale,b=(x*sin+y*cos)*scale;
    xyz.setXYZ(n,base.x+right.x*a+up.x*b,base.y+right.y*a+up.y*b,base.z+right.z*a+up.z*b);
    rgba.setXYZW(n++,tint.r,tint.g,tint.b,alpha);
  }
  // A tapered lozenge. Separate the rim and the short incandescent core
  // spatially, so even a small figure on a light sand tile reads clearly.
  function slash(x,y,r,h,w,angle,col,alpha,bias=.33){
    if(n+6>limit||alpha<.015||w<.001)return;
    const u=Math.cos(angle),v=Math.sin(angle);
    const a=x+r*u,b=y+r*v,c=x+h*u,d=y+h*v;
    const px=a+(c-a)*bias,py=b+(d-b)*bias;
    tint.set(col);
    vertex(a,b,alpha);vertex(px-v*w,py+u*w,alpha);vertex(c,d,alpha*.65);
    vertex(a,b,alpha);vertex(px+v*w,py-u*w,alpha);vertex(c,d,alpha*.65);
  }
  function cut(angle,start,end,w,edge,alpha){
    slash(0,0,start-.045,end+.055,w*1.23,angle,0x301c3e,alpha*.72);
    slash(0,0,start,end,w,angle,edge,alpha);
    slash(0,0,start+.024,end*.88,w*.55,angle,0xfff9de,alpha);
  }
  function arc(begin,end,r,width,ratio,col,alpha){
    const parts=10;
    tint.set(col);
    for(let j=0;j<parts&&n+6<=limit;j++){
      const f=j/parts,g=(j+1)/parts;
      const a=begin+(end-begin)*f,b=begin+(end-begin)*g;
      const ax=Math.cos(a),ay=ratio*Math.sin(a),bx=Math.cos(b),by=ratio*Math.sin(b);
      const i=r-width*Math.sin(f*Math.PI),k=r-width*Math.sin(g*Math.PI);
      vertex(ax*i,ay*i,alpha);vertex(ax*r,ay*r,alpha);vertex(bx*r,by*r,alpha);
      vertex(ax*i,ay*i,alpha);vertex(bx*r,by*r,alpha);vertex(bx*k,by*k,alpha);
    }
  }
  function burst(event,age,low){
    const key=event.result,id=event.weaponId,turn=event.take||0;
    const read=key==='predicted',graze=key==='graze',guard=key==='intercept';
    const t=age/(read?.335:guard?.171:graze?.184:.251);
    if(t>=1)return;
    const variant=pose(id,event.serial,event.stroke??turn),fit=fitWeapon(id,variant);
    const side=(variant%2?-1:1)*fit.hand;
    const edge=read?0xff368f:guard?0x48ccff:graze?0xffdf32:0xff4936;
    const f=1-t,out=1-f**3;
    const ink=Math.min(1,1.55*f),w=.044+.046*f*f;
    if(graze){
      const tilt=side*.46;
      cut(tilt,-.54+.89*out,.26+.42*out,w*.60,edge,ink);
      if(!low)slash(0,-.094*side,-.61+.89*out,.15+.38*out,.026*f,tilt,edge,ink);
      return;
    }
    if(guard){
      // A parry breaks back toward the attacker.
      for(const sign of [-1,1])cut(Math.PI+sign*.78,.028*out,.24+.27*out,w*.71,edge,ink);
      return;
    }
    const heavy=fit.kind==='slam'||fit.kind==='shield'||fit.family==='fist'||fit.kind==='lob';
    const sweep=fit.cut||fit.family==='blade'||fit.family==='twin';
    const magic=fit.kind==='spell';
    if(sweep){
      const a=side*(.66+.33*out);
      cut(a,-.70+.96*out,.36+.54*out,w*1.2,edge,ink);
      if(!low){
        const start=side>0?-2.54:.34;
        arc(start+1.23*out,start+1.64+1.11*out,.32+.26*out,.093*f,.95,edge,.86*ink);
      }
    }else if(heavy||magic){
      const r=.18+.42*out;
      if(!low)for(const s of [0,Math.PI]){
        arc(.17+s+swing(t),2.84+s+swing(t),r,.115*f,magic?1:.72,edge,ink);
        arc(.31+s+swing(t),2.57+s+swing(t),r,.032*f,magic?1:.72,0xffedb8,ink);
      }
      cut(side*1.21,-.46+.62*out,.21+.32*out,w*1.15,edge,ink);
      cut(-side*.36,-.25+.48*out,.18+.42*out,w*.89,edge,ink);
    }else{
      // A tight entry and a longer exit for a projectile or a thrust.
      cut(0,-.62+.94*out,.20+.66*out,w*(fit.shot?.79:1),edge,ink);
    }
    if(read){
      cut(-side*.86,-.49+.78*out,.32+.48*out,.098*f,edge,ink);
      cut(side*.22,-.32+.64*out,.24+.59*out,.08*f,edge,ink);
    }
    const count=low?2:read?8:heavy?6:4;
    for(let k=0;k<count;k++){
      const a=(k%2?-1:1)*(.37+.61*(k>>1)+.11*((variant+k)%3));
      const dist=(.31+.115*((k+turn)%4))*(heavy?1.07:1);
      const reach=dist*(.57+.7*out);
      const tail=reach-(.14+dist*.31)*Math.sqrt(f);
      const fall=-.21*t*t;
      slash(0,fall,tail-.012,reach+.032,.039*f,a,edge,ink);
      slash(0,fall,tail,reach,.022*f,a,0xffedac,ink);
    }
    function swing(t){return side*(magic?.87:.19)*t}
  }
  function begin(camera){
    mesh.visible=false;n=marks=0;
    right.setFromMatrixColumn(camera.matrixWorld,0).normalize();
    up.setFromMatrixColumn(camera.matrixWorld,1).normalize();
  }
  function draw(state,time,paint){
    if(paint.reduced||!paint.particles||state.phase!=='action'||state.winner!=null||!state.damageCues?.size)return;
    const low=paint.low||paint.busy303||paint.crowding?.size>6;
    const max=low?3:6;
    for(const [u,r] of state.damageCues){
      if(marks>=max)break;
      const age=time-r.at;
      if(!(age>=0&&age<.335&&r.amount>0&&u.id)||u.hidden||u.id.startsWith('T-'))continue;
      const c=r.contacts,event=c?(c.predicted||c.hit||c.graze||c.intercept):u.impact;
      if(!event||event.at!==r.at||!(event.loss>0)||!(/^[UBAM](0[1-9]|1[0-9]|20)$/.test(event.weaponId))||
        !['hit','predicted','graze','intercept'].includes(event.result)||
        ![r.x,r.y,event.sx,event.sy].every(Number.isFinite))continue;
      if(event.result==='predicted'&&globalThis.CoriumThree?.firstRead?.(u,r.at)===false)continue;
      base=paint.point(r.x,r.y,.48);
      dir.subVectors(base,paint.point(event.sx,event.sy,.48));
      const x=dir.dot(right),y=dir.dot(up),len=Math.hypot(x,y);
      if(!(len>.001))continue;
      cos=x/len;sin=y/len;
      scale=(event.result==='predicted'?1.14:1)*(low?.76:1);
      const start=n;
      burst(event,age,low);
      if(n>start)marks++;
    }
    if(!n)return;
    geo.setDrawRange(0,n);
    for(const attr of [xyz,rgba]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
    }
    mesh.visible=true;
  }
  return {begin,draw,count:()=>marks,dispose(){mesh.removeFromParent();material.dispose();geo.dispose()}};
}

function hook(src,key,value){
  if(src.split(key).length!==2)throw Error('contact303: '+key);
  return src.replace(key,()=>value);
}
export async function installContact303(root){
  const file=join(root,'assets/three/strike-art.js');
  let s=await readFile(file,'utf8');
  if(s.includes('makeCuts303('))throw Error('contact303 already installed');
  s=hook(s,'export function createTrails(T,parent){',makeCuts303+'\nexport function createTrails(T,parent){');
  s=hook(s,' let used=0;',' const cuts303=makeCuts303(T,parent,attackFitting,attackPose);\n let used=0;');
  s=hook(s,'begin(camera,secondary=22){','cuts303,begin(camera,secondary=22){\n     cuts303.begin(camera);');
  s=hook(s,'dispose(){mesh.removeFromParent();geo.dispose();mesh.material.dispose()}','dispose(){cuts303.dispose();mesh.removeFromParent();geo.dispose();mesh.material.dispose()}');
  const script=join(root,'territos/v17/three-renderer.js');
  let src=await readFile(script,'utf8');
  src=hook(src,'    i.trails.end();',`    if(!e.preview&&!showcase){
      paint.busy303=i.pacing?.step>0||i.used>150;
      i.trails.cuts303.draw(current,time,paint);
    }
    i.trails.end();`);
  src=hook(src,'function state(){const i=last;return {mode:','function state(){const i=last;return {contacts303:i?.trails?.cuts303?.count()??0,mode:');
  const sound=join(root,'territos/v17/sound.js'),battle=join(root,'territos/battle-v15.js');
  const before=await readFile(sound,'utf8');
  const audio=hook(hook(before,'  function play(kind,position=0,actor=null){',
    weight303+'\n  function play(kind,position=0,actor=null){'),
    "?pickEngagement(kind):null;",
    "?weight303(pickEngagement(kind),kind,actor,typeof state!=='undefined'?state?.elapsed:null,typeof EliteWeapons!=='undefined'?EliteWeapons:null):null;");
  const game=hook(await readFile(battle,'utf8'),"||kind==='field/gear'?position:null);",
    "||kind==='field/gear'||kind==='receive/hit'?position:null);");
  await Promise.all([writeFile(file,s),writeFile(script,src),writeFile(sound,audio),writeFile(battle,game)]);

}

// Keep one physical contact voice and the existing armor tail. Exchanging
// the timbre, instead of adding a second voice, preserves the mix limits.
export function weight303(fresh,kind,unit,clock,gear){
  if(!fresh||kind!=='receive/hit'||!gear)return fresh;
  const hit=unit?.impact;
  if(!hit||hit.at!==clock||hit.result!=='hit'||!hit.weaponId||!(hit.loss>0))return fresh;
  const type=gear.type(hit.weaponId);
  const take=(hit.take??0)%4;
  const pitch=[1,.957,1.031,.981][take]??1;
  function tune(sprite,speed,level){return {...fresh,sprite,speed:pitch*speed,level}}
  switch(type){
    case 'hammer':case 'shield':case 'cannon':return tune('smash',.88,.33);
    case 'blade':case 'spear':case 'hook':case 'twin':return tune('edge',1.09,.30);
    case 'coil':case 'vine':case 'living':case 'field':return tune('bark',1.22,.29);
    case 'scope':case 'aim':return tune('heavy',1.14,.33);
    case 'fist':case 'baton':case 'tool':return tune('body',.79,.31);
    default:return tune('body',1.07,.26);
  }
}
