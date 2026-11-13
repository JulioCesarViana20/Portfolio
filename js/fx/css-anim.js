/*
 * Versão leve das animações (celular e aparelhos fracos): as mesmas entradas
 * da versão com GSAP — títulos letra a letra em 3D, itens vindo do fundo e a
 * intro do hero — feitas com CSS + IntersectionObserver, sem baixar nem
 * avaliar GSAP/ScrollTrigger. As intensidades vêm do mesmo js/fx-config.js.
 */
import { splitHeading } from "./split.js";

function setVars(config) {
  const style = document.documentElement.style;
  style.setProperty("--fx-title-rotate", `${config.titles.rotateX}deg`);
  style.setProperty("--fx-title-duration", `${config.titles.duration}s`);
  style.setProperty("--fx-title-stagger", `${config.titles.stagger}s`);
  style.setProperty("--fx-depth-z", `${config.depth.z}px`);
  style.setProperty("--fx-depth-rotate", `${config.depth.rotateX}deg`);
  style.setProperty("--fx-depth-duration", `${config.depth.duration}s`);
  style.setProperty("--fx-intro-duration", `${config.heroIntro.duration}s`);
}

function indexChars(chars) {
  chars.forEach((char, index) => char.style.setProperty("--i", String(index)));
}

function observeOnce(elements, onEnter) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        onEnter(entry.target);
        observer.unobserve(entry.target);
      });
    },
    // Equivale ao start "top 85%"/"top 90%" do ScrollTrigger.
    { rootMargin: "0px 0px -12% 0px", threshold: 0 }
  );
  elements.forEach((element) => observer.observe(element));
}

export function initCssAnimations(config) {
  setVars(config);

  const titles = Array.from(document.querySelectorAll(".section-title"));
  titles.forEach((title) => indexChars(splitHeading(title)));
  observeOnce(titles, (title) => title.classList.add("is-in"));

  const depthItems = Array.from(document.querySelectorAll(".experience-item, .timeline__item"));
  depthItems.forEach((item) => {
    item.classList.remove("reveal", "is-visible");
    item.classList.add("depth-item");
  });
  observeOnce(depthItems, (item) => item.classList.add("is-in"));
}

// Intro do hero: prepara agora (com o preloader cobrindo a tela) e devolve
// uma função que toca a animação quando o preloader sai.
export function buildCssHeroIntro() {
  const name = document.querySelector(".hero__name");
  indexChars(splitHeading(name));
  const rest = Array.from(document.querySelectorAll(".hero__role, .hero__summary, .hero__actions, .social-links li, .hero__photo, .hero__status"));
  rest.forEach((element, index) => {
    element.classList.add("intro-item");
    element.style.setProperty("--i", String(index));
  });
  return () => {
    if (name) name.classList.add("is-in");
    rest.forEach((element) => element.classList.add("is-in"));
  };
}
