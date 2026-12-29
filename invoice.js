/* Naturalife Bali — online invoice: loads the order with its private link (order number + token), shows payment details,
   lets the customer report payment, print, or download a PDF. */
(() => {
  "use strict";
  const P = window.NLPay;
  const params = new URLSearchParams(location.search);
  const orderNumber = params.get("o") || "", token = params.get("t") || "";
  const L = ["en", "id", "ru"].includes(params.get("lang")) ? params.get("lang") : "id";
  const root = document.getElementById("invoice");
  document.documentElement.lang = L;

  const TXT = {
    en: { b2b: "Business (B2B) price", promo: "Promo", promoSaved: "Promo prices applied — you saved {amt}", pickup: "Self pickup", free: "Free", pickupAt: "Pickup at: Naturalife Bali, inside BakeHouse Cafe / Pizza & Dumpling Cafe, Jl. Tirta Nadi II No.15, Sanur", discount: "Voucher discount", memberDiscount: "Member discount", memberShip: "Member shipping discount", memberShipLater: "A Rp {amt} member shipping discount comes off the delivery fee once it is confirmed.", giftTitle: "A gift for your next order", giftText: "{p}% off your next purchase with this code — for members (sign up free at naturalifebali.com). Single use, no expiry.", giftInactive: "Active once this order’s payment is verified.", copyCode: "Copy code", copied: "Copied", thanksTitle: "Thank you, {name}!", thanksText: "Your support means a lot to our small team in Bali. We hope you enjoy every bite — we can’t wait to prepare your next order.", contact: "naturalifebali.com · WhatsApp +62 899-7899-187", viewPin: "View pin on map", invoice: "Invoice", date: "Date", from: "From", billTo: "Bill to", shipVia: "Shipping", product: "Product", qty: "Qty", price: "Price", amount: "Amount", subtotal: "Subtotal", shipping: "Shipping", total: "Total", totalSoFar: "Total so far", feePending: "to be confirmed", notes: "Notes", payHow: "How to pay", status: { unpaid: "Unpaid", pending: "Payment being verified", paid: "PAID ✓", failed: "Payment failed", refunded: "Refunded" }, loading: "Loading invoice…", notFound: "Invoice not found", notFoundText: "This invoice link is not valid. Please use the link from your order confirmation, or message us on WhatsApp.", error: "The invoice could not be loaded. Please check your connection and try again.", print: "Print", pdf: "Download PDF", making: "Preparing PDF…", thanks: "Thank you for shopping with Naturalife Bali.", back: "← Naturalife Bali" },
    id: { b2b: "Harga bisnis (B2B)", promo: "Promo", promoSaved: "Harga promo diterapkan — Anda hemat {amt}", pickup: "Ambil sendiri", free: "Gratis", pickupAt: "Diambil di: Naturalife Bali, di dalam BakeHouse Cafe / Pizza & Dumpling Cafe, Jl. Tirta Nadi II No.15, Sanur", discount: "Diskon voucher", memberDiscount: "Diskon member", memberShip: "Potongan ongkir member", memberShipLater: "Potongan ongkir member Rp {amt} dipotong dari ongkir setelah dikonfirmasi.", giftTitle: "Hadiah untuk pembelian berikutnya", giftText: "Diskon {p}% untuk pembelian berikutnya dengan kode ini — khusus member (daftar gratis di naturalifebali.com). Sekali pakai, tanpa batas waktu.", giftInactive: "Aktif setelah pembayaran pesanan ini terverifikasi.", copyCode: "Salin kode", copied: "Tersalin", thanksTitle: "Terima kasih, {name}!", thanksText: "Dukungan Anda sangat berarti bagi tim kecil kami di Bali. Semoga Anda menikmati setiap gigitannya — kami tak sabar menyiapkan pesanan Anda berikutnya.", contact: "naturalifebali.com · WhatsApp +62 899-7899-187", viewPin: "Lihat titik di peta", invoice: "Invoice", date: "Tanggal", from: "Dari", billTo: "Ditagihkan kepada", shipVia: "Pengiriman", product: "Produk", qty: "Jml", price: "Harga", amount: "Total", subtotal: "Subtotal", shipping: "Ongkos kirim", total: "Total", totalSoFar: "Total sementara", feePending: "menunggu konfirmasi", notes: "Catatan", payHow: "Cara pembayaran", status: { unpaid: "Belum dibayar", pending: "Pembayaran sedang diverifikasi", paid: "PAID ✓ (Lunas)", failed: "Pembayaran gagal", refunded: "Dikembalikan" }, loading: "Memuat invoice…", notFound: "Invoice tidak ditemukan", notFoundText: "Link invoice ini tidak valid. Gunakan link dari konfirmasi pesanan Anda, atau hubungi kami lewat WhatsApp.", error: "Invoice gagal dimuat. Periksa koneksi internet lalu coba lagi.", print: "Cetak", pdf: "Unduh PDF", making: "Menyiapkan PDF…", thanks: "Terima kasih telah berbelanja di Naturalife Bali.", back: "← Naturalife Bali" },
    ru: { b2b: "Цена для бизнеса (B2B)", promo: "Акция", promoSaved: "Цены по акции — вы сэкономили {amt}", pickup: "Самовывоз", free: "Бесплатно", pickupAt: "Самовывоз: Naturalife Bali, внутри BakeHouse Cafe / Pizza & Dumpling Cafe, Jl. Tirta Nadi II No.15, Sanur", discount: "Скидка по промокоду", memberDiscount: "Скидка участника", memberShip: "Скидка участника на доставку", memberShipLater: "Скидка участника Rp {amt} будет вычтена из стоимости доставки после её подтверждения.", giftTitle: "Подарок к следующему заказу", giftText: "Скидка {p}% на следующую покупку по этому промокоду — для участников (регистрация бесплатно на naturalifebali.com). Одноразовый, без срока действия.", giftInactive: "Активируется после подтверждения оплаты этого заказа.", copyCode: "Скопировать", copied: "Скопировано", thanksTitle: "Спасибо, {name}!", thanksText: "Ваша поддержка очень важна для нашей небольшой команды на Бали. Приятного аппетита — будем рады вашему следующему заказу.", contact: "naturalifebali.com · WhatsApp +62 899-7899-187", viewPin: "Точка на карте", invoice: "Счёт", date: "Дата", from: "Продавец", billTo: "Покупатель", shipVia: "Доставка", product: "Товар", qty: "Кол-во", price: "Цена", amount: "Сумма", subtotal: "Сумма товаров", shipping: "Доставка", total: "Итого", totalSoFar: "Предварительно", feePending: "уточняется", notes: "Примечание", payHow: "Как оплатить", status: { unpaid: "Не оплачен", pending: "Оплата проверяется", paid: "PAID ✓ (Оплачен)", failed: "Ошибка оплаты", refunded: "Возврат" }, loading: "Загрузка счёта…", notFound: "Счёт не найден", notFoundText: "Ссылка недействительна. Используйте ссылку из подтверждения заказа или напишите нам в WhatsApp.", error: "Не удалось загрузить счёт. Проверьте подключение и попробуйте снова.", print: "Печать", pdf: "Скачать PDF", making: "Подготовка PDF…", thanks: "Спасибо за покупку в Naturalife Bali.", back: "← Naturalife Bali" }
  }[L];
  const COURIER = { jne_regular: "JNE", jne_trucking: "JNE Trucking (JTR)", gosend: "GoSend", grabexpress: "GrabExpress" };
  const esc = P.esc, money = P.money;
  document.getElementById("loading-text").textContent = TXT.loading;

  const invNo = n => "NLB-" + String(n).padStart(5, "0");
  const fmtDate = iso => { try { return new Date(iso).toLocaleDateString(L === "en" ? "en-GB" : L === "ru" ? "ru-RU" : "id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Makassar" }); } catch (e) { return ""; } };

  function splitNotes(text) {
    const lines = String(text || "").split("\n");
    const tag = lines[0] && /^\[Ongkir (.+?):/.exec(lines[0]);
    const rest = (tag ? lines.slice(1) : lines);
    const pinLine = rest.find(l => /^\[Pin lokasi: https:\/\/maps\.google\.com\/\?q=[-0-9.,]+\]$/.test(l.trim()));
    const pin = pinLine ? pinLine.trim().slice(13, -1) : "";
    const system = l => l === pinLine || /^\[(Voucher [A-Z0-9-]+: -Rp [\d.]+|Ongkir .+|Member: .+|Member discount \d+%: -Rp [\d.]+|Member shipping discount: -Rp [\d.]+|Self pickup: .+|Pin lokasi: .+|Pickup time: \d\d:\d\d( tomorrow)?|Promo: -Rp [\d.]+|B2B: .+|Instant only: .+|Pickup: immediately|Admin order: .+|AWB: .+|Label to: .+)\]$/.test(l.trim());
    return { service: tag ? tag[1] : "", pin, notes: rest.filter(l => !system(l)).join("\n").trim() };
  }

  /** Self pickup ticket (pickup-ticket.js) from the saved order. */
  /** Promo: a minus line when the item rows still show normal prices, otherwise a "you saved" note. */
  function promoRow(o) {
    const saving = Number(o.promo_saving) || 0;
    if (!saving) return "";
    const itemsSum = (o.items || []).reduce((s, i) => s + (Number(i.line_total) || 0), 0);
    return itemsSum > Number(o.subtotal) + 1
      ? '<div class="disc"><span>🏷 ' + esc(TXT.promo) + "</span><span>−" + esc(money(saving)) + "</span></div>"
      : '<div class="promo-saved"><span>🏷 ' + esc(TXT.promoSaved.replace("{amt}", money(saving))) + "</span></div>";
  }
  function ticketData(o, total) {
    return { order_number: o.order_number, name: o.customer_name, items: (o.items || []).map(i => ({ name: i.name, qty: i.qty, line_total: i.line_total })),
      subtotal: o.subtotal, discount: Number(o.discount) || 0, percent: o.discount_percent || 0, total, pickup_time: o.pickup_time || "ASAP", paid: o.payment_status === "paid" };
  }
  function render(o) {
    // Item rows still at the normal price (B2B prices are in the subtotal): make the invoice add up.
    let adjustRow = "";
    const itemsSum = (o.items || []).reduce((s, i) => s + (Number(i.line_total) || 0), 0), sub = Number(o.subtotal) || 0;
    if (!Number(o.promo_saving) && (o.items || []).length && sub && Math.abs(itemsSum - sub) > 1) {
      if (o.items.length === 1) o.items = [{ ...o.items[0], line_total: sub, unit_price: Math.round(sub / (Number(o.items[0].qty) || 1)) }];
      else adjustRow = '<div class="disc"><span>' + esc(TXT.b2b) + "</span><span>" + (itemsSum > sub ? "−" : "") + esc(money(Math.abs(itemsSum - sub))) + "</span></div>";
    }
    const status = TXT.status[o.payment_status] ? o.payment_status : "unpaid";
    const feeKnown = o.delivery_fee > 0 || !!o.pickup;
    const discount = Number(o.discount) || 0;
    const shipDisc = Number(o.shipping_discount) || 0; // member: up to Rp 2.000 off the delivery fee
    const shipDiscNow = feeKnown ? Math.min(shipDisc, o.delivery_fee) : 0;
    const total = o.subtotal - discount + (feeKnown ? o.delivery_fee - shipDiscNow : 0);
    const { service, notes, pin } = splitNotes(o.delivery_instructions);
    const firstName = String(o.customer_name || "").trim().split(/\s+/)[0] || "";
    const courier = o.pickup ? TXT.pickup + (o.pickup_time ? " · " + (window.NLTicket ? NLTicket.when(o.pickup_time, L) : o.pickup_time) : "") : service || COURIER[o.preferred_courier] || o.preferred_courier || "—";
    document.title = TXT.invoice + " " + invNo(o.order_number) + " · Naturalife Bali";
    root.innerHTML =
      '<article class="sheet" id="sheet">' +
      '<header class="top"><div class="brand"><img src="logo.png" alt="Naturalife Bali" crossorigin="anonymous"><p>Naturalife Bali<br>Jl. Tirta Nadi II No.15, Sanur, Denpasar, Bali</p></div>' +
      '<div class="title"><h1>' + esc(TXT.invoice) + "</h1><p>" + esc(invNo(o.order_number)) + "</p><p>" + esc(TXT.date) + ": " + esc(fmtDate(o.created_at)) + "</p>" +
      '<span class="badge ' + status + '">' + esc(TXT.status[status]) + "</span></div></header>" +
      '<section class="parties"><div><h2>' + esc(TXT.billTo) + "</h2><p><strong>" + esc(o.customer_name) + "</strong>" + (/^(-|Not provided|0+)$/.test(String(o.phone || "").trim()) ? "" : "<br>" + esc(o.phone)) + "<br>" + esc([o.address, o.city, o.postal_code].filter(Boolean).join(", ")) + "</p></div>" +
      "<div><h2>" + esc(TXT.shipVia) + "</h2><p>" + esc(courier) + "</p>" + (pin ? '<a class="pin-link no-pdf" href="' + esc(pin) + '" target="_blank" rel="noopener">' + esc(TXT.viewPin) + " ↗</a>" : "") + "</div></section>" +
      "<table><thead><tr><th>" + esc(TXT.product) + '</th><th class="n">' + esc(TXT.qty) + '</th><th class="n">' + esc(TXT.price) + '</th><th class="n">' + esc(TXT.amount) + "</th></tr></thead><tbody>" +
      o.items.map(i => "<tr><td>" + esc(i.name) + '</td><td class="n">' + i.qty + '</td><td class="n">' + esc(money(i.unit_price)) + '</td><td class="n">' + esc(money(i.line_total)) + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="totals">' + promoRow(o) + adjustRow + "<div><span>" + esc(TXT.subtotal) + "</span><span>" + esc(money(o.subtotal)) + "</span></div>" +
      (discount ? '<div class="disc"><span>' + (o.discount_percent ? esc(TXT.memberDiscount) + " (" + o.discount_percent + "%)" : esc(TXT.discount) + (o.voucher_used ? " (" + esc(o.voucher_used) + ")" : "")) + "</span><span>−" + esc(money(discount)) + "</span></div>" : "") +
      "<div><span>" + esc(o.pickup ? TXT.pickup : TXT.shipping) + "</span><span>" + (o.pickup ? esc(TXT.free) : feeKnown ? esc(money(o.delivery_fee)) : esc(TXT.feePending)) + "</span></div>" +
      (shipDiscNow ? '<div class="disc"><span>' + esc(TXT.memberShip) + "</span><span>−" + esc(money(shipDiscNow)) + "</span></div>" : "") +
      '<div class="grand"><span>' + esc(TXT.total) + "</span><span>" + esc(money(total)) + "</span></div></div>" +
      (o.pickup ? '<p class="pay-note">🏬 ' + esc(TXT.pickupAt) + (window.NLTicket && o.pickup_time ? "<br>⏰ " + esc(NLTicket.text(L, "pickup") + ": " + NLTicket.when(o.pickup_time, L)) : "") + "</p>" : "") +
      (shipDisc && !feeKnown ? '<p class="pay-note">' + esc(TXT.memberShipLater.replace("{amt}", shipDisc.toLocaleString("id-ID"))) + "</p>" : "") +
      (notes ? '<div class="notes"><strong>' + esc(TXT.notes) + ":</strong> " + esc(notes) + "</div>" : "") +
      '<section class="thanks"><h2>' + esc(TXT.thanksTitle.replace("{name}", firstName)) + "</h2><p>" + esc(TXT.thanksText) + "</p>" +
      "</section>" +
      (status === "paid" ? "" :
        '<section class="pay no-pdf"><h2>' + esc(TXT.payHow) + "</h2>" + P.methodsHtml(L, o.payment_method === "bank_transfer" ? "bank_transfer" : "qris", total) +
        (feeKnown ? "" : '<p class="pay-note warn">' + esc(P.t(L, "feePendingNote")) + "</p>") + '<div class="pay-paid"></div></section>') +
      '<p class="foot">' + esc(TXT.contact) + "</p></article>" +
      (o.pickup && window.NLTicket ? '<div class="no-pdf tk-invoice">' + NLTicket.block(ticketData(o, total), L) + "</div>" : "");
    if (o.pickup && window.NLTicket) NLTicket.bind(root, ticketData(o, total), L);

    let method = o.payment_method === "bank_transfer" ? "bank_transfer" : "qris";
    P.bindCopy(root);
    P.bindTabs(root, m => { method = m; });
    const paid = root.querySelector(".pay-paid");
    if (paid) P.paidBlock(paid, { lang: L, orderNumber: o.order_number, token, getMethod: () => method, status, onDone: () => setTimeout(load, 600) });
    const tb = document.getElementById("toolbar");
    tb.hidden = false;
    tb.querySelector("a").textContent = TXT.back;
    document.getElementById("print-btn").textContent = TXT.print;
    document.getElementById("pdf-btn").textContent = TXT.pdf;
  }

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  async function downloadPdf() {
    const btn = document.getElementById("pdf-btn"), sheet = document.getElementById("sheet");
    if (!sheet) return;
    btn.disabled = true; btn.textContent = TXT.making;
    try {
      if (!window.html2canvas) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
      if (!window.jspdf) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
      document.body.classList.add("pdf-mode");
      const canvas = await window.html2canvas(sheet, { scale: 2, backgroundColor: "#ffffff", useCORS: true, windowWidth: 820 });
      document.body.classList.remove("pdf-mode");
      const pdf = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
      const pw = 210, ph = 297, margin = 12;
      let w = pw - margin * 2, h = canvas.height * w / canvas.width;
      if (h > ph - margin * 2) { h = ph - margin * 2; w = canvas.width * h / canvas.height; }
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", (pw - w) / 2, margin, w, h);
      pdf.save("Invoice-" + invNo(orderNumber) + ".pdf");
    } catch (e) {
      console.error("PDF failed", e);
      document.body.classList.remove("pdf-mode");
      window.print();
    } finally { btn.disabled = false; btn.textContent = TXT.pdf; }
  }

  let lastStatus = "", pollTimer = 0, polls = 0;
  async function load() {
    try {
      const r = await P.api({ action: "invoice", order_number: orderNumber, token });
      if (!lastStatus || r.order.payment_status !== lastStatus || !root.querySelector(".sheet")) render(r.order);
      lastStatus = r.order.payment_status;
      // While admin is checking the payment, look again every 15 s so "PAID" appears by itself.
      clearTimeout(pollTimer);
      if (lastStatus === "pending" && polls++ < 80) pollTimer = setTimeout(load, 15000);
    } catch (e) {
      const notFound = /Invalid|not found/i.test(e.message || "");
      root.innerHTML = '<div class="state"><h1>' + esc(notFound ? TXT.notFound : TXT.invoice) + "</h1><p>" + esc(notFound ? TXT.notFoundText : TXT.error) + "</p></div>";
    }
  }

  document.getElementById("print-btn").onclick = () => window.print();
  document.getElementById("pdf-btn").onclick = downloadPdf;
  if (!/^\d+$/.test(orderNumber) || !/^[0-9a-f]{24}$/.test(token)) {
    root.innerHTML = '<div class="state"><h1>' + esc(TXT.notFound) + "</h1><p>" + esc(TXT.notFoundText) + "</p></div>";
  } else load();
})();
