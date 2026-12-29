/* Naturalife Bali — checkout shipping: live JNE rates from Biteship (via the submit-store-order function),
   GoSend/GrabExpress for Bali (fee confirmed by admin for now), and the order total. Needs app.js and address.js. */
(() => {
  "use strict";
  const form = document.getElementById("checkout-form");
  const box = form && form.querySelector("[data-ship-list]");
  if (!form || !box) return;

  const COPY = {
    en: { weight: "Parcel weight ≈ {kg} kg (incl. bottles/jars and packing) — couriers price by this weight.", totalNoShip: "Total (shipping not included)", pinTitle: "Delivery pin for GoSend / GrabExpress", pinHint: "Pin your house or villa on the map so instant courier fees are calculated automatically.", pinOpen: "Pin location on map", pinChange: "Change pin", pinDone: "Location pinned", pinForPrice: "pin your location on the map to see the fee", instantUnavailable: "not available for this pin · confirmed by admin", useMyLocation: "Use my location", locating: "Finding your location…", locationDenied: "Your browser blocked location access. Allow location for this site in your browser settings, or simply tap the map.", locationTimeout: "Finding your location took too long. Tap the map instead.", locationNotFound: "Your location could not be found (location services may be off). Tap the map instead.", locationUnavailable: "Location is not available on this device.", tapHint: "Tap the map or drag the pin to your delivery spot.", pinned: "Pinned", loadingMap: "Loading map…", mapFailed: "The map could not be loaded. Admin will confirm the GoSend/Grab fee.", mapLabel: "Delivery location map", title: "Shipping", pickDistrict: "Paste your address above to see shipping options and costs.", loading: "Calculating shipping costs…", failed: "Live shipping costs are unavailable right now. Choose a courier and admin will confirm the cost on WhatsApp.", none: "No JNE service reaches this postal code. Choose an option below and admin will confirm the cost.", confirm: "cost confirmed by admin", baliOnly: "Bali only", fee: "Shipping", total: "Total", pending: "confirmed by admin", days: "days", day: "day", hours: "hours", liveNote: "Admin will check stock, then send payment details on WhatsApp.", retry: "Try again", required: "Please choose a shipping option.", emptyCart: "Your cart is empty. Add products to see shipping options and costs.", frozen: "❄ {items} can only go by instant courier (GoSend / GrabExpress) to keep it fresh — JNE is not available.", frozenOutside: "❄ {items} can only go by instant courier within Bali, or be picked up at our store. Choose \"Self pickup\" above, or remove it from the cart to ship outside Bali." },
    id: { weight: "Berat paket ≈ {kg} kg (termasuk botol/toples dan packing) — ongkir dihitung dari berat ini.", totalNoShip: "Total (belum termasuk ongkir)", pinTitle: "Titik lokasi untuk GoSend / GrabExpress", pinHint: "Tandai rumah atau villa Anda di peta agar ongkir kurir instan dihitung otomatis.", pinOpen: "Tandai lokasi di peta", pinChange: "Ubah titik", pinDone: "Lokasi sudah ditandai", pinForPrice: "tandai lokasi di peta untuk melihat ongkir", instantUnavailable: "tidak tersedia untuk titik ini · dikonfirmasi admin", useMyLocation: "Gunakan lokasi saya", locating: "Mencari lokasi Anda…", locationDenied: "Browser memblokir akses lokasi. Izinkan lokasi untuk situs ini di pengaturan browser, atau cukup ketuk peta.", locationTimeout: "Pencarian lokasi terlalu lama. Silakan ketuk peta.", locationNotFound: "Lokasi tidak ditemukan (mungkin layanan lokasi sedang mati). Silakan ketuk peta.", locationUnavailable: "Lokasi tidak tersedia di perangkat ini.", tapHint: "Ketuk peta atau geser pin ke titik pengiriman.", pinned: "Titik dipilih", loadingMap: "Memuat peta…", mapFailed: "Peta gagal dimuat. Ongkir GoSend/Grab akan dikonfirmasi admin.", mapLabel: "Peta lokasi pengiriman", title: "Pengiriman", pickDistrict: "Tempel alamat Anda di atas untuk melihat pilihan dan ongkos kirim.", loading: "Menghitung ongkos kirim…", failed: "Ongkir otomatis sedang tidak tersedia. Pilih kurir, nanti admin konfirmasi ongkirnya lewat WhatsApp.", none: "Tidak ada layanan JNE ke kode pos ini. Pilih opsi di bawah, nanti admin konfirmasi ongkirnya.", confirm: "ongkir dikonfirmasi admin", baliOnly: "khusus Bali", fee: "Ongkos kirim", total: "Total", pending: "dikonfirmasi admin", days: "hari", day: "hari", hours: "jam", liveNote: "Admin akan cek stok, lalu kirim detail pembayaran lewat WhatsApp.", retry: "Coba lagi", required: "Silakan pilih pengiriman.", emptyCart: "Keranjang Anda kosong. Tambahkan produk dulu untuk melihat pilihan dan ongkos kirim.", frozen: "❄ {items} hanya bisa dikirim dengan kurir instan (GoSend / GrabExpress) agar kualitasnya terjaga — JNE tidak tersedia.", frozenOutside: "❄ {items} hanya bisa dikirim dengan kurir instan di Bali, atau diambil sendiri di toko. Pilih \"Ambil sendiri\" di atas, atau hapus produk ini dari keranjang untuk pengiriman ke luar Bali." },
    ru: { weight: "Вес посылки ≈ {kg} кг (с бутылками/банками и упаковкой) — стоимость доставки считается по этому весу.", totalNoShip: "Итого (без доставки)", pinTitle: "Точка доставки для GoSend / GrabExpress", pinHint: "Отметьте дом или виллу на карте, чтобы стоимость экспресс-доставки рассчиталась автоматически.", pinOpen: "Отметить на карте", pinChange: "Изменить точку", pinDone: "Точка отмечена", pinForPrice: "отметьте точку на карте, чтобы увидеть стоимость", instantUnavailable: "недоступно для этой точки · подтвердит администратор", useMyLocation: "Моё местоположение", locating: "Определяем местоположение…", locationDenied: "Браузер запретил доступ к геолокации. Разрешите его в настройках браузера или просто нажмите на карту.", locationTimeout: "Поиск местоположения занял слишком много времени. Нажмите на карту.", locationNotFound: "Не удалось определить местоположение (возможно, геолокация выключена). Нажмите на карту.", locationUnavailable: "Геолокация недоступна на этом устройстве.", tapHint: "Нажмите на карту или перетащите метку к месту доставки.", pinned: "Точка выбрана", loadingMap: "Загрузка карты…", mapFailed: "Не удалось загрузить карту. Стоимость GoSend/Grab подтвердит администратор.", mapLabel: "Карта точки доставки", title: "Доставка", pickDistrict: "Вставьте адрес выше, чтобы увидеть варианты и стоимость доставки.", loading: "Расчёт стоимости доставки…", failed: "Автоматический расчёт доставки сейчас недоступен. Выберите курьера — администратор подтвердит стоимость в WhatsApp.", none: "JNE не доставляет на этот индекс. Выберите вариант ниже — администратор подтвердит стоимость.", confirm: "стоимость подтвердит администратор", baliOnly: "только Бали", fee: "Доставка", total: "Итого", pending: "подтвердит администратор", days: "дн.", day: "дн.", hours: "ч", liveNote: "Администратор проверит наличие и пришлёт реквизиты для оплаты в WhatsApp.", retry: "Повторить", required: "Пожалуйста, выберите способ доставки.", emptyCart: "Корзина пуста. Добавьте товары, чтобы увидеть варианты и стоимость доставки.", frozen: "❄ {items}: только экспресс-доставка (GoSend / GrabExpress), чтобы сохранить качество — JNE недоступен.", frozenOutside: "❄ {items}: только экспресс-доставка по Бали или самовывоз. Выберите «Самовывоз» выше или уберите этот товар из корзины для доставки за пределы Бали." }
  };
  const MANUAL = {
    jne_regular: { label: "JNE Regular", code: "jne_regular" },
    jne_trucking: { label: "JNE Trucking (JTR)", code: "jne_trucking" },
    gosend: { label: "GoSend", code: "gosend", bali: true },
    grabexpress: { label: "GrabExpress", code: "grabexpress", bali: true }
  };

  /* Shop admin only (the server checks this again): any courier with an amount typed by hand. */
  const CUSTOM_COPY = {
    en: ["Custom delivery", "Choose the courier and type the amount yourself", "Courier", "Choose a courier…", "Amount (Rp)", "Enter an amount from Rp 1 to Rp 10.000.000."],
    id: ["Ongkir custom", "Pilih kurir dan isi nominalnya sendiri", "Kurir", "Pilih kurir…", "Nominal (Rp)", "Isi nominal dari Rp 1 sampai Rp 10.000.000."],
    ru: ["Своя доставка", "Выберите курьера и введите сумму вручную", "Курьер", "Выберите курьера…", "Сумма (Rp)", "Введите сумму от Rp 1 до Rp 10.000.000."]
  };
  const CUSTOM_MAX = 10000000;
  const isAdmin = () => !!(window.NLB2B && window.NLB2B.isAdmin && window.NLB2B.isAdmin());
  let lang = (document.getElementById("language") || {}).value || "en";
  const c = k => (COPY[lang] || COPY.en)[k];
  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const fmt = n => (typeof money === "function" ? money(n) : "Rp " + Number(n || 0).toLocaleString("id-ID"));
  const cartItems = () => (typeof cart === "object" && cart ? Object.entries(cart).filter(([, q]) => q > 0).map(([product_id, qty]) => ({ product_id, qty })) : []);
  /** Names of cart products that may only go by instant courier (frozen / chilled; set in the admin). */
  const frozenItems = () => {
    const L = window.NLLabels;
    if (!L || !L.isInstantOnly || typeof products === "undefined") return [];
    return cartItems().map(i => products.find(p => p.id === i.product_id)).filter(p => p && L.isInstantOnly(p)).map(p => p.name);
  };
  const subtotal = () => (typeof cartTotal === "function" ? cartTotal() : 0);

  const DEBUG = /[?&]debug=1\b/.test(location.search);
  const BALI_CENTERS = { "Kabupaten Jembrana": [-8.3573, 114.6369], "Kabupaten Tabanan": [-8.5395, 115.131], "Kabupaten Badung": [-8.6019, 115.1791], "Kabupaten Gianyar": [-8.5409, 115.3241], "Kabupaten Klungkung": [-8.5344, 115.403], "Kabupaten Bangli": [-8.4618, 115.3525], "Kabupaten Karangasem": [-8.4388, 115.6122], "Kabupaten Buleleng": [-8.1252, 115.0928], "Kota Denpasar": [-8.6545, 115.2165] };
  const PIN_KEY = "nl-pin-v1";
  let state = { key: "", postal: "", status: "idle", services: [], selected: "", reason: "", instant: false, coords: null, pinDistrict: "" };
  try { const saved = JSON.parse(localStorage.getItem(PIN_KEY) || "null"); if (saved && saved.lat && saved.lng && saved.lat > -8.95 && saved.lat < -8.0 && saved.lng > 114.4 && saved.lng < 115.75) { /* only pins in Bali: an old wrong pin is dropped */ state.coords = { lat: saved.lat, lng: saved.lng }; state.pinDistrict = saved.district || ""; } } catch (e) { /* ignore */ }
  let mapCtl = null;
  const region = () => (window.NLAddress && window.NLAddress.region ? window.NLAddress.region() : {});
  const isBali = () => /^bali$/i.test(region().province || "");
  let requestId = 0, timer = 0;

  function eta(s) {
    let range = String(s.eta_range || "").trim();
    const ends = range.split(/\s*-\s*/);
    range = ends.length === 2 && ends[0] === ends[1] ? ends[0] : ends.join("–");
    if (!range) return s.eta || "";
    const unit = String(s.eta_unit || "").toLowerCase();
    const word = unit.startsWith("hour") ? c("hours") : (range === "1" ? c("day") : c("days"));
    return range + " " + word;
  }

  function options() {
    const region = window.NLAddress && window.NLAddress.region ? window.NLAddress.region() : {};
    const bali = /^bali$/i.test(region.province || "");
    const list = [];
    if (state.status === "ready") {
      state.services.forEach(s => list.push({ value: "live:" + s.courier + ":" + s.service, title: s.name, meta: eta(s), price: s.price, live: s }));
    }
    if (state.status === "failed" || (state.status === "ready" && !state.services.length)) {
      ["jne_regular", "jne_trucking"].forEach(k => list.push({ value: "manual:" + k, title: MANUAL[k].label, meta: c("confirm") }));
    }
    if (frozenItems().length) { // frozen / chilled: no JNE at all, and instant couriers only inside Bali
      for (let i = list.length - 1; i >= 0; i--) if (/jne/i.test(list[i].value) || !bali) list.splice(i, 1);
    }
    const liveInstant = state.services.some(s => s.courier !== "jne");
    if (bali && !liveInstant && (state.status === "ready" || state.status === "failed")) {
      const meta = state.status === "ready" && state.instant ? (state.coords ? c("instantUnavailable") : c("pinForPrice")) : c("baliOnly") + " · " + c("confirm");
      ["gosend", "grabexpress"].forEach(k => list.push({ value: "manual:" + k, title: MANUAL[k].label, meta }));
    }
    if (isAdmin()) list.push(customOption());
    return list;
  }

  const customBox = document.createElement("div");
  customBox.className = "ship-custom";
  customBox.hidden = true;
  customBox.innerHTML = '<label><span></span><select data-custom-courier required><option value=""></option>' +
    Object.keys(MANUAL).map(k => '<option value="' + k + '">' + esc(MANUAL[k].label) + "</option>").join("") + "</select></label>" +
    '<label><span></span><input data-custom-amount type="text" inputmode="numeric" autocomplete="off" maxlength="13" required></label>';
  box.insertAdjacentElement("afterend", customBox);
  const customCourier = customBox.querySelector("select"), customAmount = customBox.querySelector("input");
  const customPrice = () => Number(customAmount.value.replace(/\D/g, "")) || 0;
  function customOption() {
    const w = CUSTOM_COPY[lang] || CUSTOM_COPY.en, m = MANUAL[customCourier.value], price = customPrice();
    const o = { value: "custom", title: w[0], meta: w[1] };
    if (m && price >= 1 && price <= CUSTOM_MAX) { o.price = price; o.live = { courier: customCourier.value, service: "custom", code: m.code, name: m.label, price }; }
    return o;
  }
  function renderCustom() {
    const w = CUSTOM_COPY[lang] || CUSTOM_COPY.en, show = isAdmin() && state.selected === "custom" && !isPickup();
    const frozen = frozenItems().length > 0;
    [...customCourier.options].forEach(o => { o.disabled = frozen && /^jne/.test(o.value); }); // frozen / chilled: no JNE
    if (customCourier.selectedOptions[0] && customCourier.selectedOptions[0].disabled) customCourier.value = "";
    customBox.hidden = !show;
    customCourier.disabled = customAmount.disabled = !show; // hidden fields must not block the form
    const labels = customBox.querySelectorAll("label > span");
    labels[0].textContent = w[2]; labels[1].textContent = w[4]; customCourier.options[0].textContent = w[3];
    const price = customPrice();
    customAmount.setCustomValidity(customAmount.value && (price < 1 || price > CUSTOM_MAX) ? w[5] : "");
  }
  customBox.addEventListener("input", () => {
    const price = customPrice();
    customAmount.value = customAmount.value.replace(/\D/g, "") ? price.toLocaleString("id-ID") : "";
    renderCustom();
    const o = customOption(), radio = box.querySelector('input[value="custom"]');
    if (radio) radio.closest("label").querySelector(".ship-price").textContent = o.live ? fmt(o.price) : "—";
    totals();
  });
  const optionsHtml = list => '<div class="ship-options" role="radiogroup">' + list.map(o =>
    '<label class="ship-option"><input type="radio" name="ship_option" value="' + esc(o.value) + '" required' + (o.value === state.selected ? " checked" : "") + ">" +
    '<span class="ship-text"><strong>' + esc(o.title) + "</strong><small>" + esc(o.meta) + "</small></span>" +
    '<span class="ship-price">' + (o.live ? esc(fmt(o.price)) : "—") + "</span></label>").join("") + "</div>";

  function render() {
    const legend = form.querySelector("[data-ship-title]");
    if (legend) legend.textContent = c("title");
    let html = "";
    if (state.status === "empty") html = '<p class="ship-hint ship-warn">' + esc(c("emptyCart")) + "</p>";
    else if (state.status === "idle") html = '<p class="ship-hint">' + esc(c("pickDistrict")) + "</p>";
    else if (state.status === "loading") html = '<p class="ship-hint ship-loading">' + esc(c("loading")) + "</p>";
    else {
      if (state.status === "failed") html += '<p class="ship-hint ship-warn">' + esc(c("failed")) + ' <button type="button" class="ship-retry">' + esc(c("retry")) + "</button>" + (DEBUG && state.reason ? '<br><code class="ship-debug">' + esc(state.reason) + "</code>" : "") + "</p>";
      else if (!state.services.length && !frozenItems().length) html += '<p class="ship-hint ship-warn">' + esc(c("none")) + "</p>";
      const frozen = frozenItems();
      if (frozen.length) {
        const names = frozen.join(", ");
        html += '<p class="ship-hint ship-frozen' + (isBali() ? "" : " ship-warn") + '">' + esc(c(isBali() ? "frozen" : "frozenOutside").replace("{items}", names)) + "</p>";
      }
      const list = options();
      if (!list.some(o => o.value === state.selected)) state.selected = "";
      if (state.status === "ready" && state.grams > 0) html += '<p class="ship-hint ship-weight">📦 ' + esc(String(c("weight") || "").replace("{kg}", (Math.ceil(state.grams / 100) / 10).toLocaleString("id-ID"))) + "</p>";
      html += optionsHtml(list);
    }
    // The admin can set a custom delivery without waiting for live rates.
    if (isAdmin() && (state.status === "idle" || state.status === "loading")) html += optionsHtml([customOption()]);
    if (!isAdmin() && state.selected === "custom") state.selected = "";
    const blocked = !isPickup() && !["empty", "idle", "loading"].includes(state.status) && frozenItems().length && !isBali();
    if (blocked) html += '<input class="ship-block" required tabindex="-1" aria-hidden="true">';
    box.innerHTML = html;
    if (blocked) box.querySelector(".ship-block").setCustomValidity(c("frozenOutside").replace("{items}", frozenItems().join(", ")));
    renderPin();
    renderCustom();
    const first = box.querySelector('input[name="ship_option"]');
    if (first) first.setCustomValidity(state.selected ? "" : c("required"));
    totals();
  }

  function selectedOption() { return options().find(o => o.value === state.selected) || null; }

  const isPickup = () => !!(window.NLFulfillment && window.NLFulfillment.isPickup());
  const PICKUP_COPY = { en: ["Self pickup", "Free"], id: ["Ambil sendiri", "Gratis"], ru: ["Самовывоз", "Бесплатно"] };
  function totals() {
    if (isPickup()) return pickupTotals();
    const o = selectedOption();
    const feeRow = form.querySelector("[data-ship-fee-row]"), totalRow = form.querySelector("[data-ship-total-row]");
    const manualNote = form.querySelector(".shipping-disclaimer:not([data-ship-live-note])"), liveNote = form.querySelector("[data-ship-live-note]");
    if (feeRow) {
      feeRow.hidden = !o;
      if (o) feeRow.querySelector("[data-ship-fee]").textContent = o.live ? fmt(o.live.price) : c("pending");
      feeRow.querySelector("[data-ship-fee-label]").textContent = c("fee");
    }
    const V = window.NLVoucher, sub = subtotal(), live = !!(o && o.live);
    const disc = V ? V.discount(sub) : 0;
    const shipDisc = V && V.shippingDiscount && live ? V.shippingDiscount(o.live.price) : 0;
    const discRow = form.querySelector("[data-discount-row]");
    if (discRow) {
      discRow.hidden = !disc;
      if (disc) { discRow.querySelector("[data-discount-label]").textContent = V.label(sub); discRow.querySelector("[data-discount]").textContent = "−" + fmt(disc); }
    }
    const shipDiscRow = form.querySelector("[data-ship-disc-row]");
    if (shipDiscRow) {
      shipDiscRow.hidden = !shipDisc;
      if (shipDisc) { shipDiscRow.querySelector("[data-ship-disc-label]").textContent = V.shipLabel(); shipDiscRow.querySelector("[data-ship-disc]").textContent = "−" + fmt(shipDisc); }
    }
    if (totalRow) {
      totalRow.hidden = !(live || disc);
      totalRow.querySelector("[data-ship-total]").textContent = fmt(sub - disc + (live ? Math.max(0, o.live.price - shipDisc) : 0));
      totalRow.querySelector("[data-ship-total-label]").textContent = c("total");
    }
    if (liveNote) { liveNote.textContent = c("liveNote"); liveNote.hidden = !(o && o.live); }
    if (manualNote) manualNote.hidden = !!(o && o.live);
  }

  /** Self pickup: no shipping fee, Total = products − member discount. */
  function pickupTotals() {
    const lng = document.getElementById("language"), w = PICKUP_COPY[lng && lng.value] || PICKUP_COPY.en;
    const V = window.NLVoucher, sub = subtotal(), disc = V ? V.discount(sub) : 0;
    const feeRow = form.querySelector("[data-ship-fee-row]"), totalRow = form.querySelector("[data-ship-total-row]");
    if (feeRow) { feeRow.hidden = false; feeRow.querySelector("[data-ship-fee-label]").textContent = w[0]; feeRow.querySelector("[data-ship-fee]").textContent = w[1]; }
    const discRow = form.querySelector("[data-discount-row]");
    if (discRow) { discRow.hidden = !disc; if (disc) { discRow.querySelector("[data-discount-label]").textContent = V.label(sub); discRow.querySelector("[data-discount]").textContent = "−" + fmt(disc); } }
    const shipDiscRow = form.querySelector("[data-ship-disc-row]");
    if (shipDiscRow) shipDiscRow.hidden = true;
    if (totalRow) { totalRow.hidden = false; totalRow.querySelector("[data-ship-total]").textContent = fmt(sub - disc); totalRow.querySelector("[data-ship-total-label]").textContent = c("total"); }
  }

  async function fetchRates(force) {
    if (isPickup()) { totals(); return; }
    const postal = window.NLAddress && window.NLAddress.ratePostal ? window.NLAddress.ratePostal() : "";
    const items = cartItems();
    if (!items.length) { state = { ...state, key: "", postal, status: "empty", services: [] }; render(); return; }
    if (!postal) { state = { ...state, key: "", postal: "", status: "idle", services: [] }; render(); return; }
    const district = region().district || "";
    if (state.coords && state.pinDistrict && district && district !== state.pinDistrict) clearPin();
    const pin = isBali() && state.coords ? state.coords : null;
    const key = postal + "|" + JSON.stringify(items) + "|" + (pin ? pin.lat + "," + pin.lng : "");
    if (!force && key === state.key && state.status !== "idle" && state.status !== "empty") { render(); return; }
    const id = ++requestId;
    state = { ...state, key, postal, status: "loading", services: [] };
    render();
    try {
      const r = await fetch(ORDER_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY }, body: JSON.stringify({ action: "rates", postal_code: postal, items, ...(pin ? { latitude: pin.lat, longitude: pin.lng } : {}) }) });
      const body = await r.json().catch(() => ({}));
      if (id !== requestId) return;
      if (!r.ok || !body.ok || !Array.isArray(body.services)) {
        const old = r.status === 400 && /Missing required order fields/.test(body.error || "");
        throw new Error(old ? "OLD FUNCTION CODE: the new index.ts is not deployed in Supabase yet" : "HTTP " + r.status + (body.v ? " [" + body.v + "]" : "") + ": " + (body.reason || body.error || "no details"));
      }
      state.status = "ready";
      state.services = body.services;
      state.grams = Number(body.weight_grams) || 0;
      state.instant = !!body.instant;
      const brand = { "manual:gosend": "gojek", "manual:grabexpress": "grab" }[state.selected];
      if (brand) { const hit = state.services.filter(x => x.courier === brand).sort((x, y) => x.price - y.price)[0]; if (hit) state.selected = "live:" + hit.courier + ":" + hit.service; }
    } catch (e) {
      if (id !== requestId) return;
      console.warn("Shipping rates unavailable", e);
      state.status = "failed";
      state.services = [];
      state.reason = String(e && e.message || e);
    }
    render();
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => fetchRates(false), 350); };

  /* ---------- map pin for GoSend / GrabExpress ---------- */
  const pinBox = document.createElement("div");
  pinBox.className = "ship-pin";
  pinBox.hidden = true;
  pinBox.innerHTML = '<div class="ship-pin-head"><strong data-pin-title></strong><small data-pin-hint></small></div>' +
    '<button type="button" class="ship-pin-open" data-pin-open></button><div class="ship-pin-map" data-pin-map hidden></div>';
  customBox.insertAdjacentElement("afterend", pinBox);

  function renderPin() {
    const show = isBali() && state.instant && (state.status === "ready" || state.status === "loading" && !!mapCtl);
    pinBox.hidden = !show;
    if (!show) return;
    pinBox.querySelector("[data-pin-title]").textContent = c("pinTitle");
    pinBox.querySelector("[data-pin-hint]").textContent = state.coords ? c("pinDone") + " ✓" : c("pinHint");
    const open = pinBox.querySelector("[data-pin-open]");
    open.textContent = state.coords ? c("pinChange") : c("pinOpen");
    open.hidden = !!mapCtl;
    pinBox.classList.toggle("is-set", !!state.coords);
  }
  function mapText() {
    return { useMyLocation: c("useMyLocation"), locating: c("locating"), locationDenied: c("locationDenied"), locationTimeout: c("locationTimeout"), locationNotFound: c("locationNotFound"), locationUnavailable: c("locationUnavailable"),
      tapHint: c("tapHint"), pinned: c("pinned"), loading: c("loadingMap"), mapFailed: c("mapFailed"), mapLabel: c("mapLabel"), pinTitle: c("pinTitle") };
  }
  async function openMap() {
    if (!window.NLMapPin) return;
    const holder = pinBox.querySelector("[data-pin-map]");
    holder.hidden = false;
    pinBox.querySelector("[data-pin-open]").hidden = true;
    if (mapCtl) { mapCtl.invalidate(); return; }
    const center = BALI_CENTERS[region().regency] || [-8.65, 115.2167];
    try {
      mapCtl = await window.NLMapPin.mount(holder, { center, zoom: 12, value: state.coords, text: mapText(), onChange: setPin });
    } catch (e) { console.warn("Map unavailable", e); }
    holder.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  let pinTimer = 0;
  function setPin(coords) {
    if (!(coords.lat > -8.95 && coords.lat < -8.0 && coords.lng > 114.4 && coords.lng < 115.75)) return; // GoSend / Grab only in Bali
    state.coords = coords;
    state.pinDistrict = region().district || "";
    try { localStorage.setItem(PIN_KEY, JSON.stringify({ ...coords, district: state.pinDistrict })); } catch (e) { /* ignore */ }
    renderPin();
    clearTimeout(pinTimer);
    pinTimer = setTimeout(() => fetchRates(false), 500);
  }
  function clearPin() {
    state.coords = null; state.pinDistrict = "";
    try { localStorage.removeItem(PIN_KEY); } catch (e) { /* ignore */ }
    const holder = pinBox.querySelector("[data-pin-map]");
    holder.innerHTML = ""; holder.hidden = true; mapCtl = null;
  }
  pinBox.querySelector("[data-pin-open]").onclick = openMap;

  form.addEventListener("nl-fulfillment", () => { if (isPickup()) totals(); else { totals(); fetchRates(true); } });

  window.NLShipping = {
    /** Fields to merge into the order payload. */
    payload() {
      if (isPickup()) return { fulfillment: "pickup", pickup_time: window.NLFulfillment.pickupTime ? window.NLFulfillment.pickupTime() : "ASAP" };
      const o = selectedOption();
      if (!o) return {};
      const pin = state.coords && isBali() ? { latitude: state.coords.lat, longitude: state.coords.lng } : {};
      if (o.live && o.live.service === "custom") return { preferred_courier: o.live.code, shipping: { courier: o.live.courier, service: "custom", name: o.live.name, price: o.live.price }, ...pin };
      if (!o.live && o.value === "custom") return {};
      if (o.live) return { preferred_courier: o.live.code, shipping: { courier: o.live.courier, service: o.live.service, price: o.live.price }, ...pin };
      return { preferred_courier: MANUAL[o.value.split(":")[1]].code, ...pin };
    },
    /** What is chosen right now, for the admin's saved cart. */
    current() {
      const o = isPickup() ? null : selectedOption();
      if (!o) return null;
      if (o.value === "custom") return { service: "custom", courier: customCourier.value, price: customPrice() };
      return { name: o.title, ...(o.live ? { price: o.live.price } : {}) };
    },
    refresh: () => fetchRates(false),
    /** Delivery pin from a pasted map link (address-paste.js). */
    setPin: coords => { if (coords && isFinite(coords.lat) && isFinite(coords.lng)) { if (mapCtl) clearPin(); setPin({ lat: +coords.lat, lng: +coords.lng }); } }
  };

  form.addEventListener("change", e => {
    if (e.target.name === "ship_option") {
      state.selected = e.target.value; render();
      if (/^manual:(gosend|grabexpress)$/.test(state.selected) && state.instant && !state.coords) openMap();
    }
  });
  form.addEventListener("click", e => { if (e.target.closest(".ship-retry")) fetchRates(true); });
  form.addEventListener("nl-address-change", schedule);
  form.addEventListener("nl-voucher-change", () => totals());
  form.addEventListener("change", e => { if (["province", "regency", "district", "village", "postal_code"].includes(e.target.name)) schedule(); });
  form.addEventListener("input", e => { if (e.target.name === "postal_code") schedule(); });
  form.addEventListener("reset", () => setTimeout(() => { state = { ...state, key: "", postal: "", status: "idle", services: [], selected: "" }; customCourier.value = ""; customAmount.value = ""; render(); }, 0));
  document.addEventListener("nl-b2b", render); // the server just told us whether this account is the shop admin
  const lang$ = document.getElementById("language");
  if (lang$) lang$.addEventListener("change", e => { lang = COPY[e.target.value] ? e.target.value : "en"; render(); });
  const btn = document.getElementById("checkout-button");
  if (btn) btn.addEventListener("click", () => setTimeout(() => fetchRates(false), 0));
  render();
})();
