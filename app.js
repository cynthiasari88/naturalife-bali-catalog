const SUPABASE_URL = "https://fvxbssqitctrdmxysiqb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_2O8WRCv_BAhL7BEVtnTgfQ_GfGzIgFR";
const ORDER_ENDPOINT = SUPABASE_URL + "/functions/v1/submit-store-order";
const AUTH = { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY };

const tr = {
  en: { eyebrow:"GOOD FOOD · BETTER EVERYDAY", heroTitle:"Simple choices.<br><em>Feel-good living.</em>", heroText:"Discover quality ingredients and thoughtfully selected food products from Naturalife Bali.", browse:"Explore the catalog ↓", ourSelection:"OUR SELECTION", catalogTitle:"Shop the catalog", yourOrder:"YOUR ORDER", cartTitle:"Shopping cart", subtotal:"Subtotal", shippingNote:"Shipping is calculated and confirmed manually by our team.", checkout:"Continue to checkout", deliveryDetails:"DELIVERY DETAILS", checkoutTitle:"Almost there", fullName:"Recipient name", address:"Full delivery address", city:"City / District", postal:"Postal code", courier:"Preferred delivery", payment:"Payment preference", instructions:"Delivery instructions (optional)", shippingDisclaimer:"Your order is recorded after you complete the payment step.", submitOrder:"Continue to payment", add:"Add", all:"All", search:"Search products…", empty:"Your cart is empty.", loading:"Loading products…", noProducts:"No products are currently available. Please check back soon.", unavailable:"Out of stock", success:"Your order request was received. Order number: ", failed:"We could not submit your order. Please try again or contact us on WhatsApp.", stock:"Stock", unit:"Unit" },
  id: { eyebrow:"MAKAN BAIK · HIDUP LEBIH BAIK", heroTitle:"Pilihan sederhana.<br><em>Hidup lebih sehat.</em>", heroText:"Temukan bahan makanan berkualitas dan produk pilihan dari Naturalife Bali.", browse:"Jelajahi katalog ↓", ourSelection:"PILIHAN KAMI", catalogTitle:"Belanja katalog", yourOrder:"PESANAN ANDA", cartTitle:"Keranjang belanja", subtotal:"Subtotal", shippingNote:"Ongkir dihitung dan dikonfirmasi manual oleh tim kami.", checkout:"Lanjut ke checkout", deliveryDetails:"DETAIL PENGIRIMAN", checkoutTitle:"Hampir selesai", fullName:"Nama penerima", address:"Alamat pengiriman lengkap", city:"Kota / Kecamatan", postal:"Kode pos", courier:"Pilihan pengiriman", payment:"Preferensi pembayaran", instructions:"Petunjuk pengiriman (opsional)", shippingDisclaimer:"Pesanan Anda tercatat setelah langkah pembayaran selesai.", submitOrder:"Lanjut ke pembayaran", add:"Tambah", all:"Semua", search:"Cari produk…", empty:"Keranjang masih kosong.", loading:"Memuat produk…", noProducts:"Belum ada produk yang tersedia. Silakan cek kembali nanti.", unavailable:"Stok habis", success:"Permintaan pesanan berhasil diterima. Nomor pesanan: ", failed:"Pesanan belum dapat dikirim. Silakan coba lagi atau hubungi kami melalui WhatsApp.", stock:"Stok", unit:"Satuan" },
  ru: { eyebrow:"ХОРОШАЯ ЕДА · КАЖДЫЙ ДЕНЬ", heroTitle:"Простой выбор.<br><em>Хорошее самочувствие.</em>", heroText:"Качественные ингредиенты и продукты Naturalife Bali.", browse:"Открыть каталог ↓", ourSelection:"НАШ ВЫБОР", catalogTitle:"Каталог товаров", yourOrder:"ВАШ ЗАКАЗ", cartTitle:"Корзина", subtotal:"Подытог", shippingNote:"Стоимость доставки рассчитывается и подтверждается администратором.", checkout:"Перейти к оформлению", deliveryDetails:"ДАННЫЕ ДОСТАВКИ", checkoutTitle:"Почти готово", fullName:"Имя получателя", address:"Полный адрес доставки", city:"Город / Район", postal:"Почтовый индекс", courier:"Способ доставки", payment:"Способ оплаты", instructions:"Инструкции по доставке", shippingDisclaimer:"Заказ будет оформлен после шага оплаты.", submitOrder:"Перейти к оплате", add:"Добавить", all:"Все", search:"Поиск товаров…", empty:"Корзина пуста.", loading:"Загрузка товаров…", noProducts:"Сейчас нет доступных товаров.", unavailable:"Нет в наличии", success:"Запрос принят. Номер заказа: ", failed:"Не удалось отправить заказ. Попробуйте ещё раз или свяжитесь с нами в WhatsApp.", stock:"Остаток", unit:"Ед." }
};

let products = [], cart = {}, category = "All", lang = "en", submitting = false, storeSettings = null;

/* The cart is kept on this device, so a refresh or closing the browser does not empty it (kept 14 days). */
const CART_KEY = "nl-cart-v1", CART_DAYS = 14;
function readSavedCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || "null");
    if (!saved || !saved.items || Date.now() - Number(saved.at || 0) > CART_DAYS * 864e5) return {};
    const out = {};
    for (const [id, q] of Object.entries(saved.items)) { const n = Math.floor(Number(q)); if (/^[A-Za-z0-9_-]{1,64}$/.test(id) && n > 0 && n <= 999) out[id] = n; }
    return out;
  } catch (e) { return {}; }
}
function saveCart() {
  try {
    const items = JSON.stringify(cart), old = JSON.parse(localStorage.getItem(CART_KEY) || "null");
    if (old && JSON.stringify(old.items) === items && Date.now() - old.at < 864e5) return; // unchanged (also stops tabs echoing each other)
    if (Object.keys(cart).length) localStorage.setItem(CART_KEY, JSON.stringify({ items: cart, at: Date.now() }));
    else if (old) localStorage.removeItem(CART_KEY);
  } catch (e) { /* private mode: cart just isn't kept */ }
}
/** After the catalogue loads: drop products that are gone or sold out, and lower amounts above the stock. */
function fitCartToStock() {
  if (!products.length) return;
  for (const id of Object.keys(cart)) {
    const p = products.find(x => x.id === id), max = Math.max(0, Number(p && p.stock_quantity) || 0);
    if (!p || !max) delete cart[id]; else if (cart[id] > max) cart[id] = max;
  }
}
cart = readSavedCart();
// Another tab changed the cart → show the same cart here.
window.addEventListener("storage", e => { if (e.key === CART_KEY) { cart = readSavedCart(); renderCart(); } });

const $ = s => document.querySelector(s);
const money = n => new Intl.NumberFormat("id-ID", { style:"currency", currency:"IDR", maximumFractionDigits:0 }).format(Number(n) || 0);
const t = key => (tr[lang] && tr[lang][key]) || key;
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const courierMap = { "JNE Regular":"jne_regular", "JNE Trucking (JTR)":"jne_trucking", "GoSend":"gosend", "GrabExpress":"grabexpress" };

async function loadProducts() {
  const grid = $("#product-grid");
  grid.innerHTML = '<p class="catalog-note">' + esc(t("loading")) + "</p>";
  try {
    const response = await fetch(SUPABASE_URL + "/rest/v1/store_catalog?select=id,name,category,weight,price,short_description,image_url,featured,stock_quantity,stock_status&active=eq.true&order=featured.desc,name.asc", { headers: AUTH });
    if (!response.ok) throw new Error("Catalog request failed: " + response.status);
    products = (await response.json()).filter(p => p && p.id && p.name);
    if (window.NLLabels) { await window.NLLabels.load(); products = products.map(p => window.NLLabels.applyPromo(p)); } // promo price = selling price
    fitCartToStock();
    renderFilters(); renderProducts(); renderCart();
  } catch (error) {
    console.error(error);
    grid.innerHTML = '<p class="catalog-note">' + esc(t("noProducts")) + "</p>";
  }
}

function renderFilters() {
  const cats = ["All", ...new Set(products.map(p => p.category || "Other"))];
  if (!cats.includes(category)) category = "All";
  $("#category-filters").innerHTML = cats.map(c =>
    '<button class="filter ' + (c === category ? "active" : "") + '" data-category="' + esc(c) + '">' + (c === "All" ? esc(t("all")) : esc(c)) + "</button>"
  ).join("");
}

function renderProducts() {
  if (!products.length) return;
  const q = $("#search").value.toLowerCase().trim();
  const list = products.filter(p => (category === "All" || (p.category || "Other") === category) &&
    [p.name, p.category, p.short_description, p.weight].join(" ").toLowerCase().includes(q));
  const grid = $("#product-grid");
  if (!list.length) { grid.innerHTML = '<p class="catalog-note">' + esc(t("noProducts")) + "</p>"; return; }
  const L = window.NLLabels || { packSize: p => p.weight || "", badges: () => "", labelsFor: () => [], name: k => k };
  renderLegend(list, L);
  grid.innerHTML = list.map(p => {
    const out = Number(p.stock_quantity) <= 0;
    const visual = p.image_url ? '<img src="' + esc(p.image_url) + '" alt="' + esc(p.name) + '" loading="lazy">' : esc(p.name.slice(0, 2).toUpperCase());
    // B2B accounts: bulk prices for products that have them (no promo); other products show the normal shop price + promo
    const b2b = !!(window.NLB2B && window.NLB2B.active() && (!window.NLB2B.has || window.NLB2B.has(p)));
    const promo = !b2b && p.promo && p.original_price > p.price ? p.promo : null;
    return '<article class="product-card' + (promo ? " has-promo" : "") + '" data-product="' + esc(p.id) + '" tabindex="0" aria-label="' + esc(p.name) + '"><div class="product-visual">' + visual +
      (promo && promo.badge ? '<span class="promo-badge">PROMO</span>' : "") +
      '<span class="detail-hint" aria-hidden="true">' + esc(window.NLDetail ? NLDetail.text("view") : "View details") + "</span>" +
      '</div><div class="product-info">' +
      '<span class="product-category">' + esc(p.category || "Other") + "</span><h3>" + esc(p.name) + "</h3>" +
      (L.packSize(p) ? '<p class="product-pack">' + esc(L.packSize(p)) + "</p>" : "") + L.badges(p, lang) + (L.instantNote ? L.instantNote(p, lang) : "") +
      '<div class="product-bottom">' + (b2b ? window.NLB2B.cardPrice(p) : '<span class="price' + (promo ? " promo" : "") + '">' + (promo ? "<s>" + money(p.original_price) + "</s>" : "") + money(p.price) + "</span>") +
      '<button class="add-button" data-add="' + esc(p.id) + '" ' + (out ? "disabled" : "") + ">" +
      (out ? esc(t("unavailable")) : esc(t("add")) + " +") + "</button></div></div></article>";
  }).join("");
}

/** One line explaining the diet badges that appear in the current list. */
function renderLegend(list, L) {
  const grid = $("#product-grid");
  let el = document.getElementById("diet-legend");
  if (!el) { el = document.createElement("p"); el.id = "diet-legend"; el.className = "diet-legend"; grid.parentNode.insertBefore(el, grid); }
  const used = new Set(list.flatMap(p => L.labelsFor(p).slice(0, 4)));
  const keys = (L.ORDER || []).filter(k => used.has(k));
  el.hidden = !keys.length;
  el.innerHTML = keys.map(k => '<span><b class="diet-badge tone-' + L.DEFS[k].tone + '">' + k + "</b> " + esc(L.name(k, lang)) + "</span>").join("");
}

/** Price per pack for a quantity: B2B tier price for approved business accounts (b2b.js), else the (promo) price. */
function unitPrice(p, qty) {
  return window.NLB2B && window.NLB2B.active() ? window.NLB2B.unit(p, qty) : Number(p.price) || 0;
}

function cartTotal() {
  return Object.entries(cart).reduce((sum, [id, qty]) => {
    const p = products.find(x => x.id === id);
    return sum + (p ? unitPrice(p, qty) * qty : 0);
  }, 0);
}

function renderCart() {
  saveCart();
  const entries = Object.entries(cart).filter(([id, qty]) => qty > 0 && products.some(p => p.id === id));
  $("#cart-count").textContent = entries.reduce((s, [, q]) => s + q, 0);
  $("#cart-items").innerHTML = entries.map(([id, qty]) => {
    const p = products.find(x => x.id === id);
    const b2bNext = window.NLB2B && window.NLB2B.active() ? window.NLB2B.nextTier(p, qty) : "";
    return '<div class="cart-line"><div><strong>' + esc(p.name) + "</strong><small>" + money(unitPrice(p, qty)) + (p.weight ? " · " + esc(p.weight) : "") +
      (b2bNext ? '<em class="b2b-next">' + esc(b2bNext) + "</em>" : "") +
      '</small></div><div class="qty-control"><button data-qty="' + esc(id) + '" data-delta="-1" aria-label="Decrease quantity">−</button><b>' + qty +
      '</b><button data-qty="' + esc(id) + '" data-delta="1" aria-label="Increase quantity" ' + (qty >= Number(p.stock_quantity) ? "disabled" : "") + ">+</button></div></div>";
  }).join("") || '<p class="catalog-note">' + esc(t("empty")) + "</p>";
  $("#cart-subtotal").textContent = money(cartTotal());
  $("#checkout-subtotal").textContent = money(cartTotal());
  document.dispatchEvent(new CustomEvent("nl-cart"));
}

function openCart(show) {
  $("#cart-panel").classList.toggle("open", show);
  $("#cart-panel").setAttribute("aria-hidden", String(!show));
}

function renderWhatsAppCare(settings) {
  const old = $("#whatsapp-care"); if (old) old.remove();
  if (!settings || settings.whatsapp_widget_enabled === false || !settings.whatsapp_number) return;
  let number = String(settings.whatsapp_number).replace(/[^0-9]/g, "");
  if (number.startsWith("0")) number = "62" + number.slice(1);
  if (!number) return;
  const greeting = lang === "id" ? (settings.whatsapp_greeting_id || "Halo! Ada yang bisa kami bantu?") : lang === "ru" ? (settings.whatsapp_greeting_ru || "Здравствуйте! Чем мы можем вам помочь?") : (settings.whatsapp_greeting_en || "Hello! How can we help you?");
  const message = settings.whatsapp_prefill_message || "Hello Naturalife Bali, I have a question about your products.";
  const root = document.createElement("div");
  root.id = "whatsapp-care"; root.className = "whatsapp-care";
  root.innerHTML = '<div class="whatsapp-popover" id="whatsapp-popover"><button class="whatsapp-close" type="button" aria-label="Close">×</button><strong>Naturalife Customer Care</strong><p>' + esc(greeting) + '</p><a target="_blank" rel="noopener" href="https://wa.me/' + number + "?text=" + encodeURIComponent(message) + '">' + (lang === "id" ? "Mulai chat" : lang === "ru" ? "Начать чат" : "Start chat") + ' ↗</a></div><button class="whatsapp-fab" type="button" aria-label="Contact Naturalife on WhatsApp"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.2A12.5 12.5 0 0 0 5.3 22.2L3.7 28l6-1.6A12.5 12.5 0 1 0 16 3.2Zm0 22.5c-2 0-4-.5-5.7-1.6l-.4-.2-3.4.9.9-3.3-.2-.4A10 10 0 1 1 16 25.7Zm5.5-7.5c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.2 8.2 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6s0-.4 0-.6-.7-1.7-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a12 12 0 0 0 4.6 4c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.7.1.5-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4s-.3-.2-.6-.4Z"/></svg></button>';
  document.body.append(root);
  const pop = root.querySelector(".whatsapp-popover");
  root.querySelector(".whatsapp-fab").onclick = () => pop.classList.toggle("open");
  root.querySelector(".whatsapp-close").onclick = () => pop.classList.remove("open");
}

function applySettings() {
  const s = storeSettings;
  renderWhatsAppCare(s);
  if (!s) return;
  const L = key => lang === "id" ? (s[key + "_id"] || s[key]) : lang === "ru" ? (s[key + "_ru"] || s[key]) : s[key];
  const hero = $(".hero"); if (hero) hero.hidden = s.show_hero === false;
  const set = (sel, val) => { const el = $(sel); if (el && val) el.textContent = val; };
  set("[data-i18n='heroTitle']", L("hero_title"));
  set("[data-i18n='eyebrow']", L("hero_eyebrow"));
  set("[data-i18n='heroText']", L("hero_description"));
  set(".site-footer span", s.footer_text);
  if (s.site_name) {
    document.title = s.site_name + " | Retail Catalog";
    const f = $(".site-footer strong"); if (f) f.textContent = s.site_name.toUpperCase();
  }
  if (s.primary_color) document.documentElement.style.setProperty("--green", s.primary_color);
  if (s.background_color) document.documentElement.style.setProperty("--ivory", s.background_color);
  if (s.catalog_columns) document.documentElement.style.setProperty("--catalog-columns", s.catalog_columns);
  let bar = $(".announcement-bar");
  const announcement = L("announcement_text");
  if (announcement) {
    if (!bar) { bar = document.createElement("div"); bar.className = "announcement-bar"; $(".site-header").before(bar); }
    bar.textContent = announcement; bar.hidden = false;
  } else if (bar) bar.hidden = true;
}

async function loadStorefrontSettings() {
  try {
    const response = await fetch(SUPABASE_URL + "/rest/v1/store_settings?select=*&id=eq.true&limit=1", { headers: AUTH });
    if (!response.ok) return;
    storeSettings = (await response.json())[0] || null;
    applySettings();
  } catch (error) { console.warn("Store settings could not be loaded", error); }
}

const cmsCopy = {
  en:{blogLabel:"KNOW YOUR INGREDIENTS",blogTitle:"Learn with Naturalife",blogIntro:"Practical guides, ingredient stories and ideas for everyday cooking.",faqLabel:"NEED TO KNOW",faqTitle:"Frequently asked questions",faqIntro:"Helpful answers about our products and ordering.",read:"Read article",noArticles:"New educational articles are coming soon.",noFaq:"Questions and answers will appear here soon."},
  id:{blogLabel:"KENALI BAHAN PANGAN",blogTitle:"Belajar bersama Naturalife",blogIntro:"Panduan praktis, cerita bahan pangan, dan inspirasi untuk memasak sehari-hari.",faqLabel:"INFORMASI PENTING",faqTitle:"Pertanyaan yang sering diajukan",faqIntro:"Jawaban seputar produk dan cara pemesanan.",read:"Baca artikel",noArticles:"Artikel edukasi akan segera hadir.",noFaq:"Informasi FAQ akan segera tersedia."},
  ru:{blogLabel:"УЗНАЙТЕ ИНГРЕДИЕНТЫ",blogTitle:"Полезное от Naturalife",blogIntro:"Практические советы, истории ингредиентов и идеи для повседневной кухни.",faqLabel:"ВАЖНАЯ ИНФОРМАЦИЯ",faqTitle:"Часто задаваемые вопросы",faqIntro:"Ответы о продуктах и оформлении заказов.",read:"Читать статью",noArticles:"Скоро появятся новые статьи.",noFaq:"Ответы на вопросы скоро появятся."}
};
let slideRows = [], articleRows = [], faqRows = [], activeSlide = 0;
const localField = (row, key) => row[key + "_" + lang] || row[key + "_en"] || "";

async function loadEditorialContent() {
  try {
    const [s, a, f] = await Promise.all([
      fetch(SUPABASE_URL + "/rest/v1/store_slides?select=*&active=eq.true&order=sort_order.asc", { headers: AUTH }),
      fetch(SUPABASE_URL + "/rest/v1/store_articles?select=*&status=eq.published&order=published_at.desc", { headers: AUTH }),
      fetch(SUPABASE_URL + "/rest/v1/store_faqs?select=*&active=eq.true&order=sort_order.asc", { headers: AUTH })
    ]);
    if (s.ok) slideRows = await s.json();
    if (a.ok) articleRows = await a.json();
    if (f.ok) faqRows = await f.json();
    renderSlides(); renderEditorial();
  } catch (e) { console.warn("Editorial content unavailable", e); }
}

function renderSlides() {
  const section = $("#slideshow"), track = $("#slide-track"), dots = $("#slide-dots");
  if (!slideRows.length) { section.hidden = true; return; }
  section.hidden = false;
  activeSlide = Math.min(activeSlide, slideRows.length - 1);
  track.innerHTML = slideRows.map((s, i) => '<article class="slide ' + (i === activeSlide ? "active" : "") + '">' +
    (s.image_url ? '<img class="slide-image" src="' + esc(s.image_url) + '" alt="' + esc(s.image_alt || localField(s, "title")) + '">' : "") +
    '<div class="slide-shade"></div><div class="slide-copy"><p class="eyebrow">' + esc(localField(s, "eyebrow")) + "</p><h2>" + esc(localField(s, "title")) + "</h2><p>" + esc(localField(s, "description")) + "</p>" +
    (localField(s, "button_label") ? '<a class="slide-cta" href="' + esc(s.button_url || "#catalog") + '">' + esc(localField(s, "button_label")) + "</a>" : "") + "</div></article>").join("");
  dots.innerHTML = slideRows.map((s, i) => '<button class="slide-dot ' + (i === activeSlide ? "active" : "") + '" data-slide-index="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>').join("");
}
function moveSlide(d) { if (!slideRows.length) return; activeSlide = (activeSlide + d + slideRows.length) % slideRows.length; renderSlides(); }

function renderEditorial() {
  const c = cmsCopy[lang];
  const txt = (sel, v) => { const el = $(sel); if (el) el.textContent = v; };
  txt("[data-label-blog]", c.blogLabel); txt("[data-title-blog]", c.blogTitle); txt("[data-intro-blog]", c.blogIntro);
  txt("[data-label-faq]", c.faqLabel); txt("[data-title-faq]", c.faqTitle); txt("[data-intro-faq]", c.faqIntro);
  $("#article-grid").innerHTML = articleRows.length ? articleRows.map(a => '<article class="article-card">' +
    (a.cover_image_url ? '<img src="' + esc(a.cover_image_url) + '" alt="' + esc(localField(a, "title")) + '" loading="lazy">' : "") +
    '<div class="article-card-copy"><span class="product-category">' + esc(a.category) + " · " + Number(a.read_minutes || 3) + " min</span><h3>" + esc(localField(a, "title")) + "</h3><p>" + esc(localField(a, "excerpt")) +
    "</p><details><summary>" + c.read + '</summary><div class="article-body">' + esc(localField(a, "content")).replace(/\n/g, "<br>") + "</div></details></div></article>").join("") : '<p class="catalog-note">' + c.noArticles + "</p>";
  $("#faq-list").innerHTML = faqRows.length ? faqRows.map(f => '<details class="faq-item"><summary>' + esc(localField(f, "question")) + "</summary><div>" + esc(localField(f, "answer")).replace(/\n/g, "<br>") + "</div></details>").join("") : '<p class="catalog-note">' + c.noFaq + "</p>";
}

function setLang(value) {
  lang = value;
  document.documentElement.lang = value;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.innerHTML = t(el.dataset.i18n); });
  $("#search").placeholder = t("search");
  renderFilters(); renderProducts(); renderCart(); renderEditorial(); renderSlides(); applySettings();
}

document.addEventListener("click", event => {
  const add = event.target.closest("[data-add]");
  if (add) {
    const p = products.find(x => x.id === add.dataset.add);
    if (p && Number(p.stock_quantity) > (cart[p.id] || 0)) { cart[p.id] = (cart[p.id] || 0) + 1; renderCart(); }
  }
  const qtyButton = event.target.closest("[data-qty]");
  if (qtyButton) {
    const id = qtyButton.dataset.qty;
    const p = products.find(x => x.id === id);
    cart[id] = Math.max(0, Math.min(Number(p?.stock_quantity || 0), (cart[id] || 0) + Number(qtyButton.dataset.delta)));
    if (!cart[id]) delete cart[id];
    renderCart();
  }
  const filter = event.target.closest("[data-category]");
  if (filter) { category = filter.dataset.category; renderFilters(); renderProducts(); }
  const dot = event.target.closest("[data-slide-index]");
  if (dot) { activeSlide = Number(dot.dataset.slideIndex); renderSlides(); }
  if (event.target.closest("[data-close-cart]")) openCart(false);
});

$("#slide-prev").onclick = () => moveSlide(-1);
$("#slide-next").onclick = () => moveSlide(1);
$("#open-cart").onclick = () => openCart(true);
$("#close-cart").onclick = () => openCart(false);
$("#search").oninput = renderProducts;
$("#language").onchange = event => setLang(event.target.value);
$("#checkout-button").onclick = () => {
  if (!Object.values(cart).some(Boolean)) return;
  openCart(false);
  $("#checkout-dialog").showModal();
};
$("#close-checkout").onclick = () => $("#checkout-dialog").close();

$("#checkout-form").onsubmit = async event => {
  event.preventDefault();
  if (submitting) return;
  const form = event.currentTarget;
  const message = $("#checkout-message");
  const submit = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  const items = Object.entries(cart).filter(([, qty]) => qty > 0).map(([product_id, qty]) => ({ product_id, qty }));
  if (!items.length) { message.textContent = t("empty"); return; }
  const addr = window.NLAddress ? window.NLAddress.collect() : null;
  const payload = {
    customer_name: addr ? addr.name : String(data.get("customer_name") || "").trim(),
    phone: addr ? addr.phone : String(data.get("phone") || "").trim(),
    address: addr ? addr.address : String(data.get("address") || "").trim(),
    city: addr ? addr.city : String(data.get("city") || "").trim(),
    postal_code: addr ? addr.postal_code : String(data.get("postal_code") || "").trim(),
    preferred_courier: courierMap[data.get("courier")] || "jne_regular",
    ...(window.NLShipping ? window.NLShipping.payload() : {}),
    ...(window.NLVoucher ? window.NLVoucher.payload() : {}),
    ...(window.NLMember ? window.NLMember.payload() : {}),
    ...(window.NLAdminCheckout ? window.NLAdminCheckout.payload() : {}),
    fulfillment_type: "delivery",
    delivery_instructions: String(data.get("delivery_notes") || "").trim(),
    payment_method: data.get("payment_method") === "QRIS" ? "qris" : "bank_transfer",
    items,
    website: String(data.get("website") || "")
  };
  message.textContent = "";
  if (window.NLPayment) window.NLPayment.start(payload);
  else message.textContent = t("failed");
};

/** Sends the order (called by payment.js once the customer presses "Payment has been made"). */
async function sendOrder(payload) {
  const response = await fetch(ORDER_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY }, body: JSON.stringify(payload) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    const error = new Error(result.error || "Order submission failed");
    error.paymentReported = !!result.payment_reported;
    error.reason = result.reason || ""; error.detail = result.detail || "";
    if (result.reason === "stock") { try { await loadProducts(); } catch (e) { /* keep old list */ } } // show what is left
    throw error;
  }
  if (window.NLAddress) window.NLAddress.remember();
  cart = {};
  renderCart();
  return result;
}
window.NLCheckout = { send: sendOrder };

setLang("en");
loadStorefrontSettings();
loadProducts();
loadEditorialContent();
