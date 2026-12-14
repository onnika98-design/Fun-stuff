// Main Application State, UI Wiring, 360° Turntable & Interactions

(function () {
  const { TREE_TYPES, ORNAMENT_TYPES, STREAMER_TYPES, getColorName, hsl } = window.TreeEngine;
  const { ART_STYLES, renderStyledFrame } = window.ArtStyles;

  const DEFAULT_STATE = {
    treeType: 0,
    treeHue: 138,
    treeFrost: 20,
    ornamentType: 0,
    ornamentColor: 0,
    ornamentDensity: 65,
    streamerType: 1,
    streamerColor: 44,
    streamerTurns: 5,
    angle: 0,
    spin360: false,
    zoom: 1.0,
    lightsOn: true,
    snowOn: true,
    artStyle: "classic"
  };

  let state = { ...DEFAULT_STATE };

  // DOM Elements
  const canvas = document.getElementById("tree-canvas");
  const ctx = canvas.getContext("2d");
  const stageEl = document.getElementById("canvas-stage");

  const toggle360Top = document.getElementById("toggle-360-input");
  const toggle360Side = document.getElementById("toggle-360-side");
  const spinStatusText = document.getElementById("spin-status-text");
  const angleReadoutTop = document.getElementById("angle-readout");

  const sliderAngle = document.getElementById("slider-angle");
  const valAngle = document.getElementById("val-angle");

  const sliderTreeType = document.getElementById("slider-tree-type");
  const valTreeType = document.getElementById("val-tree-type");
  const sliderTreeHue = document.getElementById("slider-tree-hue");
  const valTreeHue = document.getElementById("val-tree-hue");
  const swatchTree = document.getElementById("swatch-tree");
  const sliderTreeFrost = document.getElementById("slider-tree-frost");
  const valTreeFrost = document.getElementById("val-tree-frost");

  const sliderOrnType = document.getElementById("slider-ornament-type");
  const valOrnType = document.getElementById("val-ornament-type");
  const sliderOrnColor = document.getElementById("slider-ornament-color");
  const valOrnColor = document.getElementById("val-ornament-color");
  const swatchOrnament = document.getElementById("swatch-ornament");
  const sliderOrnDensity = document.getElementById("slider-ornament-density");
  const valOrnDensity = document.getElementById("val-ornament-density");

  const sliderStreamerType = document.getElementById("slider-streamer-type");
  const valStreamerType = document.getElementById("val-streamer-type");
  const sliderStreamerColor = document.getElementById("slider-streamer-color");
  const valStreamerColor = document.getElementById("val-streamer-color");
  const swatchStreamer = document.getElementById("swatch-streamer");
  const sliderStreamerTurns = document.getElementById("slider-streamer-turns");
  const valStreamerTurns = document.getElementById("val-streamer-turns");

  const hudTreeType = document.getElementById("hud-tree-type");
  const hudArtStyle = document.getElementById("hud-art-style");
  const artStyleBar = document.getElementById("art-style-bar");
  const artStyleCounter = document.getElementById("art-style-counter");

  const btnLights = document.getElementById("btn-lights-toggle");
  const btnSnow = document.getElementById("btn-snow-toggle");
  const btnRandomize = document.getElementById("btn-randomize");
  const btnReset = document.getElementById("btn-reset");
  const btnExport = document.getElementById("btn-export");

  // Build 10-option Art Style Bar
  function buildArtStyleBar() {
    artStyleBar.innerHTML = "";
    ART_STYLES.forEach((style, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "art-style-btn";
      btn.dataset.styleId = style.id;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", style.id === state.artStyle ? "true" : "false");

      const swatch = document.createElement("span");
      swatch.className = "art-chip-swatch";
      swatch.style.background = style.swatch;
      swatch.textContent = style.icon;

      const textWrap = document.createElement("span");
      textWrap.className = "art-chip-text";

      const num = document.createElement("span");
      num.className = "art-chip-num";
      num.textContent = `Style ${index + 1}`;

      const name = document.createElement("span");
      name.className = "art-chip-name";
      name.textContent = style.name;

      textWrap.appendChild(num);
      textWrap.appendChild(name);
      btn.appendChild(swatch);
      btn.appendChild(textWrap);

      btn.addEventListener("click", () => {
        state.artStyle = style.id;
        syncUI();
      });

      artStyleBar.appendChild(btn);
    });
  }

  function syncUI() {
    const treeCfg = TREE_TYPES[state.treeType];
    const ornCfg = ORNAMENT_TYPES[state.ornamentType];
    const strCfg = STREAMER_TYPES[state.streamerType];
    const styleIdx = ART_STYLES.findIndex((s) => s.id === state.artStyle);
    const activeStyle = ART_STYLES[styleIdx] || ART_STYLES[0];

    // 360 controls
    toggle360Top.checked = state.spin360;
    toggle360Side.checked = state.spin360;
    spinStatusText.textContent = state.spin360 ? "On" : "Off";

    const roundedAngle = Math.round(((state.angle % 360) + 360) % 360);
    sliderAngle.value = roundedAngle;
    valAngle.textContent = `${roundedAngle}°`;
    angleReadoutTop.textContent = `${roundedAngle}°`;

    // Tree controls
    sliderTreeType.value = state.treeType;
    valTreeType.textContent = treeCfg.name;
    hudTreeType.textContent = treeCfg.name;

    sliderTreeHue.value = state.treeHue;
    valTreeHue.textContent = getColorName(state.treeHue);
    swatchTree.style.background = hsl(state.treeHue, 70, 42);

    sliderTreeFrost.value = state.treeFrost;
    valTreeFrost.textContent = `${state.treeFrost}%`;

    // Ornament controls
    sliderOrnType.value = state.ornamentType;
    valOrnType.textContent = ornCfg.name;

    sliderOrnColor.value = state.ornamentColor;
    if (state.ornamentColor <= 4) {
      valOrnColor.textContent = "Festive Mix";
      swatchOrnament.style.background =
        "conic-gradient(#ef4444, #eab308, #3b82f6, #10b981, #ec4899, #ef4444)";
    } else {
      valOrnColor.textContent = getColorName(state.ornamentColor);
      swatchOrnament.style.background = hsl(state.ornamentColor, 85, 55);
    }

    sliderOrnDensity.value = state.ornamentDensity;
    valOrnDensity.textContent = `${state.ornamentDensity}%`;

    // Streamer controls
    sliderStreamerType.value = state.streamerType;
    valStreamerType.textContent = strCfg.name;

    sliderStreamerColor.value = state.streamerColor;
    valStreamerColor.textContent = getColorName(state.streamerColor);
    swatchStreamer.style.background = hsl(state.streamerColor, 85, 58);
    sliderStreamerColor.disabled = state.streamerType === 0;
    sliderStreamerTurns.disabled = state.streamerType === 0;

    sliderStreamerTurns.value = state.streamerTurns;
    valStreamerTurns.textContent = `${state.streamerTurns} loops`;

    // Quick stage buttons
    btnLights.setAttribute("aria-pressed", String(state.lightsOn));
    btnLights.textContent = `✨ Lights: ${state.lightsOn ? "On" : "Off"}`;
    btnSnow.setAttribute("aria-pressed", String(state.snowOn));
    btnSnow.textContent = `❄️ Snow: ${state.snowOn ? "On" : "Off"}`;

    // Art style bar
    hudArtStyle.textContent = activeStyle.name;
    artStyleCounter.textContent = `${styleIdx + 1} / ${ART_STYLES.length}`;
    artStyleBar.querySelectorAll(".art-style-btn").forEach((el) => {
      const active = el.dataset.styleId === state.artStyle;
      el.classList.toggle("active", active);
      el.setAttribute("aria-checked", active ? "true" : "false");
      if (active && window.innerWidth <= 768) {
        el.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
      }
    });
  }

  // Bind slider and toggle events
  function setSpin360(enabled) {
    state.spin360 = enabled;
    syncUI();
  }

  toggle360Top.addEventListener("change", (e) => setSpin360(e.target.checked));
  toggle360Side.addEventListener("change", (e) => setSpin360(e.target.checked));

  sliderAngle.addEventListener("input", (e) => {
    state.angle = Number(e.target.value);
    syncUI();
  });

  sliderTreeType.addEventListener("input", (e) => {
    state.treeType = Number(e.target.value);
    syncUI();
  });
  sliderTreeHue.addEventListener("input", (e) => {
    state.treeHue = Number(e.target.value);
    syncUI();
  });
  sliderTreeFrost.addEventListener("input", (e) => {
    state.treeFrost = Number(e.target.value);
    syncUI();
  });

  sliderOrnType.addEventListener("input", (e) => {
    state.ornamentType = Number(e.target.value);
    syncUI();
  });
  sliderOrnColor.addEventListener("input", (e) => {
    state.ornamentColor = Number(e.target.value);
    syncUI();
  });
  sliderOrnDensity.addEventListener("input", (e) => {
    state.ornamentDensity = Number(e.target.value);
    syncUI();
  });

  sliderStreamerType.addEventListener("input", (e) => {
    state.streamerType = Number(e.target.value);
    syncUI();
  });
  sliderStreamerColor.addEventListener("input", (e) => {
    state.streamerColor = Number(e.target.value);
    syncUI();
  });
  sliderStreamerTurns.addEventListener("input", (e) => {
    state.streamerTurns = Number(e.target.value);
    syncUI();
  });

  btnLights.addEventListener("click", () => {
    state.lightsOn = !state.lightsOn;
    syncUI();
  });
  btnSnow.addEventListener("click", () => {
    state.snowOn = !state.snowOn;
    syncUI();
  });

  btnReset.addEventListener("click", () => {
    state = { ...DEFAULT_STATE };
    syncUI();
  });

  btnRandomize.addEventListener("click", () => {
    state.treeType = Math.floor(Math.random() * TREE_TYPES.length);
    state.treeHue = Math.floor(Math.random() * 360);
    state.treeFrost = Math.floor(Math.random() * 75);
    state.ornamentType = Math.floor(Math.random() * ORNAMENT_TYPES.length);
    state.ornamentColor = Math.random() < 0.35 ? 0 : Math.floor(Math.random() * 360);
    state.ornamentDensity = 35 + Math.floor(Math.random() * 65);
    state.streamerType = 1 + Math.floor(Math.random() * (STREAMER_TYPES.length - 1));
    state.streamerColor = Math.floor(Math.random() * 360);
    state.streamerTurns = 3 + Math.floor(Math.random() * 6);
    state.artStyle = ART_STYLES[Math.floor(Math.random() * ART_STYLES.length)].id;
    syncUI();
  });

  btnExport.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = `christmas-tree-${state.artStyle}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  });

  // Mobile category tab switching
  const mobileTabs = document.getElementById("mobile-tabs");
  const tabPanels = document.querySelectorAll("[data-tab-panel]");

  if (mobileTabs) {
    mobileTabs.querySelectorAll(".mobile-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.dataset.tab;
        mobileTabs.querySelectorAll(".mobile-tab").forEach((b) => {
          const isTarget = b === tabBtn;
          b.classList.toggle("active", isTarget);
          b.setAttribute("aria-selected", isTarget ? "true" : "false");
        });
        tabPanels.forEach((panel) => {
          panel.classList.toggle("is-active-tab", panel.dataset.tabPanel === target);
        });
      });
    });
  }

  // Adaptive hint copy for touch/phone vs desktop
  const dragHintEl = document.getElementById("drag-hint");
  function updateGestureHint() {
    if (!dragHintEl) return;
    const isTouch = window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 768;
    dragHintEl.textContent = isTouch
      ? "Swipe to orbit 360° · Pinch to zoom · Double-tap to spin"
      : "Drag horizontally to orbit 360° · Scroll to zoom";
  }
  updateGestureHint();
  window.addEventListener("resize", updateGestureHint);

  // Orbit 360° (1-finger/mouse drag) + Pinch-to-Zoom (2 fingers) + Double-tap spin
  const activePointers = new Map();
  let dragging = false;
  let lastX = 0;
  let lastPinchDist = null;
  let lastTapTime = 0;
  let downX = 0;
  let downY = 0;

  function getPinchDistance() {
    const pts = Array.from(activePointers.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  stageEl.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    stageEl.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      dragging = true;
      lastX = e.clientX;
      downX = e.clientX;
      downY = e.clientY;
      lastPinchDist = null;
    } else if (activePointers.size === 2) {
      dragging = false;
      lastPinchDist = getPinchDistance();
    }
  });

  stageEl.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2) {
      const dist = getPinchDistance();
      if (dist && lastPinchDist) {
        const delta = (dist - lastPinchDist) * 0.0045;
        state.zoom = Math.max(0.7, Math.min(1.45, state.zoom + delta));
      }
      lastPinchDist = dist;
      return;
    }

    if (dragging && activePointers.size === 1) {
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      state.angle = (state.angle + dx * 0.65 + 360) % 360;
      syncUI();
    }
  });

  function handlePointerEnd(e) {
    const wasSingleTap =
      activePointers.has(e.pointerId) &&
      activePointers.size === 1 &&
      Math.hypot(e.clientX - downX, e.clientY - downY) < 8;

    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      lastPinchDist = null;
    }
    if (activePointers.size === 1) {
      const remaining = Array.from(activePointers.values())[0];
      lastX = remaining.x;
      dragging = true;
    } else {
      dragging = false;
    }

    // Double-tap on stage toggles 360° spin
    if (wasSingleTap && e.type === "pointerup") {
      const now = performance.now();
      if (now - lastTapTime < 300) {
        setSpin360(!state.spin360);
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    }
  }

  stageEl.addEventListener("pointerup", handlePointerEnd);
  stageEl.addEventListener("pointercancel", handlePointerEnd);

  stageEl.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.06 : 0.06;
      state.zoom = Math.max(0.7, Math.min(1.45, state.zoom + delta));
    },
    { passive: false }
  );

  // Animation loop
  let lastTs = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (state.spin360 && !dragging) {
      state.angle = (state.angle + dt * 48) % 360;
      const rounded = Math.round(state.angle);
      sliderAngle.value = rounded;
      valAngle.textContent = `${rounded}°`;
      angleReadoutTop.textContent = `${rounded}°`;
    }

    renderStyledFrame(ctx, canvas.width, canvas.height, state, now / 1000);
    requestAnimationFrame(animate);
  }

  buildArtStyleBar();
  syncUI();
  requestAnimationFrame(animate);
})();
