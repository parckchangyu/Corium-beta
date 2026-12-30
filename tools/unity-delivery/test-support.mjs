// Isolate the original 30 s squad movement / logistics scenarios from early
// round termination. A pending off-board air strike cannot hit a unit, occupy
// a tile, adjust initiative or influence the combat planner. Tests of phase
// behavior itself must run without this fixture.
export function coveringFlight(state){
  state.wings.push({source:{side:0},tiles:[{x:-1,y:-1}],at:state.elapsed+30});
}
