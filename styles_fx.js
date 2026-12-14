// 10 Art Style Renderers & Post-Processing Effects

(function (global) {
  const ART_STYLES = [
    { id: "classic", name: "Classic 3D", icon: "✨", swatch: "linear-gradient(135deg, #1d3557, #10b981)" },
    { id: "vintage", name: "Vintage Print", icon: "📜", swatch: "linear-gradient(135deg, #efe4cc, #9f2d20)" },
    { id: "ceramic", name: "Glossy Ceramic", icon: "🏺", swatch: "linear-gradient(135deg, #9dbad0, #8fc1ae, #f3dfd1)" },
    { id: "watercolor", name: "Watercolor", icon: "🎨", swatch: "linear-gradient(135deg, #fdf6ec, #6ee7b7)" },
    { id: "oil", name: "Oil Painting", icon: "🖌️", swatch: "linear-gradient(135deg, #78350f, #eab308)" },
    { id: "stainedglass", name: "Stained Glass", icon: "🪟", swatch: "linear-gradient(135deg, #0ea5e9, #f43f5e)" },
    { id: "ink", name: "Ink Sketch", icon: "✒️", swatch: "linear-gradient(135deg, #f5ebd6, #3f362c)" },
    { id: "cyberpunk", name: "Cyberpunk Neon", icon: "⚡", swatch: "linear-gradient(135deg, #0047ff, #00f5ff, #ff1ec8)" },
    { id: "origami", name: "Origami Poly", icon: "📐", swatch: "linear-gradient(135deg, #e0f2fe, #34d399)" },
    { id: "metalruby", name: "Metal on Ruby", icon: "👑", swatch: "linear-gradient(135deg, #7f0921, #eab308)" }
  ];

  // Offscreen buffers reused across frames
  const offCanvas = document.createElement("canvas");
  const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });

  const sampleCanvas = document.createElement("canvas");
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

  // Precomputed snowflakes
  const snowflakes = Array.from({ length: 85 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 53) % 1000) / 1000,
    r: 1.2 + (i % 4) * 0.85,
    speed: 0.025 + (i % 5) * 0.012,
    drift: (i % 7) * 0.4
  }));

  function drawSnowflakes(ctx, width, height, timeSec, tint = "rgba(255,255,255,0.8)") {
    ctx.save();
    ctx.fillStyle = tint;
    for (const f of snowflakes) {
      const y = ((f.y + timeSec * f.speed) % 1.04) * height - 10;
      const x = ((f.x + Math.sin(timeSec * 0.9 + f.drift) * 0.02 + 1) % 1) * width;
      ctx.beginPath();
      ctx.arc(x, y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackdrop(ctx, w, h, styleId, timeSec) {
    if (styleId === "watercolor") {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#f7f1e5");
      g.addColorStop(1, "#ede4d3");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Soft ambient pigment wash behind tree
      const wash = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.42);
      wash.addColorStop(0, "rgba(186, 230, 253, 0.45)");
      wash.addColorStop(0.6, "rgba(253, 230, 138, 0.25)");
      wash.addColorStop(1, "rgba(247, 241, 229, 0)");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
    } else if (styleId === "vintage") {
      // Aged cream paper + authentic vintage wallpaper pattern (diamonds, rosettes & atomic starbursts)
      const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.72);
      g.addColorStop(0, "#f4ead2");
      g.addColorStop(0.7, "#e8d8b5");
      g.addColorStop(1, "#d5bf93");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Repeating vintage wallpaper trellis & mid-century starburst pattern
      ctx.save();
      const tile = 68;
      for (let y = tile * 0.5; y < h; y += tile) {
        const rowShift = Math.floor(y / tile) % 2 === 0 ? 0 : tile * 0.5;
        for (let x = tile * 0.5 - tile; x < w + tile; x += tile) {
          const px = x + rowShift;
          // Subtle vintage diamond lattice
          ctx.strokeStyle = "rgba(125, 92, 56, 0.14)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, y - tile * 0.42);
          ctx.lineTo(px + tile * 0.42, y);
          ctx.lineTo(px, y + tile * 0.42);
          ctx.lineTo(px - tile * 0.42, y);
          ctx.closePath();
          ctx.stroke();

          // Vintage 8-point starburst / rosette motif
          ctx.strokeStyle = "rgba(154, 48, 36, 0.15)";
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 4;
            const len = k % 2 === 0 ? 11 : 7;
            ctx.moveTo(px - Math.cos(a) * len, y - Math.sin(a) * len);
            ctx.lineTo(px + Math.cos(a) * len, y + Math.sin(a) * len);
          }
          ctx.stroke();

          ctx.fillStyle = "rgba(62, 92, 72, 0.18)";
          ctx.beginPath();
          ctx.arc(px, y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Subtle warm radial halo behind tree so silhouette pops cleanly over wallpaper
      const halo = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.36);
      halo.addColorStop(0, "rgba(250, 242, 224, 0.72)");
      halo.addColorStop(1, "rgba(250, 242, 224, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (styleId === "ceramic") {
      // Soft powder slate-blue studio backdrop matching ceramic ornament photography
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#a8c3d8");
      g.addColorStop(0.55, "#8faec6");
      g.addColorStop(1, "#7c9db8");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Soft out-of-focus bokeh hanging ornaments in the background (gold, pearl, celadon & coral)
      ctx.save();
      const bokehOrnaments = [
        { x: w * 0.14, y: h * 0.84, r: 74, c0: "#fff7ed", c1: "#d8b498", alpha: 0.72, blur: 10 },
        { x: w * 0.2, y: h * 0.7, r: 34, c0: "#b8d6c8", c1: "#6d9685", alpha: 0.65, blur: 9 },
        { x: w * 0.86, y: h * 0.42, r: 44, c0: "#fef08a", c1: "#92600e", alpha: 0.75, blur: 4 },
        { x: w * 0.62, y: h * 0.08, r: 42, c0: "#fef9c3", c1: "#854d0e", alpha: 0.72, blur: 6 },
        { x: w * 0.62, y: h * 0.88, r: 32, c0: "#fef08a", c1: "#78350f", alpha: 0.65, blur: 7 },
        { x: w * 0.25, y: h * 0.56, r: 22, c0: "#fde68a", c1: "#92400e", alpha: 0.55, blur: 8 },
        { x: w * 0.91, y: h * 0.74, r: 58, c0: "#fb927c", c1: "#c2412d", alpha: 0.52, blur: 10 },
        { x: w * 0.08, y: h * 0.36, r: 46, c0: "#e05a47", c1: "#8c2416", alpha: 0.48, blur: 9 }
      ];

      for (const b of bokehOrnaments) {
        // Subtle vertical hanging thread
        ctx.filter = "none";
        ctx.strokeStyle = "rgba(253, 230, 138, 0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x, 0);
        ctx.lineTo(b.x, b.y - b.r);
        ctx.stroke();

        ctx.filter = `blur(${b.blur}px)`;
        ctx.globalAlpha = b.alpha;
        const bg = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.08, b.x, b.y, b.r);
        bg.addColorStop(0, b.c0);
        bg.addColorStop(1, b.c1);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.filter = "none";
      ctx.restore();
    } else if (styleId === "metalruby") {
      // Classy deep Ruby Red velvet backdrop with subtle gold art-deco diamond filigree
      const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 30, w * 0.5, h * 0.5, w * 0.72);
      g.addColorStop(0, "#880d27");
      g.addColorStop(0.45, "#590617");
      g.addColorStop(1, "#220209");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Subtle classy gold filigree lattice on ruby background
      ctx.save();
      const step = 76;
      ctx.strokeStyle = "rgba(234, 179, 8, 0.085)";
      ctx.lineWidth = 1;
      for (let y = 0; y <= h + step; y += step) {
        for (let x = 0; x <= w + step; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, y - step * 0.5);
          ctx.lineTo(x + step * 0.5, y);
          ctx.lineTo(x, y + step * 0.5);
          ctx.lineTo(x - step * 0.5, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
      // Subtle warm golden floor shimmer beneath the metal tree
      const floorGlow = ctx.createRadialGradient(w * 0.5, h * 0.78, 10, w * 0.5, h * 0.78, w * 0.34);
      floorGlow.addColorStop(0, "rgba(250, 204, 21, 0.16)");
      floorGlow.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = floorGlow;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (styleId === "ink") {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.7);
      g.addColorStop(0, "#fbf5e6");
      g.addColorStop(1, "#e7d8be");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (styleId === "origami") {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#e0f2fe");
      g.addColorStop(0.55, "#f1f5f9");
      g.addColorStop(1, "#dbeafe");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Subtle paper fold lines
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.25);
      ctx.lineTo(w, h * 0.65);
      ctx.moveTo(w * 0.2, 0);
      ctx.lineTo(w * 0.75, h);
      ctx.stroke();
    } else if (styleId === "cyberpunk") {
      // Electric cobalt-blue sky & bright cyan digital floor matching cyber-voxel aesthetic
      const horizonY = Math.round(h * 0.82);
      const skyG = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyG.addColorStop(0, "#0044eb");
      skyG.addColorStop(0.75, "#005cff");
      skyG.addColorStop(1, "#007aff");
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, w, horizonY);

      const floorG = ctx.createLinearGradient(0, horizonY, 0, h);
      floorG.addColorStop(0, "#069eff");
      floorG.addColorStop(0.4, "#15b8ff");
      floorG.addColorStop(1, "#0284c7");
      ctx.fillStyle = floorG;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Horizontal neon glitch bars in the sky around the tree
      ctx.save();
      const glitchColors = ["#00f5ff", "#ff2ad4", "#7dd3fc", "#f472b6"];
      for (let i = 0; i < 42; i++) {
        const gx = ((i * 197 + 43) % 97) / 97 * (w - 80);
        const gy = ((i * 83 + 19) % 79) / 100 * h;
        const gw = 18 + ((i * 37) % 68);
        const gh = i % 3 === 0 ? 3 : 2;
        const drift = Math.sin(timeSec * 2.2 + i) * 6;
        ctx.fillStyle = glitchColors[i % glitchColors.length];
        ctx.globalAlpha = 0.45 + (i % 3) * 0.18;
        ctx.fillRect(Math.round(gx + drift), Math.round(gy), gw, gh);
      }

      // Glitch shadow & magenta/cyan streaks on the cyan floor under the tree
      const floorCenterX = w * 0.5;
      const floorCenterY = horizonY + (h - horizonY) * 0.42;
      for (let k = 0; k < 14; k++) {
        const sw = 120 + ((k * 47) % 210);
        const sx = floorCenterX - sw * 0.5 + (((k * 53) % 70) - 35);
        const sy = floorCenterY - 24 + k * 5;
        ctx.fillStyle = k % 3 === 0 ? "#ff1ec8" : k % 3 === 1 ? "#0b194a" : "#00f5ff";
        ctx.globalAlpha = 0.72;
        ctx.fillRect(Math.round(sx), Math.round(sy), sw, 3);
      }
      ctx.restore();
    } else if (styleId === "oil") {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.65);
      g.addColorStop(0, "#2c221e");
      g.addColorStop(1, "#120d0b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (styleId === "stainedglass") {
      ctx.fillStyle = "#090d16";
      ctx.fillRect(0, 0, w, h);
    } else {
      // Classic 3D backdrop
      const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 25, w * 0.5, h * 0.5, w * 0.72);
      g.addColorStop(0, "#1e3252");
      g.addColorStop(0.65, "#0f192d");
      g.addColorStop(1, "#080d18");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle stars in classic night style
    if (styleId === "classic") {
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 193) % 997) / 997 * w;
        const sy = ((i * 89) % 521) / 997 * h;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 1.4 + i));
        ctx.globalAlpha = twinkle * 0.55;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  function renderStyledFrame(targetCtx, width, height, state, timeSec) {
    const styleId = state.artStyle;

    // Ensure offscreen buffer matches dimensions
    if (offCanvas.width !== width || offCanvas.height !== height) {
      offCanvas.width = width;
      offCanvas.height = height;
    }

    // 1. Draw base backdrop + 3D tree onto offscreen buffer
    offCtx.clearRect(0, 0, width, height);
    drawBackdrop(offCtx, width, height, styleId, timeSec);
    global.TreeEngine.renderTree3D(offCtx, width, height, state, timeSec, styleId);
    if (state.snowOn) {
      const snowTint =
        styleId === "ink" ||
        styleId === "watercolor" ||
        styleId === "origami" ||
        styleId === "vintage" ||
        styleId === "ceramic"
          ? styleId === "vintage"
            ? "rgba(255, 250, 238, 0.75)"
            : styleId === "ceramic"
            ? "rgba(255, 255, 255, 0.85)"
            : "rgba(148, 163, 184, 0.55)"
          : styleId === "metalruby"
          ? "rgba(254, 240, 138, 0.55)"
          : "rgba(255, 255, 255, 0.82)";
      drawSnowflakes(offCtx, width, height, timeSec, snowTint);
    }

    // 2. Apply Art Style Finish onto targetCtx
    targetCtx.clearRect(0, 0, width, height);

    if (styleId === "classic" || styleId === "origami") {
      targetCtx.drawImage(offCanvas, 0, 0);
      if (styleId === "classic") {
        // Soft warm vignette
        const vig = targetCtx.createRadialGradient(width * 0.5, height * 0.5, width * 0.25, width * 0.5, height * 0.5, width * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,0,0,0.38)");
        targetCtx.fillStyle = vig;
        targetCtx.fillRect(0, 0, width, height);
      }
      return;
    }

    if (styleId === "vintage") {
      targetCtx.drawImage(offCanvas, 0, 0);
      targetCtx.save();

      // Subtle print paper tooth / stipple grain
      targetCtx.fillStyle = "rgba(82, 54, 26, 0.04)";
      for (let y = 0; y < height; y += 6) {
        for (let x = (y % 12 === 0 ? 0 : 3); x < width; x += 12) {
          targetCtx.fillRect(x, y, 2, 2);
        }
      }

      // Ornate vintage graphic poster double border + corner ornaments
      const pad = 18;
      targetCtx.strokeStyle = "#5c261d";
      targetCtx.lineWidth = 3;
      targetCtx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
      targetCtx.strokeStyle = "#3f5a47";
      targetCtx.lineWidth = 1.2;
      targetCtx.strokeRect(pad + 7, pad + 7, width - (pad + 7) * 2, height - (pad + 7) * 2);

      // Corner diamond medallions
      const corners = [
        [pad + 7, pad + 7],
        [width - pad - 7, pad + 7],
        [pad + 7, height - pad - 7],
        [width - pad - 7, height - pad - 7]
      ];
      targetCtx.fillStyle = "#8c2d22";
      for (const [cx, cy] of corners) {
        targetCtx.beginPath();
        targetCtx.moveTo(cx, cy - 8);
        targetCtx.lineTo(cx + 8, cy);
        targetCtx.lineTo(cx, cy + 8);
        targetCtx.lineTo(cx - 8, cy);
        targetCtx.closePath();
        targetCtx.fill();
      }

      // Vintage typography banner plaque
      targetCtx.fillStyle = "rgba(244, 234, 210, 0.92)";
      targetCtx.fillRect(width * 0.5 - 120, height - 48, 240, 24);
      targetCtx.strokeStyle = "#5c261d";
      targetCtx.lineWidth = 1.2;
      targetCtx.strokeRect(width * 0.5 - 120, height - 48, 240, 24);
      targetCtx.fillStyle = "#4b1f18";
      targetCtx.font = "bold 12px Georgia, 'Times New Roman', serif";
      targetCtx.textAlign = "center";
      targetCtx.fillText("✦  JOYEUX NOËL · VINTAGE EDITION  ✦", width * 0.5, height - 32);

      // Warm aged vignette
      const vig = targetCtx.createRadialGradient(width * 0.5, height * 0.5, width * 0.3, width * 0.5, height * 0.5, width * 0.72);
      vig.addColorStop(0, "rgba(120, 80, 30, 0)");
      vig.addColorStop(1, "rgba(92, 58, 24, 0.24)");
      targetCtx.fillStyle = vig;
      targetCtx.fillRect(0, 0, width, height);
      targetCtx.restore();
      return;
    }

    if (styleId === "ceramic") {
      targetCtx.drawImage(offCanvas, 0, 0);
      // Soft photographic lens vignette preserving crisp porcelain highlights
      const vig = targetCtx.createRadialGradient(width * 0.5, height * 0.5, width * 0.32, width * 0.5, height * 0.5, width * 0.74);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(35, 58, 78, 0.2)");
      targetCtx.fillStyle = vig;
      targetCtx.fillRect(0, 0, width, height);
      return;
    }

    if (styleId === "metalruby") {
      targetCtx.drawImage(offCanvas, 0, 0);
      targetCtx.save();
      // Subtle specular metallic bloom
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = 0.16;
      targetCtx.filter = "blur(6px) contrast(1.15)";
      targetCtx.drawImage(offCanvas, 0, 0);
      targetCtx.filter = "none";
      targetCtx.globalCompositeOperation = "source-over";
      targetCtx.globalAlpha = 1;

      // Classy champagne-gold hairline frame + ruby vignette
      const vig = targetCtx.createRadialGradient(width * 0.5, height * 0.48, width * 0.28, width * 0.5, height * 0.5, width * 0.72);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(18, 0, 5, 0.52)");
      targetCtx.fillStyle = vig;
      targetCtx.fillRect(0, 0, width, height);

      targetCtx.strokeStyle = "rgba(234, 179, 8, 0.45)";
      targetCtx.lineWidth = 1.5;
      targetCtx.strokeRect(16, 16, width - 32, height - 32);
      targetCtx.restore();
      return;
    }

    if (styleId === "watercolor") {
      // Soft wet-on-wet pass + paper grain
      targetCtx.save();
      targetCtx.drawImage(offCanvas, 0, 0);
      targetCtx.globalAlpha = 0.26;
      targetCtx.filter = "blur(4px) saturate(1.25)";
      targetCtx.drawImage(offCanvas, 2, -2);
      targetCtx.filter = "none";
      targetCtx.globalAlpha = 0.14;
      // Subtle paper fiber lines
      targetCtx.strokeStyle = "#8b7355";
      targetCtx.lineWidth = 0.6;
      for (let y = 0; y < height; y += 9) {
        targetCtx.beginPath();
        targetCtx.moveTo(0, y);
        targetCtx.lineTo(width, y + ((y % 18) - 9) * 0.3);
        targetCtx.stroke();
      }
      targetCtx.restore();
      return;
    }

    if (styleId === "oil") {
      // Directional impasto brushstrokes sampled on a fast grid
      const step = 11;
      const sw = Math.floor(width / step);
      const sh = Math.floor(height / step);
      sampleCanvas.width = sw;
      sampleCanvas.height = sh;
      sampleCtx.drawImage(offCanvas, 0, 0, sw, sh);
      const data = sampleCtx.getImageData(0, 0, sw, sh).data;

      targetCtx.fillStyle = "#140e0b";
      targetCtx.fillRect(0, 0, width, height);

      for (let gy = 0; gy < sh; gy++) {
        for (let gx = 0; gx < sw; gx++) {
          const i = (gy * sw + gx) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const px = gx * step + step * 0.5;
          const py = gy * step + step * 0.5;
          const ang = ((gx * 19 + gy * 31) % 7) * 0.25 - 0.75;

          targetCtx.save();
          targetCtx.translate(px, py);
          targetCtx.rotate(ang);
          targetCtx.fillStyle = `rgb(${r},${g},${b})`;
          targetCtx.beginPath();
          targetCtx.ellipse(0, 0, step * 0.85, step * 0.42, 0, 0, Math.PI * 2);
          targetCtx.fill();

          // Impasto highlight ridge
          targetCtx.fillStyle = `rgba(255,255,255,0.09)`;
          targetCtx.beginPath();
          targetCtx.ellipse(-1, -1.5, step * 0.55, step * 0.16, 0, 0, Math.PI * 2);
          targetCtx.fill();
          targetCtx.restore();
        }
      }
      return;
    }

    if (styleId === "cyberpunk") {
      targetCtx.drawImage(offCanvas, 0, 0);
      // Crisp subtle CRT horizontal scanlines + localized glitch slice accents
      targetCtx.save();
      targetCtx.fillStyle = "rgba(0, 20, 80, 0.11)";
      for (let y = 0; y < height; y += 4) {
        targetCtx.fillRect(0, y, width, 1);
      }
      // Subtle cyan/magenta edge glitch dashes near tree edges
      targetCtx.globalAlpha = 0.25;
      targetCtx.fillStyle = "#00f5ff";
      targetCtx.fillRect(width * 0.24, height * 0.36, 48, 2);
      targetCtx.fillStyle = "#ff2ad4";
      targetCtx.fillRect(width * 0.68, height * 0.54, 54, 2);
      targetCtx.restore();
      return;
    }

    if (styleId === "stainedglass") {
      // Faceted mosaic stained glass cells with thick lead cames
      const cell = 18;
      const cols = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);
      sampleCanvas.width = cols;
      sampleCanvas.height = rows;
      sampleCtx.drawImage(offCanvas, 0, 0, cols, rows);
      const data = sampleCtx.getImageData(0, 0, cols, rows).data;

      targetCtx.fillStyle = "#090d16";
      targetCtx.fillRect(0, 0, width, height);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          const cr = Math.min(255, Math.round(data[i] * 1.15));
          const cg = Math.min(255, Math.round(data[i + 1] * 1.15));
          const cb = Math.min(255, Math.round(data[i + 2] * 1.15));
          const x = c * cell;
          const y = r * cell;
          const jitter = ((c * 13 + r * 29) % 5) - 2;

          // Split each cell into 2 beveled stained-glass triangles
          targetCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
          targetCtx.beginPath();
          targetCtx.moveTo(x, y);
          targetCtx.lineTo(x + cell + jitter, y);
          targetCtx.lineTo(x, y + cell + jitter);
          targetCtx.closePath();
          targetCtx.fill();
          targetCtx.strokeStyle = "#0b0f19";
          targetCtx.lineWidth = 2.1;
          targetCtx.stroke();

          targetCtx.fillStyle = `rgb(${Math.max(0, cr - 18)},${Math.max(0, cg - 12)},${Math.min(255, cb + 14)})`;
          targetCtx.beginPath();
          targetCtx.moveTo(x + cell + jitter, y);
          targetCtx.lineTo(x + cell, y + cell);
          targetCtx.lineTo(x, y + cell + jitter);
          targetCtx.closePath();
          targetCtx.fill();
          targetCtx.stroke();
        }
      }
      return;
    }

    if (styleId === "ink") {
      // Parchment sketch + Sobel-like ink contour emphasis
      targetCtx.drawImage(offCanvas, 0, 0);
      targetCtx.save();
      targetCtx.strokeStyle = "rgba(43, 33, 24, 0.11)";
      targetCtx.lineWidth = 0.8;
      for (let i = -height; i < width; i += 14) {
        targetCtx.beginPath();
        targetCtx.moveTo(i, 0);
        targetCtx.lineTo(i + height * 0.45, height);
        targetCtx.stroke();
      }
      // Ink vignette frame
      targetCtx.strokeStyle = "#2b2118";
      targetCtx.lineWidth = 3;
      targetCtx.strokeRect(14, 14, width - 28, height - 28);
      targetCtx.strokeStyle = "rgba(43, 33, 24, 0.45)";
      targetCtx.lineWidth = 1;
      targetCtx.strokeRect(20, 20, width - 40, height - 40);
      targetCtx.restore();
      return;
    }
  }

  global.ArtStyles = {
    ART_STYLES,
    renderStyledFrame
  };
})(window);
