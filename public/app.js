"use strict";

// State persisted in the browser: owned sets + manual piece adjustments.
// First run is seeded with the two sets from Florian's photo.
const LS_KEY = "briquebox-v1";
let state = JSON.parse(localStorage.getItem(LS_KEY) || "null");
if (!state) {
  state = { ownedSets: {}, adjustments: {} };
  save();
}
function save() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

let catalog = null;
let currentView = "builds";
let catalogKind = null; // "duplo" | "all"
let catalogPref = localStorage.getItem("briquebox-pref") || "both";
function visibleSets() {
  if (!catalog) return [];
  if (catalogPref === "duplo") return catalog.sets.filter((s) => s.duplo);
  if (catalogPref === "lego") return catalog.sets.filter((s) => !s.duplo);
  return catalog.sets;
}
let setByNum = new Map();
let partImg = new Map(); // "part|color" -> image url

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const baseNum = (num) => num.replace(/-\d+$/, "");
const key = (p, c) => `${p}|${c}`;

function inventory(ignoreColor = false) {
  const inv = new Map();
  const add = (p, c, q) => {
    const k = ignoreColor ? p : key(p, c);
    inv.set(k, (inv.get(k) || 0) + q);
  };
  for (const [num, count] of Object.entries(state.ownedSets)) {
    const set = setByNum.get(num);
    if (!set) continue;
    for (const part of set.parts) add(part.p, part.c, part.q * count);
  }
  for (const [k, delta] of Object.entries(state.adjustments)) {
    const [p, c] = k.split("|");
    add(p, Number(c), delta);
  }
  for (const [k, q] of inv) if (q <= 0) inv.delete(k);
  return inv;
}

function coverage(set, inv, ignoreColor) {
  let needed = 0, have = 0;
  const missing = [];
  for (const part of set.parts) {
    const owned = inv.get(ignoreColor ? part.p : key(part.p, part.c)) || 0;
    needed += part.q;
    have += Math.min(owned, part.q);
    if (owned < part.q) missing.push({ ...part, missing: part.q - owned });
  }
  return { needed, have, pct: needed ? have / needed : 0, missing };
}

function setCard(set, extra = "") {
  const owned = state.ownedSets[set.num] || 0;
  return `<article class="card ${owned ? "owned-card" : "not-owned-card"}" data-open="${set.num}" style="cursor:pointer">
    <img src="${esc(set.img)}" alt="" loading="lazy">
    <h3>${esc(set.name)}</h3>
    <div class="meta">${baseNum(set.num)} · ${set.year} · ${esc(set.theme)} · ${set.numParts} ${t("pieces")}</div>
    ${owned ? `<span class="badge owned">${t("inCollection")} ×${owned}</span>` : ""}
    ${extra}
    <div class="row">
      <button class="action" data-open="${set.num}">${t("seePdf")}</button>
      ${owned
        ? `<button class="ghost" data-remove-set="${set.num}">${t("remove")}</button>`
        : `<button class="ghost" data-add-set="${set.num}">${t("add")}</button>`}
    </div>
  </article>`;
}

function renderSummary() {
  const inv = inventory();
  const totalPieces = [...inv.values()].reduce((a, b) => a + b, 0);
  const setCount = Object.values(state.ownedSets).reduce((a, b) => a + b, 0);
  $("#summary").textContent =
    `${setCount} boîte(s) · ${totalPieces} pièces · ${inv.size} références différentes. ` +
    `Catalogue : ${visibleSets().length} constructions.`;
}

let buildsCache = null;
function renderBuilds() {
  const q = $("#build-search").value.trim().toLowerCase();
  const ignoreColor = $("#ignore-color").checked;
  const onlyBuildable = $("#only-buildable").checked;
  const cacheKey = `${catalog.sets.length}|${catalogPref}|${ignoreColor}|${JSON.stringify(state)}`;
  if (!buildsCache || buildsCache.key !== cacheKey) {
    const inv = inventory(ignoreColor);
    buildsCache = { key: cacheKey,
      rows: visibleSets().map((set) => ({ set, cov: coverage(set, inv, ignoreColor) })) };
  }
  let rows = buildsCache.rows;
  const minYear = Number($("#year-filter").value || 2019);
  if (minYear) rows = rows.filter(({ set }) => set.year >= minYear || state.ownedSets[set.num]);
  if (q) rows = rows.filter(({ set }) =>
    set.name.toLowerCase().includes(q) || baseNum(set.num).startsWith(q));
  if (onlyBuildable) rows = rows.filter(({ cov }) => cov.pct === 1);
  rows.sort((a, b) =>
    b.cov.pct - a.cov.pct ||
    (a.cov.needed - a.cov.have) - (b.cov.needed - b.cov.have) ||
    b.set.year - a.set.year);
  $("#builds").innerHTML = rows.slice(0, 60).map(({ set, cov }) => {
    const pct = Math.round(cov.pct * 100);
    const missingCount = cov.needed - cov.have;
    const badge = cov.pct === 1
      ? `<span class="badge ok">${t("buildable")}</span>`
      : `<span class="badge">${t("missingBadge", pct, missingCount)}</span>`;
    const bar = `<div class="bar ${cov.pct === 1 ? "full" : ""}"><div style="width:${pct}%"></div></div>`;
    return setCard(set, badge + bar);
  }).join("") || `<p class="hint">${t("nothingFound")}</p>`;
}

function renderSets() {
  const q = $("#set-search").value.trim().toLowerCase();
  $("#set-results").innerHTML = q
    ? visibleSets()
        .filter((s) => s.name.toLowerCase().includes(q) || baseNum(s.num).startsWith(q))
        .slice(0, 24).map((s) => setCard(s)).join("")
    : "";
  const owned = Object.keys(state.ownedSets)
    .map((num) => setByNum.get(num)).filter(Boolean);
  $("#owned-sets").innerHTML = owned.map((set) => setCard(set, `
    <div class="qty">
      <button data-set-qty="${set.num}|-1">−</button>
      <strong>${state.ownedSets[set.num]}</strong>
      <button data-set-qty="${set.num}|1">+</button>
    </div>`)).join("") || `<p class="hint">${t("noBox")}</p>`;
}

function baseQty(p, c) {
  let n = 0;
  for (const [num, count] of Object.entries(state.ownedSets)) {
    const set = setByNum.get(num);
    if (!set) continue;
    for (const part of set.parts) if (part.p === p && part.c === c) n += part.q * count;
  }
  return n;
}

function renderParts() {
  const q = $("#part-search").value.trim().toLowerCase();
  const ownedOnly = $("#parts-owned-only").checked;
  const inv = inventory();
  let entries = [...inv.entries()].map(([k, qty]) => {
    const [p, c] = k.split("|");
    return { p, c: Number(c), qty };
  });
  if (!ownedOnly && q) {
    // Search the whole part catalog so loose bricks can be added.
    const seen = new Set(entries.map((e) => key(e.p, e.c)));
    for (const [k] of partImg) {
      if (seen.has(k)) continue;
      const [p, c] = k.split("|");
      entries.push({ p, c: Number(c), qty: 0 });
    }
  }
  if (q) entries = entries.filter(({ p }) =>
    p.toLowerCase().includes(q) ||
    (catalog.partNames[p] || "").toLowerCase().includes(q));
  entries.sort((a, b) => b.qty - a.qty || a.p.localeCompare(b.p));
  $("#parts").innerHTML = entries.slice(0, 100).map(({ p, c, qty }) => {
    const color = catalog.colors[String(c)] || { name: "?", rgb: "cccccc" };
    const base = baseQty(p, c);
    const delta = state.adjustments[key(p, c)] || 0;
    const detail = delta
      ? `${t("viaBoxes", base)} ${delta > 0 ? "+" : "−"} ${Math.abs(delta)} ${delta > 0 ? t("loose") : t("lost")} · <a href="#" data-part-reset="${p}|${c}">${t("reset")}</a>`
      : t("viaBoxes", base);
    return `<div class="part">
      <img src="${esc(partImg.get(key(p, c)) || "")}" alt="" loading="lazy" data-open-part="${p}|${c}" style="cursor:pointer">
      <div class="info" data-open-part="${p}|${c}" style="cursor:pointer">
        <div class="name">${esc(catalog.partNames[p] || p)}</div>
        <div class="meta"><span class="swatch" style="background:#${color.rgb}"></span>${esc(color.name)} · ${t("ref")} ${esc(p)}</div>
        <div class="meta">${detail}</div>
      </div>
      <div class="qty">
        <button data-part-qty="${p}|${c}|-1">−</button>
        <strong>${qty}</strong>
        <button data-part-qty="${p}|${c}|1">+</button>
      </div>
    </div>`;
  }).join("") || `<p class="hint">${t("noPiece")}</p>`;
}

function showDetail() {
  currentView = "detail";
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.remove("active"));
  document.querySelectorAll(".view").forEach((v) =>
    v.classList.toggle("active", v.id === "view-detail"));
  window.scrollTo(0, 0);
}

function openPart(p, c) {
  const color = catalog.colors[String(c)] || { name: "?", rgb: "cccccc" };
  const qty = inventory().get(key(p, c)) || 0;
  const containing = visibleSets()
    .filter((set) => set.parts.some((part) => part.p === p))
    .sort((a, b) => (state.ownedSets[b.num] ? 1 : 0) - (state.ownedSets[a.num] ? 1 : 0) || b.year - a.year);
  const q = encodeURIComponent(p);
  $("#detail-body").innerHTML = `
    <img class="hero" src="${esc(partImg.get(key(p, c)) || "")}" alt="" style="max-height:220px;object-fit:contain">
    <h2>${esc(catalog.partNames[p] || p)}</h2>
    <p class="meta">Réf. ${esc(p)} · <span class="swatch" style="background:#${color.rgb}"></span>${esc(color.name)} · tu en as ${qty} (${baseQty(p, c)} via tes boîtes${(state.adjustments[key(p, c)] || 0) ? `, ajustement ${state.adjustments[key(p, c)] > 0 ? "+" : ""}${state.adjustments[key(p, c)]}` : ""})</p>
    <h3>${t("orderPiece")}</h3>
    <p><a href="https://www.bricklink.com/v2/search.page?q=${q}" target="_blank" rel="noopener">BrickLink</a> ·
    <a href="https://www.lego.com/fr-be/pick-and-build/pick-a-brick?query=${q}" target="_blank" rel="noopener">LEGO Pick a Brick</a></p>
    <p class="hint">${t("checkColor", esc(color.name))}</p>
    <h3>${t("containing", containing.length)}</h3>
    <div class="grid">${containing.slice(0, 60).map((set) => setCard(set)).join("") || `<p class="hint">${t("noneCatalog")}</p>`}</div>`;
  showDetail();
}

function openSet(num) {
  const set = setByNum.get(num);
  if (!location.hash.startsWith("#boite/")) history.pushState(null, "", `#boite/${encodeURIComponent(num)}`);
  const ignoreColor = $("#ignore-color").checked;
  const cov = coverage(set, inventory(ignoreColor), ignoreColor);
  const pct = Math.round(cov.pct * 100);
  const pdfPage = `https://www.lego.com/fr-be/service/building-instructions/${baseNum(set.num)}`;
  const missingHtml = cov.missing.length
    ? `<h3>${t("missingTitle", cov.needed - cov.have)}</h3><div class="parts-list">` +
      cov.missing.map((m) => {
        const color = catalog.colors[String(m.c)] || { name: "?", rgb: "cccccc" };
        const q = encodeURIComponent(m.p);
        return `<div class="part">
          <img src="${esc(partImg.get(key(m.p, m.c)) || "")}" alt="" loading="lazy" data-open-part="${m.p}|${m.c}" style="cursor:pointer">
          <div class="info" data-open-part="${m.p}|${m.c}" style="cursor:pointer">
            <div class="name">${esc(catalog.partNames[m.p] || m.p)}</div>
            <div class="meta"><span class="swatch" style="background:#${color.rgb}"></span>${esc(color.name)} · ${t("ref")} ${esc(m.p)}</div>
            <div class="meta"><a href="https://www.bricklink.com/v2/search.page?q=${q}" target="_blank" rel="noopener" onclick="event.stopPropagation()">BrickLink</a> ·
            <a href="https://www.lego.com/fr-be/pick-and-build/pick-a-brick?query=${q}" target="_blank" rel="noopener" onclick="event.stopPropagation()">LEGO Pick a Brick</a></div>
          </div>
          <div class="qty"><strong>×${m.missing}</strong></div>
        </div>`;
      }).join("") + `</div><p class="hint">${t("clickPiece")}</p>`
    : `<p><strong>${t("allPieces")}</strong></p>`;
  $("#detail-body").innerHTML = `
    <img class="hero" src="${esc(set.img)}" alt="">
    <h2>${esc(set.name)}</h2>
    <p class="meta">${baseNum(set.num)} · ${set.year} · ${esc(set.theme)} · ${set.numParts} ${t("pieces")} · ${t("buildablePct", pct)}</p>
    ${missingHtml}
    <h3>${t("manual")}</h3>
    <div id="booklets" class="toolbar"></div>
    <div id="pdf-viewer">
      <div class="pdf-controls">
        <button id="pdf-prev" aria-label="Page précédente">◀</button>
        <span id="pdf-page">${t("loading")}</span>
        <button id="pdf-next" aria-label="Page suivante">▶</button>
        <button id="pdf-zoom" aria-label="Zoom">🔍</button>
      </div>
      <div id="pdf-stage"><canvas id="pdf-canvas"></canvas></div>
    </div>
    <p class="hint">${t("manualHint")} <a href="${pdfPage}" target="_blank" rel="noopener">${t("manualVersion")}</a> ${t("ifNeeded")}</p>`;
  showDetail();
  // Sets with several booklets get one button per booklet.
  fetch(`/api/pdf?set=${baseNum(set.num)}&list=1`).then((r) => r.json()).then(({ booklets }) => {
    if (booklets > 1) {
      $("#booklets").innerHTML = Array.from({ length: booklets }, (_, i) =>
        `<button class="booklet-cover ${i === 0 ? "selected" : ""}" data-booklet="${i}">
           <canvas data-cover="${i}"></canvas><span>${t("booklet", i + 1, booklets)}</span>
         </button>`).join("");
      renderBookletCovers(baseNum(set.num), booklets);
    }
  }).catch(() => {});
  loadPdf(baseNum(set.num), 0);
}

function renderAll() {
  renderSummary();
  const active = document.querySelector(".view.active")?.id;
  if (active === "view-builds") renderBuilds();
  else if (active === "view-sets") renderSets();
  else if (active === "view-parts") renderParts();
}

document.addEventListener("click", (e) => {
  const booklet = e.target.closest("[data-booklet]");
  if (booklet) {
    document.querySelectorAll(".booklet-cover").forEach((b) =>
      b.classList.toggle("selected", b === booklet));
    loadPdf(pdfState.set, Number(booklet.dataset.booklet)); return;
  }
  const partEl = e.target.closest("[data-open-part]");
  if (partEl) { const [p, c] = partEl.dataset.openPart.split("|");
    location.hash = `piece/${encodeURIComponent(p)}/${c}`; return; }
  const resetEl = e.target.closest("[data-part-reset]");
  if (resetEl) { e.preventDefault(); delete state.adjustments[resetEl.dataset.partReset]; save(); renderAll(); return; }
  const t = e.target.closest("[data-open],[data-add-set],[data-remove-set],[data-set-qty],[data-part-qty]");
  if (!t) return;
  if (t.dataset.open) openSet(t.dataset.open);
  if (t.dataset.addSet) { state.ownedSets[t.dataset.addSet] = (state.ownedSets[t.dataset.addSet] || 0) + 1; save(); renderAll(); }
  if (t.dataset.removeSet) { delete state.ownedSets[t.dataset.removeSet]; save(); renderAll(); }
  if (t.dataset.setQty) {
    const [num, d] = t.dataset.setQty.split("|");
    state.ownedSets[num] = Math.max(0, (state.ownedSets[num] || 0) + Number(d));
    if (!state.ownedSets[num]) delete state.ownedSets[num];
    save(); renderAll();
  }
  if (t.dataset.partQty) {
    const [p, c, d] = t.dataset.partQty.split("|");
    const k = key(p, c);
    state.adjustments[k] = (state.adjustments[k] || 0) + Number(d);
    if (!state.adjustments[k]) delete state.adjustments[k];
    save(); renderAll();
  }
});

// --- Navigation par URL : chaque écran, recherche et filtre vit dans le hash,
// donc un refresh (ou un lien partagé) retombe exactement au même endroit.
const VIEW_HASH = { builds: "constructions", sets: "boites", parts: "pieces", profile: "profil" };
const HASH_VIEW = Object.fromEntries(Object.entries(VIEW_HASH).map(([k, v]) => [v, k]));
let applyingHash = false;

function showView(view) {
  currentView = view;
  document.querySelectorAll("#tabs button").forEach((b) =>
    b.classList.toggle("active", b.dataset.view === view));
  document.querySelectorAll(".view").forEach((v) =>
    v.classList.toggle("active", v.id === `view-${view}`));
  renderAll();
}

function hashForState() {
  const params = new URLSearchParams();
  if (currentView === "builds") {
    const q = $("#build-search").value.trim();
    if (q) params.set("q", q);
    if ($("#ignore-color").checked) params.set("couleurs", "ignorees");
    if ($("#only-buildable").checked) params.set("complet", "1");
    if ($("#year-filter").value !== "2019") params.set("annee", $("#year-filter").value);
  } else if (currentView === "sets") {
    const q = $("#set-search").value.trim();
    if (q) params.set("q", q);
  } else if (currentView === "parts") {
    const q = $("#part-search").value.trim();
    if (q) params.set("q", q);
    if (!$("#parts-owned-only").checked) params.set("toutes", "1");
  }
  const qs = params.toString();
  return `#${VIEW_HASH[currentView]}${qs ? "?" + qs : ""}`;
}

function syncHash() {
  if (applyingHash) return;
  history.replaceState(null, "", hashForState());
}

function routeFromHash() {
  const raw = location.hash.replace(/^#/, "");
  const piece = raw.match(/^piece\/([^/]+)\/(\d+)$/);
  if (piece) { if (catalog) openPart(decodeURIComponent(piece[1]), Number(piece[2])); return; }
  const set = raw.match(/^boite\/(.+)$/);
  if (set) { if (catalog) openSet(decodeURIComponent(set[1])); return; }
  const [path, qs] = raw.split("?");
  const view = HASH_VIEW[path] || "builds";
  const params = new URLSearchParams(qs || "");
  applyingHash = true;
  $("#build-search").value = view === "builds" ? params.get("q") || "" : $("#build-search").value;
  $("#set-search").value = view === "sets" ? params.get("q") || "" : $("#set-search").value;
  $("#part-search").value = view === "parts" ? params.get("q") || "" : $("#part-search").value;
  if (view === "builds") {
    $("#ignore-color").checked = params.get("couleurs") === "ignorees";
    $("#only-buildable").checked = params.get("complet") === "1";
    $("#year-filter").value = params.get("annee") || localStorage.getItem("briquebox-year") || "2019";
  }
  if (view === "parts") $("#parts-owned-only").checked = params.get("toutes") !== "1";
  $("#modal").hidden = true;
  showView(view);
  applyingHash = false;
}
window.addEventListener("hashchange", routeFromHash);

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-view]");
  if (!btn) return;
  showView(btn.dataset.view);
  history.pushState(null, "", hashForState());
});
let searchTimer;
for (const id of ["build-search", "set-search", "part-search"])
  $(`#${id}`).addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { renderAll(); syncHash(); }, 200);
  });
$("#year-filter").value = localStorage.getItem("briquebox-year") || "2019";
$("#year-filter").addEventListener("change", (e) => {
  localStorage.setItem("briquebox-year", e.target.value); renderBuilds(); syncHash();
});
for (const id of ["ignore-color", "only-buildable", "parts-owned-only"])
  $(`#${id}`).addEventListener("change", () => { renderAll(); syncHash(); });
$("#modal-close").addEventListener("click", () => {
  $("#modal").hidden = true;
  history.replaceState(null, "", hashForState());
});
$("#modal").addEventListener("click", (e) => {
  if (e.target.id === "modal") { $("#modal").hidden = true; history.replaceState(null, "", hashForState()); }
});

function decode(data) {
  // Format v2: index-based parts, image URLs stored as suffixes.
  const partNames = {};
  for (const [num, name] of data.parts) partNames[num] = name;
  const sets = data.sets.map((s) => ({
    ...s,
    img: `https://cdn.rebrickable.com/media/sets/${s.img}`,
    parts: s.parts.map(([idx, c, q]) => ({ p: data.parts[idx][0], c, q })),
  }));
  partImg = new Map(Object.entries(data.partImgs).map(([k, suffix]) => {
    const [idx, c] = k.split("|");
    return [key(data.parts[Number(idx)][0], c),
            `https://cdn.rebrickable.com/media/parts/${suffix}`];
  }));
  return { sets, partNames, colors: data.colors, partImg };
}

async function loadCatalog(file) {
  $("#summary").textContent = t("loadingCatalog");
  if (file === "all") {
    // Full catalog is split in chunks (GitHub file-size limit); merge them.
    const chunks = await Promise.all(['1a', '1b', 2, 3, 4, 5, 6].map(async (i) =>
      decode(await (await fetch(`catalog-all-${i}.json`)).json())));
    catalog = {
      sets: chunks.flatMap((c) => c.sets),
      partNames: Object.assign({}, ...chunks.map((c) => c.partNames)),
      colors: Object.assign({}, ...chunks.map((c) => c.colors)),
    };
    partImg = new Map(chunks.flatMap((c) => [...c.partImg]));
  } else {
    catalog = decode(await (await fetch(file)).json());
  }
  catalogKind = file === "all" ? "all" : "duplo";
  setByNum = new Map(catalog.sets.map((s) => [s.num, s]));
  renderAll();
  routeFromHash();
}

async function applyPref(pref) {
  catalogPref = pref;
  localStorage.setItem("briquebox-pref", pref);
  const need = pref === "duplo" ? "duplo" : "all";
  if (catalogKind !== need)
    await loadCatalog(need === "all" ? "all" : "catalog.json");
  else if (catalog) renderAll();
}

// Backup: the collection only lives in this browser's localStorage, so let
// Florian export it to a file and import it on another device.
$("#export-data").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app: "briquebox", version: 1, ...state }, null, 2)],
    { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "briquebox-collection.json";
  a.click();
  URL.revokeObjectURL(a.href);
  $("#backup-status").textContent = "Sauvegarde exportée : briquebox-collection.json";
});
$("#import-data").addEventListener("click", () => $("#import-file").click());
$("#import-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const clean = (obj) => obj && typeof obj === "object" && !Array.isArray(obj) &&
      Object.values(obj).every((v) => Number.isFinite(v));
    if (!clean(data.ownedSets) || !clean(data.adjustments)) throw new Error("format");
    state = { ownedSets: data.ownedSets, adjustments: data.adjustments };
    save();
    renderAll();
    $("#backup-status").textContent = "Sauvegarde importée, collection à jour ✅";
  } catch {
    $("#backup-status").textContent = "Ce fichier n'est pas une sauvegarde BriqueBox valide, rien n'a été modifié.";
  }
});

// Restore the last catalog choice: without this, a classic LEGO set added
// under "Tout LEGO" silently vanished from the inventory on reload, because
// the app always restarted on the DUPLO-only catalog.
applyPref(catalogPref).catch(() =>
  { $("#summary").textContent = "Impossible de charger le catalogue."; });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// --- PDF book viewer (PDF.js, streamed page by page) ---
const pdfState = { set: null, doc: null, page: 1, zoom: 1, rendering: false };
let pdfjsLib = null;

async function loadPdf(set, booklet) {
  pdfState.set = set;
  pdfState.page = 1;
  pdfState.zoom = 1;
  $("#pdf-page").textContent = t("loading");
  if (!pdfjsLib) {
    pdfjsLib = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.min.mjs");
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.worker.min.mjs";
  }
  try {
    pdfState.doc = await pdfjsLib.getDocument({
      url: `/api/pdf?set=${set}&i=${booklet}`,
      rangeChunkSize: 262144,
    }).promise;
    renderPdfPage();
  } catch {
    $("#pdf-page").textContent = t("manualNotFound");
  }
}

async function renderPdfPage() {
  const { doc, page } = pdfState;
  if (!doc || pdfState.rendering) return;
  pdfState.rendering = true;
  const pdfPage = await doc.getPage(page);
  const stage = $("#pdf-stage");
  const base = pdfPage.getViewport({ scale: 1 });
  // Fit the WHOLE page in the stage (booklets are wide spreads), then zoom.
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const fit = Math.min(stage.clientWidth / base.width,
                       stage.clientHeight / base.height);
  const viewport = pdfPage.getViewport({ scale: fit * pdfState.zoom * dpr });
  const canvas = $("#pdf-canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.width = `${base.width * fit * pdfState.zoom}px`;
  canvas.style.height = `${base.height * fit * pdfState.zoom}px`;
  await pdfPage.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  $("#pdf-page").textContent = `Page ${page} / ${doc.numPages}`;
  pdfState.rendering = false;
}

function pdfTurn(delta) {
  if (!pdfState.doc) return;
  const next = Math.min(Math.max(1, pdfState.page + delta), pdfState.doc.numPages);
  if (next !== pdfState.page) { pdfState.page = next; renderPdfPage(); }
}

document.addEventListener("click", (e) => {
  if (e.target.id === "pdf-prev") pdfTurn(-1);
  if (e.target.id === "pdf-next") pdfTurn(1);
  if (e.target.id === "pdf-zoom") {
    pdfState.zoom = pdfState.zoom === 1 ? 1.8 : 1;
    renderPdfPage();
  }
});
document.addEventListener("keydown", (e) => {
  if ($("#modal").hidden) return;
  if (e.key === "ArrowRight") pdfTurn(1);
  if (e.key === "ArrowLeft") pdfTurn(-1);
});
let touchX = null;
document.addEventListener("touchstart", (e) => {
  if (e.target.id === "pdf-canvas") touchX = e.touches[0].clientX;
}, { passive: true });
document.addEventListener("touchend", (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 60) pdfTurn(dx < 0 ? 1 : -1);
  touchX = null;
}, { passive: true });


// --- Compte, profil et synchronisation Supabase ---
const SUPABASE_URL = "https://btvdriwhqwhjujjhrkim.supabase.co";
const SUPABASE_KEY = "sb_publishable_Xw53ar6DZcCoveGNS6hLlA_iy3hoac9";
let supabase = null;
let currentUser = null;
let currentProfile = null;
let syncTimer = null;

const _saveLocal = save;
save = function () {
  _saveLocal();
  if (currentUser) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushCollection, 800);
  }
};

function authMessage(text) { $("#auth-message").textContent = text; }

async function pushCollection() {
  if (!supabase || !currentUser) return;
  const { error } = await supabase.from("user_collections").upsert({
    user_id: currentUser.id, data: state, updated_at: new Date().toISOString(),
  });
  $("#auth-status").textContent = error
    ? `Synchro impossible : ${error.message}`
    : `👋 ${currentProfile?.first_name || currentUser.email} · ${t("synced")}`;
}

async function pullCollection() {
  const { data, error } = await supabase.from("user_collections")
    .select("data").eq("user_id", currentUser.id).maybeSingle();
  if (error) { authMessage(`Synchro impossible : ${error.message}`); return; }
  if (data?.data) {
    state = data.data;
    _saveLocal();
    if (catalog) renderAll();
  } else {
    await pushCollection();
  }
}

async function loadProfile() {
  let { data } = await supabase.from("profiles")
    .select("*").eq("user_id", currentUser.id).maybeSingle();
  if (!data) {
    // First login after email confirmation: the profile typed at signup
    // could not be saved then (no session yet), so restore it now from
    // the auth metadata, falling back to the copy kept on this device.
    const meta = currentUser.user_metadata || {};
    let pending = null;
    try { pending = JSON.parse(localStorage.getItem("briquebox-pending-profile") || "null"); } catch { /* ignore */ }
    if (pending && pending.email !== currentUser.email) pending = null;
    const restored = {
      user_id: currentUser.id,
      first_name: meta.first_name || pending?.first_name || null,
      last_name: meta.last_name || pending?.last_name || null,
      age: meta.age ?? pending?.age ?? null,
      phone: meta.phone || pending?.phone || null,
      catalog_pref: meta.catalog_pref || pending?.catalog_pref || "both",
      language: meta.language || pending?.language || lang,
    };
    if (restored.first_name || restored.last_name || restored.phone || pending) {
      const { data: inserted } = await supabase.from("profiles")
        .upsert(restored).select().maybeSingle();
      data = inserted || restored;
      localStorage.removeItem("briquebox-pending-profile");
    }
  }
  currentProfile = data || null;
  if (currentProfile) {
    $("#pf-first").value = currentProfile.first_name || "";
    $("#pf-last").value = currentProfile.last_name || "";
    $("#pf-age").value = currentProfile.age ?? "";
    $("#pf-phone").value = currentProfile.phone || "";
    const radio = document.querySelector(
      `input[name="pf-pref"][value="${currentProfile.catalog_pref}"]`);
    if (radio) radio.checked = true;
    $("#profile-hello").textContent =
      t("hello", currentProfile.first_name || "");
    applyLang(currentProfile.language || lang);
    await applyPref(currentProfile.catalog_pref || "both");
  }
  renderAuth();
}

function renderAuth() {
  const logged = Boolean(currentUser);
  document.body.classList.toggle("guest", !logged);
  $("#profile-guest").hidden = logged;
  $("#profile-user").hidden = !logged;
  $("#auth-status").textContent = logged
    ? `👋 ${currentProfile?.first_name || currentUser.email} · ${t("synced")}`
    : "Collection sur cet appareil seulement. Crée ton compte dans Mon profil pour la retrouver partout.";
}

async function onLogin() {
  await loadProfile();
  await pullCollection();
  renderAuth();
}

async function initAuth() {
  const { createClient } = await import(
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const { data } = await supabase.auth.getSession();
  currentUser = data.session?.user || null;
  if (currentUser) await onLogin(); else renderAuth();
  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      currentUser = session?.user || null;
      document.body.classList.add("guest");
      $("#profile-guest").hidden = false;
      $("#profile-user").hidden = true;
      $("#auth-login").hidden = true;
      $("#auth-signup").hidden = true;
      $("#auth-reset").hidden = false;
      document.querySelector('[data-view="profile"]').click();
      authMessage("Choisis ton nouveau mot de passe.");
      $("#reset-password").focus();
      return;
    }
    const was = currentUser?.id;
    currentUser = session?.user || null;
    if (currentUser && currentUser.id !== was) await onLogin();
    else if (!currentUser) { currentProfile = null; renderAuth(); }
  });
}

$("#show-signup").addEventListener("click", () => {
  $("#auth-login").hidden = true; $("#auth-signup").hidden = false; $("#su-first").focus();
});
$("#show-login").addEventListener("click", () => {
  $("#auth-signup").hidden = true; $("#auth-login").hidden = false; $("#si-email").focus();
});
$("#signup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pref = document.querySelector('input[name="su-pref"]:checked').value;
  const profile = {
    first_name: $("#su-first").value.trim(),
    last_name: $("#su-last").value.trim(),
    age: $("#su-age").value ? Number($("#su-age").value) : null,
    phone: $("#su-phone").value.trim() || null,
    catalog_pref: pref,
    language: $("#su-lang").value,
  };
  authMessage("Création du compte…");
  const { data, error } = await supabase.auth.signUp({
    email: $("#su-email").value.trim(),
    password: $("#su-password").value,
    options: {
      // Carry the profile through email confirmation: with no session
      // yet, the profiles table cannot be written at signup time.
      data: profile,
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) { authMessage(`Oups : ${error.message}`); return; }
  if (!data.session) {
    localStorage.setItem("briquebox-pending-profile",
      JSON.stringify({ email: $("#su-email").value.trim(), ...profile }));
    authMessage("Compte créé ! Confirme ton email via le lien reçu, puis connecte-toi ci-dessous. Tes infos et ta préférence sont gardées, tu les retrouveras à la connexion.");
    return;
  }
  currentUser = data.user;
  const { error: profileError } = await supabase.from("profiles").upsert({
    user_id: currentUser.id,
    ...profile,
  });
  if (profileError) { authMessage(`Profil non enregistré : ${profileError.message}`); return; }
  localStorage.removeItem("briquebox-pending-profile");
  authMessage("");
  await onLogin();
  document.querySelector('[data-view="builds"]').click();
});

$("#signin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessage("Connexion…");
  const { error } = await supabase.auth.signInWithPassword({
    email: $("#si-email").value.trim(),
    password: $("#si-password").value,
  });
  if (error) { authMessage(`Oups : ${error.message}`); return; }
  authMessage("");
  document.querySelector('[data-view="builds"]').click();
});

$("#forgot-password").addEventListener("click", async () => {
  const email = $("#si-email").value.trim();
  if (!email) { authMessage("Écris d'abord ton email ci-dessus, puis touche « Mot de passe oublié ? »."); $("#si-email").focus(); return; }
  authMessage("Envoi du lien de réinitialisation…");
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  authMessage(error ? `Oups : ${error.message}`
    : "Lien envoyé ! Ouvre l'email reçu et touche le lien pour choisir un nouveau mot de passe.");
});

$("#reset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessage("Enregistrement…");
  const { error } = await supabase.auth.updateUser({
    password: $("#reset-password").value,
  });
  if (error) { authMessage(`Oups : ${error.message}`); return; }
  $("#auth-reset").hidden = true;
  $("#auth-login").hidden = false;
  authMessage("");
  await onLogin();
  document.querySelector('[data-view="builds"]').click();
});

$("#profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pref = document.querySelector('input[name="pf-pref"]:checked').value;
  const { error } = await supabase.from("profiles").upsert({
    user_id: currentUser.id,
    first_name: $("#pf-first").value.trim(),
    last_name: $("#pf-last").value.trim(),
    age: $("#pf-age").value ? Number($("#pf-age").value) : null,
    phone: $("#pf-phone").value.trim() || null,
    catalog_pref: pref,
    language: $("#pf-lang").value,
    updated_at: new Date().toISOString(),
  });
  if (error) { $("#profile-status").textContent = `Oups : ${error.message}`; return; }
  $("#profile-status").textContent = t("profileSaved");
  await loadProfile();
});

$("#auth-signout").addEventListener("click", () => supabase.auth.signOut());
initAuth().catch(() => authMessage("Connexion au compte impossible pour le moment."));


$("#detail-back").addEventListener("click", () => history.back());

applyLang(lang);
for (const id of ["#su-lang", "#pf-lang"])
  $(id).addEventListener("change", (e) => { applyLang(e.target.value); renderAll(); renderAuth(); });

async function renderBookletCovers(set, count) {
  // Covers are cached on the device: first visit renders them from the
  // PDFs, later visits show them instantly from local storage.
  const cacheKey = `briquebox-covers-${set}`;
  let cached = {};
  try { cached = JSON.parse(localStorage.getItem(cacheKey) || "{}"); } catch { /* ignore */ }
  const missing = [];
  for (let i = 0; i < count; i++) {
    const canvas = document.querySelector(`[data-cover="${i}"]`);
    if (!canvas) return;
    if (cached[i]) {
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width; canvas.height = img.height;
        canvas.getContext("2d").drawImage(img, 0, 0);
      };
      img.src = cached[i];
    } else missing.push(i);
  }
  if (!missing.length) return;
  if (!pdfjsLib) {
    pdfjsLib = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.min.mjs");
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.worker.min.mjs";
  }
  await Promise.all(missing.map(async (i) => {
    try {
      const doc = await pdfjsLib.getDocument({
        url: `/api/pdf?set=${set}&i=${i}`, rangeChunkSize: 131072 }).promise;
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 180 / base.width });
      const canvas = document.querySelector(`[data-cover="${i}"]`);
      if (!canvas) return;
      canvas.width = viewport.width; canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      cached[i] = canvas.toDataURL("image/jpeg", 0.72);
      try { localStorage.setItem(cacheKey, JSON.stringify(cached)); } catch { /* quota */ }
    } catch { /* cover stays blank, label still clickable */ }
  }));
}
