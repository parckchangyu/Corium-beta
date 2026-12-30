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
            // Process the original sample centres even on high-DPI screens.
            Graphics.Blit(src,dst,finish);
        }
        void OnDestroy(){if(finish)Destroy(finish);}
    }
}
