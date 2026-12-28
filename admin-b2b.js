/* Naturalife Bali admin — "B2B bulk prices" in the product editor (Products → Edit / Add product).
   • At least 3 price tiers per product: from N packs → price per pack (the last tier has no upper limit).
   • Supplier cost per pack is read from the Naturalife × Foodtech ledger (ITEMS page: "Harga Foodtech" or
     "Harga Beli" for own-supplier items). Pick the matching ledger item, or type the cost by hand.
   • Every tier is checked against the cost after the biggest member discount (15%), so B2B never sells at a loss.
   Saved privately in store_homepage_pages "b2b-pricing" (status draft — never public; the server reads it). */
(() => {
  "use strict";
  const form = document.getElementById("product-form");
  if (!form || typeof db === "undefined") return;
  const SLUG = "b2b-pricing";
  const LEDGER_URL = "https://cjampsxrerbfgardejwx.supabase.co", LEDGER_KEY = "sb_publishable_VG6PSKAoLSI-m7eIgU_Iqw_ikFL2m_g";
  const MAX_MEMBER_DISCOUNT = 15; // the highest member tier (%) — B2B accounts are members too
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = n => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");

  let cfg = { min_margin: 10, products: {} }, ledger = [], loaded = null;
  async function load(force) {
    if (loaded && !force) return loaded;
    loaded = (async () => {
      const readCfg = async () => { try { const r = await db.from("store_homepage_pages").select("page_schema").eq("slug", SLUG).maybeSingle(); return (r && r.data && r.data.page_schema) || null; } catch (e) { return null; } };
      const [c, l] = await Promise.all([
        readCfg(),
        fetch(LEDGER_URL + "/rest/v1/products?select=id,name,weight,price,foodtech,own_supplier&order=name", { headers: { apikey: LEDGER_KEY, Authorization: "Bearer " + LEDGER_KEY } })
          .then(r => (r.ok ? r.json() : [])).catch(() => [])
      ]);
      if (c) cfg = { min_margin: 10, products: {}, ...c };
      ledger = Array.isArray(l) ? l : [];
      return cfg;
    })();
    return loaded;
  }

  /* ---------- UI ---------- */
  const box = document.createElement("fieldset");
  box.className = "full b2b-picker";
  box.innerHTML = '<legend>🏢 B2B bulk prices <small>per pack or per kg · only for approved business accounts · promos never apply</small></legend>' +
    '<div class="b2b-unit"><label>Count the ranges by<select data-unit><option value="pack">Packs (price per pack)</option><option value="kg">Kilograms (price per kg)</option></select></label>' +
    '<label data-packkg-wrap>1 pack weighs (kg)<input type="number" min="0.001" step="0.001" data-packkg placeholder="e.g. 0.5"></label></div>' +
    '<div class="b2b-cost"><label>Supplier cost per pack <small>(from the Foodtech ledger)</small><select data-ledger><option value="">— not linked —</option></select></label>' +
    '<label>or type the cost (Rp)<input type="number" min="0" step="100" data-cost placeholder="e.g. 30000"></label>' +
    '<label>Min. profit after discounts<span class="b2b-pct"><input type="number" min="0" max="200" step="1" data-margin> %</span></label></div>' +
    '<p class="b2b-cost-note" data-cost-note></p>' +
    '<div class="b2b-tier-head"><span data-h-from>From (packs)</span><span data-h-price>Price per pack (Rp)</span><span>Profit check (after −' + MAX_MEMBER_DISCOUNT + '% member discount)</span><span></span></div>' +
    '<div data-tiers></div>' +
    '<div class="b2b-actions"><button type="button" class="b2b-btn" data-add-tier>+ Add tier</button><button type="button" class="b2b-btn suggest" data-suggest>✨ Suggest safe prices</button><button type="button" class="b2b-btn ghost" data-clear>Remove B2B prices</button></div>' +
    '<p class="b2b-msg" data-b2b-msg></p>';
  const anchor = form.querySelector(".promo-picker") || (form.elements.price && form.elements.price.closest("label"));
  (anchor || form).insertAdjacentElement(anchor ? "afterend" : "beforeend", box);
  const unitSel = box.querySelector("[data-unit]"), packIn = box.querySelector("[data-packkg]");
  const kgMode = () => unitSel.value === "kg";
  const packKg = () => Math.max(0, Number(packIn.value) || 0);
  /** Pack weight in kg from the product's "Weight / unit" (500 g → 0.5, 1 kg → 1, 750 ml → 0.75). */
  function weightKg() {
    const w = String((form.elements.weight && form.elements.weight.value) || form.elements.name.value || "").replace(",", ".");
    const m = /(\d+(?:\.\d+)?)\s*(kg|g|gr|gram|grams|ml|l|lt|ltr|liter|litre)\b/i.exec(w);
    if (!m) return 0;
    const n = Number(m[1]), u = m[2].toLowerCase();
    return Math.round((/^(kg|l|lt|ltr|liter|litre)$/.test(u) ? n : n / 1000) * 1000) / 1000;
  }
  const sel = box.querySelector("[data-ledger]"), costIn = box.querySelector("[data-cost]"), marginIn = box.querySelector("[data-margin]"), tiersEl = box.querySelector("[data-tiers]"), msg = box.querySelector("[data-b2b-msg]");
  const costWrap = box.querySelector(".b2b-cost"), costNote = box.querySelector("[data-cost-note]"); // moved to the profit panel by admin-profit.js

  function tierRow(t) {
    return '<div class="b2b-tier"><input type="number" min="' + (kgMode() ? "0.1" : "1") + '" step="' + (kgMode() ? "0.1" : "1") + '" data-min value="' + esc(t.min || "") + '" aria-label="From">' +
      '<input type="number" min="0" step="100" data-price value="' + esc(t.price || "") + '" placeholder="Rp" aria-label="Price per pack">' +
      '<span class="b2b-check" data-check></span><button type="button" class="b2b-x" data-del aria-label="Remove tier">×</button></div>';
  }
  const rows = () => [...tiersEl.querySelectorAll(".b2b-tier")];
  const readTiers = () => rows().map(r => ({ min: kgMode() ? Math.round((Number(r.querySelector("[data-min]").value) || 0) * 10) / 10 : Math.round(Number(r.querySelector("[data-min]").value) || 0), price: Math.round(Number(r.querySelector("[data-price]").value) || 0) }));
  const filled = () => readTiers().filter(t => t.min > 0 && t.price > 0).sort((a, b) => a.min - b.min);
  function cost() {
    const typed = Number(costIn.value) || 0;
    if (typed > 0) return typed;
    const it = ledger.find(x => String(x.id) === sel.value);
    return it ? Number(it.foodtech) || 0 : 0;
  }
  const margin = () => Math.max(0, Number(marginIn.value) || 0);

  /** Cost of one unit of the ranges: per pack, or per kg (= pack cost ÷ pack weight). */
  const unitCost = () => { const c = cost(); return kgMode() ? (packKg() > 0 ? c / packKg() : 0) : c; };
  /** Profit of one unit (pack or kg) at this price after the biggest member discount. */
  function check(price) {
    const c = unitCost();
    if (!c || !price) return null;
    const net = price * (1 - MAX_MEMBER_DISCOUNT / 100), profit = net - c, pct = profit / c * 100;
    return { net, profit, pct, ok: pct >= margin() };
  }
  function paint() {
    const c = cost(), it = ledger.find(x => String(x.id) === sel.value);
    box.querySelector("[data-packkg-wrap]").hidden = !kgMode();
    box.querySelector("[data-h-from]").textContent = kgMode() ? "From (kg)" : "From (packs)";
    box.querySelector("[data-h-price]").textContent = kgMode() ? "Price per kg (Rp)" : "Price per pack (Rp)";
    rows().forEach(r => { const i = r.querySelector("[data-min]"); i.step = kgMode() ? "0.1" : "1"; i.min = kgMode() ? "0.1" : "1"; });
    costNote.innerHTML = c
      ? "Cost per pack: <b>" + rp(c) + "</b>" + (kgMode() && packKg() ? " = <b>" + rp(c / packKg()) + " per kg</b>" : kgMode() ? " — enter the pack weight to check per kg" : "") + (Number(costIn.value) > 0 ? " (typed)" : it ? " · ledger: " + esc(it.name) + (it.weight ? " " + esc(it.weight) : "") + (it.own_supplier ? " (own supplier)" : " (Foodtech)") : "")
      : ledger.length ? "Link the ledger item (or type the cost) so every price can be checked for profit." : "Ledger not reachable — type the supplier cost to check profit.";
    const t = readTiers().map((x, i, all) => ({ ...x, i }));
    const sorted = t.filter(x => x.min > 0).sort((a, b) => a.min - b.min);
    rows().forEach((r, i) => {
      const x = t[i], out = r.querySelector("[data-check]"), k = check(x.price);
      const nx = sorted[sorted.findIndex(s => s.i === i) + 1];
      const w = kgMode() ? " kg" : " packs", step = kgMode() ? 0.1 : 1;
      const range = x.min > 0 ? (nx ? x.min + "–" + Math.round((nx.min - step) * 10) / 10 + w : x.min + "+" + w) : "";
      out.className = "b2b-check" + (k ? (k.ok ? " ok" : k.profit < 0 ? " loss" : " low") : "");
      out.textContent = !x.price ? range : !k ? range + " · no cost to check" :
        range + " · after −" + MAX_MEMBER_DISCOUNT + "%: " + rp(k.net) + " · " + (k.profit < 0 ? "LOSS " + rp(-k.profit) : "profit " + rp(k.profit) + " (" + Math.round(k.pct) + "%)" + (k.ok ? "" : " — below " + margin() + "%"));
    });
  }
  function fill(tiers) {
    const t = tiers && tiers.length ? tiers : kgMode() ? [{ min: 1 }, { min: 5.1 }, { min: 10.1 }] : [{ min: 1 }, { min: 6 }, { min: 11 }];
    tiersEl.innerHTML = t.map(tierRow).join("");
    paint();
  }
  /** Best ledger match for the product name (shared words, weight). */
  function guessLedger(name) {
    const words = s => String(s || "").toLowerCase().replace(/[^a-z0-9а-яё ]+/g, " ").split(/\s+/).filter(w => w.length > 2);
    const want = new Set(words(name));
    let best = null, score = 0;
    ledger.forEach(it => { const w = words(it.name + " " + (it.weight || "")); const s = w.filter(x => want.has(x)).length / Math.max(1, want.size); if (s > score) { score = s; best = it; } });
    return score >= 0.5 ? best : null;
  }

  async function open() {
    await load(true);
    const P = window.NLProfit;
    if (P) await P.load(true);
    sel.innerHTML = '<option value="">— not linked —</option>' + ledger.map(it => '<option value="' + esc(it.id) + '">' + esc(it.name) + (it.weight ? " · " + esc(it.weight) : "") + " — " + rp(it.foodtech) + "</option>").join("");
    const id = form.elements.id.value, p = (cfg.products || {})[id] || {}, link = (P && P.linkFor(id)) || p;
    marginIn.value = cfg.min_margin ?? 10;
    unitSel.value = p.unit === "kg" ? "kg" : "pack";
    packIn.value = p.pack_kg || weightKg() || "";
    costIn.value = link.cost || "";
    sel.value = link.ledger_id || "";
    if (P ? !P.linkFor(id) : !p.ledger_id && !p.cost) { const f = form.elements, g = P ? P.guess({ name: f.name.value, weight: f.weight.value, price: Number(f.price.value) }, ledger) : guessLedger(f.name.value); if (g) sel.value = g.id; }
    fill(p.tiers);
    if (P) P.paint();
    msg.textContent = ""; msg.className = "b2b-msg";
  }
  document.addEventListener("click", e => { if (e.target.closest("[data-edit-product], #new-product")) setTimeout(open, 0); });
  unitSel.addEventListener("change", () => {
    if (kgMode() && !packKg()) packIn.value = weightKg() || "";
    if (!filled().length) fill(null); // fresh defaults for the chosen unit
  });
  box.addEventListener("input", paint);
  box.addEventListener("change", paint);
  box.addEventListener("click", e => {
    if (e.target.closest("[data-add-tier]") && rows().length < 8) {
      const last = filled().pop();
      tiersEl.insertAdjacentHTML("beforeend", tierRow({ min: last ? Math.round((last.min + 5) * 10) / 10 : "" })); paint();
    }
    if (e.target.closest("[data-del]")) { e.target.closest(".b2b-tier").remove(); paint(); }
    if (e.target.closest("[data-clear]")) { rows().forEach(r => { r.querySelector("[data-price]").value = ""; }); paint(); }
    if (e.target.closest("[data-suggest]")) suggest();
  });

  /** Safe prices: the last (biggest) tier still makes the minimum profit after −15%; smaller orders pay a bit more. */
  function suggest() {
    const c = unitCost();
    if (kgMode() && !packKg()) { msg.textContent = "Enter how many kg one pack weighs first."; msg.className = "b2b-msg warn"; return; }
    if (!c) { msg.textContent = "Link the ledger item or type the cost first."; msg.className = "b2b-msg warn"; return; }
    const floor = c * (1 + margin() / 100) / (1 - MAX_MEMBER_DISCOUNT / 100);
    const r = rows(), n = Math.max(3, r.length);
    while (rows().length < n) tiersEl.insertAdjacentHTML("beforeend", tierRow({}));
    const mins = readTiers().map(t => t.min);
    rows().forEach((row, i) => {
      const extra = (n - 1 - i) * 0.06; // 12% / 6% / 0% above the safe floor for 3 tiers
      row.querySelector("[data-min]").value = mins[i] > 0 ? mins[i] : (kgMode() ? [1, 5.1, 10.1, 20.1, 50.1, 100.1, 200.1, 500.1] : [1, 6, 11, 21, 51, 101, 201, 501])[i];
      row.querySelector("[data-price]").value = Math.ceil(floor * (1 + extra) / 500) * 500;
    });
    paint();
    msg.textContent = "Suggested from cost " + rp(c) + (kgMode() ? " per kg" : " per pack") + ": every tier keeps ≥ " + margin() + "% profit even with the 15% member discount. Adjust if you like.";
    msg.className = "b2b-msg ok";
  }

  /** Called by admin-labels.js after the product is saved. */
  async function save(id) {
    if (!id) return;
    const t = filled(), c = cost();
    const bad = t.filter(x => { const k = check(x.price); return k && k.profit < 0; });
    if (bad.length) throw new Error("B2B price " + rp(bad[0].price) + " (from " + bad[0].min + " packs) sells at a LOSS after the 15% member discount. Raise it or use ✨ Suggest safe prices.");
    if (t.length && t.length < 3) throw new Error("Please fill at least 3 B2B price tiers (or remove the B2B prices).");
    if (t.length && !kgMode() && t[0].min !== 1) throw new Error("The first B2B tier must start at 1 pack.");
    if (t.length && kgMode() && !packKg()) throw new Error("Enter how many kg one pack weighs (e.g. 0.5 for 500 g) for B2B prices per kg.");
    await load(true);
    const products = { ...(cfg.products || {}) }, key = String(id);
    if (t.length) products[key] = { unit: kgMode() ? "kg" : "pack", ...(kgMode() ? { pack_kg: packKg() } : {}), tiers: t, ...(sel.value ? { ledger_id: sel.value } : {}), ...(Number(costIn.value) > 0 ? { cost: Math.round(Number(costIn.value)) } : {}) };
    else delete products[key];
    const next = { version: 1, min_margin: margin(), products };
    if (JSON.stringify(next) === JSON.stringify({ version: 1, min_margin: cfg.min_margin ?? 10, products: cfg.products || {} })) return;
    const now = new Date().toISOString();
    const { error } = await db.from("store_homepage_pages").upsert({ slug: SLUG, title: "B2B pricing (private)", status: "draft", page_schema: next, updated_at: now }, { onConflict: "slug" });
    if (error) throw new Error("Product saved, but the B2B prices were not: " + error.message);
    cfg = next;
    if (c && t.some(x => { const k = check(x.price); return k && !k.ok; })) console.warn("Some B2B tiers are below the minimum profit.");
  }
  const has = id => !!(cfg.products && cfg.products[String(id)] && (cfg.products[String(id)].tiers || []).length);
  window.NLAdminB2B = { save, has, load, box, costWrap, costNote, paint, cost, margin, ledgerUrl: LEDGER_URL, ledgerKey: LEDGER_KEY,
    ledger: () => ledger, entry: id => (cfg.products || {})[String(id)], minMargin: () => cfg.min_margin ?? 10, linkedId: () => sel.value, typedCost: () => Number(costIn.value) || 0 };
  load().then(() => { if (typeof window.renderProducts === "function" && typeof productRows !== "undefined" && productRows.length) window.renderProducts(); });
})();
