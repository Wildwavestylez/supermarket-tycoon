import { clearState, loadState, saveState } from "./save.js";
import { createMap, drawStore } from "./map.js";
import { createStore, STORE_FORMATS } from "./stores.js";
import { estimateCatchmentCustomers } from "./population.js";

let state = loadState();
const drawnStores = new Map();
const els = {
  cash: document.getElementById("cash"),
  day: document.getElementById("day"),
  storeCount: document.getElementById("storeCount"),
  customers: document.getElementById("customers"),
  status: document.getElementById("status"),
  cityForm: document.getElementById("cityForm"),
  cityInput: document.getElementById("cityInput"),
  resetButton: document.getElementById("resetButton")
};

const map = createMap(placeFirstStore);

function money(value) {
  return `${Math.round(value).toLocaleString("cs-CZ")} Kč`;
}

function render() {
  els.cash.textContent = money(state.cash);
  els.day.textContent = state.day.toLocaleString("cs-CZ");
  els.storeCount.textContent = state.stores.length.toLocaleString("cs-CZ");
  els.customers.textContent = state.stores
    .reduce((sum, store) => sum + estimateCatchmentCustomers(store), 0)
    .toLocaleString("cs-CZ");
  for (const store of state.stores) {
    if (!drawnStores.has(store.id)) drawnStores.set(store.id, drawStore(map, store));
  }
  if (state.stores.length) {
    els.status.textContent = "První obchůdek stojí. Další krok: sortiment, ceny, zaměstnanci a denní ekonomika.";
  }
}

function placeFirstStore(latlng) {
  if (state.stores.length) return;
  const format = STORE_FORMATS.cornerShop;
  if (state.cash < format.openingCost) {
    els.status.textContent = "Nemáš dost hotovosti na otevření obchůdku.";
    return;
  }
  state.cash -= format.openingCost;
  state.stores.push(createStore("cornerShop", latlng.lat, latlng.lng));
  saveState(state);
  render();
}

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

els.resetButton.addEventListener("click", () => {
  clearState();
  location.reload();
});

if (state.startCity) map.setView([state.startCity.lat, state.startCity.lon], 14);
render();
