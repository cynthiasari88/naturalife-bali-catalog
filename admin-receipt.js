/* Naturalife Bali admin — printable receipt for paid orders (Orders → order details).
   Drawn as an image sized for receipt printers (58 mm or 80 mm), so it can be printed, saved,
   or shared from a phone to a Bluetooth printer app (RawBT, the printer's own app, …). */
(() => {
  "use strict";
  const content = document.getElementById("order-detail-content");
  if (!content) return;

  const fmt = n => Math.round(Number(n) || 0).toLocaleString("id-ID");
  const rp = n => (Number(n) < 0 ? "-Rp " : "Rp ") + fmt(Math.abs(Number(n) || 0));
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const idr = n => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(n) || 0); // same as the order table
  const invNo = n => "NLB-" + String(n).padStart(5, "0");
  const PAPER = { 58: { dots: 384 }, 80: { dots: 576 } }; // printable width of the printer head (203 dpi)
  const SCALE = 2; // sharper image on phones; printer apps scale it to the paper
  const FONT = '"Space Mono", "Courier New", ui-monospace, monospace';
  const store = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------- order → receipt data ---------- */
  function noteAmount(re, text) { const m = re.exec(text); return m ? Number(String(m[m.length - 1]).replace(/\./g, "")) || 0 : 0; }
  function receiptData(o, rows) {
    const notes = String(o.delivery_instructions || o.notes || "");
    let items = (rows || []).map(i => ({ name: String(i.product_name || "Item"), qty: Number(i.qty) || 0, total: Number(i.line_total) || (Number(i.unit_price) || 0) * (Number(i.qty) || 0) }));
    const sub = Number(o.subtotal) || items.reduce((s, i) => s + i.total, 0);
    const sum = items.reduce((s, i) => s + i.total, 0);
    let adjust = null;
    if (items.length && sum !== sub) { // item rows still at the normal price (B2B / promo prices are in the subtotal)
      if (items.length === 1) items[0].total = sub;
      else adjust = { label: /\[B2B: /.test(notes) ? "B2B price" : /\[Promo: /.test(notes) ? "Promo" : "Price adjustment", amount: sub - sum };
    }
    const pct = (/\[Member discount (\d+)%/.exec(notes) || [])[1];
    const memberDisc = noteAmount(/\[Member discount \d+%: -Rp ([\d.]+)\]/, notes);
    const voucher = /\[Voucher ([A-Z0-9-]+): -Rp ([\d.]+)\]/.exec(notes);
    const shipDisc = noteAmount(/\[Member shipping discount: -Rp ([\d.]+)\]/, notes);
    const pickup = /\[Self pickup/.test(notes);
    const shipName = (/\[Ongkir ([^:\]]+): Rp/.exec(notes) || [])[1] || "";
    const fee = Number(o.delivery_fee) || 0;
    const disc = memberDisc || (voucher ? Number(voucher[2].replace(/\./g, "")) : 0);
    const computed = sub - disc + (fee > 0 ? Math.max(0, fee - shipDisc) : 0);
    const when = new Date(o.created_at || Date.now());
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Makassar", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(when).map(p => [p.type, p.value]));
    const method = { qris: "QRIS", bank: "Bank transfer", bank_transfer: "Bank transfer", transfer: "Bank transfer", cash: "Cash" }[String(o.payment_method || "").toLowerCase()] || String(o.payment_method || "-");
    return {
      no: invNo(o.order_number), date: `${parts.day}/${parts.month}/${parts.year}; ${parts.hour}:${parts.minute}`,
      customer: String(o.customer_name || "").trim() || "customer", items, adjust,
      discount: disc ? { label: memberDisc ? "Discount" + (pct ? " " + pct + "%" : "") : "Voucher " + voucher[1], amount: disc } : null,
      delivery: pickup ? { label: "Self pickup", text: "FREE" } : { label: "Delivery" + (shipName ? " (" + shipName.replace(/^GrabExpress/, "Grab") + ")" : ""), amount: fee },
      shipDisc: !pickup && fee > 0 && shipDisc ? shipDisc : 0,
      total: Number(o.total) || computed, method, status: String(o.payment_status || "").toUpperCase()
    };
  }

  /* ---------- drawing ---------- */
  let fontsReady = null, logoImg = null;
  function prepare() {
    if (!fontsReady) {
      fontsReady = Promise.all([document.fonts.load("20px 'Space Mono'"), document.fonts.load("bold 20px 'Space Mono'")]).catch(() => {});
      logoImg = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "logo.png"; });
    }
    return Promise.all([fontsReady, logoImg]).then(([, img]) => img);
  }
  function wrap(ctx, text, width) {
    const out = [];
    String(text).split("\n").forEach(par => {
      let line = "";
      par.split(/\s+/).forEach(w => {
        const test = line ? line + " " + w : w;
        if (ctx.measureText(test).width <= width || !line) line = test; else { out.push(line); line = w; }
        while (ctx.measureText(line).width > width && line.length > 1) { // one very long word
          let cut = line.length - 1; while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > width) cut--;
          out.push(line.slice(0, cut)); line = line.slice(cut);
        }
      });
      out.push(line);
    });
    return out;
  }
  /** Draws the receipt (each line remembers its own height position). */
  async function render(d, paper, cashier) {
    const logo = await prepare();
    const W = PAPER[paper].dots, size = paper === 58 ? 20 : 26, small = Math.round(size * 0.8), big = Math.round(size * 1.15);
    const meas = document.createElement("canvas").getContext("2d");
    const font = (px, bold) => (bold ? "bold " : "") + px + "px " + FONT;
    const ops = []; let y = 4;
    const T = (t, x, px, bold, align) => { const yy = y; ops.push(g => { g.font = font(px, bold); g.textAlign = align || "left"; g.fillText(t, x, yy); }); };
    const nl = px => { y += Math.round(px * 1.45); };
    const wrapAt = (t, px, width, bold) => { meas.font = font(px, bold); return wrap(meas, t, width); };
    if (logo) { const lw = Math.round(W * 0.48), lh = Math.round(lw * logo.height / logo.width), yy = y; ops.push(g => g.drawImage(logo, (W - lw) / 2, yy, lw, lh)); y += lh + Math.round(size * 0.6); }
    const kv = (k, v) => { nl(size); T(k.padEnd(11, "\u00a0") + ":\u00a0" + v, 0, size); };
    kv("Invoice No.", d.no); if (cashier) kv("Cashier", cashier); kv("Date/Time", d.date);
    y += size;
    wrapAt("Hello " + d.customer + ",\nhere is the detail of your order:", size, W).forEach(s => { nl(size); T(s, 0, size); });
    y += size;
    const qtyX = Math.round(W * 0.64), nameW = Math.round(W * 0.5);
    nl(size); T("ITEMS", 0, size, true); T("QTY", qtyX, size, true, "right"); T("PRICE", W, size, true, "right");
    d.items.forEach(it => wrapAt(it.name, size, nameW).forEach((n, i) => { nl(size); T(n, 0, size); if (!i) { T(String(it.qty), qtyX, size, false, "right"); T(fmt(it.total), W, size, false, "right"); } }));
    y += Math.round(size * 0.7);
    const row = (l, r) => { nl(small); T(l, 0, small); T(r, W, small, false, "right"); };
    if (d.adjust) row(d.adjust.label, (d.adjust.amount < 0 ? "-Rp " : "Rp ") + fmt(Math.abs(d.adjust.amount)));
    if (d.discount) row(d.discount.label, "-Rp " + fmt(d.discount.amount));
    row(d.delivery.label, d.delivery.text || "Rp " + fmt(d.delivery.amount));
    if (d.shipDisc) row("Delivery discount", "-Rp " + fmt(d.shipDisc));
    nl(big);
    const totalTxt = "Rp " + fmt(d.total);
    meas.font = font(big, true);
    const room = W - meas.measureText("TOTAL").width - meas.measureText(totalTxt).width;
    T("TOTAL" + ".".repeat(Math.max(2, Math.floor(room / meas.measureText(".").width) - 1)), 0, big, true); T(totalTxt, W, big, true, "right");
    y += size;
    wrapAt("Payment by " + d.method, size, W).forEach(s => { nl(size); T(s, 0, size); });
    nl(size); T("Payment Status ", 0, size); meas.font = font(size); const sx = meas.measureText("Payment Status ").width; T(d.status || "-", sx, size, true);
    y += size;
    wrapAt("Thank you so much for your order, " + d.customer.split(" ")[0] + "! We hope you enjoy every bite. See you again soon at Naturalife Bali.", size, W).forEach(s => { nl(size); T(s, 0, size); });
    y += Math.round(size * 0.8);
    ["naturalifebali.com", "WhatsApp +62 899-7899-187"].forEach(s => { nl(small); T(s, W / 2, small, false, "center"); });
    y += Math.round(size * 1.8); // paper feed before tearing
    const c = document.createElement("canvas");
    c.width = W * SCALE; c.height = Math.ceil(y * SCALE);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.scale(SCALE, SCALE); g.fillStyle = "#000"; g.textBaseline = "alphabetic";
    ops.forEach(op => op(g));
    return c;
  }

  /* ---------- panel in the order dialog ---------- */
  let current = null; // { order, rows, url, blob, name }
  const panel = document.createElement("section");
  panel.className = "receipt-panel";
  function paperSel() { return Number(store.get("nl-receipt-paper", "58")) === 80 ? 80 : 58; }
  const canShareFiles = () => !!(navigator.canShare && window.File && navigator.canShare({ files: [new File([new Blob(["x"])], "x.png", { type: "image/png" })] }));
  async function refresh() {
    if (!current) return;
    const o = current.order, paid = String(o.payment_status) === "paid";
    if (!paid) {
      panel.innerHTML = '<h3>🧾 Printable receipt</h3><p class="receipt-note">The receipt appears here once the payment is verified (<b>Payment status: paid</b>). If you changed it just now, click <b>Save order update</b> and open the order again.</p>';
      return;
    }
    const cashier = store.get("nl-receipt-cashier", "TIA");
    const canShare = canShareFiles();
    panel.innerHTML = '<div class="receipt-side"><h3>🧾 Printable receipt <small>paid ✓</small></h3>' +
      '<div class="receipt-controls"><label>Paper<select data-r-paper><option value="58"' + (paperSel() === 58 ? " selected" : "") + '>58 mm</option><option value="80"' + (paperSel() === 80 ? " selected" : "") + '>80 mm</option></select></label>' +
      '<label>Cashier<input data-r-cashier maxlength="20" value="' + esc(cashier) + '"></label></div>' +
      '<div class="receipt-actions">' + (onComputer ? '<button type="button" class="btn primary" data-r-direct>🧾 Print to shop printer</button>' : "") + '<button type="button" class="btn ' + (onComputer ? "light" : "primary") + '" data-r-print>🖨 Print…</button><button type="button" class="btn light" data-r-download>⬇ Download image</button>' +
      (canShare ? '<button type="button" class="btn light" data-r-share>📤 Share to printer app</button>' : "") + "</div>" +
      '<p class="receipt-note" data-r-status role="status" hidden></p>' +
      '<p class="receipt-note">Bluetooth receipt printer on your phone: tap <b>' + (canShare ? "Share to printer app" : "Download image") + '</b> and choose the printer\'s app (for example RawBT on Android, or your printer\'s own app on iPhone). On the shop Mac, use <b>Print to shop printer</b>.</p></div>' +
      '<div class="receipt-preview" data-r-preview><p class="receipt-note">Preparing receipt…</p></div>';
    await build();
  }
  async function build() {
    if (!current) return;
    const cashier = (panel.querySelector("[data-r-cashier]") || {}).value ?? store.get("nl-receipt-cashier", "TIA");
    const c = await render(receiptData(current.order, current.rows), paperSel(), String(cashier).trim());
    const blob = await new Promise(res => c.toBlob(res, "image/png"));
    if (current.url) URL.revokeObjectURL(current.url);
    current.blob = blob; current.url = URL.createObjectURL(blob); current.name = "Receipt-" + invNo(current.order.order_number) + ".png";
    const pv = panel.querySelector("[data-r-preview]");
    if (pv) pv.innerHTML = '<img alt="Receipt preview" src="' + current.url + '">';
  }
  function print(url, name) {
    const mm = paperSel(), old = document.getElementById("receipt-print-frame");
    if (old) old.remove();
    const f = document.createElement("iframe");
    f.id = "receipt-print-frame"; f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(f);
    const w = mm === 58 ? 48 : 72; // printable width
    f.contentDocument.open();
    f.contentDocument.write('<!doctype html><html><head><title>' + esc(name.replace(/\.png$/, "")) + '</title><style>@page{size:' + mm + 'mm auto;margin:0}html,body{margin:0;padding:0;background:#fff}img{display:block;width:' + w + 'mm;margin:0 auto}</style></head><body><img src="' + url + '"></body></html>');
    f.contentDocument.close();
    const img = f.contentDocument.querySelector("img");
    const go = () => { f.contentWindow.focus(); f.contentWindow.print(); };
    if (img.complete) setTimeout(go, 50); else img.onload = go;
  }
  /* ---------- shop receipt printer (80 mm), through the print helper on the shop Mac ---------- */
  const HELPER = "http://127.0.0.1:9123";
  const isSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
  const onComputer = !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
  /** Receipt canvas → 576 dots per line, 1 bit per dot, blank rows at the end removed. */
  function toRaster(canvas, full) { // full: already drawn for the whole paper width (barcodes must not be resized)
    const W = PAPER[80].dots, inner = full ? W : W - 16, h = Math.round(canvas.height * inner / canvas.width);
    const c = document.createElement("canvas"); c.width = W; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, h);
    g.imageSmoothingQuality = "high"; g.drawImage(canvas, (W - inner) / 2, 0, inner, h);
    const px = g.getImageData(0, 0, W, h).data, out = new Uint8Array(W / 8 * h);
    let last = -1;
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < W; x++, p += 4) {
      if (px[p] * 0.299 + px[p + 1] * 0.587 + px[p + 2] * 0.114 < 150) { out[y * W / 8 + (x >> 3)] |= 128 >> (x & 7); last = y; }
    }
    return out.slice(0, (last + 1) * W / 8);
  }
  /** Safari blocks https pages from calling the helper, so the helper's own small window prints the receipt. */
  function openPrintWindow() {
    const w = window.open(HELPER + "/window", "nl-print", "popup,width=380,height=170");
    if (!w) return null;
    let ready, done;
    const isReady = new Promise(r => { ready = r; }), isDone = new Promise(r => { done = r; });
    const listen = e => {
      if (e.source !== w || e.origin !== HELPER || !e.data) return;
      if (e.data.nlPrint === "ready") ready(true);
      if (e.data.nlPrint === "done") done(e.data);
    };
    window.addEventListener("message", listen);
    return {
      async send(raster) {
        try {
          if (!await Promise.race([isReady, new Promise(r => setTimeout(r, 8000, false))])) { w.close(); return { ok: false, error: "The print helper on this Mac did not answer. Restart the Mac and try again." }; }
          w.postMessage(raster.buffer, HELPER);
          return await Promise.race([isDone, new Promise(r => setTimeout(r, 60000, { ok: false, error: "No answer from the printer. Check the paper before printing again." }))]);
        } finally { window.removeEventListener("message", listen); }
      },
      close: () => w.close()
    };
  }
  async function printDirect(btn, say, makeCanvas, full) {
    if (btn.disabled) return;
    btn.disabled = true; say("Printing…");
    let win = null;
    try {
      if (isSafari && !(win = openPrintWindow())) { say("Safari blocked the print window. Allow pop-ups for this website (Safari → Settings → Websites → Pop-up Windows), then try again."); return; } // must open right at the click
      const raster = toRaster(await makeCanvas(), full);
      if (win) { const res = await win.send(raster); say(res.ok ? "Sent to the printer ✓" : res.error); return; }
      let r;
      try { r = await fetch(HELPER + "/print", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: raster }); }
      catch (e) { say("The print helper can't be reached. Use the shop Mac, and if the browser asks to access this device or local network, choose Allow."); return; }
      const res = await r.json().catch(() => ({}));
      say(r.ok ? "Sent to the printer ✓" : res.error || "The receipt could not be printed.");
    } catch (e) { if (win) win.close(); say("The receipt could not be prepared: " + e.message); }
    finally { setTimeout(() => { btn.disabled = false; }, 3000); } // no accidental second copy
  }
  function download(url, name) {
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  async function share(blob, name) {
    const file = new File([blob], name, { type: "image/png" });
    try { await navigator.share({ files: [file], title: name }); }
    catch (e) { if (e && e.name !== "AbortError") { const u = URL.createObjectURL(blob); download(u, name); setTimeout(() => URL.revokeObjectURL(u), 60000); } }
  }
  panel.addEventListener("click", e => {
    const direct = e.target.closest("[data-r-direct]"), status = panel.querySelector("[data-r-status]");
    if (direct && current) printDirect(direct, t => { status.hidden = false; status.textContent = t; }, () => render(receiptData(current.order, current.rows), 80, panel.querySelector("[data-r-cashier]").value.trim()));
    if (!current || !current.url) return;
    if (e.target.closest("[data-r-print]")) print(current.url, current.name);
    if (e.target.closest("[data-r-download]")) download(current.url, current.name);
    if (e.target.closest("[data-r-share]")) share(current.blob, current.name);
  });
  let t = 0;
  panel.addEventListener("input", e => {
    if (e.target.matches("[data-r-cashier]")) { store.set("nl-receipt-cashier", e.target.value.trim()); clearTimeout(t); t = setTimeout(build, 300); }
  });
  panel.addEventListener("change", e => { if (e.target.matches("[data-r-paper]")) { store.set("nl-receipt-paper", e.target.value); build(); content.dispatchEvent(new CustomEvent("nl-paper")); } });

  /* Item rows that are still at the normal price (B2B / promo orders): make the order table add up. */
  function fixTable(o, rows) {
    const d = receiptData(o, rows), body = content.querySelector("tbody");
    if (!body) return;
    if (rows.length === 1 && d.items[0] && Number(rows[0].line_total) !== d.items[0].total) {
      const td = body.querySelectorAll("tr")[0].children, unit = d.items[0].total / (Number(rows[0].qty) || 1);
      const m = idr; if (td[2]) td[2].textContent = m(unit); if (td[3]) td[3].textContent = m(d.items[0].total);
    } else if (d.adjust) {
      body.insertAdjacentHTML("beforeend", '<tr class="receipt-adjust"><td colspan="3">' + esc(d.adjust.label) + " (item rows are at the normal price)</td><td>" + esc((d.adjust.amount < 0 ? "−" : "") + idr(Math.abs(d.adjust.amount))) + "</td></tr>");
    }
  }

  // Enter in a receipt or label field must not save and close the order.
  content.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".receipt-panel input")) { e.preventDefault(); e.target.blur(); } });
  let seq = 0;
  new MutationObserver(async () => {
    if (content.contains(panel) || !content.querySelector("table")) return;
    const o = typeof editingOrder !== "undefined" ? editingOrder : null; // set by admin.js when an order is opened
    if (!o) return;
    const id = ++seq;
    content.appendChild(panel);
    panel.innerHTML = "";
    content.dispatchEvent(new CustomEvent("nl-order-open", { detail: o })); // admin-shipping-label.js
    let rows = [];
    try { const { data } = await db.from("store_order_items").select("*").eq("order_id", o.id); rows = data || []; } catch (e) {}
    if (id !== seq) return;
    current = { order: o, rows };
    fixTable(o, rows);
    refresh();
  }).observe(content, { childList: true });

  window.NLReceipt = { receiptData, render, print, printDirect, download, share, canShare: canShareFiles, onComputer, paper: paperSel };
})();
