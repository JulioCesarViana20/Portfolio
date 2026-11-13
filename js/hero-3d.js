/*
 * Ponte da cena 3D do hero (thread principal). Não carrega o three.js: cria o
 * canvas, transfere o controle para um OffscreenCanvas e entrega o desenho a
 * um Web Worker (js/hero-3d-worker.js). Assim a avaliação da biblioteca, a
 * criação do contexto WebGL, a compilação dos shaders e o render não disputam
 * a thread principal com a página.
 *
 * Daqui só saem medidas, mouse, progresso do scroll, cores do tema e o sinal
 * de rodar/pausar (fora da tela ou com a aba oculta).
 *
 * Carregado pelo script.js com import() dinâmico depois do load.
 */

const MAX_PIXEL_RATIO = 2;

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    primary: styles.getPropertyValue("--primary").trim(),
    accent: styles.getPropertyValue("--accent").trim(),
    dark: styles.getPropertyValue("color-scheme").trim() === "dark"
  };
}

export function startHeroScene(container) {
  return new Promise((resolve, reject) => {
    if (typeof Worker === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) {
      container.dataset.fallback = "no-offscreen-canvas";
      reject(new Error("OffscreenCanvas indisponível"));
      return;
    }

    const hero = container.closest(".hero") || container.parentElement;
    const photo = hero.querySelector(".hero__photo");
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const canvas = document.createElement("canvas");
    container.append(canvas);

    let worker;
    let offscreen;
    try {
      offscreen = canvas.transferControlToOffscreen();
      worker = new Worker(new URL("hero-3d-worker.js", import.meta.url), { type: "module" });
    } catch (error) {
      canvas.remove();
      container.dataset.fallback = "no-offscreen-canvas";
      reject(error);
      return;
    }

    let stopped = false;
    let inView = true;
    let frame = 0;
    const pending = { pointer: null, scroll: false };

    function measure() {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      const box = container.getBoundingClientRect();
      const target = photo ? photo.getBoundingClientRect() : null;
      return {
        width,
        height,
        photo: target
          ? {
              cx: target.left + target.width / 2 - box.left,
              cy: target.top + target.height / 2 - box.top,
              size: Math.max(target.width, target.height)
            }
          : null
      };
    }

    function scrollProgress() {
      const rect = hero.getBoundingClientRect();
      return Math.min(Math.max(-rect.top / Math.max(rect.height, 1), 0), 1);
    }

    function shouldRun() {
      return inView && !document.hidden;
    }

    // Mouse e scroll: no máximo uma mensagem de cada por frame.
    function flush() {
      frame = 0;
      if (pending.pointer) {
        worker.postMessage({ type: "pointer", x: pending.pointer.x, y: pending.pointer.y });
        pending.pointer = null;
      }
      if (pending.scroll) {
        worker.postMessage({ type: "scroll", progress: scrollProgress() });
        pending.scroll = false;
      }
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(flush);
    }

    function onPointerMove(event) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      pending.pointer = { x: event.clientX / window.innerWidth - 0.5, y: event.clientY / window.innerHeight - 0.5 };
      schedule();
    }

    function onScroll() {
      pending.scroll = true;
      schedule();
    }

    function onLayout() {
      worker.postMessage(Object.assign({ type: "layout" }, measure()));
    }

    function onPalette() {
      worker.postMessage({ type: "palette", palette: readPalette() });
    }

    function onRunChange() {
      const run = shouldRun();
      container.dataset.state = run ? "running" : "paused";
      worker.postMessage({ type: "run", value: run });
    }

    const visibility = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      onRunChange();
    });
    const resize = new ResizeObserver(onLayout);

    function stop() {
      if (stopped) return;
      stopped = true;
      window.cancelAnimationFrame(frame);
      worker.terminate();
      visibility.disconnect();
      resize.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onRunChange);
      document.removeEventListener("themechange", onPalette);
      systemDark.removeEventListener("change", onPalette);
      canvas.remove();
      container.classList.remove("is-ready");
      delete container.dataset.state;
    }

    function fail(reason) {
      stop();
      container.dataset.fallback = reason;
      reject(new Error(reason));
    }

    worker.addEventListener("message", ({ data }) => {
      if (data.type === "ready") {
        container.classList.add("is-ready");
        resolve({ stop });
      } else if (data.type === "error") {
        fail(data.message === "context-lost" ? "context-lost" : "webgl-error");
      }
    });
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      fail("worker-error");
    });

    worker.postMessage(
      Object.assign(
        {
          type: "init",
          canvas: offscreen,
          pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
          palette: readPalette(),
          running: shouldRun()
        },
        measure()
      ),
      [offscreen]
    );

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onRunChange);
    document.addEventListener("themechange", onPalette);
    systemDark.addEventListener("change", onPalette);
    visibility.observe(hero);
    resize.observe(container);
    onScroll();
  });
}
