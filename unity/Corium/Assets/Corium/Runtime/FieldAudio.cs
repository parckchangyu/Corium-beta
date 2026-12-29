using System;
using UnityEngine;
namespace Corium.V2{
    // Short cue pool. No time-based retriggering when an actor is selected or a frame is repeated.
    public sealed class FieldAudio : MonoBehaviour{
        AudioSource[] voices;
        AudioClip step,action,shot,slash,impact,harvest;
        float last=-1,next;
        string phase;
        void Awake(){
            voices=new AudioSource[5];
            for(int i=0;i<voices.Length;i++){
                voices[i]=gameObject.AddComponent<AudioSource>();
                voices[i].playOnAwake=false;
                voices[i].spatialBlend=0;
            }
            step=Clip("switch-command");action=Clip("switch-action");
            shot=Clip("snap");slash=Clip("edge");impact=Clip("body");harvest=Clip("ring");
        }
        AudioClip Clip(string name)=>Resources.Load<AudioClip>("Corium/Sfx/"+name);
        void OnDisable(){if(voices!=null)foreach(var v in voices)if(v)v.Stop();}
        public void ResetEvents(){OnDisable();last=-1;phase="";next=0;}
        public void Sample(BattleFrame s){
            if(s.time<last)ResetEvents();
            if(phase!=s.phase){phase=s.phase;voices[0].clip=phase=="command"?step:action;if(voices[0].clip)voices[0].Play();}
            if(s.time>=next){
                AudioClip cue=null;
                foreach(var a in s.actors){
                    foreach(var m in a.members??Array.Empty<Soldier>()){
                        if(m.attackAt>last&&m.attackAt<=s.time)cue=a.role=="rush"||a.role=="guard"?slash:shot;
                        else if(!cue&&m.hitAt>last&&m.hitAt<=s.time)cue=impact;
                        else if(!cue&&m.chipAt>last&&m.chipAt<=s.time)cue=harvest;
                    }
                    if(a.attackAt>last&&a.attackAt<=s.time)cue=a.role=="수호"||a.role=="돌격"?slash:shot;
                }
                if(cue)for(int i=1;i<voices.Length;i++)if(!voices[i].isPlaying){
                    voices[i].volume=cue==harvest?.19f:.38f;
                    voices[i].clip=cue;voices[i].Play();next=s.time+.095f;break;
                }
            }
            last=s.time;
        }
    }
}
