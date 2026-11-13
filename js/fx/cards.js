/*
 * Cards de projeto: tilt 3D seguindo o mouse, camadas em parallax (imagem e
 * conteúdo andam em sentidos opostos) e brilho que acompanha o ponteiro.
 * O JS só escreve variáveis CSS; o CSS aplica (e só com mouse).
 */
export function initCards(config) {
  const cfg = config.cards;
  document.querySelectorAll("[data-tilt]").forEach((card) => {
    const featured = card.classList.contains("project-card--featured");
    const maxDeg = featured ? cfg.featuredTilt : cfg.maxTilt;
    card.style.setProperty("--parallax", `${featured ? cfg.parallax * 0.6 : cfg.parallax}px`);
    card.style.setProperty("--glare-opacity", String(cfg.glare));
    let rect = null;
    let frame = 0;

    const reset = () => {
      window.cancelAnimationFrame(frame);
      rect = null;
      card.classList.remove("is-tilting");
      ["--tilt-x", "--tilt-y"].forEach((name) => card.style.setProperty(name, "0deg"));
      ["--px", "--py"].forEach((name) => card.style.setProperty(name, "0"));
    };

    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      rect = card.getBoundingClientRect();
      card.classList.add("is-tilting");
    });

    card.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      if (!rect) rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        card.style.setProperty("--tilt-x", `${((0.5 - y) * maxDeg * 2).toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${((x - 0.5) * maxDeg * 2).toFixed(2)}deg`);
        card.style.setProperty("--px", (x - 0.5).toFixed(3));
        card.style.setProperty("--py", (y - 0.5).toFixed(3));
        card.style.setProperty("--glare-x", `${(x * 100).toFixed(1)}%`);
        card.style.setProperty("--glare-y", `${(y * 100).toFixed(1)}%`);
      });
    });

    card.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", () => { rect = null; }, { passive: true });
  });
}
