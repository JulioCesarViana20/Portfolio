/*
 * Monta as seções a partir dos globais do data.js e cuida da interação
 * (menu, modal, scroll, navegação ativa). Todo texto vindo do data.js entra
 * via textContent/atributos; nada de innerHTML.
 */
(function () {
  "use strict";

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SVG_NS = "http://www.w3.org/2000/svg";

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  function h(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      Object.entries(props).forEach(([key, value]) => {
        if (value === undefined || value === null || value === false) return;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value === true ? "" : String(value));
      });
    }
    append(node, children);
    return node;
  }

  function append(node, children) {
    if (children === undefined || children === null) return node;
    (Array.isArray(children) ? children : [children]).forEach((child) => {
      if (child === undefined || child === null || child === false || child === "") return;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", `#i-${name}`);
    svg.append(use);
    return svg;
  }

  // Aceita só http(s), mailto e caminhos relativos.
  function safeUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const url = new URL(value, document.baseURI);
      return ["http:", "https:", "mailto:"].includes(url.protocol) ? value.trim() : "";
    } catch (error) {
      return "";
    }
  }

  function isExternal(href) {
    try {
      const url = new URL(href, document.baseURI);
      return /^https?:$/.test(url.protocol) && url.origin !== window.location.origin;
    } catch (error) {
      return false;
    }
  }

  // Link com target="_blank" + aviso para leitor de tela quando é externo.
  function link(href, children, props) {
    const url = safeUrl(href);
    if (!url) return null;
    const external = isExternal(url);
    const node = h("a", Object.assign({ href: url }, external ? { target: "_blank", rel: "noopener noreferrer" } : {}, props), children);
    if (external) node.append(srOnly(" (abre em nova aba)"));
    return node;
  }

  function image(data, props) {
    const src = data && safeUrl(data.src);
    if (!src) return null;
    return h("img", Object.assign({
      src,
      width: data.width,
      height: data.height,
      loading: "lazy",
      decoding: "async"
    }, props));
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function srOnly(text) {
    return h("span", { class: "sr-only", text });
  }

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  const SOCIAL = [
    { key: "github", label: "GitHub" },
    { key: "linkedin", label: "LinkedIn" },
    { key: "instagram", label: "Instagram" },
    { key: "email", label: "E-mail" },
    { key: "whatsapp", label: "WhatsApp" }
  ];

  function readPath(object, path) {
    return path.split(".").reduce((value, key) => (value == null ? undefined : value[key]), object);
  }

  function renderHero() {
    document.querySelectorAll("[data-profile]").forEach((node) => {
      const value = readPath(profile, node.getAttribute("data-profile"));
      if (typeof value === "string" && value) node.textContent = value;
    });

    const photo = document.querySelector("[data-profile-photo]");
    if (photo && profile.photo && safeUrl(profile.photo.src)) {
      photo.src = profile.photo.src;
      if (profile.photo.srcset) photo.srcset = profile.photo.srcset;
      photo.alt = `Foto de ${profile.name}`;
    }

    const actions = document.querySelector("[data-hero-actions]");
    const resume = safeUrl(profile.resume);
    if (actions && resume) {
      actions.append(h("a", { class: "btn btn--ghost", href: resume, download: true }, [icon("download"), "Currículo (PDF)"]));
    }

    const social = document.querySelector("[data-social-list]");
    if (social && profile.social) {
      const items = SOCIAL.map(({ key, label }) => {
        const raw = profile.social[key];
        if (!raw) return null;
        const href = key === "email" ? `mailto:${raw}` : raw;
        const anchor = link(href, icon(key), {
          class: "icon-button",
          "aria-label": key === "email" ? `E-mail: ${raw}` : `${label} (abre em nova aba)`
        });
        if (!anchor) return null;
        anchor.querySelector(".sr-only")?.remove(); // o aria-label já avisa
        return h("li", null, anchor);
      });
      social.replaceChildren(...items.filter(Boolean));
    }
  }

  function renderAbout() {
    const text = document.querySelector("[data-about-text]");
    const stats = document.querySelector("[data-about-stats]");
    if (text) {
      text.replaceChildren(...list(profile.about).map((paragraph) => h("p", { text: paragraph })));
    }
    if (stats) {
      const items = list(profile.stats).map((stat) =>
        h("li", { class: "stat reveal" }, [
          h("strong", { class: "stat__value", text: stat.value }),
          " ",
          h("span", { class: "stat__label", text: stat.label })
        ])
      );
      stats.replaceChildren(...items);
      stats.hidden = items.length === 0;
    }
  }

  function renderSkills() {
    const container = document.querySelector("[data-skill-groups]");
    if (!container) return;
    container.replaceChildren(
      ...list(skillGroups).map((group) =>
        h("div", { class: "skill-group reveal" }, [
          h("h3", { class: "skill-group__title", text: group.title }),
          h("ul", { class: "chips" }, list(group.items).map((item) => h("li", { text: item })))
        ])
      )
    );
  }

  function projectActions(project) {
    const actions = [];
    const demo = link(
      project.demo,
      project.demoLabel
        ? [icon("external"), `Abrir ${project.demoLabel}`]
        : [icon("external"), "Ver demo", srOnly(` de ${project.title}`)],
      { class: "btn btn--primary btn--small" }
    );
    if (demo) actions.push(demo);

    const github = link(project.github, [icon("github"), "Código", srOnly(` de ${project.title} no GitHub`)], {
      class: "btn btn--ghost btn--small"
    });
    if (github) {
      actions.push(github);
    } else if (project.privateCode) {
      actions.push(h("span", { class: "private-code" }, [icon("lock"), "Código privado"]));
    }
    return actions.length ? h("div", { class: "project-card__actions" }, actions) : null;
  }

  function projectMedia(project) {
    const data = project.image;
    const img = data ? image(data, { alt: data.alt || `Tela do projeto ${project.title}` }) : null;
    if (!img) return null;
    if (!data.caption) return h("div", { class: "project-card__media" }, img);
    return h("figure", { class: "project-card__media" }, [img, h("figcaption", { class: "project-card__caption", text: data.caption })]);
  }

  function projectCard(project, variant) {
    const media = projectMedia(project);
    const top = [
      project.status ? h("span", { class: "badge" }, [h("span", { class: "status-dot", "aria-hidden": "true" }), project.status]) : null,
      project.year ? h("span", { class: "project-card__year", text: project.year }) : null
    ].filter(Boolean);

    return h("article", { class: `project-card project-card--${variant} reveal`, "data-tilt": variant === "compact" ? null : "" }, [
      media,
      h("div", { class: "project-card__body" }, [
        top.length ? h("div", { class: "project-card__top" }, top) : null,
        h("h3", { class: "project-card__title", text: project.title }),
        project.role ? h("p", { class: "project-card__role", text: project.role }) : null,
        h("p", { class: "project-card__description", text: project.description }),
        list(project.highlights).length
          ? h("ul", { class: "highlights" }, list(project.highlights).map((item) => h("li", { text: item })))
          : null,
        list(project.technologies).length
          ? h("ul", { class: "chips chips--small", "aria-label": "Tecnologias" }, list(project.technologies).map((tech) => h("li", { text: tech })))
          : null,
        projectActions(project),
        project.demoNote ? h("p", { class: "project-card__note", text: project.demoNote }) : null
      ])
    ]);
  }

  function renderProjects() {
    const all = list(projects);
    const featured = document.querySelector("[data-projects-featured]");
    const grid = document.querySelector("[data-projects-grid]");
    const more = document.querySelector("[data-projects-more]");
    const moreWrap = document.querySelector("[data-projects-more-wrap]");

    if (featured) featured.replaceChildren(...all.filter((p) => p.featured).map((p) => projectCard(p, "featured")));
    if (grid) grid.replaceChildren(...all.filter((p) => !p.featured && p.image).map((p) => projectCard(p, "default")));
    if (more) {
      const compact = all.filter((p) => !p.featured && !p.image).map((p) => projectCard(p, "compact"));
      more.replaceChildren(...compact);
      if (moreWrap) moreWrap.hidden = compact.length === 0;
    }

    const studiesList = document.querySelector("[data-studies]");
    if (studiesList) {
      const items = typeof studies !== "undefined" ? list(studies) : [];
      studiesList.replaceChildren(
        ...items.map((study) =>
          h("li", { class: "studies__item" }, [
            link(study.github, study.title, { class: "studies__name" }) || h("span", { class: "studies__name", text: study.title }),
            h("span", { class: "studies__description", text: study.description }),
            link(study.demo, ["Demo", srOnly(` de ${study.title}`)], { class: "studies__demo" })
          ])
        )
      );
      studiesList.closest(".studies").hidden = items.length === 0;
    }
  }

  function renderExperience() {
    const container = document.querySelector("[data-experience]");
    if (!container) return;
    container.replaceChildren(
      ...list(experiences).map((item) =>
        h("li", { class: "experience-item reveal" }, [
          h("div", { class: "experience-item__head" }, [
            h("h3", { class: "experience-item__role", text: item.role }),
            h("p", { class: "experience-item__company" }, link(item.link, item.company) || item.company),
            h("p", { class: "experience-item__period", text: item.period })
          ]),
          list(item.details).length
            ? h("ul", { class: "experience-item__details" }, list(item.details).map((detail) => h("li", { text: detail })))
            : null
        ])
      )
    );
  }

  function renderCertificates() {
    const container = document.querySelector("[data-certificates]");
    if (!container) return;
    container.replaceChildren(
      ...list(certificates).map((certificate) => {
        const thumb = image(certificate.image, { alt: "" });
        return h("article", { class: "certificate-card reveal" }, [
          thumb
            ? h("button", {
                class: "certificate-card__media",
                type: "button",
                "aria-label": `Ampliar certificado: ${certificate.name}`,
                onclick: (event) => openImageModal(certificate, event.currentTarget)
              }, thumb)
            : null,
          h("div", { class: "certificate-card__body" }, [
            h("h3", { class: "certificate-card__title", text: certificate.name }),
            h("p", { class: "certificate-card__meta", text: `${certificate.institution} · ${certificate.date}` }),
            h("p", { class: "certificate-card__description", text: certificate.description })
          ])
        ]);
      })
    );
  }

  function renderTimeline() {
    const container = document.querySelector("[data-timeline]");
    if (!container) return;
    container.replaceChildren(
      ...list(timeline).map((item) =>
        h("li", { class: "timeline__item reveal" }, [
          h("span", { class: "timeline__year", text: item.year }),
          h("div", null, [
            h("h3", { class: "timeline__title", text: item.title }),
            item.description ? h("p", { class: "timeline__description", text: item.description }) : null
          ])
        ])
      )
    );
  }

  function renderContact() {
    const container = document.querySelector("[data-contact-list]");
    if (!container || typeof contacts === "undefined" || !Array.isArray(contacts)) return;
    const items = contacts
      .map((item) => {
        const anchor = link(item.href, [
          icon(item.key),
          h("span", { class: "contact-card__label", text: item.label }),
          h("span", { class: "contact-card__value", text: item.value })
        ], { class: "contact-card" });
        return anchor ? h("li", null, anchor) : null;
      })
      .filter(Boolean);
    if (items.length) container.replaceChildren(...items);
  }

  function renderFooter() {
    const year = document.querySelector("[data-year]");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  /* ------------------------------------------------------------------ */
  /* Camadas (menu e modal): scroll lock, inert, focus trap, Escape      */
  /* ------------------------------------------------------------------ */

  const layers = [];
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function focusablesIn(element) {
    return Array.from(element.querySelectorAll(FOCUSABLE)).filter((node) => node.getClientRects().length > 0);
  }

  function syncLayers() {
    const top = layers[layers.length - 1];
    document.body.classList.toggle("is-scroll-locked", layers.length > 0);
    Array.from(document.body.children).forEach((child) => {
      if (child.tagName === "SCRIPT" || child.classList.contains("sprite")) return;
      child.inert = Boolean(top) && child !== top.element;
    });
  }

  function openLayer(layer) {
    if (layers.includes(layer)) return;
    clearTimeout(layer.hideTimer);
    layer.element.hidden = false;
    layers.push(layer);
    syncLayers();
    // Força o estilo inicial antes de animar a entrada.
    void layer.element.offsetWidth;
    layer.element.classList.add("is-open");
    if (layer.onOpen) layer.onOpen();
    const target = layer.initialFocus || focusablesIn(layer.element)[0];
    if (target) target.focus();
  }

  function closeLayer(layer, options) {
    const index = layers.indexOf(layer);
    if (index === -1) return;
    layers.splice(index, 1);
    layer.element.classList.remove("is-open");
    layer.hideTimer = setTimeout(() => {
      layer.element.hidden = true;
    }, reducedMotion.matches ? 0 : 300);
    syncLayers();
    if (layer.onClose) layer.onClose();
    const restore = !options || options.restoreFocus !== false;
    if (restore && layer.trigger && document.contains(layer.trigger)) layer.trigger.focus();
  }

  function trapFocus(event, element) {
    const items = focusablesIn(element);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !element.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !element.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  // Um único listener de teclado para todas as camadas.
  document.addEventListener("keydown", (event) => {
    const top = layers[layers.length - 1];
    if (!top) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeLayer(top);
    } else if (event.key === "Tab") {
      trapFocus(event, top.element);
    }
  });

  /* Menu mobile */

  function initMenu() {
    const toggle = document.querySelector("[data-menu-toggle]");
    const drawer = document.querySelector("[data-drawer]");
    const drawerList = document.querySelector("[data-drawer-list]");
    const navList = document.querySelector("[data-nav-list]");
    if (!toggle || !drawer || !drawerList || !navList) return;

    // O drawer reaproveita os links do header (uma fonte só).
    drawerList.replaceChildren(
      ...Array.from(navList.children)
        .filter((item) => !item.hidden)
        .map((item) => item.cloneNode(true))
    );

    const layer = {
      element: drawer,
      trigger: toggle,
      onOpen: () => {
        toggle.setAttribute("aria-expanded", "true");
        toggle.setAttribute("aria-label", "Fechar menu");
      },
      onClose: () => {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Abrir menu");
      }
    };

    toggle.addEventListener("click", () => {
      if (layers.includes(layer)) closeLayer(layer);
      else openLayer(layer);
    });

    drawer.querySelectorAll("[data-drawer-close]").forEach((node) => {
      node.addEventListener("click", () => closeLayer(layer));
    });

    drawerList.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeLayer(layer, { restoreFocus: false });
    });

    // Se a tela crescer até o menu do header aparecer, fecha o drawer.
    const desktop = window.matchMedia("(min-width: 68.75rem)");
    desktop.addEventListener("change", (event) => {
      if (event.matches) closeLayer(layer, { restoreFocus: false });
    });
  }

  /* Modal de imagem (certificados) */

  const modalLayer = { element: null, trigger: null };

  function initImageModal() {
    const modal = document.querySelector("[data-modal]");
    if (!modal) return;
    modalLayer.element = modal;
    modalLayer.initialFocus = modal.querySelector(".modal__close");
    modal.querySelectorAll("[data-modal-close]").forEach((node) => {
      node.addEventListener("click", () => closeLayer(modalLayer));
    });
  }

  function openImageModal(certificate, trigger) {
    const modal = modalLayer.element;
    const figure = modal && modal.querySelector("[data-modal-figure]");
    const caption = modal && modal.querySelector("[data-modal-caption]");
    const src = certificate.image && safeUrl(certificate.image.src);
    if (!figure || !caption || !src) return;

    const img = h("img", {
      class: "modal__image",
      src,
      width: certificate.image.width,
      height: certificate.image.height,
      alt: `Certificado ${certificate.name}, ${certificate.institution}`
    });
    figure.querySelector(".modal__image")?.remove();
    figure.prepend(img);
    caption.textContent = `${certificate.name} · ${certificate.institution} · ${certificate.date}`;
    modalLayer.trigger = trigger;
    openLayer(modalLayer);
  }

  /* ------------------------------------------------------------------ */
  /* Scroll: progresso, voltar ao topo, navegação ativa (1 rAF por frame) */
  /* ------------------------------------------------------------------ */

  function initScroll() {
    const progress = document.querySelector("[data-scroll-progress]");
    const backToTop = document.querySelector("[data-back-to-top]");
    const navLinks = Array.from(document.querySelectorAll(".site-nav a, .drawer a"));
    const sections = Array.from(document.querySelectorAll("main section[id]"));
    let ticking = false;
    let activeId = "";

    if (backToTop) {
      backToTop.hidden = false;
      backToTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
        const brand = document.querySelector(".brand");
        if (brand) brand.focus({ preventScroll: true });
      });
    }

    function setActive(id) {
      if (id === activeId) return;
      activeId = id;
      navLinks.forEach((anchor) => {
        if (anchor.getAttribute("href") === `#${id}`) anchor.setAttribute("aria-current", "true");
        else anchor.removeAttribute("aria-current");
      });
    }

    function update() {
      ticking = false;
      const scrollTop = window.scrollY;
      const viewport = window.innerHeight;
      const max = document.documentElement.scrollHeight - viewport;

      if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(scrollTop / max, 1) : 0})`;
      if (backToTop) backToTop.classList.toggle("is-visible", scrollTop > viewport * 0.8);

      // Seção ativa: a última cujo topo já passou de 35% da tela. Funciona
      // com seções mais altas que a tela (o threshold antigo de 0.55 falhava).
      const line = viewport * 0.35;
      let current = sections[0] ? sections[0].id : "";
      sections.forEach((section) => {
        if (section.offsetParent !== null && section.getBoundingClientRect().top <= line) current = section.id;
      });
      if (max > 0 && scrollTop >= max - 2) {
        const visible = sections.filter((section) => section.offsetParent !== null);
        if (visible.length) current = visible[visible.length - 1].id;
      }
      setActive(current);
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    // Primeiro cálculo no próximo frame: não força layout durante o init.
    requestUpdate();
  }

  /* Entrada suave dos cards */

  function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (reducedMotion.matches || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    items.forEach((item) => observer.observe(item));
  }

  /* ------------------------------------------------------------------ */
  /* 3D: cena do hero (carregada depois do load) e tilt dos cards        */
  /* ------------------------------------------------------------------ */

  function isWeakDevice() {
    const nav = window.navigator;
    const connection = nav.connection || {};
    const lowMemory = typeof nav.deviceMemory === "number" && nav.deviceMemory < 4;
    const fewCores = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency < 4;
    const saveData = connection.saveData === true || /(^|-)2g$/.test(connection.effectiveType || "");
    return lowMemory || fewCores || saveData;
  }

  // Sem criar contexto aqui: um getContext("webgl") "frio" custa dezenas de ms
  // na thread principal. O contexto de verdade nasce no worker; se falhar, o
  // worker avisa e a página fica com a versão estática.
  function canRunScene() {
    return (
      "WebGLRenderingContext" in window &&
      typeof Worker !== "undefined" &&
      typeof HTMLCanvasElement !== "undefined" &&
      "transferControlToOffscreen" in HTMLCanvasElement.prototype
    );
  }

  function initHeroScene() {
    const container = document.querySelector("[data-hero-scene]");
    if (!container) return;

    // Fallback estático: fica a rede em SVG desenhada no HTML.
    const reason = reducedMotion.matches
      ? "reduced-motion"
      : isWeakDevice()
        ? "weak-device"
        : !canRunScene()
          ? "no-webgl-or-offscreen"
          : "";
    if (reason) {
      container.dataset.fallback = reason;
      return;
    }

    let scene = null;
    const start = () => {
      import(new URL("js/hero-3d.js", document.baseURI).href)
        .then((module) => module.startHeroScene(container))
        .then((instance) => {
          scene = instance;
          container.dataset.scene = "running";
        })
        .catch((error) => {
          if (!container.dataset.fallback) container.dataset.fallback = "error";
          console.warn("[portfolio] Cena 3D desativada; usando a versão estática.", error && error.message);
        });
    };

    // Se o usuário ativar reduced-motion com a página aberta, a cena para.
    reducedMotion.addEventListener("change", (event) => {
      if (event.matches && scene) {
        scene.stop();
        scene = null;
        container.dataset.fallback = "reduced-motion";
      }
    });

    const whenIdle = (callback) =>
      "requestIdleCallback" in window ? window.requestIdleCallback(callback, { timeout: 2500 }) : window.setTimeout(callback, 1200);

    if (document.readyState === "complete") whenIdle(start);
    else window.addEventListener("load", () => whenIdle(start), { once: true });
  }

  // Tilt 3D em CSS: o JS só escreve --tilt-x/--tilt-y; o CSS aplica o
  // transform apenas com (hover: hover) e (pointer: fine).
  function initTilt() {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!finePointer.matches || reducedMotion.matches) return;

    document.querySelectorAll("[data-tilt]").forEach((card) => {
      const maxDeg = card.classList.contains("project-card--featured") ? 2.5 : 6;
      let rect = null;
      let frame = 0;

      const reset = () => {
        window.cancelAnimationFrame(frame);
        rect = null;
        card.classList.remove("is-tilting");
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
      };

      card.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse") return;
        rect = card.getBoundingClientRect();
        card.classList.add("is-tilting");
      });

      card.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") return;
        if (!rect) rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(() => {
          card.style.setProperty("--tilt-x", `${(-y * maxDeg * 2).toFixed(2)}deg`);
          card.style.setProperty("--tilt-y", `${(x * maxDeg * 2).toFixed(2)}deg`);
        });
      });

      card.addEventListener("pointerleave", reset);
      window.addEventListener("scroll", () => { rect = null; }, { passive: true });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Init protegido: uma seção com erro some, o resto continua.          */
  /* ------------------------------------------------------------------ */

  function hideSection(id) {
    const section = document.getElementById(id);
    if (section) section.hidden = true;
    document.querySelectorAll(`a[href="#${id}"]`).forEach((anchor) => {
      const item = anchor.closest("li");
      if (item) item.hidden = true;
    });
  }

  function run(name, task, sectionId) {
    try {
      task();
    } catch (error) {
      console.error(`[portfolio] Falha em "${name}":`, error);
      if (sectionId) hideSection(sectionId);
    }
  }

  function init() {
    if (typeof profile === "undefined") {
      // Sem data.js: fica a versão estática (hero e contato), como sem JS.
      console.error("[portfolio] data.js não carregou; exibindo só o conteúdo estático.");
      root.classList.replace("js", "no-js");
      return;
    }

    // Se um global do data.js faltar ou vier quebrado, o ReferenceError/TypeError
    // cai no run() e só aquela seção some.
    run("hero", renderHero);
    run("sobre", renderAbout, "about");
    run("habilidades", renderSkills, "skills");
    run("projetos", renderProjects, "projects");
    run("experiência", renderExperience, "experience");
    run("certificados", renderCertificates, "certificates");
    run("linha do tempo", renderTimeline, "timeline");
    run("contato", renderContact);
    run("rodapé", renderFooter);

    run("menu", initMenu);
    run("modal", initImageModal);
    run("scroll", initScroll);
    run("reveal", initReveal);
    run("tilt", initTilt);
    run("cena 3D", initHeroScene);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
