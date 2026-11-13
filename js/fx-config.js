/*
 * Intensidade de todos os efeitos visuais, num lugar só.
 *
 * Usado pela página (js/fx/*.js) e pelo worker da cena WebGL
 * (js/fx/scene-worker.js). Para deixar o site mais calmo ou mais intenso,
 * mexa só aqui. Os textos e cores da interface continuam no data.js e no CSS.
 *
 * Duas versões são escolhidas sozinhas:
 *   "high": desktop com mouse e máquina boa
 *   "low":  celular/tablet, tela < 768 px ou aparelho fraco (pouca memória,
 *           poucos núcleos, economia de dados) — menos partículas, sem bloom.
 * Com prefers-reduced-motion: nada se move (cena estática em CSS/SVG).
 */
const fxConfig = {
  // Quando considerar o aparelho "fraco" (vale a versão leve).
  device: {
    maxMemoryGB: 4, // deviceMemory abaixo disso = fraco
    minCores: 4, // hardwareConcurrency abaixo disso = fraco
    smallScreen: 768 // largura em px abaixo da qual usa a versão leve
  },

  render: {
    maxPixelRatio: { high: 2, low: 1.5 },
    antialias: { high: true, low: false },
    fov: 50
  },

  // Cores da cena 3D por tema (a UI usa os tokens do CSS).
  colors: {
    dark: {
      background: "#0d0c0a",
      particleA: "#f2c14e",
      particleB: "#d99a2b",
      object: "#d9a514",
      objectDeep: "#3d2904",
      rim: "#fff1c2"
    },
    light: {
      background: "#f8f5ee",
      particleA: "#8a6400",
      particleB: "#c99a1c",
      object: "#d9a514",
      objectDeep: "#6b4d00",
      rim: "#fff6d8"
    }
  },

  // Fundo vivo: partículas em profundidade atrás do site todo.
  particles: {
    count: { high: 5000, low: 1400 },
    size: 2.4, // tamanho base (px * pixel ratio)
    spread: { x: 24, y: 15 }, // largura/altura do campo (unidades da cena)
    drift: 0.35, // quanto cada partícula oscila
    twinkle: 0.55, // 0 = luz fixa, 1 = cintila bastante
    lightThemeOpacity: 0.75 // multiplica a opacidade no tema claro
  },

  // Câmera atravessa o campo conforme o scroll.
  camera: {
    travel: 46, // quanto a câmera avança do topo ao fim da página
    mouseParallax: 0.5, // quanto a câmera acompanha o mouse
    ease: 3.2 // suavidade (maior = acompanha mais rápido)
  },

  // Objeto central do hero (shader próprio).
  heroObject: {
    detail: { high: 32, low: 12 }, // subdivisões do icosaedro (custo cresce ao quadrado)
    sizeFactor: 0.48, // raio em relação ao tamanho da foto
    noiseScale: 1.05, // tamanho das ondulações
    noiseSpeed: 0.22, // velocidade da deformação
    distortion: 0.17, // amplitude da deformação
    mouseDistortion: 0.16, // quanto o mouse "puxa" a superfície
    rotationSpeed: 0.12,
    fresnel: 2.6, // brilho na borda (maior = borda mais fina)
    rimStrength: 0.55, // intensidade do brilho na borda
    scrollSpin: 1.6 // giro extra conforme o hero sai da tela
  },

  // Bloom (pós-processamento) — só na versão "high".
  bloom: {
    enabled: true,
    strength: 0.32,
    radius: 0.4,
    threshold: 0.55, // só realces acima disso brilham
    resolutionScale: 0.5, // bloom em meia resolução
    lightThemeFactor: 0.35 // bloom bem menor no tema claro
  },

  /*
   * "Clima" de cada seção (pelo id). A cena interpola sozinha entre eles.
   *   density: 0..1 opacidade das partículas
   *   speed:   multiplicador da animação
   *   mix:     0 = cor A, 1 = cor B
   *   fog:     neblina (some ao longe)
   *   object:  0..1 presença do objeto do hero
   *   bloom:   multiplicador do bloom
   *   tilt:    inclinação da câmera (radianos)
   */
  climates: {
    hero: { density: 0.95, speed: 1, mix: 0.25, fog: 0.012, object: 1, bloom: 1, tilt: 0 },
    about: { density: 0.45, speed: 0.55, mix: 0.4, fog: 0.02, object: 0, bloom: 0.5, tilt: 0.04 },
    skills: { density: 0.65, speed: 0.8, mix: 0.75, fog: 0.016, object: 0, bloom: 0.7, tilt: -0.05 },
    projects: { density: 0.8, speed: 1.35, mix: 0.3, fog: 0.012, object: 0, bloom: 0.9, tilt: 0.06 },
    experience: { density: 0.55, speed: 0.7, mix: 0.6, fog: 0.028, object: 0, bloom: 0.6, tilt: -0.03 },
    certificates: { density: 0.5, speed: 0.6, mix: 0.45, fog: 0.022, object: 0, bloom: 0.5, tilt: 0.02 },
    timeline: { density: 0.6, speed: 0.75, mix: 0.85, fog: 0.03, object: 0, bloom: 0.6, tilt: -0.05 },
    contact: { density: 0.9, speed: 0.9, mix: 0.15, fog: 0.01, object: 0, bloom: 1, tilt: 0 }
  },
  climateEase: 1.6, // velocidade da transição entre climas

  // Títulos: letras entrando em rotação 3D.
  titles: { duration: 0.9, stagger: 0.032, rotateX: -100, ease: "expo.out", start: "top 85%" },

  // Experiência e linha do tempo: itens vindo do fundo.
  depth: { z: -360, rotateX: 32, duration: 1.1, ease: "power3.out", start: "top 90%" },

  // Cards de projeto.
  cards: { maxTilt: 7, featuredTilt: 2.5, parallax: 14, glare: 0.22 },

  // Esfera de tecnologias.
  sphere: { radius: 0.4, speed: 0.18, dragSensitivity: 0.006, inertia: 0.93 },

  cursor: { enabled: true, dotDuration: 0.08, ringDuration: 0.35, hoverScale: 1.8 },

  magnetic: { enabled: true, strength: 0.3, duration: 0.5 },

  scroll: { smooth: true, lerp: 0.1, wheelMultiplier: 1 },

  // Preloader 3D: some quando a página fica pronta; nunca passa de maxMs.
  preloader: { enabled: true, minMs: 650, maxMs: 2000 },

  heroIntro: { duration: 1, stagger: 0.035 }
};

export default fxConfig;
