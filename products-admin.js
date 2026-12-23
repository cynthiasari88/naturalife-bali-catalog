/* Naturalife Bali admin — Products view: stat filters, search, category, sort, list/grid layout,
   inline stock stepper and visibility switch. Builds on admin.js globals (db, productRows, loadProducts, money, safe). */
(() => {
  "use strict";
  const LOW = 5;
  const PREF = "nl-admin-products-v1";
  const ui = { filter: "all", category: "", sort: "new", view: "list" };
  try { Object.assign(ui, JSON.parse(localStorage.getItem(PREF) || "{}")); } catch (e) { /* storage unavailable */ }
  const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify({ sort: ui.sort, view: ui.view })); } catch (e) { /* ignore */ } };
  const el = id => document.getElementById(id);
  const esc = typeof safe === "function" ? safe : s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = typeof money === "function" ? money : n => "Rp " + Number(n || 0).toLocaleString("id-ID");
  /** Price cell: promo price + crossed-out normal price + PROMO tag when a promo is active. */
  const priceHtml = p => {
    const pr = window.NLLabels && NLLabels.promoOf(p, p.price);
    const b2b = window.NLAdminB2B && NLAdminB2B.has(p.id) ? '<span class="pc-b2b-tag">B2B</span>' : "";
    const L = window.NLLabels, ice = L && L.isInstantOnly && L.isInstantOnly(p) ? '<span class="pc-instant-tag" title="Instant delivery only (no JNE)">❄ Instant</span>' : "";
    return (pr ? '<span class="pc-promo-tag">PROMO</span><s class="pc-old">' + fmt(p.price) + "</s><b class=\"pc-new\">" + fmt(pr.price) + "</b>" : fmt(p.price)) + b2b + ice;
  };
  const rows = () => (typeof productRows !== "undefined" && Array.isArray(productRows) ? productRows : []);
  const stock = p => Math.max(0, Math.floor(Number(p.stock_quantity) || 0));
  const level = p => (stock(p) === 0 ? "out" : stock(p) <= LOW ? "low" : "ok");
  const LEVEL_LABEL = { ok: "In stock", low: "Low stock", out: "Out of stock" };

  const FILTERS = [
    { id: "all", label: "All products", test: () => true },
    { id: "active", label: "Visible", test: p => !!p.active },
    { id: "hidden", label: "Hidden", test: p => !p.active },
    { id: "low", label: "Low stock", hint: "1–" + LOW + " left", test: p => level(p) === "low" },
    { id: "out", label: "Out of stock", test: p => level(p) === "out" }
  ];

  const ICON = {
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    box: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>'
  };

  function thumb(p, cls) {
    const initial = esc((String(p.name || "?").trim()[0] || "?").toUpperCase());
    return '<span class="' + cls + '">' + (p.image_url ? '<img src="' + esc(p.image_url) + '" alt="" loading="lazy" onerror="this.remove()">' : "") + "<b>" + initial + "</b></span>";
  }
  function stepper(p) {
    const n = stock(p);
    return '<div class="pc-stock" data-level="' + level(p) + '">' +
      '<div class="pc-stepper"><button type="button" data-stock-step="-1" data-id="' + esc(p.id) + '" aria-label="Decrease stock of ' + esc(p.name) + '"' + (n === 0 ? " disabled" : "") + ">−</button>" +
      '<input type="number" min="0" step="1" inputmode="numeric" value="' + n + '" data-stock-input data-id="' + esc(p.id) + '" aria-label="Stock of ' + esc(p.name) + '">' +
      '<button type="button" data-stock-step="1" data-id="' + esc(p.id) + '" aria-label="Increase stock of ' + esc(p.name) + '">+</button></div>' +
      '<small><i></i><span data-stock-label>' + LEVEL_LABEL[level(p)] + "</span></small></div>";
  }
  function visSwitch(p) {
    return '<label class="pc-switch" title="' + (p.active ? "Visible in the storefront" : "Hidden from the storefront") + '">' +
      '<input type="checkbox" role="switch" data-visibility data-id="' + esc(p.id) + '"' + (p.active ? " checked" : "") + ' aria-label="Show ' + esc(p.name) + ' in the storefront">' +
      "<span></span><em>" + (p.active ? "Visible" : "Hidden") + "</em></label>";
  }
  const featured = p => (p.featured ? '<span class="pc-badge feat">' + ICON.star + "Featured</span>" : "");
  const editBtn = p => '<button type="button" class="pc-edit" data-edit-product="' + esc(p.id) + '" aria-label="Edit ' + esc(p.name) + '">' + ICON.edit + "<span>Edit</span></button>";

  function listRow(p) {
    return '<div class="pc-row' + (p.active ? "" : " is-hidden") + '" data-row="' + esc(p.id) + '">' +
      '<div class="pc-prod">' + thumb(p, "pc-thumb") + '<div class="pc-name"><strong>' + esc(p.name) + "</strong>" + featured(p) +
      "<small>" + esc((window.NLLabels ? NLLabels.packSize(p) : p.weight) || "") + (p.category ? '<span class="pc-sub-cat">' + (p.weight ? " · " : "") + esc(p.category) + "</span>" : "") + "</small>" + (window.NLLabels ? NLLabels.badges(p, "en", 8) : "") + "</div></div>" +
      '<div class="pc-cat"><span class="pc-pill">' + esc(p.category || "—") + "</span></div>" +
      '<div class="pc-price">' + priceHtml(p) + "</div>" +
      "<div>" + stepper(p) + "</div>" +
      "<div>" + visSwitch(p) + "</div>" +
      '<div class="pc-actions">' + editBtn(p) + "</div></div>";
  }
  function card(p) {
    return '<article class="pc-card' + (p.active ? "" : " is-hidden") + '" data-row="' + esc(p.id) + '">' +
      '<div class="pc-card-media">' + thumb(p, "pc-card-img") + featured(p) + (p.active ? "" : '<span class="pc-badge hid">Hidden</span>') + "</div>" +
      '<div class="pc-card-body"><small class="pc-card-cat">' + esc(p.category || "") + "</small><h3>" + esc(p.name) + "</h3>" +
      '<div class="pc-card-meta"><span class="pc-price">' + priceHtml(p) + "</span><span>" + esc((window.NLLabels ? NLLabels.packSize(p) : p.weight) || "") + "</span></div>" + (window.NLLabels ? NLLabels.badges(p, "en", 8) : "") +
      stepper(p) + '<div class="pc-card-foot">' + visSwitch(p) + editBtn(p) + "</div></div></article>";
  }

  function renderStats(all) {
    const box = el("pc-stats");
    if (!box) return;
    box.innerHTML = FILTERS.map(f => {
      const n = all.filter(f.test).length;
      return '<button type="button" class="pc-stat" data-filter="' + f.id + '" data-tone="' + f.id + '" aria-pressed="' + (ui.filter === f.id) + '">' +
        "<span>" + f.label + "</span><strong>" + n + "</strong>" + (f.hint ? "<small>" + f.hint + "</small>" : "") + "</button>";
    }).join("");
  }
  function renderCategories(all) {
    const sel = el("pc-category");
    if (!sel) return;
    const cats = [...new Set(all.map(p => String(p.category || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    if (ui.category && !cats.includes(ui.category)) ui.category = "";
    sel.innerHTML = '<option value="">All categories</option>' + cats.map(c => '<option value="' + esc(c) + '"' + (c === ui.category ? " selected" : "") + ">" + esc(c) + "</option>").join("");
  }

  function render() {
    const all = rows();
    renderStats(all);
    renderCategories(all);
    const q = (el("product-search").value || "").trim().toLowerCase();
    const f = FILTERS.find(x => x.id === ui.filter) || FILTERS[0];
    let list = all.filter(p => f.test(p) && (!ui.category || p.category === ui.category) &&
      (!q || [p.name, p.category, p.weight].join(" ").toLowerCase().includes(q)));
    const by = {
      new: (a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")),
      name: (a, b) => String(a.name || "").localeCompare(String(b.name || "")),
      "price-asc": (a, b) => (Number(a.price) || 0) - (Number(b.price) || 0),
      "price-desc": (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0),
      "stock-asc": (a, b) => stock(a) - stock(b)
    }[ui.sort] || (() => 0);
    list = list.slice().sort(by);

    el("pc-count").textContent = all.length ? (list.length === all.length ? all.length + " products" : "Showing " + list.length + " of " + all.length + " products") : "";
    document.querySelectorAll("[data-pc-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pcView === ui.view)));
    el("pc-sort").value = ui.sort;
    const box = el("products-table");
    box.className = "pc-list pc-" + ui.view;
    if (!all.length) {
      box.innerHTML = '<div class="pc-empty">' + ICON.box + "<h3>No products yet</h3><p>Add your first product to start selling.</p>" +
        '<button type="button" class="btn primary" data-pc-add>Add product</button></div>';
      return;
    }
    if (!list.length) {
      box.innerHTML = '<div class="pc-empty">' + ICON.box + "<h3>No products match</h3><p>Try another search, category or filter.</p>" +
        '<button type="button" class="btn light" data-pc-reset>Clear filters</button></div>';
      return;
    }
    box.innerHTML = ui.view === "grid"
      ? list.map(card).join("")
      : '<div class="pc-row pc-row-head" aria-hidden="true"><div>Product</div><div>Category</div><div>Price</div><div>Stock</div><div>Visibility</div><div></div></div>' + list.map(listRow).join("");
  }

  /* ---------- saving ---------- */
  const timers = {};
  function flash(id, text, bad) {
    document.querySelectorAll('[data-row="' + CSS.escape(id) + '"]').forEach(r => {
      let t = r.querySelector(".pc-toast");
      if (!t) { t = document.createElement("span"); t.className = "pc-toast"; r.appendChild(t); }
      t.textContent = text; t.classList.toggle("bad", !!bad); t.classList.add("show");
      clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1600);
    });
  }
  function paintStock(id) {
    const p = rows().find(x => String(x.id) === String(id));
    if (!p) return;
    document.querySelectorAll('[data-row="' + CSS.escape(id) + '"] .pc-stock').forEach(s => {
      s.dataset.level = level(p);
      s.querySelector("[data-stock-label]").textContent = LEVEL_LABEL[level(p)];
      const input = s.querySelector("[data-stock-input]");
      if (document.activeElement !== input) input.value = stock(p);
      s.querySelector('[data-stock-step="-1"]').disabled = stock(p) === 0;
    });
    renderStats(rows());
  }
  function setStock(id, value) {
    const p = rows().find(x => String(x.id) === String(id));
    if (!p) return;
    const n = Math.max(0, Math.min(99999, Math.floor(Number(value) || 0)));
    if (n === stock(p) && !timers[id]) { paintStock(id); return; }
    const before = timers[id] ? timers[id].before : stock(p);
    p.stock_quantity = n;
    paintStock(id);
    clearTimeout(timers[id] && timers[id].t);
    timers[id] = { before, t: setTimeout(async () => {
      delete timers[id];
      const { error } = await db.from("store_catalog").update({ stock_quantity: n, updated_at: new Date().toISOString() }).eq("id", p.id);
      if (error) { p.stock_quantity = before; paintStock(id); flash(id, "Not saved: " + error.message, true); }
      else flash(id, "Stock saved ✓");
    }, 600) };
  }
  async function setVisible(id, on, input) {
    const p = rows().find(x => String(x.id) === String(id));
    if (!p) return;
    p.active = on; input.disabled = true;
    const { error } = await db.from("store_catalog").update({ active: on, updated_at: new Date().toISOString() }).eq("id", p.id);
    input.disabled = false;
    if (error) p.active = !on;
    render();
    flash(id, error ? "Not saved: " + error.message : on ? "Now visible in the shop" : "Hidden from the shop", !!error);
  }

  /* ---------- events ---------- */
  document.addEventListener("click", e => {
    const t = e.target;
    const stat = t.closest("[data-filter]"); if (stat) { ui.filter = stat.dataset.filter; el("product-filter").value = ui.filter; render(); return; }
    const view = t.closest("[data-pc-view]"); if (view) { ui.view = view.dataset.pcView; savePrefs(); render(); return; }
    const step = t.closest("[data-stock-step]");
    if (step) { const p = rows().find(x => String(x.id) === step.dataset.id); if (p) setStock(step.dataset.id, stock(p) + Number(step.dataset.stockStep)); return; }
    if (t.closest("[data-pc-add]")) { el("new-product").click(); return; }
    if (t.closest("[data-pc-reset]")) { ui.filter = "all"; ui.category = ""; el("product-search").value = ""; render(); }
  });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.matches("[data-visibility]")) setVisible(t.dataset.id, t.checked, t);
    else if (t.matches("[data-stock-input]")) setStock(t.dataset.id, t.value);
    else if (t.id === "pc-category") { ui.category = t.value; render(); }
    else if (t.id === "pc-sort") { ui.sort = t.value; savePrefs(); render(); }
  });
  document.addEventListener("keydown", e => {
    if (e.target.matches && e.target.matches("[data-stock-input]") && e.key === "Enter") { e.preventDefault(); e.target.blur(); }
  });
  document.addEventListener("focusout", e => { if (e.target.matches && e.target.matches("[data-stock-input]")) setStock(e.target.dataset.id, e.target.value); });

  const search = el("product-search");
  if (search) search.oninput = render;
  // Take over the list rendering from admin.js (loadProducts calls renderProducts by name).
  window.renderProducts = render;
  try { renderProducts = render; } catch (e) { /* not reassignable: window property already set */ }
  if (rows().length) render();
})();
