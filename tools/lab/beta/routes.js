// Stable IDs, checked against the v1.400 revision 741237d. Each campaign
// column corresponds to a region, in the order used by SECTORS.
const TrainingRoutes={
  union:{start:['U01','U06','U10','U16','U17'],boss:['U02','U08','U13','U09']},
  black_comet:{start:['B01','B06','B12','B15','B20'],boss:['B07','B14','B02','B08']},
  astra:{start:['A02','A07','A11','A15','A17'],boss:['A01','A13','A05','A09']},
  monarch:{start:['M02','M06','M13','M16','M20'],boss:['M07','M19','M05','M12']}
};

// The final player switches to the asymmetric company rosters. Fixed lesson
// lineups and archived LAB snapshots continue using the original IDs above.
const TrainingStarters=Object.fromEntries(Object.entries(TrainingRoutes).map(([id,plan])=>[id,plan.start]));
const FieldRoutes={
  union:{start:['U01','U04','U06','U10','U17'],boss:['U02','U08','U13','U09']},
  black_comet:{start:['B06','B15','B12','B19','B20'],boss:['B09','B14','B02','B08']},
  astra:{start:['A17','A02','A11','A15','A14'],boss:['A01','A13','A05','A09']},
  monarch:{start:['M06','M02','M13','M16','M10'],boss:['M07','M19','M05','M12']}
};
const SeasonRoutes=TrainingRoutes;

// Offsets in season order exclude the player. Each region uses all three
// rivals and consecutive stages never repeat, including across boundaries.
const seasonOpponents=[
  [2,1,3,1,2],
  [3,2,1,2,3],
  [1,3,2,3,1],
  [2,1,3,2,1]
].flat();
function seasonOpponent(faction,stage){
  const teams=Object.keys(SeasonRoutes);
  return teams[(teams.indexOf(faction)+seasonOpponents[stage-1])%teams.length];
}
