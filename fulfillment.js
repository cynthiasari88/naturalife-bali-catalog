/* Naturalife Bali — "Delivery or Self pickup" choice at checkout, shown before the address.
   Self pickup hides (and switches off) the address, shipping and map pin, and makes shipping free.
   shipping.js, payment.js and the server read the choice via window.NLFulfillment / payload.fulfillment. */
(() => {
  "use strict";
  const form = document.getElementById("checkout-form");
  if (!form) return;
  const STORE = { place: "BakeHouse Cafe / Pizza & Dumpling Cafe – Sanur", address: "Jl. Tirta Nadi II No.15, Sanur, Denpasar, Bali 80227", map: "https://www.google.com/maps/search/?api=1&query=BakeHouse+Cafe+Pizza+%26+Dumpling+Cafe+Jl.+Tirta+Nadi+II+No.15+Sanur" };
  const KEY = "nl-fulfillment-v1";

  const COPY = {
    en: { q: "How would you like to get your order?", delivery: "Delivery", deliveryNote: "We send it to your address", pickup: "Self pickup", pickupNote: "Collect at our store in Sanur · free",
      cardTitle: "Pick up at Naturalife Bali", inside: "Our store is inside", map: "Open in Google Maps", cardNote: "No delivery fee. If you leave your WhatsApp, we'll message you when your order is ready.",
      optional: "(optional)", phoneHint: "Optional for self pickup — add it if you'd like a message when your order is ready." },
    id: { q: "Bagaimana Anda ingin menerima pesanan?", delivery: "Dikirim", deliveryNote: "Kami kirim ke alamat Anda", pickup: "Ambil sendiri", pickupNote: "Ambil di toko kami di Sanur · gratis",
      cardTitle: "Ambil di Naturalife Bali", inside: "Toko kami ada di dalam", map: "Buka di Google Maps", cardNote: "Tanpa ongkir. Jika Anda isi WhatsApp, kami kabari saat pesanan siap diambil.",
      optional: "(opsional)", phoneHint: "Opsional untuk ambil sendiri — isi jika ingin dikabari saat pesanan siap." },
    ru: { q: "Как вы хотите получить заказ?", delivery: "Доставка", deliveryNote: "Привезём по вашему адресу", pickup: "Самовывоз", pickupNote: "Заберите в нашем магазине в Сануре · бесплатно",
      cardTitle: "Самовывоз из Naturalife Bali", inside: "Наш магазин находится внутри", map: "Открыть в Google Maps", cardNote: "Без оплаты доставки. Если оставите WhatsApp, напишем, когда заказ будет готов.",
      optional: "(необязательно)", phoneHint: "Для самовывоза необязательно — оставьте, если хотите получить сообщение о готовности." }
  };
  const langSel = document.getElementById("language");
  const lang = () => (langSel && COPY[langSel.value] ? langSel.value : "en");
  const c = k => (COPY[lang()] || COPY.en)[k];

  /* Everything that only matters for delivery. */
  const byName = n => form.elements[n] && (form.elements[n].closest("label") || form.elements[n]);
  const deliveryOnly = () => [
    form.querySelector(".addr-paste"), ...form.querySelectorAll("[data-addr-cascade], [data-addr-note], [data-addr-manual], [data-postal-hint], [data-address-preview], .shipping-box, [data-ship-live-note], .shipping-disclaimer"),
    byName("street"), byName("unit"), byName("postal_code"), byName("city_manual")
  ].filter(Boolean);

  const box = document.createElement("fieldset");
  box.className = "full fulfil-box";
  box.innerHTML = '<legend data-f="q"></legend><div class="fulfil-options">' +
    '<label class="fulfil-option"><input type="radio" name="fulfillment" value="delivery"><span class="fulfil-icon" aria-hidden="true">🚚</span><span><strong data-f="delivery"></strong><small data-f="deliveryNote"></small></span></label>' +
    '<label class="fulfil-option"><input type="radio" name="fulfillment" value="pickup"><span class="fulfil-icon" aria-hidden="true">🏬</span><span><strong data-f="pickup"></strong><small data-f="pickupNote"></small></span></label></div>' +
    '<div class="pickup-card" data-pickup-card hidden><strong data-f="cardTitle"></strong><p class="pickup-place"><span data-f="inside"></span> <b>' + STORE.place + '</b></p><p>' + STORE.address + '</p><a href="' + STORE.map + '" target="_blank" rel="noopener" data-f="map"></a><small data-f="cardNote"></small></div>';
  const anchor = form.querySelector(".addr-paste") || form.querySelector("[data-addr-cascade]") || byName("street");
  anchor.insertAdjacentElement("beforebegin", box);

  // "(optional)" next to the WhatsApp label and a short hint, shown only for self pickup
  const phoneLabel = form.elements.phone && form.elements.phone.closest("label");
  // "(optional)" is drawn by CSS from data-optional, so address.js can keep rewriting the label text
  const optTag = (form.elements.phone && form.elements.phone.closest("label") || form).querySelector("[data-addr=whatsapp]") || document.createElement("span");
  const confirmHint = form.querySelector("[data-addr=whatsappHint]");
  const phoneHint = document.createElement("small"); phoneHint.className = "field-hint pickup-phone-hint"; phoneHint.dataset.f = "phoneHint"; phoneHint.hidden = true;
  if (phoneLabel) {
    (confirmHint || phoneLabel).insertAdjacentElement("afterend", phoneHint);
  }

  let mode = "delivery";
  try { if (localStorage.getItem(KEY) === "pickup") mode = "pickup"; } catch (e) { /* ignore */ }

  function apply(next, quiet) {
    mode = next === "pickup" ? "pickup" : "delivery";
    box.querySelector('input[value="' + mode + '"]').checked = true;
    const pickup = mode === "pickup";
    form.classList.toggle("is-pickup", pickup);
    box.querySelector("[data-pickup-card]").hidden = !pickup;
    deliveryOnly().forEach(el => {
      el.toggleAttribute("data-delivery-only", true);
      // Switch the hidden fields off so the browser does not ask for them (and they are not sent).
      el.querySelectorAll ? [el, ...el.querySelectorAll("input, select, textarea")].forEach(ctl => {
        if (!/^(INPUT|SELECT|TEXTAREA)$/.test(ctl.tagName)) return;
        if (pickup && !ctl.disabled) { ctl.disabled = true; ctl.dataset.pickupOff = "1"; }
        else if (!pickup && ctl.dataset.pickupOff) { ctl.disabled = false; delete ctl.dataset.pickupOff; }
      }) : null;
    });
    const phone = form.elements.phone;
    if (phone) {
      phone.required = !pickup;
      if (pickup && !phone.value.trim()) phone.setCustomValidity("");
      if (pickup) optTag.dataset.optional = c("optional"); else delete optTag.dataset.optional;
      phoneHint.hidden = !pickup;
      if (confirmHint) confirmHint.hidden = pickup;
    }
    try { localStorage.setItem(KEY, mode); } catch (e) { /* ignore */ }
    if (!quiet) form.dispatchEvent(new CustomEvent("nl-fulfillment", { detail: { mode } }));
  }
  function paint() {
    [...box.querySelectorAll("[data-f]"), phoneHint].forEach(el => { el.textContent = c(el.dataset.f); });
    if (optTag.dataset.optional) optTag.dataset.optional = c("optional");
  }

  box.addEventListener("change", e => { if (e.target.name === "fulfillment") apply(e.target.value); });
  if (langSel) langSel.addEventListener("change", paint);
  // address.js / shipping.js re-render some fields: keep them switched off while pickup is chosen
  form.addEventListener("nl-address-change", () => { if (mode === "pickup") apply("pickup", true); });
  const checkoutBtn = document.getElementById("checkout-button");
  if (checkoutBtn) checkoutBtn.addEventListener("click", () => setTimeout(() => apply(mode, true), 60));

  window.NLFulfillment = { isPickup: () => mode === "pickup", mode: () => mode, set: m => apply(m), store: STORE };
  paint();
  apply(mode, true);
})();
