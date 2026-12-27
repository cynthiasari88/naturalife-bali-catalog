/* Naturalife Bali — "Paste your address": the customer pastes an address or a Google Maps / Apple Maps link,
   and Province → City/Regency → District → Village, postal code and street are filled in automatically.
   The customer only adds the house / villa / apartment number, room or building.
   Matching uses the same region files as address.js (/wilayah). Map links: short links are expanded by the
   shop's server (action "map_link"); a link with only coordinates is looked up on OpenStreetMap (Nominatim).
   Coordinates from a link also set the GoSend / GrabExpress delivery pin. */
(() => {
  "use strict";
  const form = document.getElementById("checkout-form");
  if (!form || !window.NLAddress) return;
  const ENDPOINT = "https://fvxbssqitctrdmxysiqb.supabase.co/functions/v1/submit-store-order";
  const ANON = "sb_publishable_2O8WRCv_BAhL7BEVtnTgfQ_GfGzIgFR";

  const COPY = {
    en: { title: "Paste your address", ph: "Paste the address or the share link from Google Maps / Apple Maps", hint: "We fill in the area, street and postal code for you.",
      reading: "Reading your address…", opening: "Opening your map link…", finding: "Finding the area of your pin…", slow: "This is taking too long — please choose the area below, or paste the address text instead of the link.", found: "Area found", edit: "Change area", manual: "Choose the area yourself", notFound: "We couldn't recognise the area — please choose it below.",
      partial: "Please check the district below.", linkFail: "We couldn't open that link. In Google Maps, tap the address → Copy address, and paste it here — or choose the area below.", pinApprox: "delivery pin placed near your street — please check it on the map below", pinSet: "delivery pin set from your map link" },
    id: { title: "Tempel alamat Anda", ph: "Tempel alamat atau link bagikan dari Google Maps / Apple Maps", hint: "Kami isi otomatis wilayah, jalan dan kode posnya.",
      reading: "Membaca alamat Anda…", opening: "Membuka link peta Anda…", finding: "Mencari wilayah titik lokasi Anda…", slow: "Terlalu lama — silakan pilih wilayah di bawah, atau tempel teks alamatnya.", found: "Wilayah ditemukan", edit: "Ubah wilayah", manual: "Pilih wilayah sendiri", notFound: "Wilayah belum dikenali — silakan pilih di bawah.",
      partial: "Mohon cek kecamatan di bawah.", linkFail: "Link tidak bisa dibuka. Di Google Maps, ketuk alamatnya → Salin alamat, lalu tempel di sini — atau pilih wilayah di bawah.", pinApprox: "titik antar diletakkan di dekat jalan Anda — mohon cek di peta di bawah", pinSet: "titik lokasi diambil dari link peta Anda" },
    ru: { title: "Вставьте адрес", ph: "Вставьте адрес или ссылку из Google Maps / Apple Maps", hint: "Мы сами заполним район, улицу и индекс.",
      reading: "Читаем адрес…", opening: "Открываем ссылку…", finding: "Ищем район по точке…", slow: "Слишком долго — выберите район ниже или вставьте текст адреса.", found: "Район найден", edit: "Изменить район", manual: "Выбрать район вручную", notFound: "Не удалось распознать район — выберите его ниже.",
      partial: "Проверьте район ниже.", linkFail: "Не удалось открыть ссылку — вставьте текст адреса или выберите район ниже.", pinApprox: "точка доставки поставлена рядом с вашей улицей — проверьте её на карте ниже", pinSet: "точка доставки взята из ссылки" }
  };
  const langSel = document.getElementById("language");
  const lang = () => (langSel && COPY[langSel.value] ? langSel.value : "en");
  const c = k => (COPY[lang()] || COPY.en)[k];
  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  /* ---------- text normalisation ---------- */
  const DIRS = { north: "utara", south: "selatan", east: "timur", west: "barat", central: "tengah", southeast: "tenggara", southwest: "barat daya", northeast: "timur laut", northwest: "barat laut" };
  function canon(text) {
    let t = " " + String(text || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/https?:\/\/\S+/g, " ").replace(/[^a-z0-9]+/g, " ") + " ";
    t = t.replace(/ java /g, " jawa ").replace(/ sumatra /g, " sumatera ").replace(/ special region of /g, " daerah istimewa ")
      .replace(/ special capital region of /g, " daerah khusus ibukota ").replace(/ dki /g, " daerah khusus ibukota ").replace(/ diy /g, " daerah istimewa yogyakarta ")
      .replace(/ jogja(karta)? /g, " yogyakarta ").replace(/ ntb /g, " nusa tenggara barat ").replace(/ ntt /g, " nusa tenggara timur ")
      .replace(/ kepri /g, " kepulauan riau ").replace(/ babel /g, " kepulauan bangka belitung ");
    // "East Java" → also "jawa timur"; "South Denpasar" → also "denpasar selatan"; "Riau Islands" → "kepulauan riau"
    const extra = [];
    t.replace(/ (north|south|east|west|central|southeast|southwest|northeast|northwest) ([a-z]+)(?: ([a-z]+))?(?: ([a-z]+))?(?= )/g, (m, d, a, b, e) => {
      const dir = DIRS[d];
      extra.push(a + " " + dir);
      if (b) extra.push(a + " " + b + " " + dir);
      if (b && e) extra.push(a + " " + b + " " + e + " " + dir);
      return m;
    });
    t.replace(/ ([a-z]+(?: [a-z]+)?) islands(?= )/g, (m, a) => { extra.push("kepulauan " + a); return m; });
    return t + extra.join(" ") + " ";
  }
  const STRIP = /^(kota administrasi|kabupaten administrasi|kabupaten|kota) /;
  const base = name => canon(name).trim().replace(STRIP, "");
  const has = (t, phrase) => !!phrase && t.includes(" " + phrase + " ");

  const ALIASES = { 31: ["jakarta"], 34: ["yogyakarta"], 19: ["bangka belitung"], 91: [] };
  /* First two digits of the postal code → province (built from the same region files). */
  const POSTAL = {"10":["31"],"11":["31"],"12":["31"],"13":["31"],"14":["31"],"15":["36"],"16":["32"],"17":["32"],"20":["12"],"21":["12"],"22":["12"],"23":["11"],"24":["11"],"25":["13"],"26":["13"],"27":["13"],"28":["14"],"29":["14","21"],"30":["16"],"31":["16"],"32":["16"],"33":["19"],"34":["18"],"35":["18"],"36":["15"],"37":["15"],"38":["17"],"39":["17"],"40":["32"],"41":["32"],"42":["36"],"43":["32"],"44":["32"],"45":["32"],"46":["32"],"50":["33"],"51":["33"],"52":["33"],"53":["33"],"54":["33"],"55":["34"],"56":["33"],"57":["33"],"58":["33"],"59":["33"],"60":["35"],"61":["35"],"62":["35"],"63":["35"],"64":["35"],"65":["35"],"66":["35"],"67":["35"],"68":["35"],"69":["35"],"70":["63"],"71":["63"],"72":["63"],"73":["62"],"74":["62"],"75":["64"],"76":["64"],"77":["64","65"],"78":["61"],"79":["61"],"80":["51"],"81":["51"],"82":["51"],"83":["52"],"84":["52"],"85":["53"],"86":["53"],"87":["53"],"90":["73"],"91":["73","76"],"92":["73"],"93":["74"],"94":["72"],"95":["71"],"96":["75"],"97":["81","82"],"98":["91","92","94","96"],"99":["91","93","94","95"]};
  /** fetch with a time limit, so a slow service never leaves the customer waiting. */
  function timed(url, opts, ms) {
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), ms);
    return fetch(url, { ...(opts || {}), ...(ctl ? { signal: ctl.signal } : {}) }).finally(() => clearTimeout(t));
  }

  /* ---------- detection ---------- */
  function splitSegments(text) {
    return String(text || "").replace(/https?:\/\/\S+/g, " ").split(/[,\n;]+/).map(s => s.trim()).filter(Boolean)
      .map(s => s.replace(/^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\s*/i, "").trim()) // plus codes "8JPV+XQ Ubud"
      .filter(s => s && !/^(indonesia|id)$/i.test(s));
  }

  /** Google Maps shortens area names ("Kec. Kuta Sel.", "Denpasar Bar.") — write them out so they match our area list. */
  function expandAbbrev(text) {
    return String(text || "")
      .replace(/\bSel\.(?=[\s,]|$)/g, "Selatan").replace(/\b(Utr|Ut)\.(?=[\s,]|$)/g, "Utara")
      .replace(/\bBar\.(?=[\s,]|$)/g, "Barat").replace(/\bTim\.(?=[\s,]|$)/g, "Timur").replace(/\b(Tgh|Teng)\.(?=[\s,]|$)/g, "Tengah");
  }
  async function detect(text) {
    text = expandAbbrev(text);
    const segs = splitSegments(text);
    if (!segs.length) return null;
    const postal = ((String(text).match(/\b\d{5}\b/g) || []).pop()) || "";
    // Area words: everything except the first segment when there are several (it is the street / place name).
    const streety = /\d|^(jl|jln|jalan|gg|gang|komplek|perum|villa|vila|blok|no)\b/i;
    const area = canon(segs.length > 1 && streety.test(segs[0]) ? segs.slice(1).join(", ") : segs.join(", "));
    const all = canon(segs.join(", "));
    const provinces = await window.NLAddress.data.provinces();

    // 1. province: the longest name/alias found in the text
    let provHits = provinces.map(([code, name]) => {
      const names = [canon(name).trim(), ...(ALIASES[code] || [])];
      const hit = names.filter(n => has(all, n)).sort((a, b) => b.length - a.length)[0];
      return hit ? { code, len: hit.length } : null;
    }).filter(Boolean).sort((a, b) => b.len - a.len);
    // No province name: use the postal code, else Bali (our home market). Never scan the whole country (slow).
    const order = provHits.length ? [provHits[0].code] : (postal && POSTAL[postal.slice(0, 2)]) || ["51"];

    let best = null;
    for (const code of order) {
      let data;
      try { data = await window.NLAddress.data.province(code); } catch (e) { continue; }
      const r = scoreProvince(code, data, area, all, postal, !!provHits.length);
      if (r && (!best || r.score > best.score)) best = r;
      if (best && provHits.length) break;
      if (best && best.postalHit) break; // found by postal code
    }
    if (!best) return { segs, postal, province: provHits.length ? provHits[0].code : "" };

    // 2. street = leading segments before the first one that names the area
    const pv = provinces.find(([c]) => c === best.province);
    const areaNames = [best.village, best.district, best.regency && base(best.regency), pv && pv[1], ...(ALIASES[best.province] || [])].filter(Boolean).map(n => canon(n).trim());
    // Keep every part that is not an area name (Google sometimes puts the village before the street:
    // "Chill ZONE, Jimbaran, Jl. Blong Keker, …, Kec. Kuta Sel."), and drop repeats.
    const streetSegs = [];
    for (const s of segs) {
      const cs = canon(s).trim().replace(/^(kecamatan|kec|kelurahan|kel|desa|kabupaten|kab|kota|regency|city)\s+/, "").replace(/\s+(regency|city)$/, "");
      if (/^\d{5}$/.test(s) || /^(indonesia|id)$/.test(cs) || areaNames.some(n => cs === n || cs.replace(/ \d{5}$/, "") === n || n && cs.startsWith(n + " ") && /\d{5}$/.test(cs))) continue;
      if (!streetSegs.some(x => canon(x).trim() === canon(s).trim())) streetSegs.push(s);
    }
    return { ...best, street: streetSegs.join(", "), postal };
  }

  function scoreProvince(code, data, area0, all, postal, provKnown) {
    const textType = / (kota|city) /.test(all) ? "kota" : / (kabupaten|kab|regency) /.test(all) ? "kabupaten" : "";
    // Words that name the regency with its type ("kabupaten gianyar", "gianyar regency", "kota denpasar") are not district names.
    let area = area0;
    data.forEach(([regName]) => { const rb = base(regName); ["kabupaten " + rb, "kab " + rb, "kota " + rb, rb + " regency", rb + " city", "kota administrasi " + rb].forEach(ph => { area = area.split(" " + ph + " ").join("   "); }); });
    // "kuta utara" must not also count as "kuta": hide shorter names inside longer ones that matched.
    const names = new Set();
    data.forEach(([, ds]) => ds.forEach(([dn, vs]) => { names.add(canon(dn).trim()); vs.forEach(([vn]) => names.add(canon(vn).trim())); }));
    const hits = [...names].filter(n => n && has(area, n)).sort((a, b) => b.length - a.length);
    const allFor = n => { let t = all; hits.forEach(h => { if (h.length > n.length && has(" " + h + " ", n)) t = t.split(" " + h + " ").join("   "); }); return t; };
    const areaFor = n => { let t = area; hits.forEach(h => { if (h.length > n.length && has(" " + h + " ", n)) t = t.split(" " + h + " ").join("   "); }); return t; };
    const seen = {};
    const hit = n => { n = canon(n).trim(); if (!(n in seen)) seen[n] = has(areaFor(n), n); return seen[n]; };
    let best = null, ties = [];
    data.forEach(([regName, districts]) => {
      const rb = base(regName), rHit = has(all, rb);
      const rType = /^kota/i.test(regName) ? "kota" : "kabupaten";
      districts.forEach(([disName, villages]) => {
        const dn = canon(disName).trim();
        // a district named like its regency ("Gianyar") only counts if the word is there twice or as "Kec. Gianyar"
        const sameAsReg = dn === rb && rHit && (area0.split(" " + dn + " ").length - 1) < 2;
        const dHit = (!sameAsReg && hit(disName)) || has(allFor(dn), "kecamatan " + dn) || has(allFor(dn), "kec " + dn);
        villages.forEach(([vilName, vPostal]) => {
          const vHit = hit(vilName) && !(canon(vilName).trim() === rb && !dHit);
          const pHit = !!postal && vPostal === postal;
          if (!(dHit || pHit || (vHit && rHit))) return;
          const score = (pHit ? 3 : 0) + (dHit ? 4 : 0) + (vHit ? 2 : 0) + (rHit ? 2 : 0) + (rHit && textType === rType ? 1 : 0) + (provKnown ? 1 : 0);
          const cand = { score, code, regency: regName, district: disName, village: vHit ? vilName : "", vHit, pHit };
          if (!best || score > best.score) { best = cand; ties = [cand]; } else if (score === best.score) ties.push(cand);
        });
      });
    });
    if (!best) return null;
    // ties: keep only what all top candidates agree on
    const same = k => ties.every(t => t[k] === best[k]);
    const out = { score: best.score, province: code, provinceName: "", regency: same("regency") ? best.regency : "", district: same("regency") && same("district") ? best.district : "",
      village: same("regency") && same("district") && same("village") && best.vHit ? best.village : "", postalHit: best.pHit };
    if (!out.regency) out.score -= 3;
    return out;
  }

  /* ---------- map links ---------- */
  function parseMapUrl(u) {
    let url; try { url = new URL(u); } catch (e) { return null; }
    const out = { text: "", coords: null };
    const num = v => (v != null && isFinite(+v) ? +v : null);
    const set = (a, b) => { const lat = num(a), lng = num(b); if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) out.coords = { lat, lng }; };
    const href = decodeURIComponent(url.href.replace(/\+/g, " "));
    let m = href.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/); if (m) set(m[1], m[2]);
    if (!out.coords && (m = href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))) set(m[1], m[2]);
    for (const k of ["ll", "q", "query", "coordinate", "sll", "center", "destination", "daddr"]) {
      const v = url.searchParams.get(k);
      if (!v) continue;
      const cm = v.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
      if (cm) { if (!out.coords) set(cm[1], cm[2]); } else if (!out.text && /[a-z]/i.test(v) && k !== "ll") out.text = v;
    }
    const addr = url.searchParams.get("address"); if (addr) out.text = addr;
    m = url.pathname.match(/\/maps\/(?:place|search|dir\/[^/]*)\/([^/@]+)/);
    if (m && !out.text) out.text = decodeURIComponent(m[1].replace(/\+/g, " "));
    return out.text || out.coords ? out : null;
  }
  /* Requests to our server are sent as "simple" requests (no extra headers), so the browser does not first send a
     separate permission check (CORS preflight) — on a phone that alone could add a second or more.
     Short links (maps.app.goo.gl …) can only be opened by our server. To make that fast:
     1) the server is woken up as soon as the paste box is on screen (a sleeping server needs a few seconds to start),
     2) if the first try has no answer after 2.5 s a second try is sent, and the first good answer wins (max 7 s),
     3) links that were opened before are remembered on this device. */
  const LINK_CACHE = "nl-maplink:";
  let warmedAt = 0;
  const MAP_HOSTS = ["https://fvxbssqitctrdmxysiqb.supabase.co", "https://api.bigdatacloud.net", "https://photon.komoot.io", "https://nominatim.openstreetmap.org"];
  let preconnected = false;
  function preconnect() { // open the connections early (Safari with iCloud Private Relay is slow to connect to a new site)
    if (preconnected) return; preconnected = true;
    MAP_HOSTS.forEach(h => { const l = document.createElement("link"); l.rel = "preconnect"; l.href = h; l.crossOrigin = "anonymous"; document.head.appendChild(l); });
    try { window.NLAddress.data.provinces().then(() => window.NLAddress.data.province("51")).catch(() => {}); } catch (e) {} // Bali area list ready before the paste
  }
  let touchedAt = 0;
  function warmLookups() { // the customer is about to paste: make a real (tiny) request so the connection is open and fast
    if (Date.now() - touchedAt < 120000) return;
    touchedAt = Date.now();
    timed("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=id&latitude=-8.69&longitude=115.26", {}, 5000).catch(() => {});
    timed("https://photon.komoot.io/reverse?lat=-8.69&lon=115.26", {}, 5000).catch(() => {});
  }
  function warm() {
    preconnect();
    if (Date.now() - warmedAt < 120000) return;
    warmedAt = Date.now();
    timed(ENDPOINT, { method: "POST", body: JSON.stringify({ action: "map_link", url: "" }) }, 10000).catch(() => {});
  }
  function askServer(u, ms) {
    return timed(ENDPOINT, { method: "POST", body: JSON.stringify({ action: "map_link", url: u }) }, ms)
      .then(async r => {
        const b = await r.json().catch(() => ({}));
        dbg.server = (b.v || "old server") + " " + (b.ms != null ? b.ms + "ms" : "");
        if (!r.ok || !b.ok || !b.url) throw new Error("link");
        return b;
      });
  }
  function firstGood(starters) { // like Promise.any, with tries started later
    return new Promise((resolve, reject) => {
      let left = starters.length, done = false;
      starters.forEach(([delay, go]) => setTimeout(() => {
        if (done) { left--; return; }
        go().then(v => { if (!done) { done = true; resolve(v); } })
          .catch(e => { if (--left === 0 && !done) reject(e); });
      }, delay));
    });
  }
  /* ---------- pin for links without coordinates ---------- */
  const BALI = co => co && co.lat > -8.95 && co.lat < -8.0 && co.lng > 114.4 && co.lng < 115.75;
  const km = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) * r / 2), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371; };
  async function photon(q) {
    const r = await timed("https://photon.komoot.io/api/?limit=5&lat=-8.6&lon=115.2&q=" + encodeURIComponent(q), {}, 4000);
    const j = await r.json();
    return (j.features || []).map(f => ({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], p: f.properties || {} })).filter(BALI);
  }
  /** Centre of the detected village / district, to check that a pin is plausible. */
  async function areaCenter(d) {
    const list = await photon([d.village, d.district, base(d.regency || ""), "Bali"].filter(Boolean).join(", ")).catch(() => []);
    return list[0] || null;
  }
  /** A pin near the customer's street, from the address words (OpenStreetMap). */
  async function streetPin(d, ref) {
    const parts = String(d.street || "").split(/\s*,\s*/).filter(Boolean);
    // "gang pande Jl. Puri Gading" → "Jl. Puri Gading" (streets are mapped better than small lanes)
    const streets = parts.map(x => (x.match(/\b(jl|jln|jalan)\b\.?\s+.+/i) || x.match(/\b(gg|gang)\b\.?\s+.+/i) || [])[0]).filter(Boolean);
    const area = [d.village, d.district].filter(Boolean).join(", ");
    const tries = [...streets.map(x => x + ", " + area), ...parts.slice(0, 1).map(x => x + ", " + area)];
    for (const q of tries) {
      const hit = (await photon(q).catch(() => [])).find(x => !ref || km(x, ref) < 8);
      if (hit) return hit;
    }
    return null;
  }
  async function pinLater(url, id, link, d) {
    const t = Date.now();
    try {
      const [srv, ref] = await Promise.all([
        timed(ENDPOINT, { method: "POST", body: JSON.stringify({ action: "map_coords", url }) }, 8000).then(r => r.json()).catch(() => ({})),
        areaCenter(d)
      ]);
      let co = srv && srv.ok && isFinite(srv.lat) ? { lat: Number(srv.lat), lng: Number(srv.lng) } : null, approx = false;
      // The server sees Google from its own city: only trust its pin when it is in Bali and near the address.
      if (co && (!BALI(co) || (ref && km(co, ref) > 25))) { dbg.coordsRejected = co.lat.toFixed(3) + "," + co.lng.toFixed(3); co = null; }
      if (!co) { co = (await streetPin(d, ref)) || (ref && d.village ? { lat: ref.lat, lng: ref.lng } : null); approx = !!co; }
      dbg.coords = ((Date.now() - t) / 1000).toFixed(1) + "s" + (co ? (approx ? " near street" : "") : " none");
      if (!co || id !== run) return;
      if (window.NLShipping && window.NLShipping.setPin) window.NLShipping.setPin(co);
      if (!approx) try { // remember the link with its pin
        const k = LINK_CACHE + link, hit = JSON.parse(localStorage.getItem(k) || "null");
        if (hit && hit.url && !/@-?\d/.test(hit.url)) { hit.url = hit.url.replace(/(\/maps\/place\/[^/]+)/, "$1/@" + co.lat + "," + co.lng + ",17z"); localStorage.setItem(k, JSON.stringify(hit)); }
      } catch (e) {}
      if (status.querySelector(".addr-found")) show("found", c(approx ? "pinApprox" : "pinSet"));
    } catch (e) { dbg.coords = "failed"; }
  }
  async function expandLink(u) {
    if (!/^(https?:\/\/)(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.apple)\//i.test(u)) return { url: u };
    try { const hit = JSON.parse(localStorage.getItem(LINK_CACHE + u) || "null"); if (hit && hit.url && Date.now() - hit.at < 30 * 864e5) { dbg.server = "remembered"; return hit; } } catch (e) {}
    const b = await firstGood([[0, () => askServer(u, 7000)], [2500, () => askServer(u, 4500)]]);
    try { localStorage.setItem(LINK_CACHE + u, JSON.stringify({ url: b.url, place: b.place || null, at: Date.now() })); } catch (e) {}
    return b; // { url, place? }
  }
  const DEBUG = /[?&#]debug=1/.test(location.href);
  let dbg = {};
  /* Pin → address. Three free map services are asked at the same time; the first answer that names a
     district wins (OpenStreetMap alone is sometimes very slow). Each has 4 seconds. */
  const REVERSE = {
    bdc: async co => {
      const r = await timed("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=id&latitude=" + co.lat + "&longitude=" + co.lng, {}, 4000);
      if (!r.ok) throw new Error("bdc");
      const j = await r.json(), adm = ((j.localityInfo && j.localityInfo.administrative) || []).filter(a => a.adminLevel >= 4).sort((a, b) => b.adminLevel - a.adminLevel).map(a => a.name);
      return { street: "", text: [j.locality, ...adm, j.city, j.principalSubdivision, j.postcode].filter(Boolean).join(", ") };
    },
    photon: async co => {
      const r = await timed("https://photon.komoot.io/reverse?lat=" + co.lat + "&lon=" + co.lng, {}, 4000);
      if (!r.ok) throw new Error("photon");
      const p = (((await r.json()).features || [])[0] || {}).properties || {};
      const street = [p.street, p.housenumber].filter(Boolean).join(" ");
      return { street, text: [street, p.locality, p.district, p.city, p.county, p.state, p.postcode].filter(Boolean).join(", ") };
    },
    osm: async co => {
      const r = await timed("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=id&lat=" + co.lat + "&lon=" + co.lng, {}, 4000);
      if (!r.ok) throw new Error("osm");
      const a = (await r.json()).address || {};
      const street = [a.road, a.house_number].filter(Boolean).join(" ");
      return { street, text: [street, a.hamlet, a.village || a.suburb || a.quarter || a.neighbourhood, a.city_district || a.municipality || a.district, a.county || a.city || a.town || a.regency, a.state, a.postcode].filter(Boolean).join(", ") };
    }
  };
  /** Resolves with { d, rv } from the first service whose answer gives a district, or the best partial one.
      Never waits more than 4 s; after 2 s a partial answer is used. Pins looked up before are remembered on this device. */
  const PIN_CACHE = "nl-pin:";
  const pinKey = co => PIN_CACHE + co.lat.toFixed(5) + "," + co.lng.toFixed(5);
  async function areaFromPin(addressText, coords) {
    try {
      const hit = JSON.parse(localStorage.getItem(pinKey(coords)) || "null");
      if (hit && hit.rv && Date.now() - hit.at < 90 * 864e5) {
        const d = await detect([addressText, hit.rv.text].filter(Boolean).join(", "), coords);
        if (d && d.district) { dbg.pin = "remembered"; return { d, rv: hit.rv }; }
      }
    } catch (e) {}
    const res = await new Promise(resolve => {
      const names = Object.keys(REVERSE);
      let left = names.length, partial = null, done = false;
      const finish = v => { if (!done) { done = true; resolve(v); } };
      setTimeout(() => { if (partial) finish(partial); }, 2000);
      setTimeout(() => finish(partial), 4500);
      names.forEach(name => {
        const t = Date.now();
        REVERSE[name](coords)
          .then(async rv => {
            dbg[name] = ((Date.now() - t) / 1000).toFixed(1) + "s";
            const d = await detect([addressText, rv.text].filter(Boolean).join(", "), coords);
            if (d && d.district) finish({ d, rv });
            else if (d && d.province && !partial) partial = { d, rv };
          })
          .catch(() => { dbg[name] = "failed " + ((Date.now() - t) / 1000).toFixed(1) + "s"; })
          .finally(() => { if (--left === 0) finish(partial); });
      });
    });
    if (res && res.d && res.d.district) try { localStorage.setItem(pinKey(coords), JSON.stringify({ rv: res.rv, at: Date.now() })); } catch (e) {}
    return res;
  }

  /* ---------- UI ---------- */
  const areaFields = [...form.querySelectorAll("[data-addr-cascade]")];
  const postalField = form.elements.postal_code && form.elements.postal_code.closest("label");
  [...areaFields, postalField].filter(Boolean).forEach(el => el.setAttribute("data-addr-area", ""));
  const paste = document.createElement("div");
  paste.className = "full addr-paste";
  paste.innerHTML = '<label class="addr-paste-label"><span><span aria-hidden="true">📍</span> <span data-p="title"></span></span>' +
    '<textarea name="address_paste" rows="2" maxlength="600" autocomplete="off" spellcheck="false"></textarea></label>' +
    '<div class="addr-paste-status" data-paste-status aria-live="polite"></div>';
  (areaFields[0] || form.elements.street.closest("label")).insertAdjacentElement("beforebegin", paste);
  const box = paste.querySelector("textarea"), status = paste.querySelector("[data-paste-status]");

  // House / villa / apartment / room — right after the street
  if (!form.elements.unit) {
    const unit = document.createElement("label");
    unit.className = "full";
    unit.innerHTML = '<span data-addr="unit"></span><input name="unit" required maxlength="160" autocomplete="address-line2">';
    form.elements.street.closest("label").insertAdjacentElement("afterend", unit);
  }

  let collapsed = true, lastText = "", run = 0;
  function setCollapsed(on) {
    collapsed = on;
    form.classList.toggle("addr-collapsed", on);
  }
  function show(kind, msg) {
    showInner(kind, msg);
    if (DEBUG && kind !== "reading" && dbg.t0) status.insertAdjacentHTML("beforeend", '<br><code class="addr-debug">' + esc(JSON.stringify({ ...dbg, total: ((Date.now() - dbg.t0) / 1000).toFixed(1) + "s", t0: undefined })) + "</code>");
  }
  function showInner(kind, msg) {
    const summary = window.NLAddress.summary();
    if (kind === "found") {
      status.innerHTML = '<span class="addr-found">✓ ' + esc(c("found")) + ":</span> " + esc(summary) + (msg ? ' <span class="addr-pin">· ' + esc(msg) + "</span>" : "") +
        ' <button type="button" class="addr-link" data-addr-edit>' + esc(c("edit")) + "</button>";
    } else if (kind === "reading") status.innerHTML = '<span class="addr-reading"><span class="addr-spin" aria-hidden="true"></span>' + esc(msg || c("reading")) + "</span>";
    else if (kind === "warn") status.innerHTML = '<span class="addr-warn">' + esc(msg) + "</span>";
    else status.innerHTML = '<small class="field-hint">' + esc(c("hint")) + '</small> <button type="button" class="addr-link" data-addr-edit>' + esc(c("manual")) + "</button>";
  }
  function paint() {
    paste.querySelector("[data-p=title]").textContent = c("title");
    box.placeholder = c("ph");
    const u = form.querySelector("[data-addr=unit]");
    if (u && !u.textContent) u.textContent = ({ en: "House / villa / apartment no., room or building", id: "No. rumah / villa / apartemen, kamar atau gedung", ru: "Дом / вилла / квартира, комната или здание" })[lang()];
    if (!status.innerHTML || !box.value.trim()) show(window.NLAddress.isComplete() ? "found" : "idle");
  }

  async function handle(text) {
    text = String(text || "").trim();
    // Same text again (a paste fires both "paste" and "input"): keep the lookup that is already running.
    // (Counting it as a new run used to cancel the first lookup when the server took longer than 0.7 s — on phones it then never finished.)
    if (!text || text === lastText) return;
    const id = ++run;
    lastText = text;
    show("reading");
    dbg = { t0: Date.now() };
    setTimeout(() => { if (id === run && status.querySelector(".addr-reading")) { run++; lastText = ""; show("warn", c("slow")); setCollapsed(false); } }, 12000);
    let coords = null, pinNote = "", street = null, placeUrl = "";
    try {
      const link = (text.match(/https?:\/\/\S+/) || [])[0];
      let addressText = text.replace(/https?:\/\/\S+/g, " ").trim();
      if (link) {
        show("reading", c("opening"));
        let parsed = null;
        let place = null;
        try { const ex = await expandLink(link); parsed = parseMapUrl(ex.url); place = ex.place || null; placeUrl = ex.url; } catch (e) { parsed = null; dbg.err = String(e && e.name || e); }
        dbg.link = ((Date.now() - dbg.t0) / 1000).toFixed(1) + "s";
        if (parsed && place && place.text) parsed.place = place;
        if (id !== run) return;
        if (!parsed && !addressText) { show("warn", c("linkFail")); setCollapsed(false); return; }
        if (parsed) {
          coords = parsed.coords;
          if (parsed.text && !/\d{5}|kec|kab|kota|regency|bali|jawa|java/i.test(addressText)) addressText = [addressText, parsed.text].filter(Boolean).join(", ");
          if (coords && !/(kec|kab|kota|regency|\b\d{5}\b)/i.test(addressText)) {
            show("reading", c("finding"));
            const hit = parsed.place ? { rv: parsed.place } : await areaFromPin(addressText, coords);
            if (id !== run) return;
            if (hit && hit.rv) { addressText = [addressText, hit.rv.text].filter(Boolean).join(", "); if (!street && hit.rv.street) street = hit.rv.street; }
          }
        }
      }
      const d = await detect(addressText);
      if (id !== run) return;
      if (!d || !d.province) { show("warn", c("notFound")); setCollapsed(false); return; }
      const got = await window.NLAddress.setRegion({ province: d.province, regency: d.regency, district: d.district, village: d.village, postal: d.postal, street: d.street || street || "" });
      if (id !== run) return;
      if (coords && d.province === "51" && window.NLShipping && window.NLShipping.setPin) { window.NLShipping.setPin(coords); pinNote = c("pinSet"); }
      // Link from the Google Maps phone app without coordinates: the area is already filled in from the address;
      // the pin (for GoSend / Grab prices) is looked up in the background and added when it arrives.
      if (!coords && placeUrl && d.province === "51" && /\/maps\/place\//.test(placeUrl)) pinLater(placeUrl, id, link, d);
      if (got.district) { show("found", pinNote); setCollapsed(true); }
      else { show("warn", c("partial")); setCollapsed(false); }
      const unit = form.elements.unit;
      if (unit && !unit.value) setTimeout(() => unit.focus({ preventScroll: false }), 50);
    } catch (e) {
      console.warn("Address paste failed", e);
      show("warn", c("notFound")); setCollapsed(false);
    }
  }

  // Wake the server when the paste box shows up or is touched, so opening a map link is quick.
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) warm(); }).observe(paste);
  ["focus", "pointerdown", "touchstart"].forEach(ev => box.addEventListener(ev, () => { warm(); warmLookups(); }, { passive: true }));

  let timer = 0;
  box.addEventListener("paste", () => setTimeout(() => handle(box.value), 0));
  box.addEventListener("input", () => {
    clearTimeout(timer);
    if (!box.value.trim()) { lastText = ""; run++; show(window.NLAddress.isComplete() ? "found" : "idle"); return; } // cleared: pasting the same text again works
    timer = setTimeout(() => handle(box.value), 700);
  });
  paste.addEventListener("click", e => { if (e.target.closest("[data-addr-edit]")) { setCollapsed(false); const p = form.elements.province; if (p) p.focus(); } });
  // Hidden required dropdowns would block the form silently: open them when the browser complains.
  form.addEventListener("invalid", e => { if (collapsed && e.target.closest && e.target.closest("[data-addr-area]")) setCollapsed(false); }, true);
  form.addEventListener("reset", () => setTimeout(() => { lastText = ""; box.value = ""; setCollapsed(true); paint(); }, 0));
  form.addEventListener("nl-address-change", () => { if (!box.value.trim()) show(window.NLAddress.isComplete() ? "found" : "idle"); });
  if (langSel) langSel.addEventListener("change", () => { paint(); if (box.value.trim() && window.NLAddress.isComplete()) show("found"); });
  setCollapsed(true);
  paint();

  window.NLAddressPaste = { detect, parseMapUrl, canon, handle };
})();
