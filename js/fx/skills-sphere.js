/*
 * Esfera 3D de tecnologias (CSS 3D, sem WebGL): gira sozinha, dá para
 * arrastar (com inércia) e pausa fora da tela. As tecnologias vêm do
 * skillGroups do data.js; a lista em grupos continua logo ao lado, então a
 * esfera é decorativa para leitores de tela (aria-hidden).
 */
const GROUP_CLASS = ["skills-sphere__item--daily", "skills-sphere__item--used", "skills-sphere__item--learning"];

export function initSkillsSphere(config, { reduce }) {
  const host = document.querySelector("[data-skills-sphere]");
  if (!host || typeof skillGroups === "undefined" || !Array.isArray(skillGroups)) return;
  const cfg = config.sphere;

  const items = [];
  skillGroups.forEach((group, groupIndex) => {
    (group.items || []).forEach((name) => items.push({ name, group: Math.min(groupIndex, GROUP_CLASS.length - 1) }));
  });
  if (!items.length) return;

  const sphere = document.createElement("div");
  sphere.className = "skills-sphere";
  sphere.setAttribute("aria-hidden", "true");
  const golden = Math.PI * (3 - Math.sqrt(5));
  const nodes = items.map((item, i) => {
    const y = 1 - (i / Math.max(items.length - 1, 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const el = document.createElement("span");
    el.className = `skills-sphere__item ${GROUP_CLASS[item.group]}`;
    el.textContent = item.name;
    sphere.append(el);
    return { el, x: Math.cos(theta) * r, y, z: Math.sin(theta) * r };
  });
  host.replaceChildren(sphere);

  let radius = 160;
  let rotX = 0.3;
  let rotY = 0;
  let velX = 0;
  let velY = reduce ? 0 : cfg.speed;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let inView = false;
  let frame = 0;
  let last = 0;

  function measure() {
    radius = (sphere.clientWidth || 320) * cfg.radius;
  }

  function draw() {
    const cx = Math.cos(rotX);
    const sx = Math.sin(rotX);
    const cy = Math.cos(rotY);
    const sy = Math.sin(rotY);
    nodes.forEach((node) => {
      // Gira em Y e depois em X.
      const x1 = node.x * cy + node.z * sy;
      const z1 = -node.x * sy + node.z * cy;
      const y2 = node.y * cx - z1 * sx;
      const z2 = node.y * sx + z1 * cx;
      const depth = (z2 + 1) / 2; // 0 = fundo, 1 = frente
      const scale = 0.62 + depth * 0.5;
      node.el.style.transform = `translate3d(${(x1 * radius).toFixed(1)}px, ${(y2 * radius).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      node.el.style.opacity = (0.28 + depth * 0.72).toFixed(3);
      node.el.style.zIndex = String(Math.round(depth * 100));
    });
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (!dragging) {
      // Inércia: volta aos poucos para a rotação automática.
      velY += ((reduce ? 0 : cfg.speed) - velY) * (1 - cfg.inertia);
      velX += (0 - velX) * (1 - cfg.inertia);
      rotY += velY * dt;
      rotX += velX * dt;
    }
    draw();
    if (inView && (!reduce || dragging || Math.abs(velY) + Math.abs(velX) > 0.001)) frame = window.requestAnimationFrame(tick);
  }

  function wake() {
    if (!frame) {
      last = 0;
      frame = window.requestAnimationFrame(tick);
    }
  }

  sphere.addEventListener("pointerdown", (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    sphere.setPointerCapture(event.pointerId);
    sphere.classList.add("is-dragging");
    wake();
  });
  sphere.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    rotY += dx * cfg.dragSensitivity;
    rotX += dy * cfg.dragSensitivity;
    velY = (dx * cfg.dragSensitivity) / 0.016;
    velX = (dy * cfg.dragSensitivity) / 0.016;
  });
  const release = () => {
    dragging = false;
    sphere.classList.remove("is-dragging");
    wake();
  };
  sphere.addEventListener("pointerup", release);
  sphere.addEventListener("pointercancel", release);

  new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    if (inView) wake();
  }).observe(sphere);
  new ResizeObserver(() => {
    measure();
    draw();
  }).observe(sphere);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    } else if (!document.hidden && inView) {
      wake();
    }
  });

  measure();
  draw();
}
