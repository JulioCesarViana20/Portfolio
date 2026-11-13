/*
 * Ponte da cena WebGL (thread principal). Cria o canvas fixo atrás do site,
 * transfere para um OffscreenCanvas e entrega o desenho ao worker
 * (js/fx/scene-worker.js). Daqui só saem medidas, scroll, seção atual,
 * mouse, tema e rodar/pausar.
 */
import { currentTheme } from "./tier.js";

export function startScene({ config, tier }) {
  return new Promise((resolve, reject) => {
    const root = document.documentElement;
    const sections = Array.from(document.querySelectorAll("main section[id]"));
    const photo = document.querySelector(".hero__photo");
    const hero = document.getElementById("hero");
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

    const canvas = document.createElement("canvas");
    canvas.className = "fx-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);

    let worker;
    let offscreen;
    try {
      offscreen = canvas.transferControlToOffscreen();
      worker = new Worker(new URL("./scene-worker.js", import.meta.url), { type: "module" });
    } catch (error) {
      canvas.remove();
      reject(error);
      return;
    }

    let stopped = false;
    let frame = 0;
    let scrollDirty = true;
    let pointer = null;

    const pixelRatio = () => Math.min(window.devicePixelRatio || 1, config.render.maxPixelRatio[tier]);

    function sectionAtCenter() {
      const line = window.innerHeight * 0.5;
      let current = sections[0] ? sections[0].id : "hero";
      for (const section of sections) {
        if (section.offsetParent === null) continue;
        if (section.getBoundingClientRect().top <= line) current = section.id;
      }
      return current;
    }

    function measure() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const scroll = max > 0 ? Math.min(Math.max(window.scrollY / max, 0), 1) : 0;
      let heroInfo = null;
      if (photo && hero) {
        const box = photo.getBoundingClientRect();
        const heroBox = hero.getBoundingClientRect();
        heroInfo = {
          cx: box.left + box.width / 2,
          cy: box.top + box.height / 2,
          size: Math.max(box.width, box.height),
          visible: Math.min(Math.max(heroBox.bottom / Math.max(heroBox.height, 1), 0), 1)
        };
      }
      return { scroll, section: sectionAtCenter(), hero: heroInfo };
    }

    function flush() {
      frame = 0;
      if (scrollDirty) {
        scrollDirty = false;
        worker.postMessage(Object.assign({ type: "scroll" }, measure()));
      }
      if (pointer) {
        worker.postMessage({ type: "pointer", x: pointer.x, y: pointer.y });
        pointer = null;
      }
    }

    function schedule() {
      if (!frame && !stopped) frame = window.requestAnimationFrame(flush);
    }

    function onScroll() {
      scrollDirty = true;
      schedule();
    }

    function onPointerMove(event) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      pointer = { x: event.clientX / window.innerWidth - 0.5, y: event.clientY / window.innerHeight - 0.5 };
      schedule();
    }

    function onResize() {
      worker.postMessage({ type: "resize", width: window.innerWidth, height: window.innerHeight });
      onScroll();
    }

    function onTheme() {
      worker.postMessage({ type: "theme", theme: currentTheme() });
    }

    // Canvas fixo cobre a tela toda: só pausa com a aba oculta.
    function onVisibility() {
      worker.postMessage({ type: "run", value: !document.hidden });
    }

    function stop() {
      if (stopped) return;
      stopped = true;
      window.cancelAnimationFrame(frame);
      worker.terminate();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("themechange", onTheme);
      systemDark.removeEventListener("change", onTheme);
      canvas.remove();
      root.dataset.fx = "static";
    }

    worker.addEventListener("message", ({ data }) => {
      if (data.type === "ready") {
        canvas.classList.add("is-ready");
        root.dataset.fx = "webgl";
        resolve({ stop, bloom: data.bloom });
      } else if (data.type === "fps") {
        root.dataset.fxFps = String(data.value);
      } else if (data.type === "error") {
        stop();
        reject(new Error(data.message));
      }
    });
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      stop();
      reject(new Error("worker-error"));
    });

    worker.postMessage(
      Object.assign(
        {
          type: "init",
          canvas: offscreen,
          tier,
          theme: currentTheme(),
          width: window.innerWidth,
          height: window.innerHeight,
          pixelRatio: pixelRatio(),
          running: !document.hidden
        },
        measure()
      ),
      [offscreen]
    );

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("themechange", onTheme);
    systemDark.addEventListener("change", onTheme);
  });
}
