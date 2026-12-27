// Population catchment estimation will reuse the WorldPop tile approach from
// World, but incrementally: decoded tiles cached once, row prefix sums, and
// only boundary tiles recalculated when a catchment changes.
export function estimateCatchmentCustomers(store) {
  // Temporary placeholder until population tiles are connected.
  return Math.round(store.catchmentRadiusM * 0.55);
}
