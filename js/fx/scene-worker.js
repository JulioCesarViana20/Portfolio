/*
 * Cena WebGL do site, rodando num Web Worker (OffscreenCanvas): nada daqui
 * disputa a thread principal com a página.
 *
 *   - campo de partículas em profundidade atrás do site todo;
 *   - câmera que avança com o scroll e muda de "clima" a cada seção;
 *   - bloom leve (só na versão "high").
 *
 * A página (js/fx/scene.js) manda medidas, scroll, mouse, tema e rodar/pausar.
 * Intensidades: js/fx-config.js.
 */
import config from "../fx-config.js";

const THREE_URL = new URL("../../vendor/three/three.module.min.js", import.meta.url).href;
const ADDONS_URL = new URL("../../vendor/three/addons/postprocessing/", import.meta.url).href;

const CAMERA_START_Z = 8;

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let bloomPass = null;
let particleMaterial = null;

const state = {
  tier: "high",
  theme: "dark",
  width: 1,
  height: 1,
  pixelRatio: 1,
  scroll: 0,
  section: "hero",
  pointer: { x: 0, y: 0 },
  running: false,
  wantRunning: false
};

const climateKeys = ["density", "speed", "mix", "fog", "bloom", "tilt"];
const climate = Object.assign({}, config.climates.hero);

let phase = 0;
let last = 0;
let frame = 0;
let firstFrame = true;
let fpsFrames = 0;
let fpsSince = 0;

const requestFrame = self.requestAnimationFrame
  ? (callback) => self.requestAnimationFrame(callback)
  : (callback) => setTimeout(() => callback(performance.now()), 16);
const cancelFrame = self.cancelAnimationFrame ? (id) => self.cancelAnimationFrame(id) : (id) => clearTimeout(id);

/* --------------------------------------------------------------------- */
/* Shaders                                                               */
/* --------------------------------------------------------------------- */

const PARTICLE_VERTEX = /* glsl */ `
uniform float uPhase;
uniform float uSize;
uniform float uPixelRatio;
uniform float uDrift;
attribute float aSeed;
varying float vSeed;
varying float vDepth;
void main() {
  vec3 p = position;
  p.x += sin(uPhase * 0.7 + aSeed * 6.2831) * uDrift;
  p.y += cos(uPhase * 0.5 + aSeed * 12.566) * uDrift;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vDepth = max(-mv.z, 0.001);
  float size = uSize * (0.45 + fract(aSeed * 7.13)) * uPixelRatio;
  gl_PointSize = min(size * (14.0 / vDepth), 22.0 * uPixelRatio);
  vSeed = aSeed;
}
`;

const PARTICLE_FRAGMENT = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uMix;
uniform float uOpacity;
uniform float uTwinkle;
uniform float uFog;
uniform float uPhase;
varying float vSeed;
varying float vDepth;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float alpha = smoothstep(0.5, 0.05, d);
  if (alpha < 0.01) discard;
  float tw = 1.0 - uTwinkle * 0.5 + uTwinkle * 0.5 * sin(uPhase * 2.2 + vSeed * 40.0);
  vec3 col = mix(uColorA, uColorB, step(1.0 - uMix, fract(vSeed * 3.71)));
  float fog = exp(-uFog * vDepth * 4.0);
  float near = smoothstep(0.8, 3.5, vDepth);
  gl_FragColor = vec4(col, alpha * uOpacity * tw * fog * near);
  #include <colorspace_fragment>
}
`;

/* --------------------------------------------------------------------- */
/* Montagem                                                              */
/* --------------------------------------------------------------------- */

function tierValue(value) {
  return value && typeof value === "object" && state.tier in value ? value[state.tier] : value;
}

function buildParticles() {
  const count = tierValue(config.particles.count);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const travel = config.camera.travel;
  const zNear = CAMERA_START_Z - 1;
  const zFar = CAMERA_START_Z - travel - 30;
  const { x: sx, y: sy } = config.particles.spread;
  for (let i = 0; i < count; i += 1) {
    const z = zNear + Math.random() * (zFar - zNear);
    // Mais espalhadas ao longe (a pirâmide de visão alarga com a distância).
    const widen = 0.55 + 0.45 * ((zNear - z) / (zNear - zFar));
    positions[i * 3] = (Math.random() * 2 - 1) * sx * widen;
    positions[i * 3 + 1] = (Math.random() * 2 - 1) * sy * widen;
    positions[i * 3 + 2] = z;
    seeds[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));

  particleMaterial = new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uPhase: { value: 0 },
      uSize: { value: config.particles.size },
      uPixelRatio: { value: state.pixelRatio },
      uDrift: { value: config.particles.drift },
      uColorA: { value: new THREE.Color() },
      uColorB: { value: new THREE.Color() },
      uMix: { value: climate.mix },
      uOpacity: { value: climate.density },
      uTwinkle: { value: config.particles.twinkle },
      uFog: { value: climate.fog }
    }
  });
  const points = new THREE.Points(geometry, particleMaterial);
  points.frustumCulled = false;
  scene.add(points);
}

async function buildBloom() {
  if (state.tier !== "high" || !config.bloom.enabled) return;
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import(ADDONS_URL + "EffectComposer.js"),
      import(ADDONS_URL + "RenderPass.js"),
      import(ADDONS_URL + "UnrealBloomPass.js"),
      import(ADDONS_URL + "OutputPass.js")
    ]);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(state.pixelRatio);
    composer.setSize(state.width, state.height);
    composer.addPass(new RenderPass(scene, camera));
    const scale = config.bloom.resolutionScale;
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(state.width * scale, state.height * scale),
      config.bloom.strength,
      config.bloom.radius,
      config.bloom.threshold
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch (error) {
    composer = null;
    bloomPass = null;
  }
}

function applyTheme() {
  if (!renderer) return;
  const colors = config.colors[state.theme] || config.colors.dark;
  const dark = state.theme === "dark";
  // scene.background (e não setClearColor): o three reaplica a cor dentro do
  // render target do bloom; com setClearColor ela vinha convertida duas vezes.
  scene.background = new THREE.Color(colors.background);
  particleMaterial.uniforms.uColorA.value.set(colors.particleA);
  particleMaterial.uniforms.uColorB.value.set(colors.particleB);
  particleMaterial.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
  particleMaterial.needsUpdate = true;
}

function applySize() {
  if (!renderer) return;
  renderer.setPixelRatio(state.pixelRatio);
  renderer.setSize(state.width, state.height, false);
  camera.aspect = state.width / state.height;
  camera.updateProjectionMatrix();
  particleMaterial.uniforms.uPixelRatio.value = state.pixelRatio;
  if (composer) {
    composer.setPixelRatio(state.pixelRatio);
    composer.setSize(state.width, state.height);
  }
}

/* --------------------------------------------------------------------- */
/* Loop                                                                  */
/* --------------------------------------------------------------------- */

function render(now) {
  frame = requestFrame(render);
  const dt = Math.min((now - (last || now)) / 1000, 0.05);
  last = now;

  // Clima: interpola até o da seção atual.
  const target = config.climates[state.section] || config.climates.hero;
  const k = 1 - Math.exp(-dt * config.climateEase);
  climateKeys.forEach((key) => {
    climate[key] += (target[key] - climate[key]) * k;
  });
  phase += dt * climate.speed;

  // Câmera: avança com o scroll e acompanha o mouse.
  const ease = 1 - Math.exp(-dt * config.camera.ease);
  const camZ = CAMERA_START_Z - state.scroll * config.camera.travel;
  camera.position.z += (camZ - camera.position.z) * ease;
  camera.position.x += (state.pointer.x * config.camera.mouseParallax - camera.position.x) * ease;
  camera.position.y += (-state.pointer.y * config.camera.mouseParallax * 0.6 - camera.position.y) * ease;
  camera.rotation.z += (climate.tilt - camera.rotation.z) * ease;

  const dark = state.theme === "dark";
  const pu = particleMaterial.uniforms;
  pu.uPhase.value = phase;
  pu.uMix.value = climate.mix;
  pu.uFog.value = climate.fog;
  pu.uOpacity.value = climate.density * (dark ? 1 : config.particles.lightThemeOpacity);

  if (composer && bloomPass) {
    bloomPass.strength = config.bloom.strength * climate.bloom * (dark ? 1 : config.bloom.lightThemeFactor);
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }

  fpsFrames += 1;
  if (now - fpsSince > 2000) {
    self.postMessage({ type: "fps", value: Math.round((fpsFrames * 1000) / (now - fpsSince)) });
    fpsFrames = 0;
    fpsSince = now;
  }
  if (firstFrame) {
    firstFrame = false;
    self.postMessage({ type: "ready", bloom: Boolean(composer) });
  }
}

function setRunning(value) {
  state.wantRunning = value;
  if (!renderer) return;
  if (value && !state.running) {
    state.running = true;
    last = 0;
    fpsFrames = 0;
    fpsSince = performance.now();
    frame = requestFrame(render);
  } else if (!value && state.running) {
    state.running = false;
    cancelFrame(frame);
  }
}

async function init(data) {
  // Antes do primeiro await: mensagens que chegarem durante a carga do
  // three.js atualizam estes valores, e não o contrário.
  Object.assign(state, {
    tier: data.tier,
    theme: data.theme,
    width: data.width,
    height: data.height,
    pixelRatio: data.pixelRatio,
    scroll: data.scroll,
    section: data.section
  });
  state.wantRunning = Boolean(data.running);
  Object.assign(climate, config.climates[data.section] || config.climates.hero);

  THREE = await import(THREE_URL);

  const canvas = data.canvas;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    setRunning(false);
    self.postMessage({ type: "error", message: "context-lost" });
  });

  renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: Boolean(tierValue(config.render.antialias)) && state.pixelRatio < 2,
    powerPreference: state.tier === "high" ? "high-performance" : "low-power",
    // Renderização por software (sem GPU de verdade): fallback estático.
    failIfMajorPerformanceCaveat: true
  });

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(config.render.fov, state.width / state.height, 0.1, 200);
  camera.position.set(0, 0, CAMERA_START_Z - state.scroll * config.camera.travel);
  scene.add(camera);

  buildParticles();
  applyTheme();
  applySize();
  await buildBloom();
  applyTheme();
  applySize();
  setRunning(state.wantRunning);
}

self.addEventListener("message", ({ data }) => {
  switch (data.type) {
    case "init":
      init(data).catch((error) => self.postMessage({ type: "error", message: String((error && error.message) || error) }));
      break;
    case "resize":
      state.width = data.width;
      state.height = data.height;
      applySize();
      break;
    case "scroll":
      state.scroll = data.scroll;
      state.section = data.section;
      break;
    case "pointer":
      state.pointer.x = data.x;
      state.pointer.y = data.y;
      break;
    case "theme":
      state.theme = data.theme;
      applyTheme();
      break;
    case "run":
      setRunning(data.value);
      break;
    default:
      break;
  }
});
