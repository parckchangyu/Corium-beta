using System;
using System.Collections.Generic;

namespace Corium.Core
{
    // Deterministic rules ported from the pinned v1.241 JS. Rendering and
    // input never mutate these rules. The remaining match simulation is separate.
    public static class EconomyRules
    {
        public static int RoundEliteCost(double amount) =>
            amount > 0 ? Math.Max(5, 5 * (int)Math.Floor(amount / 5 + .5)) : 0;
        public static int DeployCost(int baseCost, bool discount, double rate) =>
            discount ? RoundEliteCost(baseCost * rate) : baseCost;
        public static int RecallRemaining(int nextRound, int round) =>
            Math.Max(0, nextRound - round);
        public static bool CanRedeploy(int nextRound, int round) => nextRound <= round;
        public static int[] InitialCarrierSites(double roll, int[] specified = null)
        {
            if (specified != null) return (int[])specified.Clone();
            if (roll < 0 || roll >= 1 || double.IsNaN(roll))
                throw new ArgumentOutOfRangeException(nameof(roll));
            int home = (int)Math.Floor(roll * 4);
            return new[] { home, (home + 2) % 4 };
        }

        public static int? UpgradePrice(int index, int level, IReadOnlyList<int> expansionCosts)
        {
            if (level < 0) throw new ArgumentOutOfRangeException(nameof(level));
            if (index == 2) return level < expansionCosts.Count ? expansionCosts[level] : (int?)null;
            if ((index != 0 && index != 1) || level >= 10) return null;
            return (int)Math.Floor(100 * Math.Pow(1.35, level) / 10 + .5) * 10;
        }
        public static bool CanManageField(bool paused, string phase) =>
            !paused && (phase == "command" || phase == "action");
        public static double TrooperHealthAfterDamage(double health, double amount, bool foreman, bool immune)
        {
            if (health > 0 && !immune) return Math.Max(foreman ? 1 : 0, health - amount);
            return health;
        }

        public static (double Hp, double Ore, double Remainder, double Damage, double Lost)
            CarrierDamage(double hp, double ore, double remainder, double power)
        {
            double actual = Math.Max(0, Math.Min(hp, power));
            if (actual == 0) return (hp, ore, remainder, 0, 0);
            double accrued = remainder + actual * .25;
            double whole = Math.Floor(accrued + 1e-9);
            double lost = Math.Min(ore, whole);
            double remainingOre = ore - lost;
            return (hp - actual, remainingOre, remainingOre > 0 ? Math.Max(0, accrued - whole) : 0, actual, lost);
        }

        public static (int Winner, string Reason) ResolveOutcome(double home, double away,
            double homeHull, double awayHull, double goal)
        {
            if (homeHull <= 0 || awayHull <= 0)
                return homeHull <= 0 && awayHull <= 0 ? (2, "both-carriers-lost") :
                    (homeHull <= 0 ? 1 : 0, "carrier-destroyed");
            bool reached = Math.Max(home, away) >= goal;
            int winner = home == away ? 2 : home > away ? 0 : 1;
            return (winner, reached ? (winner == 2 ? "simultaneous-equal-goal" : "ore-goal") :
                (winner == 2 ? "round-score-tie" : "round-score"));
        }
        public static bool ShouldEndImmediately(double home, double away, double homeHull,
            double awayHull, double goal) =>
            homeHull <= 0 || awayHull <= 0 || home >= goal || away >= goal;

        public static void Draw<T>(List<T> hand, List<T> library)
        {
            if (hand.Count >= 3 || library.Count == 0) return;
            hand.Add(library[0]); library.RemoveAt(0);
        }
    }

    // Economic state is owned by the match simulation, not the Unity view.
    public sealed class CrewHealth
    {
        public int Side;
        public double Hp, MaxHp;
        public CrewHealth(int side, double hp, double maxHp) { Side = side; Hp = hp; MaxHp = maxHp; }
    }
    public sealed class SideEconomy
    {
        public double Corium { get; private set; }
        public double Spent { get; private set; }
        public double CarrierHp { get; private set; }
        public double HullOreLost { get; private set; }
        public double HullLossRemainder { get; private set; }
        public int[] Upgrades { get; } = new int[3];
        public SideEconomy(double corium, double carrierHp, double remainder = 0)
        { Corium = corium; CarrierHp = carrierHp; HullLossRemainder = remainder; }
        public void Spend(double amount) { Corium -= amount; Spent += amount; }
        public double ApplyCarrierDamage(double power)
        {
            var hit = EconomyRules.CarrierDamage(CarrierHp, Corium, HullLossRemainder, power);
            CarrierHp = hit.Hp; Corium = hit.Ore; HullLossRemainder = hit.Remainder;
            HullOreLost += hit.Lost;
            return hit.Damage;
        }
        public int TroopCapacity(IReadOnlyList<int> capacity) => capacity[Upgrades[2]];
        public bool TryUpgrade(int side, int index, bool paused, string phase,
            IReadOnlyList<int> expansionCosts, double hpPerLevel, IEnumerable<CrewHealth> crew)
        {
            if (index < 0 || index >= Upgrades.Length) return false;
            var price = EconomyRules.UpgradePrice(index, Upgrades[index], expansionCosts);
            if (!EconomyRules.CanManageField(paused, phase) || !price.HasValue || Corium < price.Value) return false;
            Spend(price.Value); Upgrades[index]++;
            if (index == 0)
                foreach (var t in crew)
                    if (t.Side == side && t.Hp > 0) { t.MaxHp += hpPerLevel; t.Hp += hpPerLevel; }
            return true;
        }
    }
}
