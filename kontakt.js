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
    status.className = "success", status.textContent = "Wiadomość jest poprawnie wypełniona. Formularz sprawdza treść, ale nie wysyła wiadomości.";
  }), form.addEventListener("input", (event) => {
    event.target.setCustomValidity?.(""), status.textContent = "", status.className = "";
  });
})();
