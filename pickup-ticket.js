/* Naturalife Bali — self pickup ticket: shown after a pickup order and on its invoice, and saved as an image
   the customer shows to the cashier / staff on duty.
   window.NLTicket.html(data, lang) → HTML preview · window.NLTicket.save(data, lang) → downloads a PNG.
   data = { order_number, name, items:[{name, qty, line_total}], subtotal, discount, percent, total, pickup_time: "ASAP" | "HH:MM" } */
(() => {
  "use strict";
  const PLACE = "BakeHouse Cafe / Pizza & Dumpling Cafe – Sanur";
  const ADDRESS = "Jl. Tirta Nadi II No.15, Sanur, Denpasar";
  const T = {
    en: { hello: "Hello {name},", show: "Please show this to the cashier / staff on duty.", details: "Here are your order details:", order: "Order:",
      member: "Member discount ({p}%)", delivery: "Delivery (self pickup)", total: "TOTAL", no: "Order No.", pickup: "Pickup", asap: "Immediately (as soon as it's ready)",
      at: "at {t}", tomorrow: "tomorrow", where: "Pick up at: {place}", thanks: "Thank you so much for shopping with Naturalife Bali! Enjoy your natural goodies — see you again soon. 🌿",
      save: "Save pickup ticket", saving: "Saving…", saved: "Saved ✓", title: "Your pickup ticket" },
    id: { hello: "Halo {name},", show: "Tunjukkan ini ke kasir / staf yang bertugas.", details: "Berikut detail pesanan Anda:", order: "Pesanan:",
      member: "Diskon member ({p}%)", delivery: "Pengiriman (ambil sendiri)", total: "TOTAL", no: "No. Pesanan", pickup: "Ambil", asap: "Segera (setelah pesanan siap)",
      at: "pukul {t}", tomorrow: "besok", where: "Ambil di: {place}", thanks: "Terima kasih banyak sudah berbelanja di Naturalife Bali! Selamat menikmati — sampai jumpa lagi. 🌿",
      save: "Simpan tiket pengambilan", saving: "Menyimpan…", saved: "Tersimpan ✓", title: "Tiket pengambilan Anda" },
    ru: { hello: "Здравствуйте, {name}!", show: "Покажите это кассиру / дежурному сотруднику.", details: "Детали вашего заказа:", order: "Заказ:",
      member: "Скидка участника ({p}%)", delivery: "Доставка (самовывоз)", total: "ИТОГО", no: "Заказ №", pickup: "Самовывоз", asap: "Сразу (как только будет готов)",
      at: "в {t}", tomorrow: "завтра", where: "Где забрать: {place}", thanks: "Большое спасибо за покупку в Naturalife Bali! Приятного аппетита — ждём вас снова. 🌿",
      save: "Сохранить талон", saving: "Сохраняем…", saved: "Сохранено ✓", title: "Ваш талон на самовывоз" }
  };
  const tr = (L, k, v = {}) => String((T[L] || T.en)[k] ?? T.en[k]).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
  const rp = n => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const when = (d, L) => {
    const m = /^(\d\d:\d\d)(\+1)?$/.exec(String(d.pickup_time || ""));
    return m ? tr(L, "at", { t: m[1] }) + (m[2] ? " (" + tr(L, "tomorrow") + ")" : "") : tr(L, "asap");
  };

  function html(d, L) {
    const rows = (d.items || []).map(i => '<div class="tk-row"><span>' + esc(i.name) + '</span><span class="q">' + i.qty + '</span><span class="n">' + esc(rp(i.line_total)) + "</span></div>").join("");
    return '<div class="tk" data-ticket>' +
      '<img class="tk-logo" src="logo.png" alt="Naturalife Bali">' +
      "<p>" + esc(tr(L, "hello", { name: d.name || "" })) + "<br>" + esc(tr(L, "show")) + "<br>" + esc(tr(L, "details")) + "</p>" +
      '<p class="tk-h">' + esc(tr(L, "order")) + "</p>" + rows +
      '<div class="tk-sum">' +
      (d.discount ? '<div class="tk-row"><span>' + esc(tr(L, "member", { p: d.percent || "" })) + '</span><span class="n">−' + esc(rp(d.discount)) + "</span></div>" : "") +
      '<div class="tk-row"><span>' + esc(tr(L, "delivery")) + '</span><span class="n">Rp 0</span></div>' +
      '<div class="tk-row tk-total"><span>' + esc(tr(L, "total")) + '</span><span class="n">' + esc(rp(d.total)) + "</span></div></div>" +
      (d.paid ? '<p class="tk-paid">PAID ✓</p>' : "") +
      '<p class="tk-pick"><b>⏰ ' + esc(tr(L, "pickup")) + ":</b> " + esc(when(d, L)) + "<br>📍 " + esc(tr(L, "where", { place: PLACE })) + "</p>" +
      '<p class="tk-no-label">' + esc(tr(L, "no")) + '</p><p class="tk-no">' + esc(d.order_number) + "</p>" +
      '<p class="tk-thanks">' + esc(tr(L, "thanks")) + "</p></div>";
  }

  /* ---------- PNG (drawn on a canvas: works offline, no extra library) ---------- */
  function loadLogo() {
    return new Promise(res => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = "logo.png"; });
  }
  function wrap(ctx, text, max) {
    const words = String(text).split(/\s+/), lines = [];
    let line = "";
    words.forEach(w => { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    return lines;
  }
  async function draw(d, L) {
    const W = 760, PAD = 56, S = 2, logo = await loadLogo();
    const font = (px, bold) => (bold ? "700 " : "400 ") + px + "px Helvetica, Arial, sans-serif";
    const c = document.createElement("canvas"), ctx = c.getContext("2d");
    // 1st pass measures, 2nd pass paints
    const ops = [];
    let y = PAD;
    const noEmoji = t => String(t).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").trim(); // emoji fonts vary on phones
    const text = (t0, px, opts = {}) => { const t = noEmoji(t0); ctx.font = font(px, opts.bold); wrap(ctx, t, W - PAD * 2).forEach(line => { y += px * 1.35; ops.push({ t: line, px, y, ...opts }); }); };
    const row = (l, r, px, bold, q) => { y += px * 1.45; ops.push({ row: true, l, r, q, px, y, bold }); };
    if (logo) { const h = 72, w = logo.width * h / logo.height; ops.push({ img: logo, x: (W - w) / 2, y, w, h }); y += h + 18; } else text("Naturalife Bali", 30, { bold: true, align: "center" });
    text(tr(L, "hello", { name: d.name || "" }), 24); text(tr(L, "show"), 24); text(tr(L, "details"), 24);
    y += 18; text(tr(L, "order"), 24);
    (d.items || []).forEach(i => row(i.name, rp(i.line_total), 23, false, String(i.qty)));
    y += 16; ops.push({ line: true, y: y + 8 }); y += 10;
    if (d.discount) row(tr(L, "member", { p: d.percent || "" }), "−" + rp(d.discount), 23);
    row(tr(L, "delivery"), "Rp 0", 23);
    row(tr(L, "total"), rp(d.total), 26, true);
    if (d.paid) { y += 14; text("PAID", 34, { bold: true, align: "center", color: "#2f6a45" }); }
    y += 22; text(tr(L, "pickup") + ": " + when(d, L), 22, { bold: true });
    text(tr(L, "where", { place: PLACE }), 20, { color: "#555" }); text(ADDRESS, 20, { color: "#555" });
    y += 26; text(tr(L, "no"), 40, { bold: true, align: "center" });
    y += 18; text(String(d.order_number), 120, { bold: true, align: "center" });
    y += 22; text(tr(L, "thanks"), 22, { align: "center" });
    const H = y + PAD;
    c.width = W * S; c.height = H * S; ctx.scale(S, S);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#111"; ctx.textBaseline = "alphabetic";
    ops.forEach(o => {
      if (o.img) return ctx.drawImage(o.img, o.x, o.y, o.w, o.h);
      if (o.line) { ctx.strokeStyle = "#ddd"; ctx.beginPath(); ctx.moveTo(PAD, o.y); ctx.lineTo(W - PAD, o.y); ctx.stroke(); return; }
      ctx.font = font(o.px, o.bold); ctx.fillStyle = o.color || "#111";
      if (o.row) {
        ctx.textAlign = "left";
        const maxL = W - PAD * 2 - (o.q ? 300 : 220);
        let l = o.l; while (ctx.measureText(l).width > maxL && l.length > 4) l = l.slice(0, -2);
        if (l !== o.l) l = l.trim() + "…";
        ctx.fillText(l, PAD, o.y);
        if (o.q) { ctx.textAlign = "center"; ctx.fillText(o.q, W - PAD - 250, o.y); }
        ctx.textAlign = "right"; ctx.fillText(o.r, W - PAD, o.y);
        return;
      }
      ctx.textAlign = o.align === "center" ? "center" : "left";
      ctx.fillText(o.t, o.align === "center" ? W / 2 : PAD, o.y);
    });
    return c;
  }
  async function save(d, L, btn) {
    if (btn) { btn.disabled = true; btn.textContent = tr(L, "saving"); }
    try {
      const canvas = await draw(d, L);
      const blob = await new Promise(res => canvas.toBlob(res, "image/png"));
      const name = "Naturalife-pickup-" + d.order_number + ".png";
      const file = typeof File === "function" ? new File([blob], name, { type: "image/png" }) : null;
      // Phones: the share sheet has "Save image"; computers: a normal download.
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ files: [file], title: name }).catch(() => {});
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      if (btn) btn.textContent = tr(L, "saved");
    } catch (e) {
      console.error("Ticket save failed", e);
      if (btn) btn.textContent = tr(L, "save");
    } finally { if (btn) setTimeout(() => { btn.disabled = false; btn.textContent = tr(L, "save"); }, 2500); }
  }
  /** Preview + "Save" button, ready to drop into a page. */
  function block(d, L) {
    return '<section class="tk-wrap"><h3>' + esc(tr(L, "title")) + "</h3>" + html(d, L) +
      '<button type="button" class="primary-button tk-save" data-ticket-save>⬇ ' + esc(tr(L, "save")) + "</button></section>";
  }
  function bind(root, d, L) {
    const btn = root.querySelector("[data-ticket-save]");
    if (btn) btn.onclick = () => save(d, L, btn);
  }
  window.NLTicket = { html, block, bind, save, draw, text: tr, when: (t, L) => when({ pickup_time: t }, L) };
})();
