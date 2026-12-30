// Read the authored pose, including interruption, nearest-target turns and
// procedural layers. No account or unrevealed order is sent to the player.
globalThis.CoriumStagePoses=(()=>{
  const names=['pelvis','chest','head','right_upper_arm','right_forearm','right_hand',
    'left_upper_arm','left_forearm','left_hand','right_thigh','right_shin','right_foot',
    'left_thigh','left_shin','left_foot'];
  const skeleton=new WeakMap(),deg=180/Math.PI;
  function palette(scene){
    if(!scene)return;
    if(!skeleton.has(scene)){
      const joints=names.map(k=>scene.getObjectByName(k));
      skeleton.set(scene,joints.every(Boolean)?joints:null);
    }
    const bones=skeleton.get(scene);
    if(!bones)return;
    const q=[];
    for(const bone of bones)q.push(bone.quaternion.x,bone.quaternion.y,bone.quaternion.z,bone.quaternion.w);
    const pos=bones[0].position;q.push(pos.x,pos.y,pos.z);
    return q;
  }
  return function stagePoses(i,e,time){
    const rows=[],mid=((e.boardSize||10)-1)*.5;
    for(const [u,row] of i.actorsByUnit){
      if(!row.g?.visible)continue;
      const g=row.g,x=g.position.x+mid,y=g.position.z+mid,yaw=g.rotation.y;
      if(u.id){
        rows.push({id:u.id,side:u.side,serial:u.deployment,member:-1,x,y,yaw:yaw*deg,
          lift:row.appearance?.lift||0,scale:row.appearance?Math.max(.001,row.appearance.size):0,
          roll:-(row.appearance?.bank||0)*deg,joints:palette(row.external?.scene)});
        // Unity replays its own death/retreat scale when no launch is
        // active. Fade the contact in that same interval, keeping the
        // actual scale sentinel intact for the native rig.
        if(row.exit&&Number.isFinite(time)&&Number.isFinite(row.exit.at)){
          const leave=row.exit.name==='retreat',age=time-row.exit.at;
          const t=Math.min(1,Math.max(0,(age-(leave?.52:.87))/(leave?.48:.33)));
          rows[rows.length-1].contact=1-t*t*(3-2*t);
        }
      }else if(row.platoon){
        const cs=Math.cos(yaw),sn=Math.sin(yaw);
        for(const n of row.platoon){
          if(!n.pivot.visible)continue;
          const p=n.pivot.position,t=n.deck.rotation,d=n.deck.position;
          rows.push({side:u.side,serial:u.serial,member:n.index,
            x:x+cs*p.x+sn*p.z,y:y+cs*p.z-sn*p.x,yaw:(yaw+n.pivot.rotation.y)*deg,
            pitch:t.x*deg,twist:t.y*deg,roll:t.z*deg,dx:d.x,dy:d.y,dz:d.z,scale:n.deck.scale.x});
        }
      }
    }
    for(const [side,row] of i.ships.entries()){
      if(!row?.g)continue;
      const g=row.g,p=g.position,r=g.rotation;
      // Both loaders normalize every carrier's bow to local +Z. The board
      // transform already points down the berth, including turns in transit.
      // StageMotion mirrors board Z with 180 - yaw, as it does for units.
      // Three centers the hull, Unity roots it at the keel. Retain hover,
      // banking and sinking by correcting a constant amount per model.
      // The coast has reefs up to .363 above its berth datum.
      const inset=Math.min((row.size?.y||0)*.5,e.stage>5?.45:.18);
      rows.push({side,member:-2,serial:0,x:p.x+mid,y:p.z+mid,yaw:r.y*deg,
        pitch:r.x*deg,roll:r.z*deg,lift:p.y-inset});
    }
    return rows;
  };
})();

// Keep only the last displayed sample per live actor, never a queue of
// delayed packets. Positions, foot IK, the weapon contact and travel time
// remain authoritative. A new serial, rewind, cut or lost frame starts clean.
;globalThis.CoriumStageMotion=(()=>{
  const history=new WeakMap();
  const rad=Math.PI/180;
  function mixRotation(q,last,i,w){
    const dot=q[i]*last[i]+q[i+1]*last[i+1]+q[i+2]*last[i+2]+q[i+3]*last[i+3];
    if(Math.abs(dot)>.9999999)return;
    // nlerp with the shortest quaternion arc. Opposite signs can describe
    // the exact same sample after a change of clip.
    let norm=0;
    for(let k=i;k<i+4;k++){
      q[k]=q[k]*(1-w)+last[k]*(dot<0?-w:w);
      norm+=q[k]*q[k];
    }
    if(norm>1e-9){
      const inv=1/Math.sqrt(norm);
      for(let k=i;k<i+4;k++)q[k]*=inv;
    }
  }
  function tilt(q,i,angle,yaw){
    const s=Math.sin(angle*.5),c=Math.cos(angle*.5);
    const x=q[i],y=q[i+1],z=q[i+2],w=q[i+3];
    q[i]=x*c+s*(yaw?-z:w); q[i+1]=y*c+s*(yaw?w:z);
    q[i+2]=z*c+s*(yaw?x:-y);q[i+3]=w*c-s*(yaw?y:x);
  }
  function atRest(v,seconds,weight){
    const serial=(v.serial||0)*1.752+(v.member+2)*2.1+(v.side||0)*.915;
    const phase=serial+(v.id?Number(v.id.slice(1))*.613:0);
    const t=seconds*(1.63+.27*Math.cos(phase)) +phase;
    const mechanical=v.id?.[0]==='M';
    const breath=weight*(Math.sin(t)+.17*Math.sin(2*t-.43));
    const look=weight*Math.sin(t*.51)*Math.pow(.5+.5*Math.cos(t*.97),4);
    if(v.joints?.length===63){
      tilt(v.joints,4,rad*(mechanical?.35:1.65)*breath,false);
      tilt(v.joints,8,rad*(mechanical?7:4.8)*look,true);
      tilt(v.joints,8,rad*-.87*breath,false);
    }else if(v.member>=0){
      v.pitch+=breath*1.47;
      v.twist+=look*2.75;
    }
  }
  // A field is sampled once before open() creates the environment clock.
  // Give the first sample a finite baseline for the idle blend.
  return function stageMotion(view,rows,time,air=0,reduced){
    if(!view||view.winner!=null||reduced||!Number.isFinite(time)){
      history.delete(view);return rows;
    }
    const planning=view.phase==='command',prior=history.get(view);
    const dt=prior?time-prior.time:0;
    const flow=prior&&dt>0&&dt<.115&&view.round===prior.round&&!prior.planning&&!planning;
    const current=new Map();
    const bodyTime=time+(planning?(globalThis.CoriumPoseClock?.frame(view)||0):0);
    const airDt=prior?Math.min(.1,Math.max(0,air-prior.air)):0;
    const amount=prior?.rest??0;
    const rest=planning?Math.min(1,amount+airDt*4.8):Math.max(0,amount-airDt*6);
    const effects=rest>0&&globalThis.CoriumEffects?.forScene(view);
    function age(event){
      if(event==null)return Infinity;
      // Remember which contacts have already played even if the first
      // action tick shares the last command tick's timestamp.
      const shift=effects?effects.offset(event):0;
      return bodyTime-(event.at??event)+(planning?0:shift);
    }
    const hold=prior&&prior.planning===planning&&prior.round===view.round&&
      (view.pause||dt===0&&air===prior.air);
    for(const v of rows){
      if(v.member===-2)continue;
      const key=v.side+'/'+v.serial+'/'+v.member+'/'+(v.id||'');
      const last=flow&&prior.rows.get(key),q=v.joints;
      // A true pause holds every channel. Planning can finish the previous clip.
      const fixed=hold&&prior.rows.get(key);
      if(fixed&&fixed.x===v.x&&fixed.y===v.y&&fixed.scale===v.scale&&
          fixed.joints?.length===q?.length){
        if(q)v.joints=fixed.joints;
        v.yaw=fixed.yaw;
        if(v.member>=0){v.pitch=fixed.pitch;v.roll=fixed.roll;v.twist=fixed.twist}
        current.set(key,v);continue;
      }
      if(rest>0&&air>0&&!view.pause&&v.scale!==0.001){
        const owner=v.member===-1?
          view.captains?.find(u=>u.side===v.side&&u.deployment===v.serial&&u.id===v.id):
          view.troops?.find(u=>u.side===v.side&&u.serial===v.serial);
        const unit=v.member<0?owner:owner?.members?.find(m=>m?.index===v.member)??owner?.members?.[v.member];
        if(owner&&unit&&owner.live!==false&&(planning||!owner.windup)&&(unit.curhp??unit.hp??1)>0){
          // A member can be hit independently of its squad. Blend breath
          // in after its last contact rather than snapping to full weight
          // at the end of the clip. Retain that age through a quick ready.
          const quiet=Math.min(age(unit.strike)-.46,age(unit.impact)-.36,age(owner.impact)-.36,
            age(owner.stepAt)-(owner.stepDuration||0));
          const weight=Math.min(rest,quiet/.15);
          if(weight>0)atRest(v,air,weight*weight*(3-2*weight));
        }
      }
      if(last&&Math.abs(v.x-last.x)+Math.abs(v.y-last.y)<.65&&
          !v.lift&&!last.lift&&Math.abs(v.scale-last.scale)<.06){
        const turn=Math.atan2(Math.sin((last.yaw-v.yaw)*rad),Math.cos((last.yaw-v.yaw)*rad));
        v.yaw+=turn/rad*Math.exp(-dt/.026);
        if(q?.length===63&&last.joints?.length===63){
          // Fast wrists stay on the release, the clavicles and gaze settle
          // slightly later. Keep pelvis translation and legs locked to IK.
          const torso=Math.exp(-dt/.019),arm=Math.exp(-dt/.009);
          for(let k=4;k<36;k+=4)mixRotation(q,last.joints,k,k<12?torso:arm);
        }else if(v.member>=0){
          const w=Math.exp(-dt/.017);
          v.twist+=(last.twist-v.twist)*w;
          v.pitch+=(last.pitch-v.pitch)*w;
          v.roll+=(last.roll-v.roll)*w;
        }
      }
      // The player consumes float32s. Keep the bridge compact and avoid
      // converting 60 full-precision decimals per elite on every repaint.
      if(q)for(let k=0;k<q.length;k++)q[k]=Math.round(q[k]*1e5)/1e5;
      current.set(key,v);
    }
    history.set(view,{air,rest,time,rows:current,round:view.round,planning});
    return rows;
  };
})();
