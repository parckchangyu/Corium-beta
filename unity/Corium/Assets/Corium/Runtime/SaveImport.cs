using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Corium.V2
{
    public sealed partial class CoriumClient
    {
        // Call after building the live roster, before ChooseFaction/ChooseStage
        // initialize their PlayerPrefs entries. Never merge with an existing save.
        void TryImportLegacy()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            try
            {
                if (HasLocalCampaign()) return;
                var bytes = new byte[1024];
                int size = CoriumReadLocal1796(bytes, bytes.Length);
                if (size < 1 || size >= bytes.Length) return;
                var data = JsonUtility.FromJson<Local1796>(System.Text.Encoding.UTF8.GetString(bytes, 0, size));
                if (!ValidLocal1796(data)) return;
                int consent = CoriumConfirmLocal1796(data.team, data.stage, data.cleared.Length);
                if (HasLocalCampaign()) return;
                if (consent != 1)
                {
                    PlayerPrefs.SetInt(ImportFlag, 1);
                    PlayerPrefs.Save();
                    return;
                }
                var created = new List<string>();
                try
                {
                    string slot = Prefix + Teams[data.team];
                    created.Add(slot);
                    PlayerPrefs.SetString(slot, string.Join(",", data.deck));
                    foreach (int id in data.cleared)
                    {
                        string key = ClearKey(id);
                        created.Add(key);
                        PlayerPrefs.SetInt(key, 1);
                    }
                    created.Add(Prefix + "team");
                    PlayerPrefs.SetInt(Prefix + "team", data.team);
                    created.Add(Prefix + "stage");
                    PlayerPrefs.SetInt(Prefix + "stage", data.stage);
                    created.Add(ImportFlag);
                    PlayerPrefs.SetInt(ImportFlag, 1);
                    PlayerPrefs.Save();
                }
                catch
                {
                    foreach (string key in created) PlayerPrefs.DeleteKey(key);
                    PlayerPrefs.Save();
                }
            }
            // A storage denial, unavailable browser API or unsupported record
            // cannot prevent launching a fresh local campaign.
            catch (Exception) { }
#endif
        }

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern int CoriumReadLocal1796([Out] byte[] destination, int capacity);
        [DllImport("__Internal")] static extern int CoriumConfirmLocal1796(int team, int stage, int cleared);

        [Serializable]
        sealed class Local1796
        {
            public int team = -1, stage = -1;
            public string[] deck = null;
            public int[] cleared = null;
        }

        const string ImportFlag = Prefix + "local1796";
        static string ClearKey(int id) => Prefix + Teams[(id-1)/20] + ".win." + ((id-1)%20+1);

        static bool HasLocalCampaign()
        {
            if (PlayerPrefs.HasKey(ImportFlag) || PlayerPrefs.HasKey(Prefix+"team") || PlayerPrefs.HasKey(Prefix+"stage")) return true;
            foreach (string faction in Teams) if (PlayerPrefs.HasKey(Prefix + faction)) return true;
            for (int i=1; i<=Teams.Length*20; i++) if (PlayerPrefs.HasKey(ClearKey(i))) return true;
            return false;
        }

        bool ValidLocal1796(Local1796 source)
        {
            if (source==null || (uint)source.team>=Teams.Length || source.stage<1 || source.stage>20 ||
                source.deck==null || source.deck.Length!=5 || source.cleared==null || source.cleared.Length>80) return false;
            string faction = Teams[source.team];
            var seen = new HashSet<string>();
            foreach (var id in source.deck)
                if (string.IsNullOrEmpty(id) || !seen.Add(id) || !roster.TryGetValue(id,out var elite) || elite.faction!=faction) return false;
            int previous=0;
            foreach (int id in source.cleared)
            {
                if (id<=previous || id>Teams.Length*20 || ((id-1)%5!=0 && id!=previous+1)) return false;
                previous=id;
            }
            // An untouched anonymous record is created even for cloud players.
            // Do not offer that record as if it were an account save.
            if (source.team!=0 || source.stage!=1 || source.cleared.Length!=0) return true;
            var initial = Array.Find(lobby.starters, entry => entry.faction==faction);
            if (initial?.ids==null || initial.ids.Length!=5) return false;
            for(int i=0;i<5;i++) if(source.deck[i]!=initial.ids[i]) return true;
            return false;
        }
#endif
    }
}
