using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.Rendering;

namespace Corium.V2
{
    [Serializable] public class OrderData
    {
        public string type,id,action,role,key;
        public int x=-1,y=-1,index=-1,round;
        public bool on;
    }

    public sealed partial class CoriumClient : MonoBehaviour
    {
        const string Prefix="corium.unity.2000.";
        readonly Dictionary<string,RosterEntry> roster=new Dictionary<string,RosterEntry>();
        readonly List<string> deck=new List<string>();
        static readonly string[] Teams={"union","black_comet","astra","monarch"};
        static readonly string[] Names={"연합군","블랙코멧","아스트라","모나크"};
        static readonly string[] Zones={"해안 부두","채석장","수맥림","행성핵"};
        static readonly string[] Plates={"quay","quarry","grove","core"};
        static readonly string[] Tiers={"","소형","중형","대형"};
        static readonly string[] Tabs={"채굴","생산","업그레이드","이동"};
        static readonly Color[] Keys={C(0x59cce9),C(0xe97e70),C(0xa4e69d),C(0xe3cea0)};
        static Color C(int rgb,float a=1)=>new Color((rgb>>16)/255f,((rgb>>8)&255)/255f,(rgb&255)/255f,a);
        static readonly Color Ink=C(0x091622),Panel=C(0x0f2234,.96f),Edge=C(0x395164),Light=C(0xeaf4ff),
            Muted=C(0x9cb5c9),Gold=C(0xffd497),Ore=C(0xe5b7ff);
        Color Key=>Keys[house];
        int house,stage=1,role,tab;
        string selected="",pending="",inspect="",message="",error="";
        float messageUntil;
        Rules game;
        LobbyFrame lobby;
        BattleFrame frame;
        Actors actors;
        Battlefield field;
        FieldAudio sounds;
        BattleEffects effects;
        GameObject arena;
        Camera menu;
        bool stats,editing,paused,dock,enemyDock,finished,confirmExit,dragging,press;
        Vector2 origin,last;
        Rect area;
        float scale,w,h;
        float DockHeight=>Mathf.Min(h*.5f,265);
        bool Portrait=>Screen.height>Screen.width;
        bool Active=>frame!=null&&frame.winner<0&&!paused&&!Portrait&&error=="";
        int Zone=>(stage-1)/5;
        Texture2D backdrop;
        Font font;
        bool muted;
        bool online=false, sharedStage=false;
        string awaitingDeployment="";
        float deploymentDeadline;
        string SquadCaptain=>online?frame.captain:deck[0];
        Atlas elites,troopers;
        string Team=>Teams[house];
        Combatant Selected=>frame==null||selected==""?null:Array.Find(frame.actors,a=>a.id==selected&&a.side==0&&a.motion!="retreat"&&a.hp>0);
#if UNITY_WEBGL && !UNITY_EDITOR
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern void CoriumMenuReady();
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern int CoriumIsOnline();
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern int CoriumIsStage();
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern void CoriumStageFailed();
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern void CoriumOpenPortal(int friends);
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern int CoriumRequestSurrender();
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern void CoriumRendered(int battle,int loaded,int expected);
        int lastView=-1,lastLoaded=-1,lastExpected=-1;
        void ReportRepaint(){
            if(Event.current.type!=EventType.Repaint)return;
            int view=frame==null?0:1;
            int loaded=actors?actors.LoadedCount:0, expected=actors?actors.VisibleCount:0;
            if(view==lastView&&loaded==lastLoaded&&expected==lastExpected)return;
            CoriumRendered(view,loaded,expected);
            lastView=view;lastLoaded=loaded;lastExpected=expected;
        }
#endif
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Run(){
            if(UnityEngine.Object.FindAnyObjectByType<CoriumClient>()==null)
                new GameObject("CORIUM 2.000").AddComponent<CoriumClient>();
        }
        void Awake(){
            try{
#if UNITY_WEBGL && !UNITY_EDITOR
                // The host sets this only after the first authenticated seat view.
                // A room URL on its own must never create an online battle.
                sharedStage=CoriumIsStage()!=0;
                online=sharedStage||CoriumIsOnline()!=0;
                if(sharedStage)WebGLInput.captureAllKeyboardInput=false;
#endif
                Application.targetFrameRate=60;
                Screen.orientation=ScreenOrientation.LandscapeLeft;
                font=Resources.Load<Font>("Corium/NanumGothic-Bold");
                menu=gameObject.AddComponent<Camera>();
                menu.clearFlags=CameraClearFlags.SolidColor;menu.backgroundColor=Ink;menu.cullingMask=0;
                if(!UnityEngine.Object.FindAnyObjectByType<AudioListener>())gameObject.AddComponent<AudioListener>();
                sounds=gameObject.AddComponent<FieldAudio>();
                muted=sharedStage||PlayerPrefs.GetInt(Prefix+"mute")==1;sounds.enabled=!muted;
                game=new Rules();lobby=game.Lobby();
                if(lobby.units.Length!=80||lobby.starters.Length!=4)throw new Exception("Elite roster");
                foreach(var u in lobby.units)roster.Add(u.id,u);
                elites=new Atlas("Elites");troopers=new Atlas("Troops");
                if(!font)throw new InvalidOperationException("Missing interface font");
                if(online){
                    // No campaign import, starter selection, save or local fallback here.
                    frame=game.Start(new BattleConfig());
                    if(frame==null||frame.houses==null||frame.houses.Length!=2||
                       frame.stage<1||frame.stage>20||frame.houses[0]==null)
                        throw new InvalidOperationException("친선전 정보를 확인할 수 없습니다");
                    house=Array.IndexOf(Teams,frame.houses[0].faction);
                    if(house<0)throw new InvalidOperationException("친선전 세력 정보가 없습니다");
                    stage=frame.stage;
                    OpenField();
                }else{
                    TryImportLegacy();
                    ChooseFaction(Mathf.Clamp(PlayerPrefs.GetInt(Prefix+"team"),0,3));
                    ChooseStage(Mathf.Clamp(PlayerPrefs.GetInt(Prefix+"stage",1),1,20));
                    if(!backdrop||deck.Count!=5||deck.Any(id=>!roster.ContainsKey(id)))
                        throw new InvalidOperationException("Missing menu resources or invalid campaign roster");
                }
#if UNITY_WEBGL && !UNITY_EDITOR
                CoriumMenuReady();
#endif
            }catch(Exception e){Fail(e);}
        }
        void Fail(Exception e){
            error=e.Message;Debug.LogException(e);
#if UNITY_WEBGL && !UNITY_EDITOR
            if(sharedStage)CoriumStageFailed();
#endif
        }
        // The account owns input, clock, selection, pause, save, rewards and audio.
        // A projected web field has no independent orders or second game loop.
        void PaintField(){
            if(sharedStage){
                var v=frame.camera;
                if(v==null||v.width<=0||v.height<=0)throw new InvalidOperationException("Stage projection missing");
                if(frame.matchMode=="dossier"){
                    ShowDossier(v);
                    return;
                }
                selected=v.selected??"";
                field.StageCamera(v.turn,v.x,v.y,v.width,v.height,frame.boardSize);
            }
            field.Show(frame);
            if(!sharedStage)Preview();
            actors.Show(frame,field,selected);
            if(sharedStage)actors.FollowStage(frame,field);
        }
        // A dossier is a standalone, read-only WebGL player. Do not build
        // a terrain, a carrier or a tactical selection underneath the model.
        void ShowDossier(StageView v){
            v.air=v.reduced?0:Time.unscaledTime;
            var lens=field.Camera;
            lens.aspect=v.width/v.height;
            lens.orthographicSize=Mathf.Max(.56f,v.height*.5f);
            lens.backgroundColor=new Color(.037f,.079f,.111f);
            var pivot=new Vector3(0,.421f,0);
            var ray=Quaternion.Euler(0,v.turn*Mathf.Rad2Deg,0)*new Vector3(0,.208f,-.978f);
            lens.transform.SetPositionAndRotation(pivot+ray*8f,Quaternion.LookRotation(-ray,Vector3.up));
            if(RenderSettings.sun){
                RenderSettings.sun.transform.rotation=Quaternion.Euler(42f,34f,0f);
                RenderSettings.sun.color=new Color(1,.94f,.84f);
                RenderSettings.sun.intensity=1.12f;
            }
            RenderSettings.ambientSkyColor=new Color(.62f,.76f,.89f);
            RenderSettings.ambientEquatorColor=new Color(.38f,.42f,.51f);
            RenderSettings.ambientGroundColor=new Color(.2f,.18f,.22f);
            frame.houses=Array.Empty<House>();
            actors.Show(frame,field,"");
            actors.FollowStage(frame,field);
        }
        void ChooseStage(int n){
            if(online)return;
            stage=n;backdrop=Resources.Load<Texture2D>("Corium/Atlas/"+Plates[Zone]);
            PlayerPrefs.SetInt(Prefix+"stage",n);
        }
        void ChooseFaction(int n){
            if(online)return;
            house=n;deck.Clear();inspect="";
            string saved=PlayerPrefs.GetString(Prefix+Team,"");
            foreach(var id in saved.Split(','))if(roster.TryGetValue(id,out var e)&&e.faction==Team&&!deck.Contains(id))deck.Add(id);
            if(deck.Count!=5){deck.Clear();deck.AddRange(Array.Find(lobby.starters,s=>s.faction==Team).ids);}
            PlayerPrefs.SetInt(Prefix+"team",n);
        }
        void Save(){if(online)return;if(deck.Count==5)PlayerPrefs.SetString(Prefix+Team,string.Join(",",deck));PlayerPrefs.Save();}
        void Alert(string s){message=s;messageUntil=Time.realtimeSinceStartup+2;}
        void Enter(bool train=false){
            if(online)return;
            try{
                if(deck.Count!=5){Alert("엘리트 5기를 편성하세요");return;}
                Save();Cleanup();practice=train;lesson=0;
                frame=game.Start(new BattleConfig{stage=stage,seed=UnityEngine.Random.Range(1,int.MaxValue),
                    faction=Team,squad=deck.ToArray()});
                OpenField();
            }catch(Exception e){Fail(e);}
        }
        void OpenField(){
            menu.enabled=false;stats=editing=finished=paused=dock=enemyDock=confirmExit=press=false;
            pending=selected=message="";tab=role=0;
            previousPlan=null;arena=new GameObject("테리토스 "+stage);
            field=arena.AddComponent<Battlefield>();actors=arena.AddComponent<Actors>();
            PaintField();
            if(sharedStage&&frame.matchMode=="dossier")return;
            field.Camera.gameObject.AddComponent<BattlePixels>();
            effects=arena.AddComponent<BattleEffects>();
            effects.Init(field,actors,sounds);
            if(!sharedStage)sounds.Begin(Zone);
            effects.Present(frame);
        }
        void Cleanup(){
            if(sounds)sounds.ResetEvents();if(arena){arena.SetActive(false);Destroy(arena);}
            Models.Clear();frame=null;arena=null;field=null;actors=null;effects=null;
            if(menu)menu.enabled=true;
        }
        void OnDestroy(){Cleanup();game?.Dispose();}
        void OnApplicationPause(bool value){
            press=false;
            if(online){
                paused=confirmExit=false;
                if(value)sounds?.Suspend();
                return;
            }
            if(value&&frame!=null)paused=true;
            if(value){sounds?.Suspend();PlayerPrefs.Save();}
        }
        void OnApplicationFocus(bool value){
            if(online){
                press=false;paused=confirmExit=false;
                if(!value)sounds?.Suspend();
                return;
            }
            if(!value){press=false;if(frame!=null){paused=true;sounds?.Suspend();}}
        }
        bool Issue(string type,int x=-1,int y=-1,string id=null,string action=null,int index=-1,bool on=false,string key=null){
            if(!Active)return false;
            if(!IsExercise(type,action,frame.corps[role].role,index,on)){
                if(lesson==2&&!on)Alert("이미 선택한 광산은 유지하세요");
                else Alert(directions[lesson]);
                return false;
            }
            var op=new OrderData{type=type,id=id??selected,x=x,y=y,action=action,index=index,on=on,key=key,
                round=frame.round,role=frame.corps[role].role};
            try{
                if(!game.Order(JsonUtility.ToJson(op))){
                    if(!muted)sounds.Denied();
                    Alert(type=="attack"||type=="guard"?"정박지와 사거리, 남은 행동을 확인하세요":"지금은 이 명령을 내릴 수 없습니다");return false;
                }
                if(WaitForPractice)lesson++;
                previousPlan=null;frame=game.Snapshot();pending="";message="";
                if(type=="deploy"){
                    selected=id;dock=enemyDock=false;
                    // Remote commands are acknowledged in a later authoritative frame.
                    if(online&&Selected==null){
                        awaitingDeployment=id;deploymentDeadline=Time.realtimeSinceStartup+5;
                    }
                }
                if(type=="withdraw"&&Selected==null)selected="";
                return true;
            }catch(Exception e){Fail(e);return false;}
        }
        void Layout(){
            area=Screen.safeArea;
            if(area.width<1||area.height<1)area=new Rect(0,0,Screen.width,Screen.height);
            scale=Mathf.Min(area.width/1080f,area.height/535f);
            w=area.width/scale;h=area.height/scale;
        }
        Vector2 UI(Vector2 screen)=>new Vector2((screen.x-area.xMin)/scale,(area.yMax-screen.y)/scale);
        void Tap(Vector2 screen){
            awaitingDeployment="";
            if(!field.Pick(screen,out var x,out var y))return;
            if(stats){stats=false;return;}
            if(pending!=""){
                if(Issue(pending,x,y))field.Select(x,y);
                return;
            }
            var unit=Array.Find(frame.actors,a=>a.side==0&&a.motion!="retreat"&&a.cx==x&&a.cy==y&&!string.IsNullOrEmpty(a.id)&&a.hp>0);
            selected=unit?.id??"";field.Select(x,y);
            pending="";if(unit!=null)return;
            var group=Array.Find(frame.actors,a=>a.cx==x&&a.cy==y&&a.hp>0);
            if(group!=null&&string.IsNullOrEmpty(group.id)){
                role=Math.Max(0,Array.FindIndex(frame.corps,r=>r.role==group.role));
                if(group.side==0){dock=true;tab=group.role=="mining"?0:1;}
                else Alert("적 "+frame.corps[role].label+" · "+Tiers[group.tier]+" "+group.members.Count(m=>m.hp>0)+"기");
            }else if(group!=null&&roster.TryGetValue(group.id,out var e))Alert(e.name+" · "+e.role+" · "+Mathf.CeilToInt(group.hp));
        }
        string previousPlan;
        int availableTiles=-1;
        bool CanPlan=>frame.phase=="command"&&!frame.houses[0].ready&& !dock&&!enemyDock;
        void Preview(){
            string who=CanPlan?selected:"";
            string key=who+"/"+pending+"/"+frame.round;
            if(previousPlan==key)return;
            previousPlan=key;availableTiles=-1;
            if(who==""){field.Plan(null,0);return;}
            var p=game.Preview(who);
            var cells=pending=="move"?p.move:pending=="attack"?p.attack:p.path;
            availableTiles=cells?.Length??0;
            field.Plan(cells,pending=="move"?(byte)160:pending=="attack"?(byte)255:(byte)64);
        }
        void Gesture(){
            var pos=(Vector2)Input.mousePosition;
            if(Input.touchCount>1){press=false;return;}
            if(Input.GetMouseButtonDown(0)){
                Vector2 ui=UI(pos);
                press=ui.y>65&&ui.y<h-97&&ui.x>0&&ui.x<w&&!dock&&!enemyDock;
                origin=last=pos;dragging=false;
            }
            if(!press)return;
            if((pos-origin).sqrMagnitude>100*scale*scale)dragging=true;
            if(Input.GetMouseButton(0)&&dragging){
                field.Orbit((pos.x-last.x)*180f/area.width);last=pos;
            }
            if(Input.GetMouseButtonUp(0)){press=false;if(!dragging&&UI(pos).y>65&&UI(pos).y<h-97)Tap(pos);}
        }
        void Update(){
            if(sharedStage){
                if(error!=""||frame==null||Portrait&&frame.matchMode!="dossier"&&frame.matchMode!="skill-demo")return;
                try{
                    BattleFrame next=game.Snapshot();
                    if(next?.camera==null)return;
                    if(next.fieldId!=frame.fieldId||next.stage!=frame.stage){
                        Cleanup();frame=next;stage=next.stage;
                        house=Array.IndexOf(Teams,frame.houses[0].faction);OpenField();
                    }else{
                        frame=next;
                        PaintField();
                        if(effects)effects.Present(frame);
                    }
                }catch(Exception e){Fail(e);}
                return;
            }
            Layout();
            if(error!=""||frame==null)return;
            if(Input.GetKeyDown(KeyCode.Escape)){
                if(stats){stats=false;return;}
                if(dock||enemyDock){dock=enemyDock=false;return;}
                if(pending!=""){pending="";return;}
                paused=!paused;confirmExit=false;
            }
            // A friendly match keeps advancing on the server under the options sheet.
            if(!Active){
                press=false;
                if(!online||Portrait||finished){
                    if(paused||Portrait)sounds.Suspend();
                    return;
                }
            }
            try{
                if(!paused)Gesture();
                if(!paused&&CanPlan&&Selected!=null&&!stats){
                    if(Input.GetKeyDown(KeyCode.Alpha1))pending="move";
                    if(Input.GetKeyDown(KeyCode.Alpha2))pending="attack";
                }
                var previous=frame.phase;
                if(!WaitForPractice){
                    game.Tick(Mathf.Min(.25f,Time.unscaledDeltaTime));frame=game.Snapshot();
                }
                if(frame.phase!=previous){pending="";dock=enemyDock=false;previousPlan=null;}
                if(online&&awaitingDeployment!=""){
                    if(Time.realtimeSinceStartup>deploymentDeadline||dock||enemyDock||
                       selected!=""&&selected!=awaitingDeployment)awaitingDeployment="";
                    else{
                        var deployed=Array.Find(frame.actors,a=>a.id==awaitingDeployment&&a.side==0&&a.hp>0);
                        if(deployed!=null){
                            selected=awaitingDeployment;awaitingDeployment="";
                            field.Select(deployed.cx,deployed.cy);
                        }
                    }
                }
                if(Selected==null){stats=false;if(selected!="")field.Select(-1,-1);selected="";pending="";}
                field.Show(frame);Preview();actors.Show(frame,field,selected);
                effects.Present(frame);
                if(frame.winner>=0&&!finished){
                    finished=true;
                    if(!online&&!practice&&frame.winner==0){PlayerPrefs.SetInt(Prefix+Team+".win."+stage,1);Save();}
                }
            }catch(Exception e){Fail(e);}
        }
    }
}
