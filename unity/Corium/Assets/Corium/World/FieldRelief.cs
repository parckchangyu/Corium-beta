using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

namespace Corium.V2
{
    public sealed partial class Battlefield
    {
        const float Scale = Size/8f;

        // Raw, linear data maps avoid import-time colour correction of the
        // shoreline signed distance. No readable copy is kept on the GPU side.
        Texture2D DataMap(string key, int span, TextureWrapMode mode)
        {
            var map = new Texture2D(span,span,TextureFormat.R8,false,true) {
                wrapMode = mode, filterMode = FilterMode.Bilinear, name = key
            };
            owned.Add(map);
            map.LoadRawTextureData(Resources.Load<TextAsset>(Assets+key).bytes);
            map.Apply(false,true);
            return map;
        }

        void Coast()
        {
            // Preserve every authored triangle, including the individual
            // reeds, shells and intertidal outcrops. Collapse 56 material
            // batches to a painted floor and a single vertex-coloured rim.
            const string path="Corium/Generated/";
            ground.SetTexture("_MainTex",Resources.Load<Texture2D>(path+"painted-floor"));
            var coast=Resources.Load<TextAsset>(path+"coastal");
            if(!coast)throw new InvalidDataException("Missing CORIUM coastal geometry");
            var shore=new Geometry();
            var sand=new Geometry();
            using(var r=new BinaryReader(new MemoryStream(coast.bytes),Encoding.UTF8))
            {
                if(Encoding.ASCII.GetString(r.ReadBytes(8))!="CORIUM3D" || r.ReadInt32()!=1)
                    throw new InvalidDataException("Unknown CORIUM coastal geometry");
                int groups=r.ReadInt32();
                for(int j=0;j<groups;j++)
                {
                    int bytes=r.ReadInt32();
                    if(bytes<1||bytes>4096)throw new InvalidDataException("Coastal material");
                    string label=Encoding.UTF8.GetString(r.ReadBytes(bytes));
                    bool blades=label.Contains("grass") || label.Contains("leaf") || label.Contains("straw");
                    bool crown=label.StartsWith("V010 pine",StringComparison.Ordinal);
                    var color=new Color(r.ReadSingle(),r.ReadSingle(),r.ReadSingle()).gamma;
                    bool floor=r.ReadByte()==1;
                    var target=floor?sand:shore;
                    int count=r.ReadInt32(),indices=r.ReadInt32(),start=target.positions.Count;
                    if(count<3||count>60000||indices!=count||indices%3!=0)
                        throw new InvalidDataException("Coastal mesh");
                    for(int k=0;k<count;k++)
                    {
                        float x=r.ReadSingle(),h=r.ReadSingle(),z=r.ReadSingle();
                        var pos=new Vector3(x*Scale,h,-z*Scale);
                        var normal=new Vector3(r.ReadSingle(),r.ReadSingle()*Scale,-r.ReadSingle()).normalized;
                        var uv=new Vector2(r.ReadSingle(),r.ReadSingle());
                        if(floor)
                        {
                            int col=Mathf.RoundToInt((x+4)*12);
                            int row=Mathf.RoundToInt((z+4)*12);
                            bed[row*Samples+col]=h;
                        }
                        // World-space weights keep shared edges of the authored
                        // grass and pine geometry connected throughout a gust.
                        float sway=crown?.31f*Mathf.SmoothStep(0,1,(h-.19f)/.83f)
                            :blades?.14f*Mathf.SmoothStep(0,1,(h+.59f)/.8f):0;
                        target.Add(pos,normal,floor?Color.white:color,floor?uv:new Vector2(0,sway));
                    }
                    // The native source uses +Z south. Reflect Z and reverse
                    // the winding once for Unity's +Z north world.
                    for(int k=0;k<indices;k+=3)
                    {
                        int a=r.ReadInt32(),b=r.ReadInt32(),c=r.ReadInt32();
                        target.Index(start+a,start+c,start+b);
                    }
                }
                if(r.BaseStream.Position!=r.BaseStream.Length ||
                   shore.indices.Count+sand.indices.Count!=63516*3 ||
                   sand.indices.Count!=96*96*6)
                    throw new InvalidDataException("Incomplete native island");
            }
            Draw("Coastal relief",sand.Mesh("V022 terrain"),ground,land);
            if(!frontierEnabled) Draw("Tidal rocks and headlands",shore.Mesh("V022 coast"),detail,land);
            if(!sea)
            {
                sea=Surface("Surf");
                sea.SetTexture("_Shore",DataMap("Shore",512,TextureWrapMode.Clamp));
                sea.SetTexture("_Wave",DataMap("Wave",128,TextureWrapMode.Repeat));
            }
            var water=new Mesh {name="Tidal shelf"};
            water.vertices=new[]{new Vector3(-42,-1.08f,42),new Vector3(42,-1.08f,42),
                                 new Vector3(42,-1.08f,-42),new Vector3(-42,-1.08f,-42)};
            water.triangles=new[]{0,1,2,0,2,3};
            Draw("Water",water,sea,land);
        }

        static float Relief(byte[] data,int id,int sample)
        {
            int offset=2*((id-6)*Samples*Samples+sample);
            return unchecked((short)(data[offset]|data[offset+1]<<8))/32768f;
        }

        void Plateau()
        {
            for(int j=0;j<4;j++)
            {
                string key=RegionNames[region]+"-"+j;
                var picture=Resources.Load<Texture2D>(Assets+key);
                if(!picture)throw new InvalidDataException("Missing terrain plate "+key);
                picture.wrapMode=TextureWrapMode.Mirror;
                picture.filterMode=FilterMode.Trilinear;
                views[j]=picture;
            }
            // Height grids are the original 12-subdivision regional sculptures,
            // stored as signed 16-bit cell heights. UVs use the master level
            // and world geometry the operation-specific relief.
            byte[] data=Resources.Load<TextAsset>(Assets+"Relief").bytes;
            int master=region*5+1;
            for(int k=0;k<bed.Length;k++)bed[k]=Relief(data,stage,k);
            var coords=new List<float>();
            for(int i=0;i<Samples;i++)coords.Add(i/12f-4);
            for(int i=1;i<=28;i++){float p=4+i*.125f;coords.Insert(0,-p);coords.Add(p);}
            foreach(float p in new float[]{8,9,11,14,18,24,32}){coords.Insert(0,-p);coords.Add(p);}
            int n=coords.Count,start=(n-Samples)/2;
            var field=new Geometry();
            for(int j=0;j<n;j++)for(int i=0;i<n;i++)
            {
                float u=coords[i],v=coords[j],x=Mathf.Abs(u),z=Mathf.Abs(v);
                float depth=Mathf.Max(x,z)-4;
                float y,refY;
                if(depth>0)
                {
                    float ledge=Mathf.SmoothStep(0,1,(Mathf.Min(x,z)-2.25f)/1.55f);
                    y=refY=ledge*Mathf.SmoothStep(0,1,depth/1.6f)*(.12f+.07f*Mathf.Cos(3*u+2*v))
                        +(region==1?-.98f:.23f)*Mathf.SmoothStep(0,1,(depth-1.75f)/4);
                }
                else
                {
                    int k=(j-start)*Samples+i-start;
                    y=bed[k];
                    refY=Relief(data,master,k);
                }
                field.Add(new Vector3(u*Scale,y,-v*Scale),Vector3.up,Color.white,new Vector2(refY,0));
                if(i==0||j==0)continue;
                int current=j*n+i,corner=current-n-1;
                field.Index(corner,current-n,current);
                field.Index(corner,current,current-1);
            }
            var terrain=field.Mesh("Territos relief");
            terrain.RecalculateNormals();
            Draw("Territos operations",terrain,ground,land);
        }

        sealed class Geometry
        {
            public readonly List<Vector3> positions=new List<Vector3>();
            public readonly List<int> indices=new List<int>();
            readonly List<Vector3> normals=new List<Vector3>();
            readonly List<Color32> colors=new List<Color32>();
            readonly List<Vector2> coords=new List<Vector2>();

            public void Add(Vector3 at,Vector3 normal,Color color,Vector2 uv)
            {
                positions.Add(at);normals.Add(normal);colors.Add(color);coords.Add(uv);
            }
            public void Index(int a,int b,int c){indices.Add(a);indices.Add(b);indices.Add(c);}
            public void Face(Vector3 a,Vector3 b,Vector3 c,Color shade,float light=0,float sway=0)
            {
                int k=positions.Count;
                var n=Vector3.Cross(b-a,c-a).normalized;
                var uv=new Vector2(light,0);
                Add(a,n,shade,uv);Add(b,n,shade,uv);Add(c,n,shade,new Vector2(light,sway));
                Index(k,k+1,k+2);
            }
            public Mesh Mesh(string label)
            {
                var mesh=new Mesh {name=label};
                if(positions.Count>65535)mesh.indexFormat=IndexFormat.UInt32;
                mesh.SetVertices(positions);mesh.SetNormals(normals);
                mesh.SetColors(colors);mesh.SetUVs(0,coords);
                mesh.SetTriangles(indices,0,true);
                return mesh;
            }
        }
    }
}
