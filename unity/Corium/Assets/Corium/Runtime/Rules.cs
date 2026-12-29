using System;
using UnityEngine;
#if UNITY_WEBGL && !UNITY_EDITOR
using System.Runtime.InteropServices;
#else
using Jint;
using Jint.Native;
#endif

namespace Corium.V2
{
    // The packaged rule source is immutable; clients pass commands as JSON,
    // never interpolated expressions. Both hosts execute the identical file.
    public sealed class Rules : IDisposable
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern string CoriumRead(int op,string input);
        [DllImport("__Internal")] static extern int CoriumOrder(string json);
        [DllImport("__Internal")] static extern void CoriumTick(double dt);
        string Call(int op,string argument="") => CoriumRead(op,argument);
        public bool Order(string json)=>CoriumOrder(json)!=0;
        public void Tick(double dt)=>CoriumTick(dt);
        public void Dispose(){}
#else
        readonly Engine engine;
        readonly JsValue[] methods;
        public Rules(){
            var source=Resources.Load<TextAsset>("Corium/Rules");
            if(!source)throw new InvalidOperationException("Missing packaged rules");
            engine=new Engine(x=>x.LimitRecursion(300));
            engine.Execute(source.text);
            var api=engine.GetValue("CoriumGame").AsObject();
            methods=new[]{api.Get("Lobby"),api.Get("Start"),api.Get("Snapshot"),api.Get("Preview"),api.Get("Order"),api.Get("Tick")};
        }
        string Call(int op,string argument="") => engine.Invoke(methods[op],argument).AsString();
        public bool Order(string json)=>engine.Invoke(methods[4],json).AsBoolean();
        public void Tick(double dt)=>engine.Invoke(methods[5],dt);
        public void Dispose()=>engine.Dispose();
#endif
        public LobbyFrame Lobby()=>JsonUtility.FromJson<LobbyFrame>(Call(0));
        public BattleFrame Start(BattleConfig data)=>JsonUtility.FromJson<BattleFrame>(Call(1,JsonUtility.ToJson(data)));
        public PlanCells Preview(string id)=>JsonUtility.FromJson<PlanCells>(Call(3,id));
        public BattleFrame Snapshot()=>JsonUtility.FromJson<BattleFrame>(Call(2));
    }
}
