/* Naturalife Bali — product diet labels (VGN, VGT, GF …) and pack size, shared by the shop and the admin.
   Labels chosen in the admin (Products → Edit → Diet labels) are saved in store_homepage_pages
   (slug "product-labels") and always win. Products without a saved choice get a suggestion from the
   product name + category, based on what the food normally contains. */
(() => {
  "use strict";
  const URL_ = "https://fvxbssqitctrdmxysiqb.supabase.co";
  const KEY = "sb_publishable_2O8WRCv_BAhL7BEVtnTgfQ_GfGzIgFR";
  const SLUG = "product-labels";

  /* ORDER below = order on the card. */
  const DEFS = {
    VGN:   { en: "Vegan",            id: "Vegan",            ru: "Веган",           tone: "green" },
    VGT:   { en: "Vegetarian",       id: "Vegetarian",       ru: "Вегетарианское",  tone: "green" },
    GF:    { en: "Gluten-free",      id: "Bebas gluten",     ru: "Без глютена",     tone: "gold" },
    DF:    { en: "Dairy-free",       id: "Bebas susu",       ru: "Без молочных",    tone: "gold" },
    SF:    { en: "No added sugar",   id: "Tanpa gula tambahan", ru: "Без сахара",   tone: "gold" },
    DAIRY: { en: "Contains dairy",   id: "Mengandung susu",  ru: "Содержит молоко", tone: "blue" },
    EGG:   { en: "Contains egg",     id: "Mengandung telur", ru: "Содержит яйца",   tone: "blue" },
    NUTS:  { en: "Contains nuts",    id: "Mengandung kacang", ru: "Содержит орехи", tone: "blue" },
    GLU:   { en: "Contains gluten",  id: "Mengandung gluten", ru: "Содержит глютен", tone: "blue" },
    MEAT:  { en: "Contains meat",    id: "Mengandung daging", ru: "Содержит мясо",  tone: "red" },
    FISH:  { en: "Fish / seafood",   id: "Ikan / seafood",   ru: "Рыба / морепродукты", tone: "red" }
  };
  const ORDER = ["VGN", "VGT", "MEAT", "FISH", "GF", "DF", "SF", "DAIRY", "EGG", "NUTS", "GLU"];

  /* What a food normally contains. Matched on whole words of the product name + category only
     (descriptions mention serving ideas like "with butter", which would give wrong labels). */
  const W = list => new RegExp("(^|[^a-zа-яё])(" + list.join("|") + ")(?=$|[^a-zа-яё])", "i");
  const RULES = {
    meat: W(["chicken", "ayam", "beef", "sapi", "pork", "babi", "lamb", "kambing", "turkey", "duck", "bebek", "sausages?", "sosis", "ham", "bacon", "salami", "meat", "daging", "pelmeni", "khinkali", "manti", "chebureki?", "kebab", "мясо", "курица", "говядина", "свинина", "пельмени"]),
    fish: W(["fish", "ikan", "salmon", "tuna", "shrimps?", "prawns?", "udang", "caviar", "herring", "mackerel", "cod", "crab", "squid", "cumi", "seafood", "рыба", "икра", "сельдь", "лосось"]),
    dairy: W(["cheese", "keju", "milk", "susu", "butter", "ghee", "cream", "krim", "yogh?urt", "kefir", "tvorog", "cottage", "quark", "smetana", "sour cream", "ryazhenka", "syrniki", "condensed milk", "paneer", "сыр", "молоко", "творог", "сметана", "кефир", "масло сливочное"]),
    egg: W(["eggs?", "telur", "syrniki", "mayonnaise", "mayo", "meringue", "яйц[оа]", "майонез"]),
    honey: W(["honey", "madu", "мёд", "мед"]),
    nuts: W(["almonds?", "cashews?", "walnuts?", "hazelnuts?", "peanuts?", "pistachios?", "pecans?", "macadamias?", "brazil nuts?", "pine nuts?", "nuts?", "kacang mete", "kacang almond", "mete", "орех(и|ов)?", "миндаль", "фундук"]),
    gluten: W(["wheat", "gandum", "rye", "barley", "spelt", "semolina", "couscous", "bulgur", "seitan", "bread", "roti", "loaf", "baguette", "croissants?", "pasta", "spaghetti", "macaroni", "noodles?", "mie", "dumplings?", "pangsit", "vareniki", "pelmeni", "khinkali", "manti", "pancakes?", "blini", "crepes?", "cookies?", "biscuits?", "crackers?", "cakes?", "pastry", "pie", "pirozhki", "syrniki", "buns?", "bagels?", "borodino", "malt", "oats?", "oatmeal", "granola", "muesli", "хлеб", "пшеница", "рожь", "пельмени", "вареники", "блины", "печенье"]),
    // Single-ingredient plant foods that are vegan and naturally gluten-free.
    plantGF: W(["buckwheat", "grechka", "kasha", "quinoa", "chia", "flax(seed)?", "linseed", "millet", "amaranth", "sorghum", "teff", "rice", "beras", "brown rice", "wild rice", "corn", "maize", "jagung", "polenta", "cassava", "singkong", "tapioca", "mocaf", "sago", "sagu", "arrowroot", "potato", "kentang", "sweet potato", "ubi", "banana flour", "green banana", "coconut", "kelapa", "almond flour", "lentils?", "chickpeas?", "beans?", "kacang hijau", "peas", "soy(bean)?s?", "kedelai", "sesame", "wijen", "sunflower seeds?", "pumpkin seeds?", "hemp seeds?", "seeds?", "biji", "psyllium", "cacao", "cocoa", "dates?", "kurma", "raisins?", "dried fruits?", "garlic", "bawang", "onions?", "ginger", "jahe", "turmeric", "kunyit", "galangal", "lengkuas", "lemongrass", "sereh", "chil(l)?i", "cabai", "pepper", "lada", "cinnamon", "kayu manis", "vanilla", "herbs?", "mushrooms?", "jamur", "seaweed", "nori", "spirulina", "moringa", "kelor", "matcha", "vegetables?", "sayur", "fruits?", "buah", "apple", "mango", "berries", "cranberr(y|ies)", "goji", "гречка", "гречневая", "киноа", "рис", "чиа", "лён", "пшено", "фасоль", "чечевица", "нут", "семена"]),
    // Vegan by the traditional recipe (still contain gluten).
    plant: W(["borodino", "rye bread", "pasta", "spaghetti", "macaroni", "couscous", "bulgur", "semolina", "barley", "spelt", "wheat flour", "rye flour", "oats?", "oatmeal", "tofu", "tempeh", "olive oil", "coconut oil", "vinegar", "salt", "garam", "spices?", "rempah", "tea", "teh", "coffee", "kopi", "jam", "selai", "pickles?", "sauerkraut", "квашеная капуста"]),
    // Made from a dough or mix: the recipe varies (milk, egg, butter), so never auto-labelled vegan.
    composite: W(["dumplings?", "pangsit", "vareniki", "pelmeni", "khinkali", "manti", "pancakes?", "blini", "crepes?", "cookies?", "biscuits?", "cakes?", "pastry", "pie", "pirozhki", "syrniki", "buns?", "bagels?", "croissants?", "mix", "sauce", "saus", "sambal", "paste", "ketchup", "dressing", "bread", "roti", "noodles?", "mie", "granola", "вареники", "пельмени", "блины", "печенье", "хлеб"]),
    // Flours/mixes labelled gluten-free by name.
    gfName: /gluten[\s-]?free|bebas gluten|без глютена|\bGF\b/i,
    sugarFree: /no added sugar|sugar[\s-]?free|tanpa gula|без сахара/i
  };

  function suggest(p) {
    const text = [p && p.name, p && p.category].filter(Boolean).join(" · ");
    const has = k => RULES[k].test(text);
    const out = new Set();
    const plantMilk = /(coconut|soy|almond|oat|rice)\s+(milk|cream|yogh?urt)|santan|susu (kedelai|almond|oat)/i.test(text);
    const meat = has("meat"), fish = has("fish"), dairy = has("dairy") && !plantMilk, egg = has("egg"), honey = has("honey");
    const gfName = RULES.gfName.test(text), plantGF = has("plantGF");
    const gluten = has("gluten") && !gfName && !/buckwheat|grechka|гречк/i.test(text); // "buckwheat" is not wheat
    if (meat) out.add("MEAT");
    if (fish) out.add("FISH");
    if (dairy) out.add("DAIRY");
    if (egg) out.add("EGG");
    if (has("nuts") && !/coconut|kelapa|nutmeg|pala/i.test(text) || /almond flour/i.test(text)) out.add("NUTS");
    if (!meat && !fish) {
      if (dairy || egg || honey) out.add("VGT");
      else if (/borodino/i.test(text) || ((plantGF || has("plant")) && !has("composite"))) out.add("VGN");
    }
    if (gfName || (plantGF && !gluten && !meat && !fish && !has("composite"))) out.add("GF");
    else if (gluten) out.add("GLU");
    if (RULES.sugarFree.test(text)) out.add("SF");
    return ORDER.filter(k => out.has(k));
  }

  /* ---------- saved choices (admin) ---------- */
  let saved = {}; // { productId: ["VGN","GF"] }
  let shipGrams = {}; // { productId: 900 } — shipping weight per item, set in the admin
  let instantOnly = {}; // { productId: true } — frozen/chilled: GoSend / GrabExpress or self pickup only, never JNE
  let promos = {}; // { productId: { type: "percent"|"amount", value: 20, until: "2026-12-31", badge: true } }

  /* ---------- promo price (same formula as the server, index.ts promoPrice) ---------- */
  /** Active promo of a product (uses the ORIGINAL price) or null. */
  function promoOf(p, originalPrice) {
    const pr = p && promos[String(p.id)];
    const base = Number(originalPrice ?? (p && (p.original_price ?? p.price))) || 0;
    if (!pr || !base || !(Number(pr.value) > 0)) return null;
    if (pr.until && new Date(pr.until + "T23:59:59+08:00").getTime() < Date.now()) return null; // ended (Bali time)
    // "amount" = the promo selling price itself (Rp), "percent" = % off the normal price
    const price = pr.type === "amount" ? Math.round(Number(pr.value)) : Math.round(base * (100 - Math.min(100, Number(pr.value))) / 100);
    if (price >= base) return null;
    const label = pr.type === "amount" ? "−" + Math.round((1 - price / base) * 100) + "%" : "−" + Math.round(Number(pr.value)) + "%";
    return { price, original: base, label, badge: pr.badge !== false, until: pr.until || "" };
  }
  /** Shop: the selling price becomes the promo price (original kept in original_price). */
  function applyPromo(p) {
    const pr = promoOf(p, p.price);
    return pr ? { ...p, original_price: pr.original, price: pr.price, promo: pr } : p;
  }
  let ready = null;
  function load(force) {
    if (ready && !force) return ready;
    ready = fetch(URL_ + "/rest/v1/store_homepage_pages?select=page_schema&slug=eq." + SLUG + "&limit=1", { headers: { apikey: KEY, Authorization: "Bearer " + KEY }, cache: "no-store" })
      .then(r => (r.ok ? r.json() : []))
      .then(rows => {
        const ps = (rows && rows[0] && rows[0].page_schema) || {};
        saved = ps.labels && typeof ps.labels === "object" ? ps.labels : {};
        shipGrams = ps.ship_grams && typeof ps.ship_grams === "object" ? ps.ship_grams : {};
        promos = ps.promos && typeof ps.promos === "object" ? ps.promos : {};
        instantOnly = ps.instant_only && typeof ps.instant_only === "object" ? ps.instant_only : {};
        return saved;
      })
      .catch(() => saved);
    return ready;
  }
  const clean = list => ORDER.filter(k => (list || []).includes(k));
  const isSaved = p => !!(p && Object.prototype.hasOwnProperty.call(saved, String(p.id)));
  const labelsFor = p => (isSaved(p) ? clean(saved[String(p.id)]) : suggest(p));

  /* ---------- pack size ---------- */
  const UNIT = { g: "g", gr: "g", gram: "g", grams: "g", gramm: "g", kg: "kg", ml: "ml", l: "L", lt: "L", ltr: "L", liter: "L", litre: "L", pcs: "pcs", pc: "pcs", pieces: "pcs", biji: "pcs", pack: "pack", sachet: "sachet", "г": "g", "кг": "kg", "мл": "ml", "л": "L", "шт": "pcs" };
  const PACK = /(\d+(?:[.,]\d+)?)\s*(kg|grams?|gramm|gr|g|ml|ltr|lt|liter|litre|l|pcs|pc|pieces|biji|pack|sachet|кг|г|мл|л|шт)(?![a-zа-яё])/i;
  function packSize(p) {
    const fromWeight = String((p && p.weight) || "").trim();
    if (fromWeight) return tidy(fromWeight) || fromWeight;
    return tidy(p && p.name) || tidy(p && p.short_description) || "";
  }
  function tidy(text) {
    const m = PACK.exec(String(text || ""));
    if (!m) return "";
    const n = m[1].replace(",", "."), u = UNIT[m[2].toLowerCase()] || m[2].toLowerCase();
    if (u === "g" && Number(n) >= 1000 && Number(n) % 1000 === 0) return Number(n) / 1000 + " kg";
    return n + " " + u;
  }

  /* ---------- HTML ---------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const name = (k, lang) => (DEFS[k] && (DEFS[k][lang] || DEFS[k].en)) || k;
  function badges(p, lang, max = 4) {
    const list = labelsFor(p).slice(0, max);
    return list.length ? '<ul class="diet-badges" aria-label="Diet">' + list.map(k =>
      '<li class="diet-badge tone-' + DEFS[k].tone + '" title="' + esc(name(k, lang)) + '"><abbr title="' + esc(name(k, lang)) + '">' + k + "</abbr></li>").join("") + "</ul>" : "";
  }

  const INSTANT = { en: "❄ Instant delivery only (GoSend / Grab, Bali) or pickup", id: "❄ Hanya kurir instan (GoSend / Grab, Bali) atau ambil sendiri", ru: "❄ Только экспресс-доставка (GoSend / Grab, Бали) или самовывоз" };
  const INSTANT_SHORT = { en: "❄ Instant delivery only", id: "❄ Hanya kurir instan", ru: "❄ Только экспресс-доставка" };
  /** Small note for products that cannot go by JNE. */
  function instantNote(p, lang, long) {
    if (!(p && instantOnly[String(p.id)])) return "";
    const t = (long ? INSTANT : INSTANT_SHORT)[lang] || (long ? INSTANT : INSTANT_SHORT).en;
    return '<p class="instant-only-note" title="' + esc(INSTANT[lang] || INSTANT.en) + '">' + esc(t) + "</p>";
  }

  window.NLLabels = { DEFS, ORDER, SLUG, suggest, load, labelsFor, isSaved, saved: () => saved, setSaved: s => { saved = s || {}; },
    shipGrams: () => shipGrams, setShipGrams: m => { shipGrams = m || {}; },
    promos: () => promos, setPromos: m => { promos = m || {}; },
    instantOnly: () => instantOnly, setInstantOnly: m => { instantOnly = m || {}; }, isInstantOnly: p => !!(p && instantOnly[String(p.id || p)]),
    instantNote, promoOf, applyPromo, packSize, badges, name };
})();
