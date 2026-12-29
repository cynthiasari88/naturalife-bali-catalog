/* Naturalife admin — Saved carts: what customers are about to buy, recorded by the shop admin's checkout. */
(() => {
  "use strict";
  const table = $("#carts-table"), filter = $("#cart-filter");
  let rows = [];
  const date = v => new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  function delivery(r) {
    if (!r.courier) return r.delivery_custom ? "Custom, no courier yet" : "Not chosen yet";
    if (r.courier === "Self pickup") return "Self pickup";
    return safe(r.courier) + (r.delivery_custom ? " (custom)" : "") + "<br>" + (r.delivery_fee == null ? "Fee not set" : money(r.delivery_fee));
  }
  function discounts(r) {
    if (!r.discounts_enabled) return "Off";
    const sum = Number(r.discount) + Number(r.shipping_discount);
    return "On" + (sum ? "<br>−" + money(sum) + " (" + [Number(r.discount) ? r.discount_percent + "%" : "", Number(r.shipping_discount) ? "delivery" : ""].filter(Boolean).join(" + ") + ")" : "");
  }
  function render() {
    const f = filter.value, list = rows.filter(r => f === "all" || r.status === f);
    table.innerHTML = list.length ? '<table><thead><tr><th>Customer</th><th>Items</th><th>Delivery</th><th>Discounts</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' + list.map(r =>
      "<tr><td><strong>" + safe(r.customer_name || "No name yet") + "</strong><br><small>" + safe(r.phone) + "<br>" + date(r.updated_at) + "</small></td><td>" +
      (r.items || []).map(i => safe(i.name) + " × " + safe(i.qty)).join("<br>") + "</td><td>" + delivery(r) + "</td><td>" + discounts(r) + "</td><td>" + money(r.total) + '</td><td><span class="status">' +
      (r.status === "ordered" ? "Order #" + safe(r.order_number) : "Not ordered yet") + '</span></td><td><button class="tiny danger" data-delete-cart="' + safe(r.id) + '">Delete</button></td></tr>').join("") + "</tbody></table>"
      : '<p class="muted">' + (rows.length ? "No saved carts match this filter." : "No saved carts yet. They appear here when the shop admin adds products to the cart.") + "</p>";
  }
  async function load() {
    const { data, error } = await db.from("store_saved_carts").select("*").order("updated_at", { ascending: false }).limit(300);
    if (error) { table.innerHTML = '<p class="message">' + safe(error.message) + "</p>"; return; }
    rows = data || []; render();
  }
  window.loadSavedCarts = load;
  filter.onchange = render;
  $("#refresh-carts").onclick = load;
  table.addEventListener("click", async e => {
    const b = e.target.closest("[data-delete-cart]");
    if (!b || !confirm("Delete this saved cart? This does not delete the order.")) return;
    b.disabled = true;
    const { error } = await db.from("store_saved_carts").delete().eq("id", b.dataset.deleteCart);
    if (error) { alert(error.message); b.disabled = false; } else load();
  });
})();
