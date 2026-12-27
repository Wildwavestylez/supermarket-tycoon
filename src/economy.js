import { STORE_FORMATS } from "./stores.js";
import { estimateCatchmentCustomers } from "./population.js";

export const ASSORTMENTS = [
  { level: 1, name: "Základní potraviny", demand: 0.9, basket: 0.95, dailyCost: 350 },
  { level: 2, name: "Čerstvé potraviny", demand: 1.05, basket: 1.08, dailyCost: 900 },
  { level: 3, name: "Domácnost a drogerie", demand: 1.18, basket: 1.2, dailyCost: 1800 },
  { level: 4, name: "Plný supermarket", demand: 1.32, basket: 1.35, dailyCost: 3400 }
];

export function assortmentFor(store) {
  return ASSORTMENTS.find(item => item.level === store.assortmentLevel) || ASSORTMENTS[0];
}

export function simulateStoreDay(store) {
  const format = STORE_FORMATS[store.formatId];
  const assortment = assortmentFor(store);
  const potential = estimateCatchmentCustomers(store);
  const priceFactor = Math.pow(store.priceLevel, -3.2);
  const reputationFactor = 0.8 + (store.reputation ?? 55) / 250;
  const desiredVisitors = potential * 0.10 * priceFactor * assortment.demand * reputationFactor;
  const capacity = Math.min(
    format.capacityCustomersPerDay,
    store.staff * 170,
    store.checkouts * 300
  );
  const visitors = Math.max(0, Math.min(desiredVisitors, capacity));
  const unserved = Math.max(0, desiredVisitors - visitors);
  const basket = format.averageBasket * assortment.basket;
  const revenue = visitors * basket * store.priceLevel;
  const goodsCost = visitors * basket * 0.68;
  const wages = store.staff * 1600;
  const waste = revenue * 0.015;
  const operatingCosts = format.dailyRent + wages + format.dailyUtilities + assortment.dailyCost + waste;
  const profit = revenue - goodsCost - operatingCosts;

  let reputationDelta = 0;
  if (store.priceLevel < 0.95) reputationDelta += 0.5;
  if (store.priceLevel > 1.12) reputationDelta -= 0.7;
  if (unserved > visitors * 0.15) reputationDelta -= 0.8;
  if (assortment.level >= 3) reputationDelta += 0.25;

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
    profit,
    reputationDelta
  };
}

export function advanceDay(state) {
  const reports = state.stores.map(store => {
    const report = simulateStoreDay(store);
    store.reputation = Math.max(0, Math.min(100, (store.reputation ?? 55) + report.reputationDelta));
    store.lastReport = report;
    return report;
  });
  const totals = reports.reduce((sum, report) => ({
    visitors: sum.visitors + report.visitors,
    revenue: sum.revenue + report.revenue,
    goodsCost: sum.goodsCost + report.goodsCost,
    operatingCosts: sum.operatingCosts + report.operatingCosts,
    profit: sum.profit + report.profit
  }), { visitors: 0, revenue: 0, goodsCost: 0, operatingCosts: 0, profit: 0 });
  state.cash += totals.profit;
  state.day += 1;
  state.lastDay = totals;
  return totals;
}
