/* Naturalife Bali — B2B / corporate prices in the shop.
   Approved business accounts (approved by admin with the Telegram button) see bulk prices per pack:
   the price depends on how many packs of that product are in the cart (e.g. 1–5 packs Rp 50.000, 6–10 Rp 45.000, 11+ Rp 42.000).
   Promo prices never apply to B2B. Member % and the Rp 2.000 delivery discount still apply (checked to stay profitable in admin).
   The server uses the same tiers (index.ts tierPrice), so every total matches. */
(() => {
  "use strict";
  const ENDPOINT = "https://fvxbssqitctrdmxysiqb.supabase.co/functions/v1/submit-store-order";
  const ANON = "sb_publishable_2O8WRCv_BAhL7BEVtnTgfQ_GfGzIgFR";
  const KEY = "nl-b2b-v1", MAX_AGE = 5 * 60 * 1000;
  const COPY = {
    en: { b2b: "B2B", banner: "B2B prices for {c}", pending: "Your B2B application is waiting for approval — you'll see B2B prices once it's approved.",
      rejected: "Your B2B application was not approved. Message us on WhatsApp if you have questions.", per: "/ pack", from: "{n}+ packs: {p}", tiersTitle: "B2B bulk prices (per pack)",
      packWord: "packs", next: "Buy {n} more for {p} each", nextKg: "Add {n} more packs ({kg} kg) for {p}/kg", tiersTitleKg: "B2B bulk prices (per kg)", packIs: "1 pack = {kg} kg", apply: "Apply for B2B prices", applyTitle: "Apply for B2B / corporate prices",
      applyIntro: "For cafés, restaurants, hotels, shops and other businesses. Once approved, you'll see bulk prices per pack.", send: "Send application", sent: "Application sent ✓ We'll let you know when it's approved.",
      company: "Company / business name", type: "Type of business", types: ["Cafe / restaurant", "Bakery", "Hotel / villa", "Shop / reseller", "Catering", "Other"], close: "Close", menuPending: "B2B: waiting for approval", menuOn: "B2B prices on · {c}", noPromo: "bulk prices on products marked B2B (no promo on those) · other products at the normal shop price, promos included" },
    id: { b2b: "B2B", banner: "Harga B2B untuk {c}", pending: "Pengajuan B2B Anda sedang menunggu persetujuan — harga B2B tampil setelah disetujui.",
      rejected: "Pengajuan B2B Anda belum disetujui. Hubungi kami di WhatsApp jika ada pertanyaan.", per: "/ pack", from: "{n}+ pack: {p}", tiersTitle: "Harga grosir B2B (per pack)",
      packWord: "pack", next: "Tambah {n} lagi untuk {p}/pack", nextKg: "Tambah {n} pack lagi ({kg} kg) untuk {p}/kg", tiersTitleKg: "Harga grosir B2B (per kg)", packIs: "1 pack = {kg} kg", apply: "Ajukan harga B2B", applyTitle: "Ajukan harga B2B / korporat",
      applyIntro: "Untuk kafe, restoran, hotel, toko dan usaha lainnya. Setelah disetujui, Anda melihat harga grosir per pack.", send: "Kirim pengajuan", sent: "Pengajuan terkirim ✓ Kami kabari setelah disetujui.",
      company: "Nama perusahaan / usaha", type: "Jenis usaha", types: ["Kafe / restoran", "Bakery", "Hotel / villa", "Toko / reseller", "Katering", "Lainnya"], close: "Tutup", menuPending: "B2B: menunggu persetujuan", menuOn: "Harga B2B aktif · {c}", noPromo: "harga grosir untuk produk bertanda B2B (tanpa promo) · produk lain dengan harga toko biasa, termasuk promo" },
    ru: { b2b: "B2B", banner: "Цены B2B для {c}", pending: "Заявка B2B ждёт одобрения — цены B2B появятся после одобрения.",
      rejected: "Заявка B2B не одобрена. Напишите нам в WhatsApp, если есть вопросы.", per: "/ уп.", from: "от {n} уп.: {p}", tiersTitle: "Оптовые цены B2B (за упаковку)",
      packWord: "уп.", next: "Ещё {n} — и по {p}", nextKg: "Ещё {n} уп. ({kg} кг) — и по {p}/кг", tiersTitleKg: "Оптовые цены B2B (за кг)", packIs: "1 уп. = {kg} кг", apply: "Подать заявку B2B", applyTitle: "Заявка на цены B2B",
      applyIntro: "Для кафе, ресторанов, отелей, магазинов и других компаний. После одобрения вы увидите оптовые цены.", send: "Отправить заявку", sent: "Заявка отправлена ✓ Сообщим, когда одобрим.",
      company: "Название компании", type: "Тип бизнеса", types: ["Кафе / ресторан", "Пекарня", "Отель / вилла", "Магазин / реселлер", "Кейтеринг", "Другое"], close: "Закрыть", menuPending: "B2B: ожидает одобрения", menuOn: "Цены B2B · {c}", noPromo: "оптовые цены на товары с пометкой B2B (без акций) · остальные товары по обычной цене, включая акции" }
  };
  const langSel = document.getElementById("language");
  const L = () => (langSel && COPY[langSel.value] ? langSel.value : "en");
  const tx = (k, v = {}) => String((COPY[L()] || COPY.en)[k] ?? COPY.en[k]).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = n => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");

  let st = { status: "none", company: "", products: {}, admin: false };
  try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (c && c.admin !== undefined && c.t > Date.now() - MAX_AGE && c.token === token()) st = c; } catch (e) { /* ignore */ }
  function token() { return window.NLMember && window.NLMember.token ? window.NLMember.token() : ""; }
  const active = () => st.status === "approved" && !!token();

  /** Same rule as the server: the highest tier whose "from" is ≤ qty (below the first tier → first tier). */
  function tierPrice(tiers, qty) {
    const t = (tiers || []).filter(x => x.min > 0 && x.price > 0).sort((a, b) => a.min - b.min);
    if (!t.length) return null;
    let price = t[0].price;
    t.forEach(x => { if (qty >= x.min) price = x.price; });
    return Math.round(price);
  }
  /** B2B settings of a product: { unit: "pack"|"kg", pack_kg, tiers } (older data: a plain tiers array). */
  const entryOf = p => { const e = p && st.products[String(p.id)]; return !e ? null : Array.isArray(e) ? { unit: "pack", tiers: e } : e; };
  const isKg = e => e && e.unit === "kg" && Number(e.pack_kg) > 0;
  const sorted = e => (e ? (e.tiers || []).slice().sort((a, b) => a.min - b.min) : []);
  const num = n => String(Math.round(n * 1000) / 1000).replace(".", L() === "en" ? "." : ",");
  const unitWord = e => (isKg(e) ? "kg" : tx("packWord"));
  /** Same rule as the server (index.ts b2bUnitPrice): price per pack for a number of packs. */
  function unit(p, qty) {
    if (!active()) return Number(p.price) || 0;
    const e = entryOf(p), q = Math.max(1, qty || 1);
    const tp = !e ? null : isKg(e) ? (v => (v == null ? null : Math.round(v * e.pack_kg)))(tierPrice(e.tiers, Math.round(q * e.pack_kg * 1000) / 1000)) : tierPrice(e.tiers, q);
    return tp != null ? tp : Number(p.price) || 0; // no B2B price for this product → normal shop price (promo included)
  }
  /** "Add 3 more packs (1,5 kg) for Rp 45.000/kg" — the next cheaper tier. */
  function nextTier(p, qty) {
    const e = entryOf(p);
    if (!e) return "";
    if (isKg(e)) {
      const kgNow = qty * e.pack_kg, t = sorted(e).find(x => x.min > kgNow + 1e-9);
      if (!t) return "";
      const packs = Math.ceil((t.min - kgNow) / e.pack_kg - 1e-9);
      return tx("nextKg", { n: packs, kg: num(packs * e.pack_kg), p: rp(t.price) });
    }
    const t = sorted(e).find(x => x.min > qty);
    return t ? tx("next", { n: t.min - qty, p: rp(t.price) }) : "";
  }
  function tiersTable(p) {
    const e = entryOf(p), t = sorted(e);
    if (!t.length) return "";
    const kg = isKg(e), step = kg ? 0.1 : 1;
    return '<div class="b2b-tiers"><h3>🏢 ' + esc(tx(kg ? "tiersTitleKg" : "tiersTitle")) + "</h3><ul>" + t.map((x, i) => {
      const nx = t[i + 1], w = kg ? "kg" : tx("packWord");
      const range = nx ? num(x.min) + "–" + num(Math.round((nx.min - step) * 10) / 10) + " " + w : num(x.min) + "+ " + w;
      return "<li><span>" + esc(range) + "</span><b>" + esc(rp(x.price)) + (kg ? " / kg" : "") + (kg ? '<small> · ' + esc(rp(Math.round(x.price * e.pack_kg))) + " / pack</small>" : "") + "</b></li>";
    }).join("") + "</ul>" + (kg ? '<p class="b2b-pack">' + esc(tx("packIs", { kg: num(e.pack_kg) })) + "</p>" : "") + "</div>";
  }
  /** This product has B2B bulk prices (otherwise B2B accounts see the normal shop price, promo included). */
  function has(p) { return active() && sorted(entryOf(p)).length > 0; }
  /** Card price for B2B: first-tier price + the best price (per pack or per kg). */
  function cardPrice(p) {
    const e = entryOf(p), t = sorted(e);
    if (!t.length) return '<span class="price b2b"><small>' + esc(tx("b2b")) + "</small>" + esc(rp(p.original_price ?? p.price)) + "</span>";
    const last = t[t.length - 1], kg = isKg(e), per = kg ? " / kg" : "";
    return '<span class="price b2b"><small>' + esc(tx("b2b")) + "</small>" + esc(rp(t[0].price)) + per +
      (t.length > 1 ? '<em>' + esc(num(last.min) + "+ " + unitWord(e) + ": " + rp(last.price) + per) + "</em>" : "") + "</span>";
  }

  async function api(body) {
    const r = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok && j.ok !== false, ...j };
  }
  async function refresh(force) {
    const tok = token();
    if (!tok) { set({ status: "none", company: "", products: {}, admin: false }); return; }
    if (!force && st.token === tok && st.t > Date.now() - MAX_AGE) { set(st, true); return; }
    try {
      const s = await api({ action: "member_status", member_token: tok });
      let products = {};
      if (s.b2b === "approved") { const pr = await api({ action: "b2b_prices", member_token: tok }); products = pr.products || {}; }
      set({ status: s.b2b || "none", company: s.company || "", products, admin: s.admin === true, token: tok, t: Date.now() });
    } catch (e) { /* offline: keep what we had */ }
  }
  function set(next, quiet) {
    const was = JSON.stringify([st.status, st.products, st.admin]);
    st = { ...next };
    try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ }
    document.documentElement.classList.toggle("is-b2b", active());
    paintBanner(); paintMenu();
    if (!quiet || was !== JSON.stringify([st.status, st.products, st.admin])) {
      if (typeof renderProducts === "function") renderProducts();
      if (typeof renderCart === "function") renderCart();
      document.dispatchEvent(new CustomEvent("nl-b2b", { detail: { status: st.status } }));
      const f = document.getElementById("checkout-form"); if (f) f.dispatchEvent(new CustomEvent("nl-voucher-change"));
    }
  }

  /* banner above the catalog */
  function paintBanner() {
    const grid = document.getElementById("product-grid");
    if (!grid) return;
    let el = document.getElementById("b2b-banner");
    if (!el) { el = document.createElement("div"); el.id = "b2b-banner"; el.className = "b2b-banner"; grid.parentNode.insertBefore(el, grid); }
    const s = st.status;
    el.hidden = !token() || !(s === "approved" || s === "pending" || s === "rejected");
    el.className = "b2b-banner " + s;
    el.innerHTML = s === "approved" ? "🏢 <b>" + esc(tx("banner", { c: st.company || "your business" })) + "</b> · " + esc(tx("noPromo"))
      : s === "pending" ? "⏳ " + esc(tx("pending")) : s === "rejected" ? esc(tx("rejected")) : "";
  }
  /* menu item: apply / status */
  function paintMenu() {
    const menu = document.getElementById("site-menu");
    if (!menu) return;
    let item = menu.querySelector("[data-b2b-item]");
    if (!token()) { if (item) item.remove(); return; }
    if (!item) { item = document.createElement("button"); item.type = "button"; item.className = "site-menu-member"; item.setAttribute("data-b2b-item", ""); const m = menu.querySelector("[data-member-item]"); menu.insertBefore(item, m || null); }
    item.textContent = st.status === "approved" ? tx("menuOn", { c: st.company }) : st.status === "pending" ? tx("menuPending") : tx("apply");
    item.disabled = st.status === "approved" || st.status === "pending";
  }

  /* apply dialog for existing members */
  const dlg = document.createElement("dialog");
  dlg.className = "member-dialog b2b-dialog";
  document.body.appendChild(dlg);
  function openApply() {
    dlg.innerHTML = '<div class="member-card"><button type="button" class="member-x" data-b2b-close aria-label="' + esc(tx("close")) + '">×</button>' +
      '<h2>🏢 ' + esc(tx("applyTitle")) + '</h2><p class="member-intro">' + esc(tx("applyIntro")) + "</p>" +
      '<form class="member-form" data-b2b-form><label class="mf"><span>' + esc(tx("company")) + '</span><input name="company" required maxlength="120" autocomplete="organization"></label>' +
      '<label class="mf"><span>' + esc(tx("type")) + '</span><select name="type">' + (COPY[L()] || COPY.en).types.map(x => "<option>" + esc(x) + "</option>").join("") + "</select></label>" +
      '<p class="member-error" role="alert"></p><div class="member-submit"><button type="submit" class="member-btn">' + esc(tx("send")) + "</button></div></form></div>";
    dlg.showModal();
  }
  dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-b2b-close]")) dlg.close(); });
  dlg.addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector("button[type=submit]"), company = f.elements.company.value.trim();
    if (company.length < 2) { f.querySelector(".member-error").textContent = tx("company"); return; }
    btn.disabled = true;
    const r = await api({ action: "b2b_apply", member_token: token(), b2b_company: company, b2b_type: f.elements.type.value }).catch(() => ({ ok: false }));
    if (!r.ok) { btn.disabled = false; f.querySelector(".member-error").textContent = "⚠️"; return; }
    f.outerHTML = '<p class="member-b2b-sent">' + esc(tx("sent")) + "</p>";
    set({ status: r.b2b || "pending", company: r.company || company, products: {}, admin: st.admin, token: token(), t: Date.now() });
  });
  document.addEventListener("click", e => { if (e.target.closest("[data-b2b-item]") && !st.status.match(/approved|pending/)) openApply(); });

  document.addEventListener("nl-member", () => refresh(true));
  if (langSel) langSel.addEventListener("change", () => { paintBanner(); paintMenu(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && st.status === "pending") refresh(true); }); // approved while away

  window.NLB2B = { isAdmin: () => st.admin === true && !!token(), active, has, unit, nextTier, tiersTable, cardPrice, status: () => st.status, company: () => st.company, refresh, tierPrice };
  if (token()) { set(st, true); refresh(false); }
})();
