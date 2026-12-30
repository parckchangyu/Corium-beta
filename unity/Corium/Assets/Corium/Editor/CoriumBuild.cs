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
            if(shaders==null||!shaders.isArray)throw new InvalidDataException("Unity shader list unavailable");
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
            if(!Resources.Load<Font>("Corium/NanumGothic-Bold"))throw new InvalidDataException("Campaign font not imported");
            foreach(string name in new[]{"Elites","Troops","quay","quarry","grove","core"})
                if(!Resources.Load<Texture2D>("Corium/Atlas/"+name))throw new InvalidDataException("Missing campaign atlas "+name);
            foreach(string name in new[]{"ActorTroop","ActorRim","ActorMarker","V2Field/Ground","V2Field/Surf","V2Field/Facets","V2Field/Weather","V2Field/Frontier","BattlePixels","BattleInk"}){
                var shader=Resources.Load<Shader>("Corium/"+name);
                if(!shader)throw new InvalidDataException("Missing shader resource "+name);
                if(ShaderUtil.ShaderHasError(shader)){
                    var diagnostics=ShaderUtil.GetShaderMessages(shader)
                        .Select(m=>m.file+"("+m.line+") "+m.severity+" "+m.message);
                    throw new InvalidDataException("Invalid shader "+name+"\n"+string.Join("\n",diagnostics));
                }
            }
            using(var rules=new Rules()){
                var lobby=rules.Lobby();
                if(lobby.units.Length!=80||lobby.starters.Length!=4)throw new InvalidDataException("Roster");
                for(int i=1;i<=20;i++){
                    var b=rules.Start(new BattleConfig{stage=i,faction=lobby.factions[(i-1)%4],seed=2000+i});
                    if(b.stage!=i||b.mines.Length!=3||b.workFaces.Length!=4||b.corps.Length!=7||b.actors.Length<2||b.actors[0].members.Length!=3)
                        throw new InvalidDataException("Stage "+i);
                    rules.Tick(.1);
                    if(rules.Snapshot().time<=0)throw new InvalidDataException("Clock "+i);
                }
            }
            Debug.Log("CORIUM 2.000 · Unity rules and assets validated");
        }
        [MenuItem("CORIUM/Build Web 2.000")]
        public static void BuildWeb(){
            if(!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL,BuildTarget.WebGL))
                throw new InvalidOperationException("Install Web Build Support for Unity "+Application.unityVersion);
            Prepare();
            var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
                scenes=new[]{Scene},locationPathName=Web,target=BuildTarget.WebGL,options=BuildOptions.None
            });
            if(report.summary.result!=BuildResult.Succeeded)throw new Exception(report.summary.result.ToString());
            // Explicitly copy the rules regardless of template-processing settings.
            File.Copy("Assets/WebGLTemplates/Corium/CoriumGame.js",Path.Combine(Web,"CoriumGame.js"),true);
            string page=File.ReadAllText(Path.Combine(Web,"index.html"));
            if(!page.Contains("CoriumGame.js")||!page.Contains("createUnityInstance")||page.Contains("{{{"))
                throw new InvalidDataException("CORIUM Web template was not applied");
            foreach(string pattern in new[]{"*.wasm","*.data","*.loader.js","*.framework.js"})
                if(!Directory.EnumerateFiles(Path.Combine(Web,"Build"),pattern).Any(path=>new FileInfo(path).Length>0))
                    throw new FileNotFoundException("Missing Web output "+pattern);
            foreach(string model in Directory.EnumerateFiles("Assets/StreamingAssets/Corium","*.glb")){
                string copy=Path.Combine(Web,"StreamingAssets","Corium",Path.GetFileName(model));
                if(!File.Exists(copy)||new FileInfo(copy).Length!=new FileInfo(model).Length)
                    throw new InvalidDataException("Missing or incomplete Web model "+copy);
            }
            Debug.Log("CORIUM_WEB_BUILD_OK "+Version+" Unity "+Application.unityVersion);
        }
    }
}
