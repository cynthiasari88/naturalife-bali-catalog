/* Naturalife Bali — membership.
   First visit: welcome pop-up (Guest / Membership). Members sign up or sign in; the server returns a signed member
   ticket (no database session in the browser). Member Exclusives: 5% / 10% / 15% off products from Rp 90.000 / 200.000 / 500.000
   + Rp 2.000 off shipping, applied automatically at checkout. Guests get no additional discount. */
(() => {
  "use strict";
  const ENDPOINT = "https://fvxbssqitctrdmxysiqb.supabase.co/functions/v1/submit-store-order";
  const KEY = "sb_publishable_2O8WRCv_BAhL7BEVtnTgfQ_GfGzIgFR";
  const STORE = "nl-member-v1", SEEN = "nl-welcome-v1", ADMIN_WA = "628997899187";

  const COPY = {
    en: {
      welcome: "Welcome to Naturalife Bali", intro: "Natural ingredients for everyday cooking, baking and better living — delivered across Bali and Indonesia.",
      how: "How would you like to shop?", guest: "Continue as guest", guestNote: "Shop without an account. No additional discount.",
      member: "Become a member", memberNote: "Free to join — 5–15% off + Rp 2.000 off shipping.", haveAccount: "Already a member?", signIn: "Sign in",
      signupTitle: "Become a member", signupIntro: "Join Naturalife Bali for free and enjoy Member Exclusives on every order.",
      name: "Full name", namePh: "How shall we greet you?", maps: "Your location on Google Maps", mapsPh: "https://maps.app.goo.gl/…",
      mapsHint: "Open Google Maps, find your home, tap Share → Copy link, and paste it here.", detail: "House / villa number, building name", detailPh: "e.g. Villa Kenanga No. 7", optional: "optional",
      whatsapp: "WhatsApp number", whatsappPh: "+62 812 3456 7890", email: "Email", emailPh: "you@example.com",
      password: "Password", passwordPh: "At least 8 characters", password2: "Confirm password", password2Ph: "Type your password again",
      bizToggle: "I'm buying for a business (B2B / corporate prices)", company: "Company / business name", companyPh: "e.g. Kopi Sanur Cafe", bizType: "Type of business",
      bizTypes: ["Cafe / restaurant", "Bakery", "Hotel / villa", "Shop / reseller", "Catering", "Other"], bizNote: "We review B2B applications and approve them on WhatsApp/Telegram — usually within a day.",
      err_invalid_company: "Please enter your company or business name.", b2bSent: "Your B2B application has been sent. You'll see the B2B bulk prices as soon as we approve it.",
      signUp: "Sign up", signUpNote: "Member discounts apply automatically at checkout.", back: "← Back", working: "Please wait…",
      signinTitle: "Welcome back", signinIntro: "Sign in to get your member discounts.", forgot: "Forgot your password? Message us on WhatsApp.", newHere: "New here?",
      thanksTitle: "Thank you for being our loyal member.", thanksText: "Now you can use the member discount of 5%–15%.", codeLabel: "Member Exclusives",
      codeNote: "Applied automatically at checkout, on the products total before shipping.", shop: "Start shopping", copy: "Copy", copied: "Copied",
      backTitle: "Welcome back, {name}!", backText: "Your member discounts are applied automatically at checkout.", cont: "Continue shopping",
      signOut: "Sign out", menuSignIn: "Member sign in", close: "Close",
      err_invalid_email: "Please enter a valid email address.", err_weak_password: "The password needs at least 8 characters.",
      err_mismatch: "The two passwords don’t match.", err_invalid_name: "Please enter your name.", err_invalid_phone: "Please enter an active WhatsApp number, e.g. +62 812 3456 7890.",
      err_invalid_maps: "Please paste a Google Maps link (maps.app.goo.gl or google.com/maps).", err_email_exists: "This email is already registered. Please sign in instead.",
      err_wrong_login: "Email or password is incorrect.", err_unavailable: "Something went wrong. Please try again in a moment."
    },
    id: {
      welcome: "Selamat datang di Naturalife Bali", intro: "Bahan makanan alami untuk memasak, memanggang, dan hidup lebih sehat setiap hari — dikirim ke seluruh Bali dan Indonesia.",
      how: "Ingin berbelanja sebagai…", guest: "Lanjut sebagai tamu", guestNote: "Belanja tanpa akun. Tanpa diskon tambahan.",
      member: "Jadi member", memberNote: "Gratis — diskon 5–15% + potongan ongkir Rp 2.000.", haveAccount: "Sudah jadi member?", signIn: "Masuk",
      signupTitle: "Jadi member", signupIntro: "Gabung gratis dengan Naturalife Bali dan nikmati Member Exclusives di setiap pesanan.",
      name: "Nama lengkap", namePh: "Kami harus memanggil Anda siapa?", maps: "Lokasi Anda di Google Maps", mapsPh: "https://maps.app.goo.gl/…",
      mapsHint: "Buka Google Maps, cari rumah Anda, ketuk Bagikan → Salin link, lalu tempel di sini.", detail: "Nomor rumah / villa, nama gedung", detailPh: "contoh: Villa Kenanga No. 7", optional: "opsional",
      whatsapp: "Nomor WhatsApp", whatsappPh: "+62 812 3456 7890", email: "Email", emailPh: "anda@contoh.com",
      password: "Kata sandi", passwordPh: "Minimal 8 karakter", password2: "Ulangi kata sandi", password2Ph: "Ketik ulang kata sandi Anda",
      bizToggle: "Saya membeli untuk usaha (harga B2B / korporat)", company: "Nama perusahaan / usaha", companyPh: "mis. Kopi Sanur Cafe", bizType: "Jenis usaha",
      bizTypes: ["Kafe / restoran", "Bakery", "Hotel / villa", "Toko / reseller", "Katering", "Lainnya"], bizNote: "Pengajuan B2B kami cek dan setujui — biasanya dalam 1 hari.",
      err_invalid_company: "Mohon isi nama perusahaan atau usaha Anda.", b2bSent: "Pengajuan B2B Anda sudah terkirim. Harga grosir B2B akan tampil setelah kami setujui.",
      signUp: "Daftar", signUpNote: "Diskon member otomatis terpakai saat checkout.", back: "← Kembali", working: "Mohon tunggu…",
      signinTitle: "Selamat datang kembali", signinIntro: "Masuk untuk mendapatkan diskon member Anda.", forgot: "Lupa kata sandi? Hubungi kami lewat WhatsApp.", newHere: "Belum punya akun?",
      thanksTitle: "Terima kasih telah menjadi member setia kami.", thanksText: "Sekarang Anda bisa memakai diskon member 5%–15%.", codeLabel: "Member Exclusives",
      codeNote: "Otomatis terpakai saat checkout, dari total belanja sebelum ongkir.", shop: "Mulai belanja", copy: "Salin", copied: "Tersalin",
      backTitle: "Selamat datang kembali, {name}!", backText: "Diskon member Anda otomatis terpakai saat checkout.", cont: "Lanjut belanja",
      signOut: "Keluar", menuSignIn: "Masuk member", close: "Tutup",
      err_invalid_email: "Masukkan alamat email yang valid.", err_weak_password: "Kata sandi minimal 8 karakter.",
      err_mismatch: "Kedua kata sandi tidak sama.", err_invalid_name: "Masukkan nama Anda.", err_invalid_phone: "Masukkan nomor WhatsApp aktif, contoh +62 812 3456 7890.",
      err_invalid_maps: "Tempel link Google Maps (maps.app.goo.gl atau google.com/maps).", err_email_exists: "Email ini sudah terdaftar. Silakan masuk.",
      err_wrong_login: "Email atau kata sandi salah.", err_unavailable: "Terjadi kendala. Silakan coba lagi sebentar."
    },
    ru: {
      welcome: "Добро пожаловать в Naturalife Bali", intro: "Натуральные продукты для повседневной готовки, выпечки и здоровой жизни — с доставкой по Бали и Индонезии.",
      how: "Как вы хотите делать покупки?", guest: "Продолжить как гость", guestNote: "Покупки без аккаунта. Без дополнительной скидки.",
      member: "Стать участником", memberNote: "Бесплатно — скидка 5–15% + Rp 2.000 на доставку.", haveAccount: "Уже участник?", signIn: "Войти",
      signupTitle: "Стать участником", signupIntro: "Присоединяйтесь к Naturalife Bali бесплатно и получайте скидки участника на каждый заказ.",
      name: "Имя и фамилия", namePh: "Как к вам обращаться?", maps: "Ваше местоположение в Google Maps", mapsPh: "https://maps.app.goo.gl/…",
      mapsHint: "Откройте Google Maps, найдите свой дом, нажмите «Поделиться» → «Копировать ссылку» и вставьте сюда.", detail: "Номер дома / виллы, здание", detailPh: "напр. Villa Kenanga No. 7", optional: "необязательно",
      whatsapp: "Номер WhatsApp", whatsappPh: "+62 812 3456 7890", email: "Email", emailPh: "you@example.com",
      password: "Пароль", passwordPh: "Не менее 8 символов", password2: "Повторите пароль", password2Ph: "Введите пароль ещё раз",
      bizToggle: "Покупаю для бизнеса (цены B2B)", company: "Название компании", companyPh: "напр. Kopi Sanur Cafe", bizType: "Тип бизнеса",
      bizTypes: ["Кафе / ресторан", "Пекарня", "Отель / вилла", "Магазин / реселлер", "Кейтеринг", "Другое"], bizNote: "Мы проверяем заявки B2B — обычно в течение дня.",
      err_invalid_company: "Укажите название компании.", b2bSent: "Заявка B2B отправлена. Оптовые цены B2B появятся после одобрения.",
      signUp: "Зарегистрироваться", signUpNote: "Скидки участника применяются автоматически при оформлении.", back: "← Назад", working: "Подождите…",
      signinTitle: "С возвращением", signinIntro: "Войдите, чтобы получить скидки участника.", forgot: "Забыли пароль? Напишите нам в WhatsApp.", newHere: "Впервые у нас?",
      thanksTitle: "Спасибо, что вы с нами!", thanksText: "Теперь вам доступна скидка участника 5%–15%.", codeLabel: "Скидки участника",
      codeNote: "Применяются автоматически при оформлении, к сумме товаров до доставки.", shop: "За покупками", copy: "Копировать", copied: "Скопировано",
      backTitle: "С возвращением, {name}!", backText: "Ваши скидки участника применяются автоматически при оформлении.", cont: "Продолжить покупки",
      signOut: "Выйти", menuSignIn: "Вход для участников", close: "Закрыть",
      err_invalid_email: "Введите корректный email.", err_weak_password: "Пароль должен содержать не менее 8 символов.",
      err_mismatch: "Пароли не совпадают.", err_invalid_name: "Введите ваше имя.", err_invalid_phone: "Введите действующий номер WhatsApp, напр. +62 812 3456 7890.",
      err_invalid_maps: "Вставьте ссылку Google Maps (maps.app.goo.gl или google.com/maps).", err_email_exists: "Этот email уже зарегистрирован. Пожалуйста, войдите.",
      err_wrong_login: "Неверный email или пароль.", err_unavailable: "Что-то пошло не так. Попробуйте ещё раз."
    }
  };

  const langSel = document.getElementById("language");
  const lang = () => (langSel && COPY[langSel.value] ? langSel.value : "en");
  const t = (k, v) => String(COPY[lang()][k] ?? COPY.en[k] ?? k).replace("{name}", v ?? "");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }, del: k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } } };
  /* "Seen" lasts for this visit only (sessionStorage): guests see the welcome popup again on their next visit.
     Signed-in members never see it. Removes the old forever-flag so everyone who closed it once sees it again. */
  const visit = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: k => { try { sessionStorage.setItem(k, "1"); } catch (e) { /* private mode */ } } };
  try { localStorage.removeItem(SEEN); } catch (e) { /* ignore */ }

  /* ---------- member state ---------- */
  function tokenExpired(token) {
    try { const body = JSON.parse(atob(String(token).split(".")[0].replace(/-/g, "+").replace(/_/g, "/"))); return !(body.exp > Date.now()); } catch (e) { return true; }
  }
  let state = null;
  try { state = JSON.parse(store.get(STORE) || "null"); } catch (e) { state = null; }
  if (state && (!state.token || tokenExpired(state.token))) { state = null; store.del(STORE); }
  function save(s) { state = s; if (s) store.set(STORE, JSON.stringify(s)); else store.del(STORE); emit(); }
  function emit() { document.dispatchEvent(new CustomEvent("nl-member", { detail: state })); renderMenuItem(); }

  async function api(body) {
    const r = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) throw new Error(data.error || "unavailable");
    return data;
  }

  /* ---------- dialog ---------- */
  const dialog = document.createElement("dialog");
  dialog.className = "member-dialog";
  dialog.setAttribute("aria-labelledby", "member-title");
  document.body.appendChild(dialog);
  let step = "choose", appliedB2B = false;

  const field = (name, type, label, ph, opts = {}) =>
    '<label class="mf"><span>' + esc(label) + (opts.optional ? ' <em>(' + esc(t("optional")) + ")</em>" : "") + "</span>" +
    '<input name="' + name + '" type="' + type + '" placeholder="' + esc(ph) + '"' + (opts.optional ? "" : " required") + (opts.auto ? ' autocomplete="' + opts.auto + '"' : "") + (opts.extra || "") + ">" +
    (opts.hint ? "<small>" + esc(opts.hint) + "</small>" : "") + "</label>";

  /** "Buying for a business?" — company name + type, sent with the sign-up as a B2B application. */
  function bizFields() {
    const types = (COPY[lang()] || COPY.en).bizTypes || COPY.en.bizTypes;
    return '<label class="mf-biz"><input type="checkbox" name="is_business" data-biz-toggle> <span>' + esc(t("bizToggle")) + "</span></label>" +
      '<div class="mf-biz-fields" data-biz-fields hidden>' + field("b2b_company", "text", t("company"), t("companyPh"), { optional: true, extra: ' maxlength="120" autocomplete="organization"' }) +
      '<label class="mf"><span>' + esc(t("bizType")) + '</span><select name="b2b_type">' + types.map(x => "<option>" + esc(x) + "</option>").join("") + "</select></label>" +
      "<small class=\"mf-biz-note\">" + esc(t("bizNote")) + "</small></div>";
  }

  function langPills() {
    return '<div class="member-langs" role="group" aria-label="Language">' + ["en", "id", "ru"].map(l => '<button type="button" data-lang="' + l + '" aria-pressed="' + (lang() === l) + '">' + l.toUpperCase() + "</button>").join("") + "</div>";
  }

  function render() {
    let html = '<button type="button" class="member-x" data-close aria-label="' + esc(t("close")) + '">×</button>';
    if (step === "choose") {
      html += langPills() + '<img class="member-logo" src="/logo.png" alt="Naturalife Bali">' +
        '<h2 id="member-title">' + esc(t("welcome")) + '</h2><p class="member-intro">' + esc(t("intro")) + "</p>" +
        '<p class="member-how">' + esc(t("how")) + "</p>" +
        '<div class="member-choices"><div class="member-choice"><button type="button" class="member-btn ghost" data-guest>' + esc(t("guest")) + "</button><small>" + esc(t("guestNote")) + "</small></div>" +
        '<div class="member-choice"><button type="button" class="member-btn" data-step="signup">' + esc(t("member")) + "</button><small><b>" + esc(t("memberNote")) + "</b></small></div></div>" +
        '<p class="member-switch">' + esc(t("haveAccount")) + ' <button type="button" class="member-link" data-step="signin">' + esc(t("signIn")) + "</button></p>";
    } else if (step === "signup") {
      html += '<h2 id="member-title">' + esc(t("signupTitle")) + '</h2><p class="member-intro">' + esc(t("signupIntro")) + "</p>" +
        '<form class="member-form" data-form="signup" novalidate>' +
        field("name", "text", t("name"), t("namePh"), { auto: "name", extra: ' maxlength="80"' }) +
        field("maps_link", "url", t("maps"), t("mapsPh"), { hint: t("mapsHint"), extra: ' inputmode="url"' }) +
        field("address_detail", "text", t("detail"), t("detailPh"), { optional: true, extra: ' maxlength="160"' }) +
        field("phone", "tel", t("whatsapp"), t("whatsappPh"), { auto: "tel", extra: ' inputmode="tel"' }) +
        field("email", "email", t("email"), t("emailPh"), { auto: "email" }) +
        '<div class="mf-row">' + field("password", "password", t("password"), t("passwordPh"), { auto: "new-password", extra: ' minlength="8"' }) +
        field("password2", "password", t("password2"), t("password2Ph"), { auto: "new-password" }) + "</div>" +
        bizFields() +
        '<input name="website" tabindex="-1" autocomplete="off" class="member-hp" aria-hidden="true">' +
        '<p class="member-error" role="alert"></p>' +
        '<div class="member-submit"><button type="submit" class="member-btn">' + esc(t("signUp")) + "</button><small>" + esc(t("signUpNote")) + "</small></div></form>" +
        '<p class="member-switch"><button type="button" class="member-link" data-step="choose">' + esc(t("back")) + "</button> · " + esc(t("haveAccount")) + ' <button type="button" class="member-link" data-step="signin">' + esc(t("signIn")) + "</button></p>";
    } else if (step === "signin") {
      html += '<h2 id="member-title">' + esc(t("signinTitle")) + '</h2><p class="member-intro">' + esc(t("signinIntro")) + "</p>" +
        '<form class="member-form" data-form="signin" novalidate>' +
        field("email", "email", t("email"), t("emailPh"), { auto: "email" }) +
        field("password", "password", t("password"), "", { auto: "current-password" }) +
        '<p class="member-error" role="alert"></p>' +
        '<div class="member-submit"><button type="submit" class="member-btn">' + esc(t("signIn")) + "</button></div></form>" +
        '<p class="member-switch"><a class="member-link" href="https://wa.me/' + ADMIN_WA + '" target="_blank" rel="noopener">' + esc(t("forgot")) + "</a></p>" +
        '<p class="member-switch">' + esc(t("newHere")) + ' <button type="button" class="member-link" data-step="signup">' + esc(t("member")) + "</button></p>";
    } else if (step === "thanks") {
      html += '<div class="member-celebrate" aria-hidden="true">🌿</div><h2 id="member-title">' + esc(t("thanksTitle")) + '</h2><p class="member-intro big">' + esc(t("thanksText")) + "</p>" +
        tiersHtml() + '<small class="member-note">' + esc(t("codeNote")) + "</small>" +
        (appliedB2B ? '<p class="member-b2b-sent">🏢 ' + esc(t("b2bSent")) + "</p>" : "") +
        '<button type="button" class="member-btn wide" data-close>' + esc(t("shop")) + "</button>";
    } else if (step === "back") {
      html += '<div class="member-celebrate" aria-hidden="true">🌿</div><h2 id="member-title">' + esc(t("backTitle", state && state.member && state.member.name.split(" ")[0])) + '</h2><p class="member-intro">' + esc(t("backText")) + "</p>" +
        '<button type="button" class="member-btn wide" data-close>' + esc(t("cont")) + "</button>";
    }
    dialog.innerHTML = '<div class="member-card">' + html + "</div>";
    const first = dialog.querySelector("input:not(.member-hp)"), card = dialog.querySelector(".member-card");
    card.setAttribute("tabindex", "-1");
    setTimeout(() => (first || card).focus({ preventScroll: true }), 30);
  }

  /** The poster's rules, shown after sign-up. Kept in sync with voucher.js and the server. */
  const TIERS = [[90000, 5], [200000, 10], [500000, 15]];
  const TIER_COPY = { en: ["min. purchase", "Shipping discount", "per transaction"], id: ["min. belanja", "Potongan ongkir", "per transaksi"], ru: ["от", "Скидка на доставку", "за заказ"] };
  function tiersHtml() {
    const w = TIER_COPY[lang()] || TIER_COPY.en, rp = n => "Rp " + n.toLocaleString("id-ID");
    return '<div class="member-tiers"><strong class="member-tiers-title">' + esc(t("codeLabel")) + "</strong><ul>" +
      TIERS.map(([min, p]) => "<li><b>" + p + "% OFF</b><span>" + esc(w[0]) + " " + rp(min) + "</span></li>").join("") +
      '<li class="ship"><b>' + rp(2000) + "</b><span>" + esc(w[1]) + " · " + esc(w[2]) + "</span></li></ul></div>";
  }

  function open(s) { step = s || "choose"; render(); if (!dialog.open) dialog.showModal(); }
  function close() { if (dialog.open) dialog.close(); }

  function formError(form, code) { const el = form.querySelector(".member-error"); el.textContent = t("err_" + code) || t("err_unavailable"); el.hidden = false; }

  async function submit(form) {
    const kind = form.dataset.form, data = Object.fromEntries(new FormData(form)), btn = form.querySelector('button[type="submit"]'), label = btn.textContent;
    form.querySelector(".member-error").textContent = "";
    if (kind === "signup") {
      if ((data.name || "").trim().length < 2) return formError(form, "invalid_name");
      if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl|(www\.)?google\.[a-z.]+|maps\.google\.[a-z.]+)\//i.test((data.maps_link || "").trim())) return formError(form, "invalid_maps");
      if (!/^\+?[\d\s-]{9,20}$/.test((data.phone || "").trim())) return formError(form, "invalid_phone");
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test((data.email || "").trim())) return formError(form, "invalid_email");
      if ((data.password || "").length < 8) return formError(form, "weak_password");
      if (data.password !== data.password2) return formError(form, "mismatch");
      if (data.is_business && (data.b2b_company || "").trim().length < 2) return formError(form, "invalid_company");
    } else if (!data.email || !data.password) return formError(form, "wrong_login");
    btn.disabled = true; btn.textContent = t("working");
    try {
      const body = kind === "signup"
        ? { action: "member_signup", name: data.name, maps_link: data.maps_link, address_detail: data.address_detail, phone: data.phone, email: data.email, password: data.password, website: data.website,
            ...(data.is_business ? { b2b_company: data.b2b_company, b2b_type: data.b2b_type } : {}) }
        : { action: "member_login", email: data.email, password: data.password };
      const r = await api(body);
      visit.set(SEEN);
      appliedB2B = kind === "signup" && !!data.is_business;
      save({ token: r.token, member: r.member });
      step = kind === "signup" ? "thanks" : "back"; render();
    } catch (e) {
      formError(form, COPY.en["err_" + e.message] ? e.message : "unavailable");
      btn.disabled = false; btn.textContent = label;
    }
  }

  dialog.addEventListener("click", async e => {
    const el = e.target;
    if (el === dialog || el.closest("[data-close]")) { visit.set(SEEN); close(); return; }
    if (el.closest("[data-guest]")) { visit.set(SEEN); close(); return; }
    const s = el.closest("[data-step]"); if (s) { step = s.dataset.step; render(); return; }
    const l = el.closest("[data-lang]");
    if (l && langSel) { langSel.value = l.dataset.lang; langSel.dispatchEvent(new Event("change", { bubbles: true })); render(); return; }
    const c = el.closest("[data-copy]");
    if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); } catch (err) { /* ignore */ } c.textContent = t("copied"); setTimeout(() => { c.textContent = t("copy"); }, 1600); }
  });
  dialog.addEventListener("submit", e => { e.preventDefault(); submit(e.target); });
  dialog.addEventListener("change", e => {
    if (!e.target.matches("[data-biz-toggle]")) return;
    const box = dialog.querySelector("[data-biz-fields]"); box.hidden = !e.target.checked;
    if (e.target.checked) box.querySelector("input").focus();
  });
  dialog.addEventListener("cancel", () => visit.set(SEEN));
  if (langSel) langSel.addEventListener("change", () => { if (dialog.open && !dialog.querySelector("form")) render(); renderMenuItem(); });

  /* ---------- header menu item ---------- */
  function renderMenuItem() {
    const menu = document.getElementById("site-menu");
    if (!menu) return;
    let item = menu.querySelector("[data-member-item]");
    if (!item) { item = document.createElement("button"); item.type = "button"; item.className = "site-menu-member"; item.setAttribute("data-member-item", ""); menu.appendChild(item); }
    item.textContent = state ? t("signOut") + " · " + (state.member.name || "").split(" ")[0] : t("menuSignIn");
  }
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-member-item]")) return;
    if (state) save(null); else open("signin");
  });

  /* ---------- checkout: fill in the member's name and WhatsApp ---------- */
  const checkoutBtn = document.getElementById("checkout-button");
  if (checkoutBtn) checkoutBtn.addEventListener("click", () => setTimeout(() => {
    if (!state || !state.member) return;
    const f = document.getElementById("checkout-form"); if (!f) return;
    if (f.elements.customer_name && !f.elements.customer_name.value) f.elements.customer_name.value = state.member.name || "";
    if (f.elements.phone && !f.elements.phone.value) { f.elements.phone.value = state.member.phone || ""; f.elements.phone.dispatchEvent(new Event("input", { bubbles: true })); }
  }, 60));

  window.NLMember = {
    get: () => (state ? state.member : null),
    token: () => (state ? state.token : ""),
    payload: () => (state ? { member_token: state.token } : {}),
    open, signOut: () => save(null)
  };
  emit();
  if (!state && !visit.get(SEEN) && !/[?&]theme-preview=1/.test(location.search)) setTimeout(() => open("choose"), 900);
})();
