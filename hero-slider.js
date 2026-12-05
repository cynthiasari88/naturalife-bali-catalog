/* Naturalife Bali — homepage hero slideshow.
   Built from the published theme (Website appearance → Homepage hero → Slideshow). Each slide uses <picture> with a
   desktop (2400 px), tablet (1600 px) and phone (1080×1920) photo, so every device downloads only its own size. */
(() => {
  "use strict";
  const hero = document.querySelector(".hero");
  if (!hero) return;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LABELS = { en: ["Previous slide", "Next slide", "Slide {n} of {t}"], id: ["Slide sebelumnya", "Slide berikutnya", "Slide {n} dari {t}"], ru: ["Предыдущий слайд", "Следующий слайд", "Слайд {n} из {t}"] };
  let root = null, slides = [], index = 0, timer = 0, interval = 6000, paused = false, signature = "";

  const lang = () => { const v = (document.getElementById("language") || {}).value; return LABELS[v] ? v : "en"; };
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let fit = "cover", mobileWhole = true;
  const SMALL = "(max-width: 1024px)";
  function pictureHtml(s, i) {
    const lazy = i > 1; // first two load right away; the rest just before they appear
    const a = lazy ? "data-" : "";
    // Phones show the whole image (the optional phone design, else the tablet size). Only "Fill" + "Fill the screen" uses the 9:16 crop.
    const phone = fit === "contain" || mobileWhole ? (s.ph || s.md || s.lg) : s.sm;
    return '<picture class="hero-slide' + (fit === "cover" && !mobileWhole && s.sm ? " has-sm" : "") + (i === 0 ? " is-active" : "") + '" data-i="' + i + '" style="--fp:' + s.fx + "% " + s.fy + '%">' +
      '<span class="hero-slide-bg" aria-hidden="true"></span>' +
      (phone ? '<source media="(max-width: 760px)" ' + a + 'srcset="' + esc(phone) + '">' : "") +
      (fit === "contain" ? "<img " + a + 'srcset="' + esc((s.md ? s.md + " 1600w, " : "") + s.lg + " 2400w") + '" sizes="100vw" ' + a + 'src="' + esc(s.lg) + '" alt="" decoding="async"' + (i === 0 ? ' fetchpriority="high"' : "") + "></picture>" : "") +
      (fit !== "contain" && s.md ? '<source media="(max-width: 1280px)" ' + a + 'srcset="' + esc(s.md) + '">' : "") +
      (fit === "contain" ? "" : "<img " + a + 'src="' + esc(s.lg) + '" alt="" decoding="async"' + (i === 0 ? ' fetchpriority="high"' : "") + "></picture>");
  }

  function load(i) {
    const pic = root && root.querySelector('.hero-slide[data-i="' + i + '"]');
    if (!pic) return;
    pic.querySelectorAll("[data-srcset]").forEach(el => { el.setAttribute("srcset", el.dataset.srcset); el.removeAttribute("data-srcset"); });
    pic.querySelectorAll("[data-src]").forEach(el => { el.setAttribute("src", el.dataset.src); el.removeAttribute("data-src"); });
  }

  function show(i, fromUser) {
    if (!slides.length) return;
    index = (i + slides.length) % slides.length;
    load(index); load((index + 1) % slides.length);
    root.querySelectorAll(".hero-slide, .hero-backdrop span").forEach(p => p.classList.toggle("is-active", Number(p.dataset.i) === index));
    root.querySelectorAll(".hero-dot").forEach((d, n) => d.setAttribute("aria-current", String(n === index)));
    if (fromUser) restart();
  }

  function restart() {
    clearInterval(timer);
    if (slides.length > 1 && !reduceMotion && !paused) timer = setInterval(() => show(index + 1), interval);
  }

  /** Whole-image mode: an elegant card that keeps the image's proportions. Desktop height is capped by "Banner size";
      phones show it full width. The box is sized exactly to the image, so nothing is cropped or stretched. */
  const BANNER_HEIGHT = { small: 340, medium: 440, large: 560 };
  let bannerSize = "medium";
  /** "Fill" mode with "Match each image": the hero takes the shape of the slides, so nothing is cropped.
      Phones & tablets always; computers when the headline overlay is off (it needs its own space). */
  function fitSmall() {
    const small = window.matchMedia(SMALL).matches;
    const textShown = !/\bherotext\b/.test(document.documentElement.getAttribute("data-hide") || "");
    const on = !!root && fit === "cover" && mobileWhole && (small || !textShown);
    hero.classList.toggle("hero-fit", on);
    if (!on) { if (fit !== "contain") hero.style.removeProperty("height"); return; }
    let ratio = 0;
    root.querySelectorAll(".hero-slide img").forEach(img => {
      if (img.naturalWidth && img.naturalHeight) ratio = Math.max(ratio, img.naturalHeight / img.naturalWidth);
    });
    if (!ratio) ratio = 9 / 16;
    const imgH = Math.min(hero.clientWidth * ratio, small ? window.innerHeight * 0.85 : Math.min(720, window.innerHeight * 0.8));
    // Room under the picture for the slide dots, so they never cover text printed on the banner.
    const H = Math.round(imgH + (slides.length > 1 ? 30 : 0)) + "px";
    if (textShown) hero.style.removeProperty("height"); else if (hero.style.height !== H) hero.style.height = H;
  }

  function sizeHero() {
    fitSmall();
    if (!root || fit !== "contain") return;
    let ratio = 0;
    root.querySelectorAll(".hero-slide img").forEach(img => {
      if (img.naturalWidth && img.naturalHeight) ratio = Math.max(ratio, img.naturalHeight / img.naturalWidth);
    });
    if (!ratio) ratio = 9 / 16;
    const phone = window.matchMedia("(max-width: 760px)").matches;
    const parentW = (hero.parentElement || document.body).clientWidth;
    const maxW = Math.min(parentW - (phone ? 24 : 48), 1440);
    let w, h;
    if (phone) { w = maxW; h = w * ratio; const cap = window.innerHeight * 0.72; if (h > cap) { h = cap; w = h / ratio; } }
    else { const maxH = Math.min(BANNER_HEIGHT[bannerSize] || 440, window.innerHeight * 0.7); w = Math.min(maxW, maxH / ratio); h = w * ratio; }
    const W = Math.round(w) + "px", H = Math.round(h) + "px", sizes = (Math.ceil(w / 100) * 100) + "px";
    if (hero.style.width !== W) hero.style.width = W;
    if (hero.style.height !== H) hero.style.height = H;
    // Only touch "sizes" when it really changes: re-setting it makes the browser re-evaluate the image (and fire "load" again).
    root.querySelectorAll(".hero-slide img").forEach(img => { if (img.getAttribute("sizes") !== sizes) img.setAttribute("sizes", sizes); });
    const back = root.querySelector(".hero-backdrop");
    if (back) {
      const parent = hero.parentElement || document.body, pr = parent.getBoundingClientRect(), hr = hero.getBoundingClientRect(), cs = getComputedStyle(hero);
      back.style.left = Math.round(pr.left + parent.clientLeft - hr.left) + "px";
      back.style.width = parent.clientWidth + "px";
      back.style.top = -parseFloat(cs.marginTop || 0) + "px";
      back.style.bottom = -parseFloat(cs.marginBottom || 0) + "px";
    }
  }
  window.addEventListener("resize", () => sizeHero());

  function teardown() {
    clearInterval(timer);
    if (root) root.remove();
    root = null; slides = []; index = 0;
    hero.classList.remove("has-slides");
    hero.style.removeProperty("height");
    hero.style.removeProperty("width");
    hero.classList.remove("hero-fit");
  }

  function build(theme) {
    const T = window.NaturalifeTheme;
    const list = theme && theme.hero_style === "slides" && T && T.activeSlides ? T.activeSlides(theme) : [];
    const sig = JSON.stringify([list, theme && theme.hero_slide_interval, theme && theme.hero_slide_fit, theme && theme.hero_banner_size, theme && theme.hero_slide_size, document.documentElement.getAttribute("data-hide")]);
    if (sig === signature) return; // only rebuild when the slides themselves change (not on every colour tweak)
    signature = sig;
    teardown();
    if (!list.length) return;
    slides = list;
    fit = theme.hero_slide_fit === "contain" ? "contain" : "cover";
    mobileWhole = theme.hero_slide_size !== "fixed";
    bannerSize = theme.hero_banner_size || "medium";
    interval = (Number(theme.hero_slide_interval) || 6) * 1000;
    const L = LABELS[lang()];
    root = document.createElement("div");
    root.className = "hero-slides";
    root.setAttribute("aria-roledescription", "carousel");
    root.innerHTML = (fit === "contain" ? '<div class="hero-backdrop" aria-hidden="true">' + list.map((_, i) => '<span data-i="' + i + '"' + (i === 0 ? ' class="is-active"' : "") + "></span>").join("") + "</div>" : "") +
      '<div class="hero-slide-track">' + list.map(pictureHtml).join("") + "</div>" +
      (list.length > 1 ?
        '<button type="button" class="hero-arrow prev" aria-label="' + esc(L[0]) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
        '<button type="button" class="hero-arrow next" aria-label="' + esc(L[1]) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' +
        '<div class="hero-dots">' + list.map((_, i) => '<button type="button" class="hero-dot" aria-label="' + esc(L[2].replace("{n}", i + 1).replace("{t}", list.length)) + '" aria-current="' + (i === 0) + '"></button>').join("") + "</div>" : "");
    hero.prepend(root);
    hero.classList.add("has-slides");
    // Whole-image mode: the hero takes the shape of the first slide (no cropping), and each photo gets a soft blurred backdrop.
    root.querySelectorAll(".hero-slide img").forEach((img, i) => {
      const onLoad = () => {
        const bg = img.parentNode.querySelector(".hero-slide-bg");
        if (bg && img.currentSrc) bg.style.backgroundImage = 'url("' + img.currentSrc.replace(/"/g, "%22") + '")';
        const back = root && root.querySelector('.hero-backdrop span[data-i="' + i + '"]');
        if (back && img.currentSrc) back.style.backgroundImage = 'url("' + img.currentSrc.replace(/"/g, "%22") + '")';
        sizeHero();
      };
      img.addEventListener("load", onLoad);
      if (img.complete && img.naturalWidth) onLoad();
    });
    root.addEventListener("click", e => {
      if (e.target.closest(".hero-arrow.prev")) show(index - 1, true);
      else if (e.target.closest(".hero-arrow.next")) show(index + 1, true);
      else { const d = e.target.closest(".hero-dot"); if (d) show([...root.querySelectorAll(".hero-dot")].indexOf(d), true); }
    });
    load(1);
    restart();
  }

  // Pause while the visitor hovers or uses the keyboard inside the hero, and while the tab is hidden.
  hero.addEventListener("mouseenter", () => { paused = true; restart(); });
  hero.addEventListener("mouseleave", () => { paused = false; restart(); });
  hero.addEventListener("focusin", () => { paused = true; restart(); });
  hero.addEventListener("focusout", () => { paused = false; restart(); });
  document.addEventListener("visibilitychange", () => { paused = document.hidden; restart(); });

  // Swipe on phones.
  let startX = 0, startY = 0;
  hero.addEventListener("touchstart", e => { const p = e.touches[0]; startX = p.clientX; startY = p.clientY; }, { passive: true });
  hero.addEventListener("touchend", e => {
    if (slides.length < 2) return;
    const p = e.changedTouches[0], dx = p.clientX - startX, dy = p.clientY - startY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) show(index + (dx < 0 ? 1 : -1), true);
  }, { passive: true });
  hero.addEventListener("keydown", e => {
    if (slides.length < 2 || !e.target.closest(".hero-slides")) return;
    if (e.key === "ArrowLeft") show(index - 1, true);
    if (e.key === "ArrowRight") show(index + 1, true);
  });

  document.addEventListener("nl-theme", e => build(e.detail));
  if (window.NaturalifeTheme && window.NaturalifeTheme.current) build(window.NaturalifeTheme.current);
  const langSel = document.getElementById("language");
  if (langSel) langSel.addEventListener("change", () => {
    if (!root) return;
    const L = LABELS[lang()];
    const prev = root.querySelector(".hero-arrow.prev"), next = root.querySelector(".hero-arrow.next");
    if (prev) prev.setAttribute("aria-label", L[0]);
    if (next) next.setAttribute("aria-label", L[1]);
    root.querySelectorAll(".hero-dot").forEach((d, i) => d.setAttribute("aria-label", L[2].replace("{n}", i + 1).replace("{t}", slides.length)));
  });
})();
