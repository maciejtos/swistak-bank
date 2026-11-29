(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(Number(n) || 0), date = (d) => new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let user = null, key = "guest", notices = [], preferences = window.SwistakAppearance || { mode: "auto", accent: "forest" }, enhancing = false, queued = false, lastAmounts = /* @__PURE__ */ new Map(), inkObservers = [];
  const storageKey = (name) => "swistak-ui-" + name + ":" + key;
  function read(name, fallback, session = false) {
    try {
      return JSON.parse((session ? sessionStorage : localStorage).getItem(storageKey(name)) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  }
  function save(name, value, session = false) {
    try {
      (session ? sessionStorage : localStorage).setItem(storageKey(name), JSON.stringify(value));
    } catch {
    }
  }
  function modal(title, body, options = {}) {
    const dialog = document.createElement("dialog");
    const titleId = "ui-dialog-title-" + crypto.randomUUID();
    dialog.setAttribute("aria-labelledby", titleId);
    dialog.className = "ui-dialog" + (options.drawer ? " ui-drawer" : "");
    dialog.innerHTML = '<button type="button" class="ui-dialog-close" aria-label="Zamknij">×</button><h2>' + esc(title) + '</h2><div class="ui-dialog-body"></div>';
    if (typeof body === "string") $(".ui-dialog-body", dialog).innerHTML = body;
    else $(".ui-dialog-body", dialog).append(body);
    $("h2", dialog).id = titleId;
    document.body.append(dialog);
    $(".ui-dialog-close", dialog).onclick = () => dialog.close("cancel");
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close("cancel");
      }
    });
    dialog.addEventListener("close", () => {
      options.onClose?.(dialog.returnValue);
      dialog.remove();
    }, { once: true });
    dialog.showModal();
    return dialog;
  }
  function confirm({ title = "Potwierdź operację", text = "", fields: fields2 = [], accept = "Potwierdź" } = {}) {
    return new Promise((resolve) => {
      const body = "<p>" + esc(text) + "</p>" + (fields2.length ? '<dl class="ui-receipt">' + fields2.map(([k, v]) => "<div><dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl>" : "") + '<div class="ui-dialog-actions"><button type="button" class="secondary" data-cancel>Anuluj</button><button type="button" data-accept>' + esc(accept) + "</button></div>";
      const dialog = modal(title, body, { onClose: (value) => resolve(value === "confirm") });
      $("[data-accept]", dialog).onclick = () => dialog.close("confirm");
      $("[data-cancel]", dialog).onclick = () => dialog.close("cancel");
      $("[data-cancel]", dialog).focus();
    });
  }
  const stack = document.createElement("div");
  stack.className = "ui-toast-stack";
  stack.setAttribute("aria-label", "Komunikaty");
  document.body.append(stack);
  const bar = document.createElement("div");
  bar.id = "ui-network-bar";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  function loadNotices() {
    notices = read("notices", [], true);
    if (!Array.isArray(notices)) notices = [];
    notices = notices.filter((n) => n && typeof n.text === "string" && Number.isFinite(n.time)).slice(0, 25);
    updateBell();
  }
  function updateBell() {
    const count = $(".ui-notice-count");
    if (count) {
      count.textContent = Math.min(25, notices.length);
      count.classList.toggle("ui-count-empty", !notices.length);
    }
  }
  function toast(text, error = false, persist = true) {
    text = String(text || "").slice(0, 300);
    if (!text) return;
    if (persist) {
      notices.unshift({ text, error, time: Date.now() });
      notices = notices.slice(0, 25);
      save("notices", notices, true);
      updateBell();
    }
    if (read("show-toasts", true) === false) return;
    const node = document.createElement("div");
    node.className = "ui-toast" + (error ? " error" : "");
    node.setAttribute("role", error ? "alert" : "status");
    const p = document.createElement("p"), close = document.createElement("button");
    p.textContent = text;
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Zamknij komunikat");
    close.onclick = () => node.remove();
    node.append(p, close);
    stack.append(node);
    while (stack.children.length > 3) stack.firstElementChild.remove();
    setTimeout(() => node.remove(), error ? 7e3 : 4500);
  }
  function showNotices() {
    const body = document.createElement("div");
    body.innerHTML = '<p>Komunikaty z bieżącej sesji tego konta.</p><label class="ui-check-label"><input type="checkbox" data-toast-toggle>Pokazuj krótkie powiadomienia</label><ul class="ui-notices"></ul><button type="button" class="secondary" data-clear>Wyczyść listę</button>';
    const toggle = $("[data-toast-toggle]", body);
    toggle.checked = read("show-toasts", true) !== false;
    toggle.onchange = () => save("show-toasts", toggle.checked);
    const list = $("ul", body);
    if (!notices.length) list.innerHTML = "<li><p>Nie masz jeszcze powiadomień.</p></li>";
    else for (const n of notices) {
      const li = document.createElement("li");
      li.className = n.error ? "ui-notice-error" : "";
      const p = document.createElement("p"), time = document.createElement("time");
      p.textContent = n.text;
      time.dateTime = new Date(n.time).toISOString();
      time.textContent = date(n.time);
      li.append(p, time);
      list.append(li);
    }
    const dialog = modal("Powiadomienia", body, { drawer: true });
    $("[data-clear]", body).onclick = () => {
      notices = [];
      save("notices", notices, true);
      updateBell();
      dialog.close();
    };
  }
  function applyPreferences(next, persist = true) {
    preferences = { mode: ["light", "dark"].includes(next.mode) ? next.mode : document.documentElement.dataset.theme || "light", accent: "forest" };
    window.applySwistakAppearance(preferences);
    if (persist) {
      save("preferences", preferences);
      try {
        localStorage.setItem("swistak-ui-boot", JSON.stringify(preferences));
      } catch {
      }
    }
  }
  function appearance() {
    const body = document.createElement("div");
    body.className = "theme-picker";
    body.innerHTML = '<p>Wybierz motyw. Zmiana od razu obejmie wszystkie podstrony i zostanie zapamiętana w tej przeglądarce.</p><div class="ui-choices theme-choices" role="group" aria-label="Motyw strony">' + [["light", "Jasny"], ["dark", "Ciemny"]].map(([value, label]) => '<button type="button" class="ui-choice theme-choice" data-mode="' + value + '"><span class="theme-preview theme-preview-' + value + '" aria-hidden="true"><span></span><i></i><i></i></span><span class="theme-choice-label">' + label + '<span class="theme-selected" aria-hidden="true">✓</span></span></button>').join("") + '</div><p class="theme-status" role="status" aria-live="polite"></p>';
    const dialog = modal("Motyw strony", body);
    const mark = () => $$("[data-mode]", body).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === document.documentElement.dataset.theme)));
    body.addEventListener("click", (e) => {
      const button = e.target.closest("[data-mode]");
      if (button) {
        applyPreferences({ mode: button.dataset.mode, accent: "forest" });
        document.dispatchEvent(new CustomEvent("swistak:interaction", { detail: { kind: "shade" } }));
        mark();
        $(".theme-status", body).textContent = "Zapisano motyw " + (button.dataset.mode === "dark" ? "ciemny." : "jasny.");
      }
    });
    const syncTheme=()=>mark();
    window.addEventListener('swistak:theme-change',syncTheme);
    dialog.addEventListener('close',()=>window.removeEventListener('swistak:theme-change',syncTheme),{once:true});
    mark();
    $('[aria-pressed="true"]', body)?.focus();
    return dialog;
  }
  const controls = document.createElement("div");
  controls.className = "ui-controls";
  controls.innerHTML = '<button type="button" class="ui-icon-button" id="ui-appearance" aria-label="Wygląd strony" data-ui-tooltip="Jasny lub ciemny">◐</button><button type="button" class="ui-icon-button" id="ui-notifications" aria-label="Otwórz powiadomienia" data-ui-tooltip="Powiadomienia"><svg aria-hidden="true" width="16" height="18" viewBox="0 0 20 22"><path d="M4 9a6 6 0 0 1 12 0v6l2 2H2l2-2Zm4 11h4M10 1v2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="ui-notice-count ui-count-empty" aria-hidden="true"></span></button>';
  document.querySelector("body>header")?.append(controls);
  $("#ui-appearance").onclick = appearance;
  $("#ui-notifications").onclick = showNotices;
  const back = document.createElement("a");
  back.className = "ui-back-top";
  back.href = "#";
  back.textContent = "↑";
  back.setAttribute("aria-label", "Wróć na górę");
  document.body.append(back);
  back.onclick = (e) => {
    e.preventDefault();
    scrollTo({ top: 0, behavior: reduced.matches ? "instant" : "smooth" });
  };
  let scrollQueued = false;
  addEventListener("scroll", () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(() => {
        back.classList.toggle("is-visible", scrollY > 450);
        scrollQueued = false;
      });
    }
  }, { passive: true });
  document.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("button,.primary");
    if (!button || button.disabled || button.closest(".wafer-game") || reduced.matches) return;
    const rect = button.getBoundingClientRect(), circle = document.createElement("span"), diameter = Math.max(rect.width, rect.height) * 2;
    circle.className = "ui-ripple";
    circle.setAttribute("aria-hidden", "true");
    Object.assign(circle.style, { width: diameter + "px", height: diameter + "px", left: event.clientX - rect.left - diameter / 2 + "px", top: event.clientY - rect.top - diameter / 2 + "px" });
    button.classList.add("ui-ripple-host");
    button.append(circle);
    circle.addEventListener("animationend", () => circle.remove(), { once: true });
    setTimeout(() => circle.remove(), 600);
  });
  document.addEventListener("swistak:result", (e) => {
    if (e.detail?.text) toast(e.detail.text, !!e.detail.error);
    if (e.detail?.transfer) {
      const steps = $("#transfer-steps");
      if (steps) {
        steps.classList.add("is-sent");
        $$("li", steps).forEach((li) => li.removeAttribute("aria-current"));
        steps.lastElementChild.setAttribute("aria-current", "step");
      }
    }
  });
  document.addEventListener("input", (e) => {
    const input = e.target;
    if (input.matches("input,textarea")) {
      markField(input);
      if ($("#transfer-steps")?.classList.contains("is-sent")) {
        $("#transfer-steps").classList.remove("is-sent");
        $$("#transfer-steps li").forEach((li) => li.removeAttribute("aria-current"));
        $("#transfer-steps li")?.setAttribute("aria-current", "step");
      }
    }
  });
  let fieldSequence = 0;
  function fieldError(input, show) {
    if (!input.matches?.('input,select,textarea') || input.closest('.wafer-game,.captcha-lab-view')) return;
    const wrapper = input.closest('.floating-field') || input.closest('label') || input;
    if (!input.id) input.id = 'bank-field-' + (++fieldSequence);
    const id = input.id + '-error';
    let error = document.getElementById(id);
    if (!show || input.validity.valid) {
      input.removeAttribute('aria-invalid');
      error?.remove();
      const descriptions = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(value => value && value !== id);
      if (descriptions.length) input.setAttribute('aria-describedby', descriptions.join(' '));
      else input.removeAttribute('aria-describedby');
      return;
    }
    input.setAttribute('aria-invalid', 'true');
    if (!error) { error = document.createElement('small'); error.id = id; error.className = 'bank-field-error'; wrapper.after(error); }
    const validity = input.validity;
    const message = validity.valueMissing ? 'Uzupełnij to pole.' : validity.typeMismatch ? 'Wpisz poprawny adres e-mail.' : validity.rangeUnderflow ? 'Minimalna wartość: ' + input.min + '.' : validity.rangeOverflow ? 'Maksymalna wartość: ' + input.max + '.' : validity.tooShort ? 'Wpisz co najmniej ' + input.minLength + ' znaków.' : validity.stepMismatch ? 'Sprawdź liczbę miejsc po przecinku.' : input.validationMessage;
    if (error.textContent !== message) error.textContent = message;
    const descriptions = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)); descriptions.add(id); input.setAttribute('aria-describedby', [...descriptions].join(' '));
  }
  document.addEventListener('invalid', event => fieldError(event.target, true), true);
  document.addEventListener('input', event => { if (event.target.hasAttribute?.('aria-invalid')) fieldError(event.target, true); });
  document.addEventListener('reset', event => setTimeout(() => event.target.querySelectorAll('[aria-invalid]').forEach(input => fieldError(input, false)), 0));
  function markField(input) {
    const wrapper = input.closest('.floating-field');
    if (!wrapper) return;
    wrapper.classList.toggle('has-value', !!input.value);
    wrapper.classList.toggle('is-valid', !!input.value && input.validity.valid);
  }
  function fields(root) {
    for (const input of $$("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=file]),textarea", root)) {
      if (input.closest(".wafer-game,.ui-dialog,#history-filters")) continue;
      if (input.closest(".floating-field")) {
        markField(input);
        continue;
      }
      let label = input.closest("label"), wrapper;
      if (label) {
        const texts = [...label.childNodes].filter((n) => n.nodeType === 3), caption = texts.map((n) => n.textContent).join("").trim();
        if (!caption) continue;
        wrapper = label;
        wrapper.classList.add("floating-field");
        const span = document.createElement("span");
        span.className = "floating-caption";
        span.textContent = caption;
        texts.forEach((n) => n.remove());
        wrapper.append(span);
      } else if (input.id && (label = document.querySelector('label[for="' + CSS.escape(input.id) + '"]')) && label.parentNode === input.parentNode) {
        wrapper = document.createElement("div");
        wrapper.className = "floating-field";
        label.before(wrapper);
        wrapper.append(input, label);
        label.classList.add("floating-caption");
      } else continue;
      if (input.getAttribute("placeholder")?.trim() || ["date", "time", "datetime-local", "month"].includes(input.type)) wrapper.classList.add("has-prompt");
      input.setAttribute("placeholder", input.getAttribute("placeholder") || " ");
      if (input.type === "search") wrapper.classList.add("ui-search-shell");
      if (input.autocomplete?.endsWith("password") || input.type === "password") {
        wrapper.classList.add("has-password");
        const eye = document.createElement("button");
        eye.type = "button";
        eye.className = "ui-password-eye";
        eye.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
        eye.setAttribute("aria-label", "Pokaż hasło");
        eye.setAttribute("aria-pressed", "false");
        eye.onclick = () => {
          const show = input.type === 'password';
          input.type = show ? 'text' : 'password';
          eye.setAttribute('aria-pressed', String(show));
          eye.setAttribute('aria-label', show ? 'Ukryj hasło' : 'Pokaż hasło');
          eye.classList.toggle('is-revealed', show);
        };
        input.form?.addEventListener('reset',()=>setTimeout(()=>{
          input.type='password';eye.setAttribute('aria-pressed','false');eye.setAttribute('aria-label','Pokaż hasło');eye.classList.remove('is-revealed');
        },0));
        wrapper.append(eye);
        const old = $("#show-password")?.closest("label");
        if (old) old.hidden = true;
      }
      markField(input);
    }
  }
  function navigation(root) {
    for (const nav of $$("body>nav,.section-tabs,.offer-filters", document)) {
      if (!nav.querySelector("a,button")) continue;
      if (nav.dataset.uiNav && nav.querySelector(".ui-nav-ink")) continue;
      nav.dataset.uiNav = "1";
      nav.classList.add("enhanced-nav");
      if(nav.classList.contains('public-nav')&&!nav.dataset.publicCurrent){
        nav.dataset.publicCurrent='1';
        const syncCurrent=()=>{
          for(const link of nav.querySelectorAll('a[href^="#"]')){
            if(location.hash && link.getAttribute('href')===location.hash)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
          }
        };
        window.addEventListener('hashchange',syncCurrent);syncCurrent();
      }
      for (const link of $$("a", nav)) {
        const icon = document.createElement("span");
        icon.className = "ui-nav-icon";
        icon.setAttribute("aria-hidden", "true");
        const href = link.getAttribute('href') || '';
        const paths = {account:'M3 11l9-8 9 8M5 10v11h14V10M9 21v-7h6v7',transfer:'M3 7h16m-5-4 5 4-5 4M21 17H5m5-4-5 4 5 4',history:'M4 5h16v16H4ZM8 3v4m8-4v4M8 12h8m-8 4h5',offers:'M3 5h18v14H3ZM3 10h18m-15 5h4',contact:'M3 5h18v14H3ZM3 6l9 7 9-7',exit:'M10 4H4v16h6m4-4 4-4-4-4m-5 4h12'};
        const kind = link.id === 'logout' ? 'exit' : href.includes('historia') ? 'history' : href.includes('przelew') ? 'transfer' : href.includes('oferty') || href.includes('oszczedzanie') ? 'offers' : href.includes('kontakt') ? 'contact' : 'account';
        icon.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[kind]+'"/></svg>';
        link.prepend(icon);
        if (nav.matches("body>nav")) {
          const foil = document.createElement("span");
          foil.className = "ui-menu-foil";
          foil.setAttribute("aria-hidden", "true");
          link.append(foil);
        }
      }
      const ink = document.createElement("span");
      ink.className = "ui-nav-ink";
      ink.setAttribute("aria-hidden", "true");
      nav.append(ink);
      const active = () => nav.querySelector("[aria-current],[aria-pressed=true]");
      const position = (item) => {
        if (!item) {
          ink.style.width = "0";
          return;
        }
        const n = nav.getBoundingClientRect(), r = item.getBoundingClientRect();
        ink.style.width = r.width + "px";
        ink.style.transform = "translateX(" + (r.left - n.left + nav.scrollLeft) + "px)";
      };
      nav.addEventListener("pointerover", (e) => {
        const link = e.target.closest("a,button");
        if (link && link !== ink) position(link);
      });
      nav.addEventListener("pointerleave", () => position(active()));
      nav.addEventListener("focusin", (e) => position(e.target.closest("a,button")));
      nav.addEventListener("focusout", () => position(active()));
      nav.addEventListener("click", () => setTimeout(() => position(active()), 0));
      if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => position(active()));
        ro.uiNode = nav;
        ro.observe(nav);
        inkObservers.push(ro);
      }
      position(active());
    }
  }
  function homeMotion(root) {
    const scene = $(".bank-brand-scene", root);
    if (!scene || scene.dataset.uiMotion) return;
    scene.dataset.uiMotion = "1";
    scene.insertAdjacentHTML("afterbegin", '<svg class="ui-home-waves" viewBox="0 0 500 400" aria-hidden="true"><path d="M-80 240 C80 60 260 350 580 140"/><path d="M-80 270 C80 90 260 380 580 170"/><path d="M-80 300 C80 120 260 410 580 200"/></svg>');
    const card = $(".brand-scene-card", scene);
    card.insertAdjacentHTML("beforeend", '<span class="ui-home-shine" aria-hidden="true"></span>');
    const waves=$('.ui-home-waves',scene);
    for(const [index,path] of $$('path',waves).entries()){
      const offset=index*30,animation=document.createElementNS('http://www.w3.org/2000/svg','animate');
      const first=path.getAttribute('d'),second=`M-80 ${210+offset} C100 ${330+offset} 310 ${70+offset} 580 ${210+offset}`;
      for(const [key,value] of Object.entries({attributeName:'d',values:first+';'+second+';'+first,dur:'10s',repeatCount:'indefinite',calcMode:'spline',keyTimes:'0;0.5;1',keySplines:'.42 0 .58 1;.42 0 .58 1'}))animation.setAttribute(key,value);
      path.append(animation);
    }
    const updateMotion=()=>{
      const active=scene.classList.contains('is-in-view')&&!document.hidden&&!reduced.matches&&!window.SwistakPerformance?.lite;
      scene.classList.toggle('home-motion-active',active);
      if(active)waves.unpauseAnimations?.();else waves.pauseAnimations?.();
    };
    waves.pauseAnimations?.();
    let frame = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      scene.style.setProperty("--card-rx", "0deg");
      scene.style.setProperty("--card-ry", "0deg");
    };
    scene.addEventListener("pointermove", (event) => {
      if (reduced.matches || window.SwistakPerformance?.lite || event.pointerType === "touch" || frame) return;
      const x = event.clientX, y = event.clientY;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = scene.getBoundingClientRect();
        scene.style.setProperty("--card-rx", ((0.5 - (y - r.top) / r.height) * 7).toFixed(1) + "deg");
        scene.style.setProperty("--card-ry", (((x - r.left) / r.width - 0.5) * 9).toFixed(1) + "deg");
      });
    }, { passive: true });
    scene.addEventListener("pointerleave", reset);
    reduced.addEventListener("change", ()=>{reset();updateMotion();});
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => entries.forEach((entry) => {scene.classList.toggle("is-in-view", entry.isIntersecting);updateMotion();}), { threshold: 0.15 });
      io.observe(scene);
      addEventListener("pagehide", () => {
        io.disconnect();
        scene.classList.remove("is-in-view");updateMotion();
        reset();
      });
      addEventListener("pageshow", (e) => {
        if (e.persisted) io.observe(scene);
      });
    } else {scene.classList.add("is-in-view");updateMotion();}
    document.addEventListener("visibilitychange", () => {scene.classList.toggle("is-page-hidden", document.hidden);updateMotion();});
  }
  function visuals(root) {
    for (const card of $$(".bank-card:not(.bank-card-front):not(.bank-card-back),.credit-card-preview", root)) if (!$(".ui-card-sheen", card)) {
      const sheen = document.createElement("span");
      sheen.className = "ui-card-sheen";
      sheen.setAttribute("aria-hidden", "true");
      card.append(sheen);
    }
    // Operational controls keep a stable rectangular hit area.
    for (const button of $$(".bite-effect", root)) button.classList.remove("bite-effect");
    for (const panel of $$(".card-application,.ui-plan .ui-panel", root)) panel.classList.add("ui-waffle-panel");
    for (const el of $$(".saldo,.transfer-account strong,.history-summary dd", root)) {
      const id = (el.id || el.className || el.tagName) + ":" + $$(".saldo,.transfer-account strong,.history-summary dd", root).indexOf(el), value = el.textContent;
      if (lastAmounts.has(id) && lastAmounts.get(id) !== value) {
        el.classList.add("ui-just-updated");
        el.addEventListener("animationend", () => el.classList.remove("ui-just-updated"), { once: true });
      }
      lastAmounts.set(id, value);
    }
    for (const loading of $$(".page-loading,.offers-loading", root)) if (!$(".ui-skeleton-grid", loading)) {
      const grid = document.createElement("div");
      grid.className = "ui-skeleton-grid";
      grid.setAttribute("aria-hidden", "true");
      grid.innerHTML = '<span class="ui-skeleton"></span>'.repeat(3);
      loading.append(grid);
    }
    for (const empty of $$(".empty-state,p.empty", root)) if (!empty.dataset.uiEmpty) {
      empty.dataset.uiEmpty = "1";
      const art = document.createElement("div");
      art.innerHTML = '<svg class="ui-empty-art" aria-hidden="true" viewBox="0 0 90 60"><path d="m5 48 24-33 15 18 14-24 28 39Z" fill="currentColor" opacity=".17"/><path d="m5 48 24-33 15 18 14-24 28 39M19 30l10 7 9-8M48 27l10 6 8-5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="76" cy="10" r="5" fill="currentColor" opacity=".4"/></svg>';
      empty.prepend(art);
      if (!empty.querySelector("a,button") && location.pathname.endsWith("panel.html")) {
        const a = document.createElement("a");
        a.href = "przelew.html";
        a.textContent = "Zrób pierwszy przelew →";
        empty.append(a);
      }
    }
    for (const button of $$("[data-action=toggleCard]", root)) {
      button.classList.add("ui-card-switch");
      if (!button.querySelector(".ui-switch-track")) {
        const track = document.createElement("span");
        track.className = "ui-switch-track";
        track.setAttribute("aria-hidden", "true");
        button.prepend(track);
      }
      button.setAttribute("role", "switch");
      button.setAttribute("aria-label", "Czasowa blokada karty");
      try {
        button.setAttribute("aria-checked", String(Bank.data().current.card.frozen));
      } catch {
      }
    }
    const steps = $("#transfer-steps", root);
    if (steps && steps.children.length === 2) {
      const done = document.createElement("li");
      done.innerHTML = "<span>3</span>Gotowe";
      steps.append(done);
    }
  }
  window.BankUI = { confirm, toast, enhance: () => queue() };
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      enhance();
    });
  }
  function enhance() {
    if (enhancing) return;
    enhancing = true;
    inkObservers = inkObservers.filter((ro) => {
      if (ro.uiNode && !ro.uiNode.isConnected) {
        ro.disconnect();
        return false;
      }
      return true;
    });
    try {
      const root = document.querySelector("main");
      if (root) {
        fields(root);
        homeMotion(root);
        visuals(root);
        navigation(root);
        enhanceTransactions(root);
        enhanceRecipients(root);
        enhanceOffers(root);
        enhanceHistory(root);
        enhancePlan(root);
        enhanceFAQ(root);
        for (const code of $$("code", root)) {
          const grouped = groupAccount(code.textContent);
          if (code.textContent !== grouped) code.textContent = grouped;
        }
      }
    } finally {
      enhancing = false;
    }
  }
  function getData() {
    try {
      return window.Bank?.data();
    } catch {
      return null;
    }
  }
  function category(o, login) {
    const text = (o.title || "").toLocaleLowerCase("pl-PL");
    if (/pożycz|spłat|rata/.test(text)) return ["loan", "Pożyczka"];
    if (o.to === login) return ["income", "Wpływ"];
    if (/czynsz|media|rachunek|prąd/.test(text)) return ["bills", "Rachunki"];
    if (/zakup|sklep|wafel/.test(text)) return ["shopping", "Zakupy"];
    return ["transfer", "Przelew"];
  }
  function printReceipt(operation) {
    const data = getData(), u = data?.current;
    if (!u) return;
    const incoming = operation.to === u.login, fields2 = [["Data", date(operation.date)], ["Operacja", operation.title], ["Odbiorca / nadawca", operation.name], ["Rachunek", groupAccount(operation.account)], ["Kwota", money(operation.value)], ["Identyfikator", operation.id]];
    const body = '<article class="ui-receipt"><p class="eyebrow">ŚWISTAK BANK / ' + (incoming ? "WPŁYW" : "PRZELEW") + "</p><dl>" + fields2.map(([label, value]) => "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>").join("") + '</dl><p class="ui-receipt-note">Potwierdzenie operacji zapisanej w Świstak Banku.</p><div class="ui-dialog-actions"><button type="button" data-print>Drukuj potwierdzenie</button></div></article>';
    const dialog = modal("Potwierdzenie operacji", body);
    $("[data-print]", dialog).onclick = () => {
      let receipt = $("#ui-print-receipt");
      if (!receipt) {
        receipt = document.createElement("article");
        receipt.id = "ui-print-receipt";
        receipt.hidden = true;
        document.body.append(receipt);
      }
      receipt.innerHTML = "<h1>Świstak Bank</h1>" + body.replace(/<div class="ui-dialog-actions">.*?<\/div>/s, "");
      document.body.dataset.printReceipt = "true";
      window.addEventListener("afterprint", () => {
        delete document.body.dataset.printReceipt;
      }, { once: true });
      window.print();
    };
  }
  function openMenu(button, operation) {
    const old = $("#ui-operation-menu");
    old?.remove();
    const menu = document.createElement("div");
    menu.id = "ui-operation-menu";
    menu.className = "ui-popover";
    menu.setAttribute("popover", "auto");
    menu.innerHTML = '<button type="button" data-receipt>Potwierdzenie i druk</button><button type="button" data-copy-id>Kopiuj identyfikator</button>';
    document.body.append(menu);
    if (menu.showPopover) menu.showPopover();
    else menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    const position = () => {
      const a = button.getBoundingClientRect(), r = menu.getBoundingClientRect();
      menu.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, a.right - r.width)) + "px";
      menu.style.top = (a.bottom + r.height + 8 > innerHeight ? Math.max(8, a.top - r.height - 5) : a.bottom + 5) + "px";
    };
    position();
    const close = () => {
      button.setAttribute("aria-expanded", "false");
      menu.remove();
    };
    menu.addEventListener("toggle", (e) => {
      if (e.newState === "closed") button.setAttribute("aria-expanded", "false");
    });
    $("[data-receipt]", menu).onclick = () => {
      close();
      printReceipt(operation);
    };
    $("[data-copy-id]", menu).onclick = async () => {
      try {
        await navigator.clipboard.writeText(operation.id);
        toast("Identyfikator skopiowany.");
      } catch {
        toast("Nie można skopiować identyfikatora.", true);
      }
      close();
    };
    menu.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        close();
        button.focus();
      }
    });
    setTimeout(() => {
      document.addEventListener("pointerdown", function outside(e) {
        if (!menu.isConnected) {
          document.removeEventListener("pointerdown", outside);
          return;
        }
        if (!menu.contains(e.target) && e.target !== button) {
          close();
          document.removeEventListener("pointerdown", outside);
        }
      }, true);
    }, 0);
    $("button", menu).focus();
  }
  function enhanceTransactions(root) {
    const data = getData();
    if (!data) return;
    const map = new Map(data.operations.map((o) => [o.id, o]));
    for (const details of $$("details[data-operation-id]", root)) {
      if (details.dataset.uiTransaction) continue;
      details.dataset.uiTransaction = "1";
      const operation = map.get(details.dataset.operationId);
      if (!operation) continue;
      const row = details.closest("tr");
      if (!row) continue;
      row.dataset.operationId = operation.id;
      const [kind, label] = category(operation, data.current.login), tag = document.createElement("span");
      tag.className = "ui-category";
      tag.dataset.category = kind;
      tag.textContent = label;
      tag.title = "Kategoria na podstawie typu i tytułu operacji";
      row.children[1]?.append(tag);
      const wrapper = document.createElement("span");
      wrapper.className = "ui-transaction-menu";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      button.textContent = "⋯";
      button.setAttribute("aria-label", "Działania dla operacji " + operation.title);
      button.setAttribute("aria-expanded", "false");
      button.onclick = () => openMenu(button, operation);
      wrapper.append(button);
      details.parentElement.append(wrapper);
    }
  }
  function groupAccount(value) {
    const raw = String(value ?? "").replace(/\s/g, "");
    return /^PL\d{26}$/.test(raw) ? raw.slice(0, 4) + " " + raw.slice(4).match(/.{1,4}/g).join(" ") : String(value ?? "");
  }
  function enhanceRecipients(root) {
    const select = $("#saved", root), data = getData();
    if (!select || !data || select.dataset.uiRecipients) return;
    select.dataset.uiRecipients = "1";
    const recipients = data.recipients.filter((r) => r.owner === data.current.login);
    if (!recipients.length) return;
    const picker = document.createElement("div");
    picker.className = "ui-recipient-picker";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "Szybki wybór odbiorcy");
    for (const recipient of recipients) {
      const button = document.createElement("button");
      button.className = "ui-recipient ui-selectable";
      button.type = "button";
      button.dataset.recipient = recipient.id;
      button.setAttribute("aria-pressed", String(select.value === recipient.id));
      const initials = recipient.name.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((n) => n[0]).join("").toUpperCase();
      button.innerHTML = '<span class="ui-avatar" aria-hidden="true">' + esc(initials) + "</span><span>" + esc(recipient.name) + "<small>•••• " + esc(recipient.account.slice(-4)) + "</small></span>";
      button.onclick = () => {
        select.value = recipient.id;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        for (const tile of picker.children) tile.setAttribute("aria-pressed", String(tile === button));
        fields(root);
      };
      picker.append(button);
    }
    select.closest("label").after(picker);
    select.addEventListener("change", () => {
      for (const button of picker.children) button.setAttribute("aria-pressed", String(button.dataset.recipient === select.value));
    });
  }
  function scrollFade(el) {
    const update = () => {
      const overflow = el.scrollWidth > el.clientWidth + 2;
      el.classList.toggle("ui-scroll-fade", overflow);
      el.style.setProperty("--fade-left", el.scrollLeft > 2 ? "transparent" : "#000");
      el.style.setProperty("--fade-right", el.scrollWidth - el.clientWidth - el.scrollLeft > 2 ? "transparent" : "#000");
    };
    el.addEventListener("scroll", update, { passive: true });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(update);
      ro.uiNode = el;
      ro.observe(el);
      inkObservers.push(ro);
    }
    requestAnimationFrame(update);
  }
  function enhanceOffers(root) {
    const catalog = $(".offer-catalog", root);
    if (!catalog || catalog.dataset.uiOffers) return;
    catalog.dataset.uiOffers = "1";
    catalog.classList.add('bank-offer-grid');
    const products = $$(".offer-item", catalog).slice(0, 3);
    const comparison = document.createElement("section");
    comparison.className = "ui-comparison";
    comparison.innerHTML = '<h3>Najważniejsze informacje</h3><p class="field-hint">Oszczędzanie i finansowanie mają różne warunki. Szczegóły sprawdzisz przy produkcie.</p><div class="ui-comparison-grid">' + products.map((product) => {
      const title = $("h3", product)?.textContent, description = $(".offer-copy p", product)?.textContent, rate = $(".offer-rate strong", product)?.textContent || "Kalkulacja raty", link = $("a.offer-go", product);
      return '<article class="ui-comparison-card ui-panel"><h4>' + esc(title) + "</h4><strong>" + esc(rate) + "</strong><p>" + esc(description) + '</p><a href="' + esc(link?.getAttribute("href") || "oferty.html") + '">Warunki produktu →</a></article>';
    }).join("") + "</div>";
    catalog.after(comparison);
  }
  function paintTimeline(root) {
    const result = $("#history-results", root), timeline = $("#ui-history-timeline", root), data = getData();
    if (!result || !timeline || !data) return;
    const ids = $$("tr[data-operation-id]", result).map((row) => row.dataset.operationId), signature = ids.join("|");
    if (timeline.dataset.signature === signature) return;
    timeline.dataset.signature = signature;
    const operations = new Map(data.operations.map((o) => [o.id, o]));
    timeline.replaceChildren();
    for (const id of ids) {
      const o = operations.get(id);
      if (!o) continue;
      const li = document.createElement("li");
      li.innerHTML = '<time datetime="' + esc(o.date) + '">' + esc(date(o.date)) + "</time><p>" + esc(o.title) + " · " + esc(o.name) + "</p><strong>" + esc((o.from === data.current.login ? "−" : "+") + money(o.value)) + "</strong>";
      timeline.append(li);
    }
    if (!ids.length) {
      const li = document.createElement("li");
      li.textContent = "Brak operacji w wybranym okresie.";
      timeline.append(li);
    }
  }
  function enhanceHistory(root) {
    const filters = $("#history-filters", root);
    if (!filters) return;
    if (!filters.dataset.uiHistory) {
      filters.dataset.uiHistory = "1";
      filters.querySelector("label")?.classList.add("ui-search-shell");
      const direction = filters.elements.namedItem("direction"), chips = document.createElement("div");
      chips.className = "ui-filter-chips";
      chips.setAttribute("role", "group");
      chips.setAttribute("aria-label", "Filtr rodzaju operacji");
      for (const [value, label] of [["all", "Wszystkie"], ["in", "Wpływy"], ["out", "Wydatki"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.direction = value;
        button.textContent = label;
        button.setAttribute("aria-pressed", String(direction.value === value));
        button.onclick = () => {
          direction.value = value;
          direction.dispatchEvent(new Event("input", { bubbles: true }));
        };
        chips.append(button);
      }
      filters.after(chips);
      const sync = () => {
        for (const button of chips.children) button.setAttribute("aria-pressed", String(direction.value === button.dataset.direction));
      };
      filters.addEventListener("input", sync);
      filters.addEventListener("reset", () => setTimeout(sync, 0));
      const views = document.createElement("div");
      views.className = "ui-view-buttons";
      views.setAttribute("role", "group");
      views.setAttribute("aria-label", "Sposób pokazania historii");
      views.innerHTML = '<button type="button" class="secondary" aria-pressed="true" data-view="table">Tabela</button><button type="button" class="secondary" aria-pressed="false" data-view="timeline">Oś czasu</button>';
      const timeline = document.createElement("ol");
      timeline.className = "ui-timeline";
      timeline.id = "ui-history-timeline";
      timeline.hidden = true;
      $("#history-results", root).after(timeline);
      timeline.before(views);
      views.addEventListener("click", (e) => {
        const button = e.target.closest("[data-view]");
        if (!button) return;
        const active = button.dataset.view === "timeline";
        $("#history-results", root).hidden = active;
        timeline.hidden = !active;
        for (const b of views.children) b.setAttribute("aria-pressed", String(b === button));
        paintTimeline(root);
      });
    }
    paintTimeline(root);
  }
  function enhanceFAQ(root) {
    if (!["index.html", "oferty.html", ""].includes(location.pathname.split("/").pop()) || $("#ui-faq", root)) return;
    const items = [
      ["Jak wysłać przelew?", "Po zalogowaniu wybierz „Zrób przelew”. Wpisz nazwę odbiorcy, numer rachunku, kwotę i tytuł. Wybierz „Przejdź do podsumowania”, sprawdź dane i dopiero wtedy potwierdź wysłanie. Kwota nie może przekraczać dostępnych środków."],
      ["Jaki numer rachunku podać przy przelewie?", "Podaj polski numer rachunku w formacie PL i 26 cyfr. Możesz wkleić go ze spacjami. Formularz sprawdza format oraz sumę kontrolną, ale nie potwierdza, do kogo należy rachunek. Przed wysłaniem porównaj numer z danymi odbiorcy."],
      ["Jak zapisać odbiorcę na przyszłość?", "Wybierz „Zrób przelew”, a następnie „Moi odbiorcy”. Podaj nazwę oraz numer rachunku i zapisz odbiorcę. Przy kolejnym przelewie wybierz go z listy lub kafelków. Przed wysłaniem nadal sprawdź kwotę i tytuł."],
      ["Gdzie znajdę wykonany przelew i jego potwierdzenie?", "Otwórz „Historię konta”. Możesz wyszukać operację po nazwie, tytule lub rachunku oraz ustawić zakres dat i rodzaj operacji. Menu ⋯ przy operacji pozwala otworzyć potwierdzenie do wydruku. Opcja „Eksportuj wyniki (CSV)” zapisuje operacje pasujące do wybranych filtrów."],
      ["Co zrobić, jeśli nie znajduję karty?", "W „Moim koncie”, w sekcji „Twoje karty”, włącz czasową blokadę posiadanej karty. Gdy ją znajdziesz, możesz wyłączyć blokadę tym samym przełącznikiem. Blokada karty nie blokuje rachunku ani przelewów. Ustawienia karty pozwalają też zmienić jej limit dzienny."],
      ["Czy ustawienie celu oszczędnościowego zmienia saldo?", "Nie. Plan służy do śledzenia celu, zadeklarowanej odłożonej kwoty i miesięcznego budżetu. Zapisuje się w tej przeglądarce, osobno dla danego konta. Nie przenosi pieniędzy. Kalendarz wpłat i wydatki miesiąca pokazują operacje z rachunku."],
      ["Jak porównać lokaty i policzyć odsetki?", "W „Ofertach” wybierz oszczędzanie lub otwórz „Lokaty”. Sprawdź oprocentowanie, okres i minimalną kwotę produktu. W kalkulatorze wybierz produkt i wpisz kwotę. Kalkulator pokazuje odsetki brutto. Obliczenie nie otwiera lokaty."],
      ["Czy złożenie wniosku o pożyczkę oznacza jej przyznanie?", "Nie. Najpierw wpisz kwotę i okres spłaty, aby sprawdzić ratę, koszt oraz łączną kwotę do spłaty. Po wysłaniu wniosku zobaczysz jego status w sekcji „Pożyczki”. Wniosek musi zostać rozpatrzony. Samo obliczenie raty nie uruchamia pożyczki."],
      ["Co zrobić po błędzie połączenia podczas operacji?", "Zachowaj wpisane dane i sprawdź połączenie. Jeżeli zobaczysz komunikat, że operacja została zapisana, odśwież dane i sprawdź historię zamiast wysyłać ją drugi raz. Jeśli wynik jest niejasny, również najpierw sprawdź historię oraz saldo."],
      ["Gdzie znajdę zlecenia maklerskie?", "W Ofertach wybierz Inwestowanie. W jednym panelu znajdziesz notowania, portfel oraz zlecenia. Przy składaniu dyspozycji wybierz obsługę w panelu lub przez maklera. Statusy obu rodzajów są w zakładce Zlecenia."]
    ];
    const section = document.createElement("section");
    section.className = "ui-faq";
    section.id = "ui-faq";
    section.innerHTML = '<p class="eyebrow">Pomoc krok po kroku</p><h2>FAQ</h2><p>Najczęstsze pytania o korzystanie z banku.</p>' + items.map(([q, a]) => "<details><summary>" + esc(q) + "</summary><p>" + esc(a) + "</p></details>").join("");
    section.addEventListener("toggle", (e) => {
      if (e.target.open) document.dispatchEvent(new CustomEvent("swistak:interaction", { detail: { kind: "listen" } }));
    }, true);
    root.append(section);
  }
  function enhancePlan(root) {
    const data = getData();
    if (!root.classList.contains("dashboard-page") || !data || $("#ui-plan", root)) return;
    const u = data.current, raw = read("plan", {}), amount = (value) => Number.isFinite(Number(value)) ? Math.min(1e9, Math.max(0, Number(value))) : 0;
    const plan = { title: String(raw.title || "Mój cel").slice(0, 60), target: amount(raw.target), saved: amount(raw.saved), budget: amount(raw.budget) }, now = /* @__PURE__ */ new Date();
    const monthOps = data.operations.filter((o) => {
      const d = new Date(o.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const spent = monthOps.filter((o) => o.from === u.login).reduce((sum, o) => sum + o.value, 0), income = monthOps.filter((o) => o.to === u.login), incomeTotal = income.reduce((sum, o) => sum + o.value, 0), progress = plan.target ? Math.min(100, Math.round(plan.saved / plan.target * 100)) : 0, budgetProgress = plan.budget ? Math.min(100, spent / plan.budget * 100) : 0;
    const month = now.toLocaleDateString("pl-PL", { month: "long", year: "numeric" }), section = document.createElement("section");
    section.id = "ui-plan";
    section.className = "ui-plan";
    const goal = plan.target ? '<div class="ui-goal-main"><div class="ui-ring" style="--progress:' + progress + '" role="img" aria-label="Realizacja celu: ' + progress + ' procent"><strong>' + progress + '%</strong></div><div class="plan-goal-amount"><span>Odłożone według planu</span><strong>' + money(plan.saved) + "</strong><p>z " + money(plan.target) + '</p></div></div><div class="plan-progress-label"><span>Realizacja celu</span><strong>' + progress + '%</strong></div><div class="ui-meter" role="progressbar" aria-label="Cel oszczędnościowy" aria-valuenow="' + progress + '" aria-valuemin="0" aria-valuemax="100" style="--progress:' + progress + '"><span></span></div><p class="plan-remaining">' + (plan.saved >= plan.target ? "Cel osiągnięty. Dobry moment na kolejny krok." : "Do celu zostało " + money(Math.max(0, plan.target - plan.saved)) + ". Małe kroki też się liczą.") + "</p>" : '<div class="plan-empty"><svg viewBox="0 0 160 100" aria-hidden="true"><path d="M10 82 52 20 83 61 108 33 151 82"/><path d="m37 42 15 12 11-17M96 49l12 9 12-10"/><circle cx="132" cy="20" r="8"/></svg><div><h4>Na co teraz odkładasz?</h4><p>Wybierz cel i kwotę. Zobaczysz postęp w jednym miejscu.</p><button type="button" class="secondary" data-edit-goal>Dodaj pierwszy cel ↗</button></div></div>';
    section.innerHTML = '<div class="ui-plan-heading"><div><p class="ui-kicker">Plan oszczędzania</p><h3>Twój cel i miesięczne wydatki</h3></div><button type="button" class="secondary" data-edit-plan>' + (plan.target || plan.budget ? "Edytuj plan" : "Ustaw plan") + ' <span aria-hidden="true">↗</span></button></div><div class="ui-plan-grid"><article class="ui-panel plan-goal-card"><div class="plan-card-heading"><span class="plan-icon" aria-hidden="true">◎</span><div><p>Cel oszczędnościowy</p><h3>' + esc(plan.target ? plan.title : "Ustaw własny cel") + "</h3></div></div>" + goal + '<div class="plan-budget"><div class="plan-budget-heading"><h4>Budżet miesiąca</h4><span>' + esc(now.toLocaleDateString("pl-PL", { month: "long" })) + '</span></div><div class="plan-budget-amount"><strong>' + money(spent) + "</strong><span>" + (plan.budget ? "z limitu " + money(plan.budget) : "wydane w tym miesiącu") + "</span></div>" + (plan.budget ? '<div class="ui-meter ' + (spent > plan.budget ? "is-over" : "") + '" style="--progress:' + budgetProgress + '"><span></span></div><p class="plan-remaining">' + (spent > plan.budget ? "Powyżej limitu o " + money(spent - plan.budget) : "Pozostało " + money(plan.budget - spent) + " w budżecie.") + "</p>" : '<p class="plan-remaining">Dodaj własny limit, aby porównywać z nim wydatki.</p>') + '</div><p class="plan-local-note">Twój prywatny plan w tej przeglądarce. Nie przenosi ani nie blokuje pieniędzy.</p></article><article class="ui-panel plan-calendar-card"><div class="plan-card-heading"><span class="plan-icon" aria-hidden="true">↙</span><div><p>Wpływy na rachunek</p><h3>Wpłaty w tym miesiącu</h3></div></div><div class="plan-calendar-summary"><strong>' + money(incomeTotal) + "</strong><span>" + esc(month) + '</span></div><ol class="ui-calendar" aria-label="Kalendarz wpływów"></ol><div class="plan-calendar-legend"><span><i class="legend-income"></i>Dzień z wpłatą</span><span><i class="legend-today"></i>Dzisiaj</span></div><p class="plan-month-note">' + (income.length ? "Zaznaczone dni pokazują wpływy zapisane na tym rachunku." : "Nie było jeszcze wpłat w tym miesiącu. Pierwsza pojawi się tutaj automatycznie.") + '</p><div class="ui-achievements"></div></article></div>';
    const calendar = $(".ui-calendar", section), dailyTotals = /* @__PURE__ */ new Map();
    income.forEach((o) => {
      const day = new Date(o.date).getDate();
      dailyTotals.set(day, (dailyTotals.get(day) || 0) + o.value);
    });
    for (const label of ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"]) {
      const li = document.createElement("li");
      li.className = "ui-calendar-label";
      li.textContent = label;
      calendar.append(li);
    }
    const offset = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
    for (let i = 0; i < offset; i++) {
      const li = document.createElement("li");
      li.setAttribute("aria-hidden", "true");
      calendar.append(li);
    }
    for (let day = 1; day <= new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(); day++) {
      const li = document.createElement("li");
      li.textContent = day;
      li.setAttribute("aria-label", day + " " + month);
      if (day === now.getDate()) {
        li.classList.add("is-today");
        li.setAttribute("aria-current", "date");
      }
      if (dailyTotals.has(day)) {
        li.classList.add("has-income");
        li.title = day + ": " + money(dailyTotals.get(day));
        li.setAttribute("aria-label", day + " " + month + ", wpływy " + money(dailyTotals.get(day)));
      }
      calendar.append(li);
    }
    const badges = [];
    if (data.operations.some((o) => o.from === u.login)) badges.push("Pierwszy przelew");
    if (plan.target && plan.saved >= plan.target) badges.push("Cel osiągnięty");
    $(".ui-achievements", section).innerHTML = badges.map((label) => "<span>" + label + "</span>").join("");
    const edit = () => {
      const form = document.createElement("form");
      form.className = "plan-edit-form";
      form.innerHTML = '<label>Nazwa celu<input name="title" maxlength="60" value="' + esc(plan.title) + '" required></label>' + [["target", "Kwota celu (zł)", plan.target], ["saved", "Odłożona kwota według Ciebie (zł)", plan.saved], ["budget", "Miesięczny limit wydatków (zł)", plan.budget]].map(([name, label, value]) => "<label>" + label + '<input type="number" name="' + name + '" value="' + value + '" min="0" max="1000000000" step="0.01" required></label>').join("") + '<p>To Twój prywatny plan. Jego zapis nie zmienia salda rachunku.</p><button type="submit">Zapisz plan</button>';
      const dialog = modal("Zrób miejsce na swój cel", form);
      form.onsubmit = (e) => {
        e.preventDefault();
        if (!form.reportValidity()) return;
        const values = Object.fromEntries(new FormData(form));
        for (const name of ["target", "saved", "budget"]) values[name] = Number(values[name]);
        save("plan", values);
        dialog.close();
        section.remove();
        enhancePlan(root);
        toast("Plan został zapisany.");
      };
    };
    $$("[data-edit-plan],[data-edit-goal]", section).forEach((b) => b.onclick = edit);
    root.append(section);
  }
  function tooltip(event) {
    const node = event.target.closest("[data-ui-tooltip]");
    if (!node) return;
    const r = node.getBoundingClientRect(), width = Math.min(220, node.dataset.uiTooltip.length * 6 + 18), center = r.left + r.width / 2;
    node.style.setProperty("--tooltip-shift", Math.max(8, Math.min(innerWidth - width - 8, center - width / 2)) - (center - width / 2) + "px");
    node.classList.toggle("ui-tooltip-below", r.top < 55);
  }
  addEventListener("resize", () => {
    if (document.activeElement?.matches("[data-ui-tooltip]")) tooltip({ target: document.activeElement });
  });
  document.addEventListener("pointerover", tooltip);
  document.addEventListener("focusin", tooltip);
  document.addEventListener("change", () => fields(document.querySelector("main") || document));
  document.addEventListener("reset", () => setTimeout(() => fields(document.querySelector("main") || document), 0));
  const observer = new MutationObserver(queue), observe = () => {
    const main = $("main");
    if (main) observer.observe(main, { childList: true, subtree: true });
  };
  observe();
  document.addEventListener("bank:page-ready", queue);
  window.addEventListener("bank:session-ready", queue);
  Promise.resolve(window.Auth?.ready).then(() => {
    user = window.Auth?.biezacy();
    key = user?.login || "guest";
    loadNotices();
    applyPreferences(window.SwistakAppearance || preferences, false);
    queue();
  }).catch(queue);
  window.BankUI.receipt = printReceipt;
  addEventListener("pagehide", () => {
    observer.disconnect();
    inkObservers.forEach((ro) => ro.disconnect());
  });
  addEventListener("pageshow", (e) => {
    if (e.persisted) {
      observe();
      for (const ro of inkObservers) if (ro.uiNode?.isConnected) ro.observe(ro.uiNode);
      queue();
    }
  });
  queue();
})();
