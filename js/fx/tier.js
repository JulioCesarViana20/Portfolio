/*
 * Decide a versão dos efeitos:
 *   "high": desktop com mouse e máquina boa;
 *   "low":  toque, tela pequena ou aparelho fraco (menos partículas, sem bloom).
 * E se a cena WebGL pode rodar (worker + OffscreenCanvas + WebGL).
 */
// Para testar: ?fx=high | ?fx=low | ?fx=static na URL força a versão.
export function forcedTier() {
  const value = new URLSearchParams(window.location.search).get("fx");
  return value === "high" || value === "low" || value === "static" ? value : null;
}

export function detectTier(config) {
  const forced = forcedTier();
  const finePointerForced = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (forced === "high" || forced === "low") return { tier: forced, weak: false, finePointer: finePointerForced };
  const nav = window.navigator;
  const connection = nav.connection || {};
  const weak =
    (typeof nav.deviceMemory === "number" && nav.deviceMemory < config.device.maxMemoryGB) ||
    (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency < config.device.minCores) ||
    connection.saveData === true ||
    /(^|-)2g$/.test(connection.effectiveType || "");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const small = window.innerWidth < config.device.smallScreen;
  return { tier: weak || !finePointer || small ? "low" : "high", weak, finePointer };
}

export function canRunScene() {
  return (
    "WebGLRenderingContext" in window &&
    typeof Worker !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined" &&
    "transferControlToOffscreen" in HTMLCanvasElement.prototype
  );
}

export function currentTheme() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
