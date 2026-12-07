using System;
using System.IO;
using System.Reflection;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
namespace Corium.Editor
{
    public static class PreparePrototype
    {
        const string Folder="Assets/Corium/Generated";
        const string Scene=Folder+"/CoastalU001.unity";
        [MenuItem("CORIUM/Prepare U001 Scene")]
        public static void Prepare()
        {
            Directory.CreateDirectory(Folder);AssetDatabase.Refresh();
            string r="Corium/Generated/";
            if(!Resources.Load<TextAsset>(r+"stage1")||!Resources.Load<TextAsset>(r+"coastal")||!Resources.Load<Texture2D>(r+"painted-floor"))
                throw new InvalidOperationException("Import verified generated art and baseline bundle first. See unity/Corium/README.md.");
            var pipeline=AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(Folder+"/CoriumURP.asset");
            if(!pipeline)
            {
                var renderer=ScriptableObject.CreateInstance<UniversalRendererData>();
                AssetDatabase.CreateAsset(renderer,Folder+"/CoriumRenderer.asset");
                // Unity exposes this creation helper in URP; fail explicitly
                // if pinned package API differs, rather than building pink.
                var factory=typeof(UniversalRenderPipelineAsset).GetMethod("Create",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Static,null,new[]{typeof(ScriptableRendererData)},null);
                if(factory==null)throw new InvalidOperationException("URP 17.3 creation API unavailable; use official URP renderer asset menu.");
                pipeline=(UniversalRenderPipelineAsset)factory.Invoke(null,new object[]{renderer});
                AssetDatabase.CreateAsset(pipeline,Folder+"/CoriumURP.asset");
            }
            GraphicsSettings.defaultRenderPipeline=pipeline;QualitySettings.renderPipeline=pipeline;
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            var o=new GameObject("CORIUM Coastal U001");var proto=o.AddComponent<CoastalPrototype>();
            proto.terrainShader=Shader.Find("Universal Render Pipeline/Lit");proto.overlayShader=Shader.Find("CORIUM/PlanarGridOverlay");
            if(!proto.terrainShader||!proto.overlayShader)throw new InvalidOperationException("Shader import failed");
            EditorSceneManager.MarkSceneDirty(scene);if(!EditorSceneManager.SaveScene(scene,Scene))throw new InvalidOperationException("Could not save scene");
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Scene,true)};AssetDatabase.SaveAssets();
            Debug.Log("Prepared U001 native map scene. This is not full battle migration.");
        }
        // Only run with a legitimately activated Unity Editor and Web module.
        // Nothing in this method publishes or touches the existing website.
        public static void BuildWeb()
        {
            Prepare();
            PlayerSettings.productName="CORIUM Unity U001";
            PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Disabled;
            var result=BuildPipeline.BuildPlayer(new BuildPlayerOptions{scenes=new[]{Scene},target=BuildTarget.WebGL,locationPathName="Build-U001-Web",options=BuildOptions.Development});
            if(result.summary.result!=BuildResult.Succeeded)throw new InvalidOperationException("Web build failed: "+result.summary.result);
        }
    }
}
