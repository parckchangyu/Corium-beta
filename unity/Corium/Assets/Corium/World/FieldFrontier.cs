using System;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

namespace Corium.V2
{
    public sealed partial class Battlefield
    {
        // CORIUM_FRONTIER_1. The shared stage has one static, vertex-painted
        // shell per operation. Wind, machinery, water, lights and the hull
        // exclusion all run on that mesh. No per-frame geometry or colliders.
        Material frontier;
        bool frontierEnabled, frontierLow;
        static readonly int RimProjection = Shader.PropertyToID("_RimProjection");
        static readonly int RimSeconds = Shader.PropertyToID("_RimSeconds");
        static readonly int RimLights = Shader.PropertyToID("_RimLights");
        static readonly int DockA = Shader.PropertyToID("_DockA");
        static readonly int DockB = Shader.PropertyToID("_DockB");
        static readonly int KeelA = Shader.PropertyToID("_KeelA");
        static readonly int KeelB = Shader.PropertyToID("_KeelB");
        static readonly int[] RimBounce = {0x168e97,0xc95d2e,0x225239,0xff5314};

#if UNITY_WEBGL && !UNITY_EDITOR
        // Copy the stage's actual height samples once, after Coast/Plateau.
        // Neither actor positions nor browser input travel back into the bed.
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void CoriumPublishBed(int stage,int samples,float[] heights);
#endif

        // Explicit little endian reads permit unaligned face records on
        // phones. Positions have 12 fractional bits, motion codes 10.
        static int RimWord(byte[] b,int i) => b[i] | b[i+1]<<8;
        static int RimSigned(byte[] b,int i) => unchecked((short)RimWord(b,i));
        Mesh ReadFrontier(byte[] bytes,string name)
        {
            if(bytes.Length<12 || bytes[0]!='R' || bytes[1]!='I' || bytes[2]!='M' || bytes[3]!='2' ||
               bytes[4]!=stage || bytes[5]!=(frontierLow?1:0))
                throw new InvalidDataException("Wrong district resource: "+name);
            int shared=RimWord(bytes,6),count=RimWord(bytes,8) | RimWord(bytes,10)<<16;
            if(shared==0 || count<=0 || count>180000 || count%3!=0 ||
               bytes.Length!=12+shared*6+count/3*17)
                throw new InvalidDataException("Incomplete district: "+name);
            var table=new Vector3[shared];
            int at=12;
            for(int i=0;i<shared;i++,at+=6)
                table[i]=new Vector3(RimSigned(bytes,at),RimSigned(bytes,at+2),RimSigned(bytes,at+4))*(1f/4096f);

            var vertices=new Vector3[count];
            var colors=new Color32[count];
            var motions=new Vector2[count];
            var indices=new int[count];
            for(int i=0;i<count;i+=3)
            {
                var tag=new Vector2(RimSigned(bytes,at)*(1f/1024f),0);
                at+=2;
                for(int j=i;j<i+3;j++,at+=5)
                {
                    int index=RimWord(bytes,at);
                    if(index>=shared)throw new InvalidDataException("Invalid district vertex: "+name);
                    vertices[j]=table[index];
                    colors[j]=new Color32(bytes[at+2],bytes[at+3],bytes[at+4],255);
                    motions[j]=tag;
                }
                // The baker reflects Z into Unity coordinates, as for the
                // height grid. Reverse each triangle only once at import.
                indices[i]=i;indices[i+1]=i+2;indices[i+2]=i+1;
            }
            var result=new Mesh {name=name};
            if(count>65535)result.indexFormat=IndexFormat.UInt32;
            result.vertices=vertices;
            result.colors32=colors;
            result.uv=motions;
            result.triangles=indices;
            var envelope=result.bounds;
            envelope.Expand(3f);
            result.bounds=envelope;
            result.UploadMeshData(true);
            return result;
        }

        void DrawFrontier()
        {
            if(!frontier)
            {
                frontier=Surface("Frontier");
                const string tile="FrontierStone";
                var raw=Resources.Load<TextAsset>(Assets+tile);
                if(!raw)throw new InvalidDataException("Missing district mineral tile");
                var texture=new Texture2D(256,256,TextureFormat.R8,true,true) {
                    name=tile,wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Point
                };
                owned.Add(texture);
                texture.SetPixelData(raw.bytes,0);
                texture.Apply(true,true);
                Resources.UnloadAsset(raw);
                frontier.SetTexture("_Mineral",texture);
                ground.SetTexture("_Mineral",texture);
            }
            string key="Frontier"+stage.ToString("D2")+(frontierLow?"Low":"");
            var asset=Resources.Load<TextAsset>(Assets+key);
            if(!asset)throw new InvalidDataException("Missing district: "+key);
            Mesh mesh;
            try { mesh=ReadFrontier(asset.bytes,key); }
            finally { Resources.UnloadAsset(asset); }
            frontier.SetFloat("_District",region);
            frontier.SetVector("_RimBounce",Ink(RimBounce[region]));
            Draw("District headlands and waterfalls",mesh,frontier,land);
#if UNITY_WEBGL && !UNITY_EDITOR
            CoriumPublishBed(stage,Samples,bed);
#endif
        }

        // The four hull extents are the gameplay GLB bounds after the
        // longitudinal scaling in Actors.PrepareModel. Origin at keel.
        static Vector3 RimHull(string faction)
        {
            switch(faction)
            {
                case "union": return new Vector3(1.732f,1.242f,3.05f);
                case "black_comet": return new Vector3(1.387f,1.793f,3.096f);
                case "astra": return new Vector3(1.129f,1.049f,3.02f);
                default: return new Vector3(2.096f,.718f,3.18f);
            }
        }
        void SetDock(House house,StagePose pose,Vector2 projection,int dock,int keel)
        {
            if(house==null)
            {
                frontier.SetVector(dock,new Vector4(100,100,1,1));
                frontier.SetVector(keel,new Vector4(1,0,0,0));
                return;
            }
            // Mirror Actors.PoseCarrier and the optional FollowStage pose.
            // The animated origin, including transit, replaces the berth.
            float x=(pose?.x??house.x)-Mid,z=(pose?.y??house.y)-Mid;
            float yaw=pose?.yaw??(90f+Mathf.Atan2(x,z)*Mathf.Rad2Deg);
            float altitude=(pose?.lift??.35f)+Height(x,-z);
            Vector3 size=RimHull(house.faction);
            var rotation=Quaternion.Euler(0,180f-yaw,0)*Quaternion.Euler(pose?.pitch??0f,0,-(pose?.roll??0f));
            Vector2 axis=new Vector2(Mathf.Sin(yaw*Mathf.Deg2Rad),Mathf.Cos(yaw*Mathf.Deg2Rad));
            Vector2 across=new Vector2(-axis.y,axis.x);
            var lo=new Vector2(float.MaxValue,float.MaxValue);
            var hi=-lo;
            for(int j=0;j<8;j++)
            {
                Vector3 corner=rotation*new Vector3((j&1)==0?-.5f*size.x:.5f*size.x,
                    (j&2)==0?0:size.y,(j&4)==0?-.5f*size.z:.5f*size.z);
                var p=new Vector2(x+corner.x,z-corner.z)-projection*(altitude+corner.y);
                var uv=new Vector2(Vector2.Dot(p,axis),Vector2.Dot(p,across));
                lo=Vector2.Min(lo,uv);hi=Vector2.Max(hi,uv);
            }
            var mid=.5f*(lo+hi);
            var centre=axis*mid.x+across*mid.y;
            var radius=.5f*(hi-lo);
            frontier.SetVector(dock,new Vector4(centre.x,centre.y,radius.x+.033f,radius.y+.033f));
            frontier.SetVector(keel,new Vector4(axis.x,axis.y,0,0));
        }

        void StepFrontier(BattleFrame frame)
        {
            // Orthographic forward is invariant under camera pan and zoom.
            // Convert world +Z north to board +Z south for the clip datum.
            Vector3 dir=Camera.transform.forward;
            Vector2 projection=new Vector2(dir.x/dir.y,-dir.z/dir.y);
            frontier.SetVector(RimProjection,new Vector4(projection.x,projection.y,0,0));
            var view=frame.camera;
            bool still=frontierLow || view?.reduced==true;
            frontier.SetFloat(RimSeconds,still?0:(view?.air??frame.time));
            ground.SetFloat(RimSeconds,still?0:(view?.air??frame.time));
            frontier.SetFloat(RimLights,still?0:1);
            StagePose first=null,second=null;
            if(view?.poses!=null)foreach(var p in view.poses)
            {
                if(p==null || p.member!=-2)continue;
                if(p.side==0)first=p;
                if(p.side==1)second=p;
            }
            var houses=frame.houses;
            SetDock(houses!=null&&houses.Length>0?houses[0]:null,first,projection,DockA,KeelA);
            SetDock(houses!=null&&houses.Length>1?houses[1]:null,second,projection,DockB,KeelB);
        }
    }
}
