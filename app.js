// Record tuple: [test-name, sub-category, category, extra, keys]
// listening [3] = first-image { svg }, reading [3] = first-line (string | string[])
const R = { NAME: 0, SUB_CAT: 1, CAT: 2, EXTRA: 3, KEYS: 4 };

function flTitles(row) {
  const fl = row[R.EXTRA];
  return Array.isArray(fl) ? fl : [fl];
}

function flMatchesSearch(row, q) {
  return flTitles(row).some((t) => String(t).toLowerCase().includes(q));
}

function compareSortKey(a, b) {
  return String(a).localeCompare(String(b), "en", { numeric: true, sensitivity: "base" });
}

function countTestsAndPassages(rows) {
  const tests = new Set();
  for (const r of rows) {
    tests.add(`${r.item[R.CAT]}\x01${r.item[R.SUB_CAT]}\x01${r.item[R.NAME]}`);
  }
  return { tests: tests.size, passages: rows.length };
}

function formatReadingCount(rows) {
  const { tests, passages } = countTestsAndPassages(rows);
  return `${tests}(${passages})`;
}

function formatReadingBreadcrumbCount(rows) {
  const { tests, passages } = countTestsAndPassages(rows);
  return `${tests} tests (${passages} passages)`;
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isCompactDensity() {
  return densityMode === "compact";
}

function setDensity(mode) {
  densityMode = mode;
  localStorage.setItem("density", mode);
  document.documentElement.setAttribute("data-density", mode);
  syncDensityBtn();
  render();
}

const ICON_DENSITY_COMFY = `<rect x="8.5" y="8.5" width="7" height="7" rx="1.5"/><path d="M12 3v3M9.5 5.5L12 3l2.5 2.5M12 21v-3M9.5 18.5L12 21l2.5-2.5M3 12h3M5.5 9.5L3 12l2.5 2.5M21 12h-3M18.5 9.5L21 12l-2.5 2.5"/>`;
const ICON_DENSITY_COMPACT = `<rect x="8.5" y="8.5" width="7" height="7" rx="1.5"/><path d="M12 3v3M10.5 4.5L12 7l1.5-2.5M12 21v-3M10.5 19.5L12 17l1.5 2.5M3 12h3M4.5 10.5L7 12l-2.5 1.5M21 12h-3M19.5 10.5L17 12l2.5 1.5"/>`;

function syncDensityBtn() {
  const btn = document.getElementById("densityBtn");
  const icon = document.getElementById("densityIcon");
  if (!btn || !icon) return;
  const compact = isCompactDensity();
  btn.classList.toggle("active", compact);
  btn.setAttribute("aria-label", compact ? "Switch to comfy layout" : "Switch to compact layout");
  icon.innerHTML = compact ? ICON_DENSITY_COMPACT : ICON_DENSITY_COMFY;
}

function getSvgMeta(item) {
  if (svgMetaCache.has(item)) return svgMetaCache.get(item);
  const svg = item[R.EXTRA]?.svg;
  let w = 3;
  let h = 4;
  if (svg) {
    const viewBox = svg.match(/viewBox=["']([^"']+)["']/i);
    if (viewBox) {
      const p = viewBox[1].trim().split(/[\s,]+/).map(Number);
      if (p.length >= 4 && p[2] > 0 && p[3] > 0) {
        w = p[2];
        h = p[3];
      }
    } else {
      const wm = svg.match(/\bwidth=["']([^"']+)["']/i);
      const hm = svg.match(/\bheight=["']([^"']+)["']/i);
      const wn = wm ? parseFloat(wm[1]) : NaN;
      const hn = hm ? parseFloat(hm[1]) : NaN;
      if (Number.isFinite(wn) && Number.isFinite(hn) && wn > 0 && hn > 0) {
        w = wn;
        h = hn;
      }
    }
  }
  const meta = { w, h, orient: h > w ? "portrait" : "landscape" };
  svgMetaCache.set(item, meta);
  return meta;
}

function getItemOrientation(item) {
  return getSvgMeta(item).orient;
}

function filterListeningImages(rows) {
  return rows.filter(({ item }) => {
    const img = item[R.EXTRA];
    if (listeningOrientFilter !== "all" && getItemOrientation(item) !== listeningOrientFilter) return false;
    if (listeningPlaceFilter !== "all" && img.isOutdoor !== (listeningPlaceFilter === "outdoor")) return false;
    if (listeningPeopleFilter !== "all" && img.peopleCount !== listeningPeopleFilter) return false;
    return true;
  });
}

const ORIENT_ICON_SVG = {
  portrait: `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="7.5" y="3" width="9" height="18" rx="2.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2"/></svg>`,
  landscape: `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7.5" width="18" height="9" rx="2.5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="2"/></svg>`,
  all: `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4" width="8.5" height="15" rx="2.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2"/><rect x="10" y="8.5" width="11" height="9" rx="2.5" fill="var(--surface)" stroke="currentColor" stroke-width="2"/></svg>`,
};

function listeningOrientFilterIcon() {
  if (listeningOrientFilter === "portrait") return ORIENT_ICON_SVG.portrait;
  if (listeningOrientFilter === "landscape") return ORIENT_ICON_SVG.landscape;
  return ORIENT_ICON_SVG.all;
}

function listeningOrientFilterLabel() {
  if (listeningOrientFilter === "portrait") return "Filter: portrait images";
  if (listeningOrientFilter === "landscape") return "Filter: landscape images";
  return "Filter: all orientations";
}

function cycleListeningOrientFilter() {
  const order = ["all", "portrait", "landscape"];
  listeningOrientFilter = order[(order.indexOf(listeningOrientFilter) + 1) % order.length];
  render();
}

const PLACE_ICON_SVG = {
  outdoor: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l5 6h-2.5l4 6h-13l4-6H7z" fill="currentColor" fill-opacity="0.1"/><path d="M12 15v6"/></svg>`,
  indoor: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11.5L12 4l8.5 7.5"/><path d="M6 9.5V20h12V9.5" fill="currentColor" fill-opacity="0.1"/><path d="M10 20v-5h4v5"/></svg>`,
  all: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12.5L7.5 7l5.5 5.5"/><path d="M4 11v9h7v-9" fill="currentColor" fill-opacity="0.1"/><path d="M18 5l4 9h-8z" fill="currentColor" fill-opacity="0.1"/><path d="M18 14v6"/></svg>`,
};

function listeningPlaceFilterLabel() {
  if (listeningPlaceFilter === "outdoor") return "Filter: outdoor images";
  if (listeningPlaceFilter === "indoor") return "Filter: indoor images";
  return "Filter: indoor and outdoor";
}

function cycleListeningPlaceFilter() {
  const order = ["all", "outdoor", "indoor"];
  listeningPlaceFilter = order[(order.indexOf(listeningPlaceFilter) + 1) % order.length];
  render();
}

const ICON_PERSON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5" fill="currentColor" fill-opacity="0.1"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/></svg>`;
const ICON_PEOPLE = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" fill="currentColor" fill-opacity="0.1"/><path d="M2.5 20c0-4 2.8-6.5 6.5-6.5s6.5 2.5 6.5 6.5"/><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2c2.2.9 3.5 3 3.5 5.8"/></svg>`;

function listeningPeopleFilterIcon() {
  return listeningPeopleFilter === "all"
    ? ICON_PEOPLE
    : `${ICON_PERSON}<span class="listening-people-count">${listeningPeopleFilter}</span>`;
}

function listeningPeopleFilterLabel() {
  if (listeningPeopleFilter === "all") return "Filter: any number of people";
  return `Filter: ${listeningPeopleFilter} ${listeningPeopleFilter === 1 ? "person" : "people"}`;
}

// Options come from the loaded data, so new counts show up without code changes
function cycleListeningPeopleFilter() {
  const counts = new Set((cache.listening || []).map((r) => r.item[R.EXTRA].peopleCount).filter(Number.isInteger));
  const order = ["all", ...[...counts].sort((a, b) => a - b)];
  listeningPeopleFilter = order[(order.indexOf(listeningPeopleFilter) + 1) % order.length];
  render();
}

function renderListeningToolbar() {
  return `
    <div class="list-toolbar listening-toolbar">
      <div class="listening-filter-group">
        <span class="list-toolbar-label">Filter by:</span>
        <button type="button" class="sort-btn icon-only listening-orient-btn" id="listeningPlaceFilter" aria-label="${listeningPlaceFilterLabel()}" title="${listeningPlaceFilterLabel()}">
          ${PLACE_ICON_SVG[listeningPlaceFilter]}
        </button>
        <button type="button" class="sort-btn icon-only listening-orient-btn" id="listeningPeopleFilter" aria-label="${listeningPeopleFilterLabel()}" title="${listeningPeopleFilterLabel()}">
          ${listeningPeopleFilterIcon()}
        </button>
        <button type="button" class="sort-btn icon-only listening-orient-btn" id="listeningOrientFilter" aria-label="${listeningOrientFilterLabel()}" title="${listeningOrientFilterLabel()}">
          ${listeningOrientFilterIcon()}
        </button>
      </div>
    </div>
  `;
}

function captureSearchFocus() {
  const el = document.getElementById("searchInput");
  if (!el || document.activeElement !== el) return null;
  return { start: el.selectionStart, end: el.selectionEnd, value: el.value };
}

function restoreSearchFocus(state) {
  if (!state) return;
  searchQuery = state.value;
  const el = document.getElementById("searchInput");
  if (!el) return;
  if (el.value !== state.value) el.value = state.value;
  el.focus();
  try {
    el.setSelectionRange(state.start, state.end);
  } catch {
    /* input types that ignore selection */
  }
}

// State
const cache = { listening: null, reading: null };
const loadMeta = {
  listening: { inProgress: false, started: false, promise: null },
  reading: { inProgress: false, started: false, promise: null },
};
const loadedUrls = { listening: new Set(), reading: new Set() };
const svgCache = new WeakMap();
const expandedItems = new Set();

let currentTab = "listening";
let sortDir = 1;
let readingAllExpanded = false;
let searchQuery = "";
/** @type {"comfy"|"compact"} */
let densityMode = localStorage.getItem("density") === "compact" ? "compact" : "comfy";
/** @type {"all"|"portrait"|"landscape"} */
let listeningOrientFilter = "all";
/** @type {"all"|"outdoor"|"indoor"} */
let listeningPlaceFilter = "all";
/** @type {"all"|number} */
let listeningPeopleFilter = "all";

const svgMetaCache = new WeakMap();

const ICON_EXPAND_ALL = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9l4-4 4 4"/><path d="M8 15l4 4 4-4"/></svg>`;
const ICON_COLLAPSE_ALL = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 6l-5 4-5-4"/><path d="M7 18l5-4 5 4"/></svg>`;
let currentDetail = null;

// Filter state for tree navigation
let filterKind = null; // 'listening' | 'reading' | null
let filterCat = null;  // category name or null for all
let filterSubCat = null; // sub-cat name or null for all
let filterName = null;  // test name or null for all

// Sidebar footer (GitHub repo meta)
const sidebarFooter = { contributorsHtml: null, lastUpdated: null };
let githubMetaFetchStarted = false;

// Elements
const main = document.getElementById("main");
const themeBtn = document.getElementById("themeBtn");
const themeIcon = document.getElementById("themeIcon");
const scrollTopBtn = document.getElementById("scrollTop");
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");

// Mobile sidebar state
let sidebarOpen = false;
const isMobile = () => window.innerWidth <= 768;

function toggleSidebar() {
  sidebarOpen = !sidebarOpen;
  sidebar.classList.toggle("open", sidebarOpen);
  if (sidebarOpen && isMobile()) {
    // Show overlay on mobile
    let overlay = document.getElementById("sidebarOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "sidebarOverlay";
      overlay.className = "sidebar-overlay";
      overlay.addEventListener("click", closeSidebar);
      document.body.appendChild(overlay);
    }
    overlay.classList.add("open");
  } else {
    const overlay = document.getElementById("sidebarOverlay");
    if (overlay) overlay.classList.remove("open");
  }
}

function closeSidebar() {
  sidebarOpen = false;
  sidebar.classList.remove("open");
  const overlay = document.getElementById("sidebarOverlay");
  if (overlay) overlay.classList.remove("open");
}

// IndexedDB for caching larger JSON files (much better than localStorage 5MB limit)
// Rename when the record format changes, so files cached in the old format are not reused.
// (Bumping the version instead would block while an old tab is still open.)
const DB_NAME = "toeic-keys-cache-v3";
const DB_VERSION = 1;
window.indexedDB?.deleteDatabase("toeic-keys-cache");
const STORE_NAME = "data-cache";
const CACHE_EXPIRY = 60 * 60 * 1000; // 1 hour

let db = null;
let manifest = null; // Will be loaded from data/manifest.json

// Load manifest from data/manifest.json
async function loadManifest() {
  try {
    const res = await fetch("data/manifest.json");
    if (!res.ok) throw new Error("Failed to load manifest");
    manifest = await res.json();
    console.log("Loaded manifest:", Object.keys(manifest));
    return manifest;
  } catch (e) {
    console.error("Manifest load failed:", e);
    // Fallback - old flat format for backwards compat
    manifest = {
      listening: { Hacker: ["data/listening/l-hacker-keys.json"] },
      reading: { Hacker: ["data/reading/r-hacker-keys.json"] }
    };
    return manifest;
  }
}

async function openDB() {
  if (db) return db;
  
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };
    
    request.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
  });
}

async function getCachedData(key) {
  try {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      
      req.onsuccess = () => {
        const result = req.result;
        if (!result) return resolve(null);
        
        const isExpired = Date.now() - result.timestamp > CACHE_EXPIRY;
        resolve(isExpired ? null : result.data);
      };
      
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return null;
  }
}

async function setCachedData(key, data) {
  try {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put({ key, data, timestamp: Date.now() });
      
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn("Cache write failed:", e);
  }
}

function collectKindUrls(kind) {
  const categories = manifest[kind];
  if (!categories || typeof categories !== "object") return [];
  const urls = [];
  for (const catName of Object.keys(categories)) {
    for (const url of categories[catName]) urls.push(url);
  }
  return urls;
}

function wrapFileRecords(kind, url, records) {
  const wrapped = [];
  records.forEach((row, i) => {
    if (!Array.isArray(row)) {
      console.warn(`⚠️ [${url}:${i}] Invalid record, skipped`);
      return;
    }
    if (kind === "listening") {
      const img = row[R.EXTRA];
      if (!img || !img.svg) {
        console.warn(`⚠️ [${url}:${i}] Missing [3].svg, skipped (name: "${row[R.NAME] || "N/A"}")`);
        return;
      }
    } else if (kind === "reading") {
      if (!row[R.EXTRA]) {
        console.warn(`⚠️ [${url}:${i}] Missing [3] fl, skipped (name: "${row[R.NAME] || "N/A"}")`);
        return;
      }
      if (!Array.isArray(row[R.KEYS])) {
        console.warn(`⚠️ [${url}:${i}] Missing [4] keys, skipped (name: "${row[R.NAME] || "N/A"}")`);
        return;
      }
    }
    wrapped.push({ item: row, file: url, i });
  });
  return wrapped;
}

function appendToCache(kind, rows) {
  if (!cache[kind]) cache[kind] = [];
  for (const row of rows) {
    row.globalIndex = cache[kind].length;
    cache[kind].push(row);
  }
}

const loadProgress = { total: 0, done: 0, hideTimer: null };

function setTopProgress(percent, visible = true) {
  const wrap = document.getElementById("topProgress");
  const bar = document.getElementById("topProgressBar");
  if (!wrap || !bar) return;
  if (loadProgress.hideTimer) {
    clearTimeout(loadProgress.hideTimer);
    loadProgress.hideTimer = null;
  }
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  wrap.setAttribute("aria-valuenow", String(clamped));
  bar.style.width = `${clamped}%`;
  wrap.classList.toggle("active", visible);
}

function updateLoadProgress() {
  const anyLoading = Object.values(loadMeta).some((m) => m.inProgress);
  if (loadProgress.total > 0 && loadProgress.done < loadProgress.total) {
    const pct = 10 + (loadProgress.done / loadProgress.total) * 80;
    setTopProgress(pct, true);
    return;
  }
  if (!anyLoading && !uiUpdateQueued) {
    setTopProgress(100, true);
    loadProgress.hideTimer = setTimeout(() => {
      const wrap = document.getElementById("topProgress");
      const bar = document.getElementById("topProgressBar");
      if (wrap) wrap.classList.remove("active");
      if (bar) {
        setTimeout(() => {
          if (!wrap?.classList.contains("active")) bar.style.width = "0%";
        }, 260);
      }
      loadProgress.hideTimer = null;
    }, 250);
  } else if (loadProgress.total > 0) {
    setTopProgress(92, true);
  }
}

let uiUpdateQueued = false;
function scheduleUIUpdate() {
  if (uiUpdateQueued) return;
  uiUpdateQueued = true;
  requestAnimationFrame(() => {
    uiUpdateQueued = false;
    const searchFocus = captureSearchFocus();
    renderSidebar();
    if (
      searchFocus &&
      currentTab === "reading" &&
      !currentDetail &&
      main.querySelector(".reading-list")
    ) {
      refreshReadingListOnly();
      restoreSearchFocus(searchFocus);
    } else {
      render();
    }
    updateLoadProgress();
  });
}

async function fetchFileRecords(url) {
  let cached = await getCachedData(url);
  if (cached && Array.isArray(cached)) {
    console.log(`✓ [${url}] from cache`);
    return cached;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error(`Not an array (${typeof data})`);
  await setCachedData(url, data);
  console.log(`✓ [${url}] ${data.length} items`);
  return data;
}

async function loadOneFile(kind, url) {
  if (loadedUrls[kind].has(url)) return;
  try {
    const records = await fetchFileRecords(url);
    const wrapped = wrapFileRecords(kind, url, records);
    appendToCache(kind, wrapped);
    loadedUrls[kind].add(url);
    scheduleUIUpdate();
  } catch (e) {
    console.error(`❌ [${url}] ${e.name || "Error"}: ${e.message}`);
  } finally {
    loadProgress.done++;
    updateLoadProgress();
  }
}

async function loadKindParallel(kind) {
  if (!manifest) await loadManifest();
  const urls = collectKindUrls(kind);
  if (!urls.length) {
    if (!cache[kind]) cache[kind] = [];
    return;
  }
  await Promise.all(urls.map((url) => loadOneFile(kind, url)));
}

function ensure(kind) {
  if (loadMeta[kind].promise) return loadMeta[kind].promise;

  loadMeta[kind].started = true;
  loadMeta[kind].inProgress = true;

  loadMeta[kind].promise = loadKindParallel(kind)
    .catch((e) => {
      console.error(`❌ load ${kind}:`, e);
      if (!cache[kind]) cache[kind] = [];
    })
    .finally(() => {
      loadMeta[kind].inProgress = false;
      loadMeta[kind].promise = null;
      scheduleUIUpdate();
    });

  return loadMeta[kind].promise;
}

// Render functions
function renderLoading() {
  return `
    <div class="welcome">
      <div class="welcome-icon" style="animation: pulse 1.5s infinite;">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 6v6l4 2"/>
        </svg>
      </div>
      <h1>Loading…</h1>
      <p>Fetching the latest data</p>
    </div>
  `;
}

function getSvg(row) {
  if (!Array.isArray(row)) {
    console.warn(`⚠️ [getSvg] Invalid row`);
    return null;
  }
  const img = row[R.EXTRA];
  if (!img || !img.svg) {
    console.warn(`⚠️ [getSvg] Missing [3].svg for: "${row[R.NAME] || "N/A"}"`);
    return null;
  }
  if (svgCache.has(row)) return svgCache.get(row).cloneNode(true);
  try {
    const tmpl = new DOMParser().parseFromString(img.svg, "image/svg+xml").documentElement;
    svgCache.set(row, tmpl);
    return tmpl.cloneNode(true);
  } catch (e) {
    console.error(`❌ [getSvg] Parse SVG failed for "${row[R.NAME] || "N/A"}": ${e.message}`);
    return null;
  }
}

function renderListeningCards(rows) {
  if (!rows.length) {
    return `
      ${renderListeningToolbar()}
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
          <path d="M12 19v4M8 23h8"/>
        </svg>
        <p>No listening tests found</p>
      </div>
    `;
  }
  
  const sorted = [...rows].sort((a, b) =>
    sortDir * (a.item[R.NAME] || "").localeCompare(b.item[R.NAME] || "", "en", { numeric: true })
  );

  const compact = isCompactDensity();
  const fitGrid = compact || listeningOrientFilter !== "all";
  const gridClass = fitGrid ? "cards-grid cards-grid--fit" : "cards-grid cards-grid--uniform";
  
  return `
    ${renderListeningToolbar()}
    <div class="${gridClass}">
      ${sorted.map(row => {
        // Skip items without valid SVG
        const svgEl = getSvg(row.item);
        if (!svgEl) return "";
        
        // Show meta based on current filter context (order: cat -> sub-cat -> name)
        let cardMeta;
        if (filterName && filterCat === row.item[R.CAT] && filterSubCat === row.item[R.SUB_CAT]) {
          cardMeta = "";
        } else if (filterSubCat && filterCat === row.item[R.CAT]) {
          cardMeta = row.item[R.NAME] || "";
        } else if (filterCat && filterCat === row.item[R.CAT]) {
          cardMeta = `${row.item[R.SUB_CAT] || ""} • ${row.item[R.NAME] || ""}`;
        } else {
          cardMeta = `${row.item[R.CAT] || ""} • ${row.item[R.SUB_CAT] || ""} • ${row.item[R.NAME] || ""}`;
        }
        const { w, h } = getSvgMeta(row.item);
        const landscape = w >= h;
        let cardStyle = "";
        if (fitGrid) {
          let cardW;
          if (compact) {
            cardW = landscape ? "min(33.333vw, 280px)" : "min(25vw, 200px)";
          } else {
            cardW = landscape ? "min(44vw, 260px)" : "min(40vw, 196px)";
          }
          cardStyle = ` style="--card-ar: ${w} / ${h}; --card-w: ${cardW};"`;
        }
        return `
        <button class="card" data-index="${row.globalIndex}" data-orient="${landscape ? "landscape" : "portrait"}"${cardStyle} onclick="openListening(${row.globalIndex})">
          <div class="card-thumb">
            ${svgEl.outerHTML}
          </div>
          <div class="card-body">
            ${filterName ? `<div class="card-title">${row.item[R.NAME] || row.item[R.CAT]}</div>` : ""}
            ${cardMeta ? `<div class="card-meta"><span>${cardMeta}</span></div>` : ""}
          </div>
        </button>
        `;
      }).join("")}
    </div>
  `;
}

function getReadingRowsForView() {
  let rows = cache.reading || [];
  if (filterKind === "reading") {
    if (filterCat) {
      rows = rows.filter(r => r.item[R.CAT] === filterCat);
      if (filterSubCat) {
        rows = rows.filter(r => r.item[R.SUB_CAT] === filterSubCat);
        if (filterName) {
          rows = rows.filter(r => r.item[R.NAME] === filterName);
        }
      }
    }
  }
  return rows;
}

function sortAndFilterReadingRows(rows) {
  let sorted = [...rows].sort((a, b) =>
    sortDir * (flTitles(a.item)[0] || "").localeCompare(flTitles(b.item)[0] || "", "en", { numeric: true })
  );
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    sorted = sorted.filter(row => flMatchesSearch(row.item, q));
  }
  return sorted;
}

function readingTitlesHtml(titles) {
  const comfy = !isCompactDensity();
  const visible = comfy ? titles : titles.slice(0, 1);
  if (!visible.length) {
    return `<div class="reading-titles"><div class="reading-title-line">Untitled</div></div>`;
  }
  return `<div class="reading-titles">${visible.map((t) => `<div class="reading-title-line">${escapeHtml(t)}</div>`).join("")}</div>`;
}

function readingListItemsHtml(sorted) {
  return sorted.map(row => {
    const titles = flTitles(row.item);
    const isOpen = expandedItems.has(row.globalIndex);
    const bodyExtraTitles = isCompactDensity() ? titles.slice(1) : [];
    let metaInfo;
    if (filterName && filterCat === row.item[R.CAT] && filterSubCat === row.item[R.SUB_CAT]) {
      metaInfo = "";
    } else if (filterSubCat && filterCat === row.item[R.CAT]) {
      metaInfo = row.item[R.NAME] || "";
    } else if (filterCat) {
      metaInfo = `${row.item[R.SUB_CAT] || ""} • ${row.item[R.NAME] || ""}`;
    } else {
      metaInfo = `${row.item[R.CAT] || ""} • ${row.item[R.SUB_CAT] || ""} • ${row.item[R.NAME] || ""}`;
    }
    return `
      <div class="reading-item ${isOpen ? "expanded" : ""}" data-index="${row.globalIndex}">
        <div class="reading-main">
          <button class="reading-header" onclick="toggleReading(${row.globalIndex})">
            <div class="reading-expand">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
                <path d="M9 18l6-6-6-6"/>
              </svg>
            </div>
            ${readingTitlesHtml(titles)}
          </button>
          <div class="reading-meta">
            <span class="reading-meta-text">${metaInfo}</span>
          </div>
        </div>
        <div class="reading-body">
          ${bodyExtraTitles.map(t => `<div class="reading-extra">${escapeHtml(t)}</div>`).join("")}
          <div class="reading-answers">
            ${(row.item[R.KEYS] || []).map((k, i) => `
              <div class="answer-chip">${i + 1}. ${escapeHtml(k)}</div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function updateReadingSearchChrome() {
  const sb = document.getElementById("searchBox");
  const sc = document.getElementById("searchClear");
  if (sb) sb.classList.toggle("has-value", searchQuery.length > 0);
  if (sc) sc.style.display = searchQuery ? "block" : "none";
}

function refreshReadingListOnly() {
  const listEl = main.querySelector(".reading-list");
  if (!listEl || currentTab !== "reading" || currentDetail) return;
  const sorted = sortAndFilterReadingRows(getReadingRowsForView());
  listEl.innerHTML = readingListItemsHtml(sorted);
  updateBreadcrumb();
  syncReadingExpandToggleBtn();
}

function expandAllVisibleReading() {
  sortAndFilterReadingRows(getReadingRowsForView()).forEach((row) => {
    expandedItems.add(row.globalIndex);
  });
  refreshReadingListOnly();
}

function collapseAllVisibleReading() {
  sortAndFilterReadingRows(getReadingRowsForView()).forEach((row) => {
    expandedItems.delete(row.globalIndex);
  });
  refreshReadingListOnly();
}

function syncReadingExpandToggleBtn() {
  const btn = document.getElementById("readingExpandToggle");
  if (!btn) return;
  btn.innerHTML = readingAllExpanded ? ICON_COLLAPSE_ALL : ICON_EXPAND_ALL;
  btn.classList.toggle("active", readingAllExpanded);
  btn.setAttribute("aria-label", readingAllExpanded ? "Collapse all passages" : "Expand all passages");
}

function toggleReadingExpandAll() {
  if (readingAllExpanded) {
    collapseAllVisibleReading();
    readingAllExpanded = false;
  } else {
    expandAllVisibleReading();
    readingAllExpanded = true;
  }
  syncReadingExpandToggleBtn();
}

function renderReadingList(rows) {
  if (!rows.length) {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        </svg>
        <p>No reading passages found</p>
      </div>
    `;
  }

  const sorted = sortAndFilterReadingRows(rows);

  return `
    <div class="list-toolbar reading-search">
      <div class="search-box" id="searchBox">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="8"/>
          <path d="M21 21l-4.35-4.35"/>
        </svg>
        <input type="text" id="searchInput" placeholder="Search passage titles…" autocomplete="off" value="${escapeAttr(searchQuery)}">
        <button type="button" class="search-clear" id="searchClear" style="${searchQuery ? "" : "display:none"}">✕</button>
      </div>
      <button type="button" class="sort-btn icon-only reading-expand-toggle" id="readingExpandToggle" aria-label="Expand all passages">
        ${ICON_EXPAND_ALL}
      </button>
    </div>
    <div class="reading-list">
      ${readingListItemsHtml(sorted)}
    </div>
  `;
}

function renderDetail(item) {
  return `
    <div class="detail-view">
      <div class="detail-answers">
        <div class="answers-grid">
          ${item[R.KEYS].map((k, i) => `
            <div class="answer-cell">
              <span class="answer-num">${i + 1}</span>
              <span class="answer-letter">${k}</span>
            </div>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

function render() {
  const searchFocus = captureSearchFocus();
  if (searchFocus) searchQuery = searchFocus.value;

  if (searchQuery && currentTab === "listening") {
    currentTab = "reading";
  }

  if (currentDetail) {
    main.innerHTML = renderDetail(currentDetail);
    return;
  }

  if (currentTab === "listening") {
    let rows = cache.listening || [];

    // Apply filters
    if (filterKind === "listening") {
      if (filterCat) {
        rows = rows.filter(r => r.item[R.CAT] === filterCat);
        if (filterSubCat) {
          rows = rows.filter(r => r.item[R.SUB_CAT] === filterSubCat);
          if (filterName) {
            rows = rows.filter(r => r.item[R.NAME] === filterName);
          }
        }
      }
    }

    rows = filterListeningImages(rows);

    if (!rows.length && loadMeta.listening.inProgress) {
      main.innerHTML = renderLoading();
    } else {
      main.innerHTML = renderListeningCards(rows);
    }
    if (!loadMeta.listening.started) ensure("listening");
  } else {
    const rows = getReadingRowsForView();

    if (!rows.length && loadMeta.reading.inProgress) {
      main.innerHTML = renderLoading();
    } else {
      main.innerHTML = renderReadingList(rows);
    }
    if (!loadMeta.reading.started) ensure("reading");
  }
  updateBreadcrumb();
  restoreSearchFocus(searchFocus);
  syncReadingExpandToggleBtn();
}

// Actions
window.openListening = function(index) {
  const rows = cache.listening;
  if (!rows || !rows[index]) return;
  const item = rows[index].item;
  filterKind = "listening";
  filterCat = item[R.CAT];
  filterSubCat = item[R.SUB_CAT] || null;
  filterName = item[R.NAME] || null;
  currentDetail = item;
  render();
  renderSidebar();
  updateBreadcrumb();
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.toggleReading = function(index) {
  if (expandedItems.has(index)) {
    expandedItems.delete(index);
  } else {
    expandedItems.add(index);
  }
  const el = document.querySelector(`.reading-item[data-index="${index}"]`);
  if (el) {
    el.classList.toggle("expanded", expandedItems.has(index));
  }
};

window.backToList = function() {
  currentDetail = null;
  filterCat = null;
  filterSubCat = null;
  filterName = null;
  render();
  renderSidebar();
};

// Drawer
function renderSidebar() {
  const listeningData = cache.listening || [];
  const readingData = cache.reading || [];
  
  // Group listening by cat then sub-cat
  const listeningByCat = groupBy(listeningData, R.CAT);
  const readingByCat = groupBy(readingData, R.CAT);
  
  sidebar.innerHTML = `
    <div class="sidebar-header">
      <span class="sidebar-title">Contents</span>
      <button class="sidebar-close-btn" onclick="closeSidebar()" aria-label="Close sidebar">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
    </div>
    <nav class="sidebar-nav">
      <div class="drawer-tree">
        <!-- Listening Section -->
        <div class="tree-folder ${filterKind === 'listening' ? 'open' : ''}" data-type="listening">
          <div class="tree-folder-header">
            <button class="tree-arrow-btn" onclick="toggleTreeFolder(this)">
              <svg class="tree-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
            </button>
            <button class="tree-label-btn" onclick="setFilter('listening', null, null, null)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              </svg>
              <span>Listening</span>
              <span class="tree-count">${listeningData.length}</span>
            </button>
          </div>
          <div class="tree-children">
            ${listeningByCat.map(g => renderTreeCatGroup('listening', g, listeningData)).join("")}
          </div>
        </div>

        <!-- Reading Section -->
        <div class="tree-folder ${filterKind === 'reading' ? 'open' : ''}" data-type="reading">
          <div class="tree-folder-header">
            <button class="tree-arrow-btn" onclick="toggleTreeFolder(this)">
              <svg class="tree-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
            </button>
            <button class="tree-label-btn" onclick="setFilter('reading', null, null, null)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
              </svg>
              <span>Reading</span>
              <span class="tree-count">${formatReadingCount(readingData)}</span>
            </button>
          </div>
          <div class="tree-children">
            ${readingByCat.map(g => renderTreeCatGroup('reading', g, readingData)).join("")}
          </div>
        </div>
      </div>
    </nav>
    <footer class="sidebar-footer">
      <p class="sidebar-contributors"><strong>Contributors:</strong> <span id="contributorsList">${sidebarFooter.contributorsHtml ?? "Loading…"}</span></p>
      <p id="updatedDate"><strong>Last Updated:</strong> ${sidebarFooter.lastUpdated ?? "Loading…"}</p>
    </footer>
  `;
}

function renderTreeCatGroup(kind, catGroup, allData) {
  const catName = catGroup.key;
  const catRows = allData.filter(r => r.item[R.CAT] === catName);
  const subCatGroups = groupBySubCat(catRows);
  const isActive = filterKind === kind && filterCat === catName;
  const catCountLabel = kind === "reading" ? formatReadingCount(catRows) : catRows.length;

  return `
    <div class="tree-folder tree-sub ${isActive ? 'open' : ''}" data-type="${kind}" data-cat="${catName}">
      <div class="tree-folder-header">
        <button class="tree-arrow-btn" onclick="toggleTreeFolder(this)">
          <svg class="tree-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
        </button>
        <button class="tree-label-btn" onclick="setFilter('${kind}', '${catName}', null, null)">
          <span>${catName}</span>
          <span class="tree-count">${catCountLabel}</span>
        </button>
      </div>
      <div class="tree-children">
        ${subCatGroups.map(sg => {
          const subRows = catRows.filter(r => (r.item[R.SUB_CAT] || "Other") === sg.key);
          const subCountLabel = kind === "reading" ? formatReadingCount(subRows) : subRows.length;
          return `
          <div class="tree-folder tree-test ${filterKind === kind && filterCat === catName && filterSubCat === sg.key ? 'open' : ''}" data-type="${kind}" data-cat="${catName}" data-subcat="${sg.key}">
            <div class="tree-folder-header">
              <button class="tree-arrow-btn" onclick="toggleTreeFolder(this)">
                <svg class="tree-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </button>
              <button class="tree-label-btn" onclick="setFilter('${kind}', '${catName}', '${sg.key}', null);">
                <span>${sg.key}</span>
                <span class="tree-count">${subCountLabel}</span>
              </button>
            </div>
            <div class="tree-children">
              ${sg.tests.map(test => `
                <button class="tree-item ${filterKind === kind && filterCat === catName && filterSubCat === sg.key && filterName === test ? 'active' : ''}"
                        onclick="setFilter('${kind}', '${catName}', '${sg.key}', '${test}');">
                  <span>${test}</span>
                </button>
              `).join("")}
            </div>
          </div>
        `;
        }).join("")}
      </div>
    </div>
  `;
}

window.toggleTreeFolder = function(btn) {
  const folder = btn.closest('.tree-folder');
  folder.classList.toggle('open');
};

window.setFilter = function(kind, cat, subCat, name) {
  filterKind = kind;
  filterCat = cat;
  filterSubCat = subCat || null;
  filterName = name || null;
  currentTab = kind;
  currentDetail = null;
  render();
  updateBreadcrumb();
  renderSidebar();
};

function groupBy(rows, idx) {
  const map = new Map();
  rows.forEach(r => {
    const k = r.item[idx];
    if (!map.has(k)) map.set(k, { key: k, count: 0 });
    map.get(k).count++;
  });
  return [...map.values()].sort((a, b) => compareSortKey(a.key, b.key));
}

function groupBySubCat(rows) {
  const map = new Map();
  rows.forEach(r => {
    const k = r.item[R.SUB_CAT] || "Other";
    if (!map.has(k)) map.set(k, { key: k, count: 0, tests: [] });
    map.get(k).count++;
    const testName = r.item[R.NAME];
    if (testName && !map.get(k).tests.includes(testName)) {
      map.get(k).tests.push(testName);
    }
  });
  return [...map.values()]
    .map((g) => {
      g.tests.sort(compareSortKey);
      return g;
    })
    .sort((a, b) => compareSortKey(a.key, b.key));
}

// Breadcrumb
const breadcrumb = document.getElementById("breadcrumb");

function updateBreadcrumb() {
  if (!breadcrumb) return;
  breadcrumb.style.display = "flex";

  const kindLabel = (k) => k === "listening" ? "Listening" : "Reading";

  // Helper to compute count from current filtered state
  const getCount = () => {
    if (currentDetail) return 1;
    if (currentTab === "listening") {
      let rows = cache.listening || [];
      if (filterKind === "listening") {
        if (filterCat) {
          rows = rows.filter(r => r.item[R.CAT] === filterCat);
          if (filterSubCat) {
            rows = rows.filter(r => r.item[R.SUB_CAT] === filterSubCat);
            if (filterName) rows = rows.filter(r => r.item[R.NAME] === filterName);
          }
        }
      }
      return filterListeningImages(rows).length;
    } else {
      let rows = cache.reading || [];
      if (filterKind === "reading") {
        if (filterCat) {
          rows = rows.filter(r => r.item[R.CAT] === filterCat);
          if (filterSubCat) {
            rows = rows.filter(r => r.item[R.SUB_CAT] === filterSubCat);
            if (filterName) rows = rows.filter(r => r.item[R.NAME] === filterName);
          }
        }
      }
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        rows = rows.filter(row => flMatchesSearch(row.item, q));
      }
      return formatReadingBreadcrumbCount(rows);
    }
  };

  const countHtml = currentTab === "reading"
    ? `<span class="breadcrumb-count">${getCount()}</span>`
    : `<span class="breadcrumb-count">${getCount()} tests</span>`;

  // Detail view - show item info with filter context (only for listening)
  if (currentDetail && currentTab === "listening") {
    const k = currentTab;
    let html = `<button onclick="backToList()">${kindLabel(k)}</button>`;
    const item = currentDetail;

    if (filterCat || item[R.CAT]) {
      const cat = filterCat || item[R.CAT];
      if (filterKind === currentTab) {
        html += `<span class="breadcrumb-sep">›</span><button onclick="setFilter('${currentTab}', '${cat}', null, null)">${cat}</button>`;
      } else {
        html += `<span class="breadcrumb-sep">›</span><span>${cat}</span>`;
      }
    }
    if (filterSubCat || item[R.SUB_CAT]) {
      const subCat = filterSubCat || item[R.SUB_CAT];
      if (filterKind === currentTab) {
        html += `<span class="breadcrumb-sep">›</span><button onclick="setFilter('${currentTab}', '${filterCat || item[R.CAT]}', '${subCat}', null)">${subCat}</button>`;
      } else {
        html += `<span class="breadcrumb-sep">›</span><span>${subCat}</span>`;
      }
    }
    if (filterName) {
      html += `<span class="breadcrumb-sep">›</span><span class="breadcrumb-current">${filterName}</span>`;
    }
    breadcrumb.innerHTML = `<div class="breadcrumb-path">${html}</div>`;
    return;
  }

  // List view - always show breadcrumb
  const k = filterKind || currentTab || "listening";
  let html = "";

  if (filterName) {
    html = `
      <button onclick="clearFilter()">${kindLabel(k)}</button>
      <span class="breadcrumb-sep">›</span>
      <button onclick="setFilter('${k}', '${filterCat}', null, null)">${filterCat}</button>
      <span class="breadcrumb-sep">›</span>
      <button onclick="setFilter('${k}', '${filterCat}', '${filterSubCat}', null)">${filterSubCat}</button>
      <span class="breadcrumb-sep">›</span>
      <span class="breadcrumb-current">${filterName}</span>
    `;
  } else if (filterSubCat) {
    html = `
      <button onclick="clearFilter()">${kindLabel(k)}</button>
      <span class="breadcrumb-sep">›</span>
      <button onclick="setFilter('${k}', '${filterCat}', null, null)">${filterCat}</button>
      <span class="breadcrumb-sep">›</span>
      <span class="breadcrumb-current">${filterSubCat}</span>
    `;
  } else if (filterCat) {
    html = `
      <button onclick="clearFilter()">${kindLabel(k)}</button>
      <span class="breadcrumb-sep">›</span>
      <span class="breadcrumb-current">${filterCat}</span>
    `;
  } else {
    html = `<span class="breadcrumb-current">${kindLabel(k)}</span>`;
  }

  breadcrumb.innerHTML = `<div class="breadcrumb-path">${html}</div>${countHtml}`;
}

window.clearFilter = function() {
  filterKind = currentTab;
  filterCat = null;
  filterSubCat = null;
  filterName = null;
  updateBreadcrumb();
  render();
};

main.addEventListener("input", (e) => {
  if (e.target.id !== "searchInput") return;
  searchQuery = e.target.value;
  updateReadingSearchChrome();
  if (searchQuery.trim() && !loadMeta.reading.started) ensure("reading");
  refreshReadingListOnly();
});

main.addEventListener("click", (e) => {
  if (e.target.closest("#readingExpandToggle")) {
    toggleReadingExpandAll();
    return;
  }
  if (e.target.closest("#listeningOrientFilter")) {
    cycleListeningOrientFilter();
    return;
  }
  if (e.target.closest("#listeningPlaceFilter")) {
    cycleListeningPlaceFilter();
    return;
  }
  if (e.target.closest("#listeningPeopleFilter")) {
    cycleListeningPeopleFilter();
    return;
  }
  if (e.target.id !== "searchClear" && !e.target.closest("#searchClear")) return;
  searchQuery = "";
  const si = document.getElementById("searchInput");
  if (si) si.value = "";
  updateReadingSearchChrome();
  refreshReadingListOnly();
  si?.focus();
});

// Menu button - toggle sidebar on mobile
if (menuBtn) {
  menuBtn.addEventListener("click", toggleSidebar);
}

// Sidebar (always visible on desktop)
renderSidebar();

// Keyboard shortcut for search
document.addEventListener("keydown", e => {
  if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    e.preventDefault();
    document.getElementById("searchInput")?.focus();
  }
});

// Init - load manifest first, then load all data kinds
async function init() {
  setTopProgress(8, true);
  await loadManifest();

  const kinds = Object.keys(manifest);
  loadProgress.total = kinds.reduce((sum, kind) => sum + collectKindUrls(kind).length, 0);
  loadProgress.done = 0;
  updateLoadProgress();

  // Load all kinds defined in manifest
  for (const kind of kinds) {
    ensure(kind);
  }

  render();
  renderSidebar();
}

init();

// Handle resize
window.addEventListener("resize", () => {
  if (!isMobile()) closeSidebar();
});

// Theme toggle
let isDark = localStorage.getItem("theme") === "dark" || 
  (!localStorage.getItem("theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);

function setTheme(dark) {
  isDark = dark;
  localStorage.setItem("theme", dark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  updateThemeIcon();
}

function updateThemeIcon() {
  if (!themeIcon) return;
  if (isDark) {
    // Moon icon
    themeIcon.innerHTML = `
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    `;
  } else {
    // Sun icon
    themeIcon.innerHTML = `
      <circle cx="12" cy="12" r="5"/>
      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
    `;
  }
}

themeBtn?.addEventListener("click", () => setTheme(!isDark));

document.documentElement.setAttribute("data-density", densityMode);
syncDensityBtn();
document.getElementById("densityBtn")?.addEventListener("click", () => {
  setDensity(isCompactDensity() ? "comfy" : "compact");
});

// Sort button
const sortBtn = document.getElementById("sortBtn");
sortBtn?.addEventListener("click", () => {
  sortDir *= -1;
  sortBtn.classList.toggle("active", sortDir === -1);
  sortBtn.querySelector(".sort-btn-text").textContent = sortDir === 1 ? "A-Z" : "Z-A";
  render();
});

// Set initial theme
setTheme(isDark);

// Scroll to top button
window.addEventListener("scroll", () => {
  if (scrollTopBtn) {
    scrollTopBtn.classList.toggle("visible", window.scrollY > 300);
  }
});

scrollTopBtn?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

function getGitHubRepo() {
  const host = location.hostname;
  if (host.endsWith(".github.io")) {
    const owner = host.slice(0, -".github.io".length);
    const repo = location.pathname.split("/").filter(Boolean)[0];
    if (owner && repo) return { owner, repo };
  }
  return { owner: "nghinm", repo: "toeic-keys" };
}

const GH_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatCommitDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const dd = String(d.getDate()).padStart(2, "0");
  const mon = GH_MONTHS[d.getMonth()];
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${dd} ${mon} ${yyyy}, ${hh}:${mm}:${ss}`;
}

const EXCLUDED_CONTRIBUTOR = /\[bot\]$|^(dependabot|renovate(?:-bot)?|github-actions|cursoragent|cursor[-_]?bot|devin-ai|copilot|allcontributors|web-flow)$/i;

function isHumanContributor(c) {
  if (!c || !c.login) return false;
  if (c.type === "Bot") return false;
  return !EXCLUDED_CONTRIBUTOR.test(c.login);
}

async function ghFetch(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  return res.json();
}

async function fetchGitHubRepoMeta() {
  if (githubMetaFetchStarted) return;
  githubMetaFetchStarted = true;

  const { owner, repo } = getGitHubRepo();
  const base = `/repos/${owner}/${repo}`;

  try {
    const [commits, contributors] = await Promise.all([
      ghFetch(`${base}/commits?per_page=1`),
      ghFetch(`${base}/contributors?per_page=100`),
    ]);

    const commitDate = commits?.[0]?.commit?.committer?.date;
    if (commitDate) {
      sidebarFooter.lastUpdated = formatCommitDate(commitDate) ?? "Unavailable";
    } else {
      sidebarFooter.lastUpdated = "Unavailable";
    }

    const humans = Array.isArray(contributors)
      ? contributors.filter(isHumanContributor)
      : [];

    sidebarFooter.contributorsHtml = humans.length
      ? humans.map(c => `<a href="${c.html_url}" target="_blank" rel="noopener">${c.login}</a>`).join(", ")
      : "None";
  } catch {
    sidebarFooter.contributorsHtml = sidebarFooter.contributorsHtml ?? "Unavailable";
    sidebarFooter.lastUpdated = sidebarFooter.lastUpdated ?? "Unavailable";
  }

  renderSidebar();
}

fetchGitHubRepoMeta();
