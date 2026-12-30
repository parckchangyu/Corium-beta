using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Corium.V2
{
    /// <summary>Native battlefield. All positions passed to this component use the simulation's tile coordinates.</summary>
    [DisallowMultipleComponent]
    public sealed partial class Battlefield : MonoBehaviour
    {
        public Camera Camera { get; private set; }
        const string Assets = "Corium/V2Field/";
        const int Size = 10, Samples = 97;
        const float Half = Size * .5f, Centre = Half - .5f;
        const float PitchSin = 23f / 42f;
        readonly float[] bed = new float[Samples * Samples];
        readonly Texture2D[] views = new Texture2D[4];
        readonly List<Object> owned = new List<Object>();
        readonly List<Object> landAssets = new List<Object>();
        readonly List<Object> propAssets = new List<Object>();
        Material ground, detail, sea;
        Transform land, props;
        int stage, region, lastView = -1;
        float manual, bearing;
        int boardSize=Size, builtSize;
        bool webCamera;
        float stageTurn;
        Vector2 stageOrigin, stageSpan;
        float Mid => (boardSize-1)*.5f;

        // The browser has already resolved pan, zoom, carrier travel, cinematics
        // and the fractional orbit. Units are quarter turns, a top-left
        // normalized origin and two visible spans in cells. Call before Show.
        public void StageCamera(float turn,float x,float y,float width,float height,int span=Size)
        {
            if (!(width>0 && height>0) || float.IsNaN(turn+x+y+width+height) ||
                float.IsInfinity(turn+x+y+width+height))
                throw new ArgumentException("Invalid stage projection");
            stageOrigin = new Vector2(x,y);
            stageSpan = new Vector2(width,height);
            stageTurn = turn;
            boardSize = span==8 ? 8 : Size;
            webCamera = true;
        }
        Vector2Int selection = new Vector2Int(-1, -1);
        Color32[] marks = new Color32[Size * Size];
        Color32[] nextMarks = new Color32[Size * Size];
        Texture2D cells;
        static readonly string[] RegionNames = {"Coast", "quarry", "grove", "core"};

        void Awake()
        {
            var lens = Child("Battle camera", transform);
            Camera = lens.gameObject.AddComponent<Camera>();
            lens.gameObject.tag = "MainCamera";
            Camera.clearFlags = CameraClearFlags.SolidColor;
            Camera.backgroundColor = new Color(.048f, .1f, .14f);
            Camera.orthographic = true;
            Camera.nearClipPlane = .1f;
            Camera.farClipPlane = 95;
            Camera.allowHDR = false;
            sun = Child("Sunlight", transform).gameObject.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = .52f;
            sun.shadowBias = .035f;
            sun.shadowNormalBias = .23f;
            RenderSettings.sun = sun;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            ground = Surface("Ground");
            detail = Surface("Facets");
            weather = Surface("Weather");
            cells = new Texture2D(Size,Size,TextureFormat.RGBA32,false,true) {
                filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp, name = "Mining pads and cover"
            };
            owned.Add(cells);
            // Empty previews have no dirty marks. Upload transparent texels on the first frame.
            Plan(null,0);
            ground.SetTexture("_Cells", cells);
            SetFocus();
            Pose();
        }

        Material Surface(string name)
        {
            var shader = Resources.Load<Shader>(Assets + name);
            if (!shader) throw new InvalidOperationException("Missing battlefield shader: " + name);
            var m = new Material(shader) { name = "CORIUM " + name };
            owned.Add(m);
            return m;
        }

        static Transform Child(string label, Transform parent)
        {
            var item = new GameObject(label).transform;
            item.SetParent(parent,false);
            return item;
        }

        Transform Draw(string label, Mesh mesh, Material material, Transform parent, bool casts = false)
        {
            (parent == props ? propAssets : landAssets).Add(mesh);
            var p = Child(label,parent);
            p.gameObject.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = p.gameObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = casts ? ShadowCastingMode.On : ShadowCastingMode.Off;
            renderer.receiveShadows = material == ground;
            renderer.lightProbeUsage = LightProbeUsage.Off;
            renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
            if (parent == props && !casts && boardSize != Size)
                p.localScale = new Vector3(boardSize/(float)Size,1,boardSize/(float)Size);
            return p;
        }

        static void Release(List<Object> resources)
        {
            foreach (var item in resources) if (item) Destroy(item);
            resources.Clear();
        }

        static void Retire(Transform root,List<Object> resources)
        {
            if (root) { root.gameObject.SetActive(false); Destroy(root.gameObject); }
            Release(resources);
        }

        void OnDestroy()
        {
            Release(propAssets);
            Release(landAssets);
            Release(owned);
        }

        public Vector3 Point(float x, float y)
        {
            float u = x - Mid, v = Mid - y;
            return new Vector3(u, Height(u,v), v);
        }

        // Both the imported and generated surfaces split each quad NW–SE.
        // Sampling those actual triangles keeps footsteps attached to the terrain.
        float Height(float x, float z)
        {
            x *= Size/(float)boardSize;
            z *= Size/(float)boardSize;
            if (Mathf.Abs(x) >= Half || Mathf.Abs(z) >= Half) return 0;
            float u = (Half + x) * ((Samples-1f)/Size);
            float v = (Half - z) * ((Samples-1f)/Size);
            // The original coastal painter eases between the 8x8 stand
            // heights. They are the centres of the authored 12-step cells.
            if (webCamera && region==0)
            {
                float a0=u/12f-.5f, b0=v/12f-.5f;
                if (a0<=0 || b0<=0 || a0>=7 || b0>=7) return 0;
                int ix=(int)a0, iy=(int)b0;
                int start=6+12*ix+(6+12*iy)*Samples, next=start+12*Samples;
                float fx=Mathf.SmoothStep(0,1,(a0-ix-.15f)/.7f);
                float fy=Mathf.SmoothStep(0,1,(b0-iy-.15f)/.7f);
                return Mathf.Lerp(Mathf.Lerp(bed[start],bed[start+12],fx),
                                  Mathf.Lerp(bed[next],bed[next+12],fx),fy);
            }
            int i = Mathf.Min(Samples-2,(int)u), j = Mathf.Min(Samples-2,(int)v);
            float a = u-i, b = v-j;
            int k = j * Samples + i;
            float h = bed[k], diag = bed[k+Samples+1];
            if (webCamera)
                return a+b<=1 ? (1-a-b)*h+a*bed[k+1]+b*bed[k+Samples]
                              : (a+b-1)*diag+(1-a)*bed[k+Samples]+(1-b)*bed[k+1];
            return a >= b ? h*(1-a) + bed[k+1]*(a-b) + diag*b
                          : h*(1-b) + bed[k+Samples]*(b-a) + diag*a;
        }

        /// <summary>Screen is measured in Unity screen pixels, origin at the bottom left.</summary>
        public bool Pick(Vector2 screen, out int x, out int y)
        {
            x = y = -1;
            if (!Camera || stage == 0 || !Camera.pixelRect.Contains(screen)) return false;
            var ray = Camera.ScreenPointToRay(screen);
            if (ray.direction.y >= -.001f) return false;
            // Every authored slope is shallower than the oblique viewing ray.
            // Bound the hit to the field's vertical envelope, excluding props.
            float near = (.4f-ray.origin.y)/ray.direction.y;
            float far = (-.4f-ray.origin.y)/ray.direction.y;
            if (webCamera) near=far=-ray.origin.y/ray.direction.y;
            for (int i=0; !webCamera && i<17; ++i)
            {
                float t = (near+far)*.5f;
                var p = ray.GetPoint(t);
                if (p.y > Height(p.x,p.z)) near=t; else far=t;
            }
            var hit = ray.GetPoint((near+far)*.5f);
            int col = Mathf.FloorToInt(hit.x + boardSize*.5f), row = Mathf.FloorToInt(boardSize*.5f - hit.z);
            if ((uint)col >= boardSize || (uint)row >= boardSize) return false;
            x=col; y=row;
            return true;
        }

        // The alpha channel is separate from the RGB resource and terrain markers.
        public void Plan(Cell[] points,byte tint)
        {
            for (int i=0;i<marks.Length;i++) marks[i].a=0;
            if(points!=null) foreach(var p in points)
                if(Inside(p)) marks[p.x+p.y*Size].a=tint;
            cells.SetPixels32(marks);
            cells.Apply(false,false);
        }
        public void Select(int x,int y)
        {
            var p = (uint)x < boardSize && (uint)y < boardSize ? new Vector2Int(x,y) : new Vector2Int(-1,-1);
            if (selection == p) return;
            selection = p;
            SetFocus();
        }
        void SetFocus()
        {
            if (ground) ground.SetVector("_Selection",new Vector4(selection.x,selection.y,0,0));
        }

        public void Orbit(float degrees)
        {
            if (float.IsNaN(degrees) || float.IsInfinity(degrees)) return;
            manual = Mathf.Repeat(manual+degrees,360);
            if (Camera) Pose();
        }

        public void Show(BattleFrame frame)
        {
            if (frame == null || !Camera) return;
            int nextStage = Mathf.Clamp(frame.stage,1,20);
            var home = frame.houses != null && frame.houses.Length > 0 ? frame.houses[0] : null;
            bool withRim = webCamera && boardSize == Size;
            bool low = withRim && frame.camera?.low == true;
            bool reload = stage != nextStage || builtSize != boardSize ||
                withRim != frontierEnabled || low != frontierLow;
            if (reload)
            {
                frontierEnabled = withRim;
                frontierLow = low;
                builtSize = boardSize;
                stage = nextStage;
                region = (stage-1)/5;
                lastView = -1;
                manual = 0;
                Select(-1,-1);
                Retire(land,landAssets);
                land = Child("Region " + RegionNames[region] + " / " + stage,transform);
                land.localScale=new Vector3(boardSize/(float)Size,1,boardSize/(float)Size);
                ground.SetFloat("_Region",region);
                Array.Clear(views,0,views.Length);
                if (region == 0) Coast(); else Plateau();
                if (frontierEnabled) DrawFrontier();
                SetClimate();
            }
            // Read the animated carrier position, not the target berth. This
            // follows its departure clock through a turn, pause or replay.
            bearing = webCamera ? -90f*stageTurn :
                home == null ? 0 : Mathf.Atan2(home.x-Centre,home.y-Centre)*Mathf.Rad2Deg;
            Pose();
            if (MapChanged(frame) || reload)
            {
                Retire(props,propAssets);
                props = Child("Deposits and cover",transform);
                if(reload) PopulateScenery();
                Populate();
            }
            UpdateClimate(webCamera && frame.camera!=null ? frame.camera.air : frame.time);
            if (frontierEnabled) StepFrontier(frame);
        }

        void Pose()
        {
            float angle = Mathf.Repeat(45f + bearing + manual,360) * Mathf.Deg2Rad;
            float s = Mathf.Sin(angle), c = Mathf.Cos(angle);
            float cp = Mathf.Sqrt(1 - PitchSin*PitchSin);
            var axis = new Vector3(s*cp,PitchSin,-c*cp);
            var t = Camera.transform;
            t.rotation = Quaternion.LookRotation(-axis,Vector3.up);
            if (webCamera)
            {
                // Unity reflects the source Z coordinate. Translate along the
                // image plane to match the original asymmetric camera frustum.
                Camera.aspect=stageSpan.x/stageSpan.y;
                Camera.orthographicSize=stageSpan.y*.5f;
                t.position=30f*axis + (.5f-stageOrigin.x)*stageSpan.x*t.right
                    + (stageOrigin.y-.5f)*stageSpan.y*t.up;
            }
            else
            {
                float half = Mathf.Max(6.12f,7.54f/Mathf.Max(.3f,Camera.aspect));
                Camera.orthographicSize = half;
                t.position = 30f*axis + (.51f-.07f*half)*t.up;
            }
            ground.SetVector("_StageGrid",new Vector4(boardSize*.5f,boardSize/(float)Size,
                webCamera ? cp/PitchSin : 0,webCamera ? 1 : 0));
            ground.SetVector("_Bearing",new Vector4(c,-s,s,c));
            if (region == 0) return;
            // The four baked views use the original Blender coordinate basis.
            float q = Mathf.Repeat(-(bearing+manual)/90f,4f);
            int first = Mathf.FloorToInt(q) & 3;
            if (first != lastView)
            {
                lastView = first;
                BindPlate(first,"_ViewA","_AxisA");
                BindPlate((first+1)&3,"_ViewB","_AxisB");
            }
            float f = Mathf.InverseLerp(.11f,.89f,q-first);
            ground.SetFloat("_Blend",f*f*(3-2*f));
        }

        void BindPlate(int index,string tex,string axis)
        {
            float a=(index+.5f)*Mathf.PI*.5f;
            ground.SetVector(axis,new Vector4(Mathf.Cos(a),Mathf.Sin(a),0,0));
            ground.SetTexture(tex,views[index]);
        }

        bool MapChanged(BattleFrame f)
        {
            Array.Clear(nextMarks,0,nextMarks.Length);
            if (f.mines != null)
                for (int i=0;i<f.mines.Length;i++)
                {
                    var p=f.mines[i];
                    if (Inside(p)) nextMarks[p.x + p.y*Size].g=(byte)(i==0 ? 255 : 150);
                }
            if (f.workFaces != null)
                for (int i=0;i<f.workFaces.Length;i++)
                {
                    var p=f.workFaces[i];
                    if (Inside(p)) nextMarks[p.x + p.y*Size].r=(byte)Mathf.Max(1,i);
                }
            if (f.obstacles != null)
                foreach(var p in f.obstacles) if (Inside(p)) nextMarks[p.x+p.y*Size].b=255;
            for(int i=0;i<marks.Length;i++)
            {
                if (marks[i].r==nextMarks[i].r && marks[i].g==nextMarks[i].g && marks[i].b==nextMarks[i].b) continue;
                var swap=marks;marks=nextMarks;nextMarks=swap;
                cells.SetPixels32(marks);
                cells.Apply(false,false);
                return true;
            }
            return false;
        }

        bool Inside(Cell p) => p!=null && (uint)p.x < boardSize && (uint)p.y < boardSize;
    }
}
