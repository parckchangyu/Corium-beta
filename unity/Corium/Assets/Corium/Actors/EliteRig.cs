using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        // Native playback for both shared and standalone fields. Every score
        // belongs to one skeleton and includes hand grips and planted feet.
        sealed class EliteRig
        {
            const int FrameBytes=51;
            const int BoneCount=15;
            readonly Transform[] bones=new Transform[BoneCount];
            readonly Quaternion[] rest=new Quaternion[BoneCount];
            readonly Vector3[] offsets=new Vector3[BoneCount];
            readonly Quaternion[] from=new Quaternion[BoneCount];
            readonly Quaternion[] shown=new Quaternion[BoneCount];
            Vector3 fromHip,shownHip;
            string lastClip;
            float previous=-1,transition=-1,blendSpan;
            Dictionary<string,Curve> score;
            bool initialized;
            static readonly Dictionary<string,Dictionary<string,Curve>> library=
                new Dictionary<string,Dictionary<string,Curve>>();
            static readonly HashSet<char> loaded=new HashSet<char>();
            static readonly string[] Strike={"attack0","attack1","attack2","attack3","attack4","attack5"};
            static readonly string[] Gather={"wind0","wind1","wind2","wind3","wind4","wind5"};

            public EliteRig(Transform root)
            {
                foreach(var bone in root.GetComponentsInChildren<Transform>(true)){
                    int n=System.Array.IndexOf(StageJoints,bone.name);
                    if(n<0)continue;
                    bones[n]=bone;rest[n]=bone.localRotation;offsets[n]=bone.localPosition;
                }
            }
#if UNITY_WEBGL && !UNITY_EDITOR
            // Return the joint values that will actually be rendered, in
            // glTF coordinates. Sampling never edits a Transform.
            public bool Inspect(float[] palette)
            {
                for(int j=0,k=0;j<BoneCount;j++,k+=4){
                    if(!bones[j])return false;
                    var q=bones[j].localRotation;
                    palette[k]=q.x;palette[k+1]=-q.y;palette[k+2]=-q.z;palette[k+3]=q.w;
                }
                var hip=bones[0].localPosition;
                palette[60]=-hip.x;palette[61]=hip.y;palette[62]=hip.z;
                return true;
            }
#endif
            static Dictionary<string,Curve> Load(string id)
            {
                if(loaded.Add(id[0])){
                    var bank=Resources.Load<TextAsset>("Corium/EliteMotion"+id[0]);
                    if(bank){
                        byte[] bytes=bank.bytes;
                        using(var reader=new BinaryReader(new MemoryStream(bytes,false))){
                            if(reader.ReadString()=="EM2")while(reader.BaseStream.Position<bytes.Length){
                                var key=reader.ReadString();
                                int count=reader.ReadByte();
                                var curves=new Dictionary<string,Curve>(count);
                                for(int i=0;i<count;i++){
                                    var name=reader.ReadString();
                                    int frames=reader.ReadByte();
                                    curves[name]=new Curve(bytes,(int)reader.BaseStream.Position,frames);
                                    reader.BaseStream.Position+=frames*FrameBytes;
                                }
                                library[key]=curves;
                            }
                        }
                    }
                }
                library.TryGetValue(id,out var result);
                return result;
            }

            readonly struct Curve
            {
                readonly byte[] data;
                readonly int start,count;
                public Curve(byte[] bytes,int offset,int frames){data=bytes;start=offset;count=frames;}
                float Log(int i){
                    float s=(data[i]<128?data[i]:data[i]-256)/127f;
                    return s*Mathf.Abs(s);
                }
                float Coord(int i){
                    int raw=data[i]+256*data[i+1];
                    return (raw<32768?raw:raw-65536)*.0001f;
                }
                // glTFast reflects local X, including forearm and boot axes.
                Vector3 Axis(int i)=>new Vector3(Log(i),-Log(i+1),-Log(i+2));
                static Quaternion Rotation(Vector3 axis){
                    float angle=axis.magnitude*180f;
                    return angle<.0001f?Quaternion.identity:Quaternion.AngleAxis(angle,axis);
                }
                Vector3 Hip(int i)=>new Vector3(-Coord(i+45),Coord(i+47),Coord(i+49));
                // Monotone Hermite interpolation of the authored log channels.
                // A tangent vanishes at an extremum, so a grip never runs past
                // its contact key. Across the +/-pi cut use the shortest arc.
                static float Tangent(float a,float b)=>a*b>0?2*a*b/(a+b):0;
                static Vector3 Slope(Vector3 a,Vector3 b)=>new Vector3(
                    Tangent(a.x,b.x),Tangent(a.y,b.y),Tangent(a.z,b.z));
                static Vector3 Sample(Vector3 p,Vector3 a,Vector3 b,Vector3 n,float k){
                    Vector3 delta=b-a;
                    float j=1-k;
                    return a+(k*k*(3-2*k))*delta+k*j*(j*Slope(a-p,delta)-k*Slope(delta,n-b));
                }
                public void Apply(Transform[] rig,float fraction,bool lowerOnly=false,bool loop=false){
                    float f=Mathf.Clamp01(fraction)*(count-1);
                    int index=Mathf.Min(count-2,Mathf.FloorToInt(f));
                    int a=start+index*FrameBytes,b=a+FrameBytes;
                    float k=f-index;
                    int p=index>0?a-FrameBytes:loop?start+(count-2)*FrameBytes:a;
                    int n=index+2<count?b+FrameBytes:loop?start+FrameBytes:b;
                    if(rig[0])rig[0].localPosition=Sample(Hip(p),Hip(a),Hip(b),Hip(n),k);
                    for(int j=0;j<BoneCount;j++){
                        if(!rig[j]||(lowerOnly&&j>0&&j<9))continue;
                        int o=j*3;
                        Vector3 prev=Axis(p+o),left=Axis(a+o),right=Axis(b+o),next=Axis(n+o);
                        if((prev-left).sqrMagnitude>.49f)prev=left;
                        if((next-right).sqrMagnitude>.49f)next=right;
                        rig[j].localRotation=(left-right).sqrMagnitude>.49f
                            ?Quaternion.Slerp(Rotation(left),Rotation(right),k)
                            :Rotation(Sample(prev,left,right,next,k));
                    }
                }
            }
            public static float HitSpan(string result){
                switch(result){
                    case "intercept":return .16f;
                    case "graze":return .225f;
                    case "predicted":return .46f;
                    default:return .295f;
                }
            }

            public void Play(View v,Combatant u,string clip,float age,float t,float bodyTime,bool reduced)
            {
                if(!initialized){score=Load(u.id);initialized=true;}
                float local=(reduced?0f:bodyTime)+Noise(v.seed,12)*9f;
                // Transport is measured in cells. The two heel contacts stay
                // attached to the travelled distance at every battle speed.
                float walk=Mathf.Clamp01(u.step);
                if(u.moving&&!u.forced){
                    // One score loop advances one unit of source-space ground.
                    // Scale by the dressed model, not one loop per grid edge:
                    // a diagonal is longer, and short rigs need more steps.
                    float stride=Mathf.Clamp(v.fit.localScale.y,.68f,1.08f);
                    walk=Mathf.Repeat(v.travelled/stride,1f);
                }
                string key=clip;
                float f;
                switch(clip){
                    case "walk":f=walk;break;
                    case "idle":f=Mathf.Repeat(local,10f)/10f;break;
                    case "guard":f=age/.36f;break;
                    case "wind":key=Gather[v.strikes%6];f=age/Mathf.Max(.001f,u.windupSpan);break;
                    case "attack":key=Strike[Mathf.Max(0,v.strikes-1)%6];f=age/.38f;break;
                    case "critical":f=age/.516f;break;
                    case "hit":
                        if(u.impactResult=="predicted"||u.impactResult=="intercept"||u.impactResult=="graze")key=u.impactResult;
                        f=age/HitSpan(u.impactResult);break;
                    case "cast":f=age/Mathf.Max(.01f,u.castSpan);break;
                    case "skill":f=age/.62f;break;
                    case "dodge":f=age/.36f;break;
                    case "death":f=age/.8f;break;
                    case "deploy":f=age/.7f;break;
                    case "retreat":f=age/.58f;break;
                    case "heal":f=age/.4f;break;
                    default:key="idle";f=0;break;
                }
                if((clip=="cast"||clip=="skill")&&score!=null&&!string.IsNullOrEmpty(u.skillId)){
                    string phrase=clip+u.skillId;
                    if(score.ContainsKey(phrase))key=phrase;
                }
                if(score==null||!score.TryGetValue(key,out var pose)){
                    // Sparse source curves need a neutral reset even on an old,
                    // unpacked project without a score bank.
                    for(int j=0;j<BoneCount;j++)if(bones[j]){
                        bones[j].localRotation=rest[j];bones[j].localPosition=offsets[j];
                    }
                    if(clip=="wind"){clip="attack";f*=.38f;}
                    else if(clip=="attack")f=Mathf.Lerp(.24f/.52f,1,f);
                    else if(clip=="critical")f=Mathf.Lerp(.30f/.68f,1,f);
                    if(v.clips.TryGetValue(clip,out var motion))motion.SampleAnimation(v.clipRoot,Mathf.Clamp01(f)*Mathf.Max(0,motion.length-.0001f));
                    return;
                }

                bool contact=clip=="attack"||clip=="critical"||clip=="skill"||clip=="hit";
                float dt=bodyTime-previous;
                bool changed=lastClip!=key;
                bool cut=dt<0||previous<0||dt>.25f;
                if(cut)blendSpan=0;
                else if(changed){
                    // A confirmed contact must be visible even after a skipped
                    // frame. Only the non-impact transitions borrow a pose.
                    transition=bodyTime;
                    blendSpan=contact?0:clip=="idle"?.115f:clip=="walk"?.055f:.05f;
                    for(int j=0;j<BoneCount;j++)if(bones[j])from[j]=bones[j].localRotation;
                    if(bones[0])fromHip=bones[0].localPosition;
                }
                lastClip=key;previous=bodyTime;
                pose.Apply(bones,f,false,clip=="walk");
                if(clip=="idle"&&f>.964f){
                    // Crossfade the sampled idle phrase back into its first key.
                    float a=Smooth((f-.964f)/.036f);
                    for(int j=0;j<BoneCount;j++)if(bones[j]){
                        var b=bones[j];var end=b.localRotation;
                        fromIdle[j]=end;
                    }
                    var hip=bones[0]?bones[0].localPosition:Vector3.zero;
                    pose.Apply(bones,0);
                    Blend(fromIdle,hip,a);
                }
                if(u.moving&&!u.forced&&(contact||clip=="cast"||clip=="heal"||clip=="wind"))
                    score["walk"].Apply(bones,walk,true,true);
                // Ease into the incoming head turn along with the sampled pose.
                if(!reduced)Secondary(v,u,clip,age,local,f);
                if(blendSpan>0&&bodyTime-transition<blendSpan)
                    Blend(from,fromHip,Smooth((bodyTime-transition)/blendSpan));

                // The guard clip ends in a braced stance. Let the chest and
                // eyes keep moving there without moving either foot or hand.
                if(!reduced&&clip=="guard"&&age>.18f){
                    float phase=local*(1.62f+.24f*v.rate);
                    float weight=Smooth((age-.18f)/.30f);
                    float breath=weight*Mathf.Sin(phase)*(v.faction=="monarch"?.38f:1.18f);
                    float scan=weight*Mathf.Sin(phase*.55f)*Smooth(Mathf.Cos(phase*.88f)*.5f+.5f);
                    if(bones[1])bones[1].localRotation*=Quaternion.Euler(breath,0,0);
                    if(bones[2])bones[2].localRotation*=Quaternion.Euler(-.65f*breath,4.4f*scan,0);
                }

                // The sampled receipt faces forward. Turn chest and gaze into
                // the actual incoming direction. Keep a concurrent strike and
                // its hand contact intact under the glancing reaction.
                float span=HitSpan(u.impactResult);
                if(Recent(t,u.hitAt,span)&&clip!="death"&&clip!="retreat"&&clip!="dodge"){
                    float x=u.sourceX-u.x,y=u.sourceY-u.y;
                    float side=x*x+y*y>.0001f?Mathf.Sin((180-v.yaw)*Mathf.Deg2Rad-Mathf.Atan2(x,y)):0;
                    float k=(t-u.hitAt)/span;
                    float kick=Smooth((k+.045f)/.15f)*(1-Smooth((k-.105f)/.8f));
                    if(u.impactResult=="predicted")kick*=1.26f;
                    else if(u.impactResult=="intercept")kick*=.55f;
                    if(bones[1])bones[1].localRotation*=Quaternion.Euler(clip=="hit"?0:-5*kick,side*13*kick,side*8*kick);
                    if(bones[2])bones[2].localRotation*=Quaternion.Euler(2*kick,-side*9*kick,side*6*kick);
                }
                Settle(dt,cut,changed,u.moving&&!u.forced,reduced);
            }
            // Add small, delayed transfers on top of the baked performance.
            // These are additive joint angles, never extra attacks, root travel
            // or a second animation clock. At contact both hands are untouched.
            void Secondary(View v,Combatant u,string clip,float age,float local,float f)
            {
                bool plated=v.faction=="monarch", organic=v.faction=="astra";
                bool loose=v.faction=="black_comet";
                float mass=plated?1.18f:organic?1.09f:loose?.94f:1f;
                float side=((v.seed+v.strikes)&1)==0?1:-1;
                float torso=0,yaw=0,roll=0,nod=0,gaze=0;
                if(clip=="idle"){
                    // The eyes lead the chest on a staggered perimeter check.
                    float period=local*v.rate/(plated?5.6f:4.8f);
                    float pulse=Mathf.Repeat(period,1f);
                    float direction=(Mathf.FloorToInt(period)&1)==0?1:-1;
                    float alert=Smooth((pulse-.18f)/.11f)*(1-Smooth((pulse-.53f)/.25f));
                    float follow=Smooth((pulse-.24f)/.16f)*(1-Smooth((pulse-.56f)/.26f));
                    float breathing=Mathf.Sin(local*(organic?2.64f:2.18f)*v.rate);
                    torso=breathing*(plated?.19f:organic?.91f:.54f);
                    yaw=direction*follow*(loose?3.1f:1.65f);
                    gaze=direction*alert*(plated?3.2f:organic?7.6f:5.6f)-yaw;
                    nod=-.6f*torso+alert*(loose?2.1f:-1.3f);
                    roll=follow*direction*(loose?1.85f:.63f);
                }else if(clip=="attack"||clip=="critical"||clip=="skill"){
                    // Settle back into the stance in two stages. Let the
                    // shoulder stop first, then let the head find the target.
                    float span=clip=="skill"?.40f:clip=="critical"?.35f:.286f;
                    float a=age/(span*mass);
                    float impulse=Smooth(a/.16f)*(1-Smooth((a-.16f)/.42f));
                    float catchUp=Smooth((a-.30f)/.26f)*(1-Smooth((a-.56f)/.44f));
                    float lag=Smooth((a-.04f)/.21f)*(1-Smooth((a-.25f)/.45f));
                    float gain=(clip=="critical"?1.28f:clip=="skill"?1.12f:1f)*(plated?.74f:loose?1.14f:1f);
                    bool close=u.rng<=1;
                    float drive=gain*(impulse-.36f*catchUp);
                    torso=drive*(close?3.45f:-3.05f);
                    yaw=side*drive*(close?5.2f:1.63f);
                    roll=side*drive*(organic?2.6f:loose?2.3f:1.12f);
                    nod=gain*lag*(close?-2.65f:2.32f);
                    gaze=-.74f*yaw;
                }else if(clip=="wind"||clip=="cast"){
                    float coil=Smooth(f/.63f)*(1-Smooth((f-.66f)/.34f));
                    torso=coil*(plated?1.55f:2.55f);
                    roll=coil*side*(loose?2.26f:.84f);
                    nod=-torso;
                }else return;
                if(bones[1])bones[1].localRotation*=Quaternion.Euler(torso,yaw,roll);
                if(bones[2])bones[2].localRotation*=Quaternion.Euler(nod,gaze,-.58f*roll);
            }

            // A strike can interrupt an unrelated clip without a windup.
            // Preserve its hit time and bound only discontinuities in the
            // displayed rig. Never filter the walking pelvis or either boot.
            void Settle(float dt,bool cut,bool changed,bool walking,bool reduced)
            {
                bool smooth=!cut&&!reduced&&dt<.12f;
                float seconds=changed?Mathf.Max(dt,.008f):dt;
                float limit=Mathf.Min(46f,seconds*1740f);
                float threshold=Mathf.Cos(limit*Mathf.Deg2Rad*.5f);
                for(int j=0;j<BoneCount;j++){
                    var bone=bones[j];
                    if(!bone)continue;
                    var q=bone.localRotation;
                    if(smooth&&(!walking||(j>0&&j<9))&&Mathf.Abs(Quaternion.Dot(shown[j],q))<threshold){
                        q=Quaternion.RotateTowards(shown[j],q,limit);
                        bone.localRotation=q;
                    }
                    shown[j]=q;
                }
                if(bones[0]){
                    var hip=bones[0].localPosition;
                    if(smooth&&!walking){
                        hip=Vector3.MoveTowards(shownHip,hip,seconds*5.4f);
                        bones[0].localPosition=hip;
                    }
                    shownHip=hip;
                }
            }
            readonly Quaternion[] fromIdle=new Quaternion[BoneCount];
            void Blend(Quaternion[] rotations,Vector3 hip,float k){
                if(bones[0])bones[0].localPosition=Vector3.Lerp(hip,bones[0].localPosition,k);
                for(int j=0;j<BoneCount;j++)if(bones[j])
                    bones[j].localRotation=Quaternion.Slerp(rotations[j],bones[j].localRotation,k);
            }
        }
    }
}
