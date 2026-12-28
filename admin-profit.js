/* Naturalife Bali admin — "Profit & maximum discount".
   • Reads the Naturalife × Foodtech ledger: supplier cost + what Shopee / Tokopedia really paid out per pack.
   • Maximum discount: with a 10% member discount on top, the website still earns at least 95% of the marketplace
     profit, and never sells at a loss with the biggest member discount (15% + Rp 2.000 delivery discount).
     Products without marketplace sales use the "Min. profit" % instead. Same member rules as voucher.js.
   • Shown in the product editor and, for all products, behind the "Profit & max discount" button.
   Ledger links are saved privately in store_homepage_pages "profit-guard" (status draft — never public). */
(() => {
  "use strict";
  const form = document.getElementById("product-form"), B = window.NLAdminB2B;
  if (!form || !B || typeof db === "undefined") return;
  const SLUG = "profit-guard", CHANNELS = { Shopee: "Shopee", Tokped: "Tokopedia" };
  // Keep in sync with voucher.js: 15% off needs a basket of Rp 500.000; delivery discount is Rp 2.000 per order.
  const MEMBER = 0.15, SHIP = 2000, MEMBER_BASKET = 500000;
  const MATCH = 0.95, MATCH_MEMBER = 0.10; // keep 95% of the marketplace profit, up to the 10% member discount
  const FEW_ORDERS = 5;
  const FIRST_DAY = "2026-09-01"; // before this the ledger only has one total per product per month, not real orders
  const RECENT_DAYS = 90, RECENT_MIN_ORDERS = 5;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = n => (n < 0 ? "−" : "") + "Rp " + Math.abs(Math.round(Number(n) || 0)).toLocaleString("id-ID");

  /* ---------- price rules ---------- */
  const KEEP = 1 - MEMBER - SHIP / MEMBER_BASKET;
  /** Least we can receive for one pack at this price: big member basket, or one cheap pack with the delivery discount. */
  const worstNet = price => Math.min(price * KEEP, price - SHIP);
  /** Lowest price that still leaves `target` after all member discounts (rounded up to Rp 100). */
  const priceFor = target => Math.ceil(Math.max(target / KEEP, target + SHIP) / 100) * 100;
  /** Whole % off the retail price down to `price` (0 = no room). */
  const pctOff = (retail, price) => (retail > 0 && price < retail ? Math.floor((1 - price / retail) * 100 + 1e-9) : 0);
  /** Profit per pack with the 10% member discount — the figure compared with the marketplaces. */
  const memberProfit = (price, cost) => price * (1 - MATCH_MEMBER) - cost;
  /** market = usual marketplace payout per pack. max = lowest price allowed, maxPct = biggest discount allowed. */
  function limits(retail, cost, margin, market) {
    if (!(cost > 0)) return null;
    const even = priceFor(cost), byMarket = market > cost, target = byMarket ? (market - cost) * MATCH : 0;
    const max = byMarket ? Math.max(even, Math.ceil((cost + target) / (1 - MATCH_MEMBER) / 100 - 1e-9) * 100) : priceFor(cost * (1 + margin / 100));
    return { max, maxPct: pctOff(retail, max), even, evenPct: pctOff(retail, even), byMarket, target };
  }

  /* ---------- match a shop product to a ledger item ---------- */
  const STOP = new Set(["the", "and", "sale", "exp", "date", "original", "mantap", "gluten", "free", "gf", "repack", "pcs", "non", "halal"]);
  const words = s => String(s || "").toLowerCase().replace(/\d+(?:[.,]\d+)?\s*(kg|g|gr|gram|ml|l)\b/g, " ").replace(/[^a-z ]+/g, " ").split(/\s+/).filter(w => w.length > 2);
  function grams(s) {
    const m = /(\d+(?:[.,]\d+)?)\s*(kg|gr|gram|g|ml|l)\b/i.exec(String(s || ""));
    return m ? Number(m[1].replace(",", ".")) * (/^(kg|l)$/i.test(m[2]) ? 1000 : 1) : 0;
  }
  /** Same word, allowing one different letter ("pickled" / "pickles"). */
  function alike(a, b) {
    if (a === b) return true;
    if (a.length !== b.length || a.length < 6) return false;
    let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
    return d === 1;
  }
  function guess(p, ledger) {
    const want = words(p.name), g = grams(p.weight) || grams(p.name);
    let best = null, top = 0;
    (ledger || []).forEach(it => {
      const all = words(it.name), key = all.filter(w => !STOP.has(w));
      const hit = key.filter(w => want.some(x => alike(w, x))).length;
      if (!key.length || hit < key.length) return;
      const ig = grams(it.name) || grams(it.weight), extra = all.filter(w => STOP.has(w) && want.includes(w)).length;
      let score = 1 + hit * 0.1 + extra * 0.3;
      if (g && ig && Math.abs(g - ig) > 1) score -= 0.6;
      if (p.price > 0 && it.price > 0) score -= Math.min(0.6, Math.abs(Math.log(p.price / it.price)));
      if (score > top) { top = score; best = it; }
    });
    return top >= 0.4 ? best : null;
  }

  /* ---------- marketplace results ---------- */
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  /** { itemId: { all, Shopee, Tokped } } — each { net: usual payout per pack, orders, packs, recent }.
      Orders with several products are split by list price. Orders without a payout, and the monthly totals from before FIRST_DAY, are left out. */
  function marketStats(orders, lines, ledger, now) {
    const item = Object.fromEntries(ledger.map(i => [String(i.id), i])), byOrder = {}, seen = {};
    lines.forEach(l => (byOrder[l.order_id] = byOrder[l.order_id] || []).push(l));
    orders.forEach(o => {
      const ls = byOrder[o.id] || [], paid = Number(o.received) || 0;
      if (!CHANNELS[o.channel] || !(o.date >= FIRST_DAY) || paid <= 0 || !ls.length || ls.some(l => !item[l.item_id] || !(Number(l.qty) > 0))) return;
      const list = ls.reduce((s, l) => s + Number(item[l.item_id].price) * Number(l.qty), 0);
      if (!list) return;
      ls.forEach(l => (seen[l.item_id] = seen[l.item_id] || []).push({ ch: o.channel, date: o.date, qty: Number(l.qty), net: paid * Number(item[l.item_id].price) / list }));
    });
    const since = new Date((now || Date.now()) - RECENT_DAYS * 864e5).toISOString().slice(0, 10);
    const sum = rows => {
      if (!rows.length) return null;
      const fresh = rows.filter(r => r.date >= since), use = fresh.length >= RECENT_MIN_ORDERS ? fresh : rows;
      return { net: median(use.map(r => r.net)), orders: use.length, packs: use.reduce((s, r) => s + r.qty, 0), recent: use === fresh };
    };
    return Object.fromEntries(Object.entries(seen).map(([id, r]) => [id, { all: sum(r), Shopee: sum(r.filter(x => x.ch === "Shopee")), Tokped: sum(r.filter(x => x.ch === "Tokped")) }]));
  }

  /* ---------- data ---------- */
  let links = {}, stats = {}, failed = false, ready = null;
  async function ledgerRows(path) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const r = await fetch(B.ledgerUrl + "/rest/v1/" + path + "&order=id&limit=1000&offset=" + from, { headers: { apikey: B.ledgerKey, Authorization: "Bearer " + B.ledgerKey }, cache: "no-store" });
      if (!r.ok) throw new Error("ledger " + r.status);
      const rows = await r.json(); out.push(...rows);
      if (rows.length < 1000) return out;
    }
  }
  async function readLinks() {
    const { data, error } = await db.from("store_homepage_pages").select("page_schema").eq("slug", SLUG).maybeSingle();
    if (error) throw error;
    return (data && data.page_schema && data.page_schema.links) || {};
  }
  function load(force) {
    if (ready && !force) return ready;
    ready = (async () => {
      await B.load(force);
      const [k, s] = await Promise.all([
        readLinks().catch(() => links),
        Promise.all([ledgerRows("orders?select=id,date,channel,received"), ledgerRows("order_lines?select=id,order_id,item_id,qty")]).then(([o, l]) => marketStats(o, l, B.ledger())).then(x => { failed = false; return x; }, () => { failed = true; return {}; })
      ]);
      links = k; stats = s;
    })();
    return ready;
  }
  /** Saved cost link of a product (B2B settings first), else null. */
  function linkFor(id) {
    const b = id && B.entry(id), k = id && links[String(id)];
    return b && (b.ledger_id || b.cost) ? { ledger_id: b.ledger_id || "", cost: b.cost || 0 } : k || null;
  }

  /* ---------- editor panel ---------- */
  const panel = document.createElement("fieldset");
  panel.className = "full profit-picker";
  panel.innerHTML = '<legend>💰 Profit &amp; maximum discount <small>private — customers never see this</small></legend><div data-cost-slot></div><div data-profit-out aria-live="polite"></div>';
  B.box.insertAdjacentElement("beforebegin", panel);
  const slot = panel.querySelector("[data-cost-slot]"), out = panel.querySelector("[data-profit-out]");
  slot.append(B.costWrap, B.costNote);
  ["input", "change"].forEach(ev => slot.addEventListener(ev, () => { B.paint(); paint(); }));
  form.addEventListener("input", e => { if (e.target.name === "price") paint(); });

  const field = n => form.elements[n];
  function sellingPrice() {
    const retail = Number(field("price").value) || 0, type = field("promo_type") && field("promo_type").value, v = Number(field("promo_value") && field("promo_value").value) || 0, until = field("promo_until") && field("promo_until").value;
    if (!type || !(v > 0) || (until && new Date(until + "T23:59:59+08:00") < new Date())) return retail;
    const price = type === "amount" ? Math.round(v) : Math.round(retail * (100 - Math.min(100, v)) / 100);
    return price < retail ? price : retail;
  }
  const tile = (title, big, small, tone) => '<div class="pf-tile' + (tone ? " " + tone : "") + '"><span>' + title + "</span><b>" + big + "</b><small>" + small + "</small></div>";
  const gain = n => (n < 0 ? "Loss " : "Profit ") + rp(Math.abs(n));
  const orders = s => s.orders + (s.orders === 1 ? " order" : " orders");
  const marketTile = (name, s, cost) => !s ? tile(name, "—", "no sales since Sep 2026")
    : tile(name, gain(s.net - cost), "you receive " + rp(s.net) + " / pack · " + orders(s) + (s.recent ? ", last " + RECENT_DAYS + " days" : " since Sep 2026"), s.net < cost ? "loss" : "");
  const current = () => { const s = stats[B.linkedId()] || {}; return { s, lim: limits(Number(field("price").value) || 0, B.cost(), B.margin(), s.all && s.all.net) }; };
  function paint() {
    const retail = Number(field("price").value) || 0, cost = B.cost(), sell = sellingPrice(), m = B.margin();
    if (!cost) { out.innerHTML = '<p class="pf-line low">Choose the ledger item (or type the cost) to see the profit and the maximum discount.</p>'; return; }
    const { s, lim } = current(), left = worstNet(sell) - cost, room = lim.max < retail;
    const tone = left < 0 ? "loss" : sell < lim.max ? "low" : "ok";
    const why = lim.byMarket ? "Keeps at least " + MATCH * 100 + "% of your marketplace profit: " + rp(lim.target) + " of " + rp(s.all.net - cost) + " per pack" : "No marketplace profit to compare — keeps " + m + "% profit instead";
    out.innerHTML = '<div class="pf-tiles">' + marketTile("Shopee", s.Shopee, cost) + marketTile("Tokopedia", s.Tokped, cost) +
      tile("Website now · " + rp(sell), gain(memberProfit(sell, cost)), "per pack with 10% member discount · worst case " + gain(left).toLowerCase().replace("rp", "Rp"), tone) + "</div>" +
      (failed ? '<p class="pf-line low">Marketplace sales could not be loaded from the ledger, so the maximum uses your minimum profit % for now.</p>' : "") +
      '<div class="pf-max ' + (room ? "ok" : "low") + '"><div><span>Maximum discount</span><b>' + (room ? lim.maxPct + "% → " + rp(lim.max) : "0% — no promo possible") + "</b><small>" + why + (room ? "" : ". The retail price would need to be " + rp(lim.max)) + "</small></div>" +
      (room ? '<button type="button" class="b2b-btn suggest" data-use-max>Use this price</button>' : "") + "</div>" +
      (lim.byMarket && s.all.orders < FEW_ORDERS ? '<p class="pf-line low">Based on only ' + orders(s.all) + " — check again after more sales.</p>" : "") +
      '<p class="pf-line">Below <b>' + rp(lim.even) + "</b> you can lose money" + (lim.even < retail ? " (more than " + lim.evenPct + "% off)" : "") + ".</p>" +
      '<p class="pf-line ' + tone + '">' + (tone === "ok" ? "✓ The current website price is within the maximum discount." : tone === "low" ? "⚠ The current website price is below the maximum discount price. Raise it to " + rp(lim.max) + "." : "⛔ The current website price can sell at a LOSS after member discounts.") + "</p>" +
      '<p class="pf-note">Members get 5%, 10% or 15% off on top of the promo. The maximum is set for 10%; at 15% (orders from Rp 500.000) you earn less, but never a loss. The Rp 2.000 delivery discount is counted in the loss check only. Packaging and payment fees are not counted.</p>';
  }
  panel.addEventListener("click", e => {
    if (!e.target.closest("[data-use-max]")) return;
    const { lim } = current();
    field("promo_type").value = "amount"; field("promo_type").dispatchEvent(new Event("change", { bubbles: true }));
    field("promo_value").value = lim.max; field("promo_value").dispatchEvent(new Event("input", { bubbles: true }));
    paint();
  });
  // Runs before admin.js saves anything.
  document.addEventListener("submit", e => {
    if (e.target !== form) return;
    const cost = B.cost(), sell = sellingPrice(), { lim } = current();
    if (!cost || !sell || !lim || sell >= lim.max) return;
    const left = worstNet(sell) - cost;
    const text = left < 0
      ? "LOSS WARNING\n\nAt " + rp(sell) + " you can lose " + rp(-left) + " per pack after member discounts.\nLowest price without a loss: " + rp(lim.even) + ".\nLowest price allowed by your rule: " + rp(lim.max) + "."
      : "OVER THE MAXIMUM DISCOUNT\n\nAt " + rp(sell) + " you earn " + rp(memberProfit(sell, cost)) + " per pack with a 10% member discount.\n" + (lim.byMarket ? "Your target is " + rp(lim.target) + " (95% of the marketplace profit).\n" : "") + "Lowest price allowed by your rule: " + rp(lim.max) + ".";
    if (!confirm(text + "\n\nSave anyway?")) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /** Called by admin-labels.js after the product is saved: remember the cost link. */
  async function save(id) {
    const key = String(id || ""), next = { ledger_id: B.linkedId(), cost: Math.round(B.typedCost()) };
    if (!key || (!next.ledger_id && !next.cost && !links[key])) return;
    if (JSON.stringify(links[key]) === JSON.stringify(next)) return;
    const fail = m => { throw new Error("Product saved, but the cost link was not: " + m); };
    let map; try { map = { ...(await readLinks()), [key]: next }; } catch (e) { fail(e.message); }
    const { error } = await db.from("store_homepage_pages").upsert({ slug: SLUG, title: "Product cost links (private)", status: "draft", page_schema: { version: 1, links: map }, updated_at: new Date().toISOString() }, { onConflict: "slug" });
    if (error) fail(error.message);
    links = map;
  }

  /* ---------- all products ---------- */
  const dlg = document.createElement("dialog");
  dlg.id = "profit-dialog"; dlg.className = "modal pf-dialog";
  dlg.innerHTML = '<div class="panel-head"><div><p class="eyebrow">PROFIT CHECK</p><h2>Profit &amp; maximum discount</h2></div><button type="button" class="x" data-pf-close aria-label="Close">×</button></div><div data-pf-body></div>';
  document.body.appendChild(dlg);
  const RANK = { loss: 0, low: 1, none: 2, ok: 3 };
  function report(products) {
    const ledger = B.ledger(), m = B.minMargin();
    return products.map(p => {
      const k = linkFor(p.id), it = k ? ledger.find(x => String(x.id) === String(k.ledger_id)) : guess(p, ledger);
      const cost = (k && Number(k.cost)) || (it ? Number(it.foodtech) || 0 : 0), retail = Number(p.price) || 0;
      const pr = window.NLLabels && NLLabels.promoOf(p, retail), sell = pr ? pr.price : retail, s = (it && stats[it.id]) || {};
      const lim = limits(retail, cost, m, s.all && s.all.net), left = worstNet(sell) - cost;
      return { p, it, guessed: !k && !!it, cost, retail, sell, s, lim, left, state: !lim ? "none" : left < 0 ? "loss" : sell < lim.max ? "low" : "ok" };
    }).sort((a, b) => RANK[a.state] - RANK[b.state] || String(a.p.name).localeCompare(String(b.p.name)));
  }
  const LABEL = { loss: "⛔ Loss", low: "⚠ Over the max", none: "No cost yet", ok: "✓ OK" };
  const cell = (s, cost) => (s ? '<b class="' + (s.net < cost ? "pf-neg" : "") + '">' + rp(s.net - cost) + "</b><small>" + s.orders + (s.orders === 1 ? " order" : " orders") + "</small>" : "—");
  function renderReport() {
    const rows = report(typeof productRows !== "undefined" ? productRows : []), n = st => rows.filter(r => r.state === st).length;
    dlg.querySelector("[data-pf-body]").innerHTML = '<p class="pf-line">Profit per pack. <b>Max discount</b> keeps the website at 95% or more of your marketplace profit, even with a 10% member discount, and never at a loss with 15%.</p>' +
      '<p class="pf-line"><b>' + n("loss") + "</b> can sell at a loss · <b>" + n("low") + "</b> over the maximum · <b>" + n("ok") + "</b> OK · <b>" + n("none") + "</b> without a cost</p>" +
      (failed ? '<p class="pf-line low">Marketplace sales could not be loaded from the ledger.</p>' : "") +
      '<div class="pf-scroll"><table class="pf-table"><thead><tr><th>Product</th><th>Status</th><th>Max discount</th><th>Website price</th><th>Website profit</th><th>Shopee profit</th><th>Tokopedia profit</th><th>Cost</th></tr></thead><tbody>' +
      rows.map(r => '<tr class="' + r.state + '"><td><button type="button" class="pf-open" data-pf-edit="' + esc(r.p.id) + '">' + esc(r.p.name) + "</button>" + (r.guessed ? "<small>≈ " + esc(r.it.name + " " + (r.it.weight || "")) + " — please confirm</small>" : r.it ? "<small>" + esc(r.it.name + " " + (r.it.weight || "")) + "</small>" : "") + '</td><td><span class="pf-state ' + r.state + '">' + LABEL[r.state] + "</span></td><td>" + (r.lim ? (r.lim.max < r.retail ? "<b>" + r.lim.maxPct + "%</b><small>min. " + rp(r.lim.max) + "</small>" : "<b>0%</b><small>needs " + rp(r.lim.max) + "</small>") + (r.lim.byMarket ? (r.s.all.orders < FEW_ORDERS ? "<small>few orders</small>" : "") : "<small>by min. profit</small>") : "—") + "</td><td>" + rp(r.sell) + (r.sell < r.retail ? "<small><s>" + rp(r.retail) + "</s> −" + Math.round((1 - r.sell / r.retail) * 100) + "%</small>" : "") + "</td><td>" + (r.lim ? '<b class="' + (memberProfit(r.sell, r.cost) < 0 ? "pf-neg" : "") + '">' + rp(memberProfit(r.sell, r.cost)) + "</b><small>worst " + rp(r.left) + "</small>" : "—") + "</td><td>" + (r.cost ? cell(r.s.Shopee, r.cost) : "—") + "</td><td>" + (r.cost ? cell(r.s.Tokped, r.cost) : "—") + "</td><td>" + (r.cost ? rp(r.cost) : "—") + "</td></tr>").join("") +
      "</tbody></table></div><p class=\"pf-note\">Marketplace profit = usual payout per pack from your ledger (last " + RECENT_DAYS + " days when there are enough orders) − supplier cost. Packaging and payment fees are not counted. Website profit includes a 10% member discount; worst = 15% and Rp 2.000 delivery discount. Click a product to edit it.</p>";
  }
  const add = document.getElementById("new-product"), btn = document.createElement("button");
  btn.type = "button"; btn.className = "btn light pf-btn"; btn.textContent = "💰 Profit & max discount";
  if (add) { const wrap = document.createElement("div"); wrap.className = "pf-head-actions"; add.replaceWith(wrap); wrap.append(btn, add); }
  btn.addEventListener("click", async () => {
    dlg.querySelector("[data-pf-body]").innerHTML = '<p class="pf-line">Reading your ledger…</p>'; dlg.showModal();
    try { await Promise.all([load(true), window.NLLabels ? NLLabels.load() : null]); renderReport(); }
    catch (e) { dlg.querySelector("[data-pf-body]").innerHTML = '<p class="pf-line loss">Could not load: ' + esc(e.message) + "</p>"; }
  });
  dlg.addEventListener("click", e => {
    if (e.target.closest("[data-pf-close]")) dlg.close();
    const b = e.target.closest("[data-pf-edit]");
    if (b) { dlg.close(); const t = document.createElement("button"); t.hidden = true; t.dataset.editProduct = b.dataset.pfEdit; document.body.appendChild(t); t.click(); t.remove(); }
  });

  window.NLProfit = { load, linkFor, guess, paint, save, report, limits, worstNet, priceFor, marketStats };
})();
