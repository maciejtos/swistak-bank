(() => {
  "use strict";
  if (!document.querySelector("main")) return;
  let footer = document.querySelector("body > footer");
  footer || (footer = document.createElement("footer"), document.body.append(footer)), footer.className = "site-footer";
  const presentation = document.body.classList.contains("landing-view");
  footer.innerHTML = `<div class="footer-grid"><div class="footer-brand"><a href="index.html" class="footer-logo"><span aria-hidden="true">ś</span> Świstak Bank</a><p>Bankowość internetowa.</p><small>Konto, karty i oszczędzanie.</small></div><div><h2>Kontakt</h2><p>Infolinia: <span>+48 433 730 730</span></p><p><a href="mailto:kontakt@swistakbank.pl">kontakt@swistakbank.pl</a></p><p>Pon.–pt. 8:00–18:00</p><a href="kontakt.html">Napisz do nas →</a></div><div><h2>Siedziba banku</h2><address>ul. Lipowa 60<br>Postęp</address><p>Centrala Świstak Banku</p></div></div><div class="footer-bottom"><span>© ${( new Date()).getFullYear()} Świstak Bank</span><span>${presentation ? "Świstak Bank. Po Twojej stronie." : "Dane konta zapisujemy lokalnie w tej przeglądarce."}</span><a href="kontakt.html">Kontakt</a></div>`;
  let signedIn = false;
  try {
    signedIn = !!window.Auth?.biezacy();
  } catch {
  }
  const home = signedIn ? "panel.html" : "index.html";
  for (const logo of document.querySelectorAll(".brand-link,.footer-logo")) logo.href = home, logo.setAttribute("aria-label", signedIn ? "Świstak Bank — moje konto" : "Świstak Bank — strona główna");
  for (const link of document.querySelectorAll("[data-session-link]")) link.href = signedIn ? "panel.html" : "logowanie.html", link.textContent = signedIn ? "Moje konto ↗" : "Zaloguj się ↗";
  if (signedIn) {
    for (const link of document.querySelectorAll("[data-open-account]")) link.href = "panel.html", link.textContent = "Przejdź do konta";
    for (const link of document.querySelectorAll("[data-member-href]")) link.href = link.dataset.memberHref;
  }
})();
