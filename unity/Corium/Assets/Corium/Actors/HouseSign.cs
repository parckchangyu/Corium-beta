using UnityEngine;

namespace Corium.V2
{
    // The house seal contours from expedition.js, sampled on its 64-unit grid.
    // Even-odd fill keeps the comet's eyes and crown inset open.
    internal static class HouseSign
    {
        static readonly int[][] Union={
            new[]{4,6,32,22,60,6,60,19,32,35,4,19},new[]{4,30,32,46,60,30,60,43,32,59,4,43} };
        static readonly int[][] Comet={
            new[]{12,38,8,16,17,26,27,20,58,5,39,25,60,20,48,34,50,40,48,46,40,51,37,59,21,59,18,51,12,47,10,43},
            new[]{17,36,18,42,21,44,27,43,27,40},new[]{41,36,31,40,31,43,37,44,40,42},new[]{29,44,26,49,32,49} };
        static readonly int[][] Astra={
            new[]{30,61,22,44,9,38,4,25,17,35,24,36,20,26,9,21,5,7,13,17,20,19,18,2,24,11,26,25,32,33,38,25,40,11,46,2,44,19,51,17,59,7,55,21,44,26,40,36,47,35,60,25,55,38,42,44,34,61},
            new[]{32,37,28,42,32,52,36,42} };
        static readonly int[][] Monarch={
            new[]{4,13,18,23,32,5,46,23,60,13,54,36,32,31,10,36},
            new[]{13,41,32,37,51,41,47,49,32,59,17,49},new[]{32,41,25,48,32,54,39,48} };
        static bool Inside(int[][] paths,float x,float y)
        {
            bool fill=false;
            foreach (var p in paths)
                for (int i=0,j=p.Length-2;i<p.Length;j=i,i+=2)
                    if ((p[i+1]>y)!=(p[j+1]>y) && x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i])
                        fill=!fill;
            return fill;
        }
        public static Texture2D Create(string f)
        {
            int[][] paths=f=="union"?Union:f=="black_comet"?Comet:f=="astra"?Astra:Monarch;
            var ink=f=="union"?new Color32(89,204,233,255):f=="black_comet"?new Color32(233,126,112,255):
                f=="astra"?new Color32(164,230,157,255):new Color32(227,206,160,255);
            var data=new Color32[64*64];
            for(int y=2;y<62;y++)for(int x=2;x<62;x++)
            {
                if (y>61-Mathf.Abs(x-32)*.66f) continue;
                data[x+(63-y)*64]=Inside(paths,(x-32)*1.19f+32,(y-30)*1.16f+32) ?
                    ink : new Color32(12,24,37,244);
            }
            var image=new Texture2D(64,64,TextureFormat.RGBA32,true);
            image.name=f+" house seal";
            image.wrapMode=TextureWrapMode.Clamp;
            image.SetPixels32(data);image.Apply(true,true);
            return image;
        }
    }
}
