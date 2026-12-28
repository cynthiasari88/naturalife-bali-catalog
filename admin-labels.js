/* Naturalife Bali admin — "Diet labels" in the product editor (Products → Edit / Add product).
LC_CTYPE=UTF-8 pbcopy < "/Users/Cynthia/Library/Application Support/Claude/scratch-workspaces/65d16d0d-3e5f-4ddf-9c16-b8d4da3512f6/b3a125ba-c383-4a23-b829-a2bb20bcd5b9/scratch-2026-12-27-dba968/upload-website/admin-labels.js"
   Pre-ticks the suggestion (or the saved choice); saves to store_homepage_pages slug "product-labels". */
(() => {
  "use strict";
  const L = window.NLLabels, form = document.getElementById("product-form");
  if (!L || !form) return;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const box = document.createElement("fieldset");
  box.className = "full diet-picker";
  box.innerHTML = '<legend>Diet labels <small>shown as badges on the product card</small></legend>' +
    '<div class="diet-options">' + L.ORDER.map(k =>
      '<label class="diet-option"><input type="checkbox" value="' + k + '"><span class="diet-badge tone-' + L.DEFS[k].tone + '">' + k + "</span> " + esc(L.DEFS[k].en) + "</label>").join("") + "</div>" +
    '<p class="diet-hint"><span data-diet-status></span> <button type="button" class="diet-reset" data-diet-reset>Use suggestion</button></p>';
  /* Shipping weight per item: what one piece weighs on the courier's scale (contents + bottle/jar/bag). */
  const ship = document.createElement("label");
  ship.className = "ship-weight-field";
  ship.innerHTML = 'Shipping weight per item (grams)<input name="ship_grams_item" type="number" min="0" step="10" inputmode="numeric" placeholder="">' +
    '<small class="ship-weight-hint">Weigh one piece with its bottle/jar/bag. Leave empty to estimate: contents + 20% for bottles (ml/L) or + 5% for bags (g/kg). Box &amp; bubble wrap are added per order.</small>';
  const anchor = [...form.querySelectorAll("label.full")].find(l => /Short description/i.test(l.textContent));
  (anchor || form.querySelector(".form-grid, .grid") || form).insertAdjacentElement(anchor ? "beforebegin" : "beforeend", box);
  const weightField = form.elements.weight && form.elements.weight.closest("label");
  if (weightField) weightField.insertAdjacentElement("afterend", ship); else box.insertAdjacentElement("beforebegin", ship);
  const shipInput = ship.querySelector("input");
  /* Instant delivery only: frozen / chilled products that must not travel by JNE. */
  const instant = document.createElement("label");
  instant.className = "full instant-only-opt";
  instant.innerHTML = '<input type="checkbox" name="instant_only"><span><b>❄️ Instant delivery only</b> — frozen / chilled, or anything that spoils on a long trip.' +
    '<small>Customers can only choose GoSend / GrabExpress (Bali) or self pickup for an order with this product. JNE is hidden, and the shop shows a “❄ Instant delivery only” note.</small></span>';
  ship.insertAdjacentElement("afterend", instant);
  const instantInput = instant.querySelector("input");

  /* ---------- Promo price ---------- */
  const promo = document.createElement("fieldset");
  promo.className = "full promo-picker";
  promo.innerHTML = '<legend>Promo price <small>optional — the promo price becomes the selling price; member discounts come on top</small></legend>' +
    '<div class="promo-grid">' +
    '<label>Type<select name="promo_type"><option value="">No promo</option><option value="percent">Percent off (%)</option><option value="amount">Promo price (Rp)</option></select></label>' +
    '<label><span data-promo-value-label>Value</span><input name="promo_value" type="number" min="0" step="1" inputmode="numeric" placeholder="e.g. 20"></label>' +
    '<label>Ends on <small>(optional)</small><input name="promo_until" type="date"></label>' +
    '<label class="promo-badge-opt"><input type="checkbox" name="promo_badge" checked> Show <span class="promo-chip">PROMO</span> badge</label></div>' +
    '<p class="promo-preview" data-promo-preview></p>';
  const priceField = form.elements.price && form.elements.price.closest("label");
  (priceField || box).insertAdjacentElement(priceField ? "afterend" : "beforebegin", promo);
  const pf = n => promo.querySelector("[name=" + n + "]");
  const rp = n => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
  function promoValue() {
    const type = pf("promo_type").value, value = Number(pf("promo_value").value) || 0;
    return type && value > 0 ? { type, value, until: pf("promo_until").value || "", badge: pf("promo_badge").checked } : null;
  }
  function paintPromo() {
    const pv = promoValue(), on = !!pf("promo_type").value;
    pf("promo_value").disabled = pf("promo_until").disabled = pf("promo_badge").disabled = !on;
    promo.querySelector("[data-promo-value-label]").textContent = pf("promo_type").value === "amount" ? "Promo price (Rp)" : pf("promo_type").value === "percent" ? "Percent off (%)" : "Value";
    pf("promo_value").placeholder = pf("promo_type").value === "amount" ? "e.g. 41000 (the new selling price)" : "e.g. 20 (= 20% off)";
    const out = promo.querySelector("[data-promo-preview]"), price = Number(form.elements.price && form.elements.price.value) || 0;
    if (!pv) { out.textContent = on ? (pf("promo_type").value === "amount" ? "Enter the promo selling price." : "Enter the percent off.") : ""; out.className = "promo-preview"; return; }
    if (pv.type === "percent" && pv.value >= 100) { out.textContent = "Percent must be below 100."; out.className = "promo-preview warn"; return; }
    const saved = { ...L.promos() }; const tmp = "__preview";
    L.setPromos({ ...saved, [tmp]: pv });
    const r = L.promoOf({ id: tmp, price }, price);
    L.setPromos(saved);
    out.className = "promo-preview" + (r ? "" : " warn");
    out.innerHTML = r ? "Selling price: <s>" + rp(price) + "</s> <b>" + rp(r.price) + "</b> (" + r.label + ")" + (pv.until ? " · until " + pv.until : "")
      : (pv.until && new Date(pv.until + "T23:59:59+08:00") < new Date() ? "This end date has passed — the promo is not active." : (pv.type === "amount" ? "The promo price must be lower than the normal price (" + rp(price) + ")." : "Promo would not lower the price."));
  }
  promo.addEventListener("input", paintPromo);
  promo.addEventListener("change", paintPromo);
  if (form.elements.price) form.elements.price.addEventListener("input", paintPromo);
  function estimate() {
    const w = String((form.elements.weight && form.elements.weight.value) || form.elements.name.value || "").replace(",", ".");
    const m = /(\d+(?:\.\d+)?)\s*(kg|g|gr|gram|ml|l|lt|ltr|liter|litre)\b/i.exec(w);
    if (!m) return "";
    const u = m[2].toLowerCase(), n = Number(m[1]) * (/^(kg|l|lt|ltr|liter|litre)$/.test(u) ? 1000 : 1);
    return Math.round(n * (/^(ml|l|lt|ltr|liter|litre)$/.test(u) ? 1.2 : 1.05));
  }
  const paintEstimate = () => { const e = estimate(); shipInput.placeholder = e ? "Estimated " + e + " g" : "e.g. 900"; };

  const boxes = () => [...box.querySelectorAll("input[type=checkbox]")];
  const ticked = () => boxes().filter(b => b.checked).map(b => b.value);
  const set = list => boxes().forEach(b => { b.checked = list.includes(b.value); });
  const status = box.querySelector("[data-diet-status]");
  const current = () => ({ id: form.elements.id.value, name: form.elements.name.value, category: form.elements.category ? form.elements.category.value : "" });
  function paint() {
    const p = current(), sug = L.suggest(p), same = sug.join() === ticked().join();
    status.textContent = L.isSaved(p) && p.id ? "Saved choice." : same ? (sug.length ? "Suggested from the product name — check and adjust." : "No suggestion for this name — tick what applies.") : "Your choice (will be saved).";
  }

  async function fill() {
    await L.load(true);
    const p = current();
    set(p.id && L.isSaved(p) ? L.labelsFor(p) : L.suggest(p));
    const g = p.id ? Number(L.shipGrams()[String(p.id)]) : 0;
    shipInput.value = g > 0 ? g : "";
    instantInput.checked = !!(p.id && L.instantOnly && L.instantOnly()[String(p.id)]);
    const pr = p.id ? L.promos()[String(p.id)] : null;
    pf("promo_type").value = pr ? pr.type : ""; pf("promo_value").value = pr ? pr.value : ""; pf("promo_until").value = pr && pr.until ? pr.until : "";
    pf("promo_badge").checked = pr ? pr.badge !== false : true;
    paintPromo();
    paintEstimate();
    paint();
  }
  document.addEventListener("click", e => {
    if (e.target.closest("[data-edit-product], #new-product")) setTimeout(fill, 0);
  });
  box.addEventListener("change", paint);
  box.querySelector("[data-diet-reset]").addEventListener("click", () => { set(L.suggest(current())); paint(); });
  // New product: follow the name while the admin has not touched the boxes.
  let touched = false;
  box.addEventListener("change", () => { touched = true; });
  form.addEventListener("input", e => { if (e.target.name === "weight" || e.target.name === "name") paintEstimate(); });
  form.addEventListener("input", e => { if (e.target.name === "name" || e.target.name === "category") { if (!touched && !L.isSaved(current())) set(L.suggest(current())); paint(); } });
  document.addEventListener("click", e => { if (e.target.closest("[data-edit-product], #new-product")) touched = false; });

  /** Called by admin.js after the product row is saved. Saves only when it differs from the suggestion or was saved before. */
  async function save(id, p) {
    if (!id || typeof db === "undefined") return;
    const choice = ticked(), map = { ...(await L.load(true)) }, grams = { ...L.shipGrams() }, promos = { ...L.promos() }, key = String(id);
    const pv = promoValue(), promoChanged = JSON.stringify(promos[key] || null) !== JSON.stringify(pv);
    if (pv && pv.type === "percent" && pv.value >= 100) throw new Error("Promo percent must be below 100.");
    const was = Object.prototype.hasOwnProperty.call(map, key);
    const labelsChanged = was || choice.join() !== L.suggest(p).join();
    const g = Math.round(Number(shipInput.value) || 0), gramsChanged = (Number(grams[key]) || 0) !== g;
    const io = { ...(L.instantOnly ? L.instantOnly() : {}) }, ioOn = instantInput.checked, ioChanged = !!io[key] !== ioOn;
    if (!labelsChanged && !gramsChanged && !promoChanged && !ioChanged) return;
    if (ioOn) io[key] = true; else delete io[key];
    if (pv) promos[key] = pv; else delete promos[key];
    if (labelsChanged) map[key] = choice;
    if (g > 0) grams[key] = g; else delete grams[key];
    const now = new Date().toISOString();
    const { error } = await db.from("store_homepage_pages").upsert(
      { slug: L.SLUG, title: "Product diet labels, shipping weights, promos & instant-only", status: "published", page_schema: { version: 1, labels: map, ship_grams: grams, promos, instant_only: io }, updated_at: now, published_at: now },
      { onConflict: "slug" });
    if (error) throw new Error("Product saved, but the diet labels / shipping weight / promo / instant-only setting were not: " + error.message);
    L.setSaved(map); L.setShipGrams(grams); L.setPromos(promos); if (L.setInstantOnly) L.setInstantOnly(io);
  }
  // Labels / weight / promo, then the B2B prices (admin-b2b.js).
  window.NLAdminLabels = { save: async (id, p) => { await save(id, p); if (window.NLAdminB2B) await window.NLAdminB2B.save(id); } };
  L.load().then(() => { if (typeof window.renderProducts === "function" && typeof productRows !== "undefined" && productRows.length) window.renderProducts(); });
})();
