const datasets = {
  countries: {
    url: "https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson",
    keyCandidates: ["ADMIN", "name", "NAME", "sovereignt"],
    title: "Países",
    center: [20, 0],
    zoom: 2,
    searchLabel: "un país",
    focusMaxZoom: 5
  },
  spain: {
    url: "https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/spain-provinces.geojson",
    keyCandidates: ["name", "NAME"],
    title: "Ciudades España",
    center: [40.2, -3.7],
    zoom: 6,
    searchLabel: "una ciudad",
    focusMaxZoom: 8
  }
};

const state = {
  mode: "countries",
  selected: { countries: new Set(), spain: new Set() },
  sourceData: { countries: null, spain: null },
  resolvedKey: { countries: null, spain: null },
  layers: { countries: null, spain: null },
  layerIndexes: { countries: new Map(), spain: new Map() }
};

const map = L.map("map", { worldCopyJump: true }).setView([25, 8], 2);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const tabs = document.querySelectorAll(".tab");
const searchInput = document.querySelector("#location-search");
const options = document.querySelector("#location-options");
const summaryEl = document.querySelector("#selection-list");

document.querySelector("#add-search").addEventListener("click", addFromSearch);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addFromSearch();
});
document.querySelector("#reset-btn").addEventListener("click", () => {
  state.selected[state.mode].clear();
  refreshStyles(state.mode);
  updateStats();
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.mode = tab.dataset.mode;
    tabs.forEach((t) => t.classList.toggle("is-active", t === tab));
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    renderMode();
  });
});

(async function init() {
  await Promise.all([loadData("countries"), loadData("spain")]);
  renderMode();
})();

async function loadData(mode) {
  const res = await fetch(datasets[mode].url);
  const json = await res.json();
  state.sourceData[mode] = json;
  state.resolvedKey[mode] = resolvePropertyKey(mode, json);
}

function resolvePropertyKey(mode, geojson) {
  const sample = geojson?.features?.find((f) => f?.properties)?.properties;
  if (!sample) return null;
  const candidate = datasets[mode].keyCandidates.find((key) => typeof sample[key] === "string");
  return candidate || Object.keys(sample).find((key) => typeof sample[key] === "string") || null;
}

function normalizeName(name) {
  return String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function renderMode() {
  Object.entries(state.layers).forEach(([mode, layer]) => {
    if (layer && map.hasLayer(layer)) map.removeLayer(layer);
  });

  const mode = state.mode;
  if (!state.layers[mode]) {
    state.layers[mode] = createLayer(mode);
  }

  state.layers[mode].addTo(map);
  map.setView(datasets[mode].center, datasets[mode].zoom);
  populateSearchOptions();
  updateStats();
}

function createLayer(mode) {
  const source = state.sourceData[mode];
  const key = state.resolvedKey[mode];
  const index = state.layerIndexes[mode];
  index.clear();

  if (!source || !key) {
    summaryEl.textContent = `No se pudo cargar la capa de ${datasets[mode].title}.`;
    return L.layerGroup();
  }

  return L.geoJSON(source, {
    style: (feature) => styleFeature(feature, mode, key),
    onEachFeature: (feature, layer) => {
      const name = feature?.properties?.[key];
      if (!name) return;
      index.set(normalizeName(name), { layer, name });
      layer.bindTooltip(name);
      layer.on("click", () => toggleSelection(mode, name));
    },
    pointToLayer: (_, latlng) => L.circleMarker(latlng, { radius: 6 })
  });
}

function styleFeature(feature, mode, key) {
  const name = feature?.properties?.[key];
  const active = state.selected[mode].has(name);
  return {
    color: active ? "#16a34a" : "#64748b",
    weight: active ? 1.8 : 1,
    fillColor: active ? "#22c55e" : "#38bdf8",
    fillOpacity: active ? 0.62 : 0.17
  };
}

function toggleSelection(mode, name) {
  const bag = state.selected[mode];
  if (bag.has(name)) bag.delete(name); else bag.add(name);
  refreshStyles(mode);
  if (mode === state.mode) updateStats();
}

function refreshStyles(mode) {
  const layer = state.layers[mode];
  const key = state.resolvedKey[mode];
  if (!layer || !key || !layer.setStyle) return;
  layer.setStyle((feature) => styleFeature(feature, mode, key));
}

function populateSearchOptions() {
  const mode = state.mode;
  const items = [...state.layerIndexes[mode].values()].map((v) => v.name).sort((a, b) => a.localeCompare(b, "es"));
  options.innerHTML = items.map((name) => `<option value="${name}"></option>`).join("");
  searchInput.value = "";
  searchInput.placeholder = `Escribe ${datasets[mode].searchLabel}...`;
}

function addFromSearch() {
  const mode = state.mode;
  const raw = searchInput.value;
  const hit = state.layerIndexes[mode].get(normalizeName(raw));
  if (!hit) return;
  state.selected[mode].add(hit.name);
  refreshStyles(mode);
  updateStats();
  if (hit.layer.getBounds) {
    map.fitBounds(hit.layer.getBounds(), { maxZoom: datasets[mode].focusMaxZoom });
  }
  searchInput.value = "";
}

function updateStats() {
  const mode = state.mode;
  const total = state.sourceData[mode]?.features?.length ?? 0;
  const selected = state.selected[mode].size;
  const percent = total ? ((selected / total) * 100).toFixed(1) : 0;

  document.querySelector("#selected-count").textContent = selected;
  document.querySelector("#total-count").textContent = total;
  document.querySelector("#percent").textContent = `${percent}%`;

  const chosen = [...state.selected[mode]].sort((a, b) => a.localeCompare(b, "es"));
  summaryEl.textContent = chosen.length
    ? `Seleccionados: ${chosen.join(", ")}`
    : "Todavía no has seleccionado ubicaciones.";
}
