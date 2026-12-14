// 10 Art Style Renderers & Post-Processing Effects

(function (global) {
  const ART_STYLES = [
    { id: "classic", name: "Classic 3D", icon: "✨", swatch: "linear-gradient(135deg, #1d3557, #10b981)" },
    { id: "watercolor", name: "Watercolor", icon: "🎨", swatch: "linear-gradient(135deg, #fdf6ec, #6ee7b7)" },
    { id: "oil", name: "Oil Painting", icon: "🖌️", swatch: "linear-gradient(135deg, #78350f, #eab308)" },
    { id: "pixel", name: "Pixel Art", icon: "👾", swatch: "linear-gradient(135deg, #312e81, #22d3ee)" },
    { id: "cyberpunk", name: "Cyberpunk Neon", icon: "⚡", swatch: "linear-gradient(135deg, #1e1b4b, #ec4899)" },
    { id: "stainedglass", name: "Stained Glass", icon: "🪟", swatch: "linear-gradient(135deg, #0ea5e9, #f43f5e)" },
    { id: "ink", name: "Ink Sketch", icon: "✒️", swatch: "linear-gradient(135deg, #f5ebd6, #3f362c)" },
    { id: "popart", name: "Pop Art", icon: "💥", swatch: "linear-gradient(135deg, #facc15, #ef4444)" },
    { id: "origami", name: "Origami Poly", icon: "📐", swatch: "linear-gradient(135deg, #e0f2fe, #34d399)" },
    { id: "snowglobe", name: "Snowglobe", icon: "🔮", swatch: "linear-gradient(135deg, #475569, #e2e8f0)" }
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
    } else if (styleId === "popart") {
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(0, 0, w, h);
      // Comic sunburst rays
      const cx = w * 0.5;
      const cy = h * 0.52;
      const rays = 18;
      ctx.fillStyle = "rgba(249, 115, 22, 0.28)";
      for (let i = 0; i < rays; i += 2) {
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = ((i + 1) / rays) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * w, cy + Math.sin(a0) * w);
        ctx.lineTo(cx + Math.cos(a1) * w, cy + Math.sin(a1) * w);
        ctx.closePath();
        ctx.fill();
      }
    } else if (styleId === "cyberpunk") {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#090418");
      g.addColorStop(0.65, "#170b33");
      g.addColorStop(1, "#2a0845");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Perspective neon horizon grid
      ctx.save();
      const horizonY = h * 0.74;
      ctx.strokeStyle = "rgba(236, 72, 153, 0.35)";
      ctx.lineWidth = 1;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * 24, horizonY);
        ctx.lineTo(w * 0.5 + i * 115, h);
        ctx.stroke();
      }
      for (let j = 0; j < 7; j++) {
        const yy = horizonY + Math.pow(j / 6, 1.7) * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, yy);
        ctx.lineTo(w, yy);
        ctx.stroke();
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
    } else if (styleId === "snowglobe") {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1c1917");
      g.addColorStop(1, "#0c0a09");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Classic 3D & Pixel backdrop
      const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 25, w * 0.5, h * 0.5, w * 0.72);
      g.addColorStop(0, "#1e3252");
      g.addColorStop(0.65, "#0f192d");
      g.addColorStop(1, "#080d18");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle stars in night styles
    if (styleId === "classic" || styleId === "pixel") {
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

    if (styleId === "snowglobe") {
      // Clip interior inside globe sphere before drawing tree
      offCtx.save();
      const gx = width * 0.5;
      const gy = height * 0.48;
      const gr = Math.min(width, height) * 0.43;
      const sky = offCtx.createRadialGradient(gx, gy - gr * 0.2, 20, gx, gy, gr);
      sky.addColorStop(0, "#293b5f");
      sky.addColorStop(1, "#121c31");
      offCtx.fillStyle = sky;
      offCtx.beginPath();
      offCtx.arc(gx, gy, gr, 0, Math.PI * 2);
      offCtx.fill();
      offCtx.clip();

      global.TreeEngine.renderTree3D(offCtx, width, height, state, timeSec, styleId);
      if (state.snowOn) drawSnowflakes(offCtx, width, height, timeSec, "rgba(255,255,255,0.88)");
      offCtx.restore();
    } else {
      global.TreeEngine.renderTree3D(offCtx, width, height, state, timeSec, styleId);
      if (state.snowOn) {
        const snowTint =
          styleId === "ink" || styleId === "watercolor" || styleId === "origami"
            ? "rgba(148, 163, 184, 0.55)"
            : "rgba(255, 255, 255, 0.82)";
        drawSnowflakes(offCtx, width, height, timeSec, snowTint);
      }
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

    if (styleId === "pixel") {
      // Crisp 16-bit Pixel Art quantization
      const pxSize = 7;
      const sw = Math.max(40, Math.floor(width / pxSize));
      const sh = Math.max(40, Math.floor(height / pxSize));
      sampleCanvas.width = sw;
      sampleCanvas.height = sh;
      sampleCtx.imageSmoothingEnabled = false;
      sampleCtx.drawImage(offCanvas, 0, 0, sw, sh);

      const img = sampleCtx.getImageData(0, 0, sw, sh);
      const d = img.data;
      // Posterize to 6 levels per channel + slight Bayer threshold
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const idx = (y * sw + x) * 4;
          const bayer = ((x & 1) * 2 + (y & 1) - 1.5) * 14;
          d[idx] = Math.min(255, Math.max(0, Math.round((d[idx] + bayer) / 48) * 48));
          d[idx + 1] = Math.min(255, Math.max(0, Math.round((d[idx + 1] + bayer) / 48) * 48));
          d[idx + 2] = Math.min(255, Math.max(0, Math.round((d[idx + 2] + bayer) / 48) * 48));
        }
      }
      sampleCtx.putImageData(img, 0, 0);

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = false;
      targetCtx.drawImage(sampleCanvas, 0, 0, width, height);
      // Subtle pixel grid lines
      targetCtx.fillStyle = "rgba(0,0,0,0.08)";
      for (let x = 0; x < width; x += pxSize) targetCtx.fillRect(x, 0, 1, height);
      for (let y = 0; y < height; y += pxSize) targetCtx.fillRect(0, y, width, 1);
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
      // Chromatic aberration edge shift + bloom
      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = 0.28;
      targetCtx.drawImage(offCanvas, -4, 0);
      targetCtx.drawImage(offCanvas, 4, 1);

      targetCtx.globalAlpha = 0.22;
      targetCtx.filter = "blur(8px) saturate(1.7)";
      targetCtx.drawImage(offCanvas, 0, 0);
      targetCtx.filter = "none";
      targetCtx.restore();

      // CRT scanlines
      targetCtx.fillStyle = "rgba(0, 0, 0, 0.18)";
      for (let y = 0; y < height; y += 4) {
        targetCtx.fillRect(0, y, width, 1.5);
      }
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

    if (styleId === "popart") {
      // High-contrast comic posterization + Ben-Day halftone dots
      const dot = 10;
      const cols = Math.floor(width / dot);
      const rows = Math.floor(height / dot);
      sampleCanvas.width = cols;
      sampleCanvas.height = rows;
      sampleCtx.drawImage(offCanvas, 0, 0, cols, rows);
      const data = sampleCtx.getImageData(0, 0, cols, rows).data;

      targetCtx.drawImage(offCanvas, 0, 0);
      // Overlay Ben-Day comic halftone grid
      targetCtx.save();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
          const rad = (1 - lum) * (dot * 0.36);
          if (rad > 0.7) {
            targetCtx.fillStyle = "rgba(15, 23, 42, 0.28)";
            targetCtx.beginPath();
            targetCtx.arc(c * dot + dot * 0.5, r * dot + dot * 0.5, rad, 0, Math.PI * 2);
            targetCtx.fill();
          }
        }
      }
      // Bold comic border
      targetCtx.strokeStyle = "#0f172a";
      targetCtx.lineWidth = 10;
      targetCtx.strokeRect(5, 5, width - 10, height - 10);
      targetCtx.restore();
      return;
    }

    if (styleId === "snowglobe") {
      targetCtx.drawImage(offCanvas, 0, 0);
      const gx = width * 0.5;
      const gy = height * 0.48;
      const gr = Math.min(width, height) * 0.43;

      targetCtx.save();
      // Glass dome rim & specular highlight
      targetCtx.strokeStyle = "rgba(226, 232, 240, 0.65)";
      targetCtx.lineWidth = 4;
      targetCtx.beginPath();
      targetCtx.arc(gx, gy, gr, 0, Math.PI * 2);
      targetCtx.stroke();

      // Curved glass reflection arc
      targetCtx.strokeStyle = "rgba(255, 255, 255, 0.36)";
      targetCtx.lineWidth = 8;
      targetCtx.lineCap = "round";
      targetCtx.beginPath();
      targetCtx.arc(gx, gy, gr * 0.88, -Math.PI * 0.78, -Math.PI * 0.48);
      targetCtx.stroke();

      // Ornate wooden/brass pedestal base
      const baseTopY = gy + gr * 0.84;
      const baseGrad = targetCtx.createLinearGradient(gx - gr * 0.6, baseTopY, gx + gr * 0.6, baseTopY);
      baseGrad.addColorStop(0, "#451a03");
      baseGrad.addColorStop(0.5, "#92400e");
      baseGrad.addColorStop(1, "#451a03");
      targetCtx.fillStyle = baseGrad;
      targetCtx.beginPath();
      targetCtx.moveTo(gx - gr * 0.48, baseTopY);
      targetCtx.lineTo(gx + gr * 0.48, baseTopY);
      targetCtx.lineTo(gx + gr * 0.62, baseTopY + 56);
      targetCtx.lineTo(gx - gr * 0.62, baseTopY + 56);
      targetCtx.closePath();
      targetCtx.fill();

      // Brass plaque
      targetCtx.fillStyle = "#eab308";
      targetCtx.fillRect(gx - 58, baseTopY + 18, 116, 20);
      targetCtx.fillStyle = "#451a03";
      targetCtx.font = "bold 11px Georgia, serif";
      targetCtx.textAlign = "center";
      targetCtx.fillText("WINTER 2026", gx, baseTopY + 32);

      // Warm vintage sepia tint
      targetCtx.fillStyle = "rgba(180, 130, 70, 0.1)";
      targetCtx.fillRect(0, 0, width, height);
      targetCtx.restore();
    }
  }

  global.ArtStyles = {
    ART_STYLES,
    renderStyledFrame
  };
})(window);
