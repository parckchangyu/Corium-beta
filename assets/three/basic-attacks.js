// Season 1 basic attack reach. The roster builder and isolated GLB previews
// share this table. Target distance and temporary skill ranges are unrelated.
const ranged=Object.freeze({
  U04:2,U09:3,U10:2,U11:2,U12:3,U13:2,U14:2,U15:2,U17:2,
  B09:3,B10:2,B11:2,B18:2,B19:2,
  A03:2,A09:3,A10:2,A12:3,A13:2,A14:2,A15:2,A17:2,A19:2,A20:2,
  M12:3,M13:2
});
export const basicRange=id=>ranged[id]??1;
