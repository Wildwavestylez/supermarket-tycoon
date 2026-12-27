// Warehouses, trucks and store replenishment will live here.
export function estimateDeliveryCost(distanceKm, pallets) {
  return Math.round(distanceKm * 28 + pallets * 90);
}
