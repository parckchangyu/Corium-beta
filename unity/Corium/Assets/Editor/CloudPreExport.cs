using UnityEditor;
using UnityEngine;

namespace Corium.Editor
{
    // Configured as the Unity Build Automation pre-export method.
    public static class CloudPreExport
    {
        public static void PrepareWeb()
        {
            PreparePrototype.Prepare();
            PlayerSettings.productName = "CORIUM Unity U001";
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            AssetDatabase.SaveAssets();
            Debug.Log("CORIUM_CLOUD_PREEXPORT_READY");
        }
    }
}
