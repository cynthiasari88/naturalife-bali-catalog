/* Naturalife Bali — Member Exclusives at checkout (no codes to type).
   Members only, on the products total before shipping:
     5% OFF from Rp 90.000 · 10% OFF from Rp 200.000 · 15% OFF from Rp 500.000
     + Rp 2.000 off shipping per transaction (never more than the shipping fee).
   Guests: no additional discount. The server applies the same rules again when the order is placed. */
(() => {
  "use strict";
  const TIERS = [[500000, 15], [200000, 10], [90000, 5]]; // highest first — keep in sync with the server (index.ts)
  const SHIP_DISCOUNT = 2000;
  const form = document.getElementById("checkout-form");
  const box = form && form.querySelector("[data-voucher]");

  const COPY = {
    en: { title: "Member Exclusives", discount: "Member discount", ship: "Member shipping discount", applied: "{p}% member discount applied", shipApplied: "Rp 2.000 off shipping", next: "Add {amt} more to get {p}% off", first: "Spend {amt} more to unlock 5% off", min: "min.", locked: "Members get 5–15% off + Rp 2.000 off shipping. Non-members: no additional discount.", signin: "Sign in", join: "Join free", shipLater: "Rp 2.000 member discount is taken off the delivery fee when admin confirms it." },
    id: { title: "Member Exclusives", discount: "Diskon member", ship: "Potongan ongkir member", applied: "Diskon member {p}% terpakai", shipApplied: "Potongan ongkir Rp 2.000", next: "Tambah {amt} lagi untuk diskon {p}%", first: "Belanja {amt} lagi untuk diskon 5%", min: "min.", locked: "Member dapat diskon 5–15% + potongan ongkir Rp 2.000. Non-member: tanpa diskon tambahan.", signin: "Masuk", join: "Daftar gratis", shipLater: "Potongan ongkir member Rp 2.000 dipotong dari ongkir saat admin mengonfirmasinya." },
    ru: { title: "Скидки участника", discount: "Скидка участника", ship: "Скидка участника на доставку", applied: "Скидка участника {p}% применена", shipApplied: "Rp 2.000 скидки на доставку", next: "Добавьте ещё {amt}, чтобы получить {p}%", first: "Добавьте ещё {amt}, чтобы получить 5%", min: "от", locked: "Участники получают 5–15% + Rp 2.000 скидки на доставку. Без членства — без дополнительной скидки.", signin: "Войти", join: "Вступить бесплатно", shipLater: "Скидка Rp 2.000 вычитается из стоимости доставки, когда её подтвердит администратор." }
  };
  const langSel = document.getElementById("language");
  const lang = () => (langSel && COPY[langSel.value] ? langSel.value : "en");
  const c = (k, v = {}) => String((COPY[lang()] || COPY.en)[k] ?? COPY.en[k]).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
  const rp = n => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const pickup = () => !!(window.NLFulfillment && window.NLFulfillment.isPickup()); // self pickup: no shipping discount
  const isMember = () => !!(window.NLMember && window.NLMember.get());

  /* Shop admin only (the server checks this again): switch all member discounts off for one order. */
  const ADMIN_COPY = { en: ["Apply member discounts", "Discounts are off for this order: no member discount and no shipping discount."], id: ["Pakai diskon member", "Diskon dimatikan untuk pesanan ini: tanpa diskon member dan tanpa potongan ongkir."], ru: ["Применить скидки участника", "Скидки для этого заказа отключены: без скидки участника и без скидки на доставку."] };
  let off = false;
  const isAdmin = () => !!(window.NLB2B && window.NLB2B.isAdmin && window.NLB2B.isAdmin());
  const discountsOff = () => off && isMember() && isAdmin();

  const tierFor = subtotal => (isMember() && !discountsOff() ? (TIERS.find(([min]) => subtotal >= min) || [0, 0])[1] : 0);
  const discount = subtotal => { const s = Number(subtotal) || 0, p = tierFor(s); return p ? Math.round(s * p / 100) : 0; };
  const shippingDiscount = fee => (isMember() && !discountsOff() && Number(fee) > 0 ? Math.min(SHIP_DISCOUNT, Number(fee)) : 0);

  /** Products total of the current cart (same numbers the checkout shows). */
  function cartSubtotal() {
    const list = typeof products !== "undefined" && Array.isArray(products) ? products : [];
    const cartObj = typeof cart === "object" && cart ? cart : {};
    return Object.entries(cartObj).reduce((sum, [id, q]) => {
      const p = list.find(x => String(x.id) === String(id));
      return sum + (p && q > 0 ? (typeof unitPrice === "function" ? unitPrice(p, q) : Number(p.price) || 0) * q : 0);
    }, 0);
  }

  function render() {
    if (!box) return;
    const sub = cartSubtotal(), member = isMember(), p = tierFor(sub);
    box.classList.add("member-deals");
    box.classList.toggle("is-applied", member && p > 0);
    if (!member) {
      box.innerHTML = '<div class="voucher-locked"><span>🔒 ' + esc(c("locked")) + '</span><span class="voucher-locked-actions"><button type="button" data-member-open="signin">' + esc(c("signin")) +
        '</button><button type="button" data-member-open="signup">' + esc(c("join")) + "</button></span></div>";
    } else {
      const up = TIERS.slice().reverse().find(([min]) => sub < min); // next tier to reach
      const tips = p ? "✓ " + c("applied", { p }) : "";
      const nudge = up ? c(p ? "next" : "first", { amt: rp(up[0] - sub), p: up[1] }) : "";
      box.innerHTML = '<div class="deal-head"><strong>' + esc(c("title")) + "</strong></div>" +
        '<ul class="deal-tiers">' + TIERS.slice().reverse().map(([min, pct]) =>
          '<li class="' + (pct === p ? "on" : sub >= min ? "passed" : "") + '"><b>' + pct + "%</b><span>" + esc(c("min")) + " " + rp(min) + "</span></li>").join("") +
        (pickup() ? "" : '<li class="on"><b>−' + rp(SHIP_DISCOUNT).replace("Rp ", "") + "</b><span>" + esc(c("shipApplied")) + "</span></li>") + "</ul>" +
        '<small class="voucher-msg" aria-live="polite">' + esc(tips) + (tips && nudge ? " · " : "") + (nudge ? '<span class="deal-nudge">' + esc(nudge) + "</span>" : "") + "</small>";
    }
    if (member && isAdmin()) {
      const w = ADMIN_COPY[lang()] || ADMIN_COPY.en;
      if (off) { box.classList.remove("is-applied"); box.innerHTML = '<div class="deal-head"><strong>' + esc(c("title")) + '</strong></div><small class="voucher-msg deal-off" aria-live="polite">' + esc(w[1]) + "</small>"; }
      box.insertAdjacentHTML("afterbegin", '<label class="deal-switch"><input type="checkbox" role="switch" data-discount-switch' + (off ? "" : " checked") + "><span>" + esc(w[0]) + "</span></label>");
    }
    form.dispatchEvent(new CustomEvent("nl-voucher-change"));
  }

  if (box) {
    box.addEventListener("click", e => { const b = e.target.closest("[data-member-open]"); if (b && window.NLMember) window.NLMember.open(b.dataset.memberOpen); });
    box.addEventListener("change", e => {
      if (!e.target.matches("[data-discount-switch]")) return;
      off = !e.target.checked; render();
      const sw = box.querySelector("[data-discount-switch]"); if (sw) sw.focus();
    });
    form.addEventListener("reset", () => { off = false; setTimeout(render, 0); }); // every new order starts with discounts on
    document.addEventListener("nl-member", render);
    document.addEventListener("nl-b2b", render);
    form.addEventListener("nl-fulfillment", render);
    const checkoutBtn = document.getElementById("checkout-button");
    if (checkoutBtn) checkoutBtn.addEventListener("click", () => setTimeout(render, 80));
    document.addEventListener("click", e => { if (e.target.closest("[data-qty],[data-add],[data-remove],.qty-button,.add-button")) setTimeout(render, 50); });
    if (langSel) langSel.addEventListener("change", render);
  }

  window.NLVoucher = {
    /** Member discount in rupiah for a products subtotal (0 for guests or below Rp 90.000). */
    discount,
    /** Member shipping discount for a known shipping fee (0 for guests or when the fee is unknown). */
    shippingDiscount,
    percent: subtotal => tierFor(Number(subtotal) || 0),
    info: subtotal => { const p = tierFor(Number(subtotal ?? cartSubtotal()) || 0); return p ? { percent: p, code: p + "%" } : null; },
    label: subtotal => c("discount") + (subtotal !== undefined && tierFor(Number(subtotal) || 0) ? " (" + tierFor(Number(subtotal) || 0) + "%)" : ""),
    shipLabel: () => c("ship"),
    shipLaterNote: () => (isMember() && !discountsOff() ? c("shipLater") : ""),
    isMember,
    refresh: render,
    /** No codes any more: the member ticket (sent by member.js) is all the server needs. */
    payload: () => (discountsOff() ? { discounts_off: true } : {}),
    discountsOff
  };
  render();
})();
