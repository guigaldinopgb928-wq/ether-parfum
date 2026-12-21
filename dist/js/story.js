/* ÉTHER — roteiro, câmera, gestos e navegação.
   A faixa de rolagem ocupa 0…1. Cada capítulo tem um início e um ponto de visita. */
(() => {
  "use strict";
  const chapters = [
    { name: "The Invisible", start: 0, visit: 0 },
    { name: "The Formation", start: 0.15, visit: 0.237 },
    { name: "The Object", start: 0.32, visit: 0.354 },
    { name: "Inside the Essence", start: 0.5, visit: 0.61 },
    { name: "The Awakening", start: 0.72, visit: 0.848 },
    { name: "The Acquisition", start: 0.88, visit: 0.94 },
  ];
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const body = document.body;
  const canvas = $("#world"),
    film = $("#film"),
    footer = $("#footer");
  const loader = $("#load"),
    percent = $("#percent");
  const ring = $("#ring"),
    dot = $("#dot");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const header = $("header");
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const fade = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));
  const root = document.documentElement;
  const layout = matchMedia("(max-aspect-ratio: 98/100), (max-width: 739px) and (min-height: 571px)");
  const portrait = () => layout.matches;
  const spray = $("#spray"),
    buy = $(".buy"),
    purchase = $(".purchase"),
    rail = $(".rail");
  const vv = window.visualViewport;
  let width = 0,
    height = 0,
    stableH = 0,
    footerHeight = 0;
  let range = 1,
    targetP = 0,
    resizeRequest = 0,
    resizeTimeout = 0,
    viewportRevision = 0;
  let scene = null;
  function recordScroll() {
    targetP = clamp(scrollY / range);
  }
  function measureViewport() {
    resizeRequest = 0;
    // O zoom de acessibilidade fica a cargo do navegador.
    const zoomed = vv && Math.abs(vv.scale - 1) > 0.02;
    if (zoomed && width) return;
    const nextW = Math.max(1, Math.round((!zoomed && vv?.width) || innerWidth));
    const nextH = Math.max(1, Math.round((!zoomed && vv?.height) || innerHeight));
    const first = !width;
    const rotated = !first && (width > height) !== (nextW > nextH);
    const resized =
      Math.abs(nextW - width) > 1 || rotated || Math.abs(nextH - stableH) > Math.max(180, stableH * 0.32);
    const before = targetP;
    if (first || resized) {
      stableH = nextH;
      root.style.setProperty("--stable-h", stableH + "px");
    }
    width = nextW;
    height = nextH;
    root.style.setProperty("--view-w", width + "px");
    root.style.setProperty("--view-h", height + "px");
    root.style.setProperty("--layout-h", innerHeight + "px");
    const parent = portrait() ? buy : purchase;
    if (spray.parentNode !== parent) parent.append(spray);
    range = Math.max(1, Math.round(stableH * 15.5));
    if (first || !window.ResizeObserver) footerHeight = footer.offsetHeight;
    if (resized && !first) scrollTo(0, before * range);
    recordScroll();
    viewportRevision++;
    scene?.resize(width, height, first || rotated);
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      scene?.resize(width, height);
      viewportRevision++;
    }, 145);
  }
  function requestResize() {
    if (!resizeRequest) resizeRequest = requestAnimationFrame(measureViewport);
  }
  window.addEventListener("resize", requestResize, { passive: true });
  vv?.addEventListener("resize", requestResize, { passive: true });
  layout.addEventListener("change", requestResize);
  window.addEventListener("scroll", recordScroll, { passive: true });
  window.addEventListener("pageshow", requestResize);
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      const measured = footer.offsetHeight;
      if (footerHeight !== measured) {
        footerHeight = measured;
        viewportRevision++;
      }
    }).observe(footer);
  }
  measureViewport();
  const cues = all("[data-cue]").map((node) => ({
    node,
    range: node.dataset.cue.split(" ").map(Number),
    alpha: -1,
    side: 0,
  }));

  // O frasco, a abertura e os logotipos usam os mesmos contornos.
  if (window.Ether3D?.markPaths) {
    const ns = "http://www.w3.org/2000/svg";
    const logo = document.createElementNS(ns, "svg");
    logo.setAttribute("viewBox", "0 -56 995 260");
    logo.setAttribute("role", "img");
    logo.setAttribute("aria-label", "ÉTHER");
    logo.setAttribute("class", "mark");
    logo.setAttribute("fill", "currentColor");
    for (const [offset, d] of window.Ether3D.markPaths) {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      path.setAttribute("transform", "translate(" + offset + ")");
      path.setAttribute("fill-rule", "evenodd");
      logo.append(path);
    }
    all("[data-logo]").forEach((node) => node.replaceWith(logo.cloneNode(true)));
  }
  for (let i = 0; i < 32; i++) {
    const particle = document.createElement("i");
    particle.style.setProperty("--i", i);
    $(".orbit").append(particle);
  }
  for (let column = 0; column < 5; column++) {
    for (let row = 0; row <= column; row++) {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", 4 + column * 5);
      circle.setAttribute("cy", 11 - 2 * column + 4 * row);
      circle.setAttribute("r", 1.5 - 0.18 * column);
      $("#spray svg").append(circle);
    }
  }

  const railButtons = chapters.map(({ name, visit }, index) => {
    const button = document.createElement("button");
    button.setAttribute("aria-label", name);
    button.dataset.go = visit;
    const tooltip = document.createElement("span");
    tooltip.textContent = name;
    button.append(tooltip);
    $(".rail").append(button);
    const entry = document.createElement("button");
    entry.dataset.go = visit;
    const number = document.createElement("small");
    number.textContent = "0" + (index + 1);
    entry.append(number, name);
    $(".menuLinks").append(entry);
    return button;
  });
  let chapter = -1;
  function setChapter(p) {
    let index = chapters.length - 1;
    while (index && p < chapters[index].start) index--;
    if (index === chapter) return;
    chapter = index;
    $("#number").textContent = "0" + (index + 1);
    $(".chapter .name").textContent = chapters[index].name;
    railButtons.forEach((node, i) => node.setAttribute("aria-current", i === index));
  }

  let animation = 0;
  function go(target) {
    cancelAnimationFrame(animation);
    const from = targetP,
      start = performance.now();
    const duration = motion.matches ? 0 : 550 + Math.abs(target - from) * (target === 0 ? 5500 : 1870);
    function move(now) {
      const amount = duration ? smooth(0, duration, now - start) : 1;
      targetP = from + (target - from) * amount;
      scrollTo(0, range * targetP);
      if (amount < 1) animation = requestAnimationFrame(move);
    }
    animation = requestAnimationFrame(move);
  }
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    window.addEventListener(event, () => cancelAnimationFrame(animation), { passive: true });
  }
  document.addEventListener("click", (event) => {
    const jump = event.target.closest("[data-go]");
    if (!jump) return;
    $("dialog[open]")?.close();
    body.classList.remove("open");
    go(Number(jump.dataset.go));
  });

  // Movimento do cursor e inércia do frasco.
  let p = targetP,
    spin = 0,
    velocity = 0,
    spraying = 0,
    dragging = false;
  let mx = 0,
    my = 0,
    x = 0,
    y = 0,
    rx = 0,
    ry = 0,
    lastDrag = 0,
    magnet = null;
  function overBottle() {
    const center = p < 0.49 || portrait() ? 0.5 : 0.3;
    return (
      ((p > 0.305 && p < 0.47) || (p > 0.903 && p < 0.972)) &&
      Math.abs(x / width - center) < Math.min(0.42, (0.23 * height) / width) &&
      y > 0.12 * height &&
      y < (p > 0.9 && portrait() ? 0.48 : 0.86) * height
    );
  }
  canvas.addEventListener("pointerdown", (event) => {
    x = event.clientX;
    y = event.clientY;
    if (!overBottle() || !scene || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    dragging = true;
    velocity = 0;
    lastDrag = event.timeStamp;
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(event, () => {
      dragging = false;
    });
  }
  window.addEventListener("pointermove", (event) => {
    if (!event.isPrimary || (event.pointerType === "touch" && !dragging)) return;
    if (dragging) {
      const delta = (event.clientX - x) * 0.011;
      spin += delta;
      velocity = Math.min(7, Math.max(-7, (delta * 1000) / Math.max(12, event.timeStamp - lastDrag)));
      lastDrag = event.timeStamp;
    }
    x = event.clientX;
    y = event.clientY;
    if (event.pointerType === "touch" || motion.matches || !finePointer.matches) return;
    const target = event.target.closest("header button,.invitation,.primary");
    if (magnet !== target) magnet?.style.removeProperty("translate");
    magnet = target;
    if (magnet) {
      const box = magnet.getBoundingClientRect();
      magnet.style.translate =
        (x - box.x - box.width / 2) * 0.084 + "px " + (y - box.y - box.height / 2) * 0.14 + "px";
    }
    if (!body.classList.contains("cursor")) {
      rx = x;
      ry = y;
    }
    body.classList.add("cursor");
    dot.style.transform = "translate(" + x + "px," + y + "px)";
    ring.classList.toggle("hover", !!event.target.closest("button,a,summary"));
  });
  document.documentElement.addEventListener("pointerleave", () => body.classList.remove("cursor"));
  $("#spray").addEventListener("click", () => {
    spraying = performance.now();
  });

  // Imagens locais para navegadores sem WebGL 2 ou em caso de perda de contexto.
  const stills = [
    [0.14, "hero"],
    [0.29, "cloud"],
    [0.5, "bottle"],
    [0.58, "citrus"],
    [0.65, "iris"],
    [0.73, "wood"],
    [0.818, "vortex"],
    [0.88, "mist"],
    [Infinity, "shop"],
  ];
  function showStill() {
    const current = stills.find(([until]) => p < until)[1];
    // Em telas quase quadradas a imagem panorâmica preserva a proporção da marca.
    const tall = current === "hero" ? width / height < 0.78 : portrait();
    const name = current + (tall ? "-portrait" : "");
    if (canvas.dataset.frame === name) return;
    canvas.dataset.frame = name;
    const path = "stills/" + name + ".webp";
    film.style.setProperty("--still", 'url("' + (window.ETHER_STILLS?.[path] || path) + '")');
  }
  function fallback() {
    scene = null;
    body.classList.add("fallback");
    showStill();
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    fallback();
  });
  canvas.addEventListener("webglcontextrestored", async () => {
    if (!window.Ether3D || scene) return;
    try {
      const restored = window.Ether3D.world(canvas);
      await restored.ready;
      restored.resize(width, height);
      scene = restored;
      body.classList.remove("fallback");
      film.style.removeProperty("--still");
      delete canvas.dataset.frame;
      viewportRevision++;
    } catch {
      fallback();
    }
  });

  let lastP = -1,
    lastReveal = -1,
    lastRevision = -1,
    lastSpray,
    lastEnd = -1,
    lastShade = -1;
  let previousScene = "";
  function renderOverlay(reveal) {
    if (lastSpray !== !!spraying) {
      lastSpray = !!spraying;
      spray.setAttribute("aria-pressed", lastSpray);
    }
    if (reveal !== lastReveal) {
      lastReveal = reveal;
      body.style.setProperty("--ready", reveal);
      loader.style.setProperty("--converge", 1 - reveal);
      loader.style.opacity = 1 - reveal;
      loader.hidden = reveal === 1;
    }
    const resized = lastRevision !== viewportRevision;
    if (p === lastP && !resized) return;
    lastP = p;
    lastRevision = viewportRevision;
    setChapter(p);
    body.classList.toggle("day", p > 0.804);
    const shade = Math.max(fade(0.14, 0.19, 0.208, 0.238, p), fade(0.38, 0.48, 0.79, 0.808, p));
    if (shade !== lastShade) {
      header.style.setProperty("--shade", shade);
      lastShade = shade;
    }
    rail.style.setProperty("--read", 100 * p + "%");
    const end = clamp((p - 0.967) / 0.033);
    if (lastEnd !== end || resized) {
      film.style.transform = end ? "translateY(" + -end * footerHeight + "px)" : "none";
      footer.style.transform = "translateY(" + (1 - end) * 100 + "%)";
      footer.inert = end < 0.18;
      body.classList.toggle("end", end > 0.18);
      lastEnd = end;
    }
    for (const cue of cues) {
      const { node, range } = cue;
      const alpha = fade(range[0], range[1], range[2], range[3], p);
      const side = p < range[2] ? -22 : 28;
      if (cue.alpha === alpha && !resized && cue.side === side) continue;
      cue.alpha = alpha;
      cue.side = side;
      if (node.inert !== alpha < 0.22) node.inert = alpha < 0.22;
      node.style.opacity = alpha;
      node.style.visibility = alpha < 0.001 ? "hidden" : "visible";
      if (node.classList.contains("float")) {
        node.style.translate = motion.matches ? "none" : (1 - alpha) * side + "px 0";
      }
    }
  }

  let start = 0,
    last = 0,
    elapsed = 0;
  motion.addEventListener("change", () => {
    viewportRevision++;
    body.classList.remove("cursor");
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      last = performance.now();
      requestResize();
    }
  });
  function frame(now) {
    const dt = Math.min(0.12, Math.max(0, (now - last) / 1000));
    last = now;
    const still = motion.matches;
    const reveal = still ? 1 : smooth(0, 770, now - start);
    if (!still) elapsed += dt;
    const destination = targetP,
      difference = destination - p;
    p = still || Math.abs(difference) < 0.00007 ? destination : p + difference * (1 - Math.exp(-15 * dt));
    const ease = 1 - Math.exp(-8 * dt);
    if (!dragging) {
      if (still || Math.abs(velocity) < 0.001) velocity = 0;
      spin += velocity * dt;
      velocity *= Math.exp(-4 * dt);
      if (Math.abs(difference) > 0.0004 || p < 0.3 || (p > 0.47 && p < 0.9) || spraying) {
        spin = still || Math.abs(spin) < 0.0001 ? 0 : Math.atan2(Math.sin(spin), Math.cos(spin)) * (1 - ease);
        velocity *= 1 - ease;
      }
    }
    if (!still && body.classList.contains("cursor")) {
      mx += ((x / width - 0.5) * 2 - mx) * ease;
      my += ((0.5 - y / height) * 2 - my) * ease;
      rx += (x - rx) * Math.min(1, dt * 15);
      ry += (y - ry) * Math.min(1, dt * 15);
      ring.style.transform = "translate(" + rx + "px," + ry + "px)";
      ring.classList.toggle(
        "drag",
        !!scene && (dragging || (overBottle() && !ring.classList.contains("hover"))),
      );
    }
    if (now - spraying > 2400 || p < 0.88) spraying = 0;
    const shot = spraying ? (now - spraying) / 1000 : 0;
    if (scene) {
      const key = still ? [viewportRevision, p, spin, shot].join("|") : "";
      if (!key || key !== previousScene) {
        try {
          scene.frame({ p, t: elapsed, dt, intro: reveal, mx, my, spin, velocity, shot, still });
        } catch (error) {
          console.warn("Switching to stills", error);
          fallback();
        }
      }
      previousScene = key;
    } else showStill();
    renderOverlay(reveal);
    requestAnimationFrame(frame);
  }

  async function startExperience() {
    percent.textContent = "57";
    await new Promise(requestAnimationFrame);
    try {
      const params = new URLSearchParams(location.search);
      if (params.has("stills") || !window.Ether3D) fallback();
      else scene = window.Ether3D.world(canvas);
      percent.textContent = "90";
      await Promise.all([document.fonts.ready, scene?.ready]);
      measureViewport();
      scene?.resize(width, height);
    } catch (error) {
      console.warn("Using the still edition", error);
      fallback();
    }
    percent.textContent = "100";
    start = last = performance.now();
    requestAnimationFrame(frame);
  }
  startExperience();
})();
