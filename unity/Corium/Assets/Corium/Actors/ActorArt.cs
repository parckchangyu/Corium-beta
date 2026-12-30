using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        readonly Dictionary<string,Texture2D> signs = new Dictionary<string,Texture2D>();
        readonly Dictionary<string,Material> flags = new Dictionary<string,Material>();
        readonly List<UnityEngine.Object> graphics = new List<UnityEngine.Object>();
        readonly Material[] rings = new Material[3], rims = new Material[3];
        Mesh circle, disc, gem, plaque;
        Material contactInk, fireInk, greenInk, oreInk, steamInk;
        Shader troopShader, inkShader;

        T Keep<T>(T asset) where T : UnityEngine.Object { graphics.Add(asset); return asset; }

        Material Ink(Color color, Texture image=null)
        {
            var m=Keep(new Material(inkShader));
            m.SetColor("_Color",color);
            if (image) m.SetTexture("_MainTex",image);
            return m;
        }
        static Shader Required(string path)
        {
            var shader=Resources.Load<Shader>("Corium/"+path);
            if (!shader) throw new InvalidOperationException("Missing Corium shader "+path);
            return shader;
        }
        void CreateGraphics()
        {
            inkShader=Required("ActorMarker");
            troopShader=Required("ActorTroop");
            var rimShader=Required("ActorRim");
            var colors = new[] { new Color(.49f,.88f,1f,.78f), new Color(1f,.54f,.43f,.78f), new Color(.83f,1f,.56f,.98f) };
            for (int i=0;i<3;i++)
            {
                rings[i]=Ink(colors[i]);
                rims[i]=Keep(new Material(rimShader));
                rims[i].SetFloat("_Width",i==2 ? 1.65f : .85f);
                var edge=colors[i]; edge.a=i==2 ? .93f : .47f;
                rims[i].SetColor("_Color",edge);
            }
            foreach (var f in new[]{"union","black_comet","astra","monarch"})
            {
                var sign=Keep(HouseSign.Create(f));
                signs[f]=sign;
                flags[f]=Ink(Color.white,sign);
            }
            circle=Keep(Round(.913f));
            disc=Keep(Round(0));
            gem=Keep(Crystal());
            plaque=Keep(Emblem());
            contactInk=Ink(new Color(.04f,.065f,.095f,.31f));
            fireInk=Ink(new Color(1f,.77f,.27f,1));
            greenInk=Ink(new Color(.44f,1f,.72f,1));
            oreInk=Ink(new Color(.78f,.46f,1f,1));
            steamInk=Ink(new Color(.80f,.77f,.68f,.48f));
        }
        void ReleaseGraphics()
        {
            foreach (var item in graphics) if (item) Destroy(item);
            graphics.Clear(); signs.Clear(); flags.Clear();
        }

        static Transform Marker(Transform parent,string label,Mesh mesh,Material material)
        {
            Transform child=Child(parent,label);
            child.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            var renderer=child.gameObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial=material;
            renderer.shadowCastingMode=ShadowCastingMode.Off;
            renderer.receiveShadows=false;
            return child;
        }

        void AddMarkers(View v)
        {
            // This small house seal stays at the correct tile until the GLB
            // arrives. No substituting a different unit's model during loading.
            v.flag=Marker(v.root,"Insignia",plaque,flags[v.faction]);
            v.flag.localScale=Vector3.one*(v.id.kind==Kind.Carrier ? .68f : .28f);
            v.flag.localPosition=Vector3.up*.18f;
            v.flag.localRotation=Quaternion.Euler(90,0,0);
            if (v.id.kind==Kind.Carrier) return;
            v.contact=Marker(v.root,"Contact",disc,contactInk);
            v.contact.localPosition=Vector3.up*.014f;
            v.contact.localScale=new Vector3(.154f,1,.12f);
            if (v.id.kind==Kind.Elite)
            {
                v.ring=Marker(v.root,"Elite",circle,rings[v.id.side]);
                v.ring.localPosition=Vector3.up*.024f;
            }
            if (v.role=="mining")
            {
                v.cargo=Marker(v.pose,"Corium",gem,oreInk);
                v.cargo.gameObject.SetActive(false);
            }
            v.burst=Marker(v.pose,"Action",gem,v.role=="support"?greenInk:fireInk);
            v.burstRenderer=v.burst.GetComponent<Renderer>();
            v.burst.gameObject.SetActive(false);
            if (v.id.kind==Kind.Member && v.faction=="black_comet" && v.tier>=2)
            {
                v.vent=Marker(v.pose,"Exhaust",gem,steamInk);
                v.vent.gameObject.SetActive(false);
            }
        }

        static Mesh SourceMesh(Renderer renderer)
        {
            if (renderer is SkinnedMeshRenderer skin) return skin.sharedMesh;
            var filter=renderer.GetComponent<MeshFilter>();
            return filter ? filter.sharedMesh : null;
        }

        static Bounds BoundsIn(Transform space, Renderer[] sources)
        {
            bool first=true;
            Bounds all=default;
            foreach (var r in sources)
            {
                var mesh=SourceMesh(r);
                if (!mesh) continue;
                var b=mesh.bounds;
                var mat=space.worldToLocalMatrix * r.transform.localToWorldMatrix;
                for (int j=0;j<8;j++)
                {
                    var p=mat.MultiplyPoint3x4(new Vector3((j&1)==0?b.min.x:b.max.x,
                        (j&2)==0?b.min.y:b.max.y,(j&4)==0?b.min.z:b.max.z));
                    if (first) { all=new Bounds(p,Vector3.zero); first=false; }
                    else all.Encapsulate(p);
                }
            }
            return all;
        }

        void PrepareModel(View v,Entry spec)
        {
            bool hull=v.id.kind==Kind.Carrier;
            // glTFast mirrors X. The source Union bow is +X, others are -Z.
            float bearing=hull ? (v.faction=="union" ? 90f : 180f) : -(spec?.yaw??0);
            v.center.localRotation=Quaternion.Euler(0,bearing,0);
            var bounds=BoundsIn(v.fit,v.renderers);
            var size=bounds.size;
            if (!(size.x>.00001f && size.y>.00001f && size.z>.00001f))
                throw new InvalidOperationException("Empty geometry in "+v.key);
            v.center.localPosition=-new Vector3(bounds.center.x,bounds.min.y,bounds.center.z);
            int tier=v.tier;
            float sy=v.height/size.y;
            if (hull)
            {
                float l=v.faction=="union"?3.05f:v.faction=="black_comet"?3.096f:v.faction=="astra"?3.02f:3.18f;
                sy=l/size.z;
            }
            else if (tier>0 && (v.gait=="track" || v.gait=="wheel") && !(spec!=null && spec.height>0))
            {
                sy=Mathf.Min(sy,Mathf.Min(Width[tier]/size.x,Length[tier]/size.z));
                if (spec?.tank==true) sy=Mathf.Min(sy,.623f/size.y);
            }
            var scale=Vector3.one*sy;
            if (tier>0)
            {
                scale.x=Mathf.Min(scale.x,Width[tier]/size.x);
                scale.z=Mathf.Min(scale.z,Length[tier]/size.z);
            }
            v.fit.localScale=scale;
            v.width=size.x*scale.x; v.height=size.y*scale.y; v.depth=size.z*scale.z;
            if (v.contact) v.contact.localScale=new Vector3(v.width*.46f,1f,v.depth*.415f);
            if (v.id.kind==Kind.Elite)
            {
                var player=v.center.GetComponentInChildren<Animation>(true);
                if (player)
                {
                    player.playAutomatically=false;
                    player.Stop();
                    foreach (AnimationState state in player)
                        if (state.clip!=null) v.clips[state.clip.name]=state.clip;
                    player.enabled=false;
                }
                // Packed rigs have a complete native score. A stripped
                // legacy Animation component must not leave them in bind pose.
                v.clipRoot=player?player.gameObject:v.center.gameObject;
                v.rig=new EliteRig(v.clipRoot.transform);
            }
            foreach (var r in v.renderers)
            {
                var mesh=SourceMesh(r);
                if (mesh==null) continue;
                r.shadowCastingMode=ShadowCastingMode.On;
                r.receiveShadows=true;
                if (v.id.kind==Kind.Elite) AddRim(v,r,mesh);
                DressActor(v,r,mesh);
            }
            v.imported.SetActive(true);
        }

        static readonly string[] AlbedoNames={"_BaseColorTexture","baseColorTexture","_BaseMap","_MainTex"};
        static readonly string[] FactorNames={"_BaseColor","_Color","baseColorFactor","_BaseColorFactor"};
        void DressActor(View v,Renderer r,Mesh mesh)
        {
            var mats=r.sharedMaterials;
            for (int n=0;n<mats.Length;n++)
            {
                var source=mats[n];
                if (!source) continue;
                // Keep the base texture and its UV transform. Imported meshes
                // may be non-readable on the CPU, so all gait deformation is
                // in the vertex stage, shared by the color and shadow passes.
                var mat=new Material(troopShader);
                v.owned.Add(mat);
                foreach (string property in AlbedoNames)
                    if (source.HasProperty(property) && source.GetTexture(property))
                    {
                        mat.SetTexture("_MainTex",source.GetTexture(property));
                        mat.SetTextureScale("_MainTex",source.GetTextureScale(property));
                        mat.SetTextureOffset("_MainTex",source.GetTextureOffset(property));
                        break;
                    }
                foreach (string property in FactorNames)
                    if (source.HasProperty(property)) { mat.SetColor("_Color",source.GetColor(property)); break; }
                if (v.id.kind!=Kind.Member)
                {
                    // Paint elites first. Their silhouette writes stencil at +50.
                    // At +75 the hull uses the same per-pixel overlap pass as
                    // squads without fading the entire ship or its shadow.
                    mat.SetFloat("_Gait",-1);
                    if(gallery!=null&&v.id.kind==Kind.Elite){
                        mat.EnableKeyword("CORIUM_EXHIBIT");
                        mat.SetVector("_Size",mesh.bounds.size);
                        mat.SetVector("_Center",mesh.bounds.center);
                    }
                    mat.renderQueue=(int)RenderQueue.Geometry+(v.id.kind==Kind.Carrier?75:0);
                    mats[n]=mat;
                    continue;
                }
                mat.SetTexture("_Sign",signs[v.faction]);
                mat.SetVector("_Size",mesh.bounds.size);
                mat.SetVector("_Center",mesh.bounds.center);
                int gait=v.gait=="hover"?2:v.gait=="beast"?1:v.gait=="wheel"||v.gait=="track"?3:0;
                mat.SetFloat("_Gait",gait);
                mat.SetVector("_Style",new Vector4(v.faction=="astra"?1:0,v.faction=="monarch"?1:0,
                    v.faction=="black_comet"?1:0,v.faction=="union"?1:0));
                float seal=Mathf.Min(v.height*.21f,v.width*.32f);
                mat.SetVector("_Badge",new Vector4(v.width/seal,v.height/seal,gait==3?.46f:gait==1?.48f:.606f,0));
                mats[n]=mat;
            }
            r.sharedMaterials=mats;
        }

        void AddRim(View v,Renderer source,Mesh mesh)
        {
            var node=Child(source.transform,"Elite silhouette");
            Renderer r;
            if (source is SkinnedMeshRenderer skin)
            {
                var shell=node.gameObject.AddComponent<SkinnedMeshRenderer>();
                shell.sharedMesh=mesh;
                shell.bones=skin.bones;
                shell.rootBone=skin.rootBone;
                shell.localBounds=skin.localBounds;
                r=shell;
            }
            else
            {
                node.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
                r=node.gameObject.AddComponent<MeshRenderer>();
            }
            r.shadowCastingMode=ShadowCastingMode.Off;
            r.receiveShadows=false;
            var mats=new Material[Mathf.Max(1,mesh.subMeshCount)];
            for (int j=0;j<mats.Length;j++) mats[j]=rims[v.id.side];
            r.sharedMaterials=mats;
            v.shells.Add(r);
        }

        static Mesh Round(float inside)
        {
            const int n=40;
            var vertices=new Vector3[n*2]; var indices=new int[n*6];
            for(int i=0;i<n;i++)
            {
                float a=2*Mathf.PI*i/n;
                int j=i*2,k=(i+1)%n*2,m=i*6;
                vertices[j]=new Vector3(Mathf.Sin(a),0,Mathf.Cos(a));
                vertices[j+1]=vertices[j]*inside;
                indices[m]=j;indices[m+1]=k;indices[m+2]=k+1;
                indices[m+3]=j;indices[m+4]=k+1;indices[m+5]=j+1;
            }
            return new Mesh { name="Contact",vertices=vertices,triangles=indices };
        }
        static Mesh Crystal()
        {
            return new Mesh { name="Chip",vertices=new[]{Vector3.up,Vector3.right,Vector3.forward,
                Vector3.left,Vector3.back,Vector3.down},
                triangles=new[]{0,2,1, 0,3,2, 0,4,3, 0,1,4, 5,1,2, 5,2,3, 5,3,4, 5,4,1} };
        }
        static Mesh Emblem()
        {
            return new Mesh { name="House seal",vertices=new[]{new Vector3(-.5f,-.5f,0),new Vector3(.5f,-.5f,0),
                new Vector3(.5f,.5f,0),new Vector3(-.5f,.5f,0)},
                uv=new[]{Vector2.zero,Vector2.right,Vector2.one,Vector2.up},triangles=new[]{0,1,2,0,2,3} };
        }
    }
}
