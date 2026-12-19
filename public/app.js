"use strict";

// State persisted in the browser: owned sets + manual piece adjustments.
// First run is seeded with the two sets from Florian's photo.
const LS_KEY = "briquebox-v1";
let state = JSON.parse(localStorage.getItem(LS_KEY) || "null");
if (!state) {
  state = { ownedSets: { "10914-1": 1, "10473-1": 1 }, adjustments: {} };
  save();
}
function save() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

let catalog = null;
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
  return `<article class="card">
    <img src="${esc(set.img)}" alt="" loading="lazy">
    <h3>${esc(set.name)}</h3>
    <div class="meta">${baseNum(set.num)} · ${set.year} · ${esc(set.theme)} · ${set.numParts} pièces</div>
    ${owned ? `<span class="badge owned">Dans ma collection ×${owned}</span>` : ""}
    ${extra}
    <div class="row">
      <button class="action" data-open="${set.num}">Voir &amp; PDF</button>
      ${owned
        ? `<button class="ghost" data-remove-set="${set.num}">Retirer</button>`
        : `<button class="ghost" data-add-set="${set.num}">+ Ajouter</button>`}
    </div>
  </article>`;
}

function renderSummary() {
  const inv = inventory();
  const totalPieces = [...inv.values()].reduce((a, b) => a + b, 0);
  const setCount = Object.values(state.ownedSets).reduce((a, b) => a + b, 0);
  $("#summary").textContent =
    `${setCount} boîte(s) · ${totalPieces} pièces · ${inv.size} références différentes. ` +
    `Catalogue : ${catalog.sets.length} constructions au catalogue.`;
}

let buildsCache = null;
function renderBuilds() {
  const q = $("#build-search").value.trim().toLowerCase();
  const ignoreColor = $("#ignore-color").checked;
  const onlyBuildable = $("#only-buildable").checked;
  const cacheKey = `${catalog.sets.length}|${ignoreColor}|${JSON.stringify(state)}`;
  if (!buildsCache || buildsCache.key !== cacheKey) {
    const inv = inventory(ignoreColor);
    buildsCache = { key: cacheKey,
      rows: catalog.sets.map((set) => ({ set, cov: coverage(set, inv, ignoreColor) })) };
  }
  let rows = buildsCache.rows;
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
      ? `<span class="badge ok">✓ Constructible à 100 %</span>`
      : `<span class="badge">${pct} % · il manque ${missingCount} pièce(s)</span>`;
    const bar = `<div class="bar ${cov.pct === 1 ? "full" : ""}"><div style="width:${pct}%"></div></div>`;
    return setCard(set, badge + bar);
  }).join("") || `<p class="hint">Rien trouvé. Ajoute des boîtes ou des pièces, puis reviens ici.</p>`;
}

function renderSets() {
  const q = $("#set-search").value.trim().toLowerCase();
  $("#set-results").innerHTML = q
    ? catalog.sets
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
    </div>`)).join("") || `<p class="hint">Aucune boîte pour l'instant. Cherche un numéro ci-dessus.</p>`;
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
    return `<div class="part">
      <img src="${esc(partImg.get(key(p, c)) || "")}" alt="" loading="lazy">
      <div class="info">
        <div class="name">${esc(catalog.partNames[p] || p)}</div>
        <div class="meta"><span class="swatch" style="background:#${color.rgb}"></span>${esc(color.name)} · réf. ${esc(p)}</div>
      </div>
      <div class="qty">
        <button data-part-qty="${p}|${c}|-1">−</button>
        <strong>${qty}</strong>
        <button data-part-qty="${p}|${c}|1">+</button>
      </div>
    </div>`;
  }).join("") || `<p class="hint">Aucune pièce trouvée.</p>`;
}

function openSet(num) {
  const set = setByNum.get(num);
  const ignoreColor = $("#ignore-color").checked;
  const cov = coverage(set, inventory(ignoreColor), ignoreColor);
  const pct = Math.round(cov.pct * 100);
  const pdfPage = `https://www.lego.com/fr-be/service/building-instructions/${baseNum(set.num)}`;
  const missingHtml = cov.missing.length
    ? `<h3>Il te manque ${cov.needed - cov.have} pièce(s)</h3><ul class="missing">` +
      cov.missing.map((m) => {
        const color = catalog.colors[String(m.c)] || { name: "?", rgb: "cccccc" };
        return `<li>${m.missing}× ${esc(catalog.partNames[m.p] || m.p)} ` +
          `(<span class="swatch" style="background:#${color.rgb}"></span>${esc(color.name)}, réf. ${esc(m.p)})</li>`;
      }).join("") + "</ul>"
    : `<p><strong>Tu as toutes les pièces. À toi de construire !</strong></p>`;
  $("#modal-body").innerHTML = `
    <img class="hero" src="${esc(set.img)}" alt="">
    <h2>${esc(set.name)}</h2>
    <p class="meta">${baseNum(set.num)} · ${set.year} · ${esc(set.theme)} · ${set.numParts} pièces · constructible à ${pct} % avec ton inventaire actuel</p>
    ${missingHtml}
    <h3>Notice de montage (PDF officiel LEGO)</h3>
    <div id="booklets" class="toolbar"></div>
    <iframe id="pdf-frame" src="/api/pdf?set=${baseNum(set.num)}&i=0"
      title="Notice LEGO ${baseNum(set.num)}" loading="lazy"></iframe>
    <p class="hint">Notice servie directement ici. <a href="${pdfPage}" target="_blank" rel="noopener">Version sur LEGO.com</a> si besoin.</p>`;
  $("#modal").hidden = false;
  // Sets with several booklets get one button per booklet.
  fetch(`/api/pdf?set=${baseNum(set.num)}&list=1`).then((r) => r.json()).then(({ booklets }) => {
    if (booklets > 1)
      $("#booklets").innerHTML = Array.from({ length: booklets }, (_, i) =>
        `<button data-booklet="${i}">Livret ${i + 1}/${booklets}</button>`).join("");
  }).catch(() => {});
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
    const frame = $("#pdf-frame");
    frame.src = frame.src.replace(/i=\d+/, `i=${booklet.dataset.booklet}`);
    return;
  }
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

$("#tabs").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-view]");
  if (!btn) return;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b === btn));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${btn.dataset.view}`));
  renderAll();
});
let searchTimer;
for (const id of ["build-search", "set-search", "part-search"])
  $(`#${id}`).addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderAll, 200);
  });
for (const id of ["ignore-color", "only-buildable", "parts-owned-only"])
  $(`#${id}`).addEventListener("change", renderAll);
$("#modal-close").addEventListener("click", () => { $("#modal").hidden = true; });
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") $("#modal").hidden = true; });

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
  $("#summary").textContent = "Chargement du catalogue…";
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
  setByNum = new Map(catalog.sets.map((s) => [s.num, s]));
  renderAll();
}

const CATALOG_KEY = "briquebox-catalog";
$("#catalog-select").addEventListener("change", (e) => {
  localStorage.setItem(CATALOG_KEY, e.target.value);
  loadCatalog(e.target.value).catch(() =>
    { $("#summary").textContent = "Impossible de charger le catalogue — lance le serveur local (voir README)."; });
});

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
const savedCatalog = localStorage.getItem(CATALOG_KEY);
if (savedCatalog === "all" || savedCatalog === "catalog.json")
  $("#catalog-select").value = savedCatalog;
loadCatalog($("#catalog-select").value).catch(() =>
  { $("#summary").textContent = "Impossible de charger le catalogue — lance le serveur local (voir README)."; });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
