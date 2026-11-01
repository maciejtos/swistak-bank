(() => {
  "use strict";
  const currencies = { PLN: { name: "Polski złoty", initial: 1, spread: 0 }, EUR: { name: "Euro", initial: 4.32, spread: 0.04 }, USD: { name: "Dolar amerykański", initial: 3.98, spread: 0.04 }, CZK: { name: "Korona czeska", initial: 0.1715, spread: 3e-3 } }, roundRate = (value) => Math.round(value * 1e4) / 1e4;
  function createRates() {
    return Object.fromEntries(Object.entries(currencies).map(([code, c]) => [code, { buy: c.initial, sell: roundRate(c.initial + c.spread) }]));
  }
  function nextRates(previous, random = Math.random) {
    return Object.fromEntries(Object.entries(currencies).map(([code, c]) => {
      if (code === "PLN") return [code, { buy: 1, sell: 1 }];
      const buy = roundRate(Math.max(c.initial * 0.8, Math.min(c.initial * 1.2, previous[code].buy * (1 + (random() - 0.5) * 6e-3))));
      return [code, { buy, sell: roundRate(buy + c.spread) }];
    }));
  }
  function direction(before, after) {
    return Math.sign(roundRate(after) - roundRate(before));
  }
  function convert(amount2, from2, to2, rates2) {
    if (!currencies[from2] || !currencies[to2]) throw Error("Wybierz obsługiwane waluty.");
    if (!Number.isFinite(amount2) || amount2 <= 0 || amount2 > 1e10) throw Error("Podaj dodatnią kwotę do 10 miliardów.");
    if (Math.abs(amount2 * 100 - Math.round(amount2 * 100)) > 1e-4) throw Error("Kwota może mieć najwyżej dwa miejsca po przecinku.");
    if (from2 === to2) throw Error("Wybierz dwie różne waluty.");
    const rate = rates2[from2].buy / rates2[to2].sell;
    return { value: amount2 * rate, rate };
  }
  if (typeof module < "u" && module.exports) {
    module.exports = { createRates, nextRates, direction, convert };
    return;
  }
  const form = document.getElementById("exchange-form");
  if (!form || !window.Auth?.biezacy()) return;
  const rows = document.getElementById("currency-rows"), from = form.elements.namedItem("from"), to = form.elements.namedItem("to"), amount = form.elements.namedItem("amount"), result = document.getElementById("wynik"), updated = document.getElementById("rates-updated"), number = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 4, maximumFractionDigits: 4 }), moneyFormats = Object.fromEntries(Object.keys(currencies).map((code) => [code, new Intl.NumberFormat("pl-PL", { style: "currency", currency: code })])), money = (code) => moneyFormats[code], conversionFormat = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 6 }), time = new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", second: "2-digit" }), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let rates = createRates(), timer = 0, hasQuote = false;
  rows.innerHTML = Object.entries(currencies).map(([code, c]) => `<tr><th scope="row"><strong>${code}</strong><span class="currency-name">${c.name}</span></th><td data-rate="${code}-buy"></td><td data-rate="${code}-sell"></td></tr>`).join("");
  const cells = new Map([...rows.querySelectorAll("[data-rate]")].map((cell) => [cell.dataset.rate, cell])), cellViews =  new Map();
  for (const [key, cell] of cells) {
    const value = document.createElement("span"), arrow = document.createElement("span"), label = document.createElement("span");
    arrow.className = "rate-direction", arrow.setAttribute("aria-hidden", "true"), label.className = "sr-only", cell.replaceChildren(value, arrow, label), cellViews.set(key, { value, arrow, label });
  }
  function paint(previous) {
    for (const code of Object.keys(currencies)) for (const kind of ["buy", "sell"]) {
      const cell = cells.get(code + "-" + kind), value = rates[code][kind], move = previous ? direction(previous[code][kind], value) : 0, className = "rate-cell " + (move > 0 ? "rate-up" : move < 0 ? "rate-down" : "rate-flat");
      cell.className !== className && (cell.className = className);
      const label = move > 0 ? "wzrost" : move < 0 ? "spadek" : "bez zmiany", view = cellViews.get(code + "-" + kind), formatted = number.format(value), symbol = move > 0 ? "▲" : move < 0 ? "▼" : "—";
      view.value.textContent !== formatted && (view.value.textContent = formatted), view.arrow.textContent !== symbol && (view.arrow.textContent = symbol), view.label.textContent !== label && (view.label.textContent = label), move && !reduced.matches && cell.animate && (cell.getAnimations?.().forEach((animation) => animation.cancel()), cell.animate([{ backgroundColor: move > 0 ? "#355c43" : "#644039" }, { backgroundColor: "transparent" }], { duration: 1e3, easing: "ease-out" }));
    }
    updated.textContent = "Aktualizacja: " + time.format( new Date()) + " · kursy symulowane";
  }
  function calculate() {
    try {
      const quote = convert(amount.valueAsNumber, from.value, to.value, rates);
      result.className = "success", result.replaceChildren();
      const label = document.createElement("span"), value = document.createElement("strong"), detail = document.createElement("span");
      return label.className = "exchange-result-label", label.textContent = "Otrzymasz w symulacji", value.textContent = money(to.value).format(quote.value), detail.textContent = money(from.value).format(amount.valueAsNumber) + " · kurs przeliczenia: " + conversionFormat.format(quote.rate), result.append(label, value, detail), true;
    } catch (error) {
      return result.className = "error", result.textContent = error.message, false;
    }
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault(), hasQuote = calculate();
  }), form.addEventListener("input", () => {
    hasQuote && calculate();
  }), form.addEventListener("change", () => {
    hasQuote && calculate();
  }), document.getElementById("swap-currencies").addEventListener("click", () => {
    const value = from.value;
    from.value = to.value, to.value = value, hasQuote && calculate();
  });
  function refresh() {
    const previous = rates;
    rates = nextRates(rates), paint(previous), hasQuote && calculate();
  }
  function schedule() {
    clearInterval(timer), timer = 0, document.hidden || (timer = setInterval(refresh, 5e3));
  }
  document.addEventListener("visibilitychange", schedule), window.addEventListener("pagehide", () => clearInterval(timer)), window.addEventListener("pageshow", schedule), paint(), schedule();
})();
