using System;
using System.Collections.Generic;
using UnityEngine;

namespace Corium.V2
{
    // Two dedicated channels keep orders legible over a crowded firefight.
    // The rest can only evict a lower-priority sound, never another UI cue.
    public sealed class FieldAudio : MonoBehaviour
    {
        const int Max=14;
        const string Root="Corium/Generated/Audio/";
        readonly AudioSource[] voices=new AudioSource[Max];
        readonly float[] gain=new float[Max], until=new float[Max];
        readonly int[] weight=new int[Max];
        readonly float[,] gate=new float[16,3];
        readonly Dictionary<string,AudioClip> clips=new Dictionary<string,AudioClip>();
        readonly string[] regions={"coastal-docks","ferric-quarry","sapwood-grove","core-basin"};
        static readonly string[] flesh={"body0","body1","body2","body3"}, plate={"plate0","plate1","plate2"},
            edge={"cut0","cut1","cut2"}, shot={"crack0","crack1","crack2"};
        AudioSource bed;
        int zone;
        float focus,level=1;
        bool playing,suspended,ended;
        string phase;
        AudioSource Channel(string label){
            var go=new GameObject(label);
            go.transform.SetParent(transform,false);
            var v=go.AddComponent<AudioSource>();v.playOnAwake=false;v.dopplerLevel=0;v.spatialBlend=0;
            v.minDistance=2;v.maxDistance=3;
            return v;
        }
        void Awake(){
            for(int i=0;i<Max;i++)voices[i]=Channel("Cue "+i);
            bed=Channel("Region");bed.loop=true;
            foreach(string name in new[]{"bark0","blast0","bronze0","choir0","cloth0","cloth1","sweep0","rise0",
                "latch0","latch1","links0","rock0","rock1","jet0","engine0","rumble0","leaves0","select","confirm",
                "error","deploy","win","shot","rifle","pickup","deposit"})Load(name);
            foreach(var group in new[]{flesh,plate,edge,shot})foreach(string name in group)Load(name);
            foreach(var name in new[]{"switch-action","switch-command","ring"})Load(name);
        }
        void Load(string name){
            if(clips.ContainsKey(name))return;
            var asset=Resources.Load<TextAsset>(Root+name);
            if(!asset)throw new InvalidOperationException("Missing field cue "+name);
            var bytes=asset.bytes;
            int hz=BitConverter.ToInt32(bytes,0);
            int frames=(bytes.Length-4)/2;
            if(frames<=0||hz<8000||hz>48000||frames>hz*32)
                throw new InvalidOperationException("Invalid field cue "+name);
            var wave=new float[frames];
            for(int i=0;i<frames;i++)wave[i]=(short)(bytes[4+i*2]|bytes[5+i*2]<<8)/32768f;
            var clip=AudioClip.Create(name,frames,1,hz,false);
            if(!clip.SetData(wave,0))throw new InvalidOperationException("PCM import "+name);
            clips[name]=clip;
        }
        void OnDestroy(){foreach(var c in clips.Values)if(c)Destroy(c);clips.Clear();}
        public void Begin(int region){ResetEvents();zone=Mathf.Clamp(region,0,3);playing=true;ended=false;}
        void OnDisable(){Suspend();}
        public void Suspend(){
            if(suspended)return;
            suspended=true;
            foreach(var v in voices)if(v)v.Stop();
            if(bed)bed.Stop();
            Array.Clear(until,0,Max);
        }
        public void ResetEvents(){
            Suspend();playing=false;ended=false;
            if(bed)bed.clip=null;
            phase=null;focus=0;level=1;
            Array.Clear(gate,0,gate.Length);
        }
        void ChannelCue(int i,string key,float volume,float pitch,float pan,int priority){
            if(!enabled||!clips.TryGetValue(key,out var clip)||!clip)return;
            var v=voices[i];
            v.Stop();v.clip=clip;v.pitch=pitch;
            v.priority=Mathf.Clamp(222-priority*19,0,255);
            // Map the camera's left/right to a fixed-radius arc in listener space.
            // The listener lives on CoriumClient, not on the rotating camera.
            v.spatialBlend=i<2?0:1;
            v.transform.localPosition=new Vector3(pan,0,Mathf.Sqrt(Mathf.Max(.01f,1-pan*pan)));
            weight[i]=priority;gain[i]=volume;
            until[i]=Time.unscaledTime+clip.length/pitch;
            v.volume=volume*(priority<6?level:1);v.Play();
        }
        public void Tap(bool confirm=false){ChannelCue(0,confirm?"confirm":"select",.28f,1,0,9);}
        public void Denied(){ChannelCue(0,"error",.24f,1,0,9);}
        public void Frame(BattleFrame s){
            if(!enabled||!playing||ended)return;
            if(suspended){
                suspended=false;
                Load(regions[zone]);bed.clip=clips[regions[zone]];bed.volume=.095f;if(bed.clip)bed.Play();
            }
            if(phase!=s.phase){
                phase=s.phase;
                ChannelCue(1,phase=="command"?"switch-command":"switch-action",.44f,1,0,9);
            }
            float now=Time.unscaledTime;
            int active=0;
            for(int i=2;i<Max;i++)if(until[i]>now)active++;
            float target=(now<focus?.47f:1f)*Mathf.Min(1,Mathf.Sqrt(4f/Mathf.Max(1,active)));
            level=Mathf.MoveTowards(level,target,(target<level?9f:2.5f)*Time.unscaledDeltaTime);
            bed.volume=(s.phase=="command"?.116f:.081f)*level;
            for(int i=2;i<Max;i++)if(until[i]>now&&weight[i]<6)voices[i].volume=gain[i]*level;
        }
        public void Finish(int winner){
            if(!enabled||ended)return;
            ended=true;if(bed)bed.Stop();
            for(int i=2;i<Max;i++)if(weight[i]<6)voices[i].Stop();
            ChannelCue(1,winner==0?"win":"bronze0",.46f,winner==0?1:.84f,0,9);
        }
        void Play(string key,float volume,float pitch,float pan,int priority){
            int index=-1,minimum=priority;
            for(int i=2;i<Max;i++){
                if(until[i]<=Time.unscaledTime){index=i;break;}
                if(weight[i]<minimum){minimum=weight[i];index=i;}
            }
            if(index>=0)ChannelCue(index,key,volume,Mathf.Clamp(pitch,.56f,1.65f),pan,priority);
        }
        public void Event(string kind,int team,int tier,int seed,bool hero,Vector3 view,string role){
            if(!enabled||suspended||ended)return;
            float pan=Mathf.Clamp((view.x-.5f)*2.1f,-.76f,.76f);
            float loud=Mathf.Lerp(1,.49f,Mathf.Clamp01(view.y))*(hero?1.13f:1f);
            int band=pan<-.18f?0:pan>.18f?2:1;
            int group,priority=3;float gap=.055f,vol=.32f,rate=1,tailGain=.0f;
            string key,tail=null;
            seed&=0x7fffffff;
            float jitter=.96f+.02f*(seed%5);
            switch(kind){
              case "chip":group=0;gap=.32f;priority=1;key="ring";vol=.115f;break;
              case "foot":group=1;gap=.24f;priority=1;key=team==2?"bark0":team==3?"links0":"rock0";vol=.15f;rate=.73f;break;
              case "shot":
                group=hero?3:2;priority=hero?5:3;gap=hero?.035f:.068f;
                rate=1.09f-.105f*(tier-1);
                if(role=="sniper"||role=="저격"){rate*=.78f;vol=.42f;}
                switch(team){
                  case 1:key=shot[seed%3];tail="links0";tailGain=.15f;rate*=.85f;break;
                  case 2:key="bark0";tail="sweep0";tailGain=.21f;break;
                  case 3:key="latch1";tail=shot[seed%3];tailGain=.19f;break;
                  default:key="rifle";tail=shot[seed%3];tailGain=.21f;break;
                }
                if(role=="carrier"||tier==3){key=role=="carrier"?"blast0":"shot";vol=.40f;priority=5;}
                break;
              case "slash":group=4;key=edge[seed%3];tail=team==2?"leaves0":team==3?"latch0":team==1?"links0":"cloth0";tailGain=.12f;break;
              case "hit":group=5;priority=hero?5:3;key=flesh[seed%4];vol=.34f;break;
              case "graze":group=6;key="cloth1";tail=edge[seed%3];tailGain=.13f;rate=1.28f;break;
              case "blocked":case "intercept":group=7;key=plate[seed%3];tail="latch0";tailGain=.15f;priority=5;break;
              case "evade":case "miss":group=8;key=kind=="miss"?"cloth0":"sweep0";vol=.23f;break;
              case "predicted":group=9;key="rock1";tail=flesh[seed%4];tailGain=.36f;priority=7;vol=.41f;rate=.81f;break;
              case "heal":group=10;key="rise0";gap=.17f;vol=.19f;break;
              case "hull":group=11;key="blast0";tail="plate2";tailGain=.23f;priority=8;gap=.38f;vol=.45f;break;
              case "fall":group=12;gap=.14f;priority=hero?7:4;key=team==2?"bark0":"rock0";rate=.73f;vol=hero?.45f:.27f;break;
              case "deploy":group=13;key="deploy";priority=5;break;
              case "pickup":case "deposit":group=14;gap=.22f;key=kind;vol=.18f;priority=2;break;
              case "skill":case "ultimate":
                group=15;priority=kind=="ultimate"?10:7;gap=.11f;
                key=team==0?"jet0":team==1?"engine0":team==2?"choir0":"bronze0";
                tail=kind=="ultimate"?"rumble0":"rise0";tailGain=.25f;vol=.48f;break;
              default:return;
            }
            var now=Time.unscaledTime;
            if(now<gate[group,band]&&priority<10)return;
            gate[group,band]=now+gap;
            if(priority>=7)focus=Mathf.Max(focus,now+(priority>8?.74f:.29f));
            Play(key,loud*vol,rate*jitter,pan,priority);
            if(tail!=null)Play(tail,loud*tailGain,jitter*.93f,pan,priority-2);
        }
    }
}
