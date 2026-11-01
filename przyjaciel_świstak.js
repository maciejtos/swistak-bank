(() => {
  "use strict";
  const main = document.querySelector("main");
  if (!main || window.swistakCompanion) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"), aside = document.createElement("aside");
  aside.className = "companion companion--3d", aside.setAttribute("aria-label", "Pomocnik Świstak"), aside.innerHTML = '<div class="speech" hidden><span class="speech-text"></span><button class="bubble-close" type="button" aria-label="Zamknij podpowiedź">×</button></div><div class="companion-stage"></div>', aside.classList.add("companion--floating"), document.body.append(aside);
  let hiddenCompanion = false;
  try {
    hiddenCompanion = sessionStorage.getItem("swistak-hidden") === "1";
  } catch {
  }
  const stage = aside.querySelector(".companion-stage");
  stage.id = "swistak-stage";
  const compact = document.createElement("button");
  compact.type = "button", compact.className = "companion-visibility-toggle", compact.setAttribute("aria-controls", stage.id), aside.append(compact);
  function setCompanionHidden(hidden) {
    hiddenCompanion = hidden, aside.classList.toggle("companion--hidden", hidden), stage.hidden = hidden, compact.textContent = hidden ? "Pokaż Świstaka" : "Schowaj Świstaka", compact.setAttribute("aria-expanded", String(!hidden)), hidden ? (clearTimeout(speechTimer), clearTimeout(typingTimer), clearTimeout(interactionTimer), pendingScene = null, bubble.hidden = true, pet?.pause()) : document.hidden || (pet?.setAutoPlay?.(true), pet?.resume());
    try {
      sessionStorage.setItem("swistak-hidden", hidden ? "1" : "0");
    } catch {
    }
  }
  compact.addEventListener("click", () => setCompanionHidden(!hiddenCompanion));
  const bubble = aside.querySelector(".speech"), speech = aside.querySelector(".speech-text");
  let speechTimer = 0, lastSpeech = "", lastSpeechAt = -4e4;
  function say(text, ms = 3900, force = false) {
    const now = performance.now();
    hiddenCompanion || !text || text === lastSpeech && now - lastSpeechAt < 4e4 || !force && now - lastSpeechAt < 8e3 || (lastSpeech = text, lastSpeechAt = now, clearTimeout(speechTimer), speech.textContent = String(text).slice(0, 140), bubble.hidden = false, bubble.classList.remove("arriving"), !reduced.matches && bubble.animate && (bubble.getAnimations?.().forEach((animation) => animation.cancel()), bubble.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { duration: 160, easing: "ease-out" })), speechTimer = setTimeout(() => bubble.hidden = true, ms));
  }
  aside.querySelector(".bubble-close").addEventListener("click", () => {
    clearTimeout(speechTimer), bubble.hidden = true;
  });
  let pet = null, failed = false;
  try {
    pet = new window.PrzyjacielSwistak(aside.querySelector(".companion-stage"), { size: "auto", followCursor: true, autoPlay: true, gap: [40, 65], respectReducedMotion: true });
  } catch (error) {
    failed = true, aside.querySelector(".companion-stage").replaceChildren(), aside.classList.add("companion--unavailable"), console.error("Nie udało się uruchomić Świstaka 3D:", error);
  }
  const section = location.pathname.split("/").pop(), actions = { "panel.html": "spokoj", "przelew.html": "notes", "historia.html": "gazeta", "odbiorcy.html": "ksiazka", "pozyczki.html": "notes", "kantor.html": "notes", "oferty.html": "ksiazka", "lokaty.html": "ksiazka", "pracownicy.html": "sluchawki", "logowanie.html": "spokoj", "rejestracja.html": "notes" };
  let pendingScene = null, interactionTimer = 0, typingTimer = 0, lastTyping = -3e4, lastAction = -1e4;
  function request(name, priority = false) {
    if (!pet || hiddenCompanion || reduced.matches) return;
    const scene = name || actions[section] || "spokoj";
    if (pet.player.active) {
      priority && (pendingScene = scene);
      return;
    }
    pet.currentScene !== scene && pet.play(scene);
  }
  pet?.on && pet.on("sceneend", () => {
    if (!pendingScene) return;
    const scene = pendingScene;
    pendingScene = null, setTimeout(() => request(scene, true), 0);
  });
  function quietWhileWorking() {
    hiddenCompanion || (pet?.setAutoPlay?.(false), clearTimeout(interactionTimer), interactionTimer = setTimeout(() => {
      hiddenCompanion || pet?.setAutoPlay?.(true);
    }, 12e3));
  }
  main.addEventListener("input", (e) => {
    e.target.matches("input,textarea,select") && (quietWhileWorking(), e.target.type !== "password" && (clearTimeout(typingTimer), typingTimer = setTimeout(() => {
      const now = performance.now();
      now - lastTyping > 3e4 && (request(), lastTyping = now);
    }, 900)));
  }), main.addEventListener("invalid", () => {
    quietWhileWorking(), say("Sprawdźmy razem zaznaczone pole.", 3900, true);
  }, true), main.addEventListener("change", (e) => {
    e.target.id === "saved" && e.target.value && (say("Odbiorca wybrany. Teraz kwota i tytuł."), request("notes"));
  }), main.addEventListener("click", (e) => {
    const target = e.target.closest("[data-savings-offer],#copy-account,#swap-currencies,#export-history");
    if (!target) return;
    const now = performance.now();
    now - lastAction < 8e3 || (lastAction = now, quietWhileWorking(), target.matches("[data-savings-offer]") ? (say("Porównaj odsetki i czas oszczędzania."), request("ksiazka")) : target.id === "swap-currencies" ? (say("Waluty zamienione. Sprawdź nowy wynik."), request("notes")) : target.id === "export-history" && request("gazeta"));
  }), main.addEventListener("submit", (e) => {
    !["exchange-form", "savings-calculator", "contact-form"].includes(e.target.id) || !e.target.checkValidity() || request(e.target.id === "savings-calculator" ? "ksiazka" : "notes");
  }), document.addEventListener("swistak:result", (e) => {
    const d = e.detail || {};
    if (quietWhileWorking(), say(d.transfer ? "Gotowe! Przelew zapisany." : d.text, 3900, true), d.error) {
      pendingScene = null;
      return;
    }
    request(d.transfer ? "notes" : actions[section], true);
  }), reduced.addEventListener?.("change", () => {
    reduced.matches && (pendingScene = null, clearTimeout(typingTimer));
  });
  const feedback = new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target.nodeType === 3 ? r.target.parentElement : r.target;
      el?.textContent.trim() && say(el.textContent.trim());
    }
  });
  for (const el of main.querySelectorAll("#blad,#komunikat,#wynik")) feedback.observe(el, { childList: true, subtree: true, characterData: true });
  function randomBites(link) {
    const height = link.getBoundingClientRect().height || 42, count = 2 + Math.floor(Math.random() * 4), spots = [];
    for (let i = 0; i < count; i++) {
      const y = height / 2 + (i - (count - 1) / 2) * 7.3, inset = i % 2 ? 4 : 0;
      spots.push("radial-gradient(circle 6.2px at calc(100% - " + inset + "px) " + y.toFixed(2) + "px,transparent 97%,#000 100%)");
    }
    for (let i = 1; i <= 5; i++) link.style.setProperty("--bite-" + i, spots.slice(0, Math.min(i, count)).join(","));
    link.style.setProperty("--bite-final", spots.join(",")), link.dataset.biteCount = String(count);
  }
  for (const link of document.querySelectorAll("nav a")) {
    const hint = () => {
      randomBites(link);
    };
    link.addEventListener("pointerenter", hint), link.addEventListener("focus", hint);
  }
  if (pet) {
    let joke = function() {
      const choices = jokes.map((_, i) => i).filter((i) => i !== lastJoke);
      lastJoke = choices[Math.floor(Math.random() * choices.length)], lastJokeAt = performance.now(), say(jokes[lastJoke], 4400, true);
    };
    const jokes = ["Świstaki lubią wiatraki!", "Nie daj się zawinąć w sreberko.", "Grosz do grosza, a będzie na zapas orzeszków.", "Nie śpię. Analizuję oszczędności z zamkniętymi oczami.", "Mam łapę do dobrych nawyków.", "Szczyt oszczędności? Jeszcze trochę podejdziemy!", "Mój plan na dziś: odłożyć trochę i poleżeć trochę.", "Nie wszystko złoto, co szeleści. Czasem to sreberko."];
    let lastJoke = -1, lastJokeAt = -6e4;
    pet.on?.("scenestart", () => {
      !hiddenCompanion && !reduced.matches && !main.contains(document.activeElement) && performance.now() - lastJokeAt > 6e4 && Math.random() < 0.35 && joke();
    });
    const canvas = pet.canvas;
    canvas.addEventListener("click", () => {
      quietWhileWorking(), joke();
    }), canvas.tabIndex = 0, canvas.setAttribute("role", "button"), canvas.setAttribute("aria-label", "Pobaw się ze Świstakiem — scenka i żart"), canvas.addEventListener("keydown", (e) => {
      (e.key === "Enter" || e.key === " ") && (e.preventDefault(), canvas.click());
    });
    const pause = () => {
      clearTimeout(typingTimer), pet.pause();
    }, resume = () => {
      !document.hidden && !hiddenCompanion && pet.resume();
    };
    window.addEventListener("pagehide", pause), window.addEventListener("pageshow", resume);
  }
  setCompanionHidden(hiddenCompanion), window.swistakCompanion = { get state() {
    return pet?.currentScene || "idle";
  }, get busy() {
    return !!pet?.player.active;
  }, play: request, greet: () => {
    say("Cześć! Miło Cię widzieć.", 3900, true), request("powitanie", true);
  }, pause: () => pet?.pause(), resume: () => pet?.resume(), inspect() {
    return { renderer: "WebGL 3D", failed, hidden: hiddenCompanion, scene: pet?.currentScene, pendingScene, source: "Claude / przyjaciel_swistak v3" };
  } };
})();
