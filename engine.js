// 3D Christmas Tree, Ornaments & Streamers Geometry + Depth-Sorted Renderer

(function (global) {
  const TREE_TYPES = [
    { id: "balsam", name: "Balsam Fir", widthScale: 1.0, heightScale: 1.0, tiers: 9, droop: 0.16, density: 1.0 },
    { id: "spruce", name: "Blue Spruce", widthScale: 1.08, heightScale: 0.96, tiers: 11, droop: -0.06, density: 1.15 },
    { id: "alpine", name: "Alpine Pine", widthScale: 0.96, heightScale: 1.06, tiers: 7, droop: 0.08, density: 0.82 },
    { id: "slim", name: "Slim Pencil", widthScale: 0.54, heightScale: 1.14, tiers: 13, droop: 0.1, density: 1.05 },
    { id: "spiral", name: "Modern Spiral", widthScale: 0.92, heightScale: 1.04, tiers: 14, droop: 0.02, density: 0.95 },
    { id: "rustic", name: "Rustic Minimal", widthScale: 0.88, heightScale: 0.94, tiers: 6, droop: 0.12, density: 0.58 }
  ];

  const ORNAMENT_TYPES = [
    { id: "baubles", name: "Classic Baubles" },
    { id: "stars", name: "Crystal Stars" },
    { id: "candy", name: "Candy Canes" },
    { id: "icicles", name: "Glass Icicles" },
    { id: "lanterns", name: "Fairy Lanterns" },
    { id: "bells", name: "Jingle Bells" }
  ];

  const STREAMER_TYPES = [
    { id: "none", name: "None" },
    { id: "tinsel", name: "Fluffy Tinsel" },
    { id: "pearls", name: "Pearl Beads" },
    { id: "ribbon", name: "Satin Ribbon" },
    { id: "berries", name: "Garland & Berries" },
    { id: "neon", name: "Neon Fairy Lights" },
    { id: "bunting", name: "Festive Bunting" }
  ];

  // Deterministic PRNG for stable 360-degree decoration placement
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hsl(h, s, l, a = 1) {
    const hh = ((h % 360) + 360) % 360;
    return a < 1
      ? `hsla(${hh.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%, ${a.toFixed(3)})`
      : `hsl(${hh.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
  }

  function getColorName(hue) {
    const h = ((hue % 360) + 360) % 360;
    if (h < 18 || h >= 342) return "Crimson Red";
    if (h < 42) return "Warm Amber";
    if (h < 65) return "Champagne Gold";
    if (h < 95) return "Chartreuse";
    if (h < 155) return "Forest Pine";
    if (h < 185) return "Alpine Teal";
    if (h < 215) return "Glacier Blue";
    if (h < 255) return "Cobalt Night";
    if (h < 292) return "Royal Violet";
    return "Rose Magenta";
  }

  function getTreeRadiusAt(tNorm, treeCfg) {
    // tNorm: 0 (bottom of foliage) -> 1 (top apex)
    const base = 158 * treeCfg.widthScale;
    if (treeCfg.id === "rustic") {
      return base * (1 - Math.pow(tNorm, 0.85)) * (0.78 + 0.22 * Math.sin(tNorm * 14));
    }
    if (treeCfg.id === "spiral") {
      return base * (1 - tNorm * 0.93);
    }
    if (treeCfg.id === "slim") {
      return base * Math.pow(1 - tNorm * 0.94, 0.92);
    }
    // Slight tier scalloping
    const tierWave = 1 + 0.08 * Math.sin(tNorm * treeCfg.tiers * Math.PI * 2);
    return Math.max(8, base * Math.pow(1 - tNorm * 0.94, 0.88) * tierWave);
  }

  function buildScenePrimitives(state, timeSec) {
    const treeCfg = TREE_TYPES[state.treeType] || TREE_TYPES[0];
    const primitives = [];
    const rand = mulberry32(4219 + state.treeType * 131);

    const treeBottomY = -165;
    const treeHeight = 355 * treeCfg.heightScale;
    const treeTopY = treeBottomY + treeHeight;

    // 1. Pot / Tree Stand & Trunk
    const standSegments = 16;
    for (let i = 0; i < standSegments; i++) {
      const a0 = (i / standSegments) * Math.PI * 2;
      const a1 = ((i + 1) / standSegments) * Math.PI * 2;
      const am = (a0 + a1) * 0.5;
      primitives.push({
        kind: "potPanel",
        x: Math.cos(am) * 44,
        y: treeBottomY - 46,
        z: Math.sin(am) * 44,
        a0,
        a1,
        rTop: 48,
        rBot: 36,
        yTop: treeBottomY - 22,
        yBot: treeBottomY - 72
      });
    }

    // Wooden trunk sections
    const trunkLevels = 9;
    for (let i = 0; i < trunkLevels; i++) {
      const f = i / trunkLevels;
      const y = treeBottomY - 24 + f * (treeHeight * 0.88);
      const r = 17 * (1 - f * 0.68);
      primitives.push({
        kind: "trunk",
        x: 0,
        y,
        z: 0,
        r,
        h: (treeHeight * 0.9) / trunkLevels + 4
      });
    }

    // 2. Foliage Boughs / Cones / Needles
    const isRustic = treeCfg.id === "rustic";
    const isSpiral = treeCfg.id === "spiral";
    const tiers = treeCfg.tiers;

    if (isSpiral) {
      // Sculptural spiral ribbon foliage
      const steps = 120;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const y = treeBottomY + t * treeHeight;
        const r = getTreeRadiusAt(t, treeCfg);
        const theta = t * Math.PI * 2 * 6.5;
        const bx = Math.cos(theta) * r * 0.72;
        const bz = Math.sin(theta) * r * 0.72;
        primitives.push({
          kind: "foliage",
          x: bx,
          y,
          z: bz,
          rx: Math.max(12, r * 0.52),
          ry: 16 * (1 - t * 0.45),
          shade: 0.42 + 0.45 * rand(),
          frostBias: 0.65 + 0.35 * rand(),
          angle: theta
        });
      }
    } else {
      for (let tier = 0; tier < tiers; tier++) {
        const t = tier / (tiers - 1 || 1);
        const yBase = treeBottomY + t * (treeHeight - 24);
        const rMax = getTreeRadiusAt(t, treeCfg);
        const branches = isRustic
          ? Math.max(4, Math.round(7 - t * 3))
          : Math.max(5, Math.round((13 - t * 7) * treeCfg.density));

        const phaseOffset = tier * 0.68 + rand() * 0.5;
        for (let b = 0; b < branches; b++) {
          const theta = phaseOffset + (b / branches) * Math.PI * 2 + (rand() - 0.5) * 0.25;
          const subSteps = isRustic ? 2 : 3;
          for (let s = 1; s <= subSteps; s++) {
            const sr = s / subSteps;
            const dist = rMax * sr * (0.85 + rand() * 0.22);
            const droopY = -treeCfg.droop * dist * 0.55;
            const px = Math.cos(theta) * dist;
            const pz = Math.sin(theta) * dist;
            const py = yBase + droopY + (rand() - 0.5) * 6;

            if (isRustic && s === 1) {
              // Exposed rustic twig line
              primitives.push({
                kind: "twig",
                x: px * 0.5,
                y: yBase + droopY * 0.4,
                z: pz * 0.5,
                x0: 0,
                y0: yBase,
                z0: 0,
                x1: Math.cos(theta) * rMax,
                y1: yBase + droopY * 1.3,
                z1: Math.sin(theta) * rMax
              });
            }

            const puffScale = isRustic ? 0.58 : 1.0;
            primitives.push({
              kind: "foliage",
              x: px,
              y: py,
              z: pz,
              rx: Math.max(10, (24 + (1 - t) * 20) * treeCfg.widthScale * puffScale * (0.85 + 0.3 * (1 - sr))),
              ry: Math.max(8, (14 + (1 - t) * 10) * puffScale),
              shade: 0.35 + 0.5 * sr + (rand() - 0.5) * 0.14,
              frostBias: sr * (0.55 + 0.45 * rand()),
              angle: theta
            });
          }
        }
      }
    }

    // 3. Tree Topper Star
    primitives.push({
      kind: "topper",
      x: 0,
      y: treeTopY + 18,
      z: 0,
      size: 26
    });

    // 4. Warm Fairy Lights (if enabled)
    if (state.lightsOn) {
      const lightCount = 46;
      for (let i = 0; i < lightCount; i++) {
        const t = 0.04 + (i / lightCount) * 0.91;
        const y = treeBottomY + t * treeHeight;
        const r = getTreeRadiusAt(t, treeCfg) * 0.92;
        const theta = i * 2.39996; // Golden angle for even 360 coverage
        const twinkle = 0.55 + 0.45 * Math.sin(timeSec * 3.4 + i * 1.7);
        primitives.push({
          kind: "fairyLight",
          x: Math.cos(theta) * r,
          y,
          z: Math.sin(theta) * r,
          twinkle,
          hue: i % 3 === 0 ? 46 : i % 3 === 1 ? 38 : 16
        });
      }
    }

    // 5. Streamers & Garlands (0..6)
    const streamerCfg = STREAMER_TYPES[state.streamerType] || STREAMER_TYPES[0];
    if (streamerCfg.id !== "none") {
      const turns = state.streamerTurns;
      const sampleCount = streamerCfg.id === "bunting" ? turns * 9 : turns * 26;
      const pts = [];

      for (let i = 0; i <= sampleCount; i++) {
        const t = 0.05 + (i / sampleCount) * 0.88;
        const theta = t * Math.PI * 2 * turns;
        // Slight graceful swag/catenary sag between branches
        const swag = Math.sin(theta * 3.5) * 5.5;
        const r = getTreeRadiusAt(t, treeCfg) * 1.03;
        const y = treeBottomY + t * treeHeight - Math.abs(swag);
        pts.push({
          x: Math.cos(theta) * r,
          y,
          z: Math.sin(theta) * r,
          t,
          theta,
          idx: i
        });
      }

      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        primitives.push({
          kind: "streamerSegment",
          streamerId: streamerCfg.id,
          x: (p0.x + p1.x) * 0.5,
          y: (p0.y + p1.y) * 0.5,
          z: (p0.z + p1.z) * 0.5,
          p0,
          p1,
          idx: i,
          hue: state.streamerColor
        });
      }
    }

    // 6. Ornaments around full 360°
    const maxOrnaments = Math.round((state.ornamentDensity / 100) * 68);
    const ornRand = mulberry32(8831 + state.treeType * 59);
    const festiveMix = [355, 44, 212, 145, 290, 20];

    for (let i = 0; i < maxOrnaments; i++) {
      const t = 0.06 + (i / Math.max(1, maxOrnaments)) * 0.85;
      const y = treeBottomY + t * treeHeight + (ornRand() - 0.5) * 10;
      const r = getTreeRadiusAt(t, treeCfg) * (0.94 + ornRand() * 0.11);
      const theta = i * 2.39996 + (ornRand() - 0.5) * 0.35;

      const useMix = state.ornamentColor <= 4;
      const baseHue = useMix
        ? festiveMix[i % festiveMix.length]
        : (state.ornamentColor + (i % 3 === 0 ? 0 : i % 3 === 1 ? 22 : -22) + 360) % 360;

      primitives.push({
        kind: "ornament",
        ornamentType: state.ornamentType,
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        size: (11 + ornRand() * 4.5) * (1 - t * 0.25),
        hue: baseHue,
        seed: ornRand(),
        idx: i
      });
    }

    return primitives;
  }

  function projectPoint(x, y, z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom) {
    // Rotate around Y axis (360° orbit)
    const rx = x * cosY - z * sinY;
    const rz = x * sinY + z * cosY;
    // Slight camera pitch around X
    const ry = y * cosP - rz * sinP;
    const tz = y * sinP + rz * cosP;

    const depth = camDist + tz;
    const scale = (fov * zoom) / Math.max(120, depth);
    return {
      sx: cx + rx * scale,
      sy: cy - ry * scale,
      scale,
      depth: tz,
      rx,
      ry
    };
  }

  function drawStarShape(ctx, cx, cy, spikes, outerR, innerR, rot = -Math.PI / 2) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rot + (i * Math.PI) / spikes;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function renderTree3D(ctx, width, height, state, timeSec, styleId) {
    const cx = width * 0.5;
    const cy = height * 0.56;
    const angleRad = (state.angle * Math.PI) / 180;
    const cosY = Math.cos(angleRad);
    const sinY = Math.sin(angleRad);
    const pitchRad = 0.12;
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);
    const fov = Math.min(width, height) * 1.1;
    const camDist = 660;
    const zoom = state.zoom || 1.0;

    // Ground shadow
    ctx.save();
    const shadowGrad = ctx.createRadialGradient(cx, cy + 205 * zoom, 10, cx, cy + 205 * zoom, 190 * zoom);
    if (styleId === "ink" || styleId === "watercolor" || styleId === "origami") {
      shadowGrad.addColorStop(0, "rgba(30, 41, 59, 0.24)");
      shadowGrad.addColorStop(1, "rgba(30, 41, 59, 0)");
    } else {
      shadowGrad.addColorStop(0, "rgba(0, 0, 0, 0.55)");
      shadowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    }
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 205 * zoom, 185 * zoom, 36 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const primitives = buildScenePrimitives(state, timeSec);
    const projected = [];

    for (const item of primitives) {
      const p = projectPoint(item.x, item.y, item.z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
      item._p = p;

      if (item.kind === "streamerSegment") {
        item._p0 = projectPoint(item.p0.x, item.p0.y, item.p0.z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
        item._p1 = projectPoint(item.p1.x, item.p1.y, item.p1.z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
      } else if (item.kind === "twig") {
        item._p0 = projectPoint(item.x0, item.y0, item.z0, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
        item._p1 = projectPoint(item.x1, item.y1, item.z1, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
      }
      projected.push(item);
    }

    // Painter's sort: farthest first (largest depth -> smallest depth)
    projected.sort((a, b) => b._p.depth - a._p.depth);

    const frostAmt = state.treeFrost / 100;
    const isCyber = styleId === "cyberpunk";
    const isInk = styleId === "ink";
    const isOrigami = styleId === "origami";
    const isWatercolor = styleId === "watercolor";

    for (const item of projected) {
      const p = item._p;
      const sc = p.scale;

      if (item.kind === "potPanel") {
        // Wooden / metallic planter base
        const pTop0 = projectPoint(Math.cos(item.a0) * item.rTop, item.yTop, Math.sin(item.a0) * item.rTop, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
        const pTop1 = projectPoint(Math.cos(item.a1) * item.rTop, item.yTop, Math.sin(item.a1) * item.rTop, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
        const pBot1 = projectPoint(Math.cos(item.a1) * item.rBot, item.yBot, Math.sin(item.a1) * item.rBot, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
        const pBot0 = projectPoint(Math.cos(item.a0) * item.rBot, item.yBot, Math.sin(item.a0) * item.rBot, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);

        const light = 22 + Math.max(0, -p.depth / 50) * 14;
        ctx.beginPath();
        ctx.moveTo(pTop0.sx, pTop0.sy);
        ctx.lineTo(pTop1.sx, pTop1.sy);
        ctx.lineTo(pBot1.sx, pBot1.sy);
        ctx.lineTo(pBot0.sx, pBot0.sy);
        ctx.closePath();
        ctx.fillStyle = isCyber
          ? "rgba(18, 22, 48, 0.9)"
          : isInk
          ? "#d6c8b4"
          : hsl(12, 58, light);
        ctx.fill();
        ctx.strokeStyle = isCyber ? "#22d3ee" : isInk ? "#2b241d" : "rgba(0,0,0,0.22)";
        ctx.lineWidth = isInk || isCyber ? 1.4 : 0.8;
        ctx.stroke();
      } else if (item.kind === "trunk") {
        const w = item.r * sc * 2;
        const h = item.h * sc;
        ctx.fillStyle = isCyber ? "#1e1b4b" : isInk ? "#7c6855" : "#4a3222";
        ctx.fillRect(p.sx - w * 0.5, p.sy - h * 0.5, w, h);
        if (isInk || isCyber) {
          ctx.strokeStyle = isCyber ? "#f472b6" : "#1f1914";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(p.sx - w * 0.5, p.sy - h * 0.5, w, h);
        }
      } else if (item.kind === "twig") {
        ctx.beginPath();
        ctx.moveTo(item._p0.sx, item._p0.sy);
        ctx.lineTo(item._p1.sx, item._p1.sy);
        ctx.strokeStyle = isCyber ? "#a855f7" : isInk ? "#2a2118" : "#5c3d28";
        ctx.lineWidth = Math.max(2, 4.2 * sc);
        ctx.lineCap = "round";
        ctx.stroke();
      } else if (item.kind === "foliage") {
        const rx = item.rx * sc;
        const ry = item.ry * sc;
        // Lighting from front-left-top
        const frontLight = Math.max(0, Math.min(1, 0.55 - p.depth / 260 - p.rx / 360));
        const baseL = 17 + item.shade * 20 + frontLight * 18;
        const sat = Math.max(18, 72 - frostAmt * 42);
        const finalL = baseL + frostAmt * item.frostBias * 38;

        if (isOrigami) {
          // Crisp faceted geometric triangle
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy - ry * 1.35);
          ctx.lineTo(p.sx + rx * 1.1, p.sy + ry * 0.9);
          ctx.lineTo(p.sx - rx * 1.1, p.sy + ry * 0.9);
          ctx.closePath();
          ctx.fillStyle = hsl(state.treeHue, sat, Math.min(92, finalL));
          ctx.fill();
          ctx.strokeStyle = hsl(state.treeHue, sat * 0.8, Math.max(12, finalL - 18), 0.7);
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (isCyber) {
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy - ry * 1.15);
          ctx.lineTo(p.sx + rx, p.sy + ry * 0.8);
          ctx.lineTo(p.sx - rx, p.sy + ry * 0.8);
          ctx.closePath();
          ctx.fillStyle = hsl(state.treeHue, 85, 11, 0.82);
          ctx.fill();
          ctx.strokeStyle = hsl(state.treeHue, 100, 60, 0.85);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (isInk) {
          ctx.beginPath();
          ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = hsl(state.treeHue, Math.min(45, sat), Math.min(86, finalL + 16), 0.75);
          ctx.fill();
          ctx.strokeStyle = "#1e1b18";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // Hatching strokes
          ctx.beginPath();
          ctx.moveTo(p.sx - rx * 0.55, p.sy - ry * 0.25);
          ctx.lineTo(p.sx + rx * 0.35, p.sy + ry * 0.45);
          ctx.strokeStyle = "rgba(30, 27, 24, 0.55)";
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else {
          // Layered pine needle tuft
          const grad = ctx.createRadialGradient(
            p.sx - rx * 0.2,
            p.sy - ry * 0.3,
            rx * 0.1,
            p.sx,
            p.sy,
            rx * 1.1
          );
          const topColor = hsl(state.treeHue, sat, Math.min(96, finalL + 10), isWatercolor ? 0.68 : 0.96);
          const edgeColor = hsl(state.treeHue - 8, sat * 0.95, Math.max(8, finalL - 12), isWatercolor ? 0.58 : 0.98);
          grad.addColorStop(0, topColor);
          grad.addColorStop(1, edgeColor);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(p.sx - rx, p.sy + ry * 0.4);
          ctx.quadraticCurveTo(p.sx, p.sy - ry * 1.25, p.sx + rx, p.sy + ry * 0.4);
          ctx.quadraticCurveTo(p.sx + rx * 0.5, p.sy + ry * 0.95, p.sx, p.sy + ry * 0.78);
          ctx.quadraticCurveTo(p.sx - rx * 0.5, p.sy + ry * 0.95, p.sx - rx, p.sy + ry * 0.4);
          ctx.closePath();
          ctx.fill();

          if (frostAmt > 0.12 && item.frostBias > 0.45) {
            ctx.fillStyle = `rgba(244, 249, 255, ${(frostAmt * 0.62 * item.frostBias).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(p.sx, p.sy - ry * 0.2, rx * 0.72, ry * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (item.kind === "streamerSegment") {
        drawStreamerSegment(ctx, item, sc, timeSec, styleId);
      } else if (item.kind === "fairyLight") {
        const r = Math.max(2.2, 4.4 * sc);
        const alpha = 0.5 + 0.5 * item.twinkle;
        const glowR = r * (2.6 + item.twinkle * 1.5);
        const g = ctx.createRadialGradient(p.sx, p.sy, 0.5, p.sx, p.sy, glowR);
        g.addColorStop(0, `rgba(255, 250, 210, ${alpha.toFixed(2)})`);
        g.addColorStop(0.35, hsl(item.hue, 100, 62, alpha * 0.72));
        g.addColorStop(1, "rgba(255, 200, 80, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === "ornament") {
        drawOrnament(ctx, item, p, sc, timeSec, styleId);
      } else if (item.kind === "topper") {
        const sz = item.size * sc;
        ctx.save();
        if (!isInk) {
          const halo = ctx.createRadialGradient(p.sx, p.sy, 2, p.sx, p.sy, sz * 2.1);
          halo.addColorStop(0, "rgba(254, 240, 138, 0.85)");
          halo.addColorStop(0.5, "rgba(250, 204, 21, 0.25)");
          halo.addColorStop(1, "rgba(250, 204, 21, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, sz * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        drawStarShape(ctx, p.sx, p.sy, 5, sz, sz * 0.44);
        ctx.fillStyle = isCyber ? "#facc15" : isInk ? "#f5d061" : "#fde047";
        ctx.fill();
        ctx.strokeStyle = isCyber ? "#fef08a" : isInk ? "#1f1914" : "#ca8a04";
        ctx.lineWidth = isInk ? 1.6 : 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawStreamerSegment(ctx, item, sc, timeSec, styleId) {
    const p0 = item._p0;
    const p1 = item._p1;
    const hue = item.hue;
    const isInk = styleId === "ink";
    const isCyber = styleId === "cyberpunk";

    if (item.streamerId === "tinsel") {
      const mx = (p0.sx + p1.sx) * 0.5;
      const my = (p0.sy + p1.sy) * 0.5;
      const dx = p1.sx - p0.sx;
      const dy = p1.sy - p0.sy;
      const ang = Math.atan2(dy, dx);
      const len = Math.hypot(dx, dy);

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.strokeStyle = isInk ? "#2b241d" : hsl(hue, 88, 66, 0.92);
      ctx.lineWidth = Math.max(3, 9 * sc);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-len * 0.6, 0);
      ctx.lineTo(len * 0.6, 0);
      ctx.stroke();

      // Tinsel bristles
      ctx.strokeStyle = isInk ? "#4a3f35" : hsl(hue, 100, 86, 0.9);
      ctx.lineWidth = Math.max(1, 1.5 * sc);
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(b * len * 0.28, -5.5 * sc);
        ctx.lineTo(b * len * 0.28 + 2 * sc, 5.5 * sc);
        ctx.stroke();
      }
      ctx.restore();
    } else if (item.streamerId === "pearls") {
      const mx = (p0.sx + p1.sx) * 0.5;
      const my = (p0.sy + p1.sy) * 0.5;
      const r = Math.max(2.6, 4.8 * sc);
      ctx.fillStyle = isInk ? "#f3efe6" : hsl(hue, 38, 86);
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(mx - r * 0.3, my - r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      if (isInk) {
        ctx.strokeStyle = "#1f1914";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (item.streamerId === "ribbon") {
      const w = Math.max(4, 11 * sc);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy - w * 0.45);
      ctx.lineTo(p1.sx, p1.sy - w * 0.45);
      ctx.lineTo(p1.sx, p1.sy + w * 0.45);
      ctx.lineTo(p0.sx, p0.sy + w * 0.45);
      ctx.closePath();
      ctx.fillStyle = isInk ? hsl(hue, 45, 62) : hsl(hue, 84, 52, 0.94);
      ctx.fill();
      ctx.strokeStyle = isInk ? "#1e1b18" : hsl(hue, 95, 76, 0.75);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (item.streamerId === "berries") {
      // Cord
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.strokeStyle = isInk ? "#2b241d" : "#a16207";
      ctx.lineWidth = Math.max(1.2, 2.2 * sc);
      ctx.stroke();

      const mx = (p0.sx + p1.sx) * 0.5;
      const my = (p0.sy + p1.sy) * 0.5;
      const isPopcorn = item.idx % 2 === 0;
      const r = Math.max(2.5, (isPopcorn ? 4.2 : 4.6) * sc);
      ctx.fillStyle = isPopcorn ? "#fef3c7" : hsl(hue, 86, 48);
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      if (isInk) {
        ctx.strokeStyle = "#1f1914";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (item.streamerId === "neon") {
      const pulse = 0.7 + 0.3 * Math.sin(timeSec * 5 + item.idx * 0.6);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.strokeStyle = hsl(hue, 100, 62, 0.38 * pulse);
      ctx.lineWidth = Math.max(6, 12 * sc);
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.strokeStyle = hsl(hue, 100, 76, 0.95);
      ctx.lineWidth = Math.max(2, 3.2 * sc);
      ctx.stroke();
      ctx.restore();
    } else if (item.streamerId === "bunting") {
      // String + pennant triangle
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.strokeStyle = isCyber ? "#38bdf8" : "#cbd5e1";
      ctx.lineWidth = Math.max(1, 1.8 * sc);
      ctx.stroke();

      const mx = (p0.sx + p1.sx) * 0.5;
      const my = (p0.sy + p1.sy) * 0.5;
      const flagHue = item.idx % 2 === 0 ? hue : (hue + 145) % 360;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.lineTo(mx, my + 16 * sc);
      ctx.closePath();
      ctx.fillStyle = hsl(flagHue, 85, 56, 0.94);
      ctx.fill();
      ctx.strokeStyle = isInk ? "#1f1914" : "rgba(255,255,255,0.4)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawOrnament(ctx, item, p, sc, timeSec, styleId) {
    const r = Math.max(3.5, item.size * sc);
    const sx = p.sx;
    const sy = p.sy;
    const hue = item.hue;
    const isInk = styleId === "ink";
    const isCyber = styleId === "cyberpunk";

    // Hanger hook
    ctx.strokeStyle = isInk ? "#2b241d" : "#eab308";
    ctx.lineWidth = Math.max(1, 1.3 * sc);
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 1.35);
    ctx.lineTo(sx, sy - r * 0.8);
    ctx.stroke();

    if (item.ornamentType === 0) {
      // Classic Baubles
      const grad = ctx.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.1, sx, sy, r);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.28, hsl(hue, 88, 66));
      grad.addColorStop(1, hsl(hue, 90, 32));
      ctx.fillStyle = isInk ? hsl(hue, 55, 58) : grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (isInk || isCyber) {
        ctx.strokeStyle = isCyber ? hsl(hue, 100, 75) : "#1e1b18";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      // Cap
      ctx.fillStyle = "#facc15";
      ctx.fillRect(sx - r * 0.25, sy - r * 1.1, r * 0.5, r * 0.25);
    } else if (item.ornamentType === 1) {
      // Crystal Stars
      drawStarShape(ctx, sx, sy, 6, r * 1.15, r * 0.45, item.seed * 2);
      ctx.fillStyle = isInk ? hsl(hue, 55, 65) : hsl(hue, 90, 68);
      ctx.fill();
      ctx.strokeStyle = isInk ? "#1e1b18" : "#fffbeb";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    } else if (item.ornamentType === 2) {
      // Candy Canes
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((item.seed - 0.5) * 0.4);
      ctx.lineCap = "round";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(2.5, r * 0.48);
      ctx.beginPath();
      ctx.moveTo(0, r * 1.0);
      ctx.lineTo(0, -r * 0.45);
      ctx.arc(r * 0.4, -r * 0.45, r * 0.4, Math.PI, 0, false);
      ctx.stroke();

      ctx.strokeStyle = hsl(hue, 90, 50);
      ctx.setLineDash([r * 0.35, r * 0.35]);
      ctx.stroke();
      ctx.restore();
    } else if (item.ornamentType === 3) {
      // Glass Icicles
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.4, sy - r * 0.6);
      ctx.lineTo(sx + r * 0.4, sy - r * 0.6);
      ctx.lineTo(sx, sy + r * 1.65);
      ctx.closePath();
      const g = ctx.createLinearGradient(sx - r * 0.4, sy, sx + r * 0.4, sy + r);
      g.addColorStop(0, "rgba(255,255,255,0.92)");
      g.addColorStop(0.5, hsl(hue, 80, 74, 0.85));
      g.addColorStop(1, hsl(hue, 85, 48, 0.9));
      ctx.fillStyle = g;
      ctx.fill();
      if (isInk) {
        ctx.strokeStyle = "#1e1b18";
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    } else if (item.ornamentType === 4) {
      // Fairy Lanterns
      const glow = 0.7 + 0.3 * Math.sin(timeSec * 4 + item.idx);
      const halo = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * 2.0);
      halo.addColorStop(0, hsl(hue, 100, 75, 0.65 * glow));
      halo.addColorStop(1, "rgba(255,220,100,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#1e293b";
      ctx.fillRect(sx - r * 0.55, sy - r * 0.75, r * 1.1, r * 1.5);
      ctx.fillStyle = hsl(hue, 100, 72);
      ctx.fillRect(sx - r * 0.38, sy - r * 0.55, r * 0.76, r * 1.1);
    } else if (item.ornamentType === 5) {
      // Jingle Bells
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.55, sy - r * 0.45);
      ctx.quadraticCurveTo(sx, sy - r * 1.1, sx + r * 0.55, sy - r * 0.45);
      ctx.lineTo(sx + r * 0.82, sy + r * 0.65);
      ctx.lineTo(sx - r * 0.82, sy + r * 0.65);
      ctx.closePath();
      ctx.fillStyle = hsl(hue, 82, 58);
      ctx.fill();
      ctx.strokeStyle = isInk ? "#1e1b18" : "#fef08a";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.75, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  global.TreeEngine = {
    TREE_TYPES,
    ORNAMENT_TYPES,
    STREAMER_TYPES,
    getColorName,
    hsl,
    renderTree3D
  };
})(window);
