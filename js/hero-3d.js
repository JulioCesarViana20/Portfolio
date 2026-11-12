/*
 * Cena 3D do hero: uma rede de nós procedural (sem modelo externo) atrás da
 * foto. Reage ao mouse e ao scroll, usa as cores da paleta (lidas do CSS) e
 * acompanha o tema claro/escuro.
 *
 * Carregado sob demanda pelo script.js (import dinâmico depois do load).
 * "three" é resolvido pelo import map do index.html -> vendor/three.
 */
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  NormalBlending,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  WebGLRenderer,
  WireframeGeometry
} from "three";

const FOV = 40;
const CAMERA_Z = 7;
const NETWORK_RADIUS = 1.6;
const MAX_PIXEL_RATIO = 2;

// PRNG com semente: a forma é sempre a mesma entre visitas.
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pontos numa esfera (espiral de Fibonacci) ligados aos vizinhos mais próximos.
function buildNetwork(random, count = 110, neighbours = 3) {
  const points = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const radius = NETWORK_RADIUS * (1 + (random() - 0.5) * 0.18);
    points.push([Math.cos(theta) * ring * radius, y * radius, Math.sin(theta) * ring * radius]);
  }

  const seen = new Set();
  const lines = [];
  points.forEach((a, i) => {
    points
      .map((b, j) => ({ j, d: (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 }))
      .filter(({ j }) => j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, neighbours)
      .forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        lines.push(...a, ...points[j]);
      });
  });

  return { points: points.flat(), lines };
}

function buildRing(random, count = 150, radius = 2.35) {
  const positions = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const r = radius * (1 + (random() - 0.5) * 0.06);
    positions.push(Math.cos(angle) * r, (random() - 0.5) * 0.08, Math.sin(angle) * r);
  }
  return positions;
}

// Ponto redondo e suave (PointsMaterial desenha quadrados sem textura).
function dotTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.9)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

function geometry(positions) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geo;
}

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const pick = (name, fallback) => {
    const value = styles.getPropertyValue(name).trim();
    try {
      return new Color(value || fallback);
    } catch (error) {
      return new Color(fallback);
    }
  };
  const isDark = styles.getPropertyValue("color-scheme").trim() === "dark";
  return { primary: pick("--primary", "#4f46e5"), accent: pick("--accent", "#7c3aed"), isDark };
}

export function startHeroScene(container) {
  const hero = container.closest(".hero") || container.parentElement;
  const photo = hero && hero.querySelector(".hero__photo");

  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: window.devicePixelRatio < 2,
    powerPreference: "low-power",
    // Sem GPU de verdade (renderização por software), cai no fallback estático.
    failIfMajorPerformanceCaveat: true
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = CAMERA_Z;

  const random = seededRandom(20260);
  const network = buildNetwork(random);
  const texture = dotTexture();

  const nodeMaterial = new PointsMaterial({ size: 0.075, map: texture, transparent: true, depthWrite: false });
  const lineMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false });
  const coreMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false });
  const ringMaterial = new PointsMaterial({ size: 0.04, map: texture, transparent: true, depthWrite: false });

  const nodes = new Points(geometry(network.points), nodeMaterial);
  const links = new LineSegments(geometry(network.lines), lineMaterial);
  const coreGeometry = new WireframeGeometry(new IcosahedronGeometry(0.95, 1));
  const core = new LineSegments(coreGeometry, coreMaterial);
  const ring = new Points(geometry(buildRing(random)), ringMaterial);

  const group = new Group();
  group.add(links, nodes, core, ring);
  scene.add(group);

  const base = { opacityNodes: 0.9, opacityLines: 0.3, opacityCore: 0.16, opacityRing: 0.55 };

  function applyTheme() {
    const palette = readPalette();
    const blending = palette.isDark ? AdditiveBlending : NormalBlending;
    nodeMaterial.color.copy(palette.primary);
    lineMaterial.color.copy(palette.primary);
    coreMaterial.color.copy(palette.accent);
    ringMaterial.color.copy(palette.accent);
    base.opacityLines = palette.isDark ? 0.38 : 0.26;
    base.opacityCore = palette.isDark ? 0.22 : 0.14;
    [nodeMaterial, lineMaterial, coreMaterial, ringMaterial].forEach((material) => {
      material.blending = blending;
      material.needsUpdate = true;
    });
  }

  // Posiciona e escala a rede atrás da foto (centro da foto -> mundo em z=0).
  const anchor = { x: 0, y: 0, scale: 1 };
  function layout() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const visibleHeight = 2 * Math.tan((FOV * Math.PI) / 360) * CAMERA_Z;
    const unitsPerPixel = visibleHeight / height;
    if (photo) {
      const box = container.getBoundingClientRect();
      const target = photo.getBoundingClientRect();
      const cx = target.left + target.width / 2 - box.left;
      const cy = target.top + target.height / 2 - box.top;
      anchor.x = (cx - width / 2) * unitsPerPixel;
      anchor.y = -(cy - height / 2) * unitsPerPixel;
      anchor.scale = (Math.max(target.height, target.width) * 0.62 * unitsPerPixel) / NETWORK_RADIUS;
    } else {
      anchor.x = 0;
      anchor.y = 0;
      anchor.scale = (Math.min(width, height) * 0.4 * unitsPerPixel) / NETWORK_RADIUS;
    }
  }

  // Mouse: só intenção de direção, suavizada no loop.
  const pointer = { x: 0, y: 0 };
  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== "mouse") return;
    pointer.x = event.clientX / window.innerWidth - 0.5;
    pointer.y = event.clientY / window.innerHeight - 0.5;
  }

  let rotX = 0;
  let rotY = 0;
  let spin = 0;
  let frame = 0;
  let last = 0;
  let running = false;
  let inView = true;

  function render(now) {
    frame = window.requestAnimationFrame(render);
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;

    const rect = hero.getBoundingClientRect();
    const progress = Math.min(Math.max(-rect.top / Math.max(rect.height, 1), 0), 1);

    spin += dt * 0.07;
    const ease = Math.min(dt * 3, 1);
    rotX += (pointer.y * 0.35 - rotX) * ease;
    rotY += (pointer.x * 0.6 - rotY) * ease;

    group.position.set(anchor.x, anchor.y + progress * 0.8, 0);
    group.scale.setScalar(anchor.scale * (1 - progress * 0.12));
    group.rotation.set(rotX + progress * 0.6, spin + rotY + progress * 1.6, 0);
    core.rotation.set(-spin * 0.8, -spin * 1.1, 0);
    ring.rotation.set(1.2 + rotX * 0.4, 0, 0.3 + spin * 0.4);

    const fade = 1 - progress * 0.75;
    nodeMaterial.opacity = base.opacityNodes * fade;
    lineMaterial.opacity = base.opacityLines * fade;
    coreMaterial.opacity = base.opacityCore * fade;
    ringMaterial.opacity = base.opacityRing * fade;

    renderer.render(scene, camera);
  }

  // Pausa fora da tela e com a aba oculta.
  function update() {
    const shouldRun = inView && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      last = 0;
      frame = window.requestAnimationFrame(render);
    } else if (!shouldRun && running) {
      running = false;
      window.cancelAnimationFrame(frame);
    }
  }

  const visibility = new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    update();
  });
  const resize = new ResizeObserver(layout);
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function onVisibilityChange() {
    update();
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(frame);
    visibility.disconnect();
    resize.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("resize", layout);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    document.removeEventListener("themechange", applyTheme);
    systemDark.removeEventListener("change", applyTheme);
    [nodes, links, core, ring].forEach((object) => object.geometry.dispose());
    [nodeMaterial, lineMaterial, coreMaterial, ringMaterial].forEach((material) => material.dispose());
    texture.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    container.classList.remove("is-ready");
  }

  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stop();
    container.dataset.fallback = "context-lost";
  });

  container.append(renderer.domElement);
  applyTheme();
  layout();

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("resize", layout, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  document.addEventListener("themechange", applyTheme);
  systemDark.addEventListener("change", applyTheme);
  visibility.observe(hero);
  resize.observe(container);
  update();

  // Mostra o canvas só depois do primeiro frame desenhado.
  window.requestAnimationFrame(() => container.classList.add("is-ready"));

  return { stop };
}
