// Soft bind for unrigged GLBs. Coordinates and pivots are in the member's
// normalized, foot-centred space. Mesh data are shared between deployments,
// while every pose and every skeleton has an independent transform palette.
const FieldRig=(()=>{
  const gate=(a,b,v)=>smooth((v-a)/(b-a));
  function bind(model,faction,tier,role){
    const H=model.height,W=model.width,D=model.depth;
    const hull=model.tracked,wing=model.locomotion==='hover',beast=model.locomotion==='beast';
    const shape=model.pivot,nodes=[],old=new Set();

    shape.updateMatrixWorld(true);
    shape.traverse(o=>{
      if(o.isMesh)nodes.push(o);
    });
    if(!nodes.length)throw Error('Empty squad asset');
    const badge={joint:0,position:new T.Vector3(),score:-Infinity};
    const band=hull?.458:beast?.477:wing?.304:.601;
    const attachments=[];
    const points=[[0,0,0],[0,.49,0],[0,.797,.03]];
    for(const side of [-1,1]){
      points.push([side*.215,beast?.373:.443,beast?-.235:.017]);
      points.push([side*.289,beast?.388:.695,beast?.235:.004]);
    }
    for(const o of nodes){
      const geo=o.geometry.clone().applyMatrix4(o.matrixWorld),p=geo.attributes.position;
      const indices=new Uint8Array(p.count*4),weights=new Float32Array(p.count*4);
      for(let j=0;j<p.count;j++){
        const x=p.getX(j)/W,y=p.getY(j)/H,z=p.getZ(j)/D;
        const k=j*4,i=x<0?3:5,edge=gate(.07,.265,Math.abs(x));
        const high=gate(.40,.66,y),low=1-gate(.23,.493,y);
        let leg=0,arm=0,head=0,torso=0;
        if(hull){
          // Wheels, axles and track beds stay rigid under suspension.
          torso=gate(.54,.861,y);
        }else if(wing){
          arm=gate(.24,.45,Math.abs(x));
          torso=(1-arm)*high;
        }else if(beast){
          const pad=(1-gate(.198,.425,y))*gate(.025,.159,Math.abs(x));
          arm=pad*gate(-.108,.108,z);leg=pad-arm;
          head=(1-pad)*gate(.081,.331,z)*gate(.36,.71,y);
          torso=(1-pad-head)*gate(.238,.557,y);
        }else{
          const limb=role==='guard'?gate(.182,.33,Math.abs(x)):edge;
          arm=limb*gate(.17,.442,y)*(1-gate(.765,.941,y));
          leg=(1-arm)*low*gate(.004,.117,Math.abs(x));
          head=(1-arm-leg)*gate(.739,.886,y);
          torso=(1-arm-leg-head)*high;
        }
        // At most four influences after combining the two central groups.
        // Preserve the rigid front armour on tracked vehicles.
        const pairs=[[i,leg],[i+1,arm],[2,head],[1,torso],[0,Math.max(0,1-leg-arm-head-torso)]];
        let total=0,count=0;
        for(const [bone,w] of pairs)if(w>.00001&&count<4){
          indices[k+count]=bone;weights[k+count]=w;total+=w;count++;
        }
        for(let l=0;l<count;l++)weights[k+l]/=total;
        // Place the house seal on the actual breastplate. A long muzzle or
        // a flanking blade must not move the insignia into empty space.
        const score=z-5.6*Math.max(0,Math.abs(x)-.081)-4.1*Math.max(0,Math.abs(y-band)-.064);
        if(score>badge.score){
          badge.score=score;badge.position.set(0,band*H,p.getZ(j)+.009);
          let best=0;
          for(let l=1;l<count;l++)if(weights[k+l]>weights[k+best])best=l;
          badge.joint=indices[k+best];
        }
      }
      geo.setAttribute('skinIndex',new T.Uint8BufferAttribute(indices,4));
      geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.map?.isTexture){
        m.map.anisotropy=Math.max(4,m.map.anisotropy);
      }
      attachments.push({geo,mat:o.material});old.add(o.geometry);
    }
    if(!model.fieldKit)for(const g of old)g.dispose();
    model.bind={attachments,badge,points:points.map(([x,y,z])=>new T.Vector3(x*W,y*H,z*D)),beast,wing,hull};
    // Retain only the geometry used for rendering and later disposal.
    model.pivot=new T.Group();
    for(const a of attachments)model.pivot.add(new T.Mesh(a.geo,a.mat));
  }
  function create(model,n){
    const {points,attachments}=model.bind;
    const root=new T.Group(),joints=points.map((p,i)=>{
      const joint=new T.Bone();joint.name='Field hinge '+i;joint.position.copy(p);root.add(joint);return joint;
    });
    root.updateMatrixWorld(true);
    const skeleton=new T.Skeleton(joints);skeleton.calculateInverses();n.skeleton=skeleton;
    for(const a of attachments){
      const mesh=new T.SkinnedMesh(a.geo,a.mat);
      mesh.bind(skeleton,new T.Matrix4());
      mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    }
    return root;
  }
  function sample(n,t,step,air,look,fire,side,work,hit,guard,weld,die,aim,weight){
    const {points,beast,wing,hull}=n.model.bind;
    const joints=n.skeleton.bones,h=n.h;
    const settle=guard?.117:0;
    const service=weld*(.65+.35*Math.sin(t*9));
    for(let k=1;k<7;k++){joints[k].position.copy(points[k]);joints[k].rotation.set(0,0,0)}
    if(hull){
      joints[1].rotation.y=look*.49+fire*side*.085;
      joints[1].rotation.x=-.053*fire+.08*hit+.134*work-.055*aim+.071*service;
      joints[1].position.z-=.039*h*fire;
      return;
    }
    joints[2].rotation.set(.088*air-.051*hit+.144*service-.07*aim,look,.052*fire*side);
    joints[1].rotation.set(.036*air+.181*work-.185*hit+.18*service+.064*weight,step*.052+.093*side*fire,0);
    joints[1].position.y+=(.009*air-.029*hit-settle*.35)*h;
    for(const s of [-1,1]){
      const k=s===-1?3:5,leg=joints[k],arm=joints[k+1],lead=s*step;
      if(wing){
        arm.rotation.set(.06*look,.14*s*step,.165*s*air-.18*s*fire+.28*s*die+s*(.09*service+.11*aim+.08*work));
        arm.position.y+=h*(.022*air-.036*hit);
        continue;
      }
      const advance=beast?.202:.255;
      leg.rotation.x=advance*lead;
      leg.position.y+=h*.044*Math.max(0,lead);
      if(beast){
        arm.rotation.x=-lead*.23+.125*fire;
        arm.position.y+=h*.049*Math.max(0,-lead);
      }else{
        arm.rotation.set(-lead*.144-.16*fire-.212*work-settle-.166*aim+.204*service-.131*weight,.122*s*fire*side,.046*air*s);
        arm.position.z+=.062*h*(fire+settle);
      }
    }
  }
  return {bind,create,sample};
})();
