/* ÉTHER — sacola de demonstração, painéis e áudio sintetizado. */
(() => {
  "use strict";
  const unitPrice = 280;
  const currency = "€";
  const storageKey = "ether-01";
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const dialog = $("dialog");
  const title = $("#panelTitle");
  const quantity = { product: 1, bag: 0 };
  let selectedPanel = "";

  function readBag() {
    try {
      const number = Number(localStorage.getItem(storageKey));
      return Number.isSafeInteger(number) && number > 0 ? number : 0;
    } catch {
      return 0;
    }
  }

  function update() {
    const count = quantity.bag;
    $("#count").textContent = String(count);
    $("#subtotal").textContent = currency + unitPrice * count;
    $("#empty").hidden = count > 0;
    $("#cart").hidden = !count;
    if (selectedPanel === "Bag") title.textContent = "Bag (" + count + ")";
    all("[data-quantity]").forEach((group) => {
      const value = quantity[group.dataset.quantity] || 1;
      group.querySelector("output").value = String(value);
      group.querySelector('[data-change="-1"]').disabled = value <= 1;
    });
  }

  function saveBag(value) {
    quantity.bag = value;
    try {
      localStorage.setItem(storageKey, String(value));
    } catch {
      $("#storageNote").textContent =
        "This bag lasts for this session. Checkout is unavailable in this edition.";
    }
    update();
  }

  function openPanel(name) {
    selectedPanel = name;
    title.textContent = name;
    all("[data-section]").forEach((node) => {
      node.hidden = node.dataset.section !== name;
    });
    update();
    dialog.showModal();
    document.body.classList.add("open");
    dialog.scrollTop = 0;
  }

  all("[data-panel]").forEach((button) => {
    button.addEventListener("click", () => openPanel(button.dataset.panel));
  });
  dialog.addEventListener("close", () => document.body.classList.remove("open"));
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  $("#close").addEventListener("click", () => dialog.close());
  $("#continue").addEventListener("click", () => dialog.close());
  all("[data-price]").forEach((label) => {
    label.textContent = currency + unitPrice;
  });
  all("[data-change]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.closest("[data-quantity]").dataset.quantity;
      const value = Math.max(1, quantity[key] + Number(button.dataset.change));
      if (key === "bag") saveBag(value);
      else {
        quantity.product = value;
        update();
      }
    });
  });
  $("#add").addEventListener("click", () => {
    const count = quantity.product + quantity.bag;
    quantity.product = 1;
    saveBag(count);
    openPanel("Bag");
  });
  $(".remove").addEventListener("click", () => {
    saveBag(0);
    $("#empty button").focus();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) {
      quantity.bag = readBag();
      update();
    }
  });
  quantity.bag = readBag();
  update();

  // O som só começa depois do primeiro clique no controle de áudio.
  const audioButton = $(".audio");
  let context = null;
  [4, 10, 15, 7, 12, 5].forEach((height, index) => {
    const bar = document.createElement("i");
    bar.style.height = height + "px";
    bar.style.animationDelay = 0.17 * index + "s";
    $(".bars").append(bar);
  });
  function createSound() {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain();
    master.gain.value = 0.052;
    master.connect(ctx.destination);
    [73.42, 110.05, 146.98, 220, 293.72, 440.3].forEach((frequency, index) => {
      const tone = ctx.createOscillator(),
        level = ctx.createGain();
      const mod = ctx.createOscillator(),
        depth = ctx.createGain();
      tone.frequency.value = frequency;
      mod.frequency.value = 0.037 + 0.018 * index;
      level.gain.value = 0.34 / (1 + index * 0.45);
      depth.gain.value = level.gain.value * 0.86;
      mod.connect(depth).connect(level.gain);
      tone.connect(level).connect(master);
      tone.start();
      mod.start();
    });
    return ctx;
  }
  audioButton.addEventListener("click", async () => {
    const enabled = audioButton.getAttribute("aria-pressed") !== "true";
    try {
      context ??= createSound();
      if (enabled) await context.resume();
      else await context.suspend();
      const label = enabled ? "Sound On" : "Sound Off";
      audioButton.setAttribute("aria-pressed", enabled);
      audioButton.setAttribute("aria-label", label);
      $("#soundText").textContent = label;
    } catch {
      audioButton.disabled = true;
      audioButton.setAttribute("aria-label", "Sound unavailable");
      $("#soundText").textContent = "Sound unavailable";
    }
  });
})();
