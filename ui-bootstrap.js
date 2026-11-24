(() => {
  function apply(p) {
    const mode = p?.mode === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = mode;
    document.documentElement.dataset.accent = "forest";
    window.SwistakAppearance = { mode, accent: "forest" };
  }
  try {
    apply(JSON.parse(localStorage.getItem("swistak-ui-boot") || "null"));
  } catch {
    apply(null);
  }
  const pending = /* @__PURE__ */ new Set();
  window.addEventListener("bank:network", (e) => {
    if (e.detail.phase === "start") pending.add(e.detail.id);
    else pending.delete(e.detail.id);
    document.documentElement.dataset.networkBusy = String(pending.size > 0);
  });
  window.applySwistakAppearance = apply;
})();
