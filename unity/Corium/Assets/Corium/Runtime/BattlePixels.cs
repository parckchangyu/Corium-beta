using UnityEngine;

namespace Corium.V2
{
    // Retain native depth and stencil for elite occlusion and terrain picking.
    // The screen-space HUD is drawn *after* the battlefield composite.
    [RequireComponent(typeof(Camera))]
    public sealed class BattlePixels : MonoBehaviour
    {
        Material finish;
        void Awake(){
            var shader=Resources.Load<Shader>("Corium/BattlePixels");
            if(shader&&shader.isSupported)finish=new Material(shader);
        }
        void OnRenderImage(RenderTexture src,RenderTexture dst){
            if(!finish){Graphics.Blit(src,dst);return;}
            // Never make a miniature smaller than ~17 body pixels on a phone.
            // Work in whole source pixels so all taps stay on the same grid.
            int step=Mathf.Clamp(Mathf.FloorToInt(src.height/460f),1,4);
            finish.SetFloat("_Pitch",step);
            Graphics.Blit(src,dst,finish);
        }
        void OnDestroy(){if(finish)Destroy(finish);}
    }
}
