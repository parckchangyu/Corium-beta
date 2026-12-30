using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using UnityEngine;

namespace Corium.V2
{
    // Gameplay stays on battle time. Only idle and transition samples can
    // advance on a visible, unpaused command screen.
    public sealed partial class Actors : MonoBehaviour
    {
        [Serializable] sealed class Catalog { public Entry[] models=Array.Empty<Entry>(); }
        [Serializable] sealed class Entry
        {
            public string faction=null, role=null, locomotion=null;
            public int tier=0;
            public float height=0, yaw=0;
            public bool tank=false;
        }
        enum Kind { Elite, Member, Carrier }
        const float Human = .72f;
        static readonly float[] Height = { 0, Human * .93f, Human * 1.33f, Human * 1.77f };
        static readonly float[] Width = { 0, .453f, .497f, .951f };
        static readonly float[] Length = { 0, .432f, .767f, .95f };
        static readonly Vector2[][] Slots = {
            Array.Empty<Vector2>(),
            new [] { new Vector2(.246f,.246f), new Vector2(-.251f,.135f), new Vector2(.181f,-.249f) },
            new [] { new Vector2(-.246f,.110f), new Vector2(.246f,-.110f) },
            new [] { Vector2.zero }
        };

        // Stable keys survive projection into new DTOs and member reordering.
        readonly struct Id : IEquatable<Id>
        {
            public readonly Kind kind;
            public readonly int side, serial, member;
            readonly string id;
            public string AssetId => id;
            public Id(Kind kind, int side, int serial, int member, string id)
            { this.kind=kind; this.side=side; this.serial=serial; this.member=member; this.id=id; }
            public bool Equals(Id t) => t.kind==kind && t.side==side && t.serial==serial && t.member==member && t.id==id;
            public override bool Equals(object other) => other is Id t && Equals(t);
            public override int GetHashCode() => unchecked((serial*71+side*11+member*3+(int)kind)*397 ^ (id?.GetHashCode()??0));
        }

        sealed class View
        {
            public Id id;
            public int seen, tier, seed, strikes;
            public string key, faction, role, gait;
            public bool retired, ready, selected, loaded, hasFacing;
            public float delay, rate, height, width, depth, lastTime, yaw, route, stopAt=-1;
            public Vector2 lastCell,memberPoint;
            public bool fallen;
            public float travelled, walkBlend, aimBlend, lastAttack=-100;
            public EliteRig rig;
            public Vector3 muzzle;
            public Transform vent;
            public Renderer burstRenderer;
            public float deathAt = -100, hitAt = -100, lastHP = -1;
            public Transform root, pose, fit, center, flag, ring, cargo, burst, contact;
            public Transform port, starboard;
            public Renderer[] renderers;
            public readonly List<Renderer> shells = new List<Renderer>();
            public int lastMark = -1;
            public GameObject imported;
            public View previousTier;
            public GameObject clipRoot;
            public readonly Dictionary<string,AnimationClip> clips = new Dictionary<string,AnimationClip>(StringComparer.OrdinalIgnoreCase);
            public readonly HashSet<Material> owned = new HashSet<Material>();
            public readonly MaterialPropertyBlock props = new MaterialPropertyBlock();
        }

        readonly Dictionary<Id,View> live = new Dictionary<Id,View>();
        readonly List<Id> removed = new List<Id>();
        readonly Dictionary<(string,string,int),Entry> specs = new Dictionary<(string,string,int),Entry>();
        int generation, lightRegion=-1;
        static readonly int DistrictLight=Shader.PropertyToID("_CoriumDistrictLight");
        static readonly Vector4[] Bounce = {
            new Vector4(.52f,.88f,1,1), new Vector4(.99f,.63f,.34f,1),
            new Vector4(.61f,.94f,.77f,1), new Vector4(1,.41f,.22f,1)
        };
        float idleOffset,lastAir=-1,lastBattleTime=-1;
        bool stopped, initialized;
        StageView gallery;
        public int VisibleCount => live.Count;
        public int LoadedCount { get { int n=0; foreach (var v in live.Values) if (v.ready) n++; return n; } }

        // Called after Show by combat effects. The exact same pose supplies
        // the local flash and the world-space point used for the trail.
        public bool TryAnchor(Combatant unit,int memberIndex,bool muzzle,out Vector3 point)
        {
            point=default;
            if (unit==null) return false;
            bool elite=!string.IsNullOrEmpty(unit.id);
            var id=new Id(elite?Kind.Elite:Kind.Member,unit.side,unit.serial,elite?0:memberIndex,elite?unit.id:null);
            if (!live.TryGetValue(id,out var v) || v.retired || !v.pose || v.seen!=generation) return false;
            point=v.pose.TransformPoint(muzzle?v.muzzle:Vector3.up*(v.height*.56f));
            return true;
        }

        void Initialize()
        {
            if (initialized) return;
            var text = Resources.Load<TextAsset>("Corium/Models/manifest");
            if (text != null)
            {
                var entries = JsonUtility.FromJson<Catalog>(text.text)?.models;
                if (entries != null) foreach (var m in entries)
                    if (m != null) specs[(m.faction,m.role,m.tier)] = m;
            }
            CreateGraphics();
            initialized = true;
        }

        public void Show(BattleFrame frame, Battlefield field, string selectedEliteId)
        {
            if (stopped) return;
            if (frame == null || field == null) { Clear(); return; }
            Initialize();
            gallery=frame.matchMode=="dossier"?frame.camera:null;
            int district=Mathf.Clamp((frame.stage-1)/5,0,3);
            if (lightRegion!=district)
            {
                Shader.SetGlobalVector(DistrictLight,Bounce[district]);
                lightRegion=district;
            }
            generation++;
            float t = frame.time;
            bool planning=frame.camera!=null&&frame.phase=="command";
            bool reduced=frame.camera!=null&&frame.camera.reduced;
            float air=frame.camera!=null?frame.camera.air:0;
            float commandDt=0;
            if(t<lastBattleTime||air<lastAir)idleOffset=0;
            else if(planning&&lastAir>=0&&!frame.paused&&!reduced&&frame.winner<0)
                commandDt=Mathf.Clamp(air-lastAir,0,.10f);
            idleOffset+=commandDt;
            lastAir=air;lastBattleTime=t;
            float bodyTime=t+idleOffset;
            bool focus = false;
            Vector3 focusPoint = default;
            var units = frame.actors ?? Array.Empty<Combatant>();
            foreach (var u in units)
            {
                if (u == null || string.IsNullOrEmpty(u.id)) continue;
                if (u.hp <= 0 && (u.deathAt < 0 || t-u.deathAt >= 1.22f)) continue;
                var id = new Id(Kind.Elite,u.side,u.serial,0,u.id);
                var v = Require(id,u.faction,u.role,0);
                v.selected = u.hp>0 && u.side==0 && selectedEliteId==u.id;
                var point = field.Point(u.x,u.y);
                if (v.selected) { focus = true; focusPoint = point; }
                Advance(v,u,t);
                float heading=u.heading;
                if (!u.moving && u.mode=="attack" && u.attackAt<0 &&
                    Mathf.Abs(u.tx-u.x)+Mathf.Abs(u.ty-u.y)>.01f)
                    heading=Mathf.Atan2(u.tx-u.x,u.ty-u.y)*Mathf.Rad2Deg;
                Face(v,point,heading,t,u.attackAt);
                PoseElite(v,u,t,bodyTime,planning,reduced,ArrivalPose(frame.camera,u));
            }
            foreach (var u in units)
            {
                if (u == null || !string.IsNullOrEmpty(u.id) || u.members == null) continue;
                int tier = Mathf.Clamp(u.tier,1,3);
                var spots = Slots[tier];
                foreach (var m in u.members)
                {
                    if (m == null || m.index<0 || m.index>=spots.Length) continue;
                    if (m.hp<=0 && (m.deathAt<0 || t-m.deathAt>=1.16f)) continue;
                    var id = new Id(Kind.Member,u.side,u.serial,m.index,null);
                    var v = Require(id,u.faction,u.role,tier);
                    Advance(v,u,t,commandDt);
                    // A turn rotates each soldier on its own feet. It may
                    // never drag the other two around the centre of the cell.
                    var offset=spots[m.index]*(u.side==0?1f:-1f);
                    var cell=new Vector2(u.x,u.y)+offset;
                    bool dead=m.hp<=0||u.hp<=0;
                    if(!dead||!v.fallen){
                        float dt=t-v.lastTime;
                        if(dead&&v.hasFacing&&dt>0&&dt<.25f){
                            float at=m.deathAt>=0?m.deathAt:u.deathAt;
                            cell=Vector2.Lerp(v.memberPoint,cell,(at-v.lastTime)/dt);
                        }
                        v.memberPoint=cell;v.fallen=dead;
                    }
                    cell=v.memberPoint;
                    float heading=u.moving?v.route:u.heading;
                    float watchDt=0;
                    if(dead&&v.hasFacing)heading=180-v.yaw;
                    else if(Recent(t,m.attackAt,u.moving?.34f:1.22f)||u.mode=="mining"){
                        if(Mathf.Abs(m.tx-cell.x)+Mathf.Abs(m.ty-cell.y)>.01f)
                            heading=Mathf.Atan2(m.tx-cell.x,m.ty-cell.y)*Mathf.Rad2Deg;
                    }else if(!reduced&&u.mode!="combat"&&tier<3){
                        float edge=spots[m.index].x-spots[m.index].y;
                        if(Mathf.Abs(edge)>.01f)heading+=Mathf.Sign(edge)*(9+3*Noise(v.seed,13))*(1-.82f*Smooth(v.walkBlend));
                        // An idle detachment watches the flank it disembarked
                        // on. Use the actual berth, never the camera or a
                        // queued order. No offset remains on the walk target.
                        if(planning&&!dead&&!u.moving&&!u.forced&&u.motion=="idle"&&
                           (u.mode=="to"||u.mode=="idle")&&u.carry<=0&&
                           Mathf.Abs(u.tx-u.x)+Mathf.Abs(u.ty-u.y)<.01f&&
                           frame.houses!=null&&u.side>=0&&u.side<frame.houses.Length){
                            var berth=frame.houses[u.side];
                            if(berth!=null&&berth.hp>0){
                                float dx=cell.x-berth.x,dy=cell.y-berth.y;
                                float range=dx*dx+dy*dy;
                                if(range>.36f&&range<6.25f){
                                    float outward=Mathf.Atan2(dx,dy)*Mathf.Rad2Deg;
                                    float arc=32f+14f*Noise(v.seed,27);
                                    heading=u.heading+Mathf.Clamp(Mathf.DeltaAngle(u.heading,outward),-arc,arc);
                                    watchDt=commandDt*.28f;
                                }
                            }
                        }
                    }
                    var point=field.Point(cell.x,cell.y);
                    Face(v,point,heading,t,m.attackAt,watchDt);
                    float dim = focus ? 1f-Smooth((point-focusPoint).magnitude/1.68f) : 0f;
                    PoseMember(v,u,m,t,dim,bodyTime,frame);
                }
            }
            if (frame.houses != null)
                for (int side=0; side<frame.houses.Length; side++)
                {
                    var house = frame.houses[side];
                    if (house == null || string.IsNullOrEmpty(house.faction)) continue;
                    var v = Require(new Id(Kind.Carrier,side,0,0,null),house.faction,null,0);
                    PoseCarrier(v,house,field,t);
                }
            removed.Clear();
            foreach (var pair in live)
                if (pair.Value.seen!=generation) removed.Add(pair.Key);
            foreach (var key in removed) { Retire(live[key]); live.Remove(key); }
        }

        View Require(Id id, string faction, string role, int tier)
        {
            View keep=null;
            if (live.TryGetValue(id,out var old))
            {
                if (old.faction==faction && old.role==role && old.tier==tier)
                { old.seen=generation; return Presented(old); }
                // Keep animating this member's fitted rig until its next
                // rank is dressed. Never borrow a different soldier or role.
                if (id.kind==Kind.Member && old.faction==faction && old.role==role)
                {
                    keep=old.ready?old:old.previousTier;
                    if (keep!=old) old.previousTier=null;
                }
                if (keep!=old) Retire(old);
            }
            string key = id.kind==Kind.Member ? faction+"-"+role+"-"+tier :
                id.kind==Kind.Carrier ? "carrier-"+faction : id.AssetId;
            int seed = unchecked((id.serial+31*id.side+1)*17+id.member*331);
            specs.TryGetValue((faction,role,tier),out var spec);
            var v = new View {
                id=id, faction=faction, role=role, key=key, tier=tier, seed=seed, seen=generation,
                rate=.90f+.20f*Noise(seed,2), delay=.10f+.25f*((id.member+Noise(seed,1))/(tier>0?4-tier:1)),
                gait=spec?.locomotion ?? (spec?.tank==true ? "track" : "foot"),
                height = tier>0 ? Height[tier] : Human*EliteScale(faction)
            };
            if (spec!=null && spec.height>0) v.height=spec.height;
            v.root=Child(transform,key+" #"+id.side+"."+id.serial+"."+id.member);
            v.pose=Child(v.root,"Motion");
            v.fit=Child(v.pose,"Scale");
            v.center=Child(v.fit,"Model");
            AddMarkers(v);
            v.previousTier=keep;
            if (keep!=null) v.root.gameObject.SetActive(false);
            live[id]=v;
            _=LoadModel(v,spec);
            return Presented(v);
        }

        static View Presented(View v)
        {
            if (v.previousTier==null) return v;
            if (!v.ready) return v.previousTier;
            Retire(v.previousTier);
            v.previousTier=null;
            v.root.gameObject.SetActive(true);
            return v;
        }

        async Task LoadModel(View v, Entry spec)
        {
            try
            {
                var model=await Models.Spawn(v.key,v.center);
                if (model==null)
                {
                    if (!v.retired && !stopped) Debug.LogWarning("No Corium model for "+v.key);
                    return;
                }
                v.imported=model;
                v.renderers=model.GetComponentsInChildren<Renderer>(true);
                foreach (var r in v.renderers)
                    foreach (var m in r.sharedMaterials) if (m!=null) v.owned.Add(m);
                if (v.retired || stopped || !v.root) return;
                PrepareModel(v,spec);
                v.ready=true;
                v.lastMark=-1;
                v.flag.gameObject.SetActive(false);
            }
            catch (Exception ex)
            {
                if (!v.retired && !stopped)
                    Debug.LogError("Corium model "+v.key+" failed\n"+ex);
            }
            finally
            {
                v.loaded=true;
                if (v.retired || stopped || !v.root) DisposeInstance(v);
            }
        }

        static float EliteScale(string faction) => faction=="astra" ? 1.30f : faction=="monarch" ? 1.10f : 1f;
        static float Smooth(float k) { k=Mathf.Clamp01(k); return k*k*(3f-2f*k); }
        static float Noise(int seed,int index)
        {
            unchecked
            {
                uint m=(uint)(seed*4933+index*79687);
                m^=m>>16; m*=0x7feb352du; m^=m>>15;
                return (m&65535u)/65535f;
            }
        }
        static Transform Child(Transform parent,string name)
        {
            var p=new GameObject(name).transform;
            p.SetParent(parent,false);
            return p;
        }
        static bool Recent(float time,float at,float window) => at>=0 && time>=at && time-at<window;

        // Integrate only the simulated centre of the squad. Turning in place,
        // a member changing lanes and a repeated paused frame are not strides.
        static void Advance(View v,Combatant u,float t,float commandDt=0)
        {
            var cell=new Vector2(u.x,u.y);
            float dt=t-v.lastTime;
            bool start=!v.hasFacing||dt<0;
            bool aim=u.mode=="combat"||u.mode=="attack"||u.motion=="guard";
            if (start)
            {
                v.hasFacing=false;
                v.route=u.heading;v.fallen=false;v.stopAt=-1;
                v.travelled=u.moving?Mathf.Clamp01(u.step)*(u.carry>0?.9534626f:1f):0;
                v.walkBlend=u.moving?1:0;
                v.aimBlend=aim?1:0;
                v.lastAttack=-100;
                v.strikes=0;
            }
            else if (dt>0)
            {
                float distance=Vector2.Distance(v.lastCell,cell);
                if (distance<1.48f && (u.moving||v.walkBlend>.55f)){
                    // A load changes only future steps, never the phase of
                    // the entire journey. 1/sqrt(1.10) is the loaded rate.
                    if(!u.forced)v.travelled+=distance*(u.carry>0?.9534626f:1f);
                    if(u.moving&&distance>.0001f)v.route=Mathf.Atan2(cell.x-v.lastCell.x,cell.y-v.lastCell.y)*Mathf.Rad2Deg;
                }
                if(u.moving)v.stopAt=-1;
                else if(v.stopAt<0)v.stopAt=v.lastTime+.034f;
                float strideDt=u.moving?dt:Mathf.Max(0,t-Mathf.Max(v.lastTime,v.stopAt));
                v.walkBlend=Mathf.MoveTowards(v.walkBlend,u.moving?1:0,strideDt*8.2f);
                float ready=u.role=="sniper"?3.6f:u.role=="rush"?8.4f:5.1f;
                v.aimBlend=Mathf.MoveTowards(v.aimBlend,aim?1:0,dt*ready/v.delay*.215f);
            }
            if(commandDt>0){
                v.walkBlend=Mathf.MoveTowards(v.walkBlend,0,commandDt*8.2f);
                v.aimBlend=Mathf.MoveTowards(v.aimBlend,0,commandDt*5.1f);
            }
            v.lastCell=cell;
        }

        static void Face(View v,Vector3 point,float boardHeading,float t,float attackAt,float watchDt=0)
        {
            // Simulation +Y runs towards Unity -Z. A confirmed strike must
            // already be facing its target, even on the first rendered frame.
            float target=180f-boardHeading;
            // Command presentation ages existing shots by shifting their
            // timestamp backwards. Only a new positive edge is a strike.
            bool fresh=attackAt>v.lastAttack && Recent(t,attackAt,.55f);
            if (!v.hasFacing || (fresh && Recent(t,attackAt,.32f))) v.yaw=target;
            else
            {
                float turn=v.gait=="wheel"||v.gait=="track"?10:v.faction=="union"?22:17;
                // The squad no longer executes identical synchronized pivots.
                if(v.id.kind==Kind.Member)turn*=v.rate*(1.1f-.54f*v.delay);
                float dt=Mathf.Max(t-v.lastTime,watchDt);
                v.yaw=Mathf.LerpAngle(v.yaw,target,1-Mathf.Exp(-dt*turn));
            }
            if (fresh) v.strikes++;
            v.hasFacing=true; v.lastAttack=attackAt; v.lastTime=t;
            v.root.SetPositionAndRotation(point,Quaternion.Euler(0,v.yaw,0));
        }

        static void PoseCarrier(View v,House house,Battlefield field,float t)
        {
            if (house.hp>0 || t<v.lastTime) v.deathAt=-100;
            else if (v.deathAt<0) v.deathAt=t;
            if (v.lastHP>=0 && house.hp<v.lastHP) v.hitAt=t;
            v.lastHP=house.hp; v.lastTime=t;
            float sink=v.deathAt<0 ? 0 : Smooth((t-v.deathAt)/1.15f);
            float recoil=Mathf.Exp(-Mathf.Max(0,t-v.hitAt)*11);
            float bob=Mathf.Sin(t*1.7f+v.id.side);
            Vector3 pos=field.Point(house.x,house.y);
            pos.y+=.35f+.032f*bob-.65f*sink;
            float yaw=90f-Mathf.Atan2(house.x-4.5f,house.y-4.5f)*Mathf.Rad2Deg;
            v.root.SetPositionAndRotation(pos,Quaternion.Euler(0,yaw,0));
            v.pose.localRotation=Quaternion.Euler(12*sink+2*recoil,.38f*bob,28*sink+3*recoil);
        }

        public void Clear()
        {
            idleOffset=0;lastAir=lastBattleTime=-1;
            foreach (var v in live.Values) Retire(v);
            live.Clear();
            removed.Clear();
        }
        static void Retire(View v)
        {
            if (v.previousTier!=null) { Retire(v.previousTier); v.previousTier=null; }
            v.retired=true;
            if (v.root) v.root.gameObject.SetActive(false);
            if (v.loaded) DisposeInstance(v);
        }
        static void DisposeInstance(View v)
        {
            foreach (var m in v.owned) if (m) Destroy(m);
            v.owned.Clear();
            if (v.root) Destroy(v.root.gameObject);
            else if (v.imported) Destroy(v.imported);
        }
        void OnDestroy()
        {
            stopped=true;
            Clear();
            ReleaseGraphics();
        }
    }
}
