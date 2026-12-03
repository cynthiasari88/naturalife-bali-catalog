/* Naturalife Bali — membership.
   First visit: welcome pop-up (Guest / Membership). Members sign up or sign in; the server returns a signed member
   ticket (no database session in the browser). Vouchers at checkout are for members only. */
(() => {
  "use strict";
  const ENDPOINT = "https://fvxbssqitctrdmxysiqb.supabase.co/functions/v1/submit-store-order";
  const KEY = "sb_publishable_2O8WRCv_BAhL7BEVtnTgfQ_GfGzIgFR";
  const STORE = "nl-member-v1", SEEN = "nl-welcome-v1", ADMIN_WA = "628997899187";

  const COPY = {
    en: {
      welcome: "Welcome to Naturalife Bali", intro: "Natural ingredients for everyday cooking, baking and better living — delivered across Bali and Indonesia.",
      how: "How would you like to shop?", guest: "Continue as guest", guestNote: "Shop without an account. Vouchers are for members only.",
      member: "Become a member", memberNote: "Free to join — get a 5% welcome voucher.", haveAccount: "Already a member?", signIn: "Sign in",
      signupTitle: "Become a member", signupIntro: "Join Naturalife Bali for free and get a 5% welcome voucher for your first order.",
      name: "Full name", namePh: "How shall we greet you?", maps: "Your location on Google Maps", mapsPh: "https://maps.app.goo.gl/…",
      mapsHint: "Open Google Maps, find your home, tap Share → Copy link, and paste it here.", detail: "House / villa number, building name", detailPh: "e.g. Villa Kenanga No. 7", optional: "optional",
      whatsapp: "WhatsApp number", whatsappPh: "+62 812 3456 7890", email: "Email", emailPh: "you@example.com",
      password: "Password", passwordPh: "At least 8 characters", password2: "Confirm password", password2Ph: "Type your password again",
      signUp: "Sign up", signUpNote: "Get your 5% welcome voucher right away.", back: "← Back", working: "Please wait…",
      signinTitle: "Welcome back", signinIntro: "Sign in to use your member vouchers.", forgot: "Forgot your password? Message us on WhatsApp.", newHere: "New here?",
      thanksTitle: "Thank you for being our loyal member.", thanksText: "Now you can use the 5% discount.", codeLabel: "Your welcome voucher",
      codeNote: "It’s applied automatically at checkout — one use, no expiry.", shop: "Start shopping", copy: "Copy", copied: "Copied",
      backTitle: "Welcome back, {name}!", backText: "Your member vouchers are ready to use at checkout.", cont: "Continue shopping",
      signOut: "Sign out", menuSignIn: "Member sign in", close: "Close",
      err_invalid_email: "Please enter a valid email address.", err_weak_password: "The password needs at least 8 characters.",
      err_mismatch: "The two passwords don’t match.", err_invalid_name: "Please enter your name.", err_invalid_phone: "Please enter an active WhatsApp number, e.g. +62 812 3456 7890.",
      err_invalid_maps: "Please paste a Google Maps link (maps.app.goo.gl or google.com/maps).", err_email_exists: "This email is already registered. Please sign in instead.",
      err_wrong_login: "Email or password is incorrect.", err_unavailable: "Something went wrong. Please try again in a moment."
    },
    id: {
      welcome: "Selamat datang di Naturalife Bali", intro: "Bahan makanan alami untuk memasak, memanggang, dan hidup lebih sehat setiap hari — dikirim ke seluruh Bali dan Indonesia.",
      how: "Ingin berbelanja sebagai…", guest: "Lanjut sebagai tamu", guestNote: "Belanja tanpa akun. Voucher hanya untuk member.",
      member: "Jadi member", memberNote: "Gratis — dapatkan voucher selamat datang 5%.", haveAccount: "Sudah jadi member?", signIn: "Masuk",
      signupTitle: "Jadi member", signupIntro: "Gabung gratis dengan Naturalife Bali dan dapatkan voucher 5% untuk pesanan pertama Anda.",
      name: "Nama lengkap", namePh: "Kami harus memanggil Anda siapa?", maps: "Lokasi Anda di Google Maps", mapsPh: "https://maps.app.goo.gl/…",
      mapsHint: "Buka Google Maps, cari rumah Anda, ketuk Bagikan → Salin link, lalu tempel di sini.", detail: "Nomor rumah / villa, nama gedung", detailPh: "contoh: Villa Kenanga No. 7", optional: "opsional",
      whatsapp: "Nomor WhatsApp", whatsappPh: "+62 812 3456 7890", email: "Email", emailPh: "anda@contoh.com",
      password: "Kata sandi", passwordPh: "Minimal 8 karakter", password2: "Ulangi kata sandi", password2Ph: "Ketik ulang kata sandi Anda",
      signUp: "Daftar", signUpNote: "Voucher selamat datang 5% langsung untuk Anda.", back: "← Kembali", working: "Mohon tunggu…",
      signinTitle: "Selamat datang kembali", signinIntro: "Masuk untuk memakai voucher member Anda.", forgot: "Lupa kata sandi? Hubungi kami lewat WhatsApp.", newHere: "Belum punya akun?",
      thanksTitle: "Terima kasih telah menjadi member setia kami.", thanksText: "Sekarang Anda bisa memakai diskon 5%.", codeLabel: "Voucher selamat datang Anda",
      codeNote: "Otomatis terpakai saat checkout — sekali pakai, tanpa batas waktu.", shop: "Mulai belanja", copy: "Salin", copied: "Tersalin",
      backTitle: "Selamat datang kembali, {name}!", backText: "Voucher member Anda siap dipakai saat checkout.", cont: "Lanjut belanja",
      signOut: "Keluar", menuSignIn: "Masuk member", close: "Tutup",
      err_invalid_email: "Masukkan alamat email yang valid.", err_weak_password: "Kata sandi minimal 8 karakter.",
      err_mismatch: "Kedua kata sandi tidak sama.", err_invalid_name: "Masukkan nama Anda.", err_invalid_phone: "Masukkan nomor WhatsApp aktif, contoh +62 812 3456 7890.",
      err_invalid_maps: "Tempel link Google Maps (maps.app.goo.gl atau google.com/maps).", err_email_exists: "Email ini sudah terdaftar. Silakan masuk.",
      err_wrong_login: "Email atau kata sandi salah.", err_unavailable: "Terjadi kendala. Silakan coba lagi sebentar."
    },
    ru: {
      welcome: "Добро пожаловать в Naturalife Bali", intro: "Натуральные продукты для повседневной готовки, выпечки и здоровой жизни — с доставкой по Бали и Индонезии.",
      how: "Как вы хотите делать покупки?", guest: "Продолжить как гость", guestNote: "Покупки без аккаунта. Промокоды — только для участников.",
      member: "Стать участником", memberNote: "Бесплатно — приветственная скидка 5%.", haveAccount: "Уже участник?", signIn: "Войти",
      signupTitle: "Стать участником", signupIntro: "Присоединяйтесь к Naturalife Bali бесплатно и получите скидку 5% на первый заказ.",
      name: "Имя и фамилия", namePh: "Как к вам обращаться?", maps: "Ваше местоположение в Google Maps", mapsPh: "https://maps.app.goo.gl/…",
      mapsHint: "Откройте Google Maps, найдите свой дом, нажмите «Поделиться» → «Копировать ссылку» и вставьте сюда.", detail: "Номер дома / виллы, здание", detailPh: "напр. Villa Kenanga No. 7", optional: "необязательно",
      whatsapp: "Номер WhatsApp", whatsappPh: "+62 812 3456 7890", email: "Email", emailPh: "you@example.com",
      password: "Пароль", passwordPh: "Не менее 8 символов", password2: "Повторите пароль", password2Ph: "Введите пароль ещё раз",
      signUp: "Зарегистрироваться", signUpNote: "Приветственная скидка 5% — сразу после регистрации.", back: "← Назад", working: "Подождите…",
      signinTitle: "С возвращением", signinIntro: "Войдите, чтобы использовать промокоды участника.", forgot: "Забыли пароль? Напишите нам в WhatsApp.", newHere: "Впервые у нас?",
      thanksTitle: "Спасибо, что вы с нами!", thanksText: "Теперь вам доступна скидка 5%.", codeLabel: "Ваш приветственный промокод",
      codeNote: "Применяется автоматически при оформлении — одноразовый, без срока действия.", shop: "За покупками", copy: "Копировать", copied: "Скопировано",
      backTitle: "С возвращением, {name}!", backText: "Ваши промокоды участника готовы к использованию.", cont: "Продолжить покупки",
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
  let step = "choose";

  const field = (name, type, label, ph, opts = {}) =>
    '<label class="mf"><span>' + esc(label) + (opts.optional ? ' <em>(' + esc(t("optional")) + ")</em>" : "") + "</span>" +
    '<input name="' + name + '" type="' + type + '" placeholder="' + esc(ph) + '"' + (opts.optional ? "" : " required") + (opts.auto ? ' autocomplete="' + opts.auto + '"' : "") + (opts.extra || "") + ">" +
    (opts.hint ? "<small>" + esc(opts.hint) + "</small>" : "") + "</label>";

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
      const code = state && state.welcome_code;
      html += '<div class="member-celebrate" aria-hidden="true">🌿</div><h2 id="member-title">' + esc(t("thanksTitle")) + '</h2><p class="member-intro big">' + esc(t("thanksText")) + "</p>" +
        (code ? '<div class="member-code"><span>' + esc(t("codeLabel")) + "</span><strong>" + esc(code) + '</strong><button type="button" class="member-copy" data-copy="' + esc(code) + '">' + esc(t("copy")) + "</button></div><small class=\"member-note\">" + esc(t("codeNote")) + "</small>" : "") +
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
    } else if (!data.email || !data.password) return formError(form, "wrong_login");
    btn.disabled = true; btn.textContent = t("working");
    try {
      const body = kind === "signup"
        ? { action: "member_signup", name: data.name, maps_link: data.maps_link, address_detail: data.address_detail, phone: data.phone, email: data.email, password: data.password, website: data.website }
        : { action: "member_login", email: data.email, password: data.password };
      const r = await api(body);
      store.set(SEEN, "1");
      save({ token: r.token, member: r.member, welcome_code: r.welcome_code, welcome_percent: r.welcome_percent });
      step = kind === "signup" ? "thanks" : "back"; render();
    } catch (e) {
      formError(form, COPY.en["err_" + e.message] ? e.message : "unavailable");
      btn.disabled = false; btn.textContent = label;
    }
  }

  dialog.addEventListener("click", async e => {
    const el = e.target;
    if (el === dialog || el.closest("[data-close]")) { store.set(SEEN, "1"); close(); return; }
    if (el.closest("[data-guest]")) { store.set(SEEN, "1"); close(); return; }
    const s = el.closest("[data-step]"); if (s) { step = s.dataset.step; render(); return; }
    const l = el.closest("[data-lang]");
    if (l && langSel) { langSel.value = l.dataset.lang; langSel.dispatchEvent(new Event("change", { bubbles: true })); render(); return; }
    const c = el.closest("[data-copy]");
    if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); } catch (err) { /* ignore */ } c.textContent = t("copied"); setTimeout(() => { c.textContent = t("copy"); }, 1600); }
  });
  dialog.addEventListener("submit", e => { e.preventDefault(); submit(e.target); });
  dialog.addEventListener("cancel", () => store.set(SEEN, "1"));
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
    welcome: () => (state ? state.welcome_code : ""),
    payload: () => (state ? { member_token: state.token } : {}),
    open, signOut: () => save(null)
  };
  emit();
  if (!state && !store.get(SEEN) && !/[?&]theme-preview=1/.test(location.search)) setTimeout(() => open("choose"), 900);
})();
