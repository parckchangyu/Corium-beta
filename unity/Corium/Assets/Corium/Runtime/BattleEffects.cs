using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Corium.V2
{
    // Presentation is a consumer only. It cannot request another attack.
    // One dynamic mesh batches trails, crescent slashes, dust and hit marks.
    public sealed class BattleEffects : MonoBehaviour
    {
        const int Capacity=104, Quads=1408;
        struct Mark {
            public Vector3 a,b;
            public float start,life,size;
            public int team,seed;
            public string kind;
        }
        readonly Mark[] pool=new Mark[Capacity];
        readonly List<Vector3> xyz=new List<Vector3>(Quads*4);
        readonly List<Color32> rgb=new List<Color32>(Quads*4);
        readonly List<int> triangles=new List<int>(Quads*6);
        readonly Dictionary<int,float> previousCargo=new Dictionary<int,float>();
        int cursor,sequence;
        float clock=-1,previousTime=-1,previousStamp=-1;
        bool wasPlanning;
        Battlefield field;
        Actors actors;
        FieldAudio sound;
        Transform eye;
        Mesh mesh;
        Material ink;
        static readonly Color[] Light={
            new Color(.39f,.90f,1),new Color(1,.51f,.19f),
            new Color(.56f,1,.45f),new Color(1,.81f,.38f)
        };
        static readonly Color Heat=new Color(1,.86f,.49f),Mint=new Color(.42f,1,.78f);
        public void Init(Battlefield map,Actors bodies,FieldAudio audio){
            field=map;actors=bodies;sound=audio;eye=field.Camera.transform;
            var batch=new GameObject("Fire and contact");
            batch.transform.SetParent(transform,false);
            mesh=new Mesh{name="Battle ink"};mesh.MarkDynamic();
            batch.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=batch.AddComponent<MeshRenderer>();
            ink=new Material(Resources.Load<Shader>("Corium/BattleInk"));r.sharedMaterial=ink;
            r.shadowCastingMode=ShadowCastingMode.Off;r.receiveShadows=false;
            r.lightProbeUsage=LightProbeUsage.Off;r.reflectionProbeUsage=ReflectionProbeUsage.Off;
        }
        void OnDestroy(){if(mesh)Destroy(mesh);if(ink)Destroy(ink);}
        static int Team(string faction)=>faction=="monarch"?3:faction=="astra"?2:faction=="black_comet"?1:0;
        Vector3 Anchor(Combatant a,int member,bool muzzle,Vector3 fallback){
            return a!=null&&actors.TryAnchor(a,member,muzzle,out var p)?p:fallback;
        }
        void Add(string kind,Vector3 a,Vector3 b,int team,int tier,int seed,bool hero,string role,float at){
            sound.Event(kind,team,tier,seed,hero,field.Camera.WorldToViewportPoint(a),role);
            if(kind=="foot"||kind=="pickup"||kind=="deposit")return;
            float life=kind=="ultimate"?.67f:kind=="skill"||kind=="fall"||kind=="hull"?.45f:
                kind=="heal"||kind=="deploy"?.32f:kind=="shot"?.128f:kind=="chip"?.105f:.205f;
            ref var m=ref pool[cursor];cursor=(cursor+1)%Capacity;
            m=new Mark{a=a,b=b,team=team,kind=kind,seed=seed,start=at,life=life,
                size=(hero?1.12f:.82f)+.24f*(tier-1)};
        }
        public void Present(BattleFrame s){
            sound.Frame(s);
            // Members and deployments are stamped on battle time. The
            // command clock advances only long enough to finish the last
            // marks, then converges back to battle time on ready. Never use
            // that temporary lead as a cutoff for a new action's contacts.
            bool projected=s.camera!=null;
            bool planning=projected&&s.phase=="command"&&s.winner<0;
            float time=projected?s.time:s.clock;
            bool cut=previousTime<0||time<previousTime-.15f;
            bool resume=wasPlanning&&!planning;
            float delta=planning?s.clock-previousStamp:time-previousTime;
            float now=cut?time:clock+Mathf.Max(0,delta);
            if(!cut&&now==clock&&wasPlanning==planning&&sequence>0)return;
            bool recent=!cut&&now-clock<.5f;
            if(!recent&&clock>=0)System.Array.Clear(pool,0,pool.Length);
            float since=cut?time-.3f:Mathf.Max(previousTime,time-.3f);
            // On ready, old cues are already rebased into the past. Permit
            // an event at this exact edge even before time advances again.
            if(resume&&s.clock>time)since-=.0001f;
            float actorShift=now-time;
            float signalShift=now-s.clock;
            if(s.signals!=null)foreach(var e in s.signals){
                if(e.seq<=sequence)continue;
                sequence=e.seq;
                if(e.at<s.clock-.3f||e.side<0||e.side>1)continue;
                var a=field.Point(e.x,e.y)+Vector3.up*(e.kind=="hull"?.52f:.33f);
                var b=field.Point(e.tx,e.ty)+Vector3.up*.32f;
                bool fired=e.kind=="shot"||e.kind=="slash";
                if(e.serial>=0)foreach(var unit in s.actors){
                    if(unit.side!=e.side||unit.serial!=e.serial||e.elite==string.IsNullOrEmpty(unit.id))continue;
                    int member=-1;
                    if(!e.elite&&unit.members!=null)foreach(var m in unit.members)
                        if(Mathf.Abs(m.hitAt-e.at)<.002f){member=m.index;break;}
                    a=Anchor(unit,member,fired,a);break;
                }
                Add(e.kind,a,b,Team(s.houses[e.side].faction),e.tier,e.seq,e.elite,e.role,e.at+signalShift);
            }
            foreach(var u in s.actors){
                bool elite=!string.IsNullOrEmpty(u.id);
                var pos=field.Point(u.x,u.y)+Vector3.up*.3f;
                int team=Team(u.faction),id=u.serial*2+u.side;
                if(elite){
                    if(u.motion=="deploy"&&(u.motionAt>since||resume&&u.motionAt==time))
                        Add("deploy",pos,pos,team,1,id,true,u.role,u.motionAt+actorShift);
                    continue;
                }
                if(u.role=="mining"){
                    if(previousCargo.TryGetValue(id,out float load)&&load!=u.carry&&u.hp>0)
                        Add(u.carry>0?"pickup":"deposit",pos,pos,team,u.tier,id,false,u.role,now);
                    previousCargo[id]=u.carry;
                }
                if(!planning&&u.tier==3&&u.moving&&recent&&Mathf.FloorToInt((time+id*.12f)/.57f)!=Mathf.FloorToInt((previousTime+id*.12f)/.57f))
                    Add("foot",pos,pos,team,u.tier,id,false,u.role,now);
                if(u.members==null)continue;
                foreach(var m in u.members){
                    bool mining=m.chipAt>since, firing=m.attackAt>since;
                    if(!mining&&!firing)continue;
                    int seed=id*73+m.index*7+Mathf.RoundToInt(s.clock*23);
                    var a=Anchor(u,m.index,true,pos);
                    var b=field.Point(m.tx,m.ty)+Vector3.up*.32f;
                    if(firing)Add(m.healing?"heal":m.melee?"slash":"shot",a,b,team,u.tier,seed,false,u.role,m.attackAt+actorShift);
                    if(mining)Add("chip",Vector3.Lerp(a,b,.43f),b,team,1,seed,false,u.role,m.chipAt+actorShift);
                }
            }
            clock=now;previousTime=time;previousStamp=s.clock;wasPlanning=planning;
            Rebuild();
            if(s.winner>=0)sound.Finish(s.winner);
        }
        void Band(Vector3 a,Vector3 b,float width,Color c,float alpha,float taper=1){
            if(xyz.Count>=Quads*4||alpha<.02f)return;
            Vector3 side=Vector3.Cross(b-a,eye.forward).normalized*width;
            int i=xyz.Count;c.a=Mathf.Clamp01(alpha);Color32 tint=c;
            xyz.Add(a-side);xyz.Add(a+side);xyz.Add(b+side*taper);xyz.Add(b-side*taper);
            for(int k=0;k<4;k++)rgb.Add(tint);
            triangles.Add(i);triangles.Add(i+1);triangles.Add(i+2);
            triangles.Add(i+2);triangles.Add(i+3);triangles.Add(i);
        }
        void Rebuild(){
            xyz.Clear();rgb.Clear();triangles.Clear();
            for(int n=0;n<Capacity;n++){
                ref var m=ref pool[(cursor+Capacity-1-n)%Capacity];
                if(m.life<=0||clock<m.start||clock>=m.start+m.life)continue;
                float t=(clock-m.start)/m.life,fade=1-t,size=m.size;
                var c=Light[m.team];var a=m.a;var b=m.b;var d=b-a;
                var right=eye.right;var up=eye.up;
                switch(m.kind){
                    case "shot":{
                        // The engine settles damage on this same tick. Put the
                        // head on the target and retract the tail, never re-hit.
                        var front=Vector3.Lerp(a,b,t*t);
                        Band(front,b,.031f*size,c,.45f*fade,.5f);
                        Band(front,b,.012f*size,Color.white,.9f*fade,.61f);
                        if(m.team==1)Band(a,a+up*.16f*fade,.045f,Heat,fade,.1f);
                        if(m.team==3)Band(front+up*.052f,b+up*.052f,.012f,c,fade*.74f);
                        break;}
                    case "heal":{
                        Band(a,b,.012f,Mint,.72f*fade);
                        var mid=b+up*.19f*t;
                        Band(mid-right*.09f,mid+right*.09f,.025f,Mint,fade);
                        Band(mid-up*.09f,mid+up*.09f,.025f,Mint,fade);break;}
                    case "slash":{
                        var delta=d.normalized;var r=Vector3.Cross(eye.forward,delta).normalized;
                        var centre=a+d*.65f;
                        var prev=centre-r*.25f;
                        for(int i=1;i<=7;i++){
                            float f=i/7f;
                            var p=centre+r*(f-.5f)*.5f+delta*(.12f*4*f*(1-f)+t*.08f);
                            Band(prev,p,.008f+.019f*f,c,fade,.76f);prev=p;
                        }
                        break;}
                    case "miss":case "evade":{
                        var dir=d.normalized;
                        Band(b-dir*.34f+right*.083f,b+dir*(.22f*t)+right*.083f,.018f,Color.white,fade*.52f,.06f);break;}
                    case "deploy":case "ultimate":case "skill":{
                        float radius=(m.kind=="ultimate"?.83f:.39f)*(.56f+.44f*t);
                        var centre=a-Vector3.up*.21f;
                        int sides=m.team==3?8:16;
                        var last=centre+Vector3.right*radius;
                        for(int k=1;k<=sides;k++){
                            float r=k*6.283185f/sides;
                            var p=centre+new Vector3(Mathf.Cos(r),0,Mathf.Sin(r))*radius;
                            if(m.team!=0||k%4!=0)Band(last,p,.029f*fade,c,fade);
                            last=p;
                        }
                        break;}
                    default:{
                        bool big=m.kind=="predicted"||m.kind=="hull"||m.kind=="fall";
                        bool shield=m.kind=="blocked"||m.kind=="intercept";
                        bool skim=m.kind=="graze";
                        if(m.kind=="blocked")a=b;
                        if(m.kind=="chip"){size*=.54f;c=new Color(.87f,.59f,1);}
                        else c=shield?new Color(.43f,.87f,1):skim?Color.white:Heat;
                        int pieces=big?9:skim?2:4;
                        float length=(big?.52f:.24f)*size;
                        if(shield)Band(a-up*.17f,a+up*.17f,.042f,c,fade);
                        for(int i=0;i<pieces;i++){
                            float angle=(m.seed%97)*.78f+i*2.39996f;
                            var dir=skim?right+up*(.17f+i*.25f):right*Mathf.Cos(angle)+up*(Mathf.Sin(angle)+.37f);
                            var end=a+dir*((.3f+.7f*t)*length)-up*(.28f*length*t*t);
                            Band(end-dir*fade*length*.3f,end,.024f*size,c,fade,.15f);
                        }
                        if(big)Band(a-up*.078f,a+up*.078f,.09f,Color.white,fade*fade);
                        break;}
                }
            }
            mesh.Clear();
            if(xyz.Count==0)return;
            mesh.SetVertices(xyz);mesh.SetColors(rgb);mesh.SetTriangles(triangles,0,false);
            mesh.bounds=new Bounds(Vector3.zero,new Vector3(20,7,20));
        }
    }
}
