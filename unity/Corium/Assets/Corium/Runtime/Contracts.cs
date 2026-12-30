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
 [Serializable] public class Soldier {public bool healing,melee; public int index; public float hp,maxhp,progress,attackAt,hitAt,deathAt,chipAt,tx,ty; }
 [Serializable] public class Combatant {
  public string skillId,impactResult;
  public float castSpan,sourceX,sourceY,windupAt,windupSpan;
  public bool forced;
 public int side,serial,tier,cx,cy,atk,defense,mov,rng,energy; public string id,role,faction,mode,motion; public float motionAt; public float hp,maxhp,x,y,heading,carry,step,attackAt,hitAt,deathAt,tx,ty; public bool moving,waiting; public Soldier[] members; public Ability[] skills; public string[] commands; }
 [Serializable] public class Signal {
  public int seq,side,tier,serial;
  public string kind,role;
  public float at,x,y,tx,ty;
  public bool elite;
 }
 [Serializable] public class StagePose {
  public int side,serial,member;
  public string id;
  public float x,y,lift,yaw,scale,pitch,roll,twist,dx,dy,dz;
  // Zero keeps legacy stage playback. Positive is the sampled rig fraction,
  // negative means this deployment has already settled on the board.
  public float ingress,shellRelease;
 }
 [Serializable] public class StageView {
  public float turn,x,y,width,height,air;
  public bool reduced,low,inspect,promoted;
  public int uniformLevel;
  public string selected;
  public StagePose[] poses;
 }
 [Serializable] public class BattleFrame {
  public int boardSize,viewSide,fieldId;
  public bool paused;
  public string matchMode;
  public StageView camera;
  public Signal[] signals;
  public float clock;
  public int stage,round,goal,winner,exchangeCost; public bool canExchange;
  public float time,left;
  public string phase,reason,captain;
  public Cell[] mines,obstacles,workFaces;
  public House[] houses;
  public CrewInfo[] corps;
  public Combatant[] actors;
  public string[] hand;
 }
 [Serializable] public class BattleConfig {public string faction,enemy; public int stage,seed; public string[] squad; }
}
