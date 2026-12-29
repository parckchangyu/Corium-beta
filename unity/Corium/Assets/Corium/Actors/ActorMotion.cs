using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        static readonly int StepId=Shader.PropertyToID("_Step");
        static readonly int ActionId=Shader.PropertyToID("_Action");
        static readonly int DutyId=Shader.PropertyToID("_Duty");
        static readonly int DimId=Shader.PropertyToID("_Dim");

        void PoseElite(View v,Combatant u,float t)
        {
            string clip=u.motion;
            float age=t-u.motionAt;
            if (u.hp<=0) { clip="death"; age=t-u.deathAt; }
            else if (string.IsNullOrEmpty(clip) || clip=="idle")
            {
                if (u.hitAt>=0 && t-u.hitAt<.22f) { clip="hit"; age=t-u.hitAt; }
                else if (u.attackAt>=0 && t-u.attackAt<.38f) { clip="attack"; age=t-u.attackAt; }
                else clip=u.moving?"walk":"idle";
            }
            bool gone=clip=="retreat" || clip=="death";
            int mark=v.selected ? 2 : u.side;
            if (mark!=v.lastMark)
            {
                v.ring.GetComponent<Renderer>().sharedMaterial=rings[mark];
                v.ring.localScale=Vector3.one*(v.selected?.35f:.30f);
                foreach (var shell in v.shells)
                {
                    var mats=shell.sharedMaterials;
                    for (int j=0;j<mats.Length;j++) mats[j]=rims[mark];
                    shell.sharedMaterials=mats;
                }
                v.lastMark=mark;
            }
            v.ring.gameObject.SetActive(!gone);
            float rise=clip=="deploy" ? .53f*(1f-Smooth(age/.58f)) :
                clip=="retreat" ? .86f*Smooth(age/.94f) : 0;
            v.pose.localPosition=Vector3.up*rise;
            v.contact.gameObject.SetActive(!gone && rise<.1f);
            float shrink=clip=="death"?Smooth((age-.87f)/.33f):clip=="retreat"?Smooth((age-.52f)/.48f):0;
            v.pose.localScale=Vector3.one*Mathf.Max(.001f,1-shrink);
            if (!v.ready || !v.clipRoot) return;
            if (!v.clips.TryGetValue(clip,out var motion) && !v.clips.TryGetValue("idle",out motion)) return;
            float len=Mathf.Max(.001f,motion.length),sample;
            switch (clip)
            {
                case "walk": sample=len*Mathf.Clamp01(u.step); break;
                case "idle":
                case "guard": sample=Mathf.Repeat((t+v.delay)*v.rate,len); break;
                case "attack":
                case "critical": sample=len*Mathf.Clamp01(.26f+age/.48f); break;
                case "hit": sample=len*Mathf.Clamp01(age/.22f); break;
                case "death": sample=len*Mathf.Clamp01(age/1.12f); break;
                case "deploy": sample=len*Mathf.Clamp01(age/.65f); break;
                case "retreat": sample=len*Mathf.Clamp01(age/.94f); break;
                default: sample=Mathf.Max(0,age); break;
            }
            motion.SampleAnimation(v.clipRoot,Mathf.Min(sample,len-.0001f));
            bool shoot=clip=="attack" || clip=="critical" || clip=="skill";
            Flash(v,shoot && age>=0 && age<.105f,0,v.height*.57f,v.depth*.46f,.056f);
        }

        static void Flash(View v,bool on,float x,float y,float z,float size)
        {
            v.burst.gameObject.SetActive(on);
            if (!on) return;
            v.burst.localPosition=new Vector3(x,y,z);
            v.burst.localScale=new Vector3(size,size*.77f,size*1.86f);
        }

        static void PoseMember(View v,Combatant u,Soldier m,float t,float dim)
        {
            bool dead=m.hp<=0 || u.hp<=0;
            float fall=(t-(m.deathAt>=0 ? m.deathAt : u.deathAt))*v.rate;
            float tip=dead?Smooth(fall/.62f):0, sink=dead?Smooth((fall-.78f)/.37f):0;
            bool pirate=u.faction=="black_comet", precise=u.faction=="monarch";
            bool wheel=v.gait=="wheel", hull=wheel || v.gait=="track";
            bool beast=v.gait=="beast", hover=v.gait=="hover", walk=!dead && u.moving;
            bool mine=!dead && u.mode=="mining", repair=!dead && u.mode=="repair";
            bool combat=!dead && u.mode=="combat", guard=combat && u.role=="guard";
            bool loaded=!dead && u.carry>0;
            float drift=pirate?1.28f:precise?.32f:beast?1.12f:.58f;
            float local=(t+v.delay)*v.rate;
            float cycle=local/3.2f+v.seed*.217f;
            int variant=Mathf.FloorToInt(cycle)%3;
            float beat=Mathf.Repeat(cycle,1)*Mathf.PI*2f;
            float air=dead ? 0 : Mathf.Sin(beat), scan=Mathf.Sin(beat*.5f);
            scan*=scan;
            float step=Mathf.Clamp01(u.step);
            float shift=(v.delay+(v.rate-1)*Mathf.Cos(6.283185f*step))*Mathf.Sin(Mathf.PI*step);
            float stride=walk?Mathf.Sin(Mathf.PI*(3*step+u.cx+u.cy+m.index+shift)):0;
            float work=mine?Mathf.Cos((m.progress+.19f*m.index)*6.283185f/.86f):0;
            float weld=repair?.68f+.32f*Mathf.Sin(local*9):0;
            float aim=combat && !guard ? 1 : 0;
            float impact=(t-m.hitAt)*v.rate, elapsed=(t-m.attackAt)*v.rate;
            float hit=!dead && impact>=0 && impact<.29f ? Mathf.Sin(impact/.29f*Mathf.PI) : 0;
            float fire=!dead && elapsed>=0 && elapsed<.43f ? Mathf.Sin(Mathf.PI*(.21f+elapsed*1.83f)) : 0;
            int alternate=((Mathf.FloorToInt(m.attackAt*2.3f)+v.seed)&1)==0 ? -1 : 1;
            if (alternate<0) fire*=.68f+.32f*Mathf.Cos(26*elapsed);
            float recoil=fire>0?Mathf.Exp(-elapsed*12):0;
            bool melee=u.role=="guard" || u.role=="rush";
            bool rest=!dead && !walk && !mine && !repair && !combat;
            float look=rest ? drift*(variant==1?.32f*scan:variant==2?-.206f*air:0) : 0;
            float sway=rest ? drift*(variant==0?.008f*air:variant==1?.024f*scan:-.015f*air) : 0;
            float lean=walk ? (pirate?6.6f:precise?1.6f:2.7f) : 0;
            float pitch=lean+work*5.3f-hit*6.1f+weld*9.1f+(loaded?2.2f:0);
            float roll=stride*2.6f*drift+sway*56f+hit*alternate*5f;
            float yaw=look*31f+alternate*fire*(melee?12f:2.8f);
            float lift=walk && !hull ? (beast?.049f:.021f)*Mathf.Abs(stride) : 0;
            if (hover)
            {
                lift=.094f+.025f*Mathf.Sin(local*3.1f);
                roll+=3*Mathf.Sin(local*2.28f);
                yaw+=tip*77;
            }
            else if (beast)
            {
                pitch+=4.4f*Mathf.Abs(stride)+2.6f*air+5.3f*fire;
                roll+=3.4f*stride;
            }
            if (pirate && !dead) roll+=3.8f*Mathf.Sin(local*7.114f+stride);
            if (hull) { pitch=pitch*.38f+stride*(wheel?3.6f:1.4f);roll*=.29f;yaw*=.44f; }
            float dz=melee?.072f*fire:-(pirate?.109f:.065f)*recoil;
            float dy=(lift+(rest?.007f*air:0)-.018f*hit-(guard?.021f:0))*v.height;
            v.pose.localPosition=new Vector3(sway,dy*(1-tip),dz);
            v.pose.localRotation=Quaternion.Euler(pitch+(hull?23:77)*tip,yaw,roll+alternate*tip*15);
            v.pose.localScale=Vector3.one*Mathf.Max(.001f,1-sink);
            v.contact.gameObject.SetActive(!dead || tip<.87f);
            if (v.cargo)
            {
                v.cargo.gameObject.SetActive(loaded || mine && m.progress>.4f);
                float sz=loaded?.09f:.073f*Mathf.Clamp01(m.progress/4.5f);
                v.cargo.localPosition=new Vector3(0,v.height*.884f,-v.depth*.30f);
                v.cargo.localRotation=Quaternion.Euler(6,local*53,0);
                v.cargo.localScale=new Vector3(sz,sz*1.48f,sz);
            }
            bool spark=repair || (mine && t-m.chipAt<.118f) || (fire>0 && elapsed<.106f) || hit>.72f;
            Flash(v,!dead && spark,repair?.105f*Mathf.Sin(local*7):0,
                mine?.132f:v.height*(hull?.69f:.59f),v.depth*.51f,
                repair?.028f+.015f*Mathf.Abs(air):.036f+.029f*fire);
            if (!v.ready) return;
            v.props.SetVector(StepId,new Vector4(stride,air,look,loaded?1:0));
            v.props.SetVector(ActionId,new Vector4(fire,hit,work,guard?1:0));
            v.props.SetVector(DutyId,new Vector4(aim,weld,alternate,tip));
            v.props.SetFloat(DimId,dim);
            foreach (var r in v.renderers) r.SetPropertyBlock(v.props);
        }
    }
}
