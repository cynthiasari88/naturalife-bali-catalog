/* Naturalife Bali admin — "Diet labels" in the product editor (Products → Edit / Add product).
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
  const anchor = [...form.querySelectorAll("label.full")].find(l => /Short description/i.test(l.textContent));
  (anchor || form.querySelector(".form-grid, .grid") || form).insertAdjacentElement(anchor ? "beforebegin" : "beforeend", box);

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
  form.addEventListener("input", e => { if (e.target.name === "name" || e.target.name === "category") { if (!touched && !L.isSaved(current())) set(L.suggest(current())); paint(); } });
  document.addEventListener("click", e => { if (e.target.closest("[data-edit-product], #new-product")) touched = false; });

  /** Called by admin.js after the product row is saved. Saves only when it differs from the suggestion or was saved before. */
  async function save(id, p) {
    if (!id || typeof db === "undefined") return;
    const choice = ticked(), map = { ...(await L.load(true)) };
    const was = Object.prototype.hasOwnProperty.call(map, String(id));
    if (!was && choice.join() === L.suggest(p).join()) return;
    map[String(id)] = choice;
    const now = new Date().toISOString();
    const { error } = await db.from("store_homepage_pages").upsert(
      { slug: L.SLUG, title: "Product diet labels", status: "published", page_schema: { version: 1, labels: map }, updated_at: now, published_at: now },
      { onConflict: "slug" });
    if (error) throw new Error("Product saved, but the diet labels were not: " + error.message);
    L.setSaved(map);
  }
  window.NLAdminLabels = { save };
  L.load().then(() => { if (typeof window.renderProducts === "function" && typeof productRows !== "undefined" && productRows.length) window.renderProducts(); });
})();
