using Corium.Core;
using System.Text.Json;

internal static class EconomyParity
{
    public static int Run(string directory)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory,"economy-fixtures.json")));
        var f=doc.RootElement;
        int I(JsonElement e,string n)=>e.GetProperty(n).GetInt32();
        double D(JsonElement e,string n)=>e.GetProperty(n).GetDouble();
        bool B(JsonElement e,string n)=>e.GetProperty(n).GetBoolean();
        string S(JsonElement e,string n)=>e.GetProperty(n).GetString();
        int[] Ints(JsonElement e)=>e.EnumerateArray().Select(x=>x.GetInt32()).ToArray();
        string[] Strings(JsonElement e)=>e.EnumerateArray().Select(x=>x.GetString()).ToArray();
        int count=0;
        void Check(bool ok,string label){if(!ok)throw new InvalidOperationException("Economy parity: "+label);}
        bool Near(double a,double b)=>Math.Abs(a-b)<1e-8;
        var capacity=Ints(f.GetProperty("capacity"));
        var expansion=Ints(f.GetProperty("expansionCosts"));
        foreach(var q in f.GetProperty("costs").EnumerateArray()){
            Check(EconomyRules.DeployCost(I(q,"base"),B(q,"discount"),D(f,"redeployRate"))==I(q,"expected"),"deploy cost");count++;
        }
        foreach(var q in f.GetProperty("recalls").EnumerateArray()){
            Check(EconomyRules.RecallRemaining(I(q,"next"),I(q,"round"))==I(q,"remaining"),"recall cooldown");
            Check(EconomyRules.CanRedeploy(I(q,"next"),I(q,"round"))==B(q,"allowed"),"redeploy eligibility");count++;
        }
        foreach(var q in f.GetProperty("sites").EnumerateArray()){
            var s=q.GetProperty("specified");
            Check(EconomyRules.InitialCarrierSites(D(q,"roll"),s.ValueKind==JsonValueKind.Null?null:Ints(s)).SequenceEqual(Ints(q.GetProperty("expected"))),"initial carrier sites");count++;
        }
        foreach(var q in f.GetProperty("hits").EnumerateArray()){
            var side=new SideEconomy(D(q,"ore"),D(q,"hp"),D(q,"remainder"));
            var damage=side.ApplyCarrierDamage(D(q,"power"));
            Check(Near(side.CarrierHp,D(q,"afterHp"))&&Near(side.Corium,D(q,"afterOre"))&&Near(side.HullLossRemainder,D(q,"afterRemainder"))&&Near(damage,D(q,"damage"))&&Near(side.HullOreLost,D(q,"lost")),"carrier damage/ore loss");count++;
        }
        foreach(var q in f.GetProperty("outcomes").EnumerateArray()){
            var outcome=EconomyRules.ResolveOutcome(D(q,"home"),D(q,"away"),D(q,"homeHull"),D(q,"awayHull"),D(f,"goal"));
            Check(outcome.Winner==I(q,"winner")&&outcome.Reason==S(q,"reason"),"match result");count++;
        }
        foreach(var q in f.GetProperty("trooperHits").EnumerateArray()){
            Check(Near(EconomyRules.TrooperHealthAfterDamage(D(q,"hp"),D(q,"amount"),B(q,"foreman"),B(q,"immune")),D(q,"expected")),"trooper damage/foreman protection");count++;
        }
        foreach(var q in f.GetProperty("upgrades").EnumerateArray()){
            var side=new SideEconomy(D(q,"corium"),1600);
            int index=I(q,"index"),level=I(q,"level");side.Upgrades[index]=level;
            var expectedPrice=q.GetProperty("price");
            var price=EconomyRules.UpgradePrice(index,level,expansion);
            Check(price==(expectedPrice.ValueKind==JsonValueKind.Null?(int?)null:expectedPrice.GetInt32()),"upgrade price");
            var crew=new[]{new CrewHealth(0,15,35),new CrewHealth(0,0,35),new CrewHealth(1,10,35)};
            var success=side.TryUpgrade(0,index,B(q,"pause"),S(q,"phase"),expansion,D(f,"hpPerLevel"),crew);
            Check(success==B(q,"success")&&Near(side.Corium,D(q,"afterOre"))&&Near(side.Spent,D(q,"spent"))&&side.Upgrades.SequenceEqual(Ints(q.GetProperty("levels"))),"upgrade transaction");
            int i=0;foreach(var t in q.GetProperty("crew").EnumerateArray()){
                Check(crew[i].Side==I(t,"side")&&Near(crew[i].Hp,D(t,"hp"))&&Near(crew[i].MaxHp,D(t,"maxhp")),"upgrade living crew");i++;
            }
            var expectedCapacity=q.GetProperty("capacity");
            if(expectedCapacity.ValueKind!=JsonValueKind.Null)
                Check(side.TroopCapacity(capacity)==expectedCapacity.GetInt32(),"troop capacity");
            count++;
        }
        foreach(var q in f.GetProperty("draws").EnumerateArray()){
            var hand=Strings(q.GetProperty("hand")).ToList();var library=Strings(q.GetProperty("library")).ToList();
            EconomyRules.Draw(hand,library);
            Check(hand.SequenceEqual(Strings(q.GetProperty("afterHand")))&&library.SequenceEqual(Strings(q.GetProperty("afterLibrary"))),"draw order/hand limit");count++;
        }
        return count;
    }
}
