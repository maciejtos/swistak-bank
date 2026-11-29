(() => {
  let security = null, securityPending = null, current = null, snapshot = null, refreshVersion = 0, refreshPending = null, unloading = false;
  const requests = /* @__PURE__ */ new Set(), connectionMessage = location.hostname.endsWith(".github.io") ? "Ta strona jest opublikowana na GitHub Pages, które nie uruchamia serwera banku. Logowanie i operacje wymagają wersji działającej na Node.js. Wpisane dane są zachowane." : "Brak połączenia z bankiem. Uruchom Uruchom-bank.cmd i spróbuj ponownie. Wpisane dane są zachowane.";
  function error(message, code = "network", status) {
    return Object.assign(Error(message), { code, status });
  }
  async function requestJSON(url, options = {}) {
    if(location.hostname.endsWith(".github.io") && url.startsWith("/api/"))throw error(connectionMessage,"hosting");
    if (!["http:", "https:"].includes(location.protocol)) throw error(connectionMessage);
    const read = !options.method || options.method === "GET";
    for (let attempt = 0; attempt < (read ? 2 : 1); attempt++) {
      const controller = new AbortController();
      requests.add(controller);
      const networkId = crypto.randomUUID();
      window.dispatchEvent(new CustomEvent("bank:network", { detail: { phase: "start", id: networkId } }));
      const timer = setTimeout(() => controller.abort(), read ? 2500 : 4e3);
      try {
        const response = await fetch(url, { ...options, credentials: "same-origin", signal: controller.signal, cache: "no-store" });
        if (response.status === 404 || !response.headers.get("content-type")?.includes("application/json")) throw error("Ten adres nie obsługuje banku. Uruchom Uruchom-bank.cmd i otwórz wskazany adres.", "backend", response.status);
        const data = await response.json();
        if (!response.ok) throw error(data.error || "Nie udało się wykonać operacji.", data.code || "request", response.status);
        return data;
      } catch (cause) {
        if (unloading || controller.signal.reason === "navigation") throw error("Przejście do innej strony.", "cancelled");
        if (cause.code) throw cause;
        if (read && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 150));
          continue;
        }
        security = null;
        throw error(cause.name === "AbortError" ? "Serwer odpowiada zbyt długo. Spróbuj ponownie. Wpisane dane są zachowane." : connectionMessage);
      } finally {
        clearTimeout(timer);
        requests.delete(controller);
        window.dispatchEvent(new CustomEvent("bank:network", { detail: { phase: "end", id: networkId } }));
      }
    }
  }
  async function getSecurity() {
    if (security) return security;
    if (!securityPending) securityPending = requestJSON("/api/security").then((value) => security = value).finally(() => securityPending = null);
    return securityPending;
  }
  async function rpc(method, args = []) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getSecurity();
      try {
        const data = await requestJSON("/api/rpc", { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": token.csrfToken }, body: JSON.stringify({ method, args }) });
        return data.result;
      } catch (cause) {
        if (cause.code === "csrf" && attempt === 0) {
          security = null;
          continue;
        }
        if (cause.status === 401) {
          current = null;
          snapshot = null;
          window.dispatchEvent(new Event("bank:session-expired"));
        }
        throw cause;
      }
    }
  }
  async function revalidate() {
    current = await rpc("Auth.biezacy");
    window.dispatchEvent(new Event("bank:session-ready"));
    return current;
  }
  const ready = revalidate();
  ready.catch(() => {
  });
  function refresh(force=false) {
    if(refreshPending&&!force)return refreshPending;
    const version=++refreshVersion;
    const task=rpc('Bank.data').then(data=>{
      if(version===refreshVersion){snapshot=data;current=data.current;}
      return data;
    }).finally(()=>{if(refreshPending===task)refreshPending=null;});
    refreshPending=task;return task;
  }
  async function mutation(method, args) {
    const result = await rpc("Bank." + method, args);
    try {
      await refresh(true);
    } catch (cause) {
      setTimeout(() => {
        if (!unloading) window.dispatchEvent(new CustomEvent("bank:refresh-needed", { detail: { message: "Operacja została zapisana, ale nie udało się odświeżyć widoku. Odśwież dane — nie wysyłaj operacji ponownie." } }));
      }, 0);
    }
    return result;
  }
  async function login(...args) {
    const result = await rpc("Auth.zaloguj", args);
    if (result) {
      snapshot = null;
      try {
        await revalidate();
      } catch {
        // The login response already confirmed success. The next page retries loading the session.
        current = null;
      }
    }
    return result;
  }
  window.Auth = { ready, resetConnection() {
    security = null;
  }, biezacy: () => current ? structuredClone(current) : null, wymagajLogowania() {
    if (!current) {
      location.replace("logowanie.html");
      return false;
    }
    return true;
  }, zaloguj: login, submitLogin: login, zarejestruj: (...args) => rpc("Auth.zarejestruj", args), submitRegistration: (...args) => rpc("Auth.zarejestruj", args), async wyloguj() {
    await rpc("Auth.wyloguj");
    current = null;
    snapshot = null;
    location.assign("logowanie.html");
  }, async captcha(purpose) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getSecurity();
      try {
        return await requestJSON("/api/captcha?purpose=" + encodeURIComponent(purpose), { headers: { "X-CSRF-Token": token.csrfToken } });
      } catch (cause) {
        if (cause.code === "csrf" && attempt === 0) {
          security = null;
          continue;
        }
        throw cause;
      }
    }
  } };
  window.Bank = { roles: { klient: "Klient", admin: "Administrator", obsluga: "Obsługa klienta", doradca: "Doradca kredytowy", makler: "Makler" }, refresh, data() {
    if (!snapshot) throw error("Dane konta nie są jeszcze gotowe.", "loading");
    return structuredClone(snapshot);
  }, quote(value, months) {
    const principal = Number(value), n = Number(months);
    if (!Number.isFinite(principal) || principal <= 0 || principal > 1e10 || Math.abs(principal * 100 - Math.round(principal * 100)) > 1e-4) throw Error("Podaj dodatnią kwotę z maksymalnie dwoma miejscami po przecinku.");
    if (!Number.isInteger(n) || n < 1 || n > 120) throw Error("Okres musi wynosić 1–120 miesięcy.");
    const rate = 0.08 / 12, exact = principal * rate / (1 - Math.pow(1 + rate, -n));
    const totalCents = Math.max(Math.round(principal * 100), Math.round(exact * n * 100));
    return { payment: Math.ceil(totalCents / n) / 100, total: totalCents / 100, rate: 8 };
  }, account(value) {
    const s = value.replace(/\s/g, "").toUpperCase();
    if (!/^PL\d{26}$/.test(s)) throw Error("Podaj polski numer rachunku: PL i 26 cyfr.");
    let remainder = 0;
    for (const digit of s.slice(4) + "2521" + s.slice(2, 4)) remainder = (remainder * 10 + Number(digit)) % 97;
    if (remainder !== 1) throw Error("Nieprawidłowa suma kontrolna rachunku.");
    return s;
  } };
  for (const method of ["applyCard", "setCard", "cancelLoan", "repayLoan", "transfer", "recipient", "removeRecipient", "loan", "decide", "handle", "toggle", "employee", "order", "handleOrder", "cancelOrder", "finishOrder"]) Bank[method] = (...args) => mutation(method, args);
  window.addEventListener("online", () => {
    security = null;
  });
  window.addEventListener("pagehide", () => {
    unloading = true;
    for (const controller of requests) controller.abort("navigation");
  });
  window.addEventListener("pageshow", (event) => {
    unloading = false;
    if (event.persisted) {
      const previous = current?.login;
      const main = previous && document.querySelector("main");
      if (main) main.hidden = true;
      security = null;
      revalidate().then(async (user) => {
        if (previous && user?.login !== previous) {
          snapshot = null;
          location.replace("logowanie.html");
          return;
        }
        if (snapshot) {
          await refresh();
          window.dispatchEvent(new Event("bank:page-refreshed"));
        }
        if (main) main.hidden = false;
      }).catch((cause) => {
        if (cause.status === 401) {
          location.replace("logowanie.html");
          return;
        }
        if (!main) return;
        document.getElementById("session-check-error")?.remove();
        const notice = document.createElement("div"), message = document.createElement("p"), retry = document.createElement("button");
        notice.id = "session-check-error";
        notice.setAttribute("role", "alert");
        notice.className = "connection-error";
        message.textContent = "Nie można zweryfikować sesji. Odśwież stronę, aby ponowić próbę.";
        retry.type = "button";
        retry.textContent = "Spróbuj ponownie";
        retry.onclick = () => location.reload();
        notice.append(message, retry);
        main.after(notice);
      });
    }
  });
})();
