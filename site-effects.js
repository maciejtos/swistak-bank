(() => {
  "use strict";
  const page = location.pathname.split("/").pop() || "index.html", themes = { "index.html": "home", "panel.html": "account", "przelew.html": new URLSearchParams(location.search).get("widok") === "odbiorcy" ? "recipients" : "transfer", "odbiorcy.html": "recipients", "historia.html": "history", "pozyczki.html": "loans", "oferty.html": "offers", "lokaty.html": "deposits", "kalkulator-lokaty.html": "calculator", "kantor.html": "exchange", "kontakt.html": "contact", "logowanie.html": "login", "rejestracja.html": "register", "pracownicy.html": "staff" };
  document.body.dataset.scene = themes[page] || "home";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = '[data-reveal],.product-feature,.catalog-entry,.staff-section';
  if ('IntersectionObserver' in window) {
    let seen = new WeakSet();
    const pending = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        enter(entry.target);
        pending.delete(entry.target);
        observer.unobserve(entry.target);
      }
    }, {threshold: 0, rootMargin: '0px'});
    function enter(element) {
      element.classList.remove('reveal-pending');
      element.classList.add('reveal-visible');
      if (!reduced.matches) element.classList.add('reveal-enter');
    }
    function scan(root, dynamic = false) {
      if (reduced.matches) return;
      const nodes = [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];
      for (const element of nodes) {
        if (seen.has(element) || element.parentElement?.closest(selector)) continue;
        seen.add(element);
        const rect = element.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < innerHeight) {
          if (dynamic) enter(element);
          continue;
        }
        element.classList.add('reveal-pending');
        pending.add(element);
        observer.observe(element);
      }
    }
    function reset() {
      observer.disconnect();
      pending.clear();
      for (const element of document.querySelectorAll('.reveal-pending,.reveal-enter')) {
        element.classList.remove('reveal-pending', 'reveal-enter');
      }
      seen = new WeakSet();
    }
    scan(document);
    const main = document.querySelector('main');
    main?.addEventListener('animationend', event => {
      if (event.animationName === 'content-enter') event.target.classList.remove('reveal-enter');
    });
    if (main && 'MutationObserver' in window) {
      new MutationObserver(records => {
        for (const element of pending) {
          if (!element.isConnected) {
            observer.unobserve(element);
            pending.delete(element);
          }
        }
        for (const record of records) {
          for (const node of record.addedNodes) if (node.nodeType === 1) scan(node, true);
        }
      }).observe(main, {childList: true, subtree: true});
    }
    window.addEventListener('pagehide', reset);
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        reset();
        scan(document);
      }
    });
    reduced.addEventListener?.('change', () => {
      reset();
      if (!reduced.matches) scan(document);
    });
  }
  document.getElementById("meet-companion")?.addEventListener("click", () => {
    const toggle = document.querySelector(".companion-visibility-toggle");
    toggle?.getAttribute("aria-expanded") === "false" && toggle.click();
    const canvas = document.querySelector(".companion-stage canvas");
    window.swistakCompanion?.greet ? window.swistakCompanion.greet() : canvas?.click(), canvas?.focus({ preventScroll: true });
  });
})();
