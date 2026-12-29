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
  return function stagePoses(i,e){
    const rows=[],mid=((e.boardSize||10)-1)*.5;
    for(const [u,row] of i.actorsByUnit){
      if(!row.g?.visible)continue;
      const g=row.g,x=g.position.x+mid,y=g.position.z+mid,yaw=g.rotation.y;
      if(u.id){
        rows.push({id:u.id,side:u.side,serial:u.deployment,member:-1,x,y,yaw:yaw*deg,
          lift:row.appearance?.lift||0,scale:row.appearance?Math.max(.001,row.appearance.size):0,
          roll:-(row.appearance?.bank||0)*deg,joints:palette(row.external?.scene)});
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
