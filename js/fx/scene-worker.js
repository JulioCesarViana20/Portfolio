/*
 * Cena WebGL do site, rodando num Web Worker (OffscreenCanvas): nada daqui
 * disputa a thread principal com a página.
 *
 *   - campo de partículas em profundidade atrás do site todo;
 *   - câmera que avança com o scroll e muda de "clima" a cada seção;
 *   - objeto central do hero com shader próprio (ruído simplex, normais
 *     recalculadas, fresnel e iluminação) que reage ao mouse e ao scroll;
 *   - bloom leve (só na versão "high").
 *
 * A página (js/fx/scene.js) manda medidas, scroll, mouse, tema e rodar/pausar.
 * Intensidades: js/fx-config.js.
 */
import config from "../fx-config.js";

const THREE_URL = new URL("../../vendor/three/three.module.min.js", import.meta.url).href;
const ADDONS_URL = new URL("../../vendor/three/addons/postprocessing/", import.meta.url).href;

const CAMERA_START_Z = 8;
const OBJECT_DISTANCE = 7;

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let bloomPass = null;
let particleMaterial = null;
let objectMesh = null;
let objectMaterial = null;
let invQuat = null;
let mouseDir = null;

const state = {
  tier: "high",
  theme: "dark",
  width: 1,
  height: 1,
  pixelRatio: 1,
  scroll: 0,
  section: "hero",
  hero: null,
  pointer: { x: 0, y: 0 },
  running: false,
  wantRunning: false
};

const climateKeys = ["density", "speed", "mix", "fog", "object", "bloom", "tilt"];
const climate = Object.assign({}, config.climates.hero);

let phase = 0;
let spin = 0;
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

// Ruído simplex 3D (Ashima Arts / Stefan Gustavson, licença MIT).
const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const OBJECT_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uNoiseScale;
uniform float uNoiseSpeed;
uniform float uDistortion;
uniform float uMouseStrength;
uniform vec3 uMouse;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDisp;
${SIMPLEX}
float displace(vec3 p) {
  vec3 q = normalize(p);
  float n = snoise(q * uNoiseScale + vec3(uTime * uNoiseSpeed));
  float n2 = snoise(q * uNoiseScale * 2.2 - vec3(uTime * uNoiseSpeed * 1.4)) * 0.22;
  float pull = pow(max(dot(q, uMouse), 0.0), 5.0) * uMouseStrength;
  return (n + n2) * uDistortion + pull;
}
void main() {
  vec3 n = normalize(position);
  vec3 helper = abs(n.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(n, helper));
  vec3 b = cross(n, t);
  float e = 0.012;
  float d0 = displace(n);
  vec3 p0 = n * (1.0 + d0);
  vec3 n1 = normalize(n + t * e);
  vec3 n2 = normalize(n + b * e);
  vec3 p1 = n1 * (1.0 + displace(n1));
  vec3 p2 = n2 * (1.0 + displace(n2));
  vec3 dn = normalize(cross(p1 - p0, p2 - p0));
  if (dot(dn, n) < 0.0) dn = -dn;
  vDisp = d0;
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vNormal = normalize(normalMatrix * dn);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const OBJECT_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uDeep;
uniform vec3 uRim;
uniform float uFresnel;
uniform float uRimStrength;
uniform float uOpacity;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDisp;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, uFresnel);
  vec3 L1 = normalize(vec3(0.55, 0.8, 0.6));
  vec3 L2 = normalize(vec3(-0.7, -0.35, 0.45));
  float diff = max(dot(N, L1), 0.0) * 0.85 + max(dot(N, L2), 0.0) * 0.3;
  vec3 H = normalize(L1 + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0);
  float band = 0.5 + 0.5 * sin(vDisp * 16.0 + uTime * 0.7);
  vec3 col = mix(uDeep, uColor, clamp(diff + 0.1, 0.0, 1.0));
  col += uColor * band * 0.08;
  col += uRim * fres * uRimStrength;
  col += vec3(1.0, 0.96, 0.86) * spec * 0.45;
  col = min(col, vec3(1.15));
  gl_FragColor = vec4(col, uOpacity);
  #include <colorspace_fragment>
}
`;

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

function buildObject() {
  const cfg = config.heroObject;
  const geometry = new THREE.IcosahedronGeometry(1, tierValue(cfg.detail));
  objectMaterial = new THREE.ShaderMaterial({
    vertexShader: OBJECT_VERTEX,
    fragmentShader: OBJECT_FRAGMENT,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uNoiseScale: { value: cfg.noiseScale },
      uNoiseSpeed: { value: cfg.noiseSpeed },
      uDistortion: { value: cfg.distortion },
      uMouseStrength: { value: cfg.mouseDistortion },
      uMouse: { value: new THREE.Vector3(0, 0, 1) },
      uColor: { value: new THREE.Color() },
      uDeep: { value: new THREE.Color() },
      uRim: { value: new THREE.Color() },
      uFresnel: { value: cfg.fresnel },
      uRimStrength: { value: cfg.rimStrength },
      uOpacity: { value: 1 }
    }
  });
  objectMesh = new THREE.Mesh(geometry, objectMaterial);
  objectMesh.position.set(0, 0, -OBJECT_DISTANCE);
  camera.add(objectMesh);
  invQuat = new THREE.Quaternion();
  mouseDir = new THREE.Vector3();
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
  objectMaterial.uniforms.uColor.value.set(colors.object);
  objectMaterial.uniforms.uDeep.value.set(colors.objectDeep);
  objectMaterial.uniforms.uRim.value.set(colors.rim);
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

  // Objeto do hero: preso à câmera, alinhado com a foto (medida na página).
  const hero = state.hero;
  const presence = climate.object * (hero ? hero.visible : 0);
  objectMesh.visible = presence > 0.01;
  if (objectMesh.visible) {
    const cfg = config.heroObject;
    const unitsPerPixel = (2 * Math.tan((camera.fov * Math.PI) / 360) * OBJECT_DISTANCE) / state.height;
    const leave = 1 - hero.visible;
    spin += dt * cfg.rotationSpeed;
    objectMesh.position.x = (hero.cx - state.width / 2) * unitsPerPixel;
    objectMesh.position.y = -(hero.cy - state.height / 2) * unitsPerPixel;
    objectMesh.scale.setScalar(Math.max(hero.size * cfg.sizeFactor * unitsPerPixel, 0.01) * (1 - leave * 0.25));
    objectMesh.rotation.set(spin * 0.6 + leave * cfg.scrollSpin * 0.5, spin + leave * cfg.scrollSpin, 0);

    invQuat.copy(objectMesh.quaternion).invert();
    mouseDir.set(state.pointer.x * 2, -state.pointer.y * 2, 1).normalize().applyQuaternion(invQuat);
    const ou = objectMaterial.uniforms;
    ou.uMouse.value.copy(mouseDir);
    ou.uTime.value = now / 1000;
    ou.uOpacity.value = presence;
  }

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
    section: data.section,
    hero: data.hero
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
  buildObject();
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
      state.hero = data.hero;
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
