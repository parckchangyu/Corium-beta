using System;
using System.Linq;
using UnityEngine;
using System.Collections.Generic;

namespace Corium.V2
{
 public sealed partial class CoriumClient
 {
    sealed class Atlas{
        readonly Texture2D texture;
        readonly Dictionary<string,Rect> cells=new Dictionary<string,Rect>();
        public Atlas(string id){
            string path="Corium/Atlas/"+id;
            texture=Resources.Load<Texture2D>(path);
            if(!texture)throw new InvalidOperationException("Missing atlas "+path);
            var keys=Resources.Load<TextAsset>(path+"-keys").text.Split(new[]{'\n','\r'},StringSplitOptions.RemoveEmptyEntries);
            float rows=Mathf.Ceil(keys.Length/10f);
            for(int i=0;i<keys.Length;i++)cells[keys[i]]=new Rect(i%10*.1f,1-(1+i/10)/rows,.1f,1/rows);
        }
        public void Draw(Rect rect,string key){
            if(texture&&cells.TryGetValue(key,out var uv))GUI.DrawTextureWithTexCoords(rect,texture,uv,true);
        }
    }
    readonly Dictionary<int,GUIStyle> fonts=new Dictionary<int,GUIStyle>();
    static Rect R(float x,float y,float width,float height)=>new Rect(x,y,width,height);
    void Fill(Rect r,Color c){
        GUI.color=c;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=Color.white;
    }
    void Text(Rect r,string s,int size,Color color,TextAnchor anchor=TextAnchor.MiddleCenter){
        if(string.IsNullOrEmpty(s))return;
        int id=size*10+(int)anchor;
        if(!fonts.TryGetValue(id,out var style)){
            style=new GUIStyle(GUI.skin.label){fontSize=size,font=font,alignment=anchor,wordWrap=false,clipping=TextClipping.Clip,padding=new RectOffset(2,2,0,0)};
            style.normal.textColor=Color.white;fonts.Add(id,style);
        }
        GUI.color=color;
        GUI.Label(r,s,style);GUI.color=Color.white;
    }
    void Left(Rect r,string s,int size,Color color)=>Text(r,s,size,color,TextAnchor.MiddleLeft);
    bool Button(Rect r,string s,bool active=false,bool available=true,int size=19){
        var hover=available&&r.Contains(Event.current.mousePosition);
        Fill(r,available?(active?Key:hover?C(0x2c4e65):C(0x19354b,.98f)):C(0x142330,.96f));
        Fill(R(r.x,r.yMax-2,r.width,2),active?Key:available?Edge:C(0x273748));
        Text(r,s,size,!available?C(0x7891a4):active?Ink:Light);
        return available&&GUI.Button(r,GUIContent.none,GUIStyle.none);
    }
    void Bar(Rect r,float amount,Color tint){
        Fill(r,Ink);r.width*=Mathf.Clamp01(amount);Fill(r,tint);
    }
    void OnGUI(){
        if(Event.current.type==EventType.Layout)return;
        Layout();if(Portrait||error!=""){
            Fill(R(0,0,Screen.width,Screen.height),Ink);
            Text(R(8,20,Screen.width-16,Screen.height-40),error==""?"가로로 돌려 주세요":error,Mathf.Max(14,Screen.width/30),Light);
            return;
        }
        var old=GUI.matrix;
        GUI.matrix=Matrix4x4.TRS(new Vector3(area.xMin,Screen.height-area.yMax,0),Quaternion.identity,new Vector3(scale,scale,1));
        if(frame==null)Lobby();else {Battle();if(frame!=null)Coach();}
        if(message!=""&&Time.realtimeSinceStartup<messageUntil){
            Fill(R(w/2-238,72,476,38),Ink);Text(R(w/2-238,72,476,38),message,17,Gold);
        }
        GUI.matrix=old;
#if UNITY_WEBGL && !UNITY_EDITOR
        ReportRepaint();
#endif
    }
    void Lobby(){
        if(backdrop)GUI.DrawTexture(R(-80,-80,w+160,h+160),backdrop,ScaleMode.ScaleAndCrop);
        Fill(R(-80,-80,w+160,h+160),C(0x051220,.50f));
        Fill(R(-80,-80,w+160,149),C(0x071625,.96f));
        Left(R(27,0,305,67),"C O R I U M   /   2.000",23,Light);
        for(int i=0;i<4;i++){
            var b=R(w-620+i*150,9,143,49);
            if(Button(b,Names[i],i==house))ChooseFaction(i);
            Fill(R(b.x,b.yMax-3,b.width,3),Keys[i]);
        }
        if(editing){Roster();return;}
        float x=32,y=h-225;
        Left(R(x,91,450,36),"테리토스   /   작전  "+stage.ToString("00"),22,Key);
        Left(R(x,127,520,69),Zones[Zone],49,Light);
        Left(R(x,208,605,39),"코리움 "+lobby.goal.ToString("N0")+" 확보   또는   적 캐리어 격침",22,Light);
        var rw=134f;
        for(int i=0;i<4;i++)if(Button(R(w-4*(rw+5)-22+i*(rw+5),102,rw,56),Zones[i],i==Zone))ChooseStage(i*5+1);
        for(int i=0;i<5;i++){
            int map=Zone*5+1+i;
            string win=PlayerPrefs.GetInt(Prefix+Team+".win."+map)==1?"  •":"";
            if(Button(R(w-556+i*106,172,100,80),map.ToString("00")+win,stage==map,true,25))ChooseStage(map);
        }
        if(Button(R(29,258,187,52),"분대 운용 훈련",false,deck.Count==5,18))Enter(true);
        Fill(R(0,h-181,w,185),C(0x081725,.97f));
        Left(R(26,h-177,432,39),"출전 편성    /    첫 번째 엘리트가 캡틴",17,Muted);
        for(int i=0;i<deck.Count;i++){
            var id=deck[i];var b=R(25+i*124,h-134,117,110);
            if(Button(b,"")){editing=true;inspect=id;}
            elites.Draw(R(b.x+22,b.y+2,73,73),id);
            Text(R(b.x,b.y+75,117,30),roster[id].name,16,i==0?Gold:Light);
        }
        if(Button(R(w-391,h-134,139,110),"편성 변경")){editing=true;inspect=deck.FirstOrDefault()??"";}
        if(Button(R(w-242,h-134,214,110),"출격",true,deck.Count==5,29))Enter();
    }
    void Roster(){
        Fill(R(0,69,w,h-69),Panel);
        float width=(w-320)/5,height=(h-116)/4;
        Left(R(22,69,w-292,42),"엘리트  /  "+deck.Count+" · 5       한 번 더 누르면 편성에서 제외합니다",17,Muted);
        int index=0;
        foreach(var e in lobby.units){
            if(e.faction!=Team)continue;
            var box=R(20+index%5*width,111+index/5*height,width-7,height-7);
            ++index;int pos=deck.IndexOf(e.id);
            if(Button(box,"",false)){
                inspect=e.id;
                if(pos>=0)deck.Remove(e.id);else if(deck.Count<5)deck.Add(e.id);else Alert("교체할 엘리트를 먼저 선택하세요");
            }
            float side=Mathf.Min(62,box.height-30);
            elites.Draw(R(box.center.x-side/2,box.y+2,side,side),e.id);
            Text(R(box.x,box.yMax-31,box.width,28),e.name,16,Light);
            if(pos>=0){
                Fill(R(box.x,box.y,box.width,3),Key);
                Text(R(box.x+3,box.y+4,30,29),(pos+1).ToString(),18,Key);
            }
        }
        float x=w-276;
        if(inspect!=""&&roster.TryGetValue(inspect,out var e2)){
            elites.Draw(R(x+59,84,134,134),e2.id);
            Text(R(x,222,250,33),e2.name,24,Light);
            Text(R(x,258,250,28),e2.role+"    /    "+e2.cost+" 코리움",18,Key);
            Text(R(x,295,250,27),"체력 "+e2.hp+"    공격 "+e2.atk,17,Light);
            Text(R(x,325,250,27),"이동 "+e2.mov+"    사거리 "+e2.rng,17,Light);
            Text(R(x,359,250,34),string.Join(" · ",e2.skills),17,Gold);
            if(Button(R(x,400,250,44),"캡틴 지정",false,deck.Contains(inspect))){deck.Remove(inspect);deck.Insert(0,inspect);}
        }
        if(Button(R(x,h-66,121,51),"취소")){ChooseFaction(house);editing=false;}
        if(Button(R(x+128,h-66,122,51),"편성 완료",true,deck.Count==5)){Save();editing=false;}
    }
    void Battle(){
        var s=frame;var me=s.houses[0];var them=s.houses[1];
        Fill(R(-30,-24,w+60,85),C(0x071723,.95f));
        for(int i=0;i<2;i++){
            var a=s.houses[i];var x=i==0?14:w-312;var col=i==0?Key:C(0xf89376);
            Left(R(x,1,302,43),Names[Array.IndexOf(Teams,a.faction)]+"  "+Mathf.CeilToInt(a.hp)+"    /    "+Mathf.FloorToInt(a.ore).ToString("N0")+" C",20,col);
            Bar(R(x,45,295,5),a.hp/a.maxhp,col);
            if(i==1&&!paused&&!finished&&GUI.Button(R(x,0,240,58),GUIContent.none,GUIStyle.none)){enemyDock=!enemyDock;dock=false;}
        }
        Text(R(w*.5f-209,0,418,60),"R"+s.round.ToString("00")+"   "+(s.phase=="command"?"커맨드":"액션")+"    "+Mathf.CeilToInt(s.left).ToString("00")+"      목표 "+s.goal.ToString("N0"),22,Light);
        if(!paused&&!finished&&Button(R(w-62,6,54,49),"II"))paused=true;
        if(finished||paused){Overlay();return;}
        if(dock||enemyDock){Dock();return;}
        Fill(R(-22,h-92,w+44,118),C(0x071723,.97f));
        if(Button(R(12,h-79,140,65),"캐리어 "+(char)('A'+me.site))){dock=true;tab=role=0;stats=false;pending="";return;}
        bool command=s.phase=="command";
        if(Button(R(w-153,h-79,142,65),command?(me.ready?"준비 취소":"준비 완료"):"교전 중",true,command))Issue("ready");
        if(Selected==null)Hand();else Elite(Selected);
    }
    void Hand(){
        float x=164;
        foreach(var id in frame.hand){
            if(!roster.TryGetValue(id,out var u))continue;
            var b=R(x,h-83,172,74);
            if(Button(b,"",false,CanPlan&&frame.houses[0].ore>=u.cost))Issue("deploy",id:id);
            elites.Draw(R(x+2,b.y+5,64,64),id);
            Text(R(x+65,b.y+6,104,30),u.name,16,Light);
            Text(R(x+65,b.y+35,104,29),u.cost+" C",16,Ore);x+=179;
        }
        if(Button(R(x,h-79,95,65),"교체",false,CanPlan))Issue("shuffle");
        x+=103;
        var live=frame.actors.Where(a=>a.side==0&&a.motion!="retreat"&&a.hp>0&&!string.IsNullOrEmpty(a.id)).ToArray();
        float side=Mathf.Min(60,(w-x-164)/Math.Max(1,live.Length)-3);
        foreach(var a in live){
            var b=R(x,h-48-side/2,side,side);
            if(Button(b,"")){selected=a.id;field.Select(a.cx,a.cy);}
            elites.Draw(b,a.id);Bar(R(x,b.yMax-4,side,4),a.hp/a.maxhp,Key);x+=side+4;
        }
    }
    static string Delta(int start,int now,string suffix=""){
        int delta=now-start;
        return start+suffix+(delta==0?"":"  "+(delta>0?"+":"")+delta+suffix);
    }
    void Stats(Combatant a){
        var u=roster[a.id];float y=h-314;
        Fill(R(160,y,445,216),Panel);
        Left(R(176,y+9,320,40),u.name+"   /   "+u.role,21,Key);
        Left(R(176,y+52,205,33),"체력   "+Delta(u.hp,Mathf.RoundToInt(a.maxhp)),18,Light);
        Left(R(384,y+52,212,33),"공격   "+Delta(u.atk,a.atk),18,Light);
        Left(R(176,y+90,216,33),"방어   "+Delta(u.defense,a.defense,"%"),18,Light);
        Left(R(384,y+90,213,33),"이동   "+Delta(u.mov,a.mov),18,Light);
        Left(R(176,y+128,205,33),"사거리   "+Delta(u.rng,a.rng),18,Light);
        Left(R(384,y+128,213,33),"에너지   "+a.energy,18,Light);
        Left(R(176,y+164,409,36),string.Join(" · ",u.skills)+"   /   자동 발동",18,Gold);
        Bar(R(176,y+203,408,4),a.energy/100f,Gold);
    }
    void Elite(Combatant a){
        var x=163f;var y=h-79;
        if(Button(R(x,y,104,65),roster[a.id].name+"\n스탯",stats,true,16)){stats=!stats;pending="";}
        if(stats)Stats(a);
        Bar(R(x,y+62,104,4),a.hp/a.maxhp,Key);x+=110;
        var names=new[]{"이동","공격","경계","철수","적 기지"};
        var keys=new[]{"move","attack","guard","withdraw","hull"};
        float width=(w-x-223)/(5+a.skills.Length);
        for(int i=0;i<5;i++){
            var k=keys[i];var queued=Array.IndexOf(a.commands,k)>=0;
            if(Button(R(x,y,width-4,65),queued?"취소\n"+names[i]:names[i],pending==k||queued,CanPlan,17)){
                stats=false;
                if(queued)Issue("cancel",key:k);
                else if(i<2)pending=pending==k?"":k;
                else Issue(k);
            }
            x+=width;
        }
        foreach(var b in a.skills){
            if(Button(R(x,y,width-4,65),b.label+(b.cooldown>0?"\n"+Mathf.CeilToInt(b.cooldown):""),pending==b.id,b.cooldown==0&&(CanPlan||frame.phase=="action"),15)){
                stats=false;if(b.immediate)Issue(b.id);else pending=pending==b.id?"":b.id;
            }
            x+=width;
        }
        if(Button(R(w-219,y,58,65),"닫기",false,true,16)){stats=false;selected=pending="";field.Select(-1,-1);return;}
        if(pending!=""){
            string hint=pending=="attack"?(availableTiles==0?"공격 가능한 칸이 없습니다":"붉은 칸을 눌러 공격"):
                pending=="move"?(availableTiles==0?"이동 가능한 칸이 없습니다":"푸른 칸을 눌러 이동"):"필살기 대상 칸을 선택하세요";
            Fill(R(w/2-184,h-135,368,37),Panel);
            Text(R(w/2-184,h-135,368,37),hint,17,Light);
        }
    }
    void Dock(){
        float y=h-DockHeight,head=y+9;
        Fill(R(-30,y,w+60,DockHeight+20),Panel);
        var s=frame;bool live=s.phase=="command"&&!s.houses[0].ready;
        Left(R(20,head,160,45),enemyDock?"적 캐리어":"캐리어",23,Key);
        if(!enemyDock)for(int i=0;i<3;i++)if(Button(R(185+i*174,head,168,46),Tabs[i],i==tab))tab=i;
        if(Button(R(w-115,head,96,46),"닫기")){dock=enemyDock=false;return;}
        float span=(w-32)/7f;
        for(int i=0;i<7;i++){
            var info=s.corps[i];var x=16+span*i;var b=R(x,head+55,span-6,67);
            if(Button(b,"",i==role&&!enemyDock,!enemyDock))role=i;
            var other=s.actors.Where(a=>a.side==1&&a.role==info.role&&a.hp>0).ToArray();
            var tier=enemyDock?other.FirstOrDefault()?.tier??1:info.tier;
            troopers.Draw(R(x+2,b.y,62,62),s.houses[enemyDock?1:0].faction+"-"+info.role+"-"+tier);
            var tint=i==role&&!enemyDock?Ink:Light;
            Text(R(x+63,b.y+1,span-70,34),info.label+" "+Tiers[tier][0],17,tint);
            Text(R(x+63,b.y+34,span-70,27),enemyDock?other.Length+"분대":info.count+" / "+info.cap,17,tint);
        }
        var d=s.corps[role];var z=head+131;
        if(enemyDock){Text(R(0,z,w,59),"정찰로 확인한 생존 분대",19,Muted);return;}
        bool Pay(int amount)=>live&&amount>=0&&s.houses[0].ore>=amount;
        string Cost(int n)=>n<0?"최대":n+" C";
        string note="";
        if(tab==0){
            if(d.role=="mining"){
                float mineWidth=6*span/s.mines.Length;
                for(int i=0;i<s.mines.Length;i++){
                    if(Button(R(16+i*mineWidth,z,mineWidth-6,58),(i+1)+"번 광산\n"+d.assigned[i]+"분대",d.targets[i],live,17))
                        Issue("corps",action:"target",index:i,on:!d.targets[i]);
                }
            }else{
                int fighting=0;
                foreach(var a in s.actors)
                    if(a.side==0&&a.role==d.role&&a.hp>0&&a.mode=="combat")fighting++;
                Left(R(22,z,6*span-16,30),"AI 자동 교전    /    작전 중 "+(d.count-d.repairing)+"분대    /    교전 중 "+fighting+"분대",19,Key);
                Left(R(22,z+30,6*span-16,28),"전선을 나눠 맡고 채굴 분대와 엘리트를 지키며 적을 공격합니다",16,Light);
            }
            if(Button(R(16+6*span,z,span-6,58),"귀환 "+d.returnable,false,live&&d.returnable>0))Issue("corps",action:"recall");
            note="체력 50% 이하만 귀환    /    정비 중 "+d.repairing+"분대    /    완전 회복 후 자동 합류";
        }else if(tab==1){
            if(Button(R(16,z,w*.5f-22,58),"분대 증원   "+d.cap+"분대   "+Cost(d.capCost),false,Pay(d.capCost)))Issue("corps",action:"cap");
            if(Button(R(w*.5f+4,z,w*.5f-22,58),"규모 강화   "+Tiers[d.tier]+"   "+Cost(d.tierCost),false,Pay(d.tierCost)))Issue("corps",action:"tier");
            note="증원  1 → 3 → 6 → 10분대     /     규모  소형 3기 → 중형 2기 → 대형 1기";
        }else{
            Left(R(22,z,540,58),d.label+"   "+(4-d.tier)+"기     체력 "+d.hp+"     공격 "+d.atk+"     사거리 "+d.range,19,Light);
            if(Button(R(w-390,z,372,58),"1분대 생산     "+Cost(d.cost),true,d.count<d.cap&&Pay(d.cost)))Issue("corps",action:"buy");
            note=d.count>=d.cap?"보유 한도에 도달했습니다":d.role=="mining"?
                "배치에서 채굴할 광산을 선택하세요":"생산 즉시 AI가 전투 분대를 배치하고 교전합니다";
        }
        Text(R(15,z+62,w-398,40),note,16,Muted);
        for(int i=0;i<4;i++){
            var own=s.houses[0];bool chosen=own.berth==i;
            bool adjacent=Math.Abs(i-own.site)%2==1&&i!=s.houses[1].site;
            string label=(chosen?"취소 ":i==own.site?"현재 ":"정박 ")+(char)('A'+i);
            if(Button(R(w-368+i*87,z+62,83,42),label,chosen||i==own.site,live&&(adjacent||chosen),15)){
                if(chosen)Issue("cancel",key:"sail");else Issue("sail",index:i);
            }
        }
    }
    void Overlay(){
        Fill(R(-60,-60,w+120,h+120),C(0x06111d,.81f));
        var y=h*.5f;
        Text(R(0,y-135,w,77),finished?(frame.winner==0?"작전 성공":frame.winner==1?"작전 실패":"무승부"):confirmExit?"작전을 종료할까요?":"일시 정지",44,Light);
        if(finished)Text(R(0,y-60,w,42),(practice?"훈련   /   ":"")+Zones[Zone]+"   /   "+frame.round+"라운드   "+(frame.houses.Any(a=>a.hp<=0)?"캐리어 격침":"코리움 확보"),21,Gold);
        else if(!confirmExit&&Button(R(w/2-92,y-54,184,49),muted?"소리 켜기":"소리 끄기")){
            muted=!muted;sounds.enabled=!muted;PlayerPrefs.SetInt(Prefix+"mute",muted?1:0);PlayerPrefs.Save();
        }
        if(Button(R(w/2-249,y+18,238,68),finished?"다시 도전":confirmExit?"취소":"계속",true)){
            if(finished)Enter(practice);else if(confirmExit)confirmExit=false;else paused=false;
        }
        if(Button(R(w/2+9,y+18,238,68),confirmExit?"작전 종료":"작전 선택")){
            if(finished||confirmExit){Cleanup();return;}
            confirmExit=true;
        }
        if(finished&&!practice&&frame.winner==0&&stage<20&&Button(R(w/2-116,y+104,232,57),"다음 전장")){ChooseStage(stage+1);Enter();}
    }
 }
}
