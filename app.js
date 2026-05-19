const datasets = {
  countries: {
    url: "https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson",
    key: "ADMIN",
    title: "Países"
  },
  spain: {
    url: "https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/spain-provinces.geojson",
    key: "name",
    title: "Capitales de provincia"
  }
};

const state = {
  mode: "countries",
  selected: { countries: new Set(), spain: new Set() },
  sourceData: { countries: null, spain: null },
  layer: null,
  layerIndex: new Map()
};

const map = L.map("map", { worldCopyJump: true }).setView([25, 8], 2);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const tabs = document.querySelectorAll(".tab");
const searchInput = document.querySelector("#location-search");
const options = document.querySelector("#location-options");

document.querySelector("#add-search").addEventListener("click", addFromSearch);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addFromSearch();
});
document.querySelector("#reset-btn").addEventListener("click", () => {
  state.selected[state.mode].clear();
  refreshStyles();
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
}

function normalizeName(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function renderMode() {
  if (state.layer) map.removeLayer(state.layer);
  state.layerIndex.clear();
  const source = state.sourceData[state.mode];
  const key = datasets[state.mode].key;

  state.layer = L.geoJSON(source, {
    style: (feature) => styleFeature(feature, key),
    onEachFeature: (feature, layer) => {
      const name = feature.properties[key];
      state.layerIndex.set(normalizeName(name), { layer, name });
      layer.bindTooltip(name);
      layer.on("click", () => toggleSelection(name));
    },
    pointToLayer: (_, latlng) => L.circleMarker(latlng, { radius: 6 })
  }).addTo(map);

  if (state.mode === "countries") {
    map.setView([20, 0], 2);
  } else {
    map.setView([40.2, -3.7], 6);
  }

  populateSearchOptions();
  updateStats();
}

function styleFeature(feature, key) {
  const name = feature.properties[key];
  const active = state.selected[state.mode].has(name);
  return {
    color: active ? "#16a34a" : "#64748b",
    weight: active ? 1.8 : 1,
    fillColor: active ? "#22c55e" : "#38bdf8",
    fillOpacity: active ? 0.62 : 0.17
  };
}

function toggleSelection(name) {
  const bag = state.selected[state.mode];
  if (bag.has(name)) bag.delete(name); else bag.add(name);
  refreshStyles();
  updateStats();
}

function refreshStyles() {
  state.layer.setStyle((feature) => styleFeature(feature, datasets[state.mode].key));
}

function populateSearchOptions() {
  const items = [...state.layerIndex.values()].map((v) => v.name).sort((a, b) => a.localeCompare(b, "es"));
  options.innerHTML = items.map((name) => `<option value="${name}"></option>`).join("");
  searchInput.value = "";
  searchInput.placeholder = `Escribe ${state.mode === "countries" ? "un país" : "una capital"}...`;
}

function addFromSearch() {
  const raw = searchInput.value;
  const hit = state.layerIndex.get(normalizeName(raw));
  if (!hit) return;
  state.selected[state.mode].add(hit.name);
  refreshStyles();
  updateStats();
  map.fitBounds(hit.layer.getBounds(), { maxZoom: state.mode === "countries" ? 5 : 8 });
  searchInput.value = "";
}

function updateStats() {
  const total = state.sourceData[state.mode]?.features?.length ?? 0;
  const selected = state.selected[state.mode].size;
  const percent = total ? ((selected / total) * 100).toFixed(1) : 0;

  document.querySelector("#selected-count").textContent = selected;
  document.querySelector("#total-count").textContent = total;
  document.querySelector("#percent").textContent = `${percent}%`;

  const chosen = [...state.selected[state.mode]].sort((a, b) => a.localeCompare(b, "es"));
  document.querySelector("#selection-list").textContent = chosen.length
    ? `Seleccionados: ${chosen.join(", ")}`
    : "Todavía no has seleccionado ubicaciones.";
}
