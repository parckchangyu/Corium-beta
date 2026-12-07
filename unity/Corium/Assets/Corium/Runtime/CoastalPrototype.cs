using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using Corium.Core;
using UnityEngine;
using UnityEngine.Rendering;

namespace Corium
{
    // A real geometry/interaction slice, intentionally NOT a replacement
    // for the battle simulation. Debug rings are not finished unit models.
    public sealed class CoastalPrototype : MonoBehaviour
    {
        public Shader terrainShader;
        public Shader overlayShader;
        [Serializable] public sealed class StageData {public int schema;public string version,sourceCommit;public int[] heights,mines,obstacles;}
        Camera cam;StageData stage;GridRules rules;
        readonly List<UnityEngine.Object> owned=new List<UnityEngine.Object>();
        Transform home,enemy;
        Material overlay,selectedMaterial,routeMaterial;
        GameObject selectedOutline;
        readonly List<GameObject> rangeMarks=new List<GameObject>();
        int ownSite,enemySite=2,from,delta;float voyageAge=2,zoom=1;
        Cell? selected;string problem;
        bool qaReady;
        const string Res="Corium/Generated/";
        void Awake()
        {
            try
            {
                Application.targetFrameRate=60;
                var source=Resources.Load<TextAsset>(Res+"stage1");
                var mesh=Resources.Load<TextAsset>(Res+"coastal");
                var floor=Resources.Load<Texture2D>(Res+"painted-floor");
                if(!source||!mesh||!floor)throw new InvalidOperationException("Import the verified U001 asset bundle before Play.");
                stage=JsonUtility.FromJson<StageData>(source.text);
                if(stage.schema!=1||stage.version!="1.241.0"||stage.heights.Length!=64||stage.mines.Length!=3||stage.obstacles.Length!=2)
                    throw new InvalidOperationException("Wrong stage baseline.");
                if(!terrainShader||!overlayShader)throw new InvalidOperationException("Use CORIUM > Prepare U001 Scene.");
                rules=new GridRules(stage.mines,stage.obstacles);
                LoadNativeMesh(mesh.bytes,floor);
                overlay=MakeMaterial(overlayShader,new Color(.10f,.16f,.11f,.55f));
                selectedMaterial=MakeMaterial(overlayShader,new Color(.4f,1f,.95f,.9f));
                routeMaterial=MakeMaterial(overlayShader,new Color(.6f,.9f,.5f,.35f));
                var sea=MakeMaterial(terrainShader,new Color(.035f,.28f,.36f,1));
                Quad("Sea surface",new Vector3(-35,-1.03f,-35),new Vector3(35,-1.03f,35),sea);
                for(int k=0;k<=8;k++){float t=k-4;Quad("Planar grid",new Vector3(t-.008f,.01f,-4),new Vector3(t+.008f,.01f,4),overlay);Quad("Planar grid",new Vector3(-4,.01f,t-.008f),new Vector3(4,.01f,t+.008f),overlay);}
                var mine=MakeMaterial(overlayShader,new Color(.75f,.3f,1,.8f));
                var obstacle=MakeMaterial(overlayShader,new Color(.92f,.66f,.22f,.8f));
                foreach(int k in stage.mines)Mark(Cell.FromKey(k),mine,"Mine marker");
                foreach(int k in stage.obstacles)Mark(Cell.FromKey(k),obstacle,"Obstacle marker");
                home=SiteMarker("A-side carrier debug marker",new Color(.12f,.78f,1,1));
                enemy=SiteMarker("B-side carrier debug marker",new Color(1,.25f,.4f,1));
                var obj=new GameObject("CORIUM orthographic camera");obj.transform.SetParent(transform,false);cam=obj.AddComponent<Camera>();cam.orthographic=true;cam.nearClipPlane=.1f;cam.farClipPlane=100;cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=new Color(.035f,.12f,.17f);
                var light=new GameObject("Prototype sunlight");light.transform.SetParent(transform,false);var sun=light.AddComponent<Light>();sun.type=LightType.Directional;sun.intensity=1.45f;sun.shadows=LightShadows.Soft;light.transform.rotation=Quaternion.Euler(50,-40,0);
                RenderSettings.ambientMode=AmbientMode.Flat;RenderSettings.ambientLight=new Color(.45f,.48f,.46f);
                ApplyPose();
            }
            catch(Exception ex){problem=ex.Message;Debug.LogException(ex,this);enabled=false;}
        }
        Material MakeMaterial(Shader shader,Color color,Texture tex=null)
        {
            var m=new Material(shader);owned.Add(m);m.SetColor("_BaseColor",color);
            if(tex)m.SetTexture("_BaseMap",tex);
            if(m.HasProperty("_Smoothness"))m.SetFloat("_Smoothness",.12f);
            return m;
        }
        GameObject Attach(string label,Mesh mesh,Material mat)
        {
            owned.Add(mesh);var o=new GameObject(label);o.transform.SetParent(transform,false);
            o.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=o.AddComponent<MeshRenderer>();r.sharedMaterial=mat;
            if(mat.shader==overlayShader){r.shadowCastingMode=ShadowCastingMode.Off;r.receiveShadows=false;}
            return o;
        }
        void LoadNativeMesh(byte[] bytes,Texture floor)
        {
            using(var rd=new BinaryReader(new MemoryStream(bytes),Encoding.UTF8))
            {
                if(Encoding.ASCII.GetString(rd.ReadBytes(8))!="CORIUM3D"||rd.ReadInt32()!=1)throw new InvalidDataException("Bad native terrain format");
                int count=rd.ReadInt32();if(count<1||count>2048)throw new InvalidDataException("Terrain batch count");
                for(int group=0;group<count;group++)
                {
                    int len=rd.ReadInt32();if(len<1||len>4096)throw new InvalidDataException("Material name");
                    string name=Encoding.UTF8.GetString(rd.ReadBytes(len));
                    var rgb=new Color(rd.ReadSingle(),rd.ReadSingle(),rd.ReadSingle(),1);
                    bool painted=rd.ReadByte()==1;int n=rd.ReadInt32(),ni=rd.ReadInt32();
                    if(n<3||n>60000||ni!=n||ni%3!=0)throw new InvalidDataException("Terrain mesh size");
                    var v=new Vector3[n];var normals=new Vector3[n];var uv=new Vector2[n];var indices=new int[ni];
                    for(int i=0;i<n;i++){v[i]=new Vector3(rd.ReadSingle(),rd.ReadSingle(),rd.ReadSingle());normals[i]=new Vector3(rd.ReadSingle(),rd.ReadSingle(),rd.ReadSingle());uv[i]=new Vector2(rd.ReadSingle(),rd.ReadSingle());}
                    for(int i=0;i<ni;i++){indices[i]=rd.ReadInt32();if(indices[i]<0||indices[i]>=n)throw new InvalidDataException("Terrain index");}
                    var mesh=new Mesh {name=name};mesh.vertices=v;mesh.normals=normals;mesh.uv=uv;mesh.triangles=indices;mesh.RecalculateBounds();
                    Attach("V022 "+name,mesh,MakeMaterial(terrainShader,painted?Color.white:rgb,painted?floor:null));
                }
                if(rd.BaseStream.Position!=rd.BaseStream.Length)throw new InvalidDataException("Unexpected trailing terrain bytes");
            }
        }
        GameObject Quad(string label,Vector3 a,Vector3 b,Material mat)
        {
            var mesh=new Mesh {name=label};
            mesh.vertices=new[]{a,new Vector3(a.x,a.y,b.z),b,new Vector3(b.x,a.y,a.z)};
            mesh.triangles=new[]{0,1,2,0,2,3};mesh.RecalculateNormals();mesh.RecalculateBounds();return Attach(label,mesh,mat);
        }
        GameObject Mark(Cell c,Material mat,string name)
        {
            float x=c.X-3.5f,z=c.Y-3.5f;
            return Quad(name,new Vector3(x-.43f,.022f,z-.43f),new Vector3(x+.43f,.022f,z+.43f),mat);
        }
        Transform SiteMarker(string name,Color color)
        {
            var obj=new GameObject(name);obj.transform.SetParent(transform,false);
            var ring=obj.AddComponent<LineRenderer>();ring.material=MakeMaterial(overlayShader,color);ring.positionCount=33;ring.loop=false;ring.useWorldSpace=false;ring.startWidth=ring.endWidth=.06f;ring.shadowCastingMode=ShadowCastingMode.Off;
            for(int i=0;i<=32;i++){float a=i*2*Mathf.PI/32;ring.SetPosition(i,new Vector3(.42f*Mathf.Cos(a),0,.42f*Mathf.Sin(a)));}
            return obj.transform;
        }
        void ApplyPose()
        {
            double progress=FieldGeometry.Smooth((voyageAge-.07)/1.08);
            double travel=FieldGeometry.Smooth((voyageAge/1.2-.09)/.82);
            double site=voyageAge>=1.2?ownSite:from+delta*travel;
            double turn=voyageAge>=1.2?-ownSite:-from-delta*progress;
            var hp=FieldGeometry.CarrierPosition(site);var ep=FieldGeometry.CarrierPosition(enemySite);
            home.position=new Vector3((float)hp.x,.18f+(voyageAge<1.2?.18f*Mathf.Sin(voyageAge*Mathf.PI/1.2f):0),(float)hp.z);
            enemy.position=new Vector3((float)ep.x,.18f,(float)ep.z);
            float a=(float)(Math.PI/4+turn*Math.PI/2),el=Mathf.Asin(23f/42f);
            cam.transform.position=25*new Vector3(Mathf.Cos(el)*Mathf.Cos(a),Mathf.Sin(el),Mathf.Cos(el)*Mathf.Sin(a));
            cam.transform.rotation=Quaternion.LookRotation(-cam.transform.position,Vector3.up);
            cam.orthographicSize=Mathf.Max(7.2f,8.4f/Mathf.Max(.4f,cam.aspect))/zoom;
        }
        void Update()
        {
            voyageAge=Mathf.Min(2,voyageAge+Time.unscaledDeltaTime);ApplyPose();
            // The browser QA checks this marker AND actual screenshot pixels.
            if(!qaReady&&Time.frameCount>=3){qaReady=true;Debug.Log("CORIUM_QA_READY U001 native-scene");}
        }
        void Relocate(int target)
        {
            if(voyageAge<1.2||!FieldGeometry.LegalRelocation(ownSite,enemySite,target))return;
            from=ownSite;delta=FieldGeometry.SiteDelta(from,target);ownSite=target;voyageAge=0;
            Debug.Log("CORIUM_QA_SITE "+target);
        }
        void Pick(Vector2 gui)
        {
            if(!cam||voyageAge<1.2)return;
            Ray ray=cam.ScreenPointToRay(new Vector3(gui.x,Screen.height-gui.y,0));
            if(!new Plane(Vector3.up,Vector3.zero).Raycast(ray,out float d))return;
            Vector3 p=ray.GetPoint(d);Cell c=new Cell(Mathf.FloorToInt(p.x+4),Mathf.FloorToInt(p.z+4));
            if(!c.InBounds)return;
            if(selectedOutline)Destroy(selectedOutline);
            foreach(var mark in rangeMarks)if(mark)Destroy(mark);rangeMarks.Clear();
            selected=c;selectedOutline=Mark(c,selectedMaterial,"Selected logical cell");
            Debug.Log("CORIUM_QA_CELL "+c.Key);
            if(rules.Valid(c))foreach(var x in rules.AttackCells(c,3,true))if(!x.Equals(c))rangeMarks.Add(Mark(x,routeMaterial,"Range-3 reference footprint"));
        }
        void OnGUI()
        {
            var area=new Rect(10,10,Mathf.Min(Screen.width-20,410),184);
            GUILayout.BeginArea(area,GUI.skin.box);
            GUILayout.Label("CORIUM UNITY | U001 / v1.300 target");
            if(problem!=null){GUILayout.Label(problem);GUILayout.EndArea();return;}
            GUILayout.Label("Native V022 terrain / 8 x 8 / test markers");
            GUILayout.Label("Carrier movement and attack footprint only");
            GUILayout.BeginHorizontal();for(int i=0;i<4;i++)if(GUILayout.Button(((char)('A'+i)).ToString()))Relocate(i);GUILayout.EndHorizontal();
            GUILayout.BeginHorizontal();GUILayout.Label("Zoom");zoom=GUILayout.HorizontalSlider(zoom,.8f,1.7f);GUILayout.EndHorizontal();
            if(selected.HasValue)GUILayout.Label("Cell "+selected.Value+" / "+(rules.Valid(selected.Value)?"free":"blocked"));
            GUILayout.EndArea();
            var e=Event.current;
            if(e.type==EventType.MouseDown&&e.button==0&&!area.Contains(e.mousePosition)){Pick(e.mousePosition);e.Use();}
        }
        void OnDestroy(){foreach(var o in owned)if(o)Destroy(o);}
    }
}
