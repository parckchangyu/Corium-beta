using System;
using System.Collections.Generic;
namespace Corium.Core
{
    // Port of v1.241 grid primitives. No dependency on Unity or presentation.
    public readonly struct Cell : IEquatable<Cell>
    {
        public readonly int X, Y;
        public Cell(int x, int y) { X=x; Y=y; }
        public int Key => Y*8+X;
        public bool InBounds => X>=0 && Y>=0 && X<8 && Y<8;
        public static Cell FromKey(int key)
        {
            if(key<0||key>=64) throw new ArgumentOutOfRangeException(nameof(key));
            return new Cell(key%8,key/8);
        }
        public bool Equals(Cell b)=>X==b.X&&Y==b.Y;
        public override bool Equals(object b)=>b is Cell c&&Equals(c);
        public override int GetHashCode()=>unchecked(X*397^Y);
        public override string ToString()=>$"({X},{Y})";
    }
    public sealed class GridRules
    {
        private readonly HashSet<int> blocked, rocks;
        public GridRules(IEnumerable<int> mines, IEnumerable<int> obstacles, IEnumerable<int> walls=null, IEnumerable<int> rockCells=null)
        {
            blocked=new HashSet<int>();
            foreach(var key in mines) { Cell.FromKey(key); blocked.Add(key); }
            foreach(var key in obstacles) { Cell.FromKey(key); blocked.Add(key); }
            if(walls!=null)foreach(var key in walls) { Cell.FromKey(key); blocked.Add(key); }
            rocks=rockCells==null?new HashSet<int>():new HashSet<int>(rockCells);
        }
        public bool Blocked(Cell p)=>p.InBounds&&blocked.Contains(p.Key);
        public bool Valid(Cell p)=>p.InBounds&&!Blocked(p);
        public static int Distance(Cell a,Cell b)=>Math.Abs(a.X-b.X)+Math.Abs(a.Y-b.Y);
        public static int AttackDistance(Cell a,Cell b)=>Math.Max(Math.Abs(a.X-b.X),Math.Abs(a.Y-b.Y));
        public static bool BasicAttackInRange(Cell a,Cell b,double range)
        {
            int dx=Math.Abs(a.X-b.X),dy=Math.Abs(a.Y-b.Y);
            return Math.Max(dx,dy)<=range&&(range<=2||dx==0||dy==0);
        }
        public static Cell[] Border(int site)
        {
            if(site<0||site>3)throw new ArgumentOutOfRangeException(nameof(site));
            var cells=new Cell[4];
            for(int i=2;i<=5;i++) cells[i-2]=site==0?new Cell(i,7):site==1?new Cell(7,i):site==2?new Cell(i,0):new Cell(0,i);
            return cells;
        }
        public bool LineOfSight(Cell a,Cell b,bool rockEndpoint=false)
        {
            if(!Valid(b)&&!(rockEndpoint&&b.InBounds&&rocks.Contains(b.Key)))return false;
            int dx=Math.Abs(b.X-a.X),dy=Math.Abs(b.Y-a.Y),sx=Math.Sign(b.X-a.X),sy=Math.Sign(b.Y-a.Y);
            int x=a.X,y=a.Y,ix=0,iy=0;
            while(ix<dx||iy<dy)
            {
                int cross=(2*ix+1)*dy-(2*iy+1)*dx;
                if(cross==0)
                {
                    if(Blocked(new Cell(x+sx,y))&&Blocked(new Cell(x,y+sy)))return false;
                    x+=sx;y+=sy;ix++;iy++;
                }
                else if(cross<0){x+=sx;ix++;}
                else{y+=sy;iy++;}
                if(Blocked(new Cell(x,y))&&!(rockEndpoint&&x==b.X&&y==b.Y))return false;
            }
            return true;
        }
        public List<Cell> AttackCells(Cell origin,double range,bool basic=false)
        {
            var cells=new List<Cell>();int r=(int)Math.Floor(range);
            for(int y=Math.Max(0,origin.Y-r);y<=Math.Min(7,origin.Y+r);y++)
                for(int x=Math.Max(0,origin.X-r);x<=Math.Min(7,origin.X+r);x++)
                {
                    var p=new Cell(x,y);
                    if(LineOfSight(origin,p)&&(!basic||BasicAttackInRange(origin,p,range)))cells.Add(p);
                }
            return cells;
        }
        // Caller supplies the planned origin/stat and occupancy. Preserve
        // movementRoutes() tie order and second-pass friendly transit.
        public Dictionary<int,Cell[]> Routes(Cell origin,double movement,int site,IEnumerable<int> enemies,IEnumerable<int> occupied,bool allowFriendlyTransit=true)
        {
            if(!origin.InBounds||site<0||site>3)throw new ArgumentException("Invalid origin/site");
            var hostile=new HashSet<int>(enemies);var all=new HashSet<int>(occupied);all.UnionWith(hostile);
            var result=Reachable(all);
            if(allowFriendlyTransit&&all.Count!=hostile.Count)
                foreach(var pair in Reachable(hostile))if(!result.ContainsKey(pair.Key))result.Add(pair.Key,pair.Value);
            return result;
            Dictionary<int,Cell[]> Reachable(HashSet<int> blockers)
            {
                var found=new Dictionary<int,Cell[]> {{origin.Key,Array.Empty<Cell>()}};
                var queue=new List<Cell>{origin};
                for(int i=0;i<queue.Count;i++)
                {
                    var at=queue[i];var path=found[at.Key];
                    if(path.Length>=Math.Floor(movement))continue;
                    var next=new[]{new Cell(at.X+1,at.Y),new Cell(at.X-1,at.Y),new Cell(at.X,at.Y+1),new Cell(at.X,at.Y-1)};
                    if(site>=2)Array.Reverse(next);
                    foreach(var cell in next)
                    {
                        if(!Valid(cell)||blockers.Contains(cell.Key)||found.ContainsKey(cell.Key))continue;
                        var route=new Cell[path.Length+1];Array.Copy(path,route,path.Length);route[path.Length]=cell;
                        found.Add(cell.Key,route);queue.Add(cell);
                    }
                }
                return found;
            }
        }
    }
    public static class FieldGeometry
    {
        public static double Smooth(double t){t=Math.Max(0,Math.Min(1,t));return t*t*(3-2*t);}
        public static double HeightAt(int[] heights,double x,double y)
        {
            if(heights.Length!=64)throw new ArgumentException("64 heights required");
            if(x<=0||y<=0||x>=7||y>=7)return 0;
            int i=(int)Math.Floor(x),j=(int)Math.Floor(y);
            double u=Smooth((x-i-.15)/.70),v=Smooth((y-j-.15)/.70);
            return (heights[j*8+i]*(1-u)+heights[j*8+i+1]*u)*(1-v)+(heights[(j+1)*8+i]*(1-u)+heights[(j+1)*8+i+1]*u)*v;
        }
        public static int SiteDelta(int from,int to)=>((to-from+6)%4)-2;
        public static bool LegalRelocation(int own,int enemy,int target)=>target>=0&&target<4&&target!=enemy&&Math.Abs(SiteDelta(own,target))==1;
        public static (double x,double z) CarrierPosition(double site)
        {
            double a=site*Math.PI/2,s=Math.Sin(a),c=Math.Cos(a);
            double r=5.15/Math.Pow(Math.Pow(Math.Abs(s),5)+Math.Pow(Math.Abs(c),5),.2);
            return (r*s,r*c);
        }
    }
}
