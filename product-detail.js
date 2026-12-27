/* Naturalife Bali — product details pop-up.
   Hover a product card: it lifts and shows "View details". Click (or Enter) on a card opens a pop-up with the
   big photo, name, pack size, diet badges, price (promo price with the old price crossed out), the full
   description and an Add button. The "Add +" button on the card itself still adds straight to the cart. */
(() => {
  "use strict";
  const COPY = {
    en: { view: "View details", add: "Add to cart", out: "Out of stock", close: "Close", promoUntil: "Promo until {d}", inCart: "In cart: {n}", desc: "About this product", left: "Only {n} left" },
    id: { view: "Lihat detail", add: "Tambah ke keranjang", out: "Stok habis", close: "Tutup", promoUntil: "Promo sampai {d}", inCart: "Di keranjang: {n}", desc: "Tentang produk ini", left: "Tinggal {n} lagi" },
    ru: { view: "Подробнее", add: "В корзину", out: "Нет в наличии", close: "Закрыть", promoUntil: "Акция до {d}", inCart: "В корзине: {n}", desc: "О товаре", left: "Осталось {n}" }
  };
  const langSel = document.getElementById("language");
  const L = () => (langSel && COPY[langSel.value] ? langSel.value : "en");
  const tx = (k, v = {}) => String((COPY[L()] || COPY.en)[k] ?? COPY.en[k]).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = n => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(n) || 0);
  const list = () => (typeof products !== "undefined" && Array.isArray(products) ? products : []);
  const inCart = id => (typeof cart === "object" && cart ? cart[id] || 0 : 0);

  /** Description → paragraphs and bullet lists ("• a • b" becomes a list). */
  function descHtml(text) {
    const t = String(text || "").trim();
    if (!t) return "";
    return t.split(/\n{2,}/).map(block => {
      const parts = block.split(/\s*[•·▪●]\s+/).map(x => x.trim()).filter(Boolean);
      if (parts.length > 2) {
        const head = /[•·▪●]/.test(block.trim()[0]) ? "" : parts.shift();
        return (head ? "<p>" + esc(head) + "</p>" : "") + "<ul>" + parts.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
      }
      return "<p>" + esc(block).replace(/\n/g, "<br>") + "</p>";
    }).join("");
  }

  const dlg = document.createElement("dialog");
  dlg.className = "pd-dialog";
  dlg.setAttribute("aria-labelledby", "pd-title");
  document.body.appendChild(dlg);
  let currentId = "";

  function render() {
    const p = list().find(x => String(x.id) === String(currentId));
    if (!p) return;
    const N = window.NLLabels;
    const pack = N ? N.packSize(p) : p.weight || "";
    const B = window.NLB2B && window.NLB2B.active() && (!window.NLB2B.has || window.NLB2B.has(p)) ? window.NLB2B : null; // B2B view only for products with B2B prices
    const promo = !B && p.promo && p.original_price > p.price ? p.promo : null; // no promo for B2B
    const stock = Number(p.stock_quantity) || 0, out = stock <= 0, n = inCart(p.id);
    const until = promo && promo.until ? new Date(promo.until + "T12:00:00+08:00").toLocaleDateString(L() === "id" ? "id-ID" : L() === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long" }) : "";
    dlg.innerHTML =
      '<button type="button" class="pd-close" data-pd-close aria-label="' + esc(tx("close")) + '">×</button>' +
      '<div class="pd-body"><div class="pd-photo">' + (p.image_url ? '<img src="' + esc(p.image_url) + '" alt="' + esc(p.name) + '">' : '<span class="pd-initials">' + esc(p.name.slice(0, 2).toUpperCase()) + "</span>") +
      (promo && promo.badge ? '<span class="promo-badge">PROMO</span>' : "") + "</div>" +
      '<div class="pd-info"><span class="product-category">' + esc(p.category || "Other") + '</span><h2 id="pd-title">' + esc(p.name) + "</h2>" +
      (pack ? '<p class="product-pack">' + esc(pack) + "</p>" : "") + (N ? N.badges(p, L(), 11) : "") + (N && N.instantNote ? N.instantNote(p, L(), true) : "") +
      (B ? '<p class="pd-price b2b"><strong>' + rp(B.unit(p, Math.max(1, n))) + "</strong> <small>/ pack · B2B</small></p>" + B.tiersTable(p)
        : '<p class="pd-price' + (promo ? " promo" : "") + '">' + (promo ? "<s>" + rp(p.original_price) + "</s> " : "") + "<strong>" + rp(p.price) + "</strong></p>") +
      (until ? '<p class="pd-until">' + esc(tx("promoUntil", { d: until })) + "</p>" : "") +
      (p.short_description ? '<div class="pd-desc"><h3>' + esc(tx("desc")) + "</h3>" + descHtml(p.short_description) + "</div>" : "") +
      '<div class="pd-actions">' + (!out && stock <= 5 ? '<span class="pd-left">' + esc(tx("left", { n: stock })) + "</span>" : "") +
      (n ? '<span class="pd-incart">' + esc(tx("inCart", { n })) + "</span>" : "") +
      '<button type="button" class="primary-button pd-add" data-add="' + esc(p.id) + '"' + (out || n >= stock ? " disabled" : "") + ">" + esc(out ? tx("out") : tx("add") + " +") + "</button></div></div></div>";
  }
  function open(id) {
    currentId = id;
    render();
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }

  // Click / Enter on a card (but not on its Add button) opens the pop-up.
  document.addEventListener("click", e => {
    const card = e.target.closest(".product-card[data-product]");
    if (card && !e.target.closest("[data-add], button, a")) open(card.dataset.product);
    if (e.target.closest("[data-pd-close]")) dlg.close();
    if (e.target.closest(".pd-add")) setTimeout(render, 0); // refresh "In cart: n" after app.js added it
  });
  document.addEventListener("keydown", e => {
    const card = e.target.closest && e.target.closest(".product-card[data-product]");
    if (card && (e.key === "Enter" || e.key === " ") && e.target === card) { e.preventDefault(); open(card.dataset.product); }
  });
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }); // click outside the box
  if (langSel) langSel.addEventListener("change", () => { if (dlg.open) render(); });

  window.NLDetail = { open, text: k => tx(k) };
})();
