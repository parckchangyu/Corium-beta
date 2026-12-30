using System.Collections.Generic;
using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Actors
    {
        // The stage owns only the timing. These are solid fittings attached to
        // the same 3D root as the dressed character, so the depth test works
        // from either side of the field. No copies of a unit's skin or rig.
        readonly Dictionary<string,Mesh> arrivalHulls=new Dictionary<string,Mesh>();
        Material arrivalPaint;

        static StagePose ArrivalPose(StageView camera,Combatant u)
        {
            if(camera?.poses!=null)foreach(var p in camera.poses)
                if(p!=null && p.member==-1 && p.side==u.side && p.serial==u.serial &&
                    p.id==u.id && p.ingress!=0)return p;
            return null;
        }

        void PresentCraft(View v,StagePose p)
        {
            bool show=p!=null && p.shellRelease<1;
            if(!v.ready && v.flag.gameObject.activeSelf==show)v.flag.gameObject.SetActive(!show);
            if(!show){
                if(v.port && v.port.gameObject.activeSelf){
                    v.port.gameObject.SetActive(false);
                    v.starboard.gameObject.SetActive(false);
                }
                return;
            }
            if(!v.port){
                if(!arrivalPaint)arrivalPaint=Keep(new Material(Required("V2Field/Facets")));
                if(!arrivalHulls.TryGetValue(v.faction,out var hull)){
                    hull=Keep(new HullBuilder().Build(v.faction));
                    arrivalHulls.Add(v.faction,hull);
                }
                v.port=Marker(v.root,"Port",hull,arrivalPaint);
                v.starboard=Marker(v.root,"Starboard",hull,arrivalPaint);
            }
            float k=Mathf.Clamp01(p.shellRelease);
            float opening=Smooth(k/.68f),away=Smooth((k-.32f)/.68f);
            float x,y,z,roll,pitch;
            switch(v.faction){
                case "union": // Crane nacelles uncouple and recover upwards.
                    x=.13f+.32f*opening;y=.85f+.76f*away;z=-.08f-.45f*away;
                    roll=18f*opening;pitch=-25f*away;
                    break;
                case "black_comet": // Two disposable boosters detach aft.
                    x=.28f+.34f*opening;y=.45f+.08f*opening+.35f*away;z=-.10f-.58f*away;
                    roll=-36f*opening;pitch=-31f*away;
                    break;
                case "astra": // The seed leaves open at ground level, then root.
                    x=.13f+.21f*opening;y=.04f-.17f*away;z=.03f;
                    roll=-67f*opening;pitch=13f*opening;
                    break;
                default: // Hydraulic armour halves split on touchdown.
                    x=.155f+.31f*opening;y=.40f-.14f*opening-.25f*away;z=-.10f*away;
                    roll=-34f*opening;pitch=-18f*away;
                    break;
            }
            float size=1-Smooth((k-.48f)/.52f);
            for(int i=0;i<2;i++){
                float side=i==0?-1:1;
                var piece=i==0?v.port:v.starboard;
                if(!piece.gameObject.activeSelf)piece.gameObject.SetActive(true);
                piece.localPosition=new Vector3(side*x,y,z);
                piece.localScale=new Vector3(side*size,size,size);
                piece.localRotation=Quaternion.Euler(pitch,0,side*roll+p.roll);
            }
        }

        // A half-hull is a set of tapered, bevelled sections with a separate
        // illuminated inlay. Build each faction once, then share the result
        // between both sides of a craft and all subsequent deployments.
        sealed class HullBuilder
        {
            readonly List<Vector3> vertices=new List<Vector3>();
            readonly List<Color32> colors=new List<Color32>();
            readonly List<Vector2> light=new List<Vector2>();
            readonly List<int> triangles=new List<int>();
            void Face(Vector3 a,Vector3 b,Vector3 c,Vector3 d,int paint,float flux)
            {
                int index=vertices.Count;
                vertices.Add(a);vertices.Add(b);vertices.Add(c);vertices.Add(d);
                var color=new Color32((byte)(paint>>16),(byte)(paint>>8),(byte)paint,255);
                for(int i=0;i<4;i++){colors.Add(color);light.Add(new Vector2(flux,0));}
                triangles.Add(index);triangles.Add(index+1);triangles.Add(index+2);
                triangles.Add(index);triangles.Add(index+2);triangles.Add(index+3);
            }
            // The two stations are defined along the rake of each component.
            // Radii are in hundredths of a tile, like the station positions.
            void Strut(int paint,int x,int y,int z,int ex,int ey,int ez,
                int baseWidth,int baseDepth,int tipWidth,int tipDepth,float flux=0)
            {
                var a=new Vector3(x,y,z)*.01f;
                var b=new Vector3(ex,ey,ez)*.01f;
                var dir=(b-a).normalized;
                var axis=Mathf.Abs(dir.x)>.88f?Vector3.up:Vector3.right;
                var depth=Vector3.Cross(dir,axis).normalized;
                var wide=Vector3.Cross(depth,dir);
                var bottom=new Vector3[8];var top=new Vector3[8];
                for(int j=0;j<8;j++){
                    float t=(j+.5f)*Mathf.PI*.25f;
                    var h=wide*(.01082f*Mathf.Cos(t));var d=depth*(.01082f*Mathf.Sin(t));
                    bottom[j]=a+h*baseWidth+d*baseDepth;
                    top[j]=b+h*tipWidth+d*tipDepth;
                }
                for(int j=0;j<8;j++){
                    int n=(j+1)%8;
                    Face(bottom[j],bottom[n],top[n],top[j],paint,flux);
                }
                for(int j=1;j<7;j+=2){
                    Face(top[0],top[j],top[j+1],top[j+2],paint,flux);
                    Face(bottom[0],bottom[j+2],bottom[j+1],bottom[j],paint,flux);
                }
            }

            public Mesh Build(string house)
            {
                const int iron=0x182539,steel=0x59687a,bone=0xe6eeef,brass=0xe6aa53;
                switch(house){
                    case "union":
                        // Swept stabilisers, split canopy, two suspended drive pods.
                        Strut(iron,-11,0,3,12,0,-5,8,9,11,12);
                        Strut(bone,-9,7,1,37,8,-18,4,13,2,6);
                        Strut(0x2d6b99,26,6,-14,39,14,-23,3,7,2,4);
                        Strut(steel,13,0,-26,13,0,24,10,9,6,6);
                        Strut(bone,13,2,-20,13,2,13,11,10,9,7);
                        Strut(0x205387,-5,7,-6,-5,5,18,8,7,5,4);
                        Strut(0xa0ffff,13,0,23,13,0,27,6,4,5,3,.85f);
                        Strut(iron,13,-4,-8,13,-16,-8,8,7,7,7);
                        Strut(0x6ce6fc,13,-15,-8,13,-20,-8,7,7,4,4,1);
                        break;
                    case "black_comet":
                        // Raked fins, brass collars and ceramic exhaust bells.
                        Strut(iron,0,-24,0,0,24,-8,7,7,9,9);
                        Strut(0xae3530,0,-11,-2,0,17,-7,9,9,11,11);
                        Strut(brass,0,14,-6,0,19,-7,12,12,11,11);
                        Strut(0xd54934,0,19,-7,0,32,-10,10,10,3,4);
                        Strut(0x7e2023,6,6,-5,19,-14,-13,4,7,2,4);
                        Strut(brass,0,-16,-1,0,-12,-2,9,9,10,10);
                        Strut(steel,0,-18,-1,0,-26,0,7,7,10,10);
                        Strut(0xffaf45,0,-25,0,0,-30,0,9,9,6,6,1);
                        break;
                    case "astra":
                        // A centre vein, curved outer petal and two lower sepals.
                        Strut(0x19574e,0,0,0,16,44,0,9,13,7,21);
                        Strut(0x309f87,16,44,0,-4,90,-3,7,21,1,3);
                        Strut(0x7fffc8,8,4,0,23,44,0,2,3,2,3,.62f);
                        Strut(0x7fffc8,23,44,0,-4,90,-3,2,3,1,1,.62f);
                        for(int s=-1;s<=1;s+=2){
                            Strut(0x286c69,0,4,0,7,29,s*23,10,6,13,6);
                            Strut(0x7ad8a7,7,29,s*23,-2,61,s*21,13,6,2,1);
                        }
                        break;
                    default:
                        // Riveted cheek guards and crown vanes on a dark shell.
                        Strut(iron,0,-33,0,3,28,0,13,21,15,24);
                        Strut(0x95491c,5,-29,0,9,16,0,10,22,12,26);
                        Strut(brass,5,10,0,3,25,0,17,27,16,25);
                        Strut(0xffcc69,3,25,0,-4,38,0,16,25,8,16);
                        Strut(steel,3,-38,0,2,-28,0,10,18,14,24);
                        Strut(0xffd57a,18,-18,0,21,18,0,3,5,3,8,.36f);
                        for(int s=-1;s<=1;s+=2)
                            Strut(0xb6a1ff,-5,-10,s*22,-3,16,s*26,3,3,4,3,1);
                        break;
                }
                var mesh=new Mesh{name="Arrival / "+house};
                mesh.SetVertices(vertices);mesh.SetColors(colors);mesh.SetUVs(0,light);
                mesh.SetTriangles(triangles,0);mesh.RecalculateNormals();mesh.RecalculateBounds();
                return mesh;
            }
        }
    }
}
