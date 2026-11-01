(() => {
  "use strict";
  const form = document.getElementById("contact-form"), status = document.getElementById("contact-status");
  form.addEventListener("submit", (event) => {
    if (event.preventDefault(), !form.reportValidity()) return;
    const empty = [form.elements.namedItem("name"), form.elements.namedItem("message")].find((field) => !field.value.trim());
    if (empty) {
      empty.setCustomValidity("Wpisz treść, nie same spacje."), empty.reportValidity();
      return;
    }
    status.className = "success", status.textContent = "Wiadomość jest gotowa. Formularz działa demonstracyjnie — wiadomość nie została wysłana.", document.dispatchEvent(new CustomEvent("swistak:result", { detail: { text: "Wiadomość do banku gotowa. To demonstracja.", error: false } }));
  }), form.addEventListener("input", (event) => {
    event.target.setCustomValidity?.(""), status.textContent = "", status.className = "";
  });
})();
