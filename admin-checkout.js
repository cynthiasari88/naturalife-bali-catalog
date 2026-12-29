/* Naturalife Bali — saved carts for the shop admin.
   While the admin prepares an order, the cart, customer, delivery and discount choices are saved automatically
   (store_saved_carts, shown in admin.html → Saved carts). The server accepts this from the shop admin account only. */
(() => {
  "use strict";
  const form = document.getElementById("checkout-form");
  if (!form) return;
  const KEY = "nl-saved-cart-v1";
  const TEXT = { en: ["Saved to Saved carts ✓", "This cart could not be saved. The order still works."], id: ["Tersimpan di Saved carts ✓", "Keranjang ini belum tersimpan. Pesanan tetap bisa dibuat."], ru: ["Корзина сохранена ✓", "Корзину не удалось сохранить. Заказ всё равно можно оформить."] };
  const isAdmin = () => !!(window.NLB2B && window.NLB2B.isAdmin && window.NLB2B.isAdmin());
  const note = document.createElement("p");
  note.className = "cart-saved"; note.hidden = true; note.setAttribute("role", "status");
  form.querySelector('[type="submit"]').insertAdjacentElement("afterend", note);

  let id = "", last = "", timer = 0, queue = Promise.resolve();
  try { id = localStorage.getItem(KEY) || ""; } catch (e) { /* private mode */ }
  function setId(v) { id = v; try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }
  const items = () => Object.entries(cart).filter(([, q]) => q > 0).map(([product_id, qty]) => ({ product_id, qty }));
  function say(ok) {
    const w = TEXT[(document.getElementById("language") || {}).value] || TEXT.en;
    note.hidden = false; note.textContent = w[ok ? 0 : 1];
  }

  async function save() {
    const list = items();
    if (!isAdmin() || !list.length) return;
    const addr = window.NLAddress ? window.NLAddress.collect() : {};
    const data = {
      items: list, customer_name: addr.name || "", phone: addr.phone || "", address: [addr.address, addr.city, addr.postal_code].filter(Boolean).join(", "),
      fulfillment: window.NLFulfillment && window.NLFulfillment.isPickup() ? "pickup" : "delivery",
      delivery: window.NLShipping.current(), discounts_off: window.NLVoucher.discountsOff()
    };
    const key = JSON.stringify(data);
    if (id && key === last) return;
    if (!id) setId(crypto.randomUUID());
    try {
      const r = await fetch(ORDER_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY }, body: JSON.stringify({ action: "save_cart", cart_id: id, member_token: window.NLMember.token(), ...data }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      last = key; say(true);
    } catch (e) { console.warn("Cart not saved", e); say(false); }
  }
  function schedule() {
    clearTimeout(timer);
    if (!isAdmin()) { note.hidden = true; return; }
    timer = setTimeout(() => { queue = queue.then(save); }, 1500); // one at a time, so an older save never overwrites a newer one
  }

  document.addEventListener("nl-cart", () => {
    if (!Object.values(cart).some(q => q > 0)) { clearTimeout(timer); setId(""); last = ""; note.hidden = true; return; } // ordered or emptied: the next cart is a new record
    schedule();
  });
  document.addEventListener("nl-b2b", schedule);
  ["input", "change", "nl-address-change", "nl-voucher-change", "nl-fulfillment"].forEach(ev => form.addEventListener(ev, schedule));

  window.NLAdminCheckout = {
    /** Links the order to its saved cart. */
    payload() {
      if (!isAdmin()) return {};
      clearTimeout(timer);
      if (!id) setId(crypto.randomUUID());
      return { saved_cart_id: id };
    }
  };
  schedule();
})();
