using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using GLTFast;
using UnityEngine;
using UnityEngine.Networking;

namespace Corium.V2
{
    // Load each referenced mesh once, instantiate independent skeletons and
    // materials, keep textures owned by glTFast until the last actor exits.
    public static class Models
    {
        sealed class Record
        {
            public GltfImport importer;
            public Task<bool> pending;
            public bool retired;
            public int users;
            public void Release()
            {
                if (retired && users == 0 && pending.IsCompleted && importer != null) {
                    importer.Dispose();
                    importer = null;
                }
            }
        }
        static readonly Dictionary<string,Record> cache = new Dictionary<string,Record>();
        static async Task<bool> Read(string key, Record record)
        {
            var url=Application.streamingAssetsPath.TrimEnd('/')+"/Corium/"+key+".glb";
            byte[] data;
#if UNITY_WEBGL && !UNITY_EDITOR || UNITY_ANDROID && !UNITY_EDITOR
            using(var request=UnityWebRequest.Get(url)){
                request.timeout=45;
                var op=request.SendWebRequest();
                while(!op.isDone) await Task.Yield();
                if(request.result!=UnityWebRequest.Result.Success)
                    throw new IOException(key+" · "+request.error);
                data=request.downloadHandler.data;
            }
#else
            data=await File.ReadAllBytesAsync(url);
#endif
            if(record.retired)return false;
            record.importer=new GltfImport();
            var settings=new ImportSettings{AnimationMethod=AnimationMethod.Legacy};
            return await record.importer.Load(data,null,settings);
        }
        public static async Task<GameObject> Spawn(string key,Transform parent)
        {
            if(string.IsNullOrEmpty(key)||key.IndexOfAny(new[]{'/','\\','.'})>=0)throw new ArgumentException("Asset key");
            if(!cache.TryGetValue(key,out var r)){
                r=new Record(); cache.Add(key,r);r.pending=Read(key,r);
            }
            r.users++;
            GameObject root=null;
            try{
                if(!await r.pending){
                    if(r.retired)return null;
                    throw new InvalidDataException(key);
                }
                if(!parent||r.retired)return null;
                root=new GameObject(key);root.SetActive(false);
                root.transform.SetParent(parent,false);
                if(!await r.importer.InstantiateMainSceneAsync(root.transform))
                    throw new InvalidDataException("Instantiate "+key);
                if(!root||!parent||r.retired){if(root)UnityEngine.Object.Destroy(root);return null;}
                foreach(var renderer in root.GetComponentsInChildren<Renderer>(true)){
                    var shared=renderer.sharedMaterials;
                    for(int i=0;i<shared.Length;i++)if(shared[i])shared[i]=new Material(shared[i]);
                    renderer.sharedMaterials=shared;
                }
                // Actors.PrepareModel publishes the hierarchy after fitting
                // bounds, applying paint, and binding the animation rig.
                return root;
            }catch{
                if(root)UnityEngine.Object.Destroy(root);
                if(cache.TryGetValue(key,out var prior)&&prior==r){cache.Remove(key);r.retired=true;}
                throw;
            }finally{r.users--;r.Release();}
        }
        public static void Clear()
        {
            foreach(var r in cache.Values){r.retired=true;r.Release();}
            cache.Clear();
        }
    }
}
