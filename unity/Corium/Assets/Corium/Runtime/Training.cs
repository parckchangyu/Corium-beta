using UnityEngine;
namespace Corium.V2
{
    public sealed partial class CoriumClient
    {
        // Keep the real rules and costs. Hold the first clock for the five guided commands.
        bool practice;
        int lesson;
        readonly string[] directions={
            "업그레이드에서 채굴 분대 한도를 늘리세요",
            "생산에서 채굴 분대를 하나 더 만드세요",
            "채굴에서 빈 광산 한 곳을 추가하세요",
            "생산에서 수호를 선택해 1분대를 만드세요",
            "준비 완료를 눌러 전투를 시작하세요",
            "채굴만 직접 배치합니다. 수호 분대는 AI가 지휘합니다",
            "체력이 절반 이하인 분대는 귀환 후 정비를 마치면 다시 합류합니다"
        };
        bool WaitForPractice=>practice&&lesson<5&&frame!=null&&frame.round==1&&frame.phase=="command";
        int TargetTab=>lesson==0?2:lesson==2?0:1;
        string TargetCorps=>lesson==3?"guard":"mining";
        bool IsExercise(string type,string action,string corps,int index,bool on){
            if(!WaitForPractice)return true;
            if(lesson==4)return type=="ready";
            if(type!="corps"||corps!=TargetCorps)return false;
            if(lesson==2)return action=="target"&&on&&index>=0&&index<frame.mines.Length;
            return action==(lesson==0?"cap":"buy");
        }
        void Guide(Rect button,bool show){
            if(!show||!Paint)return;
            Stroke(Inset(button,-2),Gold,2);
            Fill(R(button.center.x-14,button.y-3,28,5),Light);
        }
        void Coach(){
            if(!practice||finished||paused)return;
            if(lesson==5&&frame.time>12)lesson++;
            if(lesson==6&&frame.time>24)return;
            bool open=dock||enemyDock;
            string hint=directions[lesson];
            if(WaitForPractice){
                if(enemyDock)hint="적 전력 창을 닫으세요";
                else if(lesson==4&&dock)hint="캐리어를 닫고 준비 완료를 누르세요";
                else if(lesson<4&&!dock)hint="왼쪽 아래 캐리어를 여세요";
                else if(lesson<4&&tab!=TargetTab)hint="캐리어에서 ‘"+Tabs[TargetTab]+"’을 선택하세요";
                else if(lesson<4&&frame.corps[role].role!=TargetCorps)
                    hint=lesson==3?"수호 병과를 선택하세요":"채굴 병과를 선택하세요";
            }
            var box=R(w*.5f-357,open?h-DockHeight-59:70,714,49);
            Box(box,Gold);
            Left(R(box.x+16,box.y,107,49),lesson<5?"훈련  "+(lesson+1)+"/5":"훈련",18,Gold);
            Left(R(box.x+131,box.y,565,49),hint,18,Light);
            if(lesson<5)Bar(R(box.x,box.yMax-3,box.width,3),lesson/5f,Gold);
        }
    }
}
