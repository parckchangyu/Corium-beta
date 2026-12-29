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
            if(Event.current.type==EventType.Repaint&&texture&&cells.TryGetValue(key,out var uv))GUI.DrawTextureWithTexCoords(rect,texture,uv,true);
        }
    }
    // Coordinates are safe-area units. Keep battle input inside the rails used by Gesture().
    static Rect R(float x,float y,float width,float height)=>new Rect(x,y,width,height);
    static Rect Inset(Rect r,float p)=>R(r.x+p,r.y+p,r.width-2*p,r.height-2*p);
    static Color Fade(Color c,float a){c.a=a;return c;}
    static readonly Color Enemy=C(0xff927a),Slate=C(0x102639);
    static readonly string[] Commands={"move","attack","guard","withdraw","hull"};
    static readonly string[] Orders={"이동","공격","경계","철수","기지 공격"};
    readonly Dictionary<int,GUIStyle> fonts=new Dictionary<int,GUIStyle>();
    readonly GUIContent copy=new GUIContent();
    Texture2D plate,square,casing,shade,vertical,symbols,stripes,ribbon,frameMask;
    bool Paint=>Event.current.type==EventType.Repaint;
    Rect ScreenRect=>R(-area.xMin/scale,(area.yMax-Screen.height)/scale,Screen.width/scale,Screen.height/scale);

    static Texture2D Pattern(int width,int height,Func<int,int,Color> sample){
        var texture=new Texture2D(width,height,TextureFormat.RGBA32,false){
            hideFlags=HideFlags.HideAndDontSave,wrapMode=TextureWrapMode.Clamp,filterMode=FilterMode.Bilinear};
        var pixels=new Color32[width*height];
        for(int i=0;i<pixels.Length;i++)pixels[i]=sample(i%width,i/width);
        texture.SetPixels32(pixels);texture.Apply(false,true);return texture;
    }
    // One small vector stencil sheet. Vertices are in a 32-unit artboard
    // with a top-left origin. It is baked once, never rebuilt per frame.
    enum Mark{
        Union,Comet,Astra,Crown,Core,Crystal,Wings,Training,
        Move,Attack,Guard,Withdraw,Hull,Supply,Upgrade,Route,
        Cap,Swap,Confirm,Cancel,Time,Plate,Repair,Signal,
        Focus,Ability,Ore,Rank,Flag,Launch,Ship,Blocked
    }
    static Texture2D Insignia(){
        const int size=64,width=8*size;
        var cells=new Color32[width*size*4];
        void Cut(Mark id,int value,params int[] path){
            // Even/odd scanline fill. A zero tone punches out negative space.
            int tileX=(int)id%8*size,tileY=(int)id/8*size;
            var tone=new Color32((byte)value,(byte)value,(byte)value,(byte)(value>0?255:0));
            var intersections=new int[path.Length/2];
            for(int y=0;y<size;y++){
                int count=0;
                for(int i=0,j=path.Length-2;i<path.Length;j=i,i+=2){
                    int y0=2*path[j+1],y1=2*path[i+1];
                    if((y0>y)==(y1>y))continue;
                    float t=(y+.5f-y0)/(y1-y0);
                    intersections[count++]=Mathf.Clamp(Mathf.RoundToInt(2*Mathf.Lerp(path[j],path[i],t)),0,size);
                }
                Array.Sort(intersections,0,count);
                for(int n=0;n+1<count;n+=2)
                    for(int x=intersections[n];x<intersections[n+1];x++)
                        cells[(tileY+size-y-1)*width+tileX+x]=tone;
            }
        }
        void Mirror(Mark id,int tone,params int[] p){
            Cut(id,tone,p);
            for(int j=0;j<p.Length;j+=2)p[j]=32-p[j];
            Cut(id,tone,p);
        }
        void Gem(Mark id){
            Cut(id,255,16,1,27,11,23,24,16,31,6,21,5,11);
            Cut(id,155,16,1,27,11,23,24,16,31);
            Cut(id,195,5,11,16,1,12,13,16,31,6,21);
            Cut(id,255,12,13,16,1,20,13,16,31);
            Cut(id,102,20,13,27,11,23,24,16,31);
            Cut(id,0,5,11,12,12,27,11,20,14,12,14);
        }
        // Union chevrons, a comet with three tails, Astra's split leaf,
        // and a three-spired crown. All read as silhouettes at 24 px.
        Mirror(Mark.Union,255,0,5,12,8,14,14,6,12);
        Mirror(Mark.Union,197,3,14,13,17,14,21,7,19);
        Cut(Mark.Union,255,11,5,16,1,21,5,16,13);
        Cut(Mark.Union,255,9,21,16,24,23,21,16,31);
        Cut(Mark.Comet,255,1,24,2,15,8,9,23,3,14,12,32,2,20,17,29,14,18,27,10,31,5,29);
        Cut(Mark.Comet,0,6,20,10,16,16,17,17,23,13,27,7,26);
        Cut(Mark.Comet,201,11,20,14,20,14,23,11,24,9,22);
        Mirror(Mark.Astra,229,1,6,11,12,15,22,4,17);
        Mirror(Mark.Astra,160,3,19,12,23,15,30,8,26);
        Cut(Mark.Astra,255,16,0,21,8,16,20,11,8);
        Cut(Mark.Crown,255,1,5,10,13,16,1,22,13,31,5,26,23,6,23);
        Cut(Mark.Crown,0,16,10,20,17,16,21,12,17);
        Cut(Mark.Crown,185,6,25,26,25,23,29,9,29);
        Cut(Mark.Core,255,30,9,21,3,10,3,1,16,9,29,23,29,30,22,13,22,9,16,14,9);
        Cut(Mark.Core,192,17,12,28,12,24,19,13,19);
        Gem(Mark.Crystal);
        Mirror(Mark.Wings,255,0,5,14,10,14,17,5,13);
        Mirror(Mark.Wings,178,5,16,14,20,14,25,9,22);
        Cut(Mark.Wings,255,16,5,20,16,16,30,12,16);
        Mirror(Mark.Training,255,1,7,16,11,16,28,1,23);
        Cut(Mark.Training,0,15,11,17,11,17,29,15,29);
        Cut(Mark.Training,203,10,5,16,1,22,5,16,9);
        Cut(Mark.Move,255,3,28,15,2,31,13,20,15,12,22);
        Cut(Mark.Move,153,4,30,18,21,28,20,15,28);
        Mirror(Mark.Attack,255,1,14,5,14,7,8,13,5,13,9,9,11,8,14,12,14,12,18,8,18,9,21,13,23,13,27,7,24,5,18,1,18);
        Cut(Mark.Attack,255,14,1,18,1,18,11,14,11);
        Cut(Mark.Attack,255,14,21,18,21,18,31,14,31);
        Cut(Mark.Attack,255,16,13,19,16,16,19,13,16);
        Cut(Mark.Guard,255,16,1,29,6,27,20,16,31,5,20,3,6);
        Cut(Mark.Guard,0,16,5,25,9,23,18,16,25);
        Cut(Mark.Withdraw,255,1,12,14,2,14,9,27,9,31,14,31,24,27,28,10,28,10,22,25,22,25,15,14,15,14,22);
        Cut(Mark.Hull,255,16,2,19,2,19,7,24,7,26,14,16,10,6,14,8,7,16,7);
        Mirror(Mark.Hull,220,1,18,15,13,15,30,6,26);
        Cut(Mark.Supply,255,2,6,30,6,30,11,2,11);
        Cut(Mark.Supply,220,3,13,29,13,29,27,3,27);
        Cut(Mark.Supply,0,13,15,19,15,19,19,23,19,23,23,19,23,19,26,13,26,13,23,9,23,9,19,13,19);
        Cut(Mark.Upgrade,255,2,13,16,2,30,13,30,20,16,10,2,20);
        Cut(Mark.Upgrade,174,2,24,16,14,30,24,30,30,16,22,2,30);
        Cut(Mark.Route,255,1,11,19,11,19,4,31,16,19,28,19,21,1,21,6,16);
        Cut(Mark.Cap,255,16,0,20,11,31,12,22,20,25,31,16,24,6,31,10,20,0,12,12,11);
        Cut(Mark.Swap,255,3,8,20,8,20,2,31,10,20,17,20,13,3,13);
        Cut(Mark.Swap,200,29,24,12,24,12,30,1,22,12,15,12,19,29,19);
        Cut(Mark.Confirm,255,1,17,6,12,12,18,27,4,31,9,12,28);
        Cut(Mark.Cancel,255,4,8,8,4,16,12,24,4,28,8,20,16,28,24,24,28,16,20,8,28,4,24,12,16);
        Cut(Mark.Time,222,5,3,27,3,27,9,20,16,27,23,27,29,5,29,5,23,12,16,5,9);
        Cut(Mark.Time,0,9,7,23,7,16,14);
        Cut(Mark.Time,0,9,25,16,19,23,25);
        Cut(Mark.Plate,255,4,4,28,4,28,14,16,21,4,14);
        Cut(Mark.Plate,170,4,18,16,25,28,18,28,24,16,31,4,24);
        Cut(Mark.Repair,255,11,2,21,2,21,11,30,11,30,21,21,21,21,30,11,30,11,21,2,21,2,11,11,11);
        for(int i=0;i<4;i++)Cut(Mark.Signal,135+i*40,3+7*i,21-6*i,8+7*i,21-6*i,8+7*i,28,3+7*i,28);
        Mirror(Mark.Focus,255,1,3,12,3,12,7,5,7,5,12,1,12);
        Mirror(Mark.Focus,255,1,20,5,20,5,25,12,25,12,29,1,29);
        Cut(Mark.Focus,255,16,10,22,16,16,22,10,16);
        Cut(Mark.Ability,255,17,1,28,1,19,12,27,12,7,31,12,19,4,19);
        Cut(Mark.Ore,255,8,1,24,1,32,16,24,31,8,31,0,16);
        Cut(Mark.Ore,0,11,7,21,7,26,16,21,25,11,25,6,16);
        Cut(Mark.Ore,255,16,9,21,16,16,23,11,16);
        Mirror(Mark.Rank,255,2,9,16,17,16,24,2,16);
        Cut(Mark.Flag,255,4,2,8,2,8,5,29,5,24,12,29,19,8,19,8,30,4,30);
        Mirror(Mark.Launch,255,2,26,16,1,16,19);
        Mirror(Mark.Launch,175,5,30,16,23,16,29);
        Mirror(Mark.Ship,255,16,1,10,9,10,14,2,18,2,26,11,22,13,30,16,30);
        Cut(Mark.Blocked,255,2,13,30,13,30,19,2,19);
        var t=new Texture2D(width,size*4,TextureFormat.RGBA32,true){
            hideFlags=HideFlags.HideAndDontSave,filterMode=FilterMode.Trilinear,wrapMode=TextureWrapMode.Clamp};
        t.SetPixels32(cells);t.Apply(true,true);return t;
    }
    void Insignia(Rect r,Mark symbol,Color color){
        if(!Paint)return;
        int id=(int)symbol;
        GUI.color=color;
        GUI.DrawTextureWithTexCoords(r,symbols,R(id%8*.125f,id/8*.25f,.125f,.25f),true);
        GUI.color=Color.white;
    }
    // Tinted alloy tiles at two aspect ratios keep bevels legible on
    // narrow screens. Fine horizontal milling and registration marks are
    // baked into the tile rather than submitted as individual GUI calls.
    static Texture2D Metal(int width,int height,bool panel){
        return Pattern(width,height,(x,y)=>{
            int ix=width-1-x,iy=height-1-y;
            int cut=panel?17:11;
            int ramp=Mathf.Min(x+y,ix+iy)-cut;
            if(ramp<0)return Color.clear;
            int edge=Mathf.Min(Mathf.Min(x,ix),Mathf.Min(y,iy));
            float verticalLight=y/(float)height;
            float streak=((y*71+5)%23-11)*.0018f;
            float grain=((x*17+y*61+x*y)%37-18)*.0008f;
            float v=.85f+.13f*verticalLight+streak+grain;
            if(x*4+iy*3<width)v+=.042f;
            if(ix*4+y*3<width)v-=.046f;
            if(panel){
                if(x%18==2&&y%18==2)v+=.09f;
                if(iy<27||y<11)v+=.045f;
                if(ix<124&&iy<18&&(ix+iy)%12<5)v-=.14f;
                if(x<96&&y<12&&(x+y)%12<5)v-=.14f;
            }else{
                if(x+iy<19||ix+y<19)v-=.08f;
                if(ix+y<16&&ix+y>10)v-=.16f;
            }
            if(iy<2||ramp<2&&ix+iy<=cut+2)v=1;
            if(y<2||ramp<2&&x+y<=cut+2)v=.63f;
            if(edge==0)v*=.92f;
            return new Color(v,v,v,ramp==0?.55f:1f);
        });
    }
    void Patterns(){
        if(plate)return;
        plate=Metal(224,84,false);square=Metal(144,132,false);
        casing=Metal(448,196,true);
        symbols=Insignia();
        shade=Pattern(96,1,(x,y)=>Fade(Color.white,1-Mathf.SmoothStep(0,1,x/95f)));
        vertical=Pattern(1,96,(x,y)=>Fade(Color.white,1-Mathf.SmoothStep(0,1,y/95f)));
        stripes=Pattern(96,20,(x,y)=>Fade(Color.white,(x+y/2)%16<8?1:0));
        ribbon=Pattern(512,96,(x,y)=>{
            float v=.63f+.30f*y/95f;
            if(y%6==0)v+=.055f;
            if((x+y)%47==0)v+=.066f;
            if(y<4||y>=93)v*=.45f;
            if(y==91||y==6)v+=.25f;
            if((x<42||x>470)&&(x+y)%8<4)v+=.1f;
            return new Color(v,v,v,1);
        });
        frameMask=Pattern(144,144,(x,y)=>{
            int dx=Mathf.Min(x,143-x),dy=Mathf.Min(y,143-y);
            float d=Mathf.Min(dx,dy);
            if(x+y<17||286-x-y<17)return Color.clear;
            if(d<2||x+y<20||286-x-y<20)return Color.white;
            if(dx+dy<25&&(dx<5||dy<5))return Color.white;
            if(d==7&&dx+dy<34)return Fade(Color.white,.7f);
            return Color.clear;
        });
    }
    void OnDisable(){
        foreach(var tex in new[]{plate,square,casing,symbols,shade,vertical,stripes,ribbon,frameMask})
            if(tex)Destroy(tex);
        plate=square=casing=symbols=shade=vertical=stripes=ribbon=frameMask=null;
    }
    void PaintTexture(Rect r,Texture texture,Color c){
        if(!Paint||r.width<=0||r.height<=0)return;
        GUI.color=c;GUI.DrawTexture(r,texture);GUI.color=Color.white;
    }
    void Fill(Rect r,Color c)=>PaintTexture(r,Texture2D.whiteTexture,c);
    void Plate(Rect r,Color c)=>PaintTexture(r,r.width<1.65f*r.height?square:plate,c);
    void Stripe(Rect r,Color c)=>PaintTexture(r,stripes,c);
    void Stroke(Rect r,Color c,float t=2){
        Fill(R(r.x,r.y,r.width,t),c);Fill(R(r.x,r.yMax-t,r.width,t),c);
        Fill(R(r.x,r.y,t,r.height),c);Fill(R(r.xMax-t,r.y,t,r.height),c);
    }
    void Rail(float y,float height){
        var screen=ScreenRect;
        PaintTexture(R(screen.x,y,screen.width,height),ribbon,C(0x102436,.985f));
        Fill(R(screen.x,y,screen.width,2),Edge);
        Fill(R(14,y,w*.18f,2),Key);
        Fill(R(w*.82f,y,w*.18f-14,2),Key);
    }
    GUIStyle FontAt(int size,TextAnchor anchor){
        int id=size*10+(int)anchor;
        if(!fonts.TryGetValue(id,out var style)){
            style=new GUIStyle(GUI.skin.label){fontSize=size,font=font,alignment=anchor,
                wordWrap=false,richText=false,clipping=TextClipping.Clip,padding=new RectOffset(0,0,0,0)};
            style.normal.textColor=Color.white;fonts.Add(id,style);
        }
        return style;
    }
    void Text(Rect r,string s,int size,Color color,TextAnchor anchor=TextAnchor.MiddleCenter){
        if(!Paint||string.IsNullOrEmpty(s)||r.width<1)return;
        if(scale<.78f&&size<19)size++;
        var style=FontAt(size,anchor);copy.text=s;
        if(s.Length*size>r.width-3){
            float width=style.CalcSize(copy).x;
            if(width>r.width-3)style=FontAt(Mathf.Clamp(Mathf.FloorToInt(size*(r.width-3)/width),11,size),anchor);
        }
        if(size>=20&&color.g>.5f){
            GUI.color=C(0x01070c,.88f);GUI.Label(R(r.x+1,r.y+1.6f,r.width,r.height),copy,style);
        }
        GUI.color=color;GUI.Label(r,copy,style);GUI.color=Color.white;
    }
    void Left(Rect r,string s,int size,Color color)=>Text(r,s,size,color,TextAnchor.MiddleLeft);
    void Right(Rect r,string s,int size,Color color)=>Text(r,s,size,color,TextAnchor.MiddleRight);
    bool Pointing(Rect r)=>r.Contains(Event.current.mousePosition);
    bool Hit(Rect r,bool enabled=true,bool confirm=false){
        bool click=GUI.Button(r,GUIContent.none,GUIStyle.none);
        if(!click||!enabled)return false;
        if(sounds&&!muted)sounds.Tap(confirm);
        return true;
    }
    bool Button(Rect r,string s,bool active=false,bool available=true,int size=19,Mark? symbol=null){
        bool hover=available&&Pointing(r);
        bool pressed=hover&&Input.GetMouseButton(0);
        var line=active?Key:hover?Light:available?C(0x54768e):C(0x293847);
        var face=active?Color.Lerp(Key,Light,.40f):hover?C(0x345770):available?C(0x1e3a4e):C(0x142531);
        if(active&&!available)face=Color.Lerp(Slate,Key,.22f);
        if(pressed)face=Color.Lerp(face,Light,.16f);
        var tone=active?(available?Ink:Light):available?Light:C(0x8a9daf);
        Plate(R(r.x,r.y+2,r.width,r.height),C(0x020911,.8f));
        Plate(r,line);Plate(Inset(r,1.55f),face);
        if(active||hover){
            Fill(R(r.x+r.width*.16f,r.y,r.width*.68f,2),active&&available?Light:Key);
            Fill(R(r.x+r.width*.39f,r.yMax-3,r.width*.22f,2),active&&available?Ink:Key);
        }
        if(symbol.HasValue){
            var icon=active&&available?Ink:available?Key:Muted;
            if(r.width<=123||r.height>85){
                float side=r.height>85?37:24;
                float cy=r.height>85?13:7;
                Insignia(R(r.center.x-side/2,r.y+cy,side,side),symbol.Value,icon);
                float top=side+cy+1;
                Text(R(r.x+5,r.y+top,r.width-10,r.height-top-4),s,size,tone);
            }else{
                Insignia(R(r.x+11,r.center.y-11,22,22),symbol.Value,icon);
                Text(R(r.x+39,r.y,r.width-47,r.height),s,size,tone);
            }
        }else Text(R(r.x+5,r.y,r.width-10,r.height),s,size,tone);
        return Hit(r,available,active);
    }
    void Bar(Rect r,float amount,Color tint){
        Fill(r,C(0x304352));r.width*=Mathf.Clamp01(amount);Fill(r,tint);
    }
    void Box(Rect r,Color line){
        PaintTexture(r,casing,Edge);
        PaintTexture(Inset(r,1.5f),casing,C(0x102435,.985f));
        Fill(R(r.x,r.y,r.width*.27f,3),line);
        Fill(R(r.xMax-r.width*.18f,r.yMax-2,r.width*.18f,2),line);
        Stripe(R(r.x+r.width*.28f,r.y,38,4),Fade(line,.68f));
    }
    void OnGUI(){
        if(sharedStage){
#if UNITY_WEBGL && !UNITY_EDITOR
            ReportRepaint();
#endif
            return;
        }
        if(Event.current.type==EventType.Layout)return;
        Layout();
        if(Portrait||error!=""){
            Fill(R(0,0,Screen.width,Screen.height),Ink);
            Text(R(12,20,Screen.width-24,Screen.height-40),error==""?"가로로 돌려 주세요":error,Mathf.Max(15,Screen.width/22),Light);
            return;
        }
        Patterns();
        var old=GUI.matrix;
        GUI.matrix=Matrix4x4.TRS(new Vector3(area.xMin,Screen.height-area.yMax,0),Quaternion.identity,new Vector3(scale,scale,1));
        try{
            if(frame==null){if(!online)Lobby();}
            else{Battle();if(frame!=null)Coach();}
            if(message!=""&&Time.realtimeSinceStartup<messageUntil&&!paused&&!finished){
                var note=R(w*.5f-268,practice?128:74,536,45);
                Box(note,Gold);Text(Inset(note,6),message,18,Gold);
            }
        }finally{GUI.matrix=old;}
#if UNITY_WEBGL && !UNITY_EDITOR
        ReportRepaint();
#endif
    }

    // Lobby and squad selection
    bool replacing;
    void Lobby(){
        Rect screen=ScreenRect;
        if(!editing&&backdrop&&Paint){
            GUI.DrawTexture(screen,backdrop,ScaleMode.ScaleAndCrop);
            Fill(screen,C(0x05101d,.15f));
            PaintTexture(R(screen.x,screen.y,w*.62f-screen.x,screen.height),shade,C(0x04111e,.98f));
            PaintTexture(R(screen.x,h-297,screen.width,185),vertical,Ink);
        }else Fill(screen,Ink);
        Rail(screen.y,68-screen.y);
        Fill(R(0,66,w,2),Edge);
        Insignia(R(20,13,41,41),Mark.Core,Key);
        Left(R(73,0,176,66),"C O R I U M",29,Light);
        Left(R(257,3,119,64),"2.000",16,Key);
        if(editing){
            Right(R(w-530,0,505,66),Names[house]+"    /    엘리트 편성",21,Key);
            Roster();return;
        }
        for(int i=0;i<4;i++){
            var b=R(w-615+i*149,8,142,50);
            bool chosen=i==house;
            Plate(b,chosen?Light:Pointing(b)?Keys[i]:Edge);
            Plate(Inset(b,1.5f),chosen?Color.Lerp(Keys[i],Light,.24f):Pointing(b)?C(0x274356):Slate);
            Insignia(R(b.x+12,b.y+9,31,31),(Mark)i,chosen?Ink:Keys[i]);
            Text(R(b.x+45,b.y,89,50),Names[i],19,chosen?Ink:Light);
            if(chosen)Fill(R(b.x+13,b.yMax+3,106,2),Keys[i]);
            if(Hit(b)&&!chosen)ChooseFaction(i);
        }
        float y=68+(h-68-184-226)*.5f;
        Insignia(R(31,y+6,21,21),Mark.Flag,Key);
        Left(R(62,y,357,32),"테리토스    /    작전  "+stage.ToString("00"),20,Key);
        Left(R(27,y+34,438,68),Zones[Zone],52,Light);
        Fill(R(31,y+108,65,3),Key);Stripe(R(101,y+108,40,3),Key);
        Fill(R(145,y+109,159,1),Fade(Key,.54f));
        Left(R(31,y+120,445,36),"코리움 "+lobby.goal.ToString("N0")+" 확보 또는 적 캐리어 격침",20,Light);
        if(Button(R(30,y+171,217,53),"분대 운용 훈련",false,deck.Count==5,18,Mark.Training)){Enter(true);return;}
#if UNITY_WEBGL && !UNITY_EDITOR
        // At minimum width the group ends at x=562. The map starts at x=593.
        if(Button(R(258,y+171,158,53),"친선전",true,true,19,Mark.Wings)){
            CoriumOpenPortal(1);return;
        }
        if(Button(R(427,y+171,135,53),"본부",false,true,19,Mark.Core)){
            CoriumOpenPortal(0);return;
        }
#endif

        float x=w-487;
        Box(R(x,y+7,461,211),Key);
        Insignia(R(x+16,y+21,23,23),Mark.Focus,Key);
        Left(R(x+47,y+15,200,33),"작전 지역",19,Light);
        int cleared=0;for(int i=1;i<=20;i++)if(Won(i))cleared++;
        Right(R(x+257,y+15,184,33),"완료   "+cleared+" / 20",16,Muted);
        for(int i=0;i<4;i++){
            var site=R(x+15+109*i,y+56,103,54);
            if(Button(site,Zones[i],i==Zone,true,17))ChooseStage(i*5+1);
        }
        for(int i=0;i<5;i++){
            int map=Zone*5+1+i;bool done=Won(map);
            var b=R(x+15+i*87,y+126,82,75);
            if(Button(b,"",stage==map))ChooseStage(map);
            Text(R(b.x,b.y+5,b.width,34),map.ToString("00"),24,stage==map?Ink:Light);
            if(done)Insignia(R(b.center.x-10,b.y+43,21,21),Mark.Confirm,stage==map?Ink:Gold);
            else if(stage==map)Insignia(R(b.center.x-12,b.y+42,24,22),Mark.Rank,Ink);
            else Stripe(R(b.center.x-15,b.y+50,30,6),Edge);
        }
        Rail(h-182,screen.yMax-h+182);
        Left(R(26,h-181,157,43),"출전 편성",20,Light);
        Insignia(R(144,h-169,18,18),Mark.Cap,Gold);
        Left(R(172,h-181,416,43),"캡틴  "+roster[deck[0]].name,16,Gold);
        Stripe(R(w-391,h-163,70,9),Edge);
        Right(R(w-307,h-181,276,43),Names[house]+"  /  "+deck.Count+"명 편성",17,Key);
        for(int i=0;i<deck.Count;i++){
            var id=deck[i];var b=R(25+i*124,h-134,117,110);
            if(Card(b,roster[id],i,false)){editing=true;inspect=id;replacing=false;}
        }
        if(Button(R(w-391,h-134,139,110),"편성 변경",false,true,18,Mark.Wings)){editing=true;inspect=deck[0];replacing=false;}
        var deploy=R(w-242,h-134,214,110);
        if(Button(deploy,"",true,deck.Count==5))Enter();
        Insignia(R(deploy.x+27,deploy.y+29,49,49),Mark.Launch,Ink);
        Text(R(deploy.x+77,deploy.y+16,114,49),"출격",32,Ink);
        Text(R(deploy.x+77,deploy.y+61,114,29),"작전    "+stage.ToString("00"),16,Ink);
        Stripe(R(deploy.x+16,deploy.yMax-10,60,5),Fade(Ink,.53f));
    }
    bool Won(int n)=>PlayerPrefs.GetInt(Prefix+Team+".win."+n)==1;
    bool Card(Rect b,RosterEntry e,int pos,bool grid){
        bool focused=grid&&inspect==e.id;
        var border=focused||Pointing(b)?Light:pos==0?Gold:pos>0?Key:Edge;
        Plate(b,border);Plate(Inset(b,2),Slate);
        float side=Mathf.Min(b.width-7,b.height-7);
        elites.Draw(R(b.center.x-side/2,b.y+3,side,side),e.id);
        PaintTexture(R(b.x+4,b.yMax-58,b.width-8,53),vertical,C(0x020b13));
        Plate(R(b.x+4,b.yMax-29,b.width-8,25),C(0x040e18,.94f));
        Text(R(b.x+7,b.yMax-30,b.width-14,27),e.name,16,Light);
        if(pos>=0){
            var stamp=R(b.x+4,b.y+4,28,26);
            Plate(stamp,pos==0?Gold:Key);
            if(pos==0)Insignia(Inset(stamp,4),Mark.Cap,Ink);
            else Text(stamp,(pos+1).ToString(),15,Ink);
        }
        if(grid&&replacing&&pos<0)Plate(Inset(b,2),C(0x02101c,.55f));
        PaintTexture(b,frameMask,border);
        if(focused||Pointing(b)){
            Plate(R(b.xMax-29,b.y+4,25,25),Light);
            Insignia(R(b.xMax-27,b.y+6,21,21),Mark.Focus,Ink);
        }
        return Hit(b);
    }
    void Roster(){
        float x=w-303, width=(x-27)/5, height=(h-126)/4;
        Left(R(20,70,190,43),"출전   "+deck.Count+" / 5",20,Key);
        Left(R(195,70,x-210,43),replacing?"교체할 기존 대원을 선택하세요":"초상화를 눌러 능력과 출격 비용을 확인하세요",17,Muted);
        int index=0;
        foreach(var e in lobby.units){
            if(e.faction!=Team)continue;
            var b=R(18+index%5*width,115+index/5*height,width-7,height-7);index++;
            int pos=deck.IndexOf(e.id);
            if(!Card(b,e,pos,true))continue;
            if(replacing){
                if(pos>=0){deck[pos]=inspect;replacing=false;}
            }else inspect=e.id;
        }
        var u=roster[inspect];int slot=deck.IndexOf(inspect);
        Box(R(x-3,82,288,h-98),Key);
        elites.Draw(R(x+9,96,95,95),inspect);
        Left(R(x+115,96,161,34),u.name,21,Light);
        Left(R(x+115,130,153,30),u.role+(slot==0?"   /   캡틴":""),18,Key);
        Left(R(x+115,161,153,30),"출격  "+u.cost+" C",18,Ore);
        Left(R(x+13,203,131,30),"체력  "+u.hp,17,Light);
        Left(R(x+148,203,124,30),"공격  "+u.atk,17,Light);
        Left(R(x+13,234,131,30),"이동  "+u.mov,17,Light);
        Left(R(x+148,234,124,30),"사거리  "+u.rng,17,Light);
        Left(R(x+13,267,256,32),"자동   /   "+string.Join(" · ",u.skills),17,Gold);
        float y=Mathf.Min(357,h-217);
        string act=replacing?"교체 취소":slot>=0?"편성 제외":deck.Count==5?"교체 대상 선택":"편성 추가";
        if(Button(R(x+10,y,261,51),act,slot<0)){
            if(replacing)replacing=false;
            else if(slot>=0)deck.RemoveAt(slot);
            else if(deck.Count<5)deck.Add(inspect);
            else replacing=true;
        }
        if(Button(R(x+10,y+57,261,51),slot==0?"현재 캡틴":"캡틴 지정",false,slot>0,18,Mark.Cap)){
            deck.Remove(inspect);deck.Insert(0,inspect);
        }
        if(Button(R(x+10,h-83,99,54),"취소")){ChooseFaction(house);editing=replacing=false;}
        if(Button(R(x+116,h-83,155,54),"편성 완료",true,deck.Count==5&&!replacing)){Save();editing=false;}
    }

    // Battle rails leave the camera and target cells clear.
    void Battle(){
        var s=frame;
        var me=s.houses[0];
        bool planning=s.phase=="command";
        bool blocked=finished||paused;
        Rail(ScreenRect.y,62-ScreenRect.y);
        float span=Mathf.Min(348,(w-456)*.5f);
        for(int i=0;i<2;i++){
            House a=s.houses[i];bool own=i==0;
            float x=own?15:w-77-span;
            var tint=own?Key:Enemy;
            int team=Array.IndexOf(Teams,a.faction);
            var region=R(x,4,span,54);
            if(!own&&(enemyDock||Pointing(region)))Plate(region,Slate);
            Insignia(R(x+3,5,25,25),team<0?Mark.Ship:(Mark)team,tint);
            Left(R(x+36,2,span*.51f-32,30),(own?"아군  ":"적군  ")+(team<0?"":Names[team]),17,tint);
            Insignia(R(x+span-118,7,20,20),Mark.Ore,Ore);
            Right(R(x+span-92,1,88,34),Mathf.FloorToInt(a.ore).ToString("N0")+" C",22,Ore);
            float hp=a.hp/Mathf.Max(1,a.maxhp);
            Bar(R(x+4,40,span-96,6),hp,tint);
            for(int j=1;j<8;j++)Fill(R(x+4+(span-96)*j/8,40,2,6),Ink);
            Right(R(x+span-89,29,85,27),"HP "+Mathf.CeilToInt(Mathf.Max(0,a.hp)),16,Light);
            if(!blocked&&Hit(region)){
                if(own){dock=!dock;enemyDock=false;tab=role=0;}
                else {enemyDock=!enemyDock;dock=false;}
                stats=false;pending="";
                return;
            }
        }
        float center=(w-62)*.5f;
        var timeColor=WaitForPractice?Key:s.left<6?Enemy:planning?Key:Gold;
        Right(R(center-184,5,127,50),"R"+s.round.ToString("00")+"   "+(planning?"명령":"교전"),20,Light);
        Plate(R(center-43,6,83,49),Slate);
        Text(R(center-43,5,83,50),WaitForPractice?"훈련":Mathf.CeilToInt(s.left).ToString("00"),WaitForPractice?18:28,timeColor);
        Left(R(center+53,5,134,50),"목표 "+s.goal.ToString("N0"),18,Muted);
        var pauseButton=R(w-61,6,51,49);
        if(!blocked&&Button(pauseButton,"")){paused=true;return;}
        if(online){
            for(int i=0;i<3;i++)Fill(R(w-46,21+i*8,22,3),Light);
        }else for(int i=0;i<2;i++)Fill(R(w-44+11*i,21,6,19),Light);
        if(blocked){Overlay();return;}
        if(dock||enemyDock){Dock();return;}
        Rail(h-93,ScreenRect.yMax-h+93);
        var carrier=R(12,h-82,139,71);
        if(Button(carrier,"")){
            dock=true;tab=role=0;stats=false;pending="";return;
        }
        Insignia(R(carrier.x+8,carrier.y+12,26,26),Mark.Ship,Key);
        Text(R(carrier.x+33,carrier.y+6,99,32),"캐리어 "+(char)('A'+me.site),18,Light);
        int repairing=0;
        foreach(var info in s.corps)repairing+=info.repairing;
        Text(R(carrier.x,carrier.y+35,139,29),repairing>0?"정비 "+repairing+"분대":"분대 관리",16,repairing>0?Gold:Key);
        Guide(carrier,WaitForPractice&&lesson<4);
        var ready=R(w-153,h-82,141,71);
        if(Button(ready,planning?(me.ready?"준비 취소":"준비 완료"):"교전 중",
            planning&&!me.ready,planning&&(!WaitForPractice||lesson==4),19,planning?Mark.Confirm:Mark.Attack)){
            Issue("ready");return;
        }
        Guide(ready,WaitForPractice&&lesson==4);
        Combatant current=Selected;
        if(current==null)Hand();else Elite(current);
    }
    void Hand(){
        var s=frame;
        int count=0;
        foreach(var a in s.actors)if(OnField(a))count++;
        float x=162,y=h-83;
        int cards=s.hand.Length;
        float space=w-324;
        float icon=count==0?0:Mathf.Min(65,(space-93-136*cards)/count-5);
        icon=Mathf.Max(44,icon);
        float width=Mathf.Min(198,(space-93-count*(icon+5))/Math.Max(1,cards));
        bool plan=CanPlan&&!WaitForPractice;
        bool deployable=plan||s.phase=="action";
        foreach(string id in s.hand){
            if(!roster.TryGetValue(id,out var u))continue;
            var b=R(x,y,width-6,73);
            bool affordable=s.houses[0].ore>=u.cost;
            bool enabled=deployable&&affordable;
            if(Button(b,"",false,enabled)){
                if(Issue("deploy",id:id)){
                    var placed=Selected;
                    if(placed!=null)field.Select(placed.cx,placed.cy);
                }
                return;
            }
            float side=Mathf.Min(66,b.width*.41f);
            elites.Draw(R(x+4,b.center.y-side*.5f,side,side),id);
            if(!enabled)Fill(R(x+4,b.center.y-side*.5f,side,side),C(0x04111e,.32f));
            var name=R(x+side+7,y+6,b.width-side-14,30);
            Text(name,u.name,17,enabled?Light:Muted);
            name.y+=31;
            Text(name,u.cost+" C",18,affordable?Ore:Enemy);
            PaintTexture(R(x+4,b.center.y-side*.5f,side,side),frameMask,enabled?Key:Edge);
            if(id==SquadCaptain){
                Plate(R(x+4,y+4,21,21),Ink);
                Insignia(R(x+6,y+6,17,17),Mark.Cap,Gold);
            }
            x+=width;
        }
        if(cards>0){
            var swap=R(x,y+2,83,69);
            if(Button(swap,"",false,plan&&s.canExchange)){Issue("shuffle");return;}
            Insignia(R(x+9,y+11,19,19),Mark.Swap,plan&&s.canExchange?Key:Muted);
            Text(R(x+28,y+5,49,29),"교체",16,plan&&s.canExchange?Light:Muted);
            Text(R(x,y+34,83,32),s.exchangeCost<=0?"무료":s.exchangeCost+" C",16,
                s.exchangeCost>s.houses[0].ore?Enemy:Muted);
            x+=91;
        }
        float start=w-162-count*(icon+5);
        if(start-x>106)Right(R(x+5,y,start-x-19,73),count>0?"전장  "+count:deployable?"카드를 눌러 출격":"준비 완료",16,Muted);
        foreach(var a in s.actors){
            if(!OnField(a))continue;
            var b=R(start,y+(73-icon)*.5f,icon,icon);
            if(Button(b,"")){
                selected=a.id;stats=false;pending="";field.Select(a.cx,a.cy);return;
            }
            elites.Draw(Inset(b,2),a.id);
            Bar(R(b.x+1,b.yMax-5,icon-2,5),a.hp/Mathf.Max(a.maxhp,1),Key);
            start+=icon+5;
        }
    }
    bool OnField(Combatant a)=>a.side==0&&a.motion!="retreat"&&a.hp>0&&!string.IsNullOrEmpty(a.id);
    static string Delta(int start,int now,string suffix=""){
        int delta=now-start;
        return start+suffix+(delta==0?"":"  "+(delta>0?"+":"")+delta+suffix);
    }
    void Stats(Combatant a){
        var u=roster[a.id];float y=h-319;
        Box(R(160,y,444,217),Key);
        Left(R(176,y+9,410,35),u.name+"   /   "+u.role,21,Key);
        Left(R(176,y+49,205,33),"체력   "+Delta(u.hp,Mathf.RoundToInt(a.maxhp)),18,Light);
        Left(R(384,y+49,205,33),"공격   "+Delta(u.atk,a.atk),18,Light);
        Left(R(176,y+84,205,33),"방어   "+Delta(u.defense,a.defense,"%"),18,Light);
        Left(R(384,y+84,205,33),"이동   "+Delta(u.mov,a.mov),18,Light);
        Left(R(176,y+119,205,33),"사거리   "+Delta(u.rng,a.rng),18,Light);
        Left(R(384,y+119,205,33),"에너지   "+a.energy,18,Light);
        Left(R(176,y+158,409,35),string.Join(" · ",u.skills)+"   /   자동 발동",18,Gold);
        Bar(R(176,y+198,406,6),a.energy/100f,Gold);
    }
    void Elite(Combatant a){
        float x=162,y=h-82;
        var current=R(x,y,160,71);
        if(Button(current,"",stats)){stats=!stats;pending="";}
        elites.Draw(R(x+4,y+6,56,56),a.id);
        Text(R(x+62,y+5,91,29),roster[a.id].name,17,stats?Ink:Light);
        Text(R(x+62,y+33,91,29),stats?"접기":"능력치",16,stats?Ink:Key);
        Bar(R(x+3,y+63,154,5),a.hp/Mathf.Max(a.maxhp,1),stats?Ink:Key);
        if(stats)Stats(a);
        x+=167;
        bool planning=frame.phase=="command";
        if(a.waiting){
            var wait=R(x,y,w-x-237,71);
            Plate(wait,Slate);
            Text(R(wait.x,wait.y+3,wait.width,32),"출격 대기",19,Gold);
            Text(R(wait.x,wait.y+34,wait.width,30),"다음 명령 단계부터 조작할 수 있습니다",17,Light);
            if(Button(R(w-231,y,69,71),"닫기",false,true,17)){
                stats=false;selected=pending="";field.Select(-1,-1);
            }
            return;
        }
        int basic=planning?Commands.Length:0;
        float width=(w-x-232)/Mathf.Max(1,basic+a.skills.Length);
        for(int i=0;i<basic;i++){
            string k=Commands[i];bool queued=Array.IndexOf(a.commands,k)>=0;
            if(Button(R(x,y,width-5,71),queued?Orders[i]+"\n취소":Orders[i],pending==k||queued,CanPlan,17,queued?(Mark?)null:(Mark)(8+i))){
                stats=false;
                if(queued)Issue("cancel",key:k);
                else if(i<2)pending=pending==k?"":k;
                else Issue(k);
                return;
            }
            x+=width;
        }
        foreach(var skill in a.skills){
            bool available=skill.cooldown==0&&(CanPlan||!planning);
            string delay=skill.cooldown>0?Mathf.CeilToInt(skill.cooldown)+(skill.id=="ultimate"?"라운드 후":"초"):"";
            bool queued=Array.IndexOf(a.commands,skill.id)>=0;
            string note=queued?"취소":delay;
            var b=R(x,y,width-5,71);
            if(Button(b,skill.label+(note.Length>0?"\n"+note:""),pending==skill.id||queued,available,17)){
                stats=false;
                if(skill.immediate)Issue(skill.id);else pending=pending==skill.id?"":skill.id;
                return;
            }
            if(available&&!queued&&pending!=skill.id)Fill(R(x+8,y+1,width-21,3),Gold);
            x+=width;
        }
        if(Button(R(w-231,y,69,71),"닫기",false,true,17)){
            stats=false;selected=pending="";field.Select(-1,-1);return;
        }
        if(pending!=""){
            string hint=pending=="attack"?(availableTiles==0?"공격 가능한 칸이 없습니다":"붉은 칸을 눌러 공격"):
                pending=="move"?(availableTiles==0?"이동 가능한 칸이 없습니다":"푸른 칸을 눌러 이동"):"필살기 대상 칸을 선택하세요";
            var tip=R(w/2-179,h-137,358,37);
            Box(tip,pending=="attack"?Enemy:Key);Text(tip,hint,17,Light);
        }
    }

    // Carrier management. Mining is the only corps with manual targeting.
    void Dock(){
        float y=h-DockHeight;
        var s=frame;
        House own=s.houses[0];
        bool live=s.phase=="command"&&!own.ready;
        bool produce=live||s.phase=="action";
        bool exercise=WaitForPractice;
        Color color=enemyDock?Enemy:Key;
        Rail(y,ScreenRect.yMax-y);
        Fill(R(0,y,w,2),color);
        Left(R(17,y+6,153,51),enemyDock?"적 전력":"캐리어 "+(char)('A'+own.site),23,color);
        if(!enemyDock){
            for(int i=0;i<Tabs.Length;i++){
                var b=R(167+i*146,y+8,139,47);
                if(Button(b,Tabs[i],tab==i,true,18,i==0?Mark.Crystal:(Mark)(12+i)))tab=i;
                Guide(b,exercise&&lesson<4&&i==TargetTab&&tab!=i);
            }
            bool spend=live||tab==1&&produce;
            Right(R(759,y+7,w-891,49),spend?"보유   "+Mathf.FloorToInt(own.ore).ToString("N0")+" C":
                s.phase=="action"?"교전 중  /  생산 가능":"준비 완료",19,spend?Ore:Muted);
        }else Left(R(175,y+7,w-345,47),"전장에서 확인한 생존 분대",18,Muted);
        var close=R(w-111,y+8,96,47);
        if(Button(close,"닫기")){dock=enemyDock=false;return;}
        Guide(close,exercise&&(enemyDock||lesson==4));

        if(!enemyDock&&tab==0){
            // Entering from a combat corps must not issue its role to the allocator.
            role=Array.FindIndex(s.corps,item=>item.role=="mining");
            MiningPanel(s,s.corps[role],y,live,exercise);
            return;
        }
        if(!enemyDock&&tab==3){
            NavigationPanel(s,y,live,exercise);
            return;
        }
        float span=(w-26)/7f;
        int totalEnemies=0;
        for(int i=0;i<7;i++){
            var item=s.corps[i];
            float x=16+span*i;
            var card=R(x,y+63,span-6,67);
            bool chosen=!enemyDock&&i==role;
            if(Button(card,"",chosen,!enemyDock))role=i;
            int tier=item.tier,count=item.count;
            if(enemyDock){
                count=0;tier=1;
                foreach(var a in s.actors){
                    if(a.side==1&&a.role==item.role&&a.hp>0&&string.IsNullOrEmpty(a.id)){
                        tier=a.tier;count++;totalEnemies++;
                    }
                }
            }
            troopers.Draw(R(x+3,card.y+4,58,58),s.houses[enemyDock?1:0].faction+"-"+item.role+"-"+tier);
            if(count==0&&!chosen)Fill(R(x+3,card.y+4,58,58),C(0x0a1421,.12f));
            var ink=chosen?Ink:Light;
            var accent=chosen?Ink:count>0?color:Muted;
            Text(R(x+63,card.y+4,span-76,30),item.label+(count>0||!enemyDock?" "+Tiers[tier][0]:""),17,ink);
            Text(R(x+63,card.y+32,span-76,29),enemyDock?count+"분대":count+" / "+item.cap,17,accent);
            if(!enemyDock&&item.repairing>0)Fill(R(x+8,card.yMax-5,card.width-16,4),Gold);
            Guide(card,!enemyDock&&exercise&&lesson<4&&tab==TargetTab&&
                item.role==TargetCorps&&s.corps[role].role!=TargetCorps);
        }
        float z=y+138;
        if(enemyDock){
            var target=s.houses[1];
            Text(R(20,z+3,w-40,54),"정박지 "+(char)('A'+target.site)+"      /      생존 "+totalEnemies+"분대      /      캐리어 HP "+Mathf.CeilToInt(target.hp),22,Light);
            Bar(R(w*.5f-220,z+67,440,7),target.hp/Mathf.Max(1,target.maxhp),Enemy);
            return;
        }
        var d=s.corps[role];
        bool miner=d.role=="mining";
        bool trainingTarget=exercise&&lesson<4&&tab==TargetTab&&d.role==TargetCorps;
        bool Pay(int amount)=>live&&amount>=0&&own.ore>=amount;
        string Cost(int amount)=>amount<0?"최대":amount+" C";
        string note;
        if(tab==2){
            var cap=R(16,z,w*.5f-20,60);
            var tier=R(w*.5f+4,z,w*.5f-20,60);
            if(Button(cap,"분대 증원     한도 "+d.cap+"분대      "+Cost(d.capCost),
                false,Pay(d.capCost)&&(!exercise||trainingTarget),18,Mark.Wings)){
                Issue("corps",action:"cap");return;
            }
            Guide(cap,trainingTarget);
            if(Button(tier,"규모 강화     "+Tiers[d.tier]+" "+(4-d.tier)+"기      "+Cost(d.tierCost),
                false,Pay(d.tierCost)&&!exercise,18,Mark.Upgrade)){
                Issue("corps",action:"tier");return;
            }
            note="증원   1 → 3 → 6 → 10분대      /      소형 3기 → 중형 2기 → 대형 1기";
        }else{
            int fighting=0;
            foreach(var a in s.actors)
                if(a.side==0&&a.role==d.role&&a.hp>0&&a.mode=="combat")fighting++;
            string status=miner?"광산 직접 배치":"AI 자동 교전   "+fighting+"분대";
            Left(R(21,z,w-529,30),d.label+"   /   "+Tiers[d.tier]+" "+(4-d.tier)+"기      "+status,19,Key);
            Left(R(21,z+29,w-529,28),"체력 "+d.hp+"        공격 "+d.atk+"        사거리 "+d.range,17,Light);
            if(Button(R(w-492,z,169,60),"귀환   "+d.returnable+"분대",false,live&&!exercise&&d.returnable>0,18,Mark.Repair)){
                Issue("corps",action:"recall");return;
            }
            var buy=R(w-314,z,298,60);
            bool room=d.count<d.cap;
            if(Button(buy,room?"1분대 생산        "+Cost(d.cost):"생산 한도 도달",true,
                room&&produce&&d.cost>=0&&own.ore>=d.cost&&(!exercise||trainingTarget),18,Mark.Supply)){
                Issue("corps",action:"buy");return;
            }
            Guide(buy,trainingTarget);
            note="정비 "+d.repairing+"분대    /    체력 50% 이하 귀환    /    "+
                (d.repairing>0?"완전 회복 후 자동 합류":
                !room?(d.capCost>=0?"업그레이드에서 한도 증원":"최대 분대 수 도달"):
                own.ore<d.cost?"코리움 부족":miner?"채굴에서 광산 선택":"생산 후 자동 배치");
        }
        Left(R(21,z+68,w-343,49),note,17,d.repairing>0?Gold:Muted);
        Right(R(w-318,z+68,297,49),tab==1?"보유 분대   "+d.count+" / "+d.cap:
            "현재 규모   "+Tiers[d.tier]+" "+(4-d.tier)+"기",17,Key);
    }
    void NavigationPanel(BattleFrame s,float y,bool live,bool exercise){
        House own=s.houses[0],opponent=s.houses[1];
        bool canSail=live&&!exercise;
        float span=(w-22)/4;
        for(int i=0;i<4;i++){
            bool here=own.site==i,hostile=opponent.site==i,chosen=own.berth==i;
            bool adjacent=Math.Abs(i-own.site)%2==1;
            bool available=canSail&&(chosen||!hostile&&adjacent);
            var b=R(16+i*span,y+69,span-10,133);
            var color=here?Key:hostile?Enemy:chosen?Gold:available?Light:Muted;
            Plate(b,available&&Pointing(b)?Light:here||hostile||chosen?color:Edge);
            Plate(Inset(b,2),Color.Lerp(Slate,color,chosen ? .21f : here||hostile ? .13f : .03f));
            Left(R(b.x+20,b.y+11,56,55),((char)('A'+i)).ToString(),39,color);
            Right(R(b.x+68,b.y+14,b.width-86,47),here?"현재 위치":hostile?"적 위치":
                chosen?"이동 예약":!adjacent?"도착 불가":"인접 정착지",18,color);
            var action=R(b.x+16,b.y+75,b.width-32,43);
            if(available)Plate(action,chosen?Gold:Key);
            string label=here?"아군 캐리어":hostile?"적 캐리어":!adjacent?"인접하지 않음":
                !canSail?(chosen?"예약 중":"이동 불가"):chosen?"예약 취소":own.berth>=0?"목적지 변경":"이동 예약";
            Text(action,label,18,available?Ink:color);
            Insignia(R(action.x+7,action.y+10,23,23),here||hostile?Mark.Ship:!adjacent?Mark.Blocked:
                chosen?Mark.Cancel:Mark.Route,available?Ink:color);
            if(Hit(b,available,true)){
                if(chosen)Issue("cancel",key:"sail");else Issue("sail",index:i);
                return;
            }
        }
        string hint=exercise?"훈련을 마치면 이동할 수 있습니다":!live?"명령 단계에서 이동을 예약할 수 있습니다":
            "이웃한 빈 정착지만 선택할 수 있습니다";
        Left(R(20,y+208,w*.61f,48),hint,17,Muted);
        Right(R(w*.63f,y+208,w*.37f-21,48),own.berth>=0?
            "이동 예약    "+(char)('A'+own.site)+"  →  "+(char)('A'+own.berth):
            "현재 정착지    "+(char)('A'+own.site),18,own.berth>=0?Gold:Key);
    }
    void MiningPanel(BattleFrame s,CrewInfo d,float y,bool live,bool exercise){
        float slot=(w-23)/s.mines.Length;
        int active=0;
        for(int i=0;i<s.mines.Length;i++){
            bool chosen=d.targets[i];
            if(chosen)active++;
            var mine=R(16+i*slot,y+69,slot-9,133);
            bool guided=exercise&&lesson==2&&!chosen;
            bool enabled=live&&(!exercise||guided);
            Color tint=chosen?Key:Muted;
            Plate(mine,chosen?Key:Pointing(mine)&&enabled?Light:Edge);
            Plate(Inset(mine,2),chosen?Color.Lerp(Slate,Key,.18f):Slate);
            float x=mine.x+21;
            Insignia(R(x,mine.y+13,36,36),Mark.Crystal,i==0?Gold:Ore);
            Left(R(x+46,mine.y+11,mine.width-188,42),(i+1)+"번 광산",24,Light);
            Right(R(mine.xMax-110,mine.y+12,88,39),i==0?"대형":"소형",19,i==0?Gold:Muted);
            Fill(R(x,mine.y+61,mine.width-42,2),chosen?Key:Edge);
            Left(R(x,mine.y+70,mine.width-156,49),d.assigned[i]+"분대",26,tint);
            var state=R(mine.xMax-118,mine.y+75,98,39);
            Plate(state,chosen?Key:Edge);
            Text(state,chosen?"선택됨":"미선택",17,chosen?Ink:Light);
            Guide(mine,guided);
            if(Hit(mine,enabled)){
                Issue("corps",action:"target",index:i,on:!chosen);return;
            }
        }
        Left(R(21,y+209,w*.49f-26,45),"채굴 "+d.count+"분대   /   정비 "+d.repairing+"분대   /   광산 "+active+"곳 선택",17,Light);
        Right(R(w*.49f,y+209,w*.51f-22,45),!live?"명령 단계에서 변경할 수 있습니다":
            d.count==0?"생산에서 채굴 분대를 만드세요":"광산을 누르면 채굴 대상에 추가하거나 해제합니다",17,Muted);
    }
    string Outcome(){
        switch(frame.reason){
            case "both-carriers-lost":return "양측 캐리어 격침";
            case "carrier-destroyed":return frame.winner==0?"적 캐리어 격침":"아군 캐리어 격침";
            case "ore-goal":case "simultaneous-equal-goal":return "코리움 목표 달성";
            case "round-score":case "round-score-tie":return "라운드 종료";
            default:return "작전 종료";
        }
    }
    void FriendOptions(){
        Fill(ScreenRect,C(0x030d18,.78f));
        float x=w*.5f-287,y=h*.5f-146;
        Box(R(x,y,574,292),confirmExit?Enemy:Key);
        Text(R(x,y+15,574,35),"친선전    /    "+Zones[Zone]+"    /    "+frame.round+"라운드",18,Key);
        if(finished){
            Text(R(x,y+98,574,65),"친선전 종료",36,Light);
            return; // The authenticated host owns the result and any rematch.
        }
        Text(R(x,y+52,574,53),confirmExit?"기권할까요?":"대전 메뉴",33,Light);
        Text(R(x+14,y+108,546,36),confirmExit?"기권하면 이번 대전에서 패배합니다":"메뉴를 열어도 대전은 계속됩니다",18,confirmExit?Enemy:Muted);
        if(!confirmExit&&Button(R(x+195,y+151,184,46),muted?"소리 켜기":"소리 끄기",false,true,17)){
            muted=!muted;sounds.enabled=!muted;
        }
        if(Button(R(x+24,y+212,254,58),confirmExit?"기권 확정":"기권하기")){
            if(!confirmExit){confirmExit=true;return;}
            confirmExit=paused=false;
#if UNITY_WEBGL && !UNITY_EDITOR
            if(CoriumRequestSurrender()==0)Alert("연결 상태를 확인해 주세요");
#endif
            return;
        }
        if(Button(R(x+296,y+212,254,58),confirmExit?"취소":"전장으로",true)){
            confirmExit=paused=false;
        }
    }
    void Overlay(){
        if(online){FriendOptions();return;}
        Fill(ScreenRect,C(0x030d18,.78f));
        float x=w*.5f-302,y=h*.5f-178;
        bool won=finished&&frame.winner==0;
        bool advance=won&&!practice&&stage<20;
        var tint=finished?(won?Key:frame.winner==1?Enemy:Gold):Key;
        Box(R(x,y,604,356),tint);
        Insignia(R(x+30,y+32,47,47),finished?(won?Mark.Wings:Mark.Plate):Mark.Core,tint);
        Text(R(x,y+15,604,35),(practice?"훈련":"작전 "+stage.ToString("00"))+"     /     "+Zones[Zone]+"     /     "+frame.round+"라운드",18,tint);
        string title=finished?(won?"작전 성공":frame.winner==1?"작전 실패":"무승부"):
            confirmExit?"작전을 종료할까요?":"일시 정지";
        Text(R(x+16,y+54,572,64),title,40,Light);
        if(finished){
            Text(R(x,y+120,604,37),Outcome(),20,Muted);
            for(int i=0;i<2;i++){
                var a=frame.houses[i];
                var row=R(x+22+i*283,y+169,276,76);
                Plate(row,Slate);
                Text(R(row.x,row.y+3,276,32),(i==0?"아군":"적군")+"   "+Mathf.FloorToInt(a.ore).ToString("N0")+" C",20,i==0?Key:Enemy);
                Text(R(row.x,row.y+35,276,31),"캐리어 HP  "+Mathf.CeilToInt(Mathf.Max(0,a.hp)),16,Light);
            }
        }else if(confirmExit){
            Text(R(x+12,y+136,580,68),"진행 중인 전투는 저장되지 않습니다",19,Gold);
        }else{
            Text(R(x+16,y+119,572,39),"코리움 "+frame.goal.ToString("N0")+" 확보 또는 적 캐리어 격침",19,Muted);
            if(Button(R(x+207,y+175,190,55),muted?"소리 켜기":"소리 끄기",false,true,18)){
                muted=!muted;sounds.enabled=!muted;PlayerPrefs.SetInt(Prefix+"mute",muted?1:0);PlayerPrefs.Save();
            }
        }
        int choices=advance?3:2;
        float width=566f/choices;
        if(Button(R(x+22,y+268,width-7,65),finished?"작전 선택":confirmExit?"작전 종료":"나가기")){
            if(finished||confirmExit){Cleanup();return;}
            confirmExit=true;return;
        }
        if(Button(R(x+22+width,y+268,width-7,65),finished?"다시 도전":confirmExit?"취소":"계속",!advance)){
            if(finished)Enter(practice);else if(confirmExit)confirmExit=false;else paused=false;
            return;
        }
        if(advance&&Button(R(x+22+2*width,y+268,width-7,65),"다음 전장",true)){
            ChooseStage(stage+1);Enter();
        }
    }
 }
}
