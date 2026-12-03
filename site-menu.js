/* Naturalife Bali — header menu (☰) with Catalog / Learn / About us / FAQ, in EN / ID / RU. Used on every storefront page. */
(() => {
  "use strict";
  const toggle = document.querySelector(".menu-toggle");
  const menu = document.getElementById("site-menu");
  if (!toggle || !menu) return;

  const LABELS = {
    en: { catalog: "Catalog", learn: "Learn", about: "About us", faq: "FAQ", menu: "Menu" },
    id: { catalog: "Katalog", learn: "Edukasi", about: "Tentang kami", faq: "FAQ", menu: "Menu" },
    ru: { catalog: "Каталог", learn: "Полезное", about: "О нас", faq: "Вопросы", menu: "Меню" }
  };
  const langSel = document.getElementById("language");
  const setLang = value => {
    const L = LABELS[value] || LABELS.en;
    menu.querySelectorAll("[data-menu]").forEach(a => { a.textContent = L[a.dataset.menu] || a.textContent; });
    toggle.setAttribute("aria-label", L.menu);
  };

  // Mark the page we are on.
  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const current = { "blog.html": "learn", "about.html": "about", "faq.html": "faq" }[page];
  if (current) { const a = menu.querySelector('[data-menu="' + current + '"]'); if (a) a.setAttribute("aria-current", "page"); }

  function open() {
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    const first = menu.querySelector("a"); if (first) first.focus({ preventScroll: true });
  }
  function close(returnFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    if (returnFocus) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener("click", e => { e.stopPropagation(); menu.hidden ? open() : close(false); });
  menu.addEventListener("click", e => { if (e.target.closest("a, button")) close(false); });
  document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest(".site-menu-wrap")) close(false); });
  document.addEventListener("keydown", e => {
    if (menu.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(true); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const links = [...menu.querySelectorAll("a")], i = links.indexOf(document.activeElement);
      e.preventDefault();
      links[(i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
    }
  });
  window.addEventListener("resize", () => close(false));

  if (langSel) { langSel.addEventListener("change", e => setLang(e.target.value)); setLang(langSel.value); }
  window.NLMenu = { setLang };
})();
