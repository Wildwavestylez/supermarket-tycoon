const SAVE_KEY = "supermarketTycoonSaveV1";

export function defaultState() {
  return {
    cash: 250000,
    day: 1,
    stores: [],
    startCity: null
  };
}

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    return saved && Array.isArray(saved.stores) ? { ...defaultState(), ...saved } : defaultState();
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

export function clearState() {
  localStorage.removeItem(SAVE_KEY);
}
