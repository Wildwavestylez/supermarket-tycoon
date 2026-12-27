import { activeCategories, CATEGORIES, ensureInventory, stockTotal } from "./economy.js?v=20261227-balance1";
import { STORE_FORMATS } from "./stores.js?v=20261227-balance1";

export const WAREHOUSE_COST = 450000;
export const WAREHOUSE_CAPACITY = 30000;
export const TRUCK_COST = 350000;
export const TRUCK_CAPACITY = 3000;
export const TRUCK_SPEED_KMH = 55;
export const WAREHOUSE_UNIT_COST = 17;
export const WAREHOUSE_DELIVERY_FEE = 1500;

export const CARGO_PRESETS = {
  all: { name: "Všechno podle potřeby", categories: Object.keys(CATEGORIES) },
  food: { name: "Potraviny a čerstvé", categories: ["basic", "fresh"] },
  drinksFrozen: { name: "Nápoje a mražené", categories: ["drinks", "frozen"] },
  nonfood: { name: "Non-food a prémiové", categories: ["household", "premium"] }
};

export function ensureLogistics(state) {
  state.warehouses ||= [];
  state.trucks ||= [];
  if (state.autoDispatch === undefined) state.autoDispatch = true;
  for (const warehouse of state.warehouses) {
    warehouse.inventory ||= {};
    for (const id of Object.keys(CATEGORIES)) warehouse.inventory[id] ||= 0;
    warehouse.pendingDeliveries ||= [];
  }
  return state;
}

export function warehouseStock(warehouse) {
  return Object.values(warehouse.inventory || {}).reduce((sum, units) => sum + units, 0);
}

export function createWarehouse(lat, lon) {
  return {
    id: `warehouse-${Date.now()}`,
    name: "Sklad",
    lat,
    lon,
    capacity: WAREHOUSE_CAPACITY,
    inventory: Object.fromEntries(Object.keys(CATEGORIES).map(id => [id, 0])),
    pendingDeliveries: []
  };
}

export function orderToWarehouse(state, warehouse) {
  ensureLogistics(state);
  const pending = warehouse.pendingDeliveries.reduce((sum, delivery) => sum + delivery.units, 0);
  let units = Math.floor(warehouse.capacity * 0.85 - warehouseStock(warehouse) - pending);
  const affordable = Math.floor((state.cash - WAREHOUSE_DELIVERY_FEE) / WAREHOUSE_UNIT_COST);
  units = Math.min(units, affordable);
  if (units < 500) return null;
  const distribution = {};
  for (const [id, category] of Object.entries(CATEGORIES)) {
    distribution[id] = Math.round(units * category.share);
  }
  const delivery = {
    units,
    distribution,
    cost: units * WAREHOUSE_UNIT_COST + WAREHOUSE_DELIVERY_FEE,
    eta: state.day + (state.dayProgress || 0) + 0.5
  };
  state.cash -= delivery.cost;
  warehouse.pendingDeliveries.push(delivery);
  return delivery;
}

export function buyTruck(state, warehouse) {
  ensureLogistics(state);
  if (state.cash < TRUCK_COST) return null;
  state.cash -= TRUCK_COST;
  const truck = {
    id: `truck-${Date.now()}-${state.trucks.length}`,
    name: `Kamion ${state.trucks.length + 1}`,
    warehouseId: warehouse.id,
    lat: warehouse.lat,
    lon: warehouse.lon,
    capacity: TRUCK_CAPACITY,
    status: "idle",
    cargo: {},
    destinationStoreId: null,
    from: null,
    to: null,
    progress: 0,
    tripDays: 0
  };
  state.trucks.push(truck);
  return truck;
}

function distanceKm(a, b) {
  const lat = (a.lat - b.lat) * 111.32;
  const lon = (a.lon - b.lon) * 111.32 * Math.cos(a.lat * Math.PI / 180);
  return Math.hypot(lat, lon);
}

export function dispatchTruck(state, warehouse, store, presetId = "all") {
  ensureLogistics(state);
  ensureInventory(store);
  const truck = state.trucks.find(item => item.warehouseId === warehouse.id && item.status === "idle");
  if (!truck) return null;
  const format = STORE_FORMATS[store.formatId];
  const freeSpace = Math.max(0, format.inventoryCapacity - stockTotal(store));
  let remaining = Math.min(truck.capacity, freeSpace);
  if (remaining < 50) return null;
  const preset = CARGO_PRESETS[presetId] || CARGO_PRESETS.all;
  const active = activeCategories(store).filter(category => preset.categories.includes(category.id));
  if (!active.length) return null;
  const totalShare = active.reduce((sum, category) => sum + category.share, 0);
  const cargo = {};
  for (const category of active) {
    const wanted = Math.round(remaining * category.share / totalShare);
    const loaded = Math.min(wanted, Math.floor(warehouse.inventory[category.id] || 0));
    if (loaded > 0) cargo[category.id] = loaded;
  }
  const loadedUnits = Object.values(cargo).reduce((sum, units) => sum + units, 0);
  if (loadedUnits < 50) return null;
  for (const [id, units] of Object.entries(cargo)) warehouse.inventory[id] -= units;
  const km = Math.max(0.5, distanceKm(warehouse, store));
  truck.status = "toStore";
  truck.cargo = cargo;
  truck.destinationStoreId = store.id;
  truck.from = { lat: warehouse.lat, lon: warehouse.lon };
  truck.to = { lat: store.lat, lon: store.lon };
  truck.progress = 0;
  // One game day represents 16 opening hours.
  truck.tripDays = Math.max(0.01, km / TRUCK_SPEED_KMH / 16);
  truck.distanceKm = km;
  return truck;
}

export function processLogistics(state, dtDays) {
  ensureLogistics(state);
  const now = state.day + (state.dayProgress || 0);
  for (const warehouse of state.warehouses) {
    warehouse.pendingDeliveries = warehouse.pendingDeliveries.filter(delivery => {
      if (delivery.eta > now) return true;
      for (const [id, units] of Object.entries(delivery.distribution)) {
        warehouse.inventory[id] = (warehouse.inventory[id] || 0) + units;
      }
      return false;
    });
  }

  if (state.autoDispatch && state.warehouses.length && state.trucks.length) {
    for (const store of state.stores) {
      ensureInventory(store);
      const format = STORE_FORMATS[store.formatId];
      if (stockTotal(store) < format.inventoryCapacity * 0.35 &&
          !state.trucks.some(truck => truck.destinationStoreId === store.id && truck.status === "toStore")) {
        dispatchTruck(state, state.warehouses[0], store, "all");
      }
    }
  }

  for (const truck of state.trucks) {
    if (truck.status === "idle") continue;
    truck.progress += dtDays / Math.max(0.01, truck.tripDays);
    const t = Math.min(1, truck.progress);
    truck.lat = truck.from.lat + (truck.to.lat - truck.from.lat) * t;
    truck.lon = truck.from.lon + (truck.to.lon - truck.from.lon) * t;
    if (truck.progress < 1) continue;
    if (truck.status === "toStore") {
      const store = state.stores.find(item => item.id === truck.destinationStoreId);
      if (store) {
        ensureInventory(store);
        for (const [id, units] of Object.entries(truck.cargo)) store.inventory[id] += units;
      }
      truck.cargo = {};
      const warehouse = state.warehouses.find(item => item.id === truck.warehouseId);
      truck.status = "returning";
      truck.from = { lat: truck.lat, lon: truck.lon };
      truck.to = { lat: warehouse.lat, lon: warehouse.lon };
      truck.progress = 0;
    } else {
      truck.status = "idle";
      truck.destinationStoreId = null;
      truck.progress = 0;
    }
  }
}
