// Real catchment population from WorldPop 2020 rasters (~100 m), reusing the
// tile set prepared for World. Only tiles intersecting the catchment circle
// are downloaded, decompressed once and cached.
const MANIFEST_URL = "https://raw.githubusercontent.com/Wildwavestylez/World/main/data/population/manifest.json";
const TILE_BASE_URL = "https://raw.githubusercontent.com/Wildwavestylez/World/population-data/";

let manifestPromise = null;
const tileCache = new Map();

export function estimateCatchmentCustomers(store) {
  if (Number.isFinite(store.catchmentPopulation)) return store.catchmentPopulation;
  return Math.round(store.catchmentRadiusM * 7.5);
}

function loadManifest() {
  manifestPromise ||= fetch(MANIFEST_URL, { cache: "force-cache" }).then(response => {
    if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
    return response.json();
  });
  return manifestPromise;
}

function tileBounds(tile) {
  const south = tile.north + tile.height * tile.pixelHeight;
  const east = tile.west + tile.width * tile.pixelWidth;
  return {
    south: Math.min(south, tile.north),
    north: Math.max(south, tile.north),
    west: Math.min(tile.west, east),
    east: Math.max(tile.west, east)
  };
}

async function loadTile(code, tile) {
  const url = `${TILE_BASE_URL}${code}/${tile.file}`;
  if (!tileCache.has(url)) {
    tileCache.set(url, (async () => {
      const response = await fetch(url, { cache: "force-cache" });
      if (!response.ok) throw new Error(`${tile.file} HTTP ${response.status}`);
      const gz = await response.arrayBuffer();
      const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"));
      const raw = await new Response(stream).arrayBuffer();
      return new Float32Array(raw);
    })().catch(error => {
      tileCache.delete(url);
      throw error;
    }));
  }
  return tileCache.get(url);
}

export async function fetchCatchmentPopulation(lat, lon, radiusM) {
  const manifest = await loadManifest();
  const latDelta = radiusM / 111320;
  const lonDelta = radiusM / (111320 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
  const bbox = { south: lat - latDelta, north: lat + latDelta, west: lon - lonDelta, east: lon + lonDelta };
  const candidates = [];
  for (const [code, country] of Object.entries(manifest.countries)) {
    for (const tile of country.tiles) {
      const bounds = tileBounds(tile);
      if (bounds.south <= bbox.north && bounds.north >= bbox.south &&
          bounds.west <= bbox.east && bounds.east >= bbox.west) {
        candidates.push({ code, tile });
      }
    }
  }
  if (!candidates.length) {
    throw new Error("Pro tuto oblast zatím nemáme populační data (zatím CZ, DE, AT).");
  }

  const metersPerLat = 111320;
  const metersPerLon = 111320 * Math.cos(lat * Math.PI / 180);
  let population = 0;
  let cells = 0;
  for (const { code, tile } of candidates) {
    const values = await loadTile(code, tile);
    for (let row = 0; row < tile.height; row++) {
      const cellLat = tile.north + (row + 0.5) * tile.pixelHeight;
      const dy = (cellLat - lat) * metersPerLat;
      if (Math.abs(dy) > radiusM) continue;
      const maxDx = Math.sqrt(radiusM * radiusM - dy * dy);
      for (let col = 0; col < tile.width; col++) {
        const cellLon = tile.west + (col + 0.5) * tile.pixelWidth;
        const dx = (cellLon - lon) * metersPerLon;
        if (Math.abs(dx) > maxDx) continue;
        const value = values[row * tile.width + col];
        if (Number.isFinite(value) && value > 0) {
          population += value;
          cells++;
        }
      }
    }
  }
  return { population: Math.round(population), cells, tiles: candidates.length };
}
