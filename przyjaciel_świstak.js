(() => {
  "use strict";
  const modelURL = document.currentScript?.dataset.modelSrc;
  let modelLoading = null;
  function loadModel() {
    if (window.PrzyjacielSwistak) return Promise.resolve();
    if (modelLoading) return modelLoading;
    modelLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = modelURL || "assets/przyjaciel-swistak-3d/dist/przyjaciel_swistak.iife.js";
      script.onload = () => {
        if (window.PrzyjacielSwistak) resolve();
        else {
          modelLoading = null;
          reject(new Error("Model unavailable"));
        }
      };
      script.onerror = () => {
        script.remove();
        modelLoading = null;
        reject(new Error("Model unavailable"));
      };
      document.head.append(script);
    });
    return modelLoading;
  }
  const main = document.querySelector("main");
  if (!main || window.swistakCompanion) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"), mobile = matchMedia("(max-width:700px)");
  const lite = !!window.SwistakPerformance?.lite || navigator.connection?.saveData || (navigator.hardwareConcurrency || 4) <= 4;
  const aside = document.createElement("aside");
  aside.className = "companion companion--floating";
  aside.setAttribute("aria-label", "Pomocnik Świstak");
  aside.innerHTML = '<div class="speech" role="status" aria-live="polite" hidden><span class="speech-text"></span><button class="bubble-close" type="button" aria-label="Zamknij podpowiedź">×</button></div><div class="companion-burrow" aria-hidden="true"></div><div class="companion-stage" id="swistak-stage"></div><button class="companion-visibility-toggle" type="button" aria-controls="swistak-stage"></button>';
  document.body.append(aside);
  const stage = aside.querySelector(".companion-stage"), toggle = aside.querySelector(".companion-visibility-toggle"), bubble = aside.querySelector(".speech"), speech = aside.querySelector(".speech-text");
  let hiddenCompanion = mobile.matches && (document.body.classList.contains("auth-view") || document.body.classList.contains("captcha-lab-view"));
  try {
    const saved = sessionStorage.getItem("swistak-hidden");
    if (saved !== null) hiddenCompanion = saved === "1";
  } catch {
  }
  let bubbleLayout = null, transferIntent = null, portalAnimation = null, portalToken = 0, entrancePending = false;
  let interactionAt = -Infinity, lastScrollY = scrollY, scrollReactionFrame = 0;
  let pet = null, failed = false, speechTimer = 0, idleTimer = 0, typingTimer = 0, sceneTimer = 0, pendingScene = null, lastReaction = -Infinity, lastSpeechAt = -Infinity, lastText = "", lastInput = Date.now(), pageActive = true, lastRandom = null, recent = [], initFrame = 0, initIdle = 0, initTimer = 0, initializing = false;
  const section = location.pathname.split("/").pop();
  const pageScenes = { "przelew.html": "notes", "historia.html": "gazeta", "oferty.html": "ksiazka", "pozyczki.html": "ksiazka", "lokaty.html": "ksiazka", "kalkulator-lokaty.html": "ksiazka", "kantor.html": "notes", "pracownicy.html": "sluchawki", "makler.html": "gazeta", "gielda.html": "gazeta" };
  const jokes = ["Nie daj się zawinąć w sreberko.", "Grosz do grosza. Wafelek do wafelka.", "Ostatni wafelek? Mam jeszcze zapas.", "Nie śpię. Liczę zapasy.", "Wafelki chowam na później.", "Na dziś wystarczy mi spacer po górach.", "Ktoś tu otwiera wafelek?"];
  const behaviors = [{ scene: "spokoj", weight: 35, text: "Chwila górskiego spokoju." }, { scene: "notes", weight: 17, text: "Zapiszę sobie dobry pomysł." }, { scene: "ksiazka", weight: 17, text: "Pora na kilka stron." }, { scene: "gazeta", weight: 14, text: "Sprawdzę, co słychać w dolinie." }, { scene: "aparat", weight: 8, text: "Ten widok jest wart zdjęcia." }, { scene: "sluchawki", weight: 6, text: "Krótka przerwa na ulubiony kawałek." }, { scene: "powitanie", weight: 3, text: "Możesz mnie schować przyciskiem poniżej." }, { gesture: "wave", weight: 7, text: "Macham łapą na dobry dzień." }, { gesture: "think", weight: 10, text: "Chyba pora na przerwę." }, { gesture: "stretch", weight: 6, text: "Małe przeciągnięcie i wracam." }];
  const size = () => Math.min(mobile.matches ? 204 : 264, Math.max(96, innerHeight - 150));
  function fitHost() {
    aside.style.setProperty("--pet-width", size() * 0.9 + "px");
    aside.style.setProperty("--pet-height", size() + "px");
  }
  function editing() {
    return main.contains(document.activeElement) && document.activeElement?.matches("input,textarea,select,[contenteditable]");
  }
  function clearIdle() {
    clearTimeout(idleTimer);
    idleTimer = 0;
  }
  function hideBubble() {
    clearTimeout(speechTimer);
    bubble.hidden = true;
    bubbleLayout = null;
  }
  function locateBubble() {
    if (!pet || bubble.hidden) return;
    try {
      const now = performance.now();
      if (now - (bubbleLayout?.frameAt || 0) < 66) return;
      const head = pet.model.bones.head, v = head.getWorldPosition(pet.speechPosition || (pet.speechPosition = head.position.clone()));
      v.y += 0.17;
      v.project(pet.camera);
      const layout = bubbleLayout || (bubbleLayout = { host: aside.getBoundingClientRect(), canvas: pet.canvas.getBoundingClientRect(), height: bubble.offsetHeight, width: bubble.offsetWidth });
      layout.frameAt = now;
      const desired = layout.canvas.top + (1 - v.y) * pet.h / 2 - 8, bottom = Math.min(innerHeight - 12, Math.max(layout.height + 8, desired)), inset = Math.round(bottom - layout.host.top), arrow = Math.max(16, Math.min(layout.width - 20, layout.host.right - (layout.canvas.left + (1 + v.x) * pet.w / 2) - 5));
      if (aside.style.getPropertyValue("--speech-inset") !== inset + "px") aside.style.setProperty("--speech-inset", inset + "px");
      aside.style.setProperty("--speech-arrow-right", Math.round(arrow) + "px");
    } catch {
    }
  }
  function cleanSpeech(text) {
    return String(text || "").replace(/[—–]/g, ", ").replace(/…/g, ".").replace(/\s+/g, " ").trim().replace(/\s+([,.!?])/g, "$1");
  }
  function say(text, force = false) {
    text = cleanSpeech(text);
    const now = performance.now();
    if (hiddenCompanion || !pageActive || !text || text === lastText && now - lastSpeechAt < 1e4 || !force && now - lastSpeechAt < 7e3) return;
    lastText = text.length > 140 ? text.slice(0, 137).replace(/\s+\S*$/, "") + "." : text;
    lastSpeechAt = now;
    speech.textContent = lastText;
    bubble.hidden = false;
    bubbleLayout = null;
    locateBubble();
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => bubble.hidden = true, Math.min(7500, Math.max(3500, lastText.length * 48)));
  }
  async function createPet() {
    if (pet || hiddenCompanion) return;
    fitHost();
    try {
      await loadModel();
      if (pet || hiddenCompanion || !pageActive || document.hidden) return;
      pet = new window.PrzyjacielSwistak(stage, { size: size(), quality: lite ? 1 : 2, furLayers: lite ? 3 : 6, maxFPS: 30, idleFPS: 30, followCursor: !mobile.matches, managedInteraction: true, autoPlay: false, respectReducedMotion: true });
      failed = false;
      if (transferIntent) pet.transferAct.act(transferIntent);
      pet.on("render", () => {
        if (!bubble.hidden) locateBubble();
        if (pendingScene && !pet.player.active && !pet.reaction) {
          const next = pendingScene;
          pendingScene = null;
          request(next, true);
        }
      });
      pet.on("sceneend", () => {
        const next = pendingScene;
        pendingScene = null;
        if (next) {
          clearTimeout(sceneTimer);
          sceneTimer = setTimeout(() => request(next, true), 0);
        }
        schedule();
      });
      pet.canvas.tabIndex = 0;
      pet.canvas.setAttribute("role", "button");
      pet.canvas.setAttribute("aria-label", "Losowa scenka Świstaka");
      pet.canvas.addEventListener("click", () => randomAction(true));
      pet.canvas.addEventListener("keydown", (event) => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          randomAction(true);
        }
      });
    } catch (error) {
      failed = true;
      try {
        pet?.destroy();
      } catch {
      }
      pet = null;
      stage.replaceChildren();
      say("Nie mogę teraz uruchomić animacji 3D. Bank nadal działa.", true);
    }
  }
  function cancelInit() {
    cancelAnimationFrame(initFrame);
    window.cancelIdleCallback?.(initIdle);
    clearTimeout(initTimer);
    initFrame = initIdle = initTimer = 0;
    initializing = false;
  }
  function queuePet(explicit = false) {
    if (pet || hiddenCompanion || initializing || !pageActive || document.hidden || !explicit && main.getAttribute("aria-busy") === "true") return;
    initializing = true;
    const run = async () => {
      try {
        if (hiddenCompanion || !pageActive || document.hidden) return;
        await createPet();
        if (pet && !hiddenCompanion && pageActive && !document.hidden) {
          if (entrancePending) {
            entrancePending = false;
            portal(false, true);
          } else {
            pet.show();
            pet.resume();
            schedule();
          }
        }
      } finally {
        initializing = false;
      }
    };
    if (explicit) {
      run();
      return;
    }
    initFrame = requestAnimationFrame(() => {
      initFrame = requestAnimationFrame(() => {
        if (window.requestIdleCallback) initIdle = requestIdleCallback(run, { timeout: 900 });
        else initTimer = setTimeout(run, 0);
      });
    });
  }
  function portal(hidden, animate = true) {
    const token = ++portalToken, wrap = pet?.wrap, current = portalAnimation && wrap ? getComputedStyle(wrap).transform : null;
    portalAnimation?.cancel();
    portalAnimation = null;
    aside.classList.remove("companion--burrowing");
    const finish = () => {
      if (token !== portalToken) return;
      portalAnimation = null;
      aside.classList.remove("companion--burrowing");
      aside.classList.toggle("companion--hidden", hidden);
      stage.hidden = hidden;
      if (hidden) {
        pet?.hide();
        pet?.pause();
      } else if (pet && pageActive && !document.hidden) {
        if (pet.hidden) pet.show();
        pet.resume();
        if (transferIntent) pet.transferAct.act(transferIntent);
        schedule();
      }
    };
    if (!animate || reduced.matches || !wrap || !pageActive || document.hidden) {
      finish();
      return;
    }
    aside.classList.remove("companion--hidden");
    stage.hidden = false;
    aside.classList.add("companion--burrowing");
    if (hidden) {
      pet.pause();
      pet.transferAct.cancel();
      pet.queue = [];
      pet.pendingReaction = null;
      pet.reaction = null;
      pet.player.finishNow();
      pet.advance(0);
    } else {
      pet.show();
      pet.pause();
    }
    const underground = "translateY(105%) scale(.76,.82)", rest = "translateY(0) scale(1)", start = current && current !== "none" ? current : hidden ? rest : underground;
    const frames = hidden ? [
      { transform: start },
      { transform: "translateY(-3%) scale(1.02,.98)", offset: 0.16 },
      { transform: "translateY(28%) scale(.95,.97)", offset: 0.65 },
      { transform: underground }
    ] : [
      { transform: start },
      { transform: "translateY(72%) scale(.83,.88)", offset: 0.42 },
      { transform: "translateY(-3%) scale(1.02,.97)", offset: 0.82 },
      { transform: rest }
    ];
    portalAnimation = wrap.animate(frames, { duration: hidden ? 860 : 940, easing: "cubic-bezier(.45,0,.55,1)", fill: "both" });
    const animation = portalAnimation;
    animation.finished.then(() => {
      if (token !== portalToken) return;
      animation.cancel();
      finish();
    }).catch(() => {
    });
  }
  function setHidden(hidden, persist = true) {
    hiddenCompanion = !!hidden;
    clearIdle();
    clearTimeout(typingTimer);
    clearTimeout(sceneTimer);
    pendingScene = null;
    hideBubble();
    toggle.textContent = hiddenCompanion ? "Pokaż Świstaka" : "Schowaj Świstaka";
    toggle.setAttribute("aria-expanded", String(!hiddenCompanion));
    toggle.setAttribute("aria-label", toggle.textContent);
    if (hiddenCompanion) {
      entrancePending = false;
      cancelInit();
      portal(true, persist);
    } else if (pet) {
      portal(false, persist);
    } else {
      portal(false, false);
      entrancePending = persist;
      queuePet(persist);
    }
    if (persist) try {
      sessionStorage.setItem("swistak-hidden", hiddenCompanion ? "1" : "0");
    } catch {
    }
  }
  function request(scene = pageScenes[section] || "spokoj", priority = false) {
    if (!pet || hiddenCompanion || portalAnimation || !pageActive || document.hidden || reduced.matches) return false;
    if (pet.transferAct?.active) return false;
    if (pet.player.active || pet.reaction) {
      if (priority) pendingScene = scene;
      return false;
    }
    pet.play(scene);
    return true;
  }
  function choose(pool) {
    const choices = pool.filter((item2) => !recent.includes(typeof item2 === "string" ? item2 : item2.scene || item2.gesture));
    const list = choices.length ? choices : pool;
    const total = list.reduce((sum, item2) => sum + (item2.weight || 1), 0);
    let n = Math.random() * total;
    const item = list.find((item2) => (n -= item2.weight || 1) < 0) || list.at(-1);
    const id = typeof item === "string" ? item : item.scene || item.gesture;
    recent.push(id);
    recent = recent.slice(-3);
    return item;
  }
  function randomAction(explicit = false) {
    if (!pet || hiddenCompanion || portalAnimation || !pageActive || document.hidden || pet.player.active || pet.reaction || pet.transferAct?.active || !explicit && editing()) return;
    if (reduced.matches) {
      if (explicit) say(choose(jokes), true);
      return;
    }
    const action = choose(behaviors);
    lastRandom = action.scene || action.gesture;
    if (action.gesture) pet.react(action.gesture);
    else request(action.scene);
    if (explicit) say(explicit ? choose(jokes) : action.text, explicit);
    schedule();
  }
  function schedule() {
    clearIdle();
    if (hiddenCompanion || !pet || !pageActive || document.hidden || reduced.matches) return;
    idleTimer = setTimeout(() => {
      if (Date.now() - lastInput > 12e3 && !editing()) randomAction();
      schedule();
    }, (lite ? 3e4 : 22e3) + Math.random() * 26e3);
  }
  function react(scene, text, force = false, kind = null) {
    if (hiddenCompanion || portalAnimation || !pageActive || document.hidden) return;
    if (!force && performance.now() - lastReaction < 1e4) return;
    lastReaction = performance.now();
    clearIdle();
    say(text, force);
    pet?.react(kind || (scene === "notes" ? "think" : scene === "ksiazka" ? "point" : scene === "powitanie" ? "wave" : "approve"));
    schedule();
  }
  function transfer(action) {
    transferIntent = action;
    clearTimeout(typingTimer);
    clearTimeout(sceneTimer);
    pendingScene = null;
    clearIdle();
    if (!hiddenCompanion && !portalAnimation) pet?.transferAct.act(action);
  }
  document.addEventListener("swistak:transfer", (event) => transfer(event.detail?.action || "editing"));
  const interactionKinds = /* @__PURE__ */ new Set(["listen", "scout", "type", "pinch", "guard", "bow", "shrug", "peek", "measure", "hop"]);
  function gesture(kind) {
    if (portalAnimation) return false;
    if (!interactionKinds.has(kind) || hiddenCompanion || !pageActive || document.hidden || reduced.matches || !pet || performance.now() - interactionAt < 1100) return false;
    interactionAt = performance.now();
    lastInput = Date.now();
    return pet.react(kind);
  }
  document.addEventListener('click', event => {
    if(event.target.closest('[data-offer-filter],[data-offer-check]')) gesture('scout');
  });
  document.addEventListener("swistak:interaction", (event) => gesture(event.detail?.kind === "shade" ? "peek" : event.detail?.kind));
  document.addEventListener("click", (event) => {
    const target = event.target.closest("button,a");
    if (!target) return;
    if (target.matches("#copy-account")) gesture("pinch");
    else if (target.matches("[data-action=toggleCard]")) gesture("guard");
    else if (target.matches("[data-edit-plan]")) gesture("measure");
    else if (target.matches(".ui-back-top")) gesture("hop");
    else if (target.matches("[data-cancel],#edit-transfer")) gesture("shrug");
    else if (target.matches(".ui-recipient")) gesture("bow");
    else if (target.matches("[data-view],#export-history")) gesture("scout");
  });
  main.addEventListener("input", (event) => {
    if (event.target.closest("#transfer")) {
      transfer("typing");
      return;
    }
    if (event.target.type === "password") return;
    if (event.target.type === "search") gesture("scout");
    else if (event.target.matches("input:not([type=range]),textarea")) gesture("type");
  });
  main.addEventListener("pointerover", (event) => {
    if (event.target.closest(".service-art,.brand-scene-card,.offer-item") && !event.target.closest(".service-art,.brand-scene-card,.offer-item")?.contains(event.relatedTarget)) gesture("peek");
  });
  document.addEventListener("submit", (event) => {
    if (event.target.closest("main,.ui-dialog")) gesture("measure");
  }, true);
  main.addEventListener("toggle", (event) => {
    if (event.target.open && !event.target.closest("#ui-faq")) gesture("listen");
  }, true);
  window.addEventListener("scroll", () => {
    if (hiddenCompanion || portalAnimation) {
      lastScrollY = scrollY;
      return;
    }
    if (scrollReactionFrame) return;
    scrollReactionFrame = requestAnimationFrame(() => {
      scrollReactionFrame = 0;
      const delta = scrollY - lastScrollY;
      if (Math.abs(delta) > 250) {
        gesture(delta > 0 ? "peek" : "hop");
        lastScrollY = scrollY;
      }
    });
  }, { passive: true });
  document.addEventListener("bank:page-ready", () => queuePet());
  toggle.addEventListener("click", () => setHidden(!hiddenCompanion));
  aside.querySelector(".bubble-close").addEventListener("click", hideBubble);
  main.addEventListener("focusin", (event) => {
    lastInput = Date.now();
    if (!event.target.matches("input,textarea,select")) return;
    const input = event.target;
    if (input.closest("#transfer")) {
      transfer("editing");
      return;
    }
    if (hiddenCompanion || portalAnimation) return;
    if (input.type === "password") {
      pet?.setFollowCursor(false);
      pet?.react("lookAway");
      say("Nie podawaj nikomu swojego hasła.");
      return;
    }
    const hint = section === "przelew.html" ? "Sprawdź odbiorcę, numer konta i kwotę." : input.name === "login" ? "Wpisz login swojego konta." : section === "kantor.html" ? "Sprawdź kierunek wymiany i przelicznik." : null;
    if (hint) react("notes", hint);
  });
  main.addEventListener("focusout", (event) => pet?.setFollowCursor(!mobile.matches && event.relatedTarget?.type !== "password"));
  main.addEventListener("input", (event) => {
    lastInput = Date.now();
    clearTimeout(typingTimer);
    if (event.target.closest("#transfer")) return;
    if (event.target.type === "password") return;
    typingTimer = setTimeout(() => react(pageScenes[section] || "notes", null), 1200);
  });
  main.addEventListener("invalid", () => {
    lastInput = Date.now();
    react(null, "Popraw zaznaczone pole.");
  }, true);
  main.addEventListener("change", (event) => {
    if (event.target.closest("#transfer")) {
      transfer("typing");
      return;
    }
    if (event.target.id === "saved" && event.target.value) react("notes", "Odbiorca wybrany. Została kwota i tytuł.", true);
  });
  main.addEventListener("click", (event) => {
    const target = event.target.closest("#copy-account,#swap-currencies,#export-history,[data-savings-offer]");
    if (!target) return;
    const hint = target.id === "copy-account" ? "Numer rachunku możesz wkleić do przelewu." : target.id === "swap-currencies" ? "Sprawdźmy nowy kierunek wymiany." : target.id === "export-history" ? "Eksport obejmuje operacje pasujące do filtrów." : "Porównaj oprocentowanie i czas trwania lokaty.";
    react(target.id === "export-history" ? "gazeta" : "ksiazka", hint);
  });
  document.addEventListener("swistak:result", (event) => {
    const { text, error, transfer: transfer2, action } = event.detail || {};
    lastInput = Date.now();
    if (section === "przelew.html" && (transfer2 || error && pet?.transferAct.active)) {
      window.swistakCompanion.transfer(transfer2 ? "success" : "editing");
      say(text, true);
      return;
    }
    if (error) {
      pendingScene = null;
      react(null, text || "Sprawdźmy dane i spróbujmy jeszcze raz.", true, "error");
    } else {
      react(transfer2 ? "notes" : action === "loan" ? "ksiazka" : pageScenes[section] || "powitanie", transfer2 ? "Przelew zapisany. Wszystko jest w historii." : text, true, transfer2 ? "celebrate" : "approve");
    }
  });
  document.addEventListener("swistak:captcha", () => {
    react("powitanie", "Pasuje! Możesz się zalogować.", true, "celebrate");
  });
  const feedback = new MutationObserver((records) => {
    for (const record of records) {
      const el = record.target.nodeType === 3 ? record.target.parentElement : record.target;
      if (el?.matches(".error,[role=alert]") && el.textContent.trim()) say(el.textContent.trim());
    }
  });
  for (const el of main.querySelectorAll("#blad,#komunikat,#wynik")) feedback.observe(el, { subtree: true, childList: true, characterData: true });
  document.addEventListener("visibilitychange", () => {
    pageActive = !document.hidden;
    if (!pageActive) {
      if (portalAnimation) portal(hiddenCompanion, false);
      cancelInit();
      clearIdle();
      clearTimeout(typingTimer);
      clearTimeout(sceneTimer);
      hideBubble();
      pet?.pause();
    } else if (!hiddenCompanion) {
      if (pet) {
        pet.resume();
        schedule();
      } else queuePet();
    }
  });
  window.addEventListener("pagehide", () => {
    pageActive = false;
    ++portalToken;
    portalAnimation?.cancel();
    portalAnimation = null;
    aside.classList.remove("companion--burrowing");
    cancelInit();
    clearIdle();
    clearTimeout(typingTimer);
    clearTimeout(sceneTimer);
    hideBubble();
    cancelAnimationFrame(scrollReactionFrame);
    scrollReactionFrame = 0;
    pet?.destroy();
    pet = null;
  });
  window.addEventListener("pageshow", (event) => {
    pageActive = true;
    if (event.persisted) setHidden(hiddenCompanion, false);
  });
  window.addEventListener("resize", () => {
    bubbleLayout = null;
    fitHost();
    pet?.setSize(size());
    locateBubble();
  }, { passive: true });
  reduced.addEventListener("change", () => {
    if (portalAnimation) portal(hiddenCompanion, false);
    schedule();
  });
  window.swistakCompanion = { get state() {
    return pet?.transferAct.active ? "transfer:" + pet.transferAct.phase : pet?.currentScene || "idle";
  }, get busy() {
    return !!(portalAnimation || pet?.player.active || pet?.transferAct.active);
  }, play: request, transfer, greet() {
    react("powitanie", "Cześć! Miło Cię widzieć.", true);
  }, say: (text) => say(text, true), randomAction: () => randomAction(true), react: (kind) => !hiddenCompanion && pet?.react(kind), pause: () => pet?.pause(), resume: () => {
    if (!hiddenCompanion) pet?.resume();
  }, inspect() {
    return { renderer: "WebGL 3D", burrowing: !!portalAnimation, failed, hidden: hiddenCompanion, scene: pet?.currentScene, pendingScene, source: "GitHub 221d2d5 / optimized", initializing, size: size(), quality: pet?.quality, furLayers: pet?.model.shellMeshes.length || 0, maxFPS: pet?.opts.maxFPS, idleFPS: pet?.opts.idleFPS, renderCount: pet?.renderCount || 0, loopRunning: pet?.loopRunning || false, lastRandom, reaction: pet?.reaction?.kind || null, lastReaction: pet?.lastReactionKind || null, transferPhase: pet?.transferAct.phase || "idle", paperRoll: pet?.transferAct.roll || 0, transferInk: pet?.transferAct.ink || 0, teethScale: 1.03 };
  } };
  fitHost();
  setHidden(hiddenCompanion, false);
})();
