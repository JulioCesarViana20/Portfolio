/*
 * Tema claro/escuro. O tema salvo já é aplicado por um script inline no <head>
 * (antes do primeiro paint); aqui ficam o botão e a sincronização.
 * Sem tema salvo, o CSS segue prefers-color-scheme.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "portfolio-theme";
  const THEME_COLORS = { light: "#f5f6fb", dark: "#070a18" };
  const root = document.documentElement;
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function storedTheme() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function currentTheme() {
    return root.getAttribute("data-theme") || (systemDark.matches ? "dark" : "light");
  }

  function sync(theme, explicit) {
    const toggle = document.querySelector("[data-theme-toggle]");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(theme === "dark"));
    }
    if (explicit) {
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute("content", THEME_COLORS[theme]);
      });
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
  }

  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // Sem storage (modo privado/bloqueado): o tema vale só para esta visita.
    }
    sync(theme, true);
  }

  function init() {
    sync(currentTheme(), Boolean(storedTheme()));

    const toggle = document.querySelector("[data-theme-toggle]");
    if (toggle) {
      toggle.addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));
    }

    systemDark.addEventListener("change", () => {
      if (!root.hasAttribute("data-theme")) {
        sync(currentTheme(), false);
      }
    });
  }

  init();
})();
