export function createMap(onMapClick) {
  const map = L.map("map", { preferCanvas: true }).setView([49.75, 15.5], 7);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);
  map.on("click", event => onMapClick(event.latlng));
  return map;
}

export function drawStore(map, store) {
  const marker = L.marker([store.lat, store.lon], { title: store.name })
    .bindPopup(`<b>🛒 ${store.name}</b><br>Spádová oblast: ${store.catchmentRadiusM} m`)
    .addTo(map);
  const catchment = L.circle([store.lat, store.lon], {
    radius: store.catchmentRadiusM,
    color: "#176b3a",
    weight: 2,
    fillColor: "#2e9d50",
    fillOpacity: 0.14
  }).addTo(map);
  return { marker, catchment };
}
