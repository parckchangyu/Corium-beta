using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        // Shared by the baked motion banks and the optional QA reader.
        static readonly string[] StageJoints = {
            "pelvis","chest","head","right_upper_arm","right_forearm","right_hand",
            "left_upper_arm","left_forearm","left_hand","right_thigh","right_shin",
            "right_foot","left_thigh","left_shin","left_foot"
        };
#if UNITY_WEBGL && !UNITY_EDITOR
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void CoriumBeginRigSample();
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void CoriumReadRig(string id,int side,int serial,float time,float x,float y,float yaw,float[] palette);
        float[] inspection;
        void InspectRigs(BattleFrame frame)
        {
            CoriumBeginRigSample();
            if(inspection==null)inspection=new float[StageJoints.Length*4+3];
            float mid=(frame.boardSize-1)*.5f;
            foreach(var pair in live){
                var v=pair.Value;
                if(v.id.kind!=Kind.Elite||!v.ready||v.retired||v.rig==null||!v.root||!v.rig.Inspect(inspection))continue;
                var pos=v.root.position;
                CoriumReadRig(v.id.AssetId,v.id.side,v.id.serial,frame.time,mid+pos.x,mid-pos.z,
                    180f-v.root.eulerAngles.y,inspection);
            }
        }
#endif
        public void FollowStage(BattleFrame frame,Battlefield field)
        {
            var poses=frame.camera?.poses;
            if(poses!=null)foreach(var p in poses){
                if(p==null || p.side<0 || p.side>1)continue;
                var k=p.member==-2?Kind.Carrier:p.member==-1?Kind.Elite:Kind.Member;
                var id=new Id(k,p.side,p.serial,k==Kind.Member?p.member:0,k==Kind.Elite?p.id:null);
                if(!live.TryGetValue(id,out var v)||v.retired||!v.root)continue;
                var point=field.Point(p.x,p.y);
                point.y+=p.lift;
                v.yaw=180f-p.yaw;
                v.root.SetPositionAndRotation(point,Quaternion.Euler(0,v.yaw,0));
                if(k==Kind.Elite){
                    // Only deployment and boarding change the model transform.
                    // Native rig playback has already resolved the skeleton.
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
#if UNITY_WEBGL && !UNITY_EDITOR
            if(frame.camera!=null&&frame.camera.inspect)InspectRigs(frame);
#endif
        }
    }
}
