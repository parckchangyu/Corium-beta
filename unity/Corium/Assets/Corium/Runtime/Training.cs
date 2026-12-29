using System;
using System.Linq;
using UnityEngine;
namespace Corium.V2
{
    public sealed partial class CoriumClient
    {
        // Practice mode runs the same battle with the same prices. Freeze
        // the first command clock until the player has tried the controls.
        bool practice;
        int lesson;
        readonly string[] directions={
            "캐리어를 열고 업그레이드에서 채굴 분대를 증원하세요",
            "생산에서 채굴 분대를 하나 더 생산하세요",
            "배치 · 귀환에서 채굴 분대가 없는 광산을 하나 더 선택하세요",
            "생산에서 수호 병과를 선택하고 1분대를 생산하세요",
            "캐리어를 닫고 준비 완료를 눌러 전투를 시작하세요",
            "채굴만 직접 배치합니다. 수호 분대는 AI가 맡아 아군을 지킵니다",
            "체력 50% 이하인 분대는 귀환시키면 정비 후 다시 합류합니다"
        };
        bool WaitForPractice=>practice&&lesson<5&&frame.round==1&&frame.phase=="command";
        bool IsExercise(string type,string action,string corps,int index,bool on){
            if(!WaitForPractice)return true;
            if(lesson==4)return type=="ready";
            if(type!="corps")return false;
            if(lesson==3)return corps=="guard"&&action=="buy";
            if(corps!="mining")return false;
            if(lesson==2)return action=="target"&&on&&index>=0&&index<5;
            return action==(lesson==0?"cap":"buy");
        }
        void Coach(){
            if(!practice||finished||paused)return;
            if(lesson==5&&frame.time>12)lesson++;
            if(lesson==6&&frame.time>24)return;
            float top=dock||enemyDock?h-DockHeight-55:68;
            Fill(R(w*.5f-400,top,800,47),Panel);
            Left(R(w*.5f-387,top,80,47),lesson<5?"훈련  "+(lesson+1)+"/5":"훈련",16,Key);
            Text(R(w*.5f-300,top,675,47),directions[lesson],17,Light);
        }
    }
}
