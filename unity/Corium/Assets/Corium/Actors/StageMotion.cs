using System.Collections.Generic;
using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        // A stage sample is taken AFTER the original character's action,
        // interruption, equipment and secondary-motion layers have mixed.
        // The GLBs have the same joint names. glTFast reflects local X.
        static readonly string[] StageJoints = {
            "pelvis","chest","head","right_upper_arm","right_forearm","right_hand",
            "left_upper_arm","left_forearm","left_hand","right_thigh","right_shin",
            "right_foot","left_thigh","left_shin","left_foot"
        };
        readonly Dictionary<View,Transform[]> stageRigs=new Dictionary<View,Transform[]>();
        readonly List<View> expiredRigs=new List<View>();

        void ReplayJoints(View v,float[] q)
        {
            if(!v.ready || !v.center || q==null || q.Length!=StageJoints.Length*4+3)return;
            if(!stageRigs.TryGetValue(v,out var bones)){
                bones=new Transform[StageJoints.Length];
                foreach(var bone in v.center.GetComponentsInChildren<Transform>(true)){
                    int index=System.Array.IndexOf(StageJoints,bone.name);
                    if(index>=0 && !bones[index]) bones[index]=bone;
                }
                stageRigs.Add(v,bones);
            }
            for(int j=0,k=0;j<bones.Length;j++,k+=4){
                if(!bones[j])continue;
                var rot=new Quaternion(q[k],-q[k+1],-q[k+2],q[k+3]);
                float norm=Quaternion.Dot(rot,rot);
                if(norm>.98f && norm<1.02f)bones[j].localRotation=rot;
            }
            if(bones[0])bones[0].localPosition=new Vector3(-q[60],q[61],q[62]);
        }
        public void FollowStage(BattleFrame frame,Battlefield field)
        {
            var poses=frame.camera?.poses;
            if(poses==null)return;
            foreach(var pair in stageRigs)if(pair.Key.retired)expiredRigs.Add(pair.Key);
            foreach(var v in expiredRigs)stageRigs.Remove(v);
            expiredRigs.Clear();
            foreach(var p in poses){
                if(p==null || p.side<0 || p.side>1)continue;
                var k=p.member==-2?Kind.Carrier:p.member==-1?Kind.Elite:Kind.Member;
                var id=new Id(k,p.side,p.serial,k==Kind.Member?p.member:0,k==Kind.Elite?p.id:null);
                if(!live.TryGetValue(id,out var v)||v.retired||!v.root)continue;
                var point=field.Point(p.x,p.y);
                point.y+=p.lift;
                v.yaw=180f-p.yaw;
                v.root.SetPositionAndRotation(point,Quaternion.Euler(0,v.yaw,0));
                if(k==Kind.Elite){
                    ReplayJoints(v,p.joints);
                    // Landing and boarding follow the authored carrier-to-cell flight.
                    if(p.scale>0){
                        v.pose.localScale=Vector3.one*p.scale;
                        v.pose.localPosition=Vector3.zero;
                        v.pose.localRotation=Quaternion.Euler(0,0,p.roll);
                    }
                }else if(k==Kind.Member){
                    // Retain the exact contact, stagger, mining recoil, lean and death
                    // clocks for this member, even while the formation turns.
                    v.pose.localRotation=Quaternion.AngleAxis(p.pitch,Vector3.right)*
                        Quaternion.AngleAxis(-p.twist,Vector3.up)*Quaternion.AngleAxis(-p.roll,Vector3.forward);
                    v.pose.localPosition=new Vector3(-p.dx,p.dy,p.dz);
                    v.pose.localScale=Vector3.one*Mathf.Max(.001f,p.scale);
                }else{
                    v.pose.localRotation=Quaternion.Euler(p.pitch,0,-p.roll);
                }
            }
        }
    }
}
