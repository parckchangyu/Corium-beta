using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using UnityEngine;

namespace Corium.V2
{
    // Owns scene instances. Battle time is the only clock used for poses,
    // including paused commands, repeated network frames and replay seeks.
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
            new [] { new Vector2(0,.235f), new Vector2(-.227f,-.151f), new Vector2(.227f,-.151f) },
            new [] { new Vector2(-.252f,0), new Vector2(.252f,0) },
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
            public float delay, rate, height, width, depth, lastTime, yaw, slotYaw;
            public Vector2 lastCell;
            public float travelled, walkBlend, aimBlend, lastAttack=-100;
            public EliteRig rig;
            public Vector3 muzzle;
            public Transform vent;
            public Renderer burstRenderer;
            public float deathAt = -100, hitAt = -100, lastHP = -1;
            public Transform root, pose, fit, center, flag, ring, cargo, burst, contact;
            public Renderer[] renderers;
            public readonly List<Renderer> shells = new List<Renderer>();
            public int lastMark = -1;
            public GameObject imported;
            public GameObject clipRoot;
            public readonly Dictionary<string,AnimationClip> clips = new Dictionary<string,AnimationClip>(StringComparer.OrdinalIgnoreCase);
            public readonly HashSet<Material> owned = new HashSet<Material>();
            public readonly MaterialPropertyBlock props = new MaterialPropertyBlock();
        }

        readonly Dictionary<Id,View> live = new Dictionary<Id,View>();
        readonly List<Id> removed = new List<Id>();
        readonly Dictionary<(string,string,int),Entry> specs = new Dictionary<(string,string,int),Entry>();
        int generation;
        bool stopped, initialized;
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
            generation++;
            float t = frame.time;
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
                PoseElite(v,u,t);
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
                    Advance(v,u,t);
                    float a=v.slotYaw*Mathf.Deg2Rad;
                    float cs=Mathf.Cos(a), sn=Mathf.Sin(a);
                    var p = spots[m.index];
                    float irregular = u.faction=="black_comet" ? .028f : u.faction=="astra" ? .014f : .004f;
                    p.x += (Noise(v.seed,6)-.5f)*irregular;
                    p.y += (Noise(v.seed,7)-.5f)*irregular;
                    float x = u.x+cs*p.x+sn*p.y, y = u.y+cs*p.y-sn*p.x;
                    float heading = u.heading;
                    if (Recent(t,m.attackAt,u.moving?.23f:1.22f) || u.mode=="mining")
                        if (Mathf.Abs(m.tx-x)+Mathf.Abs(m.ty-y)>.01f)
                            heading = Mathf.Atan2(m.tx-x,m.ty-y)*Mathf.Rad2Deg;
                    var point = field.Point(x,y);
                    Face(v,point,heading,t,m.attackAt);
                    float dim = focus ? 1f-Smooth((point-focusPoint).magnitude/1.68f) : 0f;
                    PoseMember(v,u,m,t,dim);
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
            if (live.TryGetValue(id,out var old))
            {
                if (old.faction==faction && old.role==role && old.tier==tier)
                { old.seen=generation; return old; }
                Retire(old);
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
            live[id]=v;
            _=LoadModel(v,spec);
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
        static void Advance(View v,Combatant u,float t)
        {
            var cell=new Vector2(u.x,u.y);
            float dt=t-v.lastTime;
            bool start=!v.hasFacing||dt<0;
            bool aim=u.mode=="combat"||u.mode=="attack"||u.motion=="guard";
            if (start)
            {
                v.hasFacing=false;
                v.slotYaw=u.heading;
                v.travelled=u.moving?Mathf.Clamp01(u.step):0;
                v.walkBlend=u.moving?1:0;
                v.aimBlend=aim?1:0;
                v.lastAttack=-100;
                v.strikes=0;
            }
            else if (dt>0)
            {
                float distance=Vector2.Distance(v.lastCell,cell);
                if (distance<1.48f && (u.moving||v.walkBlend>.55f)) v.travelled+=distance;
                v.walkBlend=Mathf.MoveTowards(v.walkBlend,u.moving?1:0,dt*8.2f);
                float ready=u.role=="sniper"?3.6f:u.role=="rush"?8.4f:5.1f;
                v.aimBlend=Mathf.MoveTowards(v.aimBlend,aim?1:0,dt*ready/v.delay*.215f);
                v.slotYaw=Mathf.LerpAngle(v.slotYaw,u.heading,1-Mathf.Exp(-dt*16));
            }
            v.lastCell=cell;
        }

        static void Face(View v,Vector3 point,float boardHeading,float t,float attackAt)
        {
            // Simulation +Y runs towards Unity -Z. A confirmed strike must
            // already be facing its target, even on the first rendered frame.
            float target=180f-boardHeading;
            if (!v.hasFacing || (attackAt!=v.lastAttack && Recent(t,attackAt,.32f))) v.yaw=target;
            else
            {
                float turn=v.gait=="wheel"||v.gait=="track"?12:v.faction=="union"?26:20;
                v.yaw=Mathf.LerpAngle(v.yaw,target,1-Mathf.Exp(-(t-v.lastTime)*turn));
            }
            if (attackAt>=0 && attackAt!=v.lastAttack) v.strikes++;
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
            foreach (var v in live.Values) Retire(v);
            live.Clear();
            removed.Clear();
        }
        static void Retire(View v)
        {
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
