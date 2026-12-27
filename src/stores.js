export const STORE_FORMATS = {
  cornerShop: {
    id: "cornerShop",
    name: "Obchůdek na rohu",
    catchmentRadiusM: 650,
    openingCost: 180000,
    dailyFixedCost: 4200,
    capacityCustomersPerDay: 420
  }
};

export function createStore(formatId, lat, lon) {
  const format = STORE_FORMATS[formatId];
  return {
    id: `store-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    formatId,
    name: format.name,
    lat,
    lon,
    catchmentRadiusM: format.catchmentRadiusM,
    priceLevel: 1,
    assortmentLevel: 1,
    staff: 2,
    checkouts: 1,
    openedDay: 1
  };
}
