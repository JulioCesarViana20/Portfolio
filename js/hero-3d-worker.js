/*
 * Worker da cena 3D do hero. Roda fora da thread principal: carrega o
 * three.js, cria o contexto WebGL num OffscreenCanvas e desenha. A página
 * (js/hero-3d.js) só manda medidas, mouse, scroll, tema e "rodar/pausar".
 *
 * Desenho: rede de nós procedural (espiral de Fibonacci ligada aos vizinhos
 * mais próximos) + icosaedro em wireframe + anel de pontos. Sem modelo externo.
 */

const FOV = 40;
const CAMERA_Z = 7;
const NETWORK_RADIUS = 1.6;

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let group = null;
let core = null;
let ring = null;
let materials = null;
let texture = null;

const state = {
  width: 1,
  height: 1,
  photo: null,
  pointer: { x: 0, y: 0 },
  progress: 0,
  palette: null,
  running: false,
  // O que a página pediu; vale também para mensagens que chegam antes do init terminar.
  wantRunning: false
};
const anchor = { x: 0, y: 0, scale: 1 };
const base = { nodes: 0.9, lines: 0.3, core: 0.16, ring: 0.55 };

let rotX = 0;
let rotY = 0;
let spin = 0;
let last = 0;
let frame = 0;
let firstFrame = true;

const requestFrame = self.requestAnimationFrame
  ? (callback) => self.requestAnimationFrame(callback)
  : (callback) => setTimeout(() => callback(performance.now()), 16);
const cancelFrame = self.cancelAnimationFrame ? (id) => self.cancelAnimationFrame(id) : (id) => clearTimeout(id);

// PRNG com semente: a forma é sempre a mesma (e igual ao SVG estático do index.html).
function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildNetwork(random, count = 110, neighbours = 3) {
  const points = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const radius = NETWORK_RADIUS * (1 + (random() - 0.5) * 0.18);
    points.push([Math.cos(theta) * radiusAtY * radius, y * radius, Math.sin(theta) * radiusAtY * radius]);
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

// Ponto redondo e suave (PointsMaterial sem textura desenha quadrados).
function dotTexture() {
  const size = 64;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.9)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function geometry(positions) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

function color(value, fallback) {
  try {
    return new THREE.Color(value || fallback);
  } catch (error) {
    return new THREE.Color(fallback);
  }
}

function applyPalette() {
  if (!materials || !state.palette) return;
  const { primary, accent, dark } = state.palette;
  const blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
  materials.nodes.color.copy(color(primary, "#4f46e5"));
  materials.lines.color.copy(color(primary, "#4f46e5"));
  materials.core.color.copy(color(accent, "#7c3aed"));
  materials.ring.color.copy(color(accent, "#7c3aed"));
  base.lines = dark ? 0.38 : 0.26;
  base.core = dark ? 0.22 : 0.14;
  Object.values(materials).forEach((material) => {
    material.blending = blending;
    material.needsUpdate = true;
  });
}

// Centro da foto (em px do canvas) -> coordenadas do mundo em z = 0.
function applyLayout() {
  if (!renderer) return;
  const { width, height, photo } = state;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  const unitsPerPixel = (2 * Math.tan((FOV * Math.PI) / 360) * CAMERA_Z) / height;
  if (photo) {
    anchor.x = (photo.cx - width / 2) * unitsPerPixel;
    anchor.y = -(photo.cy - height / 2) * unitsPerPixel;
    anchor.scale = (photo.size * 0.62 * unitsPerPixel) / NETWORK_RADIUS;
  } else {
    anchor.x = 0;
    anchor.y = 0;
    anchor.scale = (Math.min(width, height) * 0.4 * unitsPerPixel) / NETWORK_RADIUS;
  }
}

function render(now) {
  frame = requestFrame(render);
  const dt = Math.min((now - (last || now)) / 1000, 0.05);
  last = now;

  const { pointer, progress } = state;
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
  materials.nodes.opacity = base.nodes * fade;
  materials.lines.opacity = base.lines * fade;
  materials.core.opacity = base.core * fade;
  materials.ring.opacity = base.ring * fade;

  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    self.postMessage({ type: "ready" });
  }
}

function setRunning(value) {
  state.wantRunning = value;
  if (!renderer) return;
  if (value && !state.running) {
    state.running = true;
    last = 0;
    frame = requestFrame(render);
  } else if (!value && state.running) {
    state.running = false;
    cancelFrame(frame);
  }
}

async function init(data) {
  // Antes do primeiro await: mensagens de layout/tema que chegarem durante a
  // carga do three.js sobrescrevem estes valores, e não o contrário.
  Object.assign(state, { width: data.width, height: data.height, photo: data.photo, palette: data.palette });
  state.wantRunning = Boolean(data.running);

  THREE = await import(new URL("../vendor/three/three.module.min.js", import.meta.url).href);

  const canvas = data.canvas;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    setRunning(false);
    self.postMessage({ type: "error", message: "context-lost" });
  });

  renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: data.pixelRatio < 2,
    powerPreference: "low-power",
    // Sem GPU de verdade (renderização por software), cai no fallback estático.
    failIfMajorPerformanceCaveat: true
  });
  renderer.setPixelRatio(data.pixelRatio);
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = CAMERA_Z;

  const random = seededRandom(20260);
  const network = buildNetwork(random);
  texture = dotTexture();

  materials = {
    nodes: new THREE.PointsMaterial({ size: 0.075, map: texture, transparent: true, depthWrite: false }),
    lines: new THREE.LineBasicMaterial({ transparent: true, depthWrite: false }),
    core: new THREE.LineBasicMaterial({ transparent: true, depthWrite: false }),
    ring: new THREE.PointsMaterial({ size: 0.04, map: texture, transparent: true, depthWrite: false })
  };

  const nodes = new THREE.Points(geometry(network.points), materials.nodes);
  const links = new THREE.LineSegments(geometry(network.lines), materials.lines);
  core = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.95, 1)), materials.core);
  ring = new THREE.Points(geometry(buildRing(random)), materials.ring);

  group = new THREE.Group();
  group.add(links, nodes, core, ring);
  scene.add(group);

  applyPalette();
  applyLayout();
  setRunning(state.wantRunning);
}

self.addEventListener("message", ({ data }) => {
  switch (data.type) {
    case "init":
      init(data).catch((error) => self.postMessage({ type: "error", message: String((error && error.message) || error) }));
      break;
    case "pointer":
      state.pointer.x = data.x;
      state.pointer.y = data.y;
      break;
    case "scroll":
      state.progress = data.progress;
      break;
    case "layout":
      Object.assign(state, { width: data.width, height: data.height, photo: data.photo });
      applyLayout();
      break;
    case "palette":
      state.palette = data.palette;
      applyPalette();
      break;
    case "run":
      setRunning(data.value);
      break;
    default:
      break;
  }
});
