(async () => {
  const form = document.getElementById("form-logowanie") || document.getElementById("form-rejestracja");
  if (!form) return;
  const login = form.id === "form-logowanie", message = document.getElementById(login ? "blad" : "komunikat"), submit = form.querySelector('button[type="submit"]'), refresh = document.getElementById("captcha-refresh"), status = document.getElementById("captcha-status"), serverHelp = form.querySelector(".captcha-server-help");
  let challenge = null, refreshing = false, busy = false, expiryTimer = 0, expiresAt = 0, connectionFailed = false, generation = 0;
  const Captcha = login ? LightHuntCaptcha : WaferCaptcha;
  const game = new Captcha(form.querySelector(".wafer-game"), () => {
    submit.disabled = busy;
    status.textContent = "Weryfikacja ukończona. Możesz wysłać formularz.";
  });
  document.getElementById("show-password")?.addEventListener("change", (event) => {
    for (const input of form.querySelectorAll('input[autocomplete$="password"]')) input.type = event.target.checked ? "text" : "password";
  });
  function feedback(text, error = true) {
    message.className = error ? "error" : "success";
    message.setAttribute("role", error ? "alert" : "status");
    message.textContent = text;
    document.dispatchEvent(new CustomEvent("swistak:result", { detail: { text, error, action: login ? "login" : "register" } }));
  }
  function expire() {
    if (busy) return;
    challenge = null;
    expiresAt = 0;
    game.reset();
    submit.disabled = true;
    status.textContent = "Weryfikacja wygasła. Kliknij „Odśwież”.";
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && expiresAt && Date.now() >= expiresAt) expire();
  });
  async function renew() {
    if (refreshing) return;
    const ticket = ++generation;
    clearTimeout(expiryTimer);
    refreshing = true;
    challenge = null;
    expiresAt = 0;
    refresh.disabled = true;
    submit.disabled = true;
    game.reset();
    status.textContent = "Przygotowanie weryfikacji…";
    try {
      const next = await Auth.captcha(login ? "login" : "register");
      if (ticket !== generation || !navigator.onLine) return;
      challenge = next;
      game.reset(challenge);
      connectionFailed = false;
      serverHelp.hidden = true;
      refresh.textContent = "Odśwież";
      status.textContent = login ? "Przesuń światło po sreberku i zaznacz trzy Świstaki." : "Porównaj wzór i wybierz jedną z sześciu odpowiedzi.";
      expiresAt = Date.now() + Math.max(1e3, (challenge.expiresIn - 1) * 1e3);
      expiryTimer = setTimeout(expire, expiresAt - Date.now());
    } catch (error) {
      if (ticket !== generation) return;
      connectionFailed = ["network", "backend"].includes(error.code);
      serverHelp.hidden = !connectionFailed;
      status.textContent = error.message;
      refresh.textContent = connectionFailed ? "Połącz ponownie" : "Spróbuj ponownie";
    } finally {
      if (ticket !== generation) return;
      refreshing = false;
      refresh.disabled = busy;
      submit.disabled = busy || !game.complete;
    }
  }
  refresh.addEventListener("click", async () => {
    if (connectionFailed) Auth.resetConnection();
    await renew();
    if (challenge) game.board.focus();
  });
  window.addEventListener("online", () => {
    if (connectionFailed && !busy) renew();
  });
  window.addEventListener("offline", () => {
    generation++;
    refreshing = false;
    clearTimeout(expiryTimer);
    challenge = null;
    expiresAt = 0;
    game.reset();
    submit.disabled = true;
    connectionFailed = true;
    serverHelp.hidden = false;
    refresh.textContent = "Połącz ponownie";
    status.textContent = "Brak połączenia. Wpisane dane są zachowane. Po odzyskaniu połączenia spróbuj ponownie.";
  });
  if(!login) {
    const password=document.getElementById('haslo'), repeat=document.getElementById('haslo2');
    const validate=event=>{repeat.setCustomValidity(repeat.value && repeat.value!==password.value?'Hasła nie są takie same.':'');if(event.target===password)repeat.dispatchEvent(new Event('input',{bubbles:true}));};
    password.addEventListener('input',validate);repeat.addEventListener('input',validate);
    form.addEventListener('reset',()=>repeat.setCustomValidity(''));
  }
  if (login) {
    const params = new URLSearchParams(location.search), demoRequested = params.get("demo") === "1", suggested = params.get("login");
    if (suggested) document.getElementById("login").value = suggested.slice(0, 160);
    const fillDemo = () => {
      document.getElementById("login").value = "jan.nowak";
      document.getElementById("haslo").value = "jan123";
      form.classList.add("demo-selected");
      feedback("Dane konta demo są gotowe. Znajdź trzy Świstaki i kliknij „Zaloguj się”.", false);
    };
    document.getElementById("fill-demo")?.addEventListener("click", () => {
      fillDemo();
      game.board.focus();
    });
    if (demoRequested) fillDemo();
    try {
      await Auth.ready;
      const current = Auth.biezacy();
      if (current && (!demoRequested || current.login === "jan.nowak")) {
        location.replace("panel.html");
        return;
      }
      if (current && demoRequested) feedback("Jesteś zalogowany na innym koncie. Zalogowanie do demo przełączy konto dopiero po zatwierdzeniu formularza.", false);
    } catch (error) {
      feedback(error.message);
    }
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    if (expiresAt && Date.now() >= expiresAt) {
      expire();
      return;
    }
    if (!challenge || !game.complete) {
      status.textContent = login ? "Najpierw znajdź trzy Świstaki pod sreberkiem." : "Najpierw wybierz pasujący wzór.";
      game.board.focus();
      return;
    }
    if (!form.reportValidity()) return;
    const password = document.getElementById("haslo").value;
    if (!login && password !== document.getElementById("haslo2").value) {
      feedback("Hasła nie są takie same.");
      document.getElementById("haslo2").focus();
      return;
    }
    busy = true;
    submit.disabled = true;
    refresh.disabled = true;
    form.setAttribute("aria-busy", "true");
    const label = submit.textContent;
    submit.textContent = login ? "Logowanie…" : "Tworzenie konta…";
    let success = false;
    const proof = game.proof();
    challenge = null;
    try {
      const result = login ? await Auth.submitLogin(document.getElementById("login").value, password, proof) : await Auth.submitRegistration(document.getElementById("imie").value, document.getElementById("nazwisko").value, password, proof);
      if (login && result) {
        success = true;
        location.assign("panel.html");
        return;
      }
      if (login) {
        feedback("Nie udało się zalogować. Sprawdź login i hasło.");
      } else if (!result) {
        feedback("Takie konto już istnieje.");
      } else {
        success = true;
        form.reset();
        for (const input of form.querySelectorAll('input[autocomplete="new-password"]')) input.type = "password";
        feedback("Konto utworzone. Twój login: " + result, false);
        const next = document.createElement("a");
        next.href = "logowanie.html?login=" + encodeURIComponent(result);
        next.className = "auth-next";
        next.textContent = "Przejdź do logowania →";
        message.append(document.createElement("br"), next);
      }
    } catch (error) {
      feedback(error.message);
    } finally {
      busy = false;
      form.removeAttribute("aria-busy");
      submit.textContent = label;
      if (!login || !success) await renew();
    }
  });
  window.addEventListener("pagehide", () => {
    generation++;
    refreshing = false;
    clearTimeout(expiryTimer);
    game.stop();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) renew();
  });
  renew();
})();
