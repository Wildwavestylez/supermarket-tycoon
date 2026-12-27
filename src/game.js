import { clearState, loadState, saveState } from "./save.js?v=20261227-growth1";
import { createMap, drawStore } from "./map.js?v=20261227-growth1";
import { createStore, STORE_FORMATS } from "./stores.js?v=20261227-growth1";
import { advanceDay, ASSORTMENTS, CATEGORIES, ensureInventory, finishDay as finishEconomyDay, effectivePopulation, orderGoods, pendingUnits, simulateSlice, simulateStoreDay, stockTotal } from "./economy.js?v=20261227-growth1";
import { fetchCatchmentPopulation } from "./population.js?v=20261227-growth1";
import { advanceCompetition, ensureCompetition } from "./competitors.js?v=20261227-growth1";
import { buyTruck, CARGO_PRESETS, createWarehouse, dispatchTruck, ensureLogistics, orderToWarehouse, processLogistics, TRUCK_COST, WAREHOUSE_COST, warehouseStock } from "./logistics.js?v=20261227-growth1";

let state = loadState();
let speed = 0;
let candidate = null;
let candidateLayer = null;
let placingStore = false;
let competitorLayer = null;
let logisticsLayer = null;
let placingType = "store";
state.dayProgress = state.dayProgress || 0;
const drawnStores = new Map();
const els = Object.fromEntries([
  "cash", "day", "storeCount", "customers", "status", "cityForm", "cityInput",
  "resetButton", "storeControls", "priceInput", "priceLabel", "assortmentInput", "marketingInput", "marketingLabel", "awarenessLabel", "awarenessProgress",
  "staffLabel", "checkoutLabel", "staffMinus", "staffPlus", "checkoutMinus",
  "checkoutPlus", "nextDayButton", "clockLabel", "speedLabel", "dayProgress", "upgradeButton", "report", "inventory", "orderButton", "autoOrderInput", "deliveryStatus", "openStoreButton", "storeList", "newStoreButton", "messages", "hamburgerButton", "menuNav", "formatLabel", "formatInput", "logisticsStatus", "buildWarehouseButton", "buyTruckButton", "orderWarehouseButton", "dispatchStoreInput", "cargoInput", "dispatchButton", "autoDispatchInput", "truckStatus"
].map(id => [id, document.getElementById(id)]));

const map = createMap(placeFirstStore);
for (const assortment of ASSORTMENTS) {
  const option = document.createElement("option");
  option.value = assortment.level;
  option.textContent = assortment.name;
  els.assortmentInput.append(option);
}

for (const [id, preset] of Object.entries(CARGO_PRESETS)) {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = preset.name;
  els.cargoInput.append(option);
}
for (const format of Object.values(STORE_FORMATS)) {
  const option = document.createElement("option");
  option.value = format.id;
  option.textContent = `${format.name} (${format.openingCost.toLocaleString("cs-CZ")} Kč)`;
  els.formatInput.append(option);
}
ensureLogistics(state);
function showSection(name) {
  for (const panel of document.querySelectorAll("[data-section-panel]")) {
    panel.hidden = panel.dataset.sectionPanel !== name;
  }
  for (const button of document.querySelectorAll(".menuButton")) {
    button.classList.toggle("active", button.dataset.section === name);
  }
}
els.hamburgerButton.addEventListener("click", () => {
  els.menuNav.hidden = !els.menuNav.hidden;
  els.hamburgerButton.setAttribute("aria-expanded", String(!els.menuNav.hidden));
});
for (const button of document.querySelectorAll(".menuButton")) {
  button.addEventListener("click", () => showSection(button.dataset.section));
}

function money(value) {
  return `${Math.round(value).toLocaleString("cs-CZ")} Kč`;
}

function currentStore() {
  return state.stores.find(store => store.id === state.selectedStoreId) || state.stores[0] || null;
}

function render() {
  const store = currentStore();
  els.cash.textContent = money(state.cash);
  els.day.textContent = state.day.toLocaleString("cs-CZ");
  els.storeCount.textContent = state.stores.length.toLocaleString("cs-CZ");
  els.customers.textContent = store
    ? simulateStoreDay(store, state.stores, { competitors: state.competitors || [], day: state.day, localCompetitionFactor: state.localCompetition && state.day <= state.localCompetition.untilDay ? state.localCompetition.factor : 1 }).visitors.toLocaleString("cs-CZ")
    : "—";
  for (const button of document.querySelectorAll(".menuButton")) {
    if (["store", "inventory", "logistics"].includes(button.dataset.section)) button.disabled = !store;
  }
  els.newStoreButton.hidden = !state.stores.length;
  els.messages.innerHTML = (state.messages || []).map(message => `<div>${message}</div>`).join("");
  if (competitorLayer) competitorLayer.remove();
  competitorLayer = L.layerGroup((state.competitors || []).flatMap(competitor => [
    L.circleMarker([competitor.lat, competitor.lon], { radius: 9, color: "#b42318", fillColor: "#f04438", fillOpacity: 0.85 })
      .bindPopup(`<b>⚔️ ${competitor.name}</b><br>Ceny: ${Math.round(competitor.priceLevel * 100)} %`),
    L.circle([competitor.lat, competitor.lon], { radius: competitor.catchmentRadiusM, color: "#b42318", weight: 1, fillOpacity: 0.05 })
  ])).addTo(map);
  els.storeList.innerHTML = state.stores.map((item, index) => {
    const itemFormat = STORE_FORMATS[item.formatId];
    const selected = store && item.id === store.id;
    return `<button class="${selected ? "" : "secondary"} small" data-store-id="${item.id}" type="button" style="margin:0 6px 6px 0">${index + 1}. ${itemFormat.name}</button>`;
  }).join("");
  for (const button of els.storeList.querySelectorAll("[data-store-id]")) {
    button.addEventListener("click", () => {
      state.selectedStoreId = button.dataset.storeId;
      const selected = currentStore();
      if (selected) map.setView([selected.lat, selected.lon], Math.max(map.getZoom(), 14));
      saveState(state);
      render();
    });
  }
  const hour = 6 + 16 * state.dayProgress;
  els.clockLabel.textContent = `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`;
  els.dayProgress.value = state.dayProgress;
  els.speedLabel.textContent = speed === 0 ? "pauza" : `${speed}× · den ≈ ${Math.round(60 / speed)} s`;
  for (const item of state.stores) {
    if (!drawnStores.has(item.id)) {
      const drawn = drawStore(map, item);
      drawn.marker.on("click", () => {
        state.selectedStoreId = item.id;
        saveState(state);
        render();
      });
      drawnStores.set(item.id, drawn);
    }
  }
  if (!store) return;

  const format = STORE_FORMATS[store.formatId];
  els.status.textContent = `${format.name} je otevřený. Spádová oblast: ${Number.isFinite(store.catchmentPopulation) ? store.catchmentPopulation.toLocaleString("cs-CZ") + " obyvatel" : "počítám populaci…"}. Reputace ${Math.round(store.reputation ?? 55)} %.`;
  els.priceInput.value = Math.round(store.priceLevel * 100);
  els.priceLabel.textContent = `${Math.round(store.priceLevel * 100)} %`;
  els.assortmentInput.value = store.assortmentLevel;
  els.marketingInput.value = store.marketingDaily || 0;
  els.marketingLabel.textContent = money(store.marketingDaily || 0);
  els.awarenessLabel.textContent = `${Math.round((store.awareness ?? 0.7) * 100)} %`;
  els.awarenessProgress.value = store.awareness ?? 0.7;
  els.staffLabel.textContent = store.staff;
  els.checkoutLabel.textContent = store.checkouts;
  els.upgradeButton.disabled = !format.nextFormatId || state.cash < format.upgradeCost;
  els.upgradeButton.textContent = format.nextFormatId
    ? `Upgrade: ${STORE_FORMATS[format.nextFormatId].name} (${money(format.upgradeCost)})`
    : "Maximální formát";

  ensureInventory(store);
  els.autoOrderInput.checked = store.autoOrder;
  els.inventory.innerHTML = `<b>Zásoby: ${Math.round(stockTotal(store)).toLocaleString("cs-CZ")} / ${format.inventoryCapacity.toLocaleString("cs-CZ")} ks</b>` +
    Object.entries(CATEGORIES).map(([id, category]) => {
      const units = Math.round(store.inventory[id]);
      const pct = Math.min(100, units / format.inventoryCapacity * 100);
      return `<div class="row"><span>${category.name}</span><span>${units.toLocaleString("cs-CZ")} ks</span></div><progress max="100" value="${pct}" style="width:100%"></progress>`;
    }).join("");
  if (store.pendingDeliveries.length) {
    const delivery = store.pendingDeliveries[0];
    const hours = Math.max(0, (delivery.eta - state.day - state.dayProgress) * 16);
    els.deliveryStatus.textContent = `🚚 Kamion veze ${delivery.units.toLocaleString("cs-CZ")} ks, příjezd za ${hours.toFixed(1)} herní hodiny.`;
  } else {
    els.deliveryStatus.textContent = pendingUnits(store) ? "" : "Žádná dodávka na cestě.";
  }
  ensureLogistics(state);
  const warehouse = state.warehouses[0];
  els.logisticsStatus.textContent = warehouse
    ? `Sklad: ${Math.round(warehouseStock(warehouse)).toLocaleString("cs-CZ")} / ${warehouse.capacity.toLocaleString("cs-CZ")} ks · kamionů: ${state.trucks.length}`
    : "Zatím bez skladu. Dodávky jezdí přímo od dodavatele.";
  els.buyTruckButton.disabled = !warehouse || state.cash < TRUCK_COST;
  els.orderWarehouseButton.disabled = !warehouse;
  els.dispatchButton.disabled = !warehouse || !state.trucks.some(truck => truck.status === "idle");
  els.autoDispatchInput.checked = state.autoDispatch;
  const previousDestination = els.dispatchStoreInput.value;
  els.dispatchStoreInput.innerHTML = state.stores.map((item, index) =>
    `<option value="${item.id}">${index + 1}. ${STORE_FORMATS[item.formatId].name}</option>`).join("");
  if (state.stores.some(item => item.id === previousDestination)) els.dispatchStoreInput.value = previousDestination;
  els.truckStatus.innerHTML = state.trucks.map(truck => {
    const destination = state.stores.find(item => item.id === truck.destinationStoreId);
    const cargoUnits = Object.values(truck.cargo || {}).reduce((sum, units) => sum + units, 0);
    const status = truck.status === "idle" ? "čeká ve skladu"
      : truck.status === "toStore" ? `veze ${cargoUnits.toLocaleString("cs-CZ")} ks do prodejny ${destination ? state.stores.indexOf(destination) + 1 : "?"} (${Math.round(truck.progress * 100)} %)`
      : `vrací se do skladu (${Math.round(truck.progress * 100)} %)`;
    return `<div>🚚 ${truck.name}: ${status}</div>`;
  }).join("");
  if (logisticsLayer) logisticsLayer.remove();
  logisticsLayer = L.layerGroup([
    ...state.warehouses.map(item => L.marker([item.lat, item.lon]).bindPopup(`<b>🏭 Sklad</b><br>${Math.round(warehouseStock(item)).toLocaleString("cs-CZ")} ks`)),
    ...state.trucks.map(truck => L.circleMarker([truck.lat, truck.lon], { radius: 7, color: "#175cd3", fillColor: "#2e90fa", fillOpacity: 0.9 })
      .bindPopup(`<b>🚚 ${truck.name}</b><br>${truck.status}`))
  ]).addTo(map);
  const report = store.lastReport;
  els.report.textContent = report
    ? `Poslední den\nZákazníci: ${report.visitors} (kapacita ${report.capacity}, neobslouženo ${report.unserved})\nTržby: ${money(report.revenue)}\nZboží: −${money(report.goodsCost)}\nProvoz: −${money(report.operatingCosts)}\nZisk: ${money(report.profit)}`
    : "Zatím žádný uzavřený den. Nastav obchod a stiskni Další den.";
}

function updateStore(change) {
  const store = currentStore();
  if (!store) return;
  change(store);
  saveState(state);
  render();
}

async function placeFirstStore(latlng) {
  if (state.stores.length && !placingStore) return;
  candidate = { lat: latlng.lat, lon: latlng.lng, population: null, type: placingType, formatId: els.formatInput.value || "cornerShop" };
  showSection("map");
  if (placingType === "warehouse") {
    if (candidateLayer) candidateLayer.remove();
    candidateLayer = L.marker([candidate.lat, candidate.lon]).addTo(map);
    els.formatLabel.hidden = true;
    els.openStoreButton.textContent = `Postavit sklad zde (${money(WAREHOUSE_COST)})`;
    els.openStoreButton.hidden = false;
    els.status.textContent = "Tady může stát sklad. Klikni jinam pro jiné místo, nebo sklad postav.";
    return;
  }
  if (candidateLayer) candidateLayer.remove();
  candidateLayer = L.layerGroup([
    L.marker([candidate.lat, candidate.lon]),
    L.circle([candidate.lat, candidate.lon], { radius: STORE_FORMATS[candidate.formatId].catchmentRadiusM, color: "#b7791f", fillOpacity: 0.12 })
  ]).addTo(map);
  els.openStoreButton.hidden = true;
  els.formatLabel.hidden = false;
  els.openStoreButton.textContent = `Otevřít ${STORE_FORMATS[candidate.formatId].name} zde (${money(STORE_FORMATS[candidate.formatId].openingCost)})`;
  els.status.textContent = "Počítám obyvatele ve spádové oblasti…";
  try {
    const result = await fetchCatchmentPopulation(candidate.lat, candidate.lon, STORE_FORMATS[candidate.formatId].catchmentRadiusM);
    candidate.population = result.population;
    const tempStore = { ...createStore(candidate.formatId, candidate.lat, candidate.lon), catchmentPopulation: result.population };
    const effective = effectivePopulation(tempStore, [...state.stores, tempStore]);
    els.status.textContent = `Tady žije ve spádové oblasti asi ${result.population.toLocaleString("cs-CZ")} obyvatel${effective < result.population ? `, po překryvu s tvými obchody efektivně ${effective.toLocaleString("cs-CZ")}` : ""}. Klikni jinam pro jiné místo, nebo obchod otevři.`;
  } catch (error) {
    els.status.textContent = `Populaci se nepodařilo načíst (${error.message}). Můžeš obchod otevřít s odhadem, nebo kliknout jinam.`;
  }
  els.openStoreButton.hidden = false;
}

async function refreshStorePopulation(store) {
  try {
    const result = await fetchCatchmentPopulation(store.lat, store.lon, store.catchmentRadiusM);
    store.catchmentPopulation = result.population;
  } catch {
    store.catchmentPopulation = null;
  }
  saveState(state);
  render();
}

els.openStoreButton.addEventListener("click", () => {
  if (!candidate) return;
  if (candidate.type === "warehouse") {
    if (state.cash < WAREHOUSE_COST) {
      els.status.textContent = "Nemáš dost hotovosti na sklad.";
      return;
    }
    state.cash -= WAREHOUSE_COST;
    state.warehouses.push(createWarehouse(candidate.lat, candidate.lon));
    candidate = null;
    placingStore = false;
    placingType = "store";
    if (candidateLayer) candidateLayer.remove();
    els.openStoreButton.hidden = true;
    state.messages = ["🏭 Sklad postaven. Objednej do něj zboží a kup kamion.", ...(state.messages || [])].slice(0, 5);
    saveState(state);
    render();
    showSection("logistics");
    return;
  }
  const format = STORE_FORMATS[candidate.formatId || "cornerShop"];
  if (state.cash < format.openingCost) {
    els.status.textContent = `Nemáš dost hotovosti na otevření: ${format.name}.`;
    return;
  }
  state.cash -= format.openingCost;
  const store = createStore(format.id, candidate.lat, candidate.lon);
  store.catchmentPopulation = candidate.population;
  state.stores.push(store);
  state.selectedStoreId = store.id;
  placingStore = false;
  ensureCompetition(state);
  candidate = null;
  if (candidateLayer) candidateLayer.remove();
  els.openStoreButton.hidden = true;
  els.formatLabel.hidden = true;
  saveState(state);
  render();
  showSection("store");
  if (!Number.isFinite(store.catchmentPopulation)) refreshStorePopulation(store);
});
els.newStoreButton.addEventListener("click", () => {
  placingStore = true;
  placingType = "store";
  els.status.textContent = "Klikni na mapu, kam chceš umístit novou prodejnu. Uvidíš populaci spádové oblasti před otevřením.";
});
els.formatInput.addEventListener("change", () => {
  if (candidate && candidate.type === "store") placeFirstStore({ lat: candidate.lat, lng: candidate.lon });
});
els.cityForm.addEventListener("submit", async event => {
  event.preventDefault();
  const query = els.cityInput.value.trim();
  if (!query) return;
  els.status.textContent = `Hledám město ${query}…`;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { headers: { "Accept-Language": "cs" } });
    const results = await response.json();
    if (!results.length) throw new Error("Město nebylo nalezeno.");
    const place = results[0];
    state.startCity = { name: place.display_name, lat: Number(place.lat), lon: Number(place.lon) };
    saveState(state);
    map.setView([state.startCity.lat, state.startCity.lon], 14);
    els.status.textContent = `Startovní město: ${place.display_name}. Klikni na mapu a umísti první obchůdek.`;
  } catch (error) {
    els.status.textContent = `Město se nepodařilo najít: ${error.message}`;
  }
});

els.priceInput.addEventListener("input", () => updateStore(store => {
  store.priceLevel = Number(els.priceInput.value) / 100;
}));
els.assortmentInput.addEventListener("change", () => updateStore(store => {
  store.assortmentLevel = Number(els.assortmentInput.value);
}));
els.marketingInput.addEventListener("input", () => updateStore(store => {
  store.marketingDaily = Number(els.marketingInput.value);
}));
els.staffMinus.addEventListener("click", () => updateStore(store => { store.staff = Math.max(1, store.staff - 1); }));
els.staffPlus.addEventListener("click", () => updateStore(store => { store.staff = Math.min(30, store.staff + 1); }));
els.checkoutMinus.addEventListener("click", () => updateStore(store => { store.checkouts = Math.max(1, store.checkouts - 1); }));
els.checkoutPlus.addEventListener("click", () => updateStore(store => { store.checkouts = Math.min(20, store.checkouts + 1); }));
function finishDay() {
  advanceDay(state);
  processLogistics(state, 1);
  advanceCompetition(state);
  state.dayProgress = 0;
  saveState(state);
  render();
}
els.nextDayButton.addEventListener("click", finishDay);
for (const button of document.querySelectorAll(".speedButton")) {
  button.addEventListener("click", () => {
    speed = Number(button.dataset.speed);
    render();
  });
}
setInterval(() => {
  if (!speed || !currentStore()) return;
  const dt = (0.25 * speed) / 60;
  if (state.dayProgress + dt >= 1) {
    simulateSlice(state, 1 - state.dayProgress);
    processLogistics(state, 1 - state.dayProgress);
    state.dayProgress = 1;
    finishEconomyDay(state);
    advanceCompetition(state);
  } else {
    state.dayProgress += dt;
    simulateSlice(state, dt);
    processLogistics(state, dt);
  }
  saveState(state);
  render();
}, 250);
els.upgradeButton.addEventListener("click", () => {
  const store = currentStore();
  if (!store) return;
  const format = STORE_FORMATS[store.formatId];
  if (!format.nextFormatId || state.cash < format.upgradeCost) return;
  state.cash -= format.upgradeCost;
  store.formatId = format.nextFormatId;
  const next = STORE_FORMATS[store.formatId];
  store.name = next.name;
  store.catchmentRadiusM = next.catchmentRadiusM;
  const drawn = drawnStores.get(store.id);
  if (drawn) {
    drawn.catchment.setRadius(next.catchmentRadiusM);
    drawn.marker.setPopupContent(`<b>🛒 ${next.name}</b><br>Spádová oblast: ${next.catchmentRadiusM} m`);
  }
  ensureCompetition(state);
  saveState(state);
  render();
  refreshStorePopulation(store);
});
els.orderButton.addEventListener("click", () => {
  const store = currentStore();
  if (!store) return;
  const delivery = orderGoods(state, store, true);
  els.deliveryStatus.textContent = delivery
    ? `Objednáno ${delivery.units.toLocaleString("cs-CZ")} ks za ${money(delivery.cost)}.`
    : "Objednávka není potřeba, nebo na ni není dost hotovosti.";
  saveState(state);
  render();
});
els.autoOrderInput.addEventListener("change", () => updateStore(store => {
  ensureInventory(store);
  store.autoOrder = els.autoOrderInput.checked;
}));
els.buildWarehouseButton.addEventListener("click", () => {
  placingStore = true;
  placingType = "warehouse";
  els.status.textContent = "Klikni na mapu, kam chceš umístit sklad. Blízko prodejen = kratší trasy kamionů.";
});
els.buyTruckButton.addEventListener("click", () => {
  const warehouse = state.warehouses[0];
  if (!warehouse) return;
  const truck = buyTruck(state, warehouse);
  els.status.textContent = truck ? `${truck.name} koupen a čeká ve skladu.` : "Na kamion není dost hotovosti.";
  saveState(state);
  render();
});
els.orderWarehouseButton.addEventListener("click", () => {
  const warehouse = state.warehouses[0];
  if (!warehouse) return;
  const delivery = orderToWarehouse(state, warehouse);
  els.status.textContent = delivery
    ? `Do skladu objednáno ${delivery.units.toLocaleString("cs-CZ")} ks za ${money(delivery.cost)}. Příjezd zhruba za půl dne.`
    : "Objednávka do skladu není potřeba, nebo na ni není dost hotovosti.";
  saveState(state);
  render();
});
els.dispatchButton.addEventListener("click", () => {
  const warehouse = state.warehouses[0];
  const store = state.stores.find(item => item.id === els.dispatchStoreInput.value) || currentStore();
  if (!warehouse || !store) return;
  const truck = dispatchTruck(state, warehouse, store, els.cargoInput.value);
  els.status.textContent = truck
    ? `${truck.name} vyjel s nákladem „${CARGO_PRESETS[els.cargoInput.value].name}“.`
    : "Kamion nelze poslat: chybí volný kamion, zboží ve skladu, nebo místo v prodejně.";
  saveState(state);
  render();
});
els.autoDispatchInput.addEventListener("change", () => {
  state.autoDispatch = els.autoDispatchInput.checked;
  saveState(state);
  render();
});
els.resetButton.addEventListener("click", () => {
  clearState();
  location.reload();
});

if (state.startCity) map.setView([state.startCity.lat, state.startCity.lon], 14);
render();
if (currentStore() && !Number.isFinite(currentStore().catchmentPopulation)) refreshStorePopulation(currentStore());
