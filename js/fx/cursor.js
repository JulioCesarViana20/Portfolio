/*
 * Cursor personalizado (ponto + anel) e botões magnéticos.
 * Só com mouse e sem prefers-reduced-motion; o cursor nativo só some depois
 * que o personalizado está funcionando.
 */
const INTERACTIVE = "a, button, [data-tilt], .skills-sphere, label, summary";

export function initCursor(config, gsap) {
  const cfg = config.cursor;
  if (!cfg.enabled || !gsap) return;

  const dot = document.createElement("div");
  const ring = document.createElement("div");
  dot.className = "cursor-dot";
  ring.className = "cursor-ring";
  [dot, ring].forEach((el) => {
    el.setAttribute("aria-hidden", "true");
    document.body.append(el);
  });

  const dotX = gsap.quickTo(dot, "x", { duration: cfg.dotDuration, ease: "power3.out" });
  const dotY = gsap.quickTo(dot, "y", { duration: cfg.dotDuration, ease: "power3.out" });
  const ringX = gsap.quickTo(ring, "x", { duration: cfg.ringDuration, ease: "power3.out" });
  const ringY = gsap.quickTo(ring, "y", { duration: cfg.ringDuration, ease: "power3.out" });
  let visible = false;

  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      if (!visible) {
        visible = true;
        gsap.set([dot, ring], { x: event.clientX, y: event.clientY });
        document.documentElement.classList.add("has-cursor");
        dot.classList.add("is-visible");
        ring.classList.add("is-visible");
      }
      dotX(event.clientX);
      dotY(event.clientY);
      ringX(event.clientX);
      ringY(event.clientY);
    },
    { passive: true }
  );

  document.addEventListener("pointerover", (event) => {
    const hit = event.target.closest(INTERACTIVE);
    gsap.to(ring, { scale: hit ? cfg.hoverScale : 1, duration: 0.3, ease: "power3.out" });
    ring.classList.toggle("is-hover", Boolean(hit));
  });
  document.addEventListener("pointerdown", () => gsap.to(ring, { scale: 0.8, duration: 0.15 }));
  document.addEventListener("pointerup", () => gsap.to(ring, { scale: ring.classList.contains("is-hover") ? cfg.hoverScale : 1, duration: 0.3 }));
  document.documentElement.addEventListener("pointerleave", () => {
    dot.classList.remove("is-visible");
    ring.classList.remove("is-visible");
  });
  document.documentElement.addEventListener("pointerenter", () => {
    if (!visible) return;
    dot.classList.add("is-visible");
    ring.classList.add("is-visible");
  });
}

export function initMagnetic(config, gsap) {
  const cfg = config.magnetic;
  if (!cfg.enabled || !gsap) return;
  document.documentElement.classList.add("has-magnetic");
  const targets = document.querySelectorAll(".btn, .brand, .social-links .icon-button, .theme-toggle, .menu-toggle");
  targets.forEach((el) => {
    const toX = gsap.quickTo(el, "x", { duration: cfg.duration, ease: "power3.out" });
    const toY = gsap.quickTo(el, "y", { duration: cfg.duration, ease: "power3.out" });
    el.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect();
      toX((event.clientX - (rect.left + rect.width / 2)) * cfg.strength);
      toY((event.clientY - (rect.top + rect.height / 2)) * cfg.strength);
    });
    el.addEventListener("pointerleave", () => {
      gsap.to(el, { x: 0, y: 0, duration: cfg.duration * 1.6, ease: "elastic.out(1, 0.45)" });
    });
  });
}
