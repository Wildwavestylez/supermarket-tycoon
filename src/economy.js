import { STORE_FORMATS } from "./stores.js?v=20261227-growth1";
import { estimateCatchmentCustomers } from "./population.js?v=20261227-growth1";

export const ASSORTMENTS = [
  { level: 1, name: "Základní potraviny", demand: 0.9, basket: 0.95, dailyCost: 350 },
  { level: 2, name: "Čerstvé potraviny", demand: 1.05, basket: 1.08, dailyCost: 900 },
  { level: 3, name: "Domácnost a drogerie", demand: 1.18, basket: 1.2, dailyCost: 1800 },
  { level: 4, name: "Plný supermarket", demand: 1.32, basket: 1.35, dailyCost: 3400 }
];

export const CATEGORIES = {
  basic: { name: "Potraviny", share: 0.42, spoilagePerDay: 0.003, minAssortment: 1 },
  fresh: { name: "Čerstvé", share: 0.24, spoilagePerDay: 0.025, minAssortment: 1 },
  drinks: { name: "Nápoje", share: 0.12, spoilagePerDay: 0.001, minAssortment: 2 },
  frozen: { name: "Mražené", share: 0.08, spoilagePerDay: 0.002, minAssortment: 2 },
  household: { name: "Non-food", share: 0.09, spoilagePerDay: 0.001, minAssortment: 3 },
  premium: { name: "Prémiové", share: 0.05, spoilagePerDay: 0.005, minAssortment: 4 }
};

export const UNIT_COST = 20;
export const DELIVERY_FEE = 900;
export const DELIVERY_LEAD_DAYS = 0.35;

export function assortmentFor(store) {
  return ASSORTMENTS.find(item => item.level === store.assortmentLevel) || ASSORTMENTS[0];
}

export function ensureInventory(store) {
  store.inventory ||= { basic: 700, fresh: 400, drinks: 0, frozen: 0, household: 0, premium: 0 };
  for (const id of Object.keys(CATEGORIES)) store.inventory[id] ||= 0;
  store.pendingDeliveries ||= [];
  if (store.autoOrder === undefined) store.autoOrder = true;
  return store;
}

export function activeCategories(store) {
  const active = Object.entries(CATEGORIES)
    .filter(([, category]) => store.assortmentLevel >= category.minAssortment);
  const totalShare = active.reduce((sum, [, category]) => sum + category.share, 0);
  return active.map(([id, category]) => ({ id, ...category, share: category.share / totalShare }));
}

export function stockTotal(store) {
  ensureInventory(store);
  return Object.values(store.inventory).reduce((sum, units) => sum + units, 0);
}

export function pendingUnits(store) {
  ensureInventory(store);
  return store.pendingDeliveries.reduce((sum, delivery) => sum + delivery.units, 0);
}

function stockAvailability(store) {
  const format = STORE_FORMATS[store.formatId];
  let weighted = 0;
  for (const category of activeCategories(store)) {
    const healthyStock = format.inventoryCapacity * category.share * 0.25;
    weighted += category.share * Math.min(1, store.inventory[category.id] / Math.max(1, healthyStock));
  }
  return Math.max(0.05, weighted);
}

function distanceM(a, b) {
  const lat = (a.lat - b.lat) * 111320;
  const lon = (a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180);
  return Math.hypot(lat, lon);
}

function circleOverlapFraction(r1, r2, d) {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.min(1, (Math.min(r1, r2) / r1) ** 2);
  const a1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const a2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const a3 = 0.5 * Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)));
  return Math.max(0, Math.min(1, (a1 + a2 - a3) / (Math.PI * r1 * r1)));
}

export function effectivePopulation(store, allStores = [store], competitors = [], contextDay = 0) {
  const population = estimateCatchmentCustomers(store);
  let sharedFraction = 0;
  for (const other of allStores) {
    if (other === store || other.id === store.id) continue;
    const overlap = circleOverlapFraction(store.catchmentRadiusM, other.catchmentRadiusM, distanceM(store, other));
    // Overlapped residents split their shopping between the two stores.
    sharedFraction += overlap * 0.5;
  }
  for (const competitor of competitors) {
    const overlap = circleOverlapFraction(store.catchmentRadiusM, competitor.catchmentRadiusM, distanceM(store, competitor));
    const priceAdvantage = Math.max(0.7, Math.min(1.3, store.priceLevel / competitor.priceLevel));
    const promoBoost = contextDay && competitor.promoUntilDay >= contextDay ? 0.15 : 0;
    sharedFraction += overlap * (competitor.strength + promoBoost) * priceAdvantage;
  }
  return Math.round(population * Math.max(0.15, 1 - Math.min(0.85, sharedFraction)));
}

export function simulateStoreDay(store, allStores = [store], context = {}) {
  ensureInventory(store);
  const format = STORE_FORMATS[store.formatId];
  const assortment = assortmentFor(store);
  const potential = effectivePopulation(store, allStores, context.competitors || [], context.day || 0);
  const priceFactor = Math.pow(store.priceLevel, -3.2);
  const reputationFactor = 0.8 + (store.reputation ?? 55) / 250;
  const formatDemand = { cornerShop: 1, smallSupermarket: 1.3, supermarket: 1.7, hypermarket: 2.2 }[store.formatId] || 1;
  // Small places give one shop a larger share of residents; big cities have
  // more alternatives, so demand grows with the square root of population.
  const desiredVisitors = 2.2 * Math.sqrt(Math.max(0, potential)) * formatDemand * priceFactor * assortment.demand * reputationFactor * (store.awareness ?? 0.7) * (context.localCompetitionFactor || 1);
  const capacity = Math.min(format.capacityCustomersPerDay, store.staff * 100, store.checkouts * 200);
  const visitors = Math.max(0, Math.min(desiredVisitors, capacity) * stockAvailability(store));
  const unserved = Math.max(0, desiredVisitors - visitors);
  const basket = format.averageBasket * assortment.basket;
  const revenue = visitors * basket * store.priceLevel;
  const goodsCost = visitors * format.itemsPerBasket * UNIT_COST;
  const operatingCosts = format.dailyRent + store.staff * 1300 + format.dailyUtilities + assortment.dailyCost + revenue * 0.015;
  return {
    potential: Math.round(potential),
    desiredVisitors: Math.round(desiredVisitors),
    visitors: Math.round(visitors),
    unserved: Math.round(unserved),
    capacity,
    basket: Math.round(basket * store.priceLevel),
    revenue,
    goodsCost,
    operatingCosts,
    profit: revenue - goodsCost - operatingCosts,
    stockAvailability: stockAvailability(store)
  };
}

export function orderGoods(state, store, manual = false) {
  ensureInventory(store);
  const format = STORE_FORMATS[store.formatId];
  const target = format.inventoryCapacity * 0.85;
  let units = Math.floor(target - stockTotal(store) - pendingUnits(store));
  if (units < 100) return null;
  const affordable = Math.floor((state.cash - DELIVERY_FEE) / UNIT_COST);
  units = Math.min(units, affordable);
  if (units < 100) return null;
  const cost = units * UNIT_COST + DELIVERY_FEE;
  const distribution = {};
  for (const category of activeCategories(store)) distribution[category.id] = Math.round(units * category.share);
  const delivery = {
    units,
    cost,
    distribution,
    eta: state.day + (state.dayProgress || 0) + DELIVERY_LEAD_DAYS,
    manual
  };
  state.cash -= cost;
  store.pendingDeliveries.push(delivery);
  return delivery;
}

function processDeliveries(state, store) {
  const now = state.day + (state.dayProgress || 0);
  const arrived = [];
  store.pendingDeliveries = store.pendingDeliveries.filter(delivery => {
    if (delivery.eta > now) return true;
    arrived.push(delivery);
    return false;
  });
  for (const delivery of arrived) {
    for (const [id, units] of Object.entries(delivery.distribution)) {
      store.inventory[id] += units;
    }
    const format = STORE_FORMATS[store.formatId];
    let excess = stockTotal(store) - format.inventoryCapacity;
    for (const id of Object.keys(CATEGORIES)) {
      if (excess <= 0) break;
      const removed = Math.min(store.inventory[id], excess);
      store.inventory[id] -= removed;
      excess -= removed;
    }
  }
  return arrived;
}

function ensureAccumulator(state) {
  state.dayAccum ||= { visitors: 0, revenue: 0, unitsSold: 0, stockoutSlices: 0 };
  return state.dayAccum;
}

export function simulateSlice(state, dtDays) {
  if (dtDays <= 0) return;
  const accum = ensureAccumulator(state);
  for (const store of state.stores) {
    ensureInventory(store);
    processDeliveries(state, store);
    const format = STORE_FORMATS[store.formatId];
    const forecast = simulateStoreDay(store, state.stores, {
      competitors: state.competitors || [],
      day: state.day,
      localCompetitionFactor: state.localCompetition && state.day <= state.localCompetition.untilDay
        ? state.localCompetition.factor : 1
    });
    let visitors = forecast.visitors * dtDays;
    let items = visitors * format.itemsPerBasket;
    let scale = 1;
    for (const category of activeCategories(store)) {
      const needed = items * category.share;
      if (needed > 0) scale = Math.min(scale, store.inventory[category.id] / needed);
    }
    scale = Math.max(0, Math.min(1, scale));
    if (scale < 0.98) accum.stockoutSlices += dtDays;
    visitors *= scale;
    items *= scale;
    for (const category of activeCategories(store)) {
      store.inventory[category.id] = Math.max(0, store.inventory[category.id] - items * category.share);
    }
    for (const [id, category] of Object.entries(CATEGORIES)) {
      store.inventory[id] *= Math.max(0, 1 - category.spoilagePerDay * dtDays);
    }
    const revenue = forecast.revenue * dtDays * scale;
    state.cash += revenue;
    accum.visitors += visitors;
    accum.revenue += revenue;
    accum.unitsSold += items;

    if (store.autoOrder && !store.pendingDeliveries.length &&
        stockTotal(store) < format.inventoryCapacity * 0.35) {
      orderGoods(state, store);
    }
    processDeliveries(state, store);
  }
}

export function finishDay(state) {
  const accum = ensureAccumulator(state);
  let operatingCosts = 0;
  for (const store of state.stores) {
    ensureInventory(store);
    const format = STORE_FORMATS[store.formatId];
    const assortment = assortmentFor(store);
    operatingCosts += format.dailyRent + store.staff * 1300 + format.dailyUtilities +
      assortment.dailyCost + (store.marketingDaily || 0) + accum.revenue * 0.015 / Math.max(1, state.stores.length);
    let reputationDelta = 0;
    if (store.priceLevel < 0.95) reputationDelta += 0.5;
    if (store.priceLevel > 1.12) reputationDelta -= 0.7;
    if (accum.stockoutSlices > 0.15) reputationDelta -= 0.8;
    if (assortment.level >= 3) reputationDelta += 0.25;
    store.reputation = Math.max(0, Math.min(100, (store.reputation ?? 55) + reputationDelta));
    const awareness = store.awareness ?? 0.7;
    const growthRate = 0.085 + (store.marketingDaily || 0) / 60000 + store.reputation / 4000 +
      (store.priceLevel < 0.98 ? 0.015 : 0) + (assortment.level - 1) * 0.006;
    store.awareness = Math.min(1, awareness + (1 - awareness) * growthRate);
  }
  operatingCosts += (state.warehouses || []).length * 3500 + (state.trucks || []).length * 800;
  state.cash -= operatingCosts;
  const goodsCost = accum.unitsSold * UNIT_COST;
  const report = {
    visitors: Math.round(accum.visitors),
    revenue: accum.revenue,
    goodsCost,
    operatingCosts,
    profit: accum.revenue - goodsCost - operatingCosts,
    unitsSold: Math.round(accum.unitsSold),
    capacity: state.stores.reduce((sum, store) => sum + Math.min(
      STORE_FORMATS[store.formatId].capacityCustomersPerDay, store.staff * 100, store.checkouts * 200), 0),
    unserved: Math.round(accum.stockoutSlices * 100)
  };
  for (const store of state.stores) store.lastReport = report;
  state.lastDay = report;
  state.day += 1;
  state.dayProgress = 0;
  state.dayAccum = { visitors: 0, revenue: 0, unitsSold: 0, stockoutSlices: 0 };
  return report;
}

export function advanceDay(state) {
  simulateSlice(state, Math.max(0, 1 - (state.dayProgress || 0)));
  state.dayProgress = 1;
  return finishDay(state);
}
