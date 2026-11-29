(() => {
  const preference = (() => {
    try {
      return localStorage.getItem("swistak-performance");
    } catch {
      return null;
    }
  })();
  const constrained = (navigator.hardwareConcurrency || 2) <= 4 || navigator.deviceMemory != null && navigator.deviceMemory <= 4 || !!navigator.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(pointer: coarse)").matches;
  const lite = preference === "light" || preference !== "full" && constrained;
  window.SwistakPerformance = Object.freeze({ lite });
  document.documentElement.dataset.performance = lite ? "light" : "full";
})();
(async () => {
  "use strict";
  if (!document.querySelector("main")) return;
  let footer = document.querySelector("body > footer");
  footer || (footer = document.createElement("footer"), document.body.append(footer)), footer.className = "site-footer";
  const presentation = document.body.classList.contains("landing-view");
  document.body.classList.add("page-ready");
  let sessionUser = null;
  try {
    await window.Auth?.ready;
    sessionUser = window.Auth?.biezacy();
  } catch {
  }
  const publicFooterLinks = '<a href="index.html#konto">Konto i karta</a><a href="index.html#oszczedzanie">Oszczędzanie</a><a href="kontakt.html">Kontakt z bankiem</a>';
  const footerLinks = sessionUser?.rola === "klient" ? '<a href="oferty.html">Oferta banku</a><a href="przelew.html?widok=odbiorcy">Zapisani odbiorcy</a><a href="historia.html">Historia konta</a>' : sessionUser ? '<a href="' + (sessionUser.rola === "makler" ? "makler.html" : "pracownicy.html") + '">Panel pracownika</a><a href="kontakt.html">Kontakt z bankiem</a>' : publicFooterLinks;
  footer.innerHTML = `<div class="footer-grid"><div class="footer-brand"><a href="index.html" class="footer-logo"><span aria-hidden="true">ś</span> Świstak Bank</a><p>Konto, przelewy i oszczędności.</p><address>ul. Lipowa 60<br>Postęp</address></div><div class="footer-contact"><h2>Kontakt</h2><a class="footer-phone" href="tel:+48433730730">+48 433 730 730</a><p>Poniedziałek - piątek, 8:00-18:00</p><a href="mailto:kontakt@swistakbank.pl">kontakt@swistakbank.pl</a></div><nav class="footer-links" aria-label="Przydatne strony"><h2>Na skróty</h2>${footerLinks}</nav></div><div class="footer-bottom"><span>© ${(/* @__PURE__ */ new Date()).getFullYear()} Świstak Bank</span><span>Konto, płatności i inwestowanie.</span><a href="#main-content">Wróć na górę</a></div>`;
  const footerIcons = { "phone": "M5 3h4l2 5-3 2a16 16 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z", "mail": "M3 5h18v14H3ZM3 6l9 7 9-7", "card": "M3 5h18v14H3ZM3 10h18M6 15h4", "history": "M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2", "users": "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 7M22 21v-2a4 4 0 0 0-3-3.87", "arrow": "M12 20V4M5 11l7-7 7 7", "bank": "M3 9l9-6 9 6ZM5 11v7M12 11v7M19 11v7M3 21h18", "save": "M3 20l5-7 4 3 9-12M15 4h6v6" };
  function footerIcon(link) {
    const href = link.getAttribute("href") || "";
    const key = href.startsWith("tel:") ? "phone" : href.startsWith("mailto:") ? "mail" : href === "#main-content" ? "arrow" : href.includes("historia") ? "history" : href.includes("odbiorcy") ? "users" : href.includes("oszczedzanie") ? "save" : href.includes("konto") ? "card" : href.includes("kontakt") ? "mail" : "bank";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "footer-icon");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<path d="' + footerIcons[key] + '"/>';
    link.prepend(svg);
  }
  function decorateFooter() {
    for (const link of footer.querySelectorAll(".footer-links a,.footer-contact>a,.footer-bottom>a")) {
      if (link.querySelector(".footer-foil")) continue;
      const foil = document.createElement("span");
      foil.className = "footer-foil";
      foil.setAttribute("aria-hidden", "true");
      link.append(foil);
      link.classList.add("footer-foil-link");
      footerIcon(link);
    }
  }
  decorateFooter();
  const signedIn = !!sessionUser;
  window.addEventListener("bank:session-expired", () => {
    const links = footer.querySelector(".footer-links");
    if (links) {
      links.innerHTML = "<h2>Na skróty</h2>" + publicFooterLinks;
      decorateFooter();
    }
  });
  const home = !signedIn ? "index.html" : sessionUser.rola === "klient" ? "panel.html" : sessionUser.rola === "makler" ? "makler.html" : "pracownicy.html";
  for (const logo of document.querySelectorAll(".brand-link,.footer-logo")) logo.href = home, logo.setAttribute("aria-label", signedIn ? "Świstak Bank - moje konto" : "Świstak Bank - strona główna");
  for (const link of document.querySelectorAll("[data-session-link]")) link.href = signedIn ? home : "logowanie.html", link.textContent = signedIn ? sessionUser.rola === "klient" ? "Moje konto ↗" : "Panel pracownika ↗" : "Zaloguj się ↗";
  if (signedIn) {
    for (const link of document.querySelectorAll("[data-open-account]")) link.href = home, link.textContent = sessionUser.rola === "klient" ? "Przejdź do konta" : "Panel pracownika";
    for (const link of document.querySelectorAll("[data-member-href]")) link.href = sessionUser.rola === "klient" ? link.dataset.memberHref : home;
  }
})();
;
(() => {
  "use strict";
  const page = location.pathname.split("/").pop() || "index.html", themes = { "index.html": "home", "panel.html": "account", "przelew.html": new URLSearchParams(location.search).get("widok") === "odbiorcy" ? "recipients" : "transfer", "odbiorcy.html": "recipients", "historia.html": "history", "pozyczki.html": "loans", "oferty.html": "offers", "lokaty.html": "deposits", "kalkulator-lokaty.html": "calculator", "kantor.html": "exchange", "kontakt.html": "contact", "logowanie.html": "login", "rejestracja.html": "register", "pracownicy.html": "staff", "makler.html": "staff", "gielda.html": "exchange" };
  document.body.dataset.scene = themes[page] || "home";
  if (location.hash === "#credit-card-application") {
    const details = document.querySelector("#credit-card-application details");
    if (details) details.open = true;
  }
  if (window.SwistakPerformance.lite) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const waveSeen = /* @__PURE__ */ new WeakSet();
  const waveTargets = /* @__PURE__ */ new Set();
  const svgNS = "http://www.w3.org/2000/svg";
  function updateWave(node) {
    const svg = node.querySelector(".account-waves");
    if (!svg) return;
    if (!reduced.matches && !document.hidden && node.classList.contains("wave-visible")) svg.unpauseAnimations?.();
    else svg.pauseAnimations?.();
  }
  const waveObserver = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle("wave-visible", entry.isIntersecting);
      updateWave(entry.target);
    }
  }, { threshold: 0 }) : null;
  function observeWaves(root) {
    const nodes = [...root.matches?.(".account-summary") ? [root] : [], ...root.querySelectorAll(".account-summary")];
    for (const node of nodes) if (!waveSeen.has(node)) {
      waveSeen.add(node);
      waveTargets.add(node);
      const svg = document.createElementNS(svgNS, "svg");
      svg.classList.add("account-waves");
      svg.setAttribute("viewBox", "0 0 600 600");
      svg.setAttribute("preserveAspectRatio", "xMaxYMid slice");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      for (let i = 0; i < 4; i++) {
        const offset = i * 50;
        const a = `M-80 ${460 + offset} C65 ${120 + offset} 180 ${540 + offset} 320 ${260 + offset} S510 ${65 + offset} 680 ${130 + offset}`;
        const b = `M-80 ${425 + offset} C65 ${230 + offset} 180 ${410 + offset} 320 ${300 + offset} S510 ${-10 + offset} 680 ${220 + offset}`;
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", a);
        const animation = document.createElementNS(svgNS, "animate");
        for (const [key, value] of Object.entries({ attributeName: "d", values: `${a};${b};${a}`, dur: 9 + i * 0.24 + "s", repeatCount: "indefinite", calcMode: "spline", keyTimes: "0;0.5;1", keySplines: ".42 0 .58 1;.42 0 .58 1" })) animation.setAttribute(key, value);
        path.append(animation);
        svg.append(path);
      }
      node.prepend(svg);
      updateWave(node);
      waveObserver?.observe(node);
    }
  }
  observeWaves(document);
  document.body.classList.toggle("page-hidden", document.hidden);
  document.addEventListener("visibilitychange", () => {
    document.body.classList.toggle("page-hidden", document.hidden);
    for (const node of waveTargets) {
      if (!node.isConnected) { waveObserver?.unobserve(node); waveTargets.delete(node); }
      else updateWave(node);
    }
  });
  reduced.addEventListener?.("change", () => {
    for (const node of waveTargets) {
      if (!node.isConnected) { waveObserver?.unobserve(node); waveTargets.delete(node); }
      else updateWave(node);
    }
  });
  const selector = "[data-reveal],.product-feature,.catalog-entry,.staff-section,.page-heading,.workspace-heading,.auth-heading,.account-summary,.cards-panel,.task-layout,.exchange-layout,.account-stats,.section-heading,.table-wrap,.empty-state,.history-toolbar,.filter-bar,.loan-layout,.contact-layout,.front-product-links,.site-footer,.card-application,.credit-card-application";
  if ("IntersectionObserver" in window) {
    let enter = function(element) {
      element.classList.remove("reveal-pending");
      element.classList.add("reveal-visible");
      if (!reduced.matches) element.classList.add("reveal-enter");
    }, scan = function(root) {
      observeWaves(root);
      if (reduced.matches) return;
      const nodes = [...root.matches?.(selector) ? [root] : [], ...root.querySelectorAll(selector)];
      for (const [index, element] of nodes.entries()) {
        if (seen.has(element) || element.parentElement?.closest(selector)) continue;
        seen.add(element);
        element.style.setProperty("--enter-delay", Math.min(index % 4 * 35, 105) + "ms");
        element.classList.add("reveal-pending");
        pending.add(element);
        observer.observe(element);
      }
    }, reset = function() {
      cancelAnimationFrame(scanFrame);
      scanFrame = 0;
      scanQueue.clear();
      observer.disconnect();
      pending.clear();
      for (const element of document.querySelectorAll(".reveal-pending,.reveal-enter")) {
        element.classList.remove("reveal-pending", "reveal-enter");
      }
      seen = /* @__PURE__ */ new WeakSet();
    };
    let seen = /* @__PURE__ */ new WeakSet();
    const pending = /* @__PURE__ */ new Set();
    const scanQueue = /* @__PURE__ */ new Set();
    let scanFrame = 0;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        enter(entry.target);
        pending.delete(entry.target);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0, rootMargin: "0px" });
    scan(document);
    const main = document.querySelector("main");
    document.addEventListener("animationend", (event) => {
      if (event.animationName === "content-enter") event.target.classList.remove("reveal-enter");
    });
    if (main && "MutationObserver" in window) {
      const flushScans = () => {
        scanFrame = 0;
        for (const node of waveTargets) if (!node.isConnected) {
          waveObserver?.unobserve(node);
          waveTargets.delete(node);
        }
        for (const element of pending) {
          if (!element.isConnected) {
            observer.unobserve(element);
            pending.delete(element);
          }
        }
        const roots = [...scanQueue].filter((node) => node.isConnected);
        scanQueue.clear();
        for (const node of roots) {
          if (!roots.some((parent) => parent !== node && parent.contains(node))) scan(node);
        }
      };
      new MutationObserver((records) => {
        for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) scanQueue.add(node);
        if (scanQueue.size && !scanFrame) scanFrame = requestAnimationFrame(flushScans);
      }).observe(main, { childList: true, subtree: true });
    }
    window.addEventListener("pagehide", reset);
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        reset();
        scan(document);
      }
    });
    reduced.addEventListener?.("change", () => {
      reset();
      if (!reduced.matches) scan(document);
    });
  }
  const motionMain = document.querySelector("main");
  if (motionMain && "MutationObserver" in window && typeof Element.prototype.animate === "function" && typeof requestAnimationFrame === "function" && typeof cancelAnimationFrame === "function") {
    let animate = function(element) {
      if (reduced.matches || document.hidden || !element.isConnected || element.closest("[hidden]") || !element.animate) return;
      running.get(element)?.cancel();
      const animation = element.animate([
        { opacity: 0.55, transform: "translateY(4px)" },
        { opacity: 1, transform: "none" }
      ], { duration: 200, easing: "cubic-bezier(.2,.7,.3,1)" });
      running.set(element, animation);
      const finish = () => {
        if (running.get(element) === animation) running.delete(element);
      };
      animation.addEventListener?.("finish", finish, { once: true });
      animation.addEventListener?.("cancel", finish, { once: true });
    }, flush = function() {
      frame = 0;
      for (const element of pending) {
        const text = element.textContent;
        if (previousText.get(element) !== text) {
          previousText.set(element, text);
          animate(element);
        }
      }
      pending.clear();
    }, stopMotion = function() {
      cancelAnimationFrame(frame);
      frame = 0;
      pending.clear();
      for (const animation of running.values()) animation.cancel();
      running.clear();
    };
    const outputs = "#wynik,#message,#komunikat,#loan-quote,.savings-result,.transfer-review,#history-results,#history-count";
    const pending = /* @__PURE__ */ new Set(), running = /* @__PURE__ */ new Map(), previousText = /* @__PURE__ */ new WeakMap();
    let frame = 0;
    const observer = new MutationObserver((records) => {
      if (reduced.matches || document.hidden) return;
      for (const record of records) {
        const node = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        if (record.type === "attributes") {
          if (!node.hidden) animate(node);
          continue;
        }
        const target = node.closest(outputs);
        if (target) pending.add(target);
        for (const added of record.addedNodes || []) {
          if (added.nodeType !== 1) continue;
          if (added.matches(outputs)) pending.add(added);
          for (const output of added.querySelectorAll(outputs)) pending.add(output);
        }
      }
      if (pending.size && !frame) frame = requestAnimationFrame(flush);
    });
    observer.observe(motionMain, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("toggle", (event) => {
      const details = event.target;
      if (!details.matches?.("details[open]") || !motionMain.contains(details)) return;
      for (const child of [...details.children].filter((child2) => child2.tagName !== "SUMMARY").slice(0, 4)) animate(child);
    }, true);
    reduced.addEventListener?.("change", () => {
      if (reduced.matches) stopMotion();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopMotion();
    });
    window.addEventListener("pagehide", stopMotion);
  }
})();
;
(() => {
  const nav = document.querySelector("body > nav");
  if (!nav) return;
  function vary(event) {
    const link = event.target.closest?.("a");
    if (!link || !nav.contains(link) || event.relatedTarget?.closest?.("a") === link) return;
    if (event.type === "focusin" && link.matches(":hover")) return;
    link.style.setProperty("--foil-x", Math.round(10 + Math.random() * 80) + "%");
  }
  nav.addEventListener("pointerover", vary);
  nav.addEventListener("focusin", vary);
})();
