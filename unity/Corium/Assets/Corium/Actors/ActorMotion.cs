using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        static readonly int StepId=Shader.PropertyToID("_Step");
        static readonly int ActionId=Shader.PropertyToID("_Action");
        static readonly int DutyId=Shader.PropertyToID("_Duty");
        static readonly int GaitId=Shader.PropertyToID("_Travel");
        static readonly int DimId=Shader.PropertyToID("_Dim");

        static readonly int InlayId=Shader.PropertyToID("_Inlay");
        static readonly int BraidId=Shader.PropertyToID("_Braid");
        static void Uniform(View v,Combatant u,StageView camera){
            int n=camera.uniformLevel;
            int grade=camera.promoted?4:n>=30?3:n>=20?2:n>=10?1:0;
            var accent=v.faction=="union"?new Vector3(.33f,.79f,1f):
                       v.faction=="black_comet"?new Vector3(1f,.35f,.24f):
                       v.faction=="astra"?new Vector3(.32f,.88f,.67f):new Vector3(.69f,.75f,1f);
            float seam=u.role=="수호"?.62f:u.role=="돌격"?.54f:u.role=="저격"?.75f:
                       u.role=="화력"?.51f:u.role=="제어"?.68f:u.role=="지원"?.73f:.60f;
            v.props.SetVector(InlayId,new Vector4(accent.x,accent.y,accent.z,grade));
            v.props.SetFloat(BraidId,seam);
        }

        void PoseElite(View v,Combatant u,float t,float bodyTime,bool planning,bool reduced,StagePose arrival)
        {
            string clip=u.motion;
            // The command clock already played the arrival. The simulation
            // resetting entryAt on "ready" must not queue a second drop.
            if(arrival!=null && clip=="deploy")clip="idle";
            float age=t-u.motionAt;
            float receipt=EliteRig.HitSpan(u.impactResult);
            bool struck=Recent(t,u.hitAt,receipt);
            bool winding=!planning && u.windupSpan>0 && Recent(t,u.windupAt,u.windupSpan+.05f)
                && u.windupAt>u.attackAt;
            // The last confirmed shot, release or hit can finish. A queued
            // preparation cannot start or hold the body during planning.
            if(planning&&(clip=="guard"||clip=="cast"||clip=="wind"||clip=="walk"||clip=="deploy"))
                clip="idle";
            if (u.hp<=0) { clip="death"; age=t-u.deathAt; }
            else if (clip!="retreat" && clip!="dodge" && clip!="cast" && clip!="skill")
            {
                // Preparation is real simulation state. A cancelled wind-up
                // immediately yields to the feet or the impact from the other side.
                if (winding && !u.forced){clip="wind";age=t-u.windupAt;}
                else if (u.forced){clip=struck?"hit":"idle";age=t-u.hitAt;}
                else if (Recent(t,u.attackAt,.38f) && (clip=="critical"||clip=="attack"||
                         (clip=="hit"&&!u.moving&&u.hitAt-u.attackAt<.366f)))
                {
                    if(clip!="critical")clip="attack";
                    age=t-u.attackAt;
                }
                else if (struck && (clip=="idle"||clip=="walk"||clip=="hit"||clip=="guard"))
                {clip="hit";age=t-u.hitAt;}
                else if (string.IsNullOrEmpty(clip)||clip=="idle"||clip=="hit")
                    clip=u.moving&&!planning?"walk":!planning&&u.mode=="guard"?"guard":"idle";
            }
            // The field clock advances through command while the combat
            // clock is held. Never borrow a combatant from a live action.
            bool landing=arrival!=null && arrival.ingress>0 && !reduced &&
                (clip=="idle" || clip=="guard") && !u.forced && !u.moving;
            if(landing){clip="deploy";age=.70f*Mathf.Clamp01(arrival.ingress);}
            PresentCraft(v,landing?arrival:null);
            bool airborne=landing && (arrival.lift>.012f || arrival.scale<.96f);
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
            v.ring.gameObject.SetActive(!gone&&!airborne&&gallery==null);
            float rise=clip=="deploy"&&!landing ? .53f*(1f-Smooth(age/.58f)) :
                clip=="retreat" ? .86f*Smooth(age/.94f) : 0;
            v.pose.localPosition=Vector3.up*rise;
            v.pose.localRotation=Quaternion.identity;
            v.contact.gameObject.SetActive(!gone && !airborne && rise<.1f);
            float shrink=clip=="death"?Smooth((age-.87f)/.33f):clip=="retreat"?Smooth((age-.52f)/.48f):0;
            v.pose.localScale=Vector3.one*Mathf.Max(.001f,1-shrink);
            float flashSpan=u.impactResult=="predicted"?.375f:u.impactResult=="intercept"?.143f:
                u.impactResult=="graze"?.21f:.234f;
            float jolt=Recent(t,u.hitAt,flashSpan)?1-Smooth((t-u.hitAt)/flashSpan):0;
            if (v.ready && v.clipRoot)
            {
                v.rig.Play(v,u,clip,age,t,bodyTime,reduced);
                if(gallery!=null)Uniform(v,u,gallery);
                v.props.SetVector(ActionId,new Vector4(0,jolt,0,0));
                foreach (var r in v.renderers) r.SetPropertyBlock(v.props);
            }
            bool shot=!gone&&!reduced&&Recent(t,u.attackAt,.094f);
            bool close=u.rng==1;
            v.muzzle=new Vector3(v.width*.11f,v.height*(close?.54f:.65f),v.depth*.49f);
            float flash=(clip=="critical"?.087f:.077f)*(1-.82f*Smooth((t-u.attackAt)/.094f));
            Flash(v,shot&&!close,v.muzzle,flash,fireInk);
        }

        static void Flash(View v,bool on,Vector3 local,float size,Material ink)
        {
            if (v.burst.gameObject.activeSelf!=on) v.burst.gameObject.SetActive(on);
            if (!on) return;
            if (v.burstRenderer.sharedMaterial!=ink) v.burstRenderer.sharedMaterial=ink;
            v.burst.localPosition=local;
            v.burst.localScale=new Vector3(size,size*.81f,size*1.82f);
        }

        // Three independent beats: survey, check equipment, shift weight.
        // Each gesture begins and ends at neutral so switching has no pop.
        static float IdleSignal(View v,float local,out float weight)
        {
            float cycle=local/3.6f+Noise(v.seed,12)*3;
            int variant=Mathf.FloorToInt(cycle)%3;
            float k=Mathf.Repeat(cycle,1);
            float hold=Smooth((k-.07f)/.23f)*(1-Smooth((k-.58f)/.30f));
            float side=(v.seed&1)==0?1:-1;
            weight=variant==0?.26f*hold:variant==1?hold:Mathf.Sin(2*Mathf.PI*k)*hold;
            if (variant==0) return hold*side;
            if (variant==1) return -.25f*hold*side;
            return -.58f*weight*side;
        }

        // A planted foot moves linearly against the advancing root. Ease the
        // last tenth of its stroke through toe-off instead of snapping direction.
        static float FootPath(float phase)
        {
            float t=1f-4f*Mathf.Abs(phase-.5f), tip=Mathf.Abs(t);
            if(tip<=.80f)return t;
            float x=(tip-.8f)*5f;
            return Mathf.Sign(t)*(.8f+.2f*(x+x*x-x*x*x));
        }

        // A ratchet closes against the stop, holds, then reverses.
        static float Latch(float x) => Mathf.Sign(x)*Smooth((Mathf.Abs(x)-.12f)/.73f);

        readonly struct Handling
        {
            public readonly float mass, kick, height, reach;
            public Handling(float weight,float recoil,float muzzleHeight,float length)
            { mass=weight; kick=recoil; height=muzzleHeight; reach=length; }
        }

        static Handling Weapon(string role)
        {
            switch(role)
            {
                case "guard": return new Handling(1.21f,.057f,.52f,.46f);
                case "rush": return new Handling(.84f,.107f,.50f,.50f);
                case "fire": return new Handling(1.24f,.093f,.64f,.54f);
                case "sniper": return new Handling(1.08f,.081f,.69f,.55f);
                case "control": return new Handling(.94f,.045f,.72f,.45f);
                case "support": return new Handling(.98f,.031f,.67f,.43f);
                default: return new Handling(1.05f,.028f,.22f,.49f);
            }
        }

        // Work progress stays authoritative while planning. Relax the tool
        // grip once per rendered frame, then recover it from the same point
        // on a quick ready. Idle breathing has its own presentation time.
        int workFrame=-1;
        float workTime=-1,workMix=1;
        float WorkWeight(BattleFrame frame,float bodyTime,bool planning)
        {
            if(workFrame!=generation){
                workFrame=generation;
                float dt=bodyTime-workTime;
                float goal=planning?0f:1f;
                if(workTime<0||dt<0||dt>.4f||frame.camera!=null&&frame.camera.reduced)workMix=goal;
                else if(!frame.paused){
                    workMix=Mathf.MoveTowards(workMix,goal,dt/.20f);
                    if(planning)workMix=Mathf.Min(workMix,1-Mathf.Clamp01((frame.clock-frame.time)/.20f));
                }
                workTime=bodyTime;
            }
            return Smooth(workMix);
        }

        void PoseMember(View v,Combatant u,Soldier m,float t,float dim,float bodyTime,BattleFrame frame)
        {
            bool planning=frame.camera!=null&&frame.phase=="command";
            float duty=WorkWeight(frame,bodyTime,planning);
            bool dead=m.hp<=0||u.hp<=0;
            bool pirate=u.faction=="black_comet", precise=u.faction=="monarch", wild=u.faction=="astra";
            bool wheel=v.gait=="wheel", hull=wheel||v.gait=="track";
            bool beast=v.gait=="beast", hover=v.gait=="hover";
            bool mine=!dead&&u.mode=="mining", repair=!dead&&u.mode=="repair";
            bool combat=!dead&&u.mode=="combat", loaded=!dead&&u.carry>0;
            bool rush=u.role=="rush", shield=u.role=="guard", close=rush||shield;
            bool cannon=u.role=="fire", healer=u.role=="support", rifle=u.role=="sniper";
            var weapon=Weapon(u.role);
            float unloadedMass=weapon.mass*(.87f+.13f*v.tier);
            float mass=unloadedMass*(loaded?1.10f:1);
            float local=(t+v.delay)*v.rate;
            float fall=t-(m.deathAt>=0?m.deathAt:u.deathAt);
            float tip=dead?Smooth(fall/(.45f+.13f*mass)):0;
            float sink=dead?Smooth((fall-.77f)/.37f):0;

            // An event sets the exact impact frame. The member's period and
            // handling affect follow-through only, never the shot timestamp.
            float elapsed=t-m.attackAt;
            float hold=.024f+.084f*v.delay;
            float release=(.18f+v.delay*.45f)*mass/v.rate;
            float fire=!dead&&Recent(t,m.attackAt,hold+release)?1-Smooth((elapsed-hold)/release):0;
            float recovery=fire*Mathf.Sin(Mathf.PI*Mathf.Clamp01(elapsed/release));
            float recoilTime=.034f*mass;
            float kick=fire>0?(.47f+.53f*Smooth(elapsed/recoilTime))*
                Mathf.Exp(-Mathf.Max(0,elapsed-recoilTime)*(pirate?7.8f:13f)/mass)*fire:0;
            float hand=((v.strikes+v.seed)&1)==0?1:-1;
            float response=(t-m.hitAt)*v.rate/(.21f+.32f*v.delay);
            float hit=!dead&&Recent(t,m.hitAt,.44f)?1-Smooth(response):0;
            float flinch=hit>0?hit*(.42f+.73f*Mathf.Sin(Mathf.PI*response)):0;
            float side=Noise(v.seed,4)>.5f?1:-1;
            float brace=shield&&!dead?Smooth(v.aimBlend)*duty:0;
            float aim=!dead&&!shield?Mathf.Max(Smooth(v.aimBlend)*duty,fire):0;

            // Distance drives the supporting foot. The paired lift changes sign
            // when the foot reverses, not halfway through its contact phase.
            float walking=dead?0:Smooth(v.walkBlend)*(planning?duty:1f);
            float cadence=(beast?1.84f:hull?2.87f:2.34f)/Mathf.Sqrt(unloadedMass);
            float phase=Mathf.Repeat(v.travelled*cadence*v.rate+Noise(v.seed,5),1);
            float stride=FootPath(phase)*walking;
            float sweep=Mathf.Sin(phase*Mathf.PI*2)*walking;
            float plant=Mathf.Abs(sweep);
            float lag=Mathf.Sin((phase-.11f)*Mathf.PI*2)*walking;
            if (precise && !hull) stride=LerpToStop(stride,walking);

            float drift=pirate?1.29f:precise?.36f:wild?1.12f:.54f;
            float rest=dead?0:(mine||repair||combat?1-duty:1)*(1-walking)*(1-fire)*(1-flinch);
            float idle=(bodyTime+v.delay)*v.rate;
            float scan=IdleSignal(v,idle,out float shift);
            float breathe=dead?0:Mathf.Sin(idle*(wild?3.86f:pirate?3.11f:2.46f)+v.id.member);
            float air=breathe*(rifle?1-.92f*aim:1);
            if (precise) { scan=Latch(scan); air=Latch(air)*.47f; }
            float look=rest*scan*drift;
            if (!dead && !mine && !repair && u.role=="control")
                look+=.40f*Mathf.Sin(idle*2.84f)*(1-aim);
            float sway=shift*.012f*drift*rest;

            // This is the exact crossing used by dig(): independent work
            // progress, .19 per tool, one contact every .86 extraction units.
            float cycle=Mathf.Repeat((m.progress+m.index*.19f)/.86f,1);
            float windup=Smooth((cycle-.20f)/(.39f+.22f*v.delay));
            float strike=Smooth((cycle-.73f)/.27f);
            float follow=m.progress+m.index*.19f>=.86f?1-Smooth(cycle/.24f):0;
            float work=mine?(follow-.74f*windup+1.74f*strike)*duty:0;
            bool chip=mine&&Recent(t,m.chipAt,.112f);
            if (chip) work=Mathf.Max(work,1-Smooth((t-m.chipAt)/.11f));
            if (mine && m.progress>=5-(u.members.Length-1-m.index)*.18f-.0001f) work=0;
            float service=Mathf.Repeat(local/(.79f+v.delay),1);
            float weld=repair?Smooth(service/.20f)*(1-Smooth((service-.57f)/.39f))*duty:0;
            // Keep soles under the hips. Transfer most recoil and bracing
            // to the shoulder girdle via _Travel rather than sliding feet.
            bool reduced=frame.camera!=null&&frame.camera.reduced;
            float heft=precise?.77f:pirate?1.18f:1f;
            float settle=Recent(t,m.attackAt,.39f)?(t-m.attackAt)*v.rate/(.27f*mass):2;
            float spring=Smooth((settle-.26f)/.32f)*(1-Smooth((settle-.58f)/.42f));
            float counter=(!dead&&!reduced)?spring*heft:0;
            float lean=walking*(pirate?2.35f:precise?.88f:rush?3.2f:1.87f);
            float pitch=lean+work*4.8f-flinch*5.2f+weld*5.1f+(loaded?2.3f:0);
            // Transfer weight in the knees. The whole body should not rock
            // left and right at the foot shader's full stride amplitude.
            float roll=sweep*drift*.36f+sway*36f+flinch*3.3f*side;
            float yaw=look*4.25f+hand*(fire*(close?10.2f:2.2f)-counter*(close?3.7f:1.4f));
            float lift=hover?.105f+.025f*air:0;
            float drive=close?fire:-kick;

            if (rush) pitch+=7.7f*fire-3*recovery;
            else if (shield) { pitch+=brace*5; roll-=brace*2.8f; }
            else if (cannon) pitch-=kick*6.6f;
            else if (rifle) { pitch+=aim*4.5f-kick*3.5f; roll-=aim*1.65f; }
            else if (healer) { lift+=.016f*recovery; yaw+=hand*7.2f*recovery; }
            if (hand<0) { yaw+=recovery*(close?12:4); roll-=recovery*4; }

            if (wild)
            {
                // Shoulder and haunch rise out of phase. Airborne animals
                // bank into the wing stroke rather than riding a ground bounce.
                pitch+=beast?1.3f*air+1.25f*plant+5.7f*fire:1.05f*air;
                roll+=hover?4.8f*air:.74f*lag;
                yaw+=lag*(beast?1.8f:.65f);
                if (hover) lift+=.024f*Mathf.Sin(idle*6.41f);
            }
            else if (pirate)
            {
                roll+=side*(1.2f+kick*9.1f)+.69f*lag+air*(1.2f-.84f*walking);
                yaw-=side*(kick*6.1f+walking*1.2f);
                if (v.vent)
                {
                    float valve=Mathf.Repeat(idle/1.94f+Noise(v.seed,9),1)*5.4f;
                    bool puff=!dead&&valve<1&&duty>0&&(!planning||v.vent.gameObject.activeSelf);
                    if (v.vent.gameObject.activeSelf!=puff) v.vent.gameObject.SetActive(puff);
                    if (puff)
                    {
                        v.vent.localPosition=new Vector3(-v.width*.22f,v.height*(.81f+.29f*valve),-v.depth*(.29f+.14f*valve));
                        v.vent.localScale=new Vector3(.047f,.081f,.047f)*(Mathf.Sin(valve*Mathf.PI)*duty);
                    }
                }
            }
            else if (precise)
            {
                yaw+=hand*Latch(recovery)*3.9f;
                pitch-=1.8f*Latch(kick);
                roll*=.72f;
            }
            else if (beast) roll+=lag*.66f; // Union quadruped suspension.
            if (hull)
            {
                pitch=pitch*.30f+(wheel?1.86f:.69f)*sweep;
                roll*=.24f;
                yaw*=.51f;
                drive*=.64f;
            }

            float accent=reduced?.4f:1;
            float dz=drive*weapon.kick*heft*(hover?1:hull?.41f:close?.58f:.29f);
            if(!hull&&!hover){
                float transfer=walking*plant;
                pitch+=counter*(close?-2.8f:cannon?2.1f:.91f);
                sway+=sweep*(beast?.002f:.0045f);
                lift-=.008f*transfer*transfer;
            }
            float dy=(lift-.007f*flinch-.008f*brace)*v.height;
            v.pose.localPosition=new Vector3(sway*accent,dy,dz*accent)*(1-tip);
            v.pose.localRotation=Quaternion.Euler(pitch*accent*(1-tip)+(hull?21f:76f)*tip,
                yaw*accent*(1-tip)+(hover?69f:9f)*side*tip,roll*accent*(1-tip)+side*tip*17);
            v.pose.localScale=Vector3.one*Mathf.Max(.001f,1-sink);
            v.contact.gameObject.SetActive(!dead||tip<.87f);

            if (v.cargo)
            {
                bool carrying=loaded||mine&&m.progress>.4f;
                if (v.cargo.gameObject.activeSelf!=carrying) v.cargo.gameObject.SetActive(carrying);
                float sz=loaded?.092f:.079f*Mathf.Clamp01(m.progress/4.5f);
                v.cargo.localPosition=new Vector3(0,v.height*.884f,-v.depth*.30f);
                v.cargo.localRotation=Quaternion.Euler(6,local*53,0);
                v.cargo.localScale=new Vector3(sz,sz*1.48f,sz);
            }
            v.muzzle=new Vector3(hull||beast?0:v.width*(hand<0?.06f:.14f),v.height*weapon.height,v.depth*weapon.reach);
            bool spark=!planning&&repair&&weld>.75f&&Mathf.Sin(service*37f)>.2f;
            bool shot=!dead&&!close&&Recent(t,m.attackAt,.094f);
            var origin=spark?new Vector3(side*v.width*.29f,weld*v.height*.54f,v.depth*.31f):v.muzzle;
            Flash(v,shot||chip||spark,origin,shot?(cannon?.092f:.069f)*(1-.78f*Smooth(elapsed/.094f))*accent:.035f,
                repair||healer?greenInk:mine?oreInk:fireInk);

            if (!v.ready) return;
            v.props.SetVector(StepId,new Vector4(stride,air,look,loaded?1:0));
            v.props.SetVector(ActionId,new Vector4(fire,hit,work,brace));
            v.props.SetVector(DutyId,new Vector4(aim,weld,hand,tip));
            v.props.SetVector(GaitId,new Vector4(sweep,lag,Mathf.Clamp((close?fire:-kick)+(close?-.12f:.17f)*counter,-1,1),recovery));
            v.props.SetFloat(DimId,dim);
            foreach (var r in v.renderers) r.SetPropertyBlock(v.props);
        }

        static float LerpToStop(float stride,float walking) =>
            Mathf.Lerp(stride,Latch(stride)*walking,.38f);
    }
}
