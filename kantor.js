(async () => {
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
  try {
    await window.Auth?.ready;
  } catch {
    return;
  }
  const form = document.getElementById("exchange-form");
  if (!form || !window.Auth?.biezacy()) return;
  const rows = document.getElementById("currency-rows"), from = form.elements.namedItem("from"), to = form.elements.namedItem("to"), amount = form.elements.namedItem("amount"), result = document.getElementById("wynik"), updated = document.getElementById("rates-updated"), number = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 4, maximumFractionDigits: 4 }), moneyFormats = Object.fromEntries(Object.keys(currencies).map((code) => [code, new Intl.NumberFormat("pl-PL", { style: "currency", currency: code })])), money = (code) => moneyFormats[code], conversionFormat = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 6 }), time = new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", second: "2-digit" }), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let rates = createRates(), timer = 0, hasQuote = false, lastQuote = "";
  const quoteLabel = document.createElement("span"), quoteValue = document.createElement("strong"), quoteDetail = document.createElement("span");
  quoteLabel.className = "exchange-result-label";
  quoteLabel.textContent = "Otrzymasz według tego kursu";
  const pulses = /* @__PURE__ */ new Map();
  rows.innerHTML = Object.entries(currencies).map(([code, c]) => `<tr><th scope="row"><strong>${code}</strong><span class="currency-name">${c.name}</span></th><td data-rate="${code}-buy"></td><td data-rate="${code}-sell"></td></tr>`).join("");
  const cells = new Map([...rows.querySelectorAll("[data-rate]")].map((cell) => [cell.dataset.rate, cell])), cellViews = /* @__PURE__ */ new Map();
  for (const [key, cell] of cells) {
    const value = document.createElement("span"), arrow = document.createElement("span"), label = document.createElement("span");
    arrow.className = "rate-direction", arrow.setAttribute("aria-hidden", "true"), label.className = "sr-only", cell.replaceChildren(value, arrow, label), cellViews.set(key, { value, arrow, label });
  }
  function paint(previous) {
    for (const code of Object.keys(currencies)) for (const kind of ["buy", "sell"]) {
      const cell = cells.get(code + "-" + kind), value = rates[code][kind], move = previous ? direction(previous[code][kind], value) : 0, className = "rate-cell " + (move > 0 ? "rate-up" : move < 0 ? "rate-down" : "rate-flat");
      cell.className !== className && (cell.className = className);
      const label = move > 0 ? "wzrost" : move < 0 ? "spadek" : "bez zmiany", view = cellViews.get(code + "-" + kind), formatted = number.format(value), symbol = move > 0 ? "▲" : move < 0 ? "▼" : "-";
      const changed = view.value.textContent !== formatted;
      if (changed) view.value.textContent = formatted;
      if (view.arrow.textContent !== symbol) view.arrow.textContent = symbol;
      if (view.label.textContent !== label) view.label.textContent = label;
      if (changed && move && !document.hidden && !reduced.matches && cell.animate) {
        pulses.get(cell)?.cancel();
        const animation = cell.animate([{ backgroundColor: move > 0 ? "#dceadd" : "#f2dfd7" }, { backgroundColor: "transparent" }], { duration: 450, easing: "ease-out" });
        pulses.set(cell, animation);
        animation.onfinish = () => {
          if (pulses.get(cell) === animation) pulses.delete(cell);
        };
      }
    }
    updated.textContent = "Aktualizacja: " + time.format(/* @__PURE__ */ new Date()) + " · aktualizacja notowań";
  }
  function calculate() {
    try {
      const signature = [amount.value, from.value, to.value, rates[from.value]?.buy, rates[to.value]?.sell].join("|");
      if (signature === lastQuote) return true;
      const quote = convert(amount.valueAsNumber, from.value, to.value, rates);
      lastQuote = signature;
      result.className = "success";
      if (quoteValue.parentNode !== result) result.replaceChildren(quoteLabel, quoteValue, quoteDetail);
      const value = money(to.value).format(quote.value), detail = money(from.value).format(amount.valueAsNumber) + " · kurs: " + conversionFormat.format(quote.rate);
      if (quoteValue.textContent !== value) quoteValue.textContent = value;
      if (quoteDetail.textContent !== detail) quoteDetail.textContent = detail;
      amount.removeAttribute("aria-invalid");
      from.removeAttribute("aria-invalid");
      to.removeAttribute("aria-invalid");
      return true;
    } catch (error) {
      lastQuote = "";
      const sameCurrency = from.value === to.value;
      if (sameCurrency) {
        amount.removeAttribute("aria-invalid");
        from.setAttribute("aria-invalid", "true");
        to.setAttribute("aria-invalid", "true");
      } else {
        amount.setAttribute("aria-invalid", "true");
        from.removeAttribute("aria-invalid");
        to.removeAttribute("aria-invalid");
      }
      if (result.className !== "error" || result.textContent !== error.message) {
        result.className = "error";
        result.textContent = error.message;
      }
      return false;
    }
  }
  function updateQuote() {
    if (!hasQuote) return;
    if (amount.value === "") {
      lastQuote = "";
      amount.removeAttribute("aria-invalid");
      from.removeAttribute("aria-invalid");
      to.removeAttribute("aria-invalid");
      result.className = "";
      result.textContent = "Wpisz kwotę, aby przeliczyć walutę.";
      return;
    }
    calculate();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault(), hasQuote = true, calculate();
  }), form.addEventListener("input", () => {
    updateQuote();
  }), form.addEventListener("change", () => {
    updateQuote();
  }), document.getElementById("swap-currencies").addEventListener("click", () => {
    const value = from.value;
    from.value = to.value, to.value = value, updateQuote();
  });
  function refresh() {
    if (document.hidden) return;
    const previous = rates;
    rates = nextRates(rates), paint(previous);
    updateQuote();
  }
  function schedule() {
    clearInterval(timer), timer = 0, document.hidden || (timer = setInterval(refresh, 5e3));
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    for (const animation of pulses.values()) animation.cancel();
    pulses.clear();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else schedule();
  });
  reduced.addEventListener?.("change", () => {
    if (reduced.matches) {
      for (const animation of pulses.values()) animation.cancel();
      pulses.clear();
    }
  });
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", schedule);
  paint();
  schedule();
})();
