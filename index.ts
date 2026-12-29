import "jsr:@supabase/functions-js/edge-runtime.d.ts";

/* ---------- shipping settings (edit here if the pickup location changes) ---------- */
const ORIGIN_POSTAL_CODE = "80227"; // Naturalife Bali, Jl. Tirta Nadi II No.15, Sanur (Denpasar Selatan)
const PICKUP_ADDRESS = "Naturalife Bali (inside BakeHouse Cafe / Pizza & Dumpling Cafe), Jl. Tirta Nadi II No.15, Sanur, Denpasar, Bali 80227"; // self pickup point
const RATE_COURIERS = "jne"; // postal-code couriers
const INSTANT_COURIERS = "gojek,grab"; // need coordinates: STORE_COORDINATES secret + the customer's map pin
const DEFAULT_ITEM_GRAMS = 500; // used when a product's weight text cannot be read
/* Real parcel weight for couriers. The product "Weight / unit" is the CONTENTS (e.g. "500 ml"), so add the
   container and the packing. A per-product "Shipping weight per item" set in the admin always wins. */
const LIQUID_CONTAINER_FACTOR = 1.2; // ml / L products: bottle or jar (500 ml → 600 g)
const SOLID_CONTAINER_FACTOR = 1.05; // g / kg products: bag or box (1 kg → 1.05 kg)
const PACKING_BASE_GRAMS = 250; // carton box + tape per parcel
const PACKING_PERCENT = 5; // bubble wrap and filler, grows with the parcel
const BITESHIP_RATES_URL = "https://api.biteship.com/v1/rates/couriers";
const VERSION = "admin-3";
/* Member Exclusives (members only, on the products total before shipping). Highest tier first. */
const MEMBER_TIERS: Array<[number, number]> = [[500000, 15], [200000, 10], [90000, 5]];
const MEMBER_SHIPPING_DISCOUNT = 2000; // per transaction, never more than the shipping fee
const QUOTE_HOURS = 3; // a shipping price shown at checkout stays valid this long
const WELCOME_PERCENT = 5; // one-time welcome voucher for new members
const MEMBER_TOKEN_DAYS = 180;
const SHOP_ADMIN_EMAIL = "naturalifebali@gmail.com"; // the only shop account with custom delivery, discounts on/off and saved carts
const MAX_CUSTOM_FEE = 10_000_000;
const VOUCHER_PERCENT = 10; // discount for the next purchase, printed on every invoice (unique code, single use, no expiry) // shown on the checkout page with ?debug=1
const SITE_URL = "https://www.naturalifebali.com"; // used for invoice links
const MAX_PROOF_BYTES = 1_500_000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "7200", // browsers remember the permission check for 2 hours (faster on phones)
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"]/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  }[c]!));
}

const rupiah = (n: number) => "Rp " + Number(n || 0).toLocaleString("id-ID");

/* ---------- shipping helpers ---------- */
type CartItem = { product_id: string; qty: number };
type Coords = { lat: number; lng: number };
type ShippingService = {
  courier: string; service: string; name: string; price: number;
  eta: string; eta_range: string; eta_unit: string; code: string;
};

/** Reads "500 g", "1 kg", "1,5 kg", "350 ml", "1 L", "2 x 250 g" → grams. */
export function parseGrams(text: unknown): number {
  const s = String(text ?? "").toLowerCase().replace(/,/g, ".");
  const m = s.match(/(\d+(?:\.\d+)?)\s*(kg|kilo(?:gram)?s?|gr?|grams?|gram|ml|l|lt|liters?|litres?)\b/);
  if (!m) return DEFAULT_ITEM_GRAMS;
  let grams = parseFloat(m[1]);
  const unit = m[2];
  if (/^(kg|kilo)/.test(unit) || /^(l|lt|liter|litre)/.test(unit)) grams *= 1000;
  const pack = s.match(/(\d+)\s*[x×]\s*\d/);
  if (pack) grams *= parseInt(pack[1], 10);
  return grams > 0 ? Math.round(grams) : DEFAULT_ITEM_GRAMS;
}

/** Shipping weight of one item: the admin's value, or the contents plus its bottle/bag. */
export function itemShipGrams(weightText: unknown, override?: unknown): number {
  const set = Number(override);
  if (set > 0) return Math.round(set);
  const liquid = /\d\s*(ml|l|lt|liters?|litres?)\b/i.test(String(weightText ?? "").replace(/,/g, "."));
  return Math.round(parseGrams(weightText) * (liquid ? LIQUID_CONTAINER_FACTOR : SOLID_CONTAINER_FACTOR));
}
/** Where the pack size is written: "Weight / unit", else the name, else the description ("GRECHKA 1000G …"). */
const SIZE_RE = /\d(?:[.,]\d+)?\s*(kg|kilo|gr?|grams?|ml|l|lt|liters?|litres?)\b/i;
export function sizeText(p: { weight?: unknown; name?: unknown; short_description?: unknown }): string {
  return [p.weight, p.name, p.short_description].map((v) => String(v ?? "")).find((v) => SIZE_RE.test(v)) ?? "";
}
/** Box, tape and bubble wrap for a parcel whose items weigh `itemsGrams`. */
export function packingGrams(itemsGrams: number): number {
  return Math.round(PACKING_BASE_GRAMS + itemsGrams * PACKING_PERCENT / 100);
}
/** Per-product shipping weights saved in the admin (store_homepage_pages "product-labels" → page_schema.ship_grams). */
async function shipWeightOverrides(supabaseUrl: string, serviceKey: string): Promise<Record<string, number>> {
  try {
    const r = await fetch(`${supabaseUrl}/rest/v1/store_homepage_pages?select=page_schema&slug=eq.product-labels&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
    if (!r.ok) return {};
    const rows = await r.json();
    const m = rows?.[0]?.page_schema?.ship_grams;
    return m && typeof m === "object" ? m : {};
  } catch { return {}; }
}

/** Products marked "Instant delivery only" in the admin (frozen/chilled: no JNE) → names of those in this cart. */
async function instantOnlyInCart(supabaseUrl: string, serviceKey: string, rawItems: unknown): Promise<string[]> {
  try {
    const ids = [...new Set(cleanItems(rawItems).map((i) => i.product_id))];
    const r = await fetch(`${supabaseUrl}/rest/v1/store_homepage_pages?select=page_schema&slug=eq.product-labels&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
    if (!r.ok) return [];
    const m = (await r.json())?.[0]?.page_schema?.instant_only ?? {};
    const hit = ids.filter((id) => m && m[id]);
    if (!hit.length) return [];
    const pr = await fetch(`${supabaseUrl}/rest/v1/store_catalog?select=id,name&id=in.(${hit.join(",")})`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
    const rows: Array<{ id: string; name: string }> = pr.ok ? await pr.json() : [];
    return hit.map((id) => rows.find((x) => String(x.id) === id)?.name || id);
  } catch { return []; }
}
const isInstantCourier = (code: string) => /^(gosend|grabexpress)$/.test(code);

/* ---------- promo prices (set per product in the admin; same formula as product-labels.js promoOf) ---------- */
type Promo = { type: "percent" | "amount"; value: number; until?: string };
/** Promo selling price, or null when the product has no active promo. */
export function promoPrice(price: number, pr: Promo | undefined, now = Date.now()): number | null {
  if (!pr || !(Number(pr.value) > 0) || !(price > 0)) return null;
  if (pr.until && new Date(pr.until + "T23:59:59+08:00").getTime() < now) return null; // ended (Bali time)
  // "amount" = the promo selling price itself (Rp); "percent" = % off the normal price
  const p = pr.type === "amount" ? Math.round(Number(pr.value)) : Math.round(price * (100 - Math.min(100, Number(pr.value))) / 100);
  return p < price ? p : null;
}
async function labelsSchema(supabaseUrl: string, serviceKey: string): Promise<Record<string, any>> {
  try {
    const r = await fetch(`${supabaseUrl}/rest/v1/store_homepage_pages?select=page_schema&slug=eq.product-labels&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
    if (!r.ok) return {};
    return (await r.json())?.[0]?.page_schema ?? {};
  } catch { return {}; }
}
/** After the order is saved at normal prices: put new unit prices (promo or B2B) on its item rows.
    Returns how much lower the products total became (negative = higher), readable lines for Telegram,
    and each item's final unit price (for the B2B profit check). */
async function repriceItems(supabaseUrl: string, serviceKey: string, orderNumber: unknown, rawItems: unknown,
  priceFor: (id: string, normal: number, qty: number) => number | null): Promise<{ saving: number; lines: string[]; costs: Record<string, { name: string; qty: number; unit: number }> }> {
  const items = (Array.isArray(rawItems) ? rawItems : []).map((i: any) => ({ id: String(i?.product_id ?? ""), qty: Math.max(0, Math.round(Number(i?.qty ?? i?.quantity) || 0)) })).filter((i) => i.id && i.qty);
  const out = { saving: 0, lines: [] as string[], costs: {} as Record<string, { name: string; qty: number; unit: number }> };
  if (!items.length) return out;
  const products: Array<{ id: string; name: string; price: number }> = await db(supabaseUrl, serviceKey, `store_catalog?select=id,name,price&id=in.(${items.map((i) => i.id).join(",")})`);
  const updates: Array<{ id: string; name: string; qty: number; unit: number }> = [];
  for (const it of items) {
    const p = products.find((x) => String(x.id) === it.id);
    if (!p) continue;
    const normal = Number(p.price), np = priceFor(it.id, normal, it.qty);
    out.costs[it.id] = { name: p.name, qty: it.qty, unit: np ?? normal };
    if (np == null || np === normal) continue;
    out.saving += (normal - np) * it.qty;
    out.lines.push(`${p.name} ×${it.qty}: ${rupiah(normal)} → ${rupiah(np)}`);
    updates.push({ id: it.id, name: p.name, qty: it.qty, unit: np });
  }
  if (!updates.length) return out;
  try {
    const rows = await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${encodeURIComponent(String(orderNumber))}&select=id&limit=1`);
    const orderId = rows?.[0]?.id;
    for (const u of updates) {
      // Try every way the item row can be found and written (line_total can be a column the database fills itself).
      const bodies = [{ unit_price: u.unit, line_total: u.unit * u.qty }, { unit_price: u.unit }];
      const filters = [`product_id=eq.${encodeURIComponent(u.id)}`, `product_name=eq.${encodeURIComponent(u.name)}`];
      let done = false, lastErr = "";
      for (const f of filters) {
        for (const b of bodies) {
          try {
            const rows = await db(supabaseUrl, serviceKey, `store_order_items?order_id=eq.${orderId}&${f}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(b) });
            if (Array.isArray(rows) && rows.length) { done = true; break; }
            lastErr = "no row matched " + f; break; // nothing matched: try the next filter
          } catch (e) { lastErr = String(e); }
        }
        if (done) break;
      }
      if (!done) console.warn("Item price not updated for", u.name, "—", lastErr);
    }
  } catch (e) { console.warn("Could not update item rows (the order total is still correct):", e); }
  return out;
}

/* ---------- B2B / corporate prices ----------
   Private settings row store_homepage_pages "b2b-pricing" (status draft, never shown publicly):
   page_schema = { min_margin: 10, products: { [productId]: { unit: "pack"|"kg", pack_kg?, tiers: [{ min: 1, price: 50000 }, { min: 5.1, price: 45000 }, …], ledger_id?, cost? } } }
   Approved B2B customers pay the tier price for the number of packs they buy (never a promo price). The member %
   and the Rp 2.000 delivery discount still apply; the admin only accepts tiers that stay profitable after them. */
const LEDGER_URL = "https://cjampsxrerbfgardejwx.supabase.co"; // Naturalife × Foodtech ledger (ITEMS page)
const LEDGER_KEY = "sb_publishable_VG6PSKAoLSI-m7eIgU_Iqw_ikFL2m_g";
type Tier = { min: number; price: number };
type B2BProduct = { unit?: "pack" | "kg"; pack_kg?: number; tiers?: Tier[]; ledger_id?: string; cost?: number };
type B2BConfig = { min_margin?: number; products?: Record<string, B2BProduct> };
/** B2B price per pack for a quantity of packs. unit "kg": tiers are kg (e.g. from 5.1 kg) and prices are per kg. */
export function b2bUnitPrice(p: B2BProduct | undefined, qty: number): number | null {
  if (!p) return null;
  if (p.unit === "kg") {
    const kgPack = Number(p.pack_kg) || 0;
    if (!(kgPack > 0)) return null;
    const perKg = tierPrice(p.tiers, Math.round(qty * kgPack * 1000) / 1000);
    return perKg == null ? null : Math.round(perKg * kgPack);
  }
  return tierPrice(p.tiers, qty);
}
async function b2bConfig(supabaseUrl: string, serviceKey: string): Promise<B2BConfig> {
  try {
    const rows = await db(supabaseUrl, serviceKey, `store_homepage_pages?select=page_schema&slug=eq.b2b-pricing&limit=1`);
    return rows?.[0]?.page_schema ?? {};
  } catch { return {}; }
}
/** Price per pack for a quantity: the highest tier whose "from" is ≤ qty (below the first tier → first tier). */
export function tierPrice(tiers: Tier[] | undefined, qty: number): number | null {
  const t = (tiers ?? []).filter((x) => Number(x.min) > 0 && Number(x.price) > 0).sort((a, b) => a.min - b.min);
  if (!t.length) return null;
  let price = t[0].price;
  for (const x of t) if (qty >= x.min) price = x.price;
  return Math.round(price);
}
/** Supplier cost per pack: from the ledger item linked in admin, else the cost typed in admin. */
async function supplierCosts(cfg: B2BConfig): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const prods = cfg.products ?? {};
  for (const [id, p] of Object.entries(prods)) if (Number(p.cost) > 0) out[id] = Number(p.cost);
  const linked = Object.entries(prods).filter(([, p]) => p.ledger_id);
  if (!linked.length) return out;
  try {
    const r = await fetch(`${LEDGER_URL}/rest/v1/products?select=id,foodtech&id=in.(${linked.map(([, p]) => encodeURIComponent(String(p.ledger_id))).join(",")})`,
      { headers: { apikey: LEDGER_KEY, Authorization: `Bearer ${LEDGER_KEY}` }, signal: AbortSignal.timeout(4000) });
    if (r.ok) {
      const rows: Array<{ id: string; foodtech: number }> = await r.json();
      for (const [id, p] of linked) { const row = rows.find((x) => String(x.id) === String(p.ledger_id)); if (row && Number(row.foodtech) > 0) out[id] = Number(row.foodtech); }
    }
  } catch (e) { console.warn("Ledger costs not available:", e); }
  return out;
}
/** B2B status of a member, read fresh from their account (approval can happen after they signed in). */
async function b2bStatus(supabaseUrl: string, serviceKey: string, uid: string): Promise<{ status: string; company: string; meta: Record<string, unknown> }> {
  const r = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(uid)}`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
  const u = await r.json().catch(() => ({}));
  const meta = ((u?.user_metadata ?? u?.user?.user_metadata) ?? {}) as Record<string, unknown>;
  return { status: String(meta.b2b_status || "none"), company: String(meta.company || ""), meta };
}
async function setB2BStatus(supabaseUrl: string, serviceKey: string, uid: string, patch: Record<string, unknown>): Promise<boolean> {
  const { meta } = await b2bStatus(supabaseUrl, serviceKey, uid);
  const r = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(uid)}`, {
    method: "PUT", headers: { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    body: JSON.stringify({ user_metadata: { ...meta, ...patch } }),
  });
  return r.ok;
}
const b2bButtons = (uid: string) => ({ inline_keyboard: [[{ text: "✅ Approve B2B", callback_data: `ba:${uid}` }, { text: "❌ Reject", callback_data: `br:${uid}` }]] });
async function announceB2B(m: { name: string; email: string; phone: string }, company: string, type: string, uid: string) {
  const tgToken = Deno.env.get("TELEGRAM_BOT_TOKEN"), tgChat = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!tgToken || !tgChat) return;
  await telegram(tgToken, tgChat, ["🏢 <b>B2B APPLICATION</b>", `Company: <b>${esc(company)}</b>`, type ? `Type: ${esc(type)}` : null, `Contact: ${esc(m.name)}`,
    m.phone ? `WhatsApp: ${esc(m.phone)}` : null, `Email: ${esc(m.email)}`, "", "Approve to give this account the B2B bulk prices."].filter((l) => l !== null).join("\n"), undefined, b2bButtons(uid));
}

/* ---------- map links ---------- */
const MAP_HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.google\.[a-z.]+|(www\.)?google\.[a-z.]+|maps\.apple\.com|maps\.apple|consent\.google\.[a-z.]+)$/i;
/** One redirect of a short link. Google sometimes answers slowly: a second try starts after 1.5 s, first answer wins. */
async function shortHop(u: string): Promise<string | null> {
  const once = async (ms: number) => {
    const r = await fetch(u, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 (compatible; NaturalifeBali/1.0)" }, signal: AbortSignal.timeout(ms) });
    const loc = r.headers.get("location");
    await r.body?.cancel().catch(() => {});
    if (!loc) throw new Error("no redirect (" + r.status + ")");
    return loc;
  };
  let done = false;
  const first = once(3500).finally(() => { done = true; });
  const late = new Promise<string>((res, rej) => setTimeout(() => (done ? rej(new Error("not needed")) : once(2500).then(res, rej)), 1500));
  return await Promise.any([first, late]).catch(() => null);
}
/** Follows up to 6 redirects of a map share link, only through Google / Apple Maps hosts. */
/** A shared place link from the Google Maps phone app often has no coordinates ("/maps/place/<name, address>/data=!4m2!3m1!1s0x…").
    The place page itself has them (its map image is centred on the place). */
export async function placeCoords(raw: string): Promise<{ lat: number; lng: number } | null> {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (!/(^|\.)google\.[a-z.]+$/.test(url.hostname) || !url.pathname.startsWith("/maps/place/")) return null;
  const page = `https://www.google.com${url.pathname}?hl=en`;
  const r = await fetch(page, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
      Cookie: "CONSENT=YES+cb; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg",
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) { await r.body?.cancel().catch(() => {}); return null; }
  const html = await r.text();
  // Google answers a server with a general map of the server's own city unless the place itself is in the page.
  const ftid = (decodeURIComponent(url.pathname).match(/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i) || [])[1];
  if (ftid && !html.includes(ftid)) return null;
  const ok = (lat: number, lng: number) => isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  let m = html.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (m && ok(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  m = html.match(/staticmap\?center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/) || html.match(/center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/);
  if (m && ok(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  m = html.match(/APP_INITIALIZATION_STATE=\[\[\[[-\d.e]+,(-?\d+\.\d+),(-?\d+\.\d+)\]/);
  if (m && ok(+m[2], +m[1])) return { lat: +m[2], lng: +m[1] };
  return null;
}

export async function resolveMapLink(raw: string): Promise<string> {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return ""; }
  for (let hop = 0; hop < 6; hop++) {
    if (url.protocol !== "https:" || !MAP_HOSTS.test(url.hostname)) return "";
    if (/^consent\.google\./i.test(url.hostname)) { // EU consent wall: the real link is in "continue"
      const next = url.searchParams.get("continue");
      if (!next) return "";
      url = new URL(next); continue;
    }
    const isShort = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.apple)$/i.test(url.hostname);
    if (!isShort) return url.toString();
    const loc = await shortHop(url.toString());
    if (!loc) return "";
    url = new URL(loc, url);
  }
  return "";
}

function etaLabel(s: ShippingService): string {
  if (!s.eta_range) return s.eta;
  const [a, b] = s.eta_range.split(/\s*-\s*/);
  const single = !b || a === b;
  const unit = single && a === "1" ? s.eta_unit.replace(/s$/, "") : s.eta_unit;
  return `${single ? a : a + "–" + b} ${unit}`.trim();
}

/** Reads "-8.6912, 115.2634" (as copied from Google Maps). Only accepts points inside Indonesia. */
export function parseCoords(lat: unknown, lng?: unknown): Coords | null {
  let a: number, b: number;
  if (lng === undefined) {
    const m = String(lat ?? "").match(/(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{2,3}(?:\.\d+)?)/);
    if (!m) return null;
    a = parseFloat(m[1]); b = parseFloat(m[2]);
  } else { a = Number(lat); b = Number(lng); }
  if (!Number.isFinite(a) || !Number.isFinite(b) || a < -11.5 || a > 6.5 || b < 94 || b > 141.5) return null;
  return { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6 };
}
const storeCoords = (): Coords | null => parseCoords(Deno.env.get("STORE_COORDINATES") ?? "");

const COURIER_INFO: Record<string, { brand: string; code: (service: string) => string }> = {
  jne: { brand: "JNE", code: (s) => (s.startsWith("jtr") ? "jne_trucking" : "jne_regular") },
  gojek: { brand: "GoSend", code: () => "gosend" },
  grab: { brand: "GrabExpress", code: () => "grabexpress" },
};

function cleanItems(items: unknown): CartItem[] {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) throw new Error("Invalid items");
  return items.map((i) => {
    const id = String((i as CartItem)?.product_id ?? "");
    const qty = Math.floor(Number((i as CartItem)?.qty));
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !(qty >= 1 && qty <= 999)) throw new Error("Invalid item");
    return { product_id: id, qty };
  });
}

async function getRates(supabaseUrl: string, serviceKey: string, biteshipKey: string, postal: string, rawItems: unknown, dest: Coords | null = null): Promise<{ services: ShippingService[]; grams: number }> {
  if (!/^\d{5}$/.test(postal)) throw new Error("Invalid postal code");
  const items = cleanItems(rawItems);
  const ids = [...new Set(items.map((i) => i.product_id))];
  const res = await fetch(`${supabaseUrl}/rest/v1/store_catalog?select=id,name,price,weight,short_description&id=in.(${ids.join(",")})`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!res.ok) throw new Error("Product lookup failed: " + res.status + " " + (await res.text()));
  const products: Array<{ id: string; name: string; price: number; weight: string; short_description?: string }> = await res.json();
  const byId = new Map(products.map((p) => [String(p.id), p]));
  const overrides = await shipWeightOverrides(supabaseUrl, serviceKey);
  const biteshipItems = items.map((i) => {
    const p = byId.get(i.product_id);
    if (!p) throw new Error("Unknown product " + i.product_id);
    return { name: String(p.name).slice(0, 100), value: Math.max(1, Math.round(Number(p.price) || 0)), quantity: i.qty, weight: itemShipGrams(sizeText(p), overrides[String(p.id)]) };
  });
  const itemsGrams = biteshipItems.reduce((sum, i) => sum + i.weight * i.quantity, 0);
  const packing = packingGrams(itemsGrams);
  biteshipItems.push({ name: "Packing (box, bubble wrap)", value: 1, quantity: 1, weight: packing });
  const grams = itemsGrams + packing;

  const origin = storeCoords();
  const r = await fetch(BITESHIP_RATES_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization: biteshipKey },
    body: JSON.stringify({
      origin_postal_code: Number(ORIGIN_POSTAL_CODE),
      destination_postal_code: Number(postal),
      ...(origin && dest ? { origin_latitude: origin.lat, origin_longitude: origin.lng, destination_latitude: dest.lat, destination_longitude: dest.lng } : {}),
      couriers: origin && dest ? RATE_COURIERS + "," + INSTANT_COURIERS : RATE_COURIERS,
      items: biteshipItems,
    }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.success === false) throw new Error("Biteship rates failed: " + r.status + " " + JSON.stringify(body).slice(0, 300));

  const pricing: Array<Record<string, unknown>> = Array.isArray(body.pricing) ? body.pricing : [];
  const services: ShippingService[] = pricing
    .filter((p) => COURIER_INFO[String(p.courier_code).toLowerCase()] && Number(p.price) > 0)
    .map((p) => {
      const courier = String(p.courier_code).toLowerCase();
      const info = COURIER_INFO[courier];
      const service = String(p.courier_service_code ?? "").toLowerCase();
      const serviceName = String(p.courier_service_name ?? service.toUpperCase()).replace(/^(JNE|GoSend|Gojek|Grab(Express)?)\s*/i, "");
      return {
        courier,
        service,
        name: `${info.brand} ${serviceName}`.trim(),
        price: Math.round(Number(p.price)),
        eta: String(p.duration ?? ""),
        eta_range: String(p.shipment_duration_range ?? ""),
        eta_unit: String(p.shipment_duration_unit ?? ""),
        code: info.code(service),
      };
    })
    .sort((a, b) => a.price - b.price);
  return { services, grams };
}

/* ---------- orders, invoices & payment reports ---------- */
const PAYMENT_LABEL: Record<string, string> = { qris: "QRIS", bank_transfer: "Bank transfer (Bank Jago)" };

/** Unguessable per-order token (HMAC of the order number), so invoice links cannot be enumerated. */
async function orderToken(secret: string, orderNumber: unknown): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("naturalife-order:" + String(orderNumber))));
  return [...sig.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function invoiceUrl(orderNumber: unknown, token: string): string {
  return `${SITE_URL}/invoice.html?o=${encodeURIComponent(String(orderNumber))}&t=${token}`;
}

async function db(supabaseUrl: string, serviceKey: string, path: string, init: RequestInit = {}) {
  const r = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, ...(init.headers || {}) },
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`DB ${r.status} on ${path.split("?")[0]}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function loadOrder(supabaseUrl: string, serviceKey: string, orderNumber: string) {
  const rows = await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=*&limit=1`);
  const o = Array.isArray(rows) ? rows[0] : null;
  if (!o) return null;
  const items = await db(supabaseUrl, serviceKey, `store_order_items?order_id=eq.${encodeURIComponent(String(o.id))}&select=*`);
  return {
    order_number: o.order_number, created_at: o.created_at, status: o.status,
    customer_name: o.customer_name, phone: o.phone, address: o.address, city: o.city, postal_code: o.postal_code,
    preferred_courier: o.preferred_courier, payment_method: o.payment_method, payment_status: o.payment_status || "unpaid",
    delivery_instructions: o.delivery_instructions ?? o.notes ?? "",
    subtotal: Number(o.subtotal) || 0, delivery_fee: Number(o.delivery_fee) || 0, total: Number(o.total) || 0,
    ...(() => {
      const notes = o.delivery_instructions ?? o.notes, m = memberFromNotes(notes), v = voucherFromNotes(notes);
      return { discount: m.discount || v?.discount || 0, discount_percent: m.percent, shipping_discount: m.shipping,
        promo_saving: Number(((String(notes ?? "").match(/\[Promo: -Rp ([\d.]+)\]/) || [])[1] || "0").replace(/\./g, "")) || 0,
        pickup: /\[Self pickup/.test(String(notes ?? "")),
        pickup_time: ((m) => m ? m[1] + (m[2] ? "+1" : "") : "")(String(notes ?? "").match(/\[Pickup time: (\d\d:\d\d)( tomorrow)?\]/)) || (/\[Pickup: immediately\]/.test(String(notes ?? "")) ? "ASAP" : ""),
        shipping_discount_applied: (Number(o.delivery_fee) || 0) > 0 ? Math.min(m.shipping, Number(o.delivery_fee) || 0) : 0, voucher_used: m.discount ? "" : v?.code ?? "" };
    })(),
    items: (Array.isArray(items) ? items : []).map((i: Record<string, unknown>) => ({
      name: i.product_name ?? i.name ?? "Item", qty: Number(i.qty ?? i.quantity) || 1,
      unit_price: Number(i.unit_price ?? i.price) || 0, line_total: Number(i.line_total) || (Number(i.unit_price) || 0) * (Number(i.qty) || 1),
    })),
  };
}

async function telegram(token: string, chatId: string, text: string, photo?: { bytes: Uint8Array; type: string }, markup?: unknown) {
  let res: Response;
  if (photo) {
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("caption", text.slice(0, 1024));
    form.append("parse_mode", "HTML");
    if (markup) form.append("reply_markup", JSON.stringify(markup));
    form.append("photo", new Blob([photo.bytes as unknown as BlobPart], { type: photo.type }), "payment-proof." + (photo.type.split("/")[1] || "jpg"));
    res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: "POST", body: form });
  } else {
    res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : {}) }),
    });
  }
  if (!res.ok) console.error("Telegram notification failed:", await res.text());
  return res.ok;
}

/* ---------- Telegram "Verified / Not received" buttons ---------- */
/** Buttons under a payment notification. */
export function verifyButtons(orderNumber: unknown) {
  const n = String(orderNumber);
  return { inline_keyboard: [[{ text: "✅ Verified (paid)", callback_data: `v:${n}` }, { text: "❌ Not received", callback_data: `x:${n}` }]] };
}
/** Secret Telegram sends back with every button press (set once via ?setup=telegram). */
async function telegramSecret(serviceKey: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(serviceKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("naturalife-telegram-webhook")));
  return [...sig.slice(0, 20)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const tgApi = (token: string, method: string, body: unknown) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
/** Makes sure Telegram sends button presses to this function (checked once per server start, ~0.2 s). */
let webhookReady = false;
async function ensureTelegramWebhook(token: string, serviceKey: string, supabaseUrl: string, force = false): Promise<string> {
  if (webhookReady && !force) return "ok";
  const hook = `${supabaseUrl}/functions/v1/submit-store-order`;
  try {
    const info = await (await tgApi(token, "getWebhookInfo", {})).json().catch(() => ({}));
    const current = info?.result?.url || "";
    const allowed: string[] = info?.result?.allowed_updates || [];
    if (current === hook && allowed.includes("message") && !force) { webhookReady = true; return "ok"; }
    const r = await tgApi(token, "setWebhook", { url: hook, secret_token: await telegramSecret(serviceKey), allowed_updates: ["callback_query", "message"], drop_pending_updates: false });
    const body = await r.json().catch(() => ({}));
    if (r.ok && body.ok) { webhookReady = true; console.log("Telegram webhook connected:", hook); return "ok"; }
    console.error("Telegram setWebhook failed:", JSON.stringify(body));
    return String(body.description || r.status);
  } catch (e) { console.error("Telegram webhook check failed:", e); return String(e); }
}
const witaTime = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(11, 16); // Bali time HH:MM

/** ✅ Approve B2B / ❌ Reject under a B2B application. */
async function handleB2BButton(cq: any, approve: boolean, uid: string, supabaseUrl: string, serviceKey: string, token: string, answer: (t: string) => Promise<Response>) {
  const who = [cq.from?.first_name, cq.from?.username ? "@" + cq.from.username : ""].filter(Boolean).join(" ") || "admin";
  const at = witaTime();
  const ok = await setB2BStatus(supabaseUrl, serviceKey, uid, { b2b_status: approve ? "approved" : "rejected", b2b_decided_at: new Date().toISOString(), b2b_decided_by: who });
  if (!ok) { await answer("⚠️ Could not update the account"); return; }
  const label = approve ? `✅ B2B APPROVED — ${who} · ${at}` : `❌ B2B REJECTED — ${who} · ${at}`;
  await tgApi(token, "editMessageReplyMarkup", { chat_id: cq.message.chat.id, message_id: cq.message.message_id,
    reply_markup: { inline_keyboard: [[{ text: label, callback_data: "n:0" }], [{ text: approve ? "↩ Reject instead" : "↩ Approve instead", callback_data: `b${approve ? "r" : "a"}:${uid}` }]] } });
  await answer(approve ? "B2B prices are now on for this account ✅" : "B2B application rejected");
}

/* ---------- Biteship Order API activation: test orders (Mode Testing key only) ----------
   In the admin Telegram chat, send  /biteship_test  (or  /biteship_test grab  /  /biteship_test jne).
   It makes 2 test orders with the BITESHIP_TEST_KEY secret: one to mark "delivered" in the Biteship dashboard,
   and one that is cancelled straight away — the two IDs the activation form asks for. No real courier comes. */
const BITESHIP_ORDERS_URL = "https://api.biteship.com/v1/orders";
async function biteshipTestOrders(token: string, chatId: string, courierArg: string) {
  const say = (text: string) => tgApi(token, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
  const key = Deno.env.get("BITESHIP_TEST_KEY") || "";
  if (!key.startsWith("biteship_test")) {
    await say("🧪 To make Biteship test orders, first add the secret <b>BITESHIP_TEST_KEY</b> in Supabase (Edge Functions → Secrets) with your Biteship <b>Mode Testing</b> API key (it starts with <code>biteship_test.</code>). Then send /biteship_test again.");
    return;
  }
  const origin = storeCoords();
  if (!origin) { await say("⚠️ STORE_COORDINATES is not set in Supabase, so instant test orders cannot be made."); return; }
  const pick = ({ grab: ["grab", "instant"], gojek: ["gojek", "instant"], gosend: ["gojek", "instant"], jne: ["jne", "reg"] } as Record<string, string[]>)[courierArg.toLowerCase()] || ["gojek", "instant"];
  const body = (n: number) => ({
    shipper_contact_name: "Naturalife Bali", shipper_contact_phone: "08997899187", shipper_organization: "Naturalife Bali",
    origin_contact_name: "Naturalife Bali", origin_contact_phone: "08997899187", origin_address: PICKUP_ADDRESS,
    origin_postal_code: Number(ORIGIN_POSTAL_CODE), origin_coordinate: { latitude: origin.lat, longitude: origin.lng },
    destination_contact_name: "Test Customer", destination_contact_phone: "08997899187",
    destination_address: "Chill ZONE movie & lounge, Jl. Blong Keker, Jimbaran, Kuta Selatan, Badung, Bali 80361",
    destination_postal_code: 80361, destination_coordinate: { latitude: -8.8046297, longitude: 115.1466684 },
    courier_company: pick[0], courier_type: pick[1], delivery_type: "now",
    order_note: "TEST ORDER for API activation", reference_id: `NL-TEST-${Date.now()}-${n}`,
    items: [{ name: "Borodino Bread", description: "Test item", category: "food", value: 62000, quantity: 1, weight: 1000, length: 20, width: 15, height: 10 }],
  });
  const create = async (n: number) => {
    const r = await fetch(BITESHIP_ORDERS_URL, { method: "POST", headers: { "Content-Type": "application/json", authorization: key }, body: JSON.stringify(body(n)) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.success === false || !b.id) throw new Error(String(b.error || b.message || r.status));
    return b;
  };
  try {
    const a = await create(1);
    const c = await create(2);
    const cr = await fetch(`${BITESHIP_ORDERS_URL}/${c.id}/cancel`, { method: "POST", headers: { "Content-Type": "application/json", authorization: key }, body: JSON.stringify({ cancellation_reason_code: "others", cancellation_reason: "Test cancel for API activation" }) });
    const cb = await cr.json().catch(() => ({}));
    const cancelled = cr.ok && cb.success !== false;
    await say(
      `🧪 <b>Biteship test orders made</b> (${pick[0]} ${pick[1]}, Mode Testing — no real courier)\n\n` +
      `1️⃣ For <b>"delivered"</b>:\n<code>${a.id}</code>\nIn the Biteship dashboard (Mode Testing on), open this order and simulate the status up to <b>Delivered</b>.\n\n` +
      `2️⃣ For <b>"cancelled"</b>:\n<code>${c.id}</code>\n${cancelled ? "Already cancelled ✅" : "⚠️ Could not cancel it automatically (" + String(cb.error || cr.status) + ") — cancel it in the dashboard."}\n\n` +
      `Tap an ID to copy it, then paste it into the activation form.`);
  } catch (e) {
    await say("⚠️ Biteship test order failed: " + String((e as Error).message || e).slice(0, 300));
  }
}

/** A button was pressed in the admin Telegram chat. */
async function handleTelegramButton(update: any, supabaseUrl: string, serviceKey: string, token: string, chatId: string): Promise<void> {
  const msg = update?.message;
  if (msg && String(msg.chat?.id) === String(chatId) && /^\/biteship_test(@\w+)?(\s|$)/i.test(String(msg.text || ""))) {
    await biteshipTestOrders(token, chatId, String(msg.text).split(/\s+/)[1] || "gojek");
    return;
  }
  const cq = update?.callback_query;
  if (!cq) return;
  const answer = (text: string) => tgApi(token, "answerCallbackQuery", { callback_query_id: cq.id, text, show_alert: false });
  if (String(cq.message?.chat?.id) !== String(chatId)) { await answer("Not allowed"); return; }
  const bm = /^b([ar]):([0-9a-f-]{36})$/i.exec(String(cq.data || ""));
  if (bm) { await handleB2BButton(cq, bm[1] === "a", bm[2], supabaseUrl, serviceKey, token, answer); return; }
  const m = /^([vxun]):(\d{1,10})$/.exec(String(cq.data || ""));
  if (!m || m[1] === "n") { await answer(m ? "Tap ↩ Undo to change it" : ""); return; } // "n" = the result label itself
  const [, act, num] = m;
  const who = [cq.from?.first_name, cq.from?.username ? "@" + cq.from.username : ""].filter(Boolean).join(" ") || "admin";
  const at = witaTime();
  const status = act === "v" ? "paid" : act === "x" ? "failed" : "pending";
  const note = act === "v" ? `Verified PAID via Telegram by ${who} at ${at} WITA`
    : act === "x" ? `NOT RECEIVED (checked via Telegram by ${who} at ${at} WITA)` : `Verification undone via Telegram by ${who} at ${at} WITA`;
  try {
    const rows = await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${num}&select=order_number,payment_status`);
    if (!Array.isArray(rows) || !rows.length) { await answer(`Order #${num} not found`); return; }
    await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${num}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ payment_status: status, payment_reference: note, updated_at: new Date().toISOString() }),
    });
  } catch (e) {
    console.error("Telegram button could not update order:", e);
    await answer("⚠️ Could not update the order — please use admin.");
    return;
  }
  // Replace the buttons with the result (+ Undo), and leave a line in the chat for the record.
  const label = act === "v" ? `✅ VERIFIED — ${who} · ${at}` : act === "x" ? `❌ NOT RECEIVED — ${who} · ${at}` : "";
  const markup = act === "u" ? verifyButtons(num)
    : { inline_keyboard: [[{ text: label, callback_data: `n:${num}` }], [{ text: "↩ Undo", callback_data: `u:${num}` }]] };
  await tgApi(token, "editMessageReplyMarkup", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: markup });
  await answer(act === "v" ? `Order #${num} marked PAID ✅` : act === "x" ? `Order #${num} marked NOT RECEIVED ❌` : `Order #${num} back to "being verified"`);
  const line = act === "v" ? `✅ Order #${num} verified as <b>PAID</b> by ${who} (${at})`
    : act === "x" ? `❌ Order #${num}: payment <b>NOT RECEIVED</b> — marked by ${who} (${at}). The customer's invoice now says "Payment failed".`
    : `↩ Order #${num}: verification undone by ${who} (${at}) — back to "being verified".`;
  await tgApi(token, "sendMessage", { chat_id: cq.message.chat.id, text: line, parse_mode: "HTML", reply_to_message_id: cq.message.message_id });
}

function decodeProof(dataUrl: unknown): { bytes: Uint8Array; type: string } | null {
  const m = String(dataUrl ?? "").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const bin = atob(m[2]);
  if (bin.length > MAX_PROOF_BYTES) throw new Error("Proof image too large");
  return { bytes: Uint8Array.from(bin, (ch) => ch.charCodeAt(0)), type: m[1] };
}

/* ---------- next-purchase vouchers ---------- */
const VOUCHER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Unique, unguessable code for an order, e.g. "TQ8-K7M2QX". Derived from the order number with HMAC, so nothing is stored. */
async function voucherCode(secret: string, orderNumber: unknown): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("naturalife-voucher:" + String(orderNumber))));
  return "TQ" + String(orderNumber) + "-" + [...sig.slice(0, 6)].map((b) => VOUCHER_ALPHABET[b % VOUCHER_ALPHABET.length]).join("");
}

export function normalizeVoucher(raw: unknown): { code: string; kind: "tq" | "welcome"; source: string } | null {
  const code = String(raw ?? "").toUpperCase().replace(/\s+/g, "");
  const m = code.match(/^TQ(\d{1,10})-([A-Z2-9]{6})$/);
  if (m) return { code, kind: "tq", source: m[1] };
  return /^WELCOME-[A-Z2-9]{6}$/.test(code) ? { code, kind: "welcome", source: "" } : null;
}

/* ---------- members (accounts live in Supabase Auth; the browser only gets a signed member ticket) ---------- */
type Member = { uid: string; email: string; name: string; phone: string; exp: number };
const enc = new TextEncoder();
async function hmac(secret: string, msg: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
function b64url(bytes: Uint8Array): string { let s = ""; bytes.forEach((b) => (s += String.fromCharCode(b))); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function fromB64url(s: string): Uint8Array { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }

async function memberToken(secret: string, m: Omit<Member, "exp">): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify({ ...m, exp: Date.now() + MEMBER_TOKEN_DAYS * 864e5 })));
  return body + "." + hex((await hmac(secret, "naturalife-member:" + body)).slice(0, 20));
}
export async function readMemberToken(secret: string, token: unknown): Promise<Member | null> {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig || sig !== hex((await hmac(secret, "naturalife-member:" + body)).slice(0, 20))) return null;
  try {
    const m = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    return m && m.uid && m.exp > Date.now() ? m as Member : null;
  } catch (_) { return null; }
}
/* ---------- shop admin: custom delivery, discounts on/off, saved carts ---------- */
/** Only the signed member ticket counts, so this cannot be switched on from the browser. */
export const isShopAdmin = (m: Member | null): boolean => !!m && m.email.trim().toLowerCase() === SHOP_ADMIN_EMAIL;
const CUSTOM_COURIERS: Record<string, string> = { jne_regular: "JNE Regular", jne_trucking: "JNE Trucking (JTR)", gosend: "GoSend", grabexpress: "GrabExpress" };
/** The courier name as the admin typed it, without the characters that would break the "[Ongkir name: Rp …]" note. */
export function courierName(v: unknown): string {
  const t = String(v ?? "");
  return Object.hasOwn(CUSTOM_COURIERS, t) ? CUSTOM_COURIERS[t] : t.replace(/[\[\]<>:\s]+/g, " ").trim().slice(0, 40).trim();
}
/** The orders table only accepts four courier codes. Any other courier is stored as "gosend"; the typed name is what everyone sees. */
export const courierCode = (name: string): string =>
  /\bjne|\bjtr\b/i.test(name) ? (/truck|jtr/i.test(name) ? "jne_trucking" : "jne_regular") : /grab/i.test(name) ? "grabexpress" : "gosend";
/** The courier and amount typed by the admin, or null when either is missing or not valid. */
export function customShipping(chosen: Record<string, unknown> | null): ShippingService | null {
  const name = courierName(chosen?.courier), price = Number(chosen?.price);
  if (!name || !Number.isInteger(price) || price < 1 || price > MAX_CUSTOM_FEE) return null;
  const code = courierCode(name);
  return { courier: code, service: "custom", name, price, eta: "", eta_range: "", eta_unit: "", code };
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Creates or updates the admin's own open cart. A cart that already became an order is never changed. */
async function storeCart(supabaseUrl: string, serviceKey: string, id: string, uid: string, fields: Record<string, unknown>): Promise<void> {
  const row = { ...fields, updated_at: new Date().toISOString() };
  const hit = await db(supabaseUrl, serviceKey, `store_saved_carts?id=eq.${id}&member_uid=eq.${encodeURIComponent(uid)}&status=eq.open`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(row),
  });
  if (Array.isArray(hit) && hit.length) return;
  await db(supabaseUrl, serviceKey, "store_saved_carts?on_conflict=id", {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ id, member_uid: uid, ...row }),
  });
}
/** Cart lines at the price the order will use (B2B tier, promo or normal). */
async function cartLines(supabaseUrl: string, serviceKey: string, member: Member, rawItems: unknown) {
  const items = cleanItems(rawItems);
  const [products, labels, st] = await Promise.all([
    db(supabaseUrl, serviceKey, `store_catalog?select=id,name,price&id=in.(${[...new Set(items.map((i) => i.product_id))].join(",")})`),
    labelsSchema(supabaseUrl, serviceKey), b2bStatus(supabaseUrl, serviceKey, member.uid),
  ]);
  const cfg = st.status === "approved" ? await b2bConfig(supabaseUrl, serviceKey) : {};
  return items.flatMap((i) => {
    const p = (products as Array<{ id: string; name: string; price: number }>).find((x) => String(x.id) === i.product_id);
    if (!p) return [];
    const unit = b2bUnitPrice(cfg.products?.[i.product_id], i.qty) ?? promoPrice(Number(p.price), labels.promos?.[i.product_id]) ?? Number(p.price);
    return [{ product_id: i.product_id, name: p.name, qty: i.qty, unit_price: unit, line_total: unit * i.qty }];
  });
}

async function welcomeCode(secret: string, uid: string): Promise<string> {
  const sig = await hmac(secret, "naturalife-welcome:" + uid);
  return "WELCOME-" + [...sig.slice(0, 6)].map((b) => VOUCHER_ALPHABET[b % VOUCHER_ALPHABET.length]).join("");
}
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
export function isMapsLink(v: unknown): boolean {
  try {
    const u = new URL(String(v ?? "").trim());
    return u.protocol === "https:" && (/(^|\.)google\.[a-z.]{2,8}$/i.test(u.hostname) && /maps|\/place|\/@/.test(u.pathname + u.hostname) || /^(maps\.app\.goo\.gl|goo\.gl)$/i.test(u.hostname));
  } catch (_) { return false; }
}
function cleanPhone(raw: unknown): string {
  let d = String(raw ?? "").replace(/[^\d+]/g, "");
  const plus = d.startsWith("+"); d = d.replace(/\D/g, "");
  if (!plus) { if (d.startsWith("0")) d = "62" + d.slice(1); else if (d.startsWith("8")) d = "62" + d; }
  return d.length >= 9 && d.length <= 15 && !(d.startsWith("62") && d[2] !== "8") ? "+" + d : "";
}

export function memberDiscount(subtotal: number): { percent: number; amount: number } {
  const tier = MEMBER_TIERS.find(([min]) => subtotal >= min);
  return tier ? { percent: tier[1], amount: Math.round(subtotal * tier[1] / 100) } : { percent: 0, amount: 0 };
}
type Deals = { percent: number | null; shipping: boolean };
/** Discounts the shop admin picked for one order: a percentage (null = automatic by total, 0 = none) and the shipping discount.
    Returns null when the choice is not valid. "discounts_off" comes from shop pages opened before the options were clickable. */
export function chosenDeals(payload: Record<string, any>): Deals | null {
  if (payload.discounts_off === true) return { percent: 0, shipping: false };
  const d = payload.deals;
  if (d == null) return { percent: null, shipping: true };
  const percent = d.percent ?? null;
  if (typeof d !== "object" || typeof d.shipping !== "boolean" || (percent !== null && percent !== 0 && !MEMBER_TIERS.some(([, p]) => p === percent))) return null;
  return { percent, shipping: d.shipping };
}
/** The percentage discount for these choices. The admin may pick any tier, also below its minimum. */
export const dealDiscount = (deals: Deals, subtotal: number): { percent: number; amount: number } =>
  deals.percent === null ? memberDiscount(subtotal) : { percent: deals.percent, amount: Math.round(subtotal * deals.percent / 100) };
/** Discounts recorded on an order: "[Member discount 10%: -Rp 20.000]" and "[Member shipping discount: -Rp 2.000]". */
export function memberFromNotes(text: unknown): { percent: number; discount: number; shipping: number } {
  const t = String(text ?? "");
  const d = t.match(/\[Member discount (\d+)%: -Rp ([\d.]+)\]/), sh = t.match(/\[Member shipping discount: -Rp ([\d.]+)\]/);
  return { percent: d ? Number(d[1]) : 0, discount: d ? Number(d[2].replace(/\./g, "")) : 0, shipping: sh ? Number(sh[1].replace(/\./g, "")) : 0 };
}
/** What the customer pays: products − product discount + (shipping − shipping discount, once the fee is known). */
export function orderTotal(subtotal: number, discount: number, fee: number, shipDisc: number): number {
  return subtotal - discount + (fee > 0 ? Math.max(0, fee - shipDisc) : 0);
}
/** Discount recorded on old orders as "[Voucher CODE: -Rp 12.050]". */
export function voucherFromNotes(text: unknown): { code: string; discount: number } | null {
  const m = String(text ?? "").match(/\[Voucher ([A-Z0-9-]+): -Rp ([\d.]+)\]/);
  return m ? { code: m[1], discount: Number(m[2].replace(/\./g, "")) || 0 } : null;
}

type VoucherCheck = { ok: true; code: string; percent: number } | { ok: false; reason: "invalid" | "not_active" | "used" | "unavailable" | "members_only" | "not_yours" };

/** Vouchers are for signed-in members only. Welcome codes only work for the member they were issued to. */
async function checkVoucher(supabaseUrl: string, serviceKey: string, raw: unknown, member: Member | null): Promise<VoucherCheck> {
  const v = normalizeVoucher(raw);
  if (!member) return { ok: false, reason: "members_only" };
  if (!v) return { ok: false, reason: "invalid" };
  if (v.kind === "welcome" && v.code !== await welcomeCode(serviceKey, member.uid)) return { ok: false, reason: "not_yours" };
  if (v.kind === "tq" && v.code !== await voucherCode(serviceKey, v.source)) return { ok: false, reason: "invalid" };
  try {
    if (v.kind === "tq") {
      const src = await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${v.source}&select=payment_status&limit=1`);
      if (!Array.isArray(src) || !src[0]) return { ok: false, reason: "invalid" };
      if (src[0].payment_status !== "paid") return { ok: false, reason: "not_active" };
    }
    const used = await db(supabaseUrl, serviceKey, `store_orders?select=order_number&delivery_instructions=ilike.${encodeURIComponent("*[Voucher " + v.code + ":*")}&limit=1`);
    if (Array.isArray(used) && used.length) return { ok: false, reason: "used" };
  } catch (e) {
    console.error("Voucher check failed:", e);
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true, code: v.code, percent: v.kind === "welcome" ? WELCOME_PERCENT : VOUCHER_PERCENT };
}

/* ---------- signed shipping quotes ----------
   Every price shown at checkout carries a server signature. When the order arrives, a valid signature for the same
   items and delivery spot means the server uses exactly that price, so checkout, payment screen and invoice always match. */
function quoteKey(postal: string, items: unknown, dest: Coords | null): string {
  const list = cleanItems(items).map((i) => i.product_id + ":" + i.qty).sort().join(",");
  return [postal, list, dest ? dest.lat + "," + dest.lng : ""].join("|");
}
async function signQuote(secret: string, sv: ShippingService, key: string): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify({ sv, key, exp: Date.now() + QUOTE_HOURS * 36e5 })));
  return body + "." + hex((await hmac(secret, "naturalife-quote:" + body)).slice(0, 20));
}
async function readQuote(secret: string, token: unknown, key: string): Promise<ShippingService | null> {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig || sig !== hex((await hmac(secret, "naturalife-quote:" + body)).slice(0, 20))) return null;
  try {
    const q = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    if (!q || q.exp < Date.now() || q.key !== key || !q.sv || !(Number(q.sv.price) > 0)) return null;
    return q.sv as ShippingService;
  } catch (_) { return null; }
}

/* ---------- main handler ---------- */
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const tgToken0 = Deno.env.get("TELEGRAM_BOT_TOKEN"), tgChat0 = Deno.env.get("TELEGRAM_CHAT_ID"), svc0 = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), sbUrl0 = Deno.env.get("SUPABASE_URL");
  // One-time setup: open …/submit-store-order?setup=telegram in a browser to connect the Telegram buttons.
  if (req.method === "GET" && new URL(req.url).searchParams.get("setup") === "telegram") {
    if (!tgToken0 || !svc0 || !sbUrl0) return new Response("Telegram is not configured.", { status: 500 });
    const res = await ensureTelegramWebhook(tgToken0, svc0, sbUrl0, true);
    const ok = res === "ok";
    return new Response(ok ? "✅ Telegram buttons connected. You can close this page." : "❌ Could not connect Telegram: " + res,
      { status: ok ? 200 : 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  // Telegram button presses (only with the secret Telegram got at setup).
  const tgHeader = req.headers.get("x-telegram-bot-api-secret-token");
  if (req.method === "POST" && tgHeader) {
    if (!svc0 || !tgToken0 || !tgChat0 || !sbUrl0 || tgHeader !== await telegramSecret(svc0)) return new Response("forbidden", { status: 403 });
    try { await handleTelegramButton(await req.json(), sbUrl0, svc0, tgToken0, tgChat0); } catch (e) { console.error("Telegram update failed:", e); }
    return new Response("ok"); // always 200, so Telegram does not resend
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const raw = await req.text();
    if (raw.length > 2_500_000) return json({ error: "Request too large" }, 413);
    const payload = JSON.parse(raw);
    const mayCarryProof = payload.action === "paid" || (!payload.action && typeof payload.proof === "string");
    if (!mayCarryProof && raw.length > 20000) return json({ error: "Request too large" }, 413);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const biteshipKey = Deno.env.get("BITESHIP_API_KEY");

    // Shipping quote for the checkout form (no order is created).
    // Short map links (maps.app.goo.gl, goo.gl/maps, maps.apple/…) → the full link, so the checkout can read the address and pin.
    // B2B: status, prices (approved accounts only) and applying from an existing member account.
    if (payload.action === "member_status" || payload.action === "b2b_prices" || payload.action === "b2b_apply") {
      if (!supabaseUrl || !serviceKey) return json({ ok: false, error: "unavailable" }, 503);
      const m = await readMemberToken(serviceKey, payload.member_token);
      if (!m) return json({ ok: false, error: "signed_out" }, 401);
      const st = await b2bStatus(supabaseUrl, serviceKey, m.uid);
      if (payload.action === "b2b_apply") {
        const company = String(payload.b2b_company ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
        const bizType = String(payload.b2b_type ?? "").trim().slice(0, 60);
        if (company.length < 2) return json({ ok: false, error: "invalid_company" }, 400);
        if (st.status === "approved") return json({ ok: true, b2b: "approved", company: st.company });
        await setB2BStatus(supabaseUrl, serviceKey, m.uid, { company, business_type: bizType, b2b_status: "pending", b2b_applied_at: new Date().toISOString() });
        await announceB2B(m, company, bizType, m.uid);
        return json({ ok: true, b2b: "pending", company });
      }
      if (payload.action === "b2b_prices") {
        if (st.status !== "approved") return json({ ok: false, b2b: st.status, error: "not_approved" }, 403);
        const cfg = await b2bConfig(supabaseUrl, serviceKey);
        const products: Record<string, { unit: string; pack_kg?: number; tiers: Tier[] }> = {};
        for (const [id, p] of Object.entries(cfg.products ?? {})) if (p.tiers?.length) products[id] = { unit: p.unit === "kg" ? "kg" : "pack", ...(p.unit === "kg" ? { pack_kg: Number(p.pack_kg) } : {}), tiers: p.tiers.map((t) => ({ min: Number(t.min), price: Number(t.price) })) };
        return json({ ok: true, b2b: "approved", company: st.company, products }); // never the supplier costs
      }
      return json({ ok: true, b2b: st.status, company: st.company, admin: isShopAdmin(m) });
    }

    // Shop admin: record what the customer is about to buy (saved automatically during checkout, before any order exists).
    if (payload.action === "save_cart") {
      if (!supabaseUrl || !serviceKey) return json({ ok: false, error: "unavailable" }, 503);
      const m = await readMemberToken(serviceKey, payload.member_token);
      if (!m) return json({ ok: false, error: "signed_out" }, 401);
      if (!isShopAdmin(m)) return json({ ok: false, error: "admin_only" }, 403);
      if (!UUID_RE.test(String(payload.cart_id ?? ""))) return json({ ok: false, error: "invalid_cart" }, 400);
      try { cleanItems(payload.items); } catch (_) { return json({ ok: false, error: "invalid_items" }, 400); }
      const lines = await cartLines(supabaseUrl, serviceKey, m, payload.items);
      const subtotal = lines.reduce((sum, l) => sum + l.line_total, 0);
      const deals = chosenDeals(payload), pickup = payload.fulfillment === "pickup";
      if (!deals) return json({ ok: false, error: "invalid_deals" }, 400);
      const d = payload.delivery && typeof payload.delivery === "object" ? payload.delivery : null;
      const custom = d?.service === "custom", cs = custom ? customShipping(d) : null;
      const fee = pickup ? 0 : custom ? cs?.price ?? null : Number.isInteger(d?.price) && d.price > 0 && d.price <= MAX_CUSTOM_FEE ? d.price : null;
      const tier = dealDiscount(deals, subtotal);
      const shipDisc = !deals.shipping || pickup || !fee ? 0 : Math.min(MEMBER_SHIPPING_DISCOUNT, fee);
      const text = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
      await storeCart(supabaseUrl, serviceKey, String(payload.cart_id), m.uid, {
        customer_name: text(payload.customer_name, 80), phone: text(payload.phone, 22), address: pickup ? "" : text(payload.address, 500), items: lines,
        subtotal, discounts_enabled: deals.percent !== 0 || (deals.shipping && !pickup), discount_percent: tier.percent, discount: tier.amount,
        courier: pickup ? "Self pickup" : custom ? courierName(d.courier) : text(d?.name, 60), delivery_custom: !pickup && custom,
        delivery_fee: fee, shipping_discount: shipDisc, total: orderTotal(subtotal, tier.amount, fee ?? 0, shipDisc),
      });
      return json({ ok: true });
    }

    if (payload.action === "map_link") {
      const t0 = Date.now();
      const url = await resolveMapLink(String(payload.url ?? "")).catch((e) => { console.error("map_link:", e); return ""; });
      const ms = Date.now() - t0;
      console.log("map_link resolved in", ms, "ms:", url ? url.slice(0, 120) : "(failed)");
      // Answer at once: the browser looks up the pin itself (OpenStreetMap is slow/limited from cloud servers).
      return json(url ? { ok: true, url, ms, v: VERSION } : { ok: false, error: "Link not recognised", ms, v: VERSION }, url ? 200 : 400);
    }

    if (payload.action === "map_coords") {
      const t0 = Date.now();
      const c = await placeCoords(String(payload.url ?? "")).catch((e) => { console.warn("map_coords:", e); return null; });
      console.log("map_coords in", Date.now() - t0, "ms:", c ? `${c.lat},${c.lng}` : "(none)");
      return json(c ? { ok: true, ...c, ms: Date.now() - t0, v: VERSION } : { ok: false, ms: Date.now() - t0, v: VERSION }, c ? 200 : 404);
    }

    if (payload.action === "rates") {
      if (!supabaseUrl || !serviceKey || !biteshipKey) {
        const missing = [!supabaseUrl && "SUPABASE_URL", !serviceKey && "SUPABASE_SERVICE_ROLE_KEY", !biteshipKey && "BITESHIP_API_KEY"].filter(Boolean).join(", ");
        return json({ ok: false, error: "Shipping rates are not configured", reason: "Missing secret: " + missing, v: VERSION }, 503);
      }
      try {
        const dest = parseCoords(payload.latitude, payload.longitude);
        const postal = String(payload.postal_code ?? "");
        const [rates, instantOnly] = await Promise.all([getRates(supabaseUrl, serviceKey, biteshipKey, postal, payload.items, dest), instantOnlyInCart(supabaseUrl, serviceKey, payload.items)]);
        const grams = rates.grams;
        // Frozen / chilled items: only instant couriers (GoSend / GrabExpress), never JNE.
        const services = instantOnly.length ? rates.services.filter((sv) => isInstantCourier(sv.code)) : rates.services;
        const key = quoteKey(postal, payload.items, dest);
        const signed = await Promise.all(services.map(async (sv) => ({ ...sv, quote: await signQuote(serviceKey, sv, key) })));
        return json({ ok: true, services: signed, weight_grams: grams, instant: !!storeCoords(), pinned: !!dest, instant_only: instantOnly, biteship: biteshipKey.startsWith("biteship_test") ? "test" : "live", v: VERSION });
      } catch (e) {
        console.error("Shipping rates error:", e);
        const reason = String((e as Error)?.message ?? e).replace(/biteship_(live|test)\.[A-Za-z0-9._-]+/g, "[key]").slice(0, 300);
        return json({ ok: false, error: "Shipping rates unavailable", reason, v: VERSION }, 502);
      }
    }

    // Invoice page data, and "I have paid" reports from the customer.
    if (payload.action === "invoice" || payload.action === "paid") {
      if (!supabaseUrl || !serviceKey) return json({ ok: false, error: "Service is not configured" }, 503);
      const num = String(payload.order_number ?? "");
      if (!/^\d{1,12}$/.test(num) || String(payload.token ?? "") !== await orderToken(serviceKey, num)) {
        return json({ ok: false, error: "Invalid invoice link" }, 403);
      }
      const order = await loadOrder(supabaseUrl, serviceKey, num);
      if (!order) return json({ ok: false, error: "Order not found" }, 404);
      if (payload.action === "invoice") {
        return json({ ok: true, order, v: VERSION });
      }

      // action === "paid"
      const tgToken = Deno.env.get("TELEGRAM_BOT_TOKEN"), tgChat = Deno.env.get("TELEGRAM_CHAT_ID");
      if (order.payment_status === "paid") return json({ ok: true, status: "paid", already: true });
      let proof: { bytes: Uint8Array; type: string } | null = null;
      try { proof = decodeProof(payload.proof); } catch (_) { return json({ ok: false, error: "Proof image too large" }, 413); }
      if (!proof) return json({ ok: false, error: "Proof of payment is required", reason: "proof" }, 400); // required since Dec 2026
      const method = PAYMENT_LABEL[String(payload.method)] ? String(payload.method) : String(order.payment_method || "");
      if (order.payment_status !== "pending") {
        await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${encodeURIComponent(num)}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ payment_status: "pending", payment_reference: `Customer reported ${PAYMENT_LABEL[method] || method} payment on ${new Date().toISOString()}`, updated_at: new Date().toISOString() }),
        });
      }
      const feeKnown = order.delivery_fee > 0 || order.pickup;
      const amount = orderTotal(order.subtotal, order.discount, order.delivery_fee, order.shipping_discount);
      const link = invoiceUrl(num, await orderToken(serviceKey, num));
      const text = [
        `💸 <b>PAYMENT REPORTED — ORDER #${esc(num)}</b>`,
        `Customer: ${esc(order.customer_name)}`,
        `WhatsApp: ${esc(order.phone)}`,
        `Method: ${esc(PAYMENT_LABEL[method] || method || "-")}`,
        `Amount to check: <b>${rupiah(amount)}</b>${order.pickup ? " (self pickup)" : feeKnown ? " (incl. delivery)" : " (delivery fee not confirmed yet)"}`,
        proof ? "Proof of payment: attached" : "Proof of payment: not uploaded",
        `<a href="${esc(link)}">Open invoice</a>`,
        "",
        method === "qris" ? "Please verify in GoPay Merchant, then tap ✅ Verified below (or ❌ Not received)." : "Please verify in Bank Jago, then tap ✅ Verified below (or ❌ Not received).",
      ].join("\n");
      const sent = tgToken && tgChat ? await telegram(tgToken, tgChat, text, proof ?? undefined, verifyButtons(num)) : false;
      if (tgToken) await ensureTelegramWebhook(tgToken, serviceKey, supabaseUrl);
      return json({ ok: true, status: "pending", telegram_notified: sent });
    }

    // Checkout: is this voucher code usable?
    if (payload.action === "voucher") {
      if (!supabaseUrl || !serviceKey) return json({ ok: false, reason: "unavailable" }, 503);
      return json({ ok: false, reason: "retired" });
    }

    // Membership: sign up / sign in. Returns a signed member ticket (never a database session).
    if (payload.action === "member_signup" || payload.action === "member_login") {
      if (!supabaseUrl || !serviceKey) return json({ ok: false, error: "unavailable" }, 503);
      const email = String(payload.email ?? "").trim().toLowerCase();
      const password = String(payload.password ?? "");
      if (!EMAIL_RE.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
      if (password.length < 8 || password.length > 72) return json({ ok: false, error: "weak_password" }, 400);
      const authHeaders = { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
      let user: { id: string; email: string; user_metadata?: Record<string, unknown> };
      if (payload.action === "member_signup") {
        if (payload.website) return json({ ok: false, error: "invalid" }, 400); // honeypot
        if (email === SHOP_ADMIN_EMAIL) return json({ ok: false, error: "email_exists" }, 400); // emails are not verified at sign-up: nobody may register the admin's
        const name = String(payload.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
        const phone = cleanPhone(payload.phone);
        const mapsLink = String(payload.maps_link ?? "").trim().slice(0, 500);
        const addressDetail = String(payload.address_detail ?? "").trim().slice(0, 160);
        if (name.length < 2) return json({ ok: false, error: "invalid_name" }, 400);
        if (!phone) return json({ ok: false, error: "invalid_phone" }, 400);
        if (!isMapsLink(mapsLink)) return json({ ok: false, error: "invalid_maps" }, 400);
        const company = String(payload.b2b_company ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
        const bizType = String(payload.b2b_type ?? "").trim().slice(0, 60);
        const r = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
          method: "POST", headers: authHeaders,
          body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { role: "member", name, phone, maps_link: mapsLink, address_detail: addressDetail, joined_at: new Date().toISOString(),
            ...(company ? { company, business_type: bizType, b2b_status: "pending", b2b_applied_at: new Date().toISOString() } : {}) } }),
        });
        const body = await r.json().catch(() => ({}));
        if (!r.ok) {
          const msg = JSON.stringify(body).toLowerCase();
          console.error("Member signup failed:", r.status, msg.slice(0, 300));
          return json({ ok: false, error: /already|exists|registered/.test(msg) ? "email_exists" : /password/.test(msg) ? "weak_password" : "unavailable" }, r.status === 422 || r.status === 400 ? 400 : 502);
        }
        user = (body.user ?? body);
        const tgToken = Deno.env.get("TELEGRAM_BOT_TOKEN"), tgChat = Deno.env.get("TELEGRAM_CHAT_ID");
        if (tgToken && tgChat) await telegram(tgToken, tgChat, [
          "🌿 <b>NEW MEMBER</b>", `Name: ${esc(name)}`, `WhatsApp: ${esc(phone)}`, `Email: ${esc(email)}`,
          `Location: <a href="${esc(mapsLink)}">Google Maps</a>`, addressDetail ? `Details: ${esc(addressDetail)}` : null,
        ].filter((l) => l !== null).join("\n"));
        if (company) await announceB2B({ name, email, phone }, company, bizType, String((body.user ?? body).id));
      } else {
        const r = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, { method: "POST", headers: authHeaders, body: JSON.stringify({ email, password }) });
        const body = await r.json().catch(() => ({}));
        if (!r.ok || !body.user) return json({ ok: false, error: "wrong_login" }, 401);
        user = body.user;
        if ((user.user_metadata || {}).role !== "member") return json({ ok: false, error: "wrong_login" }, 401);
      }
      const meta = user.user_metadata || {};
      const member = { uid: String(user.id), email: String(user.email || email), name: String(meta.name || ""), phone: String(meta.phone || "") };
      return json({ ok: true, token: await memberToken(serviceKey, member), member, b2b: String(meta.b2b_status || "none"), company: String(meta.company || ""), tiers: MEMBER_TIERS.map(([min, percent]) => ({ min, percent })), shipping_discount: MEMBER_SHIPPING_DISCOUNT });
    }

    // Honeypot field for basic bot filtering.
    if (payload.website) return json({ ok: true });

    const required = ["customer_name", "phone", "items"];
    if (required.some((k) => payload[k] == null)) {
      return json({ error: "Missing required order fields" }, 400);
    }
    if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 50) {
      return json({ error: "Invalid order items" }, 400);
    }
    // An order only becomes valid when the customer presses "Payment has been made".
    if (payload.payment_confirmed !== true) {
      return json({ error: "Payment confirmation required" }, 400);
    }

    const telegramToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const telegramChatId = Deno.env.get("TELEGRAM_CHAT_ID");
    if (!supabaseUrl || !serviceKey || !telegramToken || !telegramChatId) {
      console.error("Missing required function environment configuration");
      return json({ error: "Order service is not configured" }, 500);
    }

    let proof: { bytes: Uint8Array; type: string } | null = null;
    try { proof = decodeProof(payload.proof); } catch (_) { return json({ error: "Proof image too large", reason: "proof" }, 413); }
    if (!proof) return json({ error: "Proof of payment is required", reason: "proof" }, 400); // required since Dec 2026
    const reportedAmount = Math.max(0, Math.round(Number(payload.reported_amount) || 0));
    const method = PAYMENT_LABEL[String(payload.payment_method)] ? String(payload.payment_method) : "qris";
    payload.payment_method = method;

    // Custom delivery and "discounts off" are for the shop admin only. Checked before anything is saved.
    const member = await readMemberToken(serviceKey, payload.member_token);
    const shopAdmin = isShopAdmin(member);
    const wantsCustom = payload.fulfillment !== "pickup" && payload.shipping?.service === "custom";
    if ((wantsCustom || payload.discounts_off === true || payload.deals != null) && !shopAdmin) {
      const msg = "Custom delivery and discount settings are for the shop admin. Please sign in again.";
      return json({ error: msg, reason: "admin_only", detail: msg, v: VERSION }, 403);
    }
    const customShip = wantsCustom ? customShipping(payload.shipping) : null;
    if (wantsCustom && !customShip) {
      const msg = "Enter the courier and the delivery amount.";
      return json({ error: msg, reason: "custom_delivery", detail: msg, v: VERSION }, 400);
    }
    const deals = chosenDeals(payload);
    if (!deals) {
      const msg = "The chosen discount is not valid. Please choose it again.";
      return json({ error: msg, reason: "deals", detail: msg, v: VERSION }, 400);
    }
    const savedCartId = shopAdmin && UUID_RE.test(String(payload.saved_cart_id ?? "")) ? String(payload.saved_cart_id) : "";

    // Self pickup: no courier, no delivery fee, no address needed.
    const pickup = payload.fulfillment === "pickup";
    let pickupTime = "";
    if (pickup) {
      delete payload.shipping;
      payload.address = "Self pickup — " + PICKUP_ADDRESS;
      payload.city = "Denpasar, Bali";
      payload.postal_code = ORIGIN_POSTAL_CODE;
      // The orders table only accepts jne_regular / jne_trucking / gosend / grabexpress (store_orders_preferred_courier_check),
      // so pickup orders use the default code and are marked by the "[Self pickup: …]" line below (admin + Telegram show SELF PICKUP).
      payload.preferred_courier = "jne_regular";
      const pt = String(payload.pickup_time ?? "ASAP");
      pickupTime = /^([01]\d|2[0-3]):[0-5]\d(\+1)?$/.test(pt) ? pt : "ASAP";
      payload.delivery_instructions = [`[Self pickup: ${PICKUP_ADDRESS}]`, pickupTime === "ASAP" ? "[Pickup: immediately]" : `[Pickup time: ${pickupTime.replace("+1", " tomorrow")}]`, String(payload.delivery_instructions ?? "").trim()].filter(Boolean).join("\n");
    }
    // WhatsApp is optional for self pickup (guests may leave it empty).
    const noPhone = !String(payload.phone ?? "").trim();
    if (noPhone && !pickup) return json({ error: "WhatsApp number is required for delivery" }, 400);
    if (noPhone) payload.phone = "-";
    const pin = pickup ? null : parseCoords(payload.latitude, payload.longitude);
    // Re-quote the chosen shipping service on the server, so the price cannot be changed in the browser.
    let shipping: ShippingService | null = customShip;
    const chosen = !customShip && payload.shipping && typeof payload.shipping === "object" ? payload.shipping : null;
    // The postal code the price was calculated for (the address field can be empty when no village was picked).
    const quotePostal = /^\d{5}$/.test(String(chosen?.postal ?? "")) ? String(chosen!.postal) : String(payload.postal_code ?? "");
    if (chosen && chosen.quote) {
      try {
        const sv = await readQuote(serviceKey, chosen.quote, quoteKey(quotePostal, payload.items, pin));
        if (sv && sv.courier === String(chosen.courier) && sv.service === String(chosen.service)) shipping = sv;
        else console.error("Shipping quote not accepted (expired, changed cart or changed address):", JSON.stringify({ courier: chosen.courier, service: chosen.service }));
      } catch (e) { console.error("Shipping quote check failed:", e); }
    }
    if (chosen && !shipping && biteshipKey) {
      try {
        const { services } = await getRates(supabaseUrl, serviceKey, biteshipKey, quotePostal, payload.items, pin);
        shipping = services.find((s) => s.courier === String(chosen.courier) && s.service === String(chosen.service)) ?? null;
        if (!shipping) console.error("Chosen shipping service no longer available:", JSON.stringify(chosen));
      } catch (e) {
        console.error("Shipping re-quote failed, order continues with fee pending:", e);
      }
    }
    if (member) payload.delivery_instructions = [String(payload.delivery_instructions ?? "").trim(), `[Member: ${member.name} <${member.email}>]`].filter(Boolean).join("\n");
    for (const k of ["shipping", "fulfillment", "pickup_time", "action", "proof", "payment_confirmed", "reported_amount", "latitude", "longitude", "voucher_code", "member_token", "discounts_off", "deals", "saved_cart_id"]) delete payload[k];
    const pinLink = pin ? `https://maps.google.com/?q=${pin.lat},${pin.lng}` : "";
    if (shipping) {
      payload.preferred_courier = shipping.code;
      const eta = etaLabel(shipping);
      const line = `[Ongkir ${shipping.name}: ${rupiah(shipping.price)}${eta ? ", estimasi " + eta : ""}]`;
      payload.delivery_instructions = [line, String(payload.delivery_instructions ?? "").trim()].filter(Boolean).join("\n");
    }
    if (pin) payload.delivery_instructions = [String(payload.delivery_instructions ?? "").trim(), `[Pin lokasi: ${pinLink}]`].filter(Boolean).join("\n");
    const dealNotes = [deals.percent === null ? "" : deals.percent ? `${deals.percent}% discount chosen` : "no member discount", deals.shipping || pickup ? "" : "no shipping discount"].filter(Boolean);
    const adminLine = [customShip ? `custom delivery ${customShip.name} ${rupiah(customShip.price)}` : "", ...dealNotes].filter(Boolean).join(", ");
    if (adminLine) payload.delivery_instructions = [String(payload.delivery_instructions ?? "").trim(), `[Admin order: ${adminLine}]`].filter(Boolean).join("\n");
    if (!pickup) {
      const frozen = await instantOnlyInCart(supabaseUrl, serviceKey, payload.items);
      if (frozen.length && !isInstantCourier(String(payload.preferred_courier ?? ""))) {
        const msg = "These items can only be sent by GoSend / GrabExpress or picked up: " + frozen.join(", ");
        return json({ error: msg, reason: "instant_only", detail: msg, items: frozen, v: VERSION }, 400);
      }
      if (frozen.length) payload.delivery_instructions = [String(payload.delivery_instructions ?? "").trim(), `[Instant only: ${frozen.join(", ")}]`].filter(Boolean).join("\n");
    }

    const placeOrder = () => fetch(`${supabaseUrl}/rest/v1/rpc/place_store_order_secure`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": serviceKey,
        "Authorization": `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ p_order: payload }),
    });
    let rpc = await placeOrder();
    let rpcText = await rpc.text();
    // The database only accepts its own courier codes, and may refuse an empty phone. Adjust and try again
    // (self pickup stays marked by the "[Self pickup: …]" line in the notes, so admin and Telegram still show it).
    let courierStep = 0, phoneStep = 0;
    for (let i = 0; i < 5 && !rpc.ok; i++) {
      const stockProblem = /stock|availab|insufficient|quantity/i.test(rpcText);
      if (pickup && /courier/i.test(rpcText) && courierStep < 2) {
        courierStep++;
        if (courierStep === 1) delete payload.preferred_courier; else payload.preferred_courier = "jne_regular";
        console.warn("Database refused the pickup courier code, retrying with", payload.preferred_courier ?? "(none)");
      } else if (noPhone && !stockProblem && phoneStep < 2) {
        payload.phone = ["Not provided", "0000000000"][phoneStep++];
        console.warn("Database refused an empty phone, retrying with placeholder:", payload.phone);
      } else break;
      rpc = await placeOrder();
      rpcText = await rpc.text();
    }

    if (!rpc.ok) {
      console.error("Order RPC rejected request:", rpc.status, rpcText);
      // The customer says they already paid, so the admin must hear about it even though the order failed.
      const warning = [
        "⚠️ <b>PAYMENT REPORTED BUT THE ORDER COULD NOT BE SAVED</b>",
        `Customer: ${esc(payload.customer_name)}`,
        `WhatsApp: ${esc(payload.phone)}`,
        `Address: ${esc(payload.address || "-")}, ${esc(payload.city || "")} ${esc(payload.postal_code || "")}`,
        `Method: ${esc(PAYMENT_LABEL[method])}`,
        `Amount the customer saw: ${rupiah(reportedAmount)}`,
        `Items: ${esc(payload.items.map((i: CartItem) => `${i.product_id} × ${i.qty}`).join(", "))}`,
        `Reason: ${esc(rpcText.slice(0, 200))}`,
        proof ? "Proof of payment: attached" : "Proof of payment: not uploaded",
        "",
        "Please check the payment and contact the customer on WhatsApp.",
      ].join("\n");
      const warned = await telegram(telegramToken, telegramChatId, warning);
      if (proof) await telegram(telegramToken, telegramChatId, "Proof of payment (order not saved) — " + esc(payload.customer_name), proof);
      // Tell the customer why (short and safe), e.g. not enough stock left.
      let dbMsg = "";
      try { const j = JSON.parse(rpcText); dbMsg = String(j.message || j.error || j.hint || ""); } catch { dbMsg = rpcText; }
      const stock = /stock|availab|insufficient|quantity|habis/i.test(dbMsg);
      return json({ error: "Could not place order. Please check product availability and details.", reason: stock ? "stock" : "other",
        detail: dbMsg.replace(/[<>]/g, "").slice(0, 160), payment_reported: warned }, 400);
    }

    const order = JSON.parse(rpcText);
    // Promo prices (admin → Products → Promo price): the order is saved at normal prices, then the promo is applied here.
    // Prices after saving: approved B2B accounts get their bulk tier prices (never promo); everyone else gets promo prices.
    let promo = { saving: 0, lines: [] as string[], costs: {} as Record<string, { name: string; qty: number; unit: number }> };
    let b2b: { company: string; costTotal: number; missing: string[]; minMargin: number } | null = null;
    try {
      const st = member ? await b2bStatus(supabaseUrl, serviceKey, member.uid).catch(() => null) : null; // a lookup problem must not block promo prices
      if (st && st.status === "approved") {
        const cfg = await b2bConfig(supabaseUrl, serviceKey);
        // Products with B2B bulk prices use them (no promo); products without B2B prices keep the normal shop price, promo included.
        const promos: Record<string, Promo> = (await labelsSchema(supabaseUrl, serviceKey)).promos ?? {};
        promo = await repriceItems(supabaseUrl, serviceKey, order.order_number, payload.items, (id, normal, qty) => b2bUnitPrice(cfg.products?.[id], qty) ?? promoPrice(normal, promos[id]));
        const costs = await supplierCosts(cfg);
        const missing: string[] = [];
        let costTotal = 0;
        for (const [id, it] of Object.entries(promo.costs)) { if (costs[id]) costTotal += costs[id] * it.qty; else missing.push(it.name); }
        b2b = { company: st.company, costTotal, missing, minMargin: Number(cfg.min_margin ?? 10) };
      } else {
        const promos: Record<string, Promo> = (await labelsSchema(supabaseUrl, serviceKey)).promos ?? {};
        if (Object.keys(promos).length) promo = await repriceItems(supabaseUrl, serviceKey, order.order_number, payload.items, (id, normal) => promoPrice(normal, promos[id]));
      }
    } catch (e) { console.error("Promo / B2B prices not applied:", e); }

    const subtotal = Number(order.subtotal) - promo.saving;
    const deliveryFee = shipping ? shipping.price : 0;
    const tier = member ? dealDiscount(deals, subtotal) : { percent: 0, amount: 0 };
    const discount = tier.amount;
    const shipDisc = member && !pickup && deals.shipping ? MEMBER_SHIPPING_DISCOUNT : 0; // applied to the fee (now, or when admin confirms it)
    const shipDiscNow = Math.min(shipDisc, deliveryFee);
    const total = orderTotal(subtotal, discount, deliveryFee, shipDisc);
    const voucherLine = [
      b2b ? `[B2B: ${b2b.company || "approved account"}]` : promo.saving ? `[Promo: -Rp ${promo.saving.toLocaleString("id-ID")}]` : "",
      discount ? `[Member discount ${tier.percent}%: -Rp ${discount.toLocaleString("id-ID")}]` : "",
      shipDisc ? `[Member shipping discount: -Rp ${shipDisc.toLocaleString("id-ID")}]` : "",
    ].filter(Boolean).join("\n");

    // Save shipping fee, new total and "payment reported" on the order.
    let saved = false;
    try {
      await db(supabaseUrl, serviceKey, `store_orders?order_number=eq.${encodeURIComponent(String(order.order_number))}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          ...(shipping || pickup ? { delivery_fee: deliveryFee } : {}),
          ...(promo.saving ? { subtotal } : {}),
          ...(shipping || pickup || discount || shipDisc || promo.saving ? { total } : {}),
          ...(voucherLine ? { delivery_instructions: [String(payload.delivery_instructions ?? "").trim(), voucherLine].filter(Boolean).join("\n") } : {}),
          payment_status: "pending",
          payment_reference: `Customer reported ${PAYMENT_LABEL[method]} payment on ${new Date().toISOString()}`,
          updated_at: new Date().toISOString(),
        }),
      });
      saved = true;
    } catch (e) {
      console.error("Could not update order after placing it:", e);
    }

    // Shop admin: the saved cart becomes this order (never blocks the order itself).
    if (savedCartId && member) {
      try {
        const lines = await cartLines(supabaseUrl, serviceKey, member, payload.items);
        await storeCart(supabaseUrl, serviceKey, savedCartId, member.uid, {
          status: "ordered", order_number: String(order.order_number), customer_name: String(payload.customer_name ?? "").slice(0, 80), phone: String(payload.phone ?? "").slice(0, 22),
          address: pickup ? "" : String(payload.address ?? "").slice(0, 500), items: lines, subtotal, discounts_enabled: deals.percent !== 0 || (deals.shipping && !pickup), discount_percent: tier.percent, discount,
          courier: pickup ? "Self pickup" : shipping?.name ?? String(payload.preferred_courier ?? ""), delivery_custom: !!customShip,
          delivery_fee: shipping || pickup ? deliveryFee : null, shipping_discount: shipDiscNow, total,
        });
      } catch (e) { console.error("Saved cart not marked as ordered:", e); }
    }

    const token = await orderToken(serviceKey, order.order_number);
    const invoiceLink = invoiceUrl(order.order_number, token);
    const courier = pickup ? "🏬 SELF PICKUP at the store" : customShip ? `${customShip.name} (custom)` : shipping ? `${shipping.name} (${etaLabel(shipping)})` : (payload.preferred_courier || "To be confirmed");
    const message = [
      `🛒 <b>NEW ORDER #${esc(order.order_number)} — PAYMENT REPORTED</b>${pickup ? "\n🏬 <b>SELF PICKUP</b> — customer collects at the store\n⏰ <b>Pickup: " + (pickupTime === "ASAP" ? "IMMEDIATELY (prepare now)" : "at " + pickupTime.replace("+1", " TOMORROW")) + "</b>" : ""}`,
      `Customer: ${esc(payload.customer_name)}`,
      noPhone ? "WhatsApp: not provided (guest pickup — customer will come to the store)" : `WhatsApp: ${esc(payload.phone)}`,
      member ? `Member: ✅ ${esc(member.email)}` : "Member: guest",
      `Courier: ${esc(courier)}`,
      pickup ? null : `Address: ${esc(payload.address || "Not provided")}`,
      pickup ? null : `City: ${esc(payload.city || "Bali")} ${esc(payload.postal_code || "")}`,
      pin ? `Map pin: <a href="${esc(pinLink)}">${pin.lat}, ${pin.lng}</a>` : null,
      `Payment: ${esc(PAYMENT_LABEL[method])}`,
      b2b ? `🏢 <b>B2B ORDER — ${esc(b2b.company || "approved account")}</b>${promo.lines.length ? "\n   " + promo.lines.map(esc).join("\n   ") : ""}`
        : promo.saving ? `🏷 Promo: -${rupiah(promo.saving)}\n   ${promo.lines.map(esc).join("\n   ")}` : null,
      `Subtotal${b2b ? " (B2B prices)" : promo.saving ? " (promo prices)" : ""}: ${rupiah(subtotal)}`,
      discount ? `Member discount ${tier.percent}%: -${rupiah(discount)}` : null,
      dealNotes.length ? `Set by admin: ${dealNotes.join(", ")}` : null,
      pickup ? "Delivery fee: none (self pickup)" : shipping ? `Delivery fee: ${rupiah(deliveryFee)} (${customShip ? "custom, set by admin" : "Biteship"})` : "Delivery fee: to be confirmed (customer paid products only)",
      shipDisc ? (shipping ? `Member shipping discount: -${rupiah(shipDiscNow)}` : `Member shipping discount: -${rupiah(shipDisc)} (take it off the fee when you confirm it)`) : null,
      `<b>Amount to check: ${rupiah(total)}</b>`,
      b2b ? (() => {
        const revenue = subtotal - discount - (shipping ? shipDiscNow : shipDisc);
        if (!b2b.costTotal) return "💡 Profit check: supplier cost not linked yet (admin → Products → Edit → B2B prices).";
        const profit = revenue - b2b.costTotal, pct = Math.round(profit / b2b.costTotal * 100);
        return `${profit < 0 ? "⚠️ LOSS" : pct < b2b.minMargin ? "⚠️ Low margin" : "💰 Est. profit"}: ${rupiah(profit)} (${pct}% over cost ${rupiah(b2b.costTotal)})` +
          (b2b.missing.length ? `\n   cost unknown for: ${esc(b2b.missing.join(", "))}` : "");
      })() : null,
      reportedAmount && reportedAmount !== total ? `⚠️ Customer was shown ${rupiah(reportedAmount)}` : null,
      proof ? "Proof of payment: attached below" : "Proof of payment: not uploaded",
      saved ? null : "⚠️ Payment status/fee could not be saved on the order — please update it in admin.",
      `<a href="${esc(invoiceLink)}">Open invoice</a>`,
      "",
      method === "qris"
        ? "Check the payment in GoPay Merchant, then tap ✅ Verified below (or ❌ Not received)."
        : "Check the payment in Bank Jago, then tap ✅ Verified below (or ❌ Not received).",
    ].filter((l) => l !== null).join("\n");

    const telegramSent = await telegram(telegramToken, telegramChatId, message, undefined, verifyButtons(order.order_number));
    await ensureTelegramWebhook(telegramToken, serviceKey, supabaseUrl); // buttons work without any setup step
    if (proof) await telegram(telegramToken, telegramChatId, `Proof of payment — order #${esc(order.order_number)}`, proof);

    return json({
      ok: true,
      order_number: order.order_number,
      subtotal,
      delivery_fee: deliveryFee,
      discount,
      discount_percent: tier.percent,
      shipping_discount: shipping ? shipDiscNow : shipDisc,
      voucher_applied: !!discount,
      total,
      shipping_confirmed: !!shipping || pickup,
      fulfillment: pickup ? "pickup" : "delivery",
      ...(pickup ? { pickup_time: pickupTime } : {}),
      payment_status: "pending",
      token,
      invoice_url: invoiceLink,
      telegram_notified: telegramSent,
    }, 201);
  } catch (e) {
    console.error("Unexpected order submission error:", e);
    return json({ error: "Unexpected order service error" }, 500);
  }
});