using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Corium.V2.Editor
{
    public static class CoriumBuild
    {
        const string Scene="Assets/Scenes/Territos.unity";
        const string Web="Build-Web";
        const string Version="2.000";
        [InitializeOnLoadMethod]
        static void SetVersion(){
            if(PlayerSettings.bundleVersion!=Version)PlayerSettings.bundleVersion=Version;
        }
        [MenuItem("CORIUM/Prepare 2.000")]
        public static void Prepare()
        {
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Scene,true)};
            PlayerSettings.companyName="CORIUM";
            PlayerSettings.productName="CORIUM";
            PlayerSettings.bundleVersion=Version;
            PlayerSettings.defaultInterfaceOrientation=UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToLandscapeLeft=true;
            PlayerSettings.allowedAutorotateToLandscapeRight=true;
            PlayerSettings.allowedAutorotateToPortrait=false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown=false;
            PlayerSettings.defaultWebScreenWidth=1280;
            PlayerSettings.defaultWebScreenHeight=720;
            PlayerSettings.WebGL.template="PROJECT:Corium";
            PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Disabled;
            // The GLBs live in StreamingAssets, so the scene cannot provide static shader references.
            var config=AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset").FirstOrDefault();
            if(!config)throw new InvalidDataException("Unity Graphics Settings not initialized");
            var graphics=new SerializedObject(config);
            var shaders=graphics.FindProperty("m_AlwaysIncludedShaders");
            foreach(string name in new[]{"glTF/PbrMetallicRoughness","glTF/PbrSpecularGlossiness","glTF/Unlit"}){
                var shader=Shader.Find(name);
                if(!shader)throw new InvalidDataException("Missing built-in shader "+name);
                if(Enumerable.Range(0,shaders.arraySize).Any(i=>shaders.GetArrayElementAtIndex(i).objectReferenceValue==shader))continue;
                int next=shaders.arraySize;shaders.InsertArrayElementAtIndex(next);
                shaders.GetArrayElementAtIndex(next).objectReferenceValue=shader;
            }
            graphics.ApplyModifiedPropertiesWithoutUndo();
            AssetDatabase.SaveAssets();
            Validate();
        }
        [MenuItem("CORIUM/Validate campaign")]
        public static void Validate()
        {
            if(Directory.GetFiles("Assets/StreamingAssets/Corium","*.glb").Length!=168)
                throw new InvalidDataException("Incomplete model directory");
            if(!Resources.Load<Font>("Corium/NanumGothic-Bold")||!Resources.Load<Texture2D>("Corium/Atlas/Elites"))
                throw new InvalidDataException("Font or portrait atlas not imported");
            using(var rules=new Rules()){
                var lobby=rules.Lobby();
                if(lobby.units.Length!=80||lobby.starters.Length!=4)throw new InvalidDataException("Roster");
                for(int i=1;i<=20;i++){
                    var b=rules.Start(new BattleConfig{stage=i,faction=lobby.factions[(i-1)%4],seed=2000+i});
                    if(b.stage!=i||b.mines.Length!=5||b.corps.Length!=7||b.actors.Length<2||b.actors[0].members.Length!=3)
                        throw new InvalidDataException("Stage "+i);
                    rules.Tick(.1);
                    if(rules.Snapshot().time<=0)throw new InvalidDataException("Clock "+i);
                }
            }
            Debug.Log("CORIUM 2.000 · Unity rules and assets validated");
        }
        [MenuItem("CORIUM/Build Web 2.000")]
        public static void BuildWeb(){
            Prepare();
            var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
                scenes=new[]{Scene},locationPathName=Web,target=BuildTarget.WebGL,options=BuildOptions.None
            });
            if(report.summary.result!=BuildResult.Succeeded)throw new Exception(report.summary.result.ToString());
            // Explicitly copy the rules regardless of template-processing settings.
            File.Copy("Assets/WebGLTemplates/Corium/CoriumGame.js",Path.Combine(Web,"CoriumGame.js"),true);
            if(!File.Exists(Path.Combine(Web,"index.html"))||!Directory.EnumerateFiles(Path.Combine(Web,"Build"),"*.wasm").Any())
                throw new FileNotFoundException("Web output missing");
        }
    }
}
