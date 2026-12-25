/*
 * Entrada dos efeitos (módulo). Roda depois do script.js, que já montou as
 * seções a partir do data.js. Tudo aqui é aprimoramento: se uma parte falhar
 * (CDN fora do ar, navegador sem WebGL...), o site continua inteiro.
 *
 * GSAP, ScrollTrigger e Lenis vêm do import map do index.html (CDN).
 * O three.js é carregado só dentro do worker da cena (js/fx/scene-worker.js).
 * Intensidades: js/fx-config.js.
 */
import config from "../fx-config.js";
import { detectTier, canRunScene, forcedTier } from "./tier.js";
import { splitHeading } from "./split.js";
import { initCards } from "./cards.js";
import { initCursor, initMagnetic } from "./cursor.js";
import { initSkillsSphere } from "./skills-sphere.js";
import { initCssAnimations, buildCssHeroIntro } from "./css-anim.js";

const root = document.documentElement;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const { tier, finePointer } = detectTier(config);
root.dataset.fxTier = tier;
if (!root.dataset.fx) root.dataset.fx = "static";

function safe(name, task) {
  try {
    return task();
  } catch (error) {
    console.warn(`[fx] "${name}" desativado:`, error && error.message);
    return undefined;
  }
}

/* Preloader ------------------------------------------------------------ */

const preloaderShown = root.classList.contains("preloader-on") && !root.classList.contains("is-loaded");
let hidePreloader = () => {};
const preloaderDone = new Promise((resolve) => {
  if (!root.classList.contains("preloader-on")) {
    resolve(false);
    return;
  }
  const finish = () => {
    root.classList.add("is-loaded");
    try {
      sessionStorage.setItem("fx-preloaded", "1");
    } catch (error) {
      // sem storage: o preloader aparece de novo na próxima visita
    }
    resolve(true);
  };
  hidePreloader = finish;
  // O index.html já garante o teto (maxMs) mesmo se este módulo não carregar.
  new MutationObserver(() => {
    if (root.classList.contains("is-loaded")) resolve(true);
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
});

function whenPageReady() {
  const elapsed = performance.now();
  const minWait = new Promise((resolve) => setTimeout(resolve, Math.max(config.preloader.minMs - elapsed, 0)));
  const photo = document.querySelector("[data-profile-photo]");
  const photoReady = photo && photo.decode ? photo.decode().catch(() => {}) : Promise.resolve();
  const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  return Promise.all([minWait, photoReady, fontsReady]);
}

/* Bibliotecas (CDN) ----------------------------------------------------- */

async function loadLibraries() {
  try {
    const [gsapModule, triggerModule, lenisModule] = await Promise.all([
      import("gsap"),
      import("gsap/ScrollTrigger"),
      import("lenis")
    ]);
    const gsap = gsapModule.gsap || gsapModule.default;
    const ScrollTrigger = triggerModule.ScrollTrigger || triggerModule.default;
    gsap.registerPlugin(ScrollTrigger);
    return { gsap, ScrollTrigger, Lenis: lenisModule.default };
  } catch (error) {
    console.warn("[fx] GSAP/Lenis indisponíveis; animações de scroll desligadas.", error && error.message);
    return null;
  }
}

/* Scroll suave (Lenis) -------------------------------------------------- */

function initSmoothScroll({ gsap, ScrollTrigger, Lenis }) {
  // No toque o scroll nativo já é suave e é o que a pessoa espera.
  if (!config.scroll.smooth || !finePointer) return null;
  const lenis = new Lenis({ lerp: config.scroll.lerp, wheelMultiplier: config.scroll.wheelMultiplier });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Menu/modal abertos: trava também o scroll suave.
  document.addEventListener("fx:scrolllock", (event) => {
    if (event.detail && event.detail.locked) lenis.stop();
    else lenis.start();
  });

  // Âncoras internas: rolagem suave + foco no destino (teclado/leitor de tela).
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
    const id = link.getAttribute("href").slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    // O Lenis já respeita o scroll-margin-top das seções (altura do header).
    lenis.scrollTo(target, {
      onComplete: () => {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    });
    history.pushState(null, "", `#${id}`);
  });

  window.fx = Object.assign(window.fx || {}, {
    scrollTo: (value) => lenis.scrollTo(value)
  });
  return lenis;
}

/* Animações ------------------------------------------------------------- */

function animateTitles(gsap) {
  const cfg = config.titles;
  document.querySelectorAll(".section-title").forEach((title) => {
    const chars = splitHeading(title);
    if (!chars.length) return;
    gsap.from(chars, {
      rotateX: cfg.rotateX,
      yPercent: 45,
      opacity: 0,
      transformPerspective: 600,
      transformOrigin: "50% 100% -12px",
      duration: cfg.duration,
      stagger: cfg.stagger,
      ease: cfg.ease,
      scrollTrigger: { trigger: title, start: cfg.start, once: true }
    });
  });
}

function animateDepth(gsap) {
  const cfg = config.depth;
  document.querySelectorAll(".experience-item, .timeline__item").forEach((item) => {
    // Sai do .reveal do CSS: aqui quem anima é o GSAP.
    item.classList.remove("reveal", "is-visible");
    gsap.from(item, {
      z: cfg.z,
      rotateX: cfg.rotateX,
      opacity: 0,
      transformPerspective: 1100,
      transformOrigin: "50% 0%",
      duration: cfg.duration,
      ease: cfg.ease,
      clearProps: "transform",
      scrollTrigger: { trigger: item, start: cfg.start, once: true }
    });
  });
}

function buildHeroIntro(gsap) {
  const cfg = config.heroIntro;
  const name = document.querySelector(".hero__name");
  const chars = splitHeading(name);
  const rest = document.querySelectorAll(".hero__role, .hero__summary, .hero__actions, .social-links li, .hero__photo, .hero__status");
  const tl = gsap.timeline({ paused: true });
  if (chars.length) {
    tl.from(chars, {
      rotateX: config.titles.rotateX,
      yPercent: 60,
      opacity: 0,
      transformPerspective: 700,
      transformOrigin: "50% 100% -16px",
      duration: cfg.duration,
      stagger: cfg.stagger,
      ease: config.titles.ease
    });
  }
  tl.from(rest, { y: 28, opacity: 0, duration: cfg.duration * 0.8, stagger: 0.06, ease: "power3.out", clearProps: "transform,opacity" }, 0.15);
  return tl;
}

/* Inicialização ------------------------------------------------------- */

async function init() {
  // A esfera funciona até com reduced-motion (fica parada, mas arrastável).
  safe("esfera de tecnologias", () => initSkillsSphere(config, { reduce }));

  if (reduce) {
    hidePreloader();
    return;
  }

  safe("cards", () => {
    if (finePointer) initCards(config);
  });

  // Intro do hero só quando o preloader ainda cobre a tela (sem "piscar").
  const canIntro = () => preloaderShown && !root.classList.contains("is-loaded");
  let playIntro = null;
  let libs = null;

  if (tier === "high") {
    // Desktop: GSAP + ScrollTrigger + Lenis (CDN), cursor e botões magnéticos.
    root.classList.add("fx-gsap");
    libs = await loadLibraries();
    if (libs) {
      const { gsap } = libs;
      safe("scroll suave", () => initSmoothScroll(libs));
      safe("títulos", () => animateTitles(gsap));
      safe("profundidade", () => animateDepth(gsap));
      if (finePointer) {
        safe("cursor", () => initCursor(config, gsap));
        safe("botões magnéticos", () => initMagnetic(config, gsap));
      }
      if (canIntro()) {
        const timeline = safe("intro do hero", () => buildHeroIntro(gsap));
        if (timeline) playIntro = () => timeline.play();
      }
    }
  } else {
    // Versão leve: mesmas entradas em CSS, sem baixar nem avaliar o GSAP.
    root.classList.add("fx-css");
    safe("animações (CSS)", () => initCssAnimations(config));
    if (canIntro()) playIntro = safe("intro do hero (CSS)", () => buildCssHeroIntro());
  }

  whenPageReady().then(hidePreloader);
  preloaderDone.then(() => {
    if (playIntro) playIntro();
    if (libs) libs.ScrollTrigger.refresh();
  });

  // Cena WebGL: depois do load, quando o navegador fica ocioso.
  if (!canRunScene() || forcedTier() === "static") return;
  const start = () =>
    import("./scene.js?v=2")
      .then(({ startScene }) => startScene({ config, tier }))
      .catch((error) => {
        root.dataset.fx = "static";
        console.warn("[fx] Cena WebGL desativada; usando a versão estática.", error && error.message);
      });
  const idle = (callback) =>
    "requestIdleCallback" in window ? window.requestIdleCallback(callback, { timeout: 2000 }) : setTimeout(callback, 600);
  if (document.readyState === "complete") idle(start);
  else window.addEventListener("load", () => idle(start), { once: true });
}

init();
