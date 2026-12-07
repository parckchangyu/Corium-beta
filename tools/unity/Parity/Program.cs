using Corium.Core;
using System.Text.Json;
if(args.Length!=1)throw new ArgumentException("Pass exported baseline folder");
using var doc=JsonDocument.Parse(File.ReadAllText(Path.Combine(args[0],"fixtures.json")));
using var stage1=JsonDocument.Parse(File.ReadAllText(Path.Combine(args[0],"stage1.json")));
var f=doc.RootElement;
int[] Ints(JsonElement e)=>e.EnumerateArray().Select(n=>n.GetInt32()).ToArray();
int I(JsonElement e,string name)=>e.GetProperty(name).GetInt32();
int[] A(JsonElement e,string name)=>Ints(e.GetProperty(name));
void Check(bool ok,string label){if(!ok)throw new InvalidOperationException(label);}
var boards=new Dictionary<int,GridRules>();int losChecks=0,rangeChecks=0,routeChecks=0,heightChecks=0;
foreach(var s in f.GetProperty("stages").EnumerateArray())
{
    var b=new GridRules(A(s,"mines"),A(s,"obstacles"));int n=I(s,"number");boards.Add(n,b);
    var valid=s.GetProperty("valid");var los=s.GetProperty("los");
    for(int i=0;i<64;i++)
    {
        Check(b.Valid(Cell.FromKey(i))==valid[i].GetBoolean(),$"valid {n}/{i}");
        string row=los[i].GetString();
        for(int j=0;j<64;j++){Check(b.LineOfSight(Cell.FromKey(i),Cell.FromKey(j))==(row[j]=='1'),$"LOS {n}/{i}/{j}");losChecks++;}
    }
}
foreach(var q in f.GetProperty("ranges").EnumerateArray())
{
    int stage=I(q,"stage"),origin=I(q,"origin"),range=I(q,"range");var b=boards[stage];var p=Cell.FromKey(origin);
    Check(b.AttackCells(p,range,true).Select(x=>x.Key).SequenceEqual(A(q,"basic")),$"Basic range {stage}/{origin}/{range}");
    Check(b.AttackCells(p,range).Select(x=>x.Key).SequenceEqual(A(q,"skill")),$"Skill range {stage}/{origin}/{range}");rangeChecks++;
}
foreach(var q in f.GetProperty("routes").EnumerateArray())
{
    int origin=I(q,"origin"),site=I(q,"site");bool allow=q.GetProperty("allow").GetBoolean();
    var got=boards[1].Routes(Cell.FromKey(origin),I(q,"movement"),site,A(q,"enemies"),A(q,"occupied"),allow);
    var expected=q.GetProperty("routes");Check(got.Count==expected.GetArrayLength(),"Route count");
    foreach(var r in expected.EnumerateArray())Check(got.TryGetValue(I(r,"key"),out var route)&&route.Select(x=>x.Key).SequenceEqual(A(r,"path")),$"Route {origin}/{site}/{allow}/{I(r,"key")}");
    routeChecks++;
}
for(int site=0;site<4;site++)Check(GridRules.Border(site).Select(c=>c.Key).SequenceEqual(Ints(f.GetProperty("borders")[site])),"Border");
var heights=A(stage1.RootElement,"heights");
foreach(var q in f.GetProperty("heights").EnumerateArray())
{
    double x=q.GetProperty("x").GetDouble(),y=q.GetProperty("y").GetDouble(),h=q.GetProperty("h").GetDouble();
    Check(Math.Abs(FieldGeometry.HeightAt(heights,x,y)-h)<1e-9,$"Height {x}/{y}");heightChecks++;
}
int economyCases=EconomyParity.Run(args[0]);
Console.WriteLine($"PASS: 20 stages, {losChecks} LOS, {rangeChecks} range pairs (basic + skill), {routeChecks} exact route sets, {heightChecks} heights, 4 borders, {economyCases} economy/rule cases. Partial core parity; not full battle parity.");
