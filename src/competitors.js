export const COMPETITOR_ARCHETYPES = [
  { id: "discounter", name: "Diskontní řetězec", priceLevel: 0.94, catchmentRadiusM: 1100, strength: 0.45 },
  { id: "supermarket", name: "Supermarketový řetězec", priceLevel: 1.0, catchmentRadiusM: 1500, strength: 0.5 },
  { id: "premium", name: "Prémiový řetězec", priceLevel: 1.16, catchmentRadiusM: 1200, strength: 0.35 }
];

function offset(lat, lon, metersNorth, metersEast) {
  return {
    lat: lat + metersNorth / 111320,
    lon: lon + metersEast / (111320 * Math.cos(lat * Math.PI / 180))
  };
}

export function ensureCompetition(state) {
  state.competitors ||= [];
  state.messages ||= [];
  if (!state.stores.length) return null;
  const hasLargerStore = state.stores.some(store => store.formatId !== "cornerShop");
  const shouldSpawnFirst = !state.competitors.length && (hasLargerStore || state.stores.length >= 2);
  const hasSupermarket = state.stores.some(store => ["supermarket", "hypermarket"].includes(store.formatId));
  const shouldSpawnMore = hasSupermarket && state.competitors.length < 3 &&
    state.day - (state.lastCompetitorSpawnDay || 0) >= 14;
  if (!shouldSpawnFirst && !shouldSpawnMore) return null;

  const anchor = state.stores[state.competitors.length % state.stores.length];
  const archetype = COMPETITOR_ARCHETYPES[state.competitors.length % COMPETITOR_ARCHETYPES.length];
  const angle = (state.competitors.length + 1) * 2.1;
  const position = offset(anchor.lat, anchor.lon, Math.cos(angle) * 950, Math.sin(angle) * 950);
  const competitor = {
    id: `competitor-${Date.now()}-${state.competitors.length}`,
    archetypeId: archetype.id,
    name: archetype.name,
    lat: position.lat,
    lon: position.lon,
    catchmentRadiusM: archetype.catchmentRadiusM,
    priceLevel: archetype.priceLevel,
    strength: archetype.strength,
    promoUntilDay: 0
  };
  state.competitors.push(competitor);
  state.lastCompetitorSpawnDay = state.day;
  state.messages.unshift(`⚔️ ${competitor.name} otevřel prodejnu poblíž tvého obchodu.`);
  state.messages = state.messages.slice(0, 5);
  return competitor;
}

export function localCompetitionFactor(state) {
  const pressure = state.localCompetition;
  if (!pressure || state.day > pressure.untilDay) return 1;
  return pressure.factor;
}

export function advanceCompetition(state) {
  state.competitors ||= [];
  state.messages ||= [];
  const onlyCornerShops = state.stores.length && state.stores.every(store => store.formatId === "cornerShop");
  if (onlyCornerShops && state.day % 5 === 0) {
    const avgPrice = state.stores.reduce((sum, store) => sum + store.priceLevel, 0) / state.stores.length;
    state.localCompetition = {
      untilDay: state.day + 2,
      factor: avgPrice > 1.02 ? 0.92 : 0.97
    };
    state.messages.unshift(avgPrice > 1.02
      ? "🏪 Vedlejší večerka zlevnila. Při tvých cenách ti na dva dny ubude zákazníků."
      : "🏪 Místní večerka má akci, ale tvoje ceny tě chrání. Dopad je malý.");
    state.messages = state.messages.slice(0, 5);
  }

  if (state.competitors.length && state.stores.length) {
    const avgPrice = state.stores.reduce((sum, store) => sum + store.priceLevel, 0) / state.stores.length;
    for (const competitor of state.competitors) {
      const archetype = COMPETITOR_ARCHETYPES.find(item => item.id === competitor.archetypeId);
      const target = Math.max(archetype.priceLevel - 0.04, Math.min(archetype.priceLevel + 0.04, avgPrice - 0.02));
      competitor.priceLevel += (target - competitor.priceLevel) * 0.25;
      if (state.day % 10 === 0) {
        competitor.promoUntilDay = state.day + 3;
        state.messages.unshift(`🏷️ ${competitor.name} spustil třídenní cenovou akci.`);
        state.messages = state.messages.slice(0, 5);
      }
    }
  }
  ensureCompetition(state);
}
