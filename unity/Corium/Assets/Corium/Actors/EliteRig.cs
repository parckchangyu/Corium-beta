using System.Collections.Generic;
using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        // The GLBs have sparse curves (e.g. guard animates the left knee;
        // attack and idle never touch it). Reset the bound joints before
        // sampling. Otherwise the last guard pose leaks into every later clip.
        sealed class EliteRig
        {
            readonly struct Joint
            {
                readonly Transform bone;
                readonly Quaternion rotation;
                readonly Vector3 offset;

                public Joint(Transform node)
                {
                    bone=node;
                    rotation=node.localRotation;
                    offset=node.localPosition;
                }
                public void Reset()
                {
                    bone.localRotation=rotation;
                    bone.localPosition=offset;
                }
            }

            readonly Joint[] joints;
            readonly Transform hips, chest, head, arm, forearm, support;

            public EliteRig(Transform root)
            {
                var bones=new List<Joint>(15);
                foreach (var bone in root.GetComponentsInChildren<Transform>(true))
                {
                    switch (bone.name)
                    {
                        case "pelvis": hips=bone; break;
                        case "chest": chest=bone; break;
                        case "head": head=bone; break;
                        case "right_upper_arm": arm=bone; break;
                        case "left_upper_arm": support=bone; break;
                        case "right_forearm": forearm=bone; break;
                        case "left_forearm": case "left_hand": case "right_hand":
                        case "right_thigh": case "left_thigh":
                        case "right_shin": case "left_shin":
                        case "right_foot": case "left_foot": break;
                        default: continue;
                    }
                    bones.Add(new Joint(bone));
                }
                joints=bones.ToArray();
            }

            static void Sample(View v,AnimationClip clip,float fraction)
            {
                clip.SampleAnimation(v.clipRoot,Mathf.Clamp01(fraction)*Mathf.Max(0,clip.length-.0001f));
            }

            public void Play(View v,Combatant u,string clip,float age,float t)
            {
                foreach (var joint in joints) joint.Reset();
                if (!v.clips.TryGetValue(clip,out var motion) && !v.clips.TryGetValue("idle",out motion)) return;
                float local=(t+v.delay)*v.rate;
                float walk=Mathf.Repeat(v.travelled*(u.faction=="astra"?1.22f:1.42f),1);
                bool layered=u.moving&&(clip=="hit"||clip=="attack"||clip=="critical"||clip=="heal");
                Vector3 gait=default;
                if (layered && hips && v.clips.TryGetValue("walk",out var legs))
                {
                    Sample(v,legs,walk);
                    gait=hips.localPosition;
                }
                else layered=false;

                float fraction;
                switch (clip)
                {
                    case "walk": fraction=walk; break;
                    case "idle": fraction=Mathf.Repeat(local/Mathf.Max(.01f,motion.length),1); break;
                    case "guard": fraction=age/.28f; break;
                    // Authored contact keyframes are at 240/520 and 300/680 ms.
                    case "attack": fraction=Mathf.Lerp(.24f/.52f,1,age/.38f); break;
                    case "critical": fraction=Mathf.Lerp(.30f/.68f,1,age/.38f); break;
                    case "hit": fraction=age/.22f; break;
                    case "death": fraction=age/1.12f; break;
                    case "deploy": fraction=age/.65f; break;
                    case "retreat": fraction=age/.94f; break;
                    case "heal": fraction=age/.40f; break;
                    case "dodge": fraction=age/.48f; break;
                    case "skill": fraction=age/.50f; break;
                    default: fraction=age/Mathf.Max(.01f,motion.length); break;
                }
                Sample(v,motion,fraction);
                if (layered) hips.localPosition=gait;
                if (clip!="idle"&&clip!="walk"&&clip!="guard"&&clip!="attack"&&clip!="critical") return;

                bool feral=u.faction=="astra", clockwork=u.faction=="monarch";
                bool ragged=u.faction=="black_comet";
                float breathing=Mathf.Sin(local*(feral?3.56f:2.56f));
                float attention=Smooth(v.aimBlend);
                float idle=clip=="idle"?1-attention:0;
                float scan=IdleSignal(v,local,out float shift)*idle;
                if (clockwork) scan=Latch(scan);
                float align=Mathf.Clamp(Mathf.DeltaAngle(v.yaw,180f-u.heading),-28f,28f);
                float raise=clip=="guard"?0:attention*(u.rng>1?1:.33f);
                float recoil=Recent(t,u.attackAt,.37f)?Mathf.Exp(-(t-u.attackAt)*11f):0;
                float tilt=idle*(ragged?4.6f:feral?3.6f:1.6f)*shift;
                if (head) head.localRotation*=Quaternion.Euler(
                    tilt+(feral?3.1f:1.3f)*breathing-2*raise,scan*(feral?27:19)+align*.34f,-tilt*.73f);
                if (chest) chest.localRotation*=Quaternion.Euler(
                    raise*4f-recoil*3,scan*6+align*.57f,(ragged?2.3f:1.2f)*breathing*idle);
                if (arm) arm.localRotation*=Quaternion.Euler(-7*raise+tilt,-3*raise,-recoil*4);
                if (support) support.localRotation*=Quaternion.Euler(-4f*raise,2*raise,tilt);
                if (forearm) forearm.localRotation*=Quaternion.Euler(-6*raise+shift*idle*5,0,0);
            }
        }
    }
}
