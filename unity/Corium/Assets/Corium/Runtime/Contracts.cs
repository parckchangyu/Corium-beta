using System;
namespace Corium.V2 {
 [Serializable] public class LobbyFrame {public RosterEntry[] units; public string[] factions; public int goal; public Lineup[] starters; }
 [Serializable] public class Lineup {public string faction; public string[] ids;}
 [Serializable] public class RosterEntry { public string id,name,faction,role; public int hp,atk,defense,cost,rng,mov; public string[] skills; }
 [Serializable] public class PlanCells {public Cell[] move,attack,path;}
 [Serializable] public class Cell {public int x,y;}
 [Serializable] public class House {public string faction; public int site,berth; public float hp,maxhp,ore,x,y; public bool ready;}
 [Serializable] public class CrewInfo {public string role,label; public int tier,level,cap,cost,tierCost,capCost,count,repairing,returnable,hp,atk,range; public bool[] targets; public int[] assigned;}
 [Serializable] public class Ability { public string id,label; public float cooldown; public bool immediate;}
 [Serializable] public class Soldier {public int index; public float hp,maxhp,progress,attackAt,hitAt,deathAt,chipAt,tx,ty; }
 [Serializable] public class Combatant {public int side,serial,tier,cx,cy,atk,defense,mov,rng,energy; public string id,role,faction,mode,motion; public float motionAt; public float hp,maxhp,x,y,heading,carry,step,attackAt,hitAt,deathAt,tx,ty; public bool moving; public Soldier[] members; public Ability[] skills; public string[] commands; }
 [Serializable] public class BattleFrame {
  public int stage,round,goal,winner;
  public float time,left;
  public string phase,reason;
  public Cell[] mines,obstacles,workFaces;
  public House[] houses;
  public CrewInfo[] corps;
  public Combatant[] actors;
  public string[] hand;
 }
 [Serializable] public class BattleConfig {public string faction,enemy; public int stage,seed; public string[] squad; }
}
