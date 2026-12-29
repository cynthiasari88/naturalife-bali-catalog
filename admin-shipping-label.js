/* Naturalife Bali admin — shipping label with the AWB barcode, for custom-delivery orders (Orders → order details).
   The label is drawn lengthwise on the receipt paper, so the bars are thick enough to scan. The AWB code and changed
   recipient details are kept in the order notes: "[AWB: code]" and "[Label to: name | phone | address]". */
(() => {
  "use strict";
  const content = document.getElementById("order-detail-content"), R = window.NLReceipt;
  if (!content || !R) return;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SENDER = { name: "NATURALIFE BALI Sanur", phone: "+6289696019180", address: "Jl. Tirta Nadi II No.15, Sanur, Denpasar" };
  const SCALE = 2, SANS = '"DM Sans", Arial, sans-serif', MONO = '"Space Mono", "Courier New", monospace';

  /* ---------- Code 128 ---------- */
  const BARS = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112").split(" ");
  /** Text (printable ASCII) → widths of bar, space, bar, …; long digit runs are packed two per symbol. */
  function code128(text) {
    const codes = []; let set = "";
    const use = s => { if (set !== s) codes.push(set ? (s === "C" ? 99 : 100) : s === "C" ? 105 : 104); set = s; };
    for (let i = 0; i < text.length;) {
      const run = /^\d*/.exec(text.slice(i))[0].length, pairs = run >> 1;
      if (pairs >= 3 && run % 2 === 0) { use("C"); for (let p = 0; p < pairs; p++, i += 2) codes.push(Number(text.substr(i, 2))); }
      else { use("B"); codes.push(text.charCodeAt(i) - 32); i++; }
    }
    codes.push(codes.reduce((sum, c, i) => sum + c * (i || 1), 0) % 103, 106);
    return codes.map(c => BARS[c]).join("").split("").map(Number);
  }

  /* ---------- order notes ---------- */
  const clean = (v, n) => String(v ?? "").replace(/[\[\]|\s]+/g, " ").trim().slice(0, n);
  const cleanAwb = v => String(v ?? "").replace(/[^\x21-\x7e]|[\[\]]/g, "").slice(0, 48);
  const notesOf = o => String(o.delivery_instructions || o.notes || "");
  const isCustom = o => /\[Admin order: custom delivery/.test(notesOf(o)) && !/\[Self pickup/.test(notesOf(o));
  const orderTo = o => ({ name: clean(o.customer_name, 80), phone: clean(o.phone, 24), address: clean([o.address, o.city, /^\d{5}$/.test(o.postal_code || "") ? o.postal_code : ""].filter(Boolean).join(", "), 300) });
  function read(o) {
    const t = notesOf(o), to = /\[Label to: ([^|\]]*)\|([^|\]]*)\|([^\]]*)\]/.exec(t);
    return { awb: (/\[AWB: ([^\]]+)\]/.exec(t) || [])[1] || "", courier: (/\[Ongkir ([^:\]]+): Rp/.exec(t) || [])[1] || "", to: to ? { name: to[1].trim(), phone: to[2].trim(), address: to[3].trim() } : orderTo(o) };
  }
  async function save(o, awb, to) {
    const { data, error } = await db.from("store_orders").select("delivery_instructions,notes").eq("id", o.id).single(); // newest notes, so nothing written meanwhile is lost
    if (error) throw error;
    const lines = notesOf(data).split("\n").filter(l => !/^\[(AWB|Label to): .*\]$/.test(l.trim()));
    if (awb) lines.push("[AWB: " + awb + "]");
    if (JSON.stringify(to) !== JSON.stringify(orderTo(o))) lines.push("[Label to: " + to.name + " | " + to.phone + " | " + to.address + "]");
    const text = lines.join("\n").trim() || null;
    if (text === (data.delivery_instructions || null)) return;
    const res = await db.from("store_orders").update({ delivery_instructions: text, updated_at: new Date().toISOString() }).eq("id", o.id).select("id");
    if (res.error) throw res.error;
    if (!res.data || !res.data.length) throw new Error("Your account may not change this order.");
    o.delivery_instructions = text;
  }

  /* ---------- drawing ---------- */
  /** The label, `high` printer dots tall (= the paper width) and as long as the barcode needs. */
  function draw(d, high) {
    const bars = code128(d.awb), modules = bars.reduce((a, b) => a + b, 0);
    const dot = modules * 3 <= 740 ? 3 : 2, barW = modules * dot, pad = 20;
    const wide = Math.max(barW + 2 * (10 * dot + pad), 800), barH = Math.round(high * 0.24);
    const c = document.createElement("canvas"); c.width = wide * SCALE; c.height = high * SCALE;
    const g = c.getContext("2d");
    const wrap = (t, w) => { const out = []; let line = ""; t.split(" ").forEach(word => { const next = line ? line + " " + word : word; if (g.measureText(next).width <= w || !line) line = next; else { out.push(line); line = word; } }); out.push(line); return out; };
    const paint = s => {
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, wide, high); g.fillStyle = "#000"; g.textBaseline = "alphabetic";
      const f = (px, bold, fam) => { g.font = (bold ? "bold " : "") + Math.round(px) + "px " + (fam || SANS); };
      let y = pad + s, fits = true;
      f(s * 0.95, true, MONO); g.textAlign = "right"; g.fillText(d.no, wide - pad, y); const noW = g.measureText(d.no).width;
      f(s * 1.15, true); g.textAlign = "left"; g.fillText(wrap(d.courier || "Delivery", wide - 2 * pad - noW - 20)[0], pad, y);
      y += Math.round(s * 0.5);
      let x = Math.round((wide - barW) / 2);
      bars.forEach((w, i) => { if (i % 2 === 0) g.fillRect(x, y, w * dot, barH); x += w * dot; });
      y += barH + s;
      let cs = s; do { f(cs, true, MONO); cs--; } while (g.measureText(d.awb).width > wide - 2 * pad && cs > 8);
      g.textAlign = "center"; g.fillText(d.awb, wide / 2, y); g.textAlign = "left";
      y += Math.round(s * 0.5); g.fillRect(pad, y, wide - 2 * pad, 3); y += Math.round(s * 0.2);
      const split = Math.round(wide * 0.6), top = y;
      const block = (x0, w, title, p, k) => {
        let yy = top;
        const put = (t, px, bold) => { f(px, bold); wrap(t, w).forEach(l => { yy += Math.round(px * 1.25); g.fillText(l, x0, yy); if (g.measureText(l).width > w) fits = false; }); };
        put(title, s * 0.62, true); put(p.name, s * k, true); if (p.phone) put(p.phone, s * k, true); put(p.address, s * Math.min(k, 0.95));
        if (yy > high - pad) fits = false;
      };
      block(pad, split - 2 * pad, "TO / PENERIMA", d.to, 1.2);
      block(split + pad, wide - split - 2 * pad, "FROM / PENGIRIM", d.from, 0.85);
      g.fillRect(split, top, 3, high - pad - top);
      return fits;
    };
    let s = Math.round(high * 0.056);
    while (!paint(s) && s > 11) s--;
    return c;
  }
  /** Turned a quarter, the way it goes through the receipt printer. */
  function turn(c) {
    const t = document.createElement("canvas"); t.width = c.height; t.height = c.width;
    const g = t.getContext("2d"); g.translate(t.width, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0);
    return t;
  }

  /* ---------- panel in the order dialog ---------- */
  const panel = document.createElement("section");
  panel.className = "receipt-panel label-panel";
  let order = null, timer = 0, preview = "", files = null;
  const el = k => panel.querySelector("[data-l-" + k + "]");
  const say = t => { const s = el("status"); if (s) { s.hidden = !t; s.textContent = t; } };
  const values = () => ({ awb: cleanAwb(el("awb").value), to: { name: clean(el("name").value, 80), phone: clean(el("phone").value, 24), address: clean(el("address").value, 300) } });
  const label = high => { const v = values(); return draw({ ...v, no: "NLB-" + String(order.order_number).padStart(5, "0"), courier: read(order).courier, from: SENDER }, high); };
  const toBlob = c => new Promise(r => c.toBlob(r, "image/png"));
  async function build() {
    const o = order, box = el("preview"), ready = !!values().awb;
    panel.querySelectorAll(".receipt-actions button").forEach(b => { b.disabled = !ready; });
    files = null;
    if (!ready) { box.innerHTML = '<p class="receipt-note">Paste the AWB code to see the label.</p>'; return; }
    await Promise.all(['bold 20px "DM Sans"', '20px "DM Sans"', 'bold 20px "Space Mono"'].map(f => document.fonts.load(f))).catch(() => {});
    if (o !== order) return;
    const c = label(R.paper() === 58 ? 384 : 576), flat = await toBlob(c), turned = await toBlob(turn(c));
    if (o !== order) return;
    [preview, files && files.url].forEach(u => u && URL.revokeObjectURL(u));
    preview = URL.createObjectURL(flat);
    files = { flat, turned, url: URL.createObjectURL(turned), name: "Label-NLB-" + String(o.order_number).padStart(5, "0") + ".png" };
    box.innerHTML = '<img alt="Shipping label preview" src="' + preview + '">';
  }
  let saving = Promise.resolve();
  function store() {
    const o = order, v = values();
    saving = saving.then(() => save(o, v.awb, v.to)).then(() => { if (o === order) say("Saved ✓"); }, e => { if (o === order) say("The label details could not be saved: " + e.message); });
    return saving;
  }
  function open(o) {
    panel.remove(); order = null; clearTimeout(timer);
    if (!isCustom(o)) return;
    order = o;
    const d = read(o);
    panel.innerHTML = '<div class="receipt-side"><h3>📦 Shipping label <small>' + esc(d.courier) + "</small></h3>" +
      '<div class="label-fields"><label class="wide">AWB code<input data-l-awb maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the AWB code from the courier app" value="' + esc(d.awb) + '"></label>' +
      '<label>Recipient<input data-l-name maxlength="80" value="' + esc(d.to.name) + '"></label><label>Phone<input data-l-phone type="tel" maxlength="24" value="' + esc(d.to.phone) + '"></label>' +
      '<label class="wide">Delivery address<textarea data-l-address rows="3" maxlength="300">' + esc(d.to.address) + "</textarea></label></div>" +
      '<p class="receipt-note">Sender: <b>' + esc(SENDER.name) + "</b> · " + esc(SENDER.phone) + "</p>" +
      '<div class="receipt-actions">' + (R.onComputer ? '<button type="button" class="btn primary" data-l-direct>📦 Print label to shop printer</button>' : "") +
      '<button type="button" class="btn ' + (R.onComputer ? "light" : "primary") + '" data-l-print>🖨 Print…</button><button type="button" class="btn light" data-l-download>⬇ Download image</button>' +
      (R.canShare() ? '<button type="button" class="btn light" data-l-share>📤 Share to printer app</button>' : "") + "</div>" +
      '<p class="receipt-note" data-l-status role="status" hidden></p></div><div class="receipt-preview label-preview" data-l-preview></div>';
    content.appendChild(panel);
    build();
  }
  panel.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => order && build(), 250); });
  panel.addEventListener("change", () => { if (order) store(); });
  panel.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b || !order) return;
    if (b.matches("[data-l-direct]")) return R.printDirect(b, say, async () => { await store(); return turn(label(576)); }, true);
    clearTimeout(timer); await build(); // the newest text, also when typed a moment ago
    if (!files) return;
    if (b.matches("[data-l-print]")) R.print(files.url, files.name);
    if (b.matches("[data-l-download]")) R.download(preview, files.name);
    if (b.matches("[data-l-share]")) R.share(files.turned, files.name);
  });
  content.addEventListener("nl-order-open", e => open(e.detail));
  content.addEventListener("nl-paper", () => { if (order && panel.isConnected) build(); });
  window.NLShippingLabel = { code128, draw, turn, read };
})();
