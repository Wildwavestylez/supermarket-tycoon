export const STORE_FORMATS = {
  cornerShop: {
    id: "cornerShop",
    name: "Obchůdek na rohu",
    catchmentRadiusM: 650,
    openingCost: 180000,
    upgradeCost: 650000,
    nextFormatId: "smallSupermarket",
    capacityCustomersPerDay: 420,
    averageBasket: 240,
    dailyRent: 1800,
    dailyUtilities: 450,
    inventoryCapacity: 2500,
    itemsPerBasket: 8
  },
  smallSupermarket: {
    id: "smallSupermarket",
    name: "Malý supermarket",
    catchmentRadiusM: 1100,
    openingCost: 650000,
    upgradeCost: 2500000,
    nextFormatId: "supermarket",
    capacityCustomersPerDay: 950,
    averageBasket: 380,
    dailyRent: 6500,
    dailyUtilities: 1600,
    inventoryCapacity: 6000,
    itemsPerBasket: 12
  },
  supermarket: {
    id: "supermarket",
    name: "Supermarket",
    catchmentRadiusM: 1800,
    openingCost: 2500000,
    upgradeCost: 9000000,
    nextFormatId: "hypermarket",
    capacityCustomersPerDay: 2200,
    averageBasket: 520,
    dailyRent: 16000,
    dailyUtilities: 4200,
    inventoryCapacity: 15000,
    itemsPerBasket: 16
  },
  hypermarket: {
    id: "hypermarket",
    name: "Hypermarket",
    catchmentRadiusM: 3200,
    openingCost: 9000000,
    upgradeCost: null,
    nextFormatId: null,
    capacityCustomersPerDay: 5500,
    averageBasket: 720,
    dailyRent: 45000,
    dailyUtilities: 12000,
    inventoryCapacity: 40000,
    itemsPerBasket: 22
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
    reputation: 55,
    awareness: 0.7,
    marketingDaily: 0,
    inventory: { basic: 700, fresh: 400, drinks: 0, frozen: 0, household: 0, premium: 0 },
    pendingDeliveries: [],
    autoOrder: true,
    openedDay: 1,
    lastReport: null
  };
}
