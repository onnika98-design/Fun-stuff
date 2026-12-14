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

    // Ground shadow (skipped in Ceramic mode since the ornament hangs suspended)
    if (styleId !== "ceramic") {
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(cx, cy + 205 * zoom, 10, cx, cy + 205 * zoom, 190 * zoom);
      if (
        styleId === "ink" ||
        styleId === "watercolor" ||
        styleId === "origami" ||
        styleId === "vintage"
      ) {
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
    }

    const rawPrimitives = buildScenePrimitives(state, timeSec);
    let primitives = rawPrimitives;

    // For Glossy Ceramic mode: replace spiky foliage/pot with sculpted continuous porcelain tiers & champagne-pearl finial
    if (styleId === "ceramic") {
      const treeCfg = TREE_TYPES[state.treeType] || TREE_TYPES[0];
      const treeBottomY = -140;
      const treeHeight = 335 * treeCfg.heightScale;
      primitives = rawPrimitives.filter(
        (it) => it.kind !== "foliage" && it.kind !== "potPanel" && it.kind !== "trunk" && it.kind !== "twig"
      );

      // Champagne pearl spherical finial base suspended below the ceramic skirt
      primitives.push({
        kind: "ceramicPearlBase",
        x: 0,
        y: treeBottomY - 26,
        z: 0,
        r: 44 * Math.max(0.72, treeCfg.widthScale)
      });

      // Continuous sculpted porcelain tiers (4 to 6 smooth scalloped tiers + glossy apex cone)
      const tierCount = Math.min(6, Math.max(4, Math.round(treeCfg.tiers * 0.55)));
      const lobesPerRing = 18;
      for (let tier = 0; tier < tierCount; tier++) {
        const t = tier / tierCount;
        const yTier = treeBottomY + t * (treeHeight * 0.86);
        const rOuter = getTreeRadiusAt(t, treeCfg) * 0.96;
        // Inner dark glaze underside ring for realistic tier overhang shadow
        for (let i = 0; i < 12; i++) {
          const theta = (i / 12) * Math.PI * 2 + tier * 0.4;
          primitives.push({
            kind: "ceramicShade",
            x: Math.cos(theta) * rOuter * 0.55,
            y: yTier - 9,
            z: Math.sin(theta) * rOuter * 0.55,
            rx: Math.max(18, rOuter * 0.52),
            ry: 16
          });
        }
        // Sculpted outer porcelain lobes (thick pillowy glaze scallops)
        for (let i = 0; i < lobesPerRing; i++) {
          const theta = (i / lobesPerRing) * Math.PI * 2 + tier * 0.35;
          const wave = 1 + 0.08 * Math.sin(i * 3);
          const dist = rOuter * 0.66 * wave;
          primitives.push({
            kind: "ceramicLobe",
            x: Math.cos(theta) * dist,
            y: yTier + (1 - t) * 4,
            z: Math.sin(theta) * dist,
            rx: Math.max(16, (34 + (1 - t) * 28) * treeCfg.widthScale),
            ry: Math.max(14, 24 + (1 - t) * 14),
            t,
            theta
          });
        }
      }
      // Smooth upper porcelain neck & apex leading into gold star
      for (let s = 0; s < 5; s++) {
        const f = 0.72 + (s / 5) * 0.25;
        const yApex = treeBottomY + f * treeHeight;
        const rApex = Math.max(10, getTreeRadiusAt(f, treeCfg) * 0.75);
        primitives.push({
          kind: "ceramicLobe",
          x: 0,
          y: yApex,
          z: 0,
          rx: rApex,
          ry: 24 * (1 - (s / 5) * 0.45),
          t: f,
          theta: 0
        });
      }
    }

    // Add 3D tilted glowing orbital pixel rings around tree for Cyberpunk mode
    if (styleId === "cyberpunk") {
      const rings = [
        { yCenter: 58, radius: 138, tiltX: 0.22, tiltZ: -0.18, segs: 52 },
        { yCenter: -74, radius: 186, tiltX: -0.18, tiltZ: 0.14, segs: 60 }
      ];
      for (const ring of rings) {
        for (let i = 0; i < ring.segs; i++) {
          const a0 = (i / ring.segs) * Math.PI * 2;
          const a1 = ((i + 1) / ring.segs) * Math.PI * 2;
          const x0 = Math.cos(a0) * ring.radius;
          const z0 = Math.sin(a0) * ring.radius;
          const y0 = ring.yCenter + Math.sin(a0) * ring.radius * ring.tiltX + Math.cos(a0) * ring.radius * ring.tiltZ;
          const x1 = Math.cos(a1) * ring.radius;
          const z1 = Math.sin(a1) * ring.radius;
          const y1 = ring.yCenter + Math.sin(a1) * ring.radius * ring.tiltX + Math.cos(a1) * ring.radius * ring.tiltZ;
          primitives.push({
            kind: "cyberRing",
            x: (x0 + x1) * 0.5,
            y: (y0 + y1) * 0.5,
            z: (z0 + z1) * 0.5,
            x0,
            y0,
            z0,
            x1,
            y1,
            z1,
            idx: i
          });
        }
      }
    }

    const projected = [];

    for (const item of primitives) {
      const p = projectPoint(item.x, item.y, item.z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
      item._p = p;

      if (item.kind === "streamerSegment") {
        item._p0 = projectPoint(item.p0.x, item.p0.y, item.p0.z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
        item._p1 = projectPoint(item.p1.x, item.p1.y, item.p1.z, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
      } else if (item.kind === "twig" || item.kind === "cyberRing") {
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
    const isVintage = styleId === "vintage";
    const isCeramic = styleId === "ceramic";
    const isMetalRuby = styleId === "metalruby";

    for (const item of projected) {
      const p = item._p;
      const sc = p.scale;

      if (item.kind === "potPanel") {
        if (isCyber) {
          // Stepped neon pixel gift/pedestal shadow base on cyan floor
          const pTop0 = projectPoint(Math.cos(item.a0) * item.rTop, item.yTop, Math.sin(item.a0) * item.rTop, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
          const pBot1 = projectPoint(Math.cos(item.a1) * item.rBot, item.yBot, Math.sin(item.a1) * item.rBot, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
          const bx = Math.round(Math.min(pTop0.sx, pBot1.sx));
          const by = Math.round(pTop0.sy);
          const bw = Math.max(8, Math.round(Math.abs(pBot1.sx - pTop0.sx)));
          const bh = Math.max(10, Math.round(Math.abs(pBot1.sy - pTop0.sy)));
          ctx.fillStyle = p.rx > 0 ? "#240a4d" : "#0b194a";
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = p.rx > 0 ? "#ff1ec8" : "#00f0ff";
          ctx.fillRect(bx, by + bh - 3, bw, 3);
        } else {
          // Wooden / brass / ceramic planter base
          const pTop0 = projectPoint(Math.cos(item.a0) * item.rTop, item.yTop, Math.sin(item.a0) * item.rTop, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
          const pTop1 = projectPoint(Math.cos(item.a1) * item.rTop, item.yTop, Math.sin(item.a1) * item.rTop, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
          const pBot1 = projectPoint(Math.cos(item.a1) * item.rBot, item.yBot, Math.sin(item.a1) * item.rBot, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);
          const pBot0 = projectPoint(Math.cos(item.a0) * item.rBot, item.yBot, Math.sin(item.a0) * item.rBot, cosY, sinY, cosP, sinP, fov, camDist, cx, cy, zoom);

          const facing = Math.max(0, Math.min(1, 0.45 - p.depth / 90 - p.rx / 140));
          const light = 18 + facing * 26;
          ctx.beginPath();
          ctx.moveTo(pTop0.sx, pTop0.sy);
          ctx.lineTo(pTop1.sx, pTop1.sy);
          ctx.lineTo(pBot1.sx, pBot1.sy);
          ctx.lineTo(pBot0.sx, pBot0.sy);
          ctx.closePath();
          ctx.fillStyle = isInk
            ? "#d6c8b4"
            : isMetalRuby
            ? hsl(41, 68, 24 + facing * 42)
            : isCeramic
            ? hsl(210, 18, 76 + facing * 20)
            : isVintage
            ? hsl(28, 46, 36 + facing * 18)
            : hsl(18, 52, light);
          ctx.fill();
          ctx.strokeStyle = isInk || isVintage
            ? "#2b241d"
            : isMetalRuby
            ? "rgba(255, 240, 190, 0.35)"
            : "rgba(0,0,0,0.18)";
          ctx.lineWidth = isInk || isVintage ? 1.2 : 0.7;
          ctx.stroke();
        }
      } else if (item.kind === "trunk") {
        const w = item.r * sc * 2;
        const h = item.h * sc;
        if (isCyber) {
          const bx = Math.round(p.sx - w * 0.5);
          const by = Math.round(p.sy - h * 0.5);
          const bw = Math.round(w);
          const bh = Math.round(h);
          const tg = ctx.createLinearGradient(bx, by, bx + bw, by);
          tg.addColorStop(0, "#1d0742");
          tg.addColorStop(0.55, "#3a0e68");
          tg.addColorStop(1, "#0f174a");
          ctx.fillStyle = tg;
          ctx.fillRect(bx, by, bw, bh);
          // Horizontal glitch scanlines across trunk
          ctx.fillStyle = "rgba(255, 30, 200, 0.55)";
          ctx.fillRect(bx, by + Math.round(bh * 0.3), bw, 2);
          ctx.fillStyle = "rgba(0, 240, 255, 0.55)";
          ctx.fillRect(bx + 2, by + Math.round(bh * 0.7), Math.max(2, bw - 4), 2);
        } else if (isInk) {
          ctx.fillStyle = "#7c6855";
          ctx.fillRect(p.sx - w * 0.5, p.sy - h * 0.5, w, h);
          ctx.strokeStyle = "#1f1914";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(p.sx - w * 0.5, p.sy - h * 0.5, w, h);
        } else {
          if (isMetalRuby) {
            const tg = ctx.createLinearGradient(p.sx - w * 0.5, p.sy, p.sx + w * 0.5, p.sy);
            tg.addColorStop(0, "#4a3512");
            tg.addColorStop(0.35, "#d4af37");
            tg.addColorStop(0.55, "#fef3c7");
            tg.addColorStop(1, "#3b2608");
            ctx.fillStyle = tg;
          } else if (isCeramic) {
            const tg = ctx.createLinearGradient(p.sx - w * 0.5, p.sy, p.sx + w * 0.5, p.sy);
            tg.addColorStop(0, "#6b4c3b");
            tg.addColorStop(0.32, "#b48a72");
            tg.addColorStop(0.45, "#f5ebe4");
            tg.addColorStop(1, "#4e3324");
            ctx.fillStyle = tg;
          } else {
            const tg = ctx.createLinearGradient(p.sx - w * 0.5, p.sy, p.sx + w * 0.5, p.sy);
            tg.addColorStop(0, "#2f1d12");
            tg.addColorStop(0.32, "#63412b");
            tg.addColorStop(0.65, "#4a301f");
            tg.addColorStop(1, "#24150c");
            ctx.fillStyle = tg;
          }
          ctx.fillRect(p.sx - w * 0.5, p.sy - h * 0.5, w, h);
          if (isVintage) {
            ctx.strokeStyle = "#1f1914";
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.sx - w * 0.5, p.sy - h * 0.5, w, h);
          } else if (!isMetalRuby && !isCeramic && w > 5) {
            ctx.strokeStyle = "rgba(22, 12, 6, 0.45)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.sx - w * 0.16, p.sy - h * 0.42);
            ctx.lineTo(p.sx - w * 0.12, p.sy + h * 0.42);
            ctx.moveTo(p.sx + w * 0.18, p.sy - h * 0.35);
            ctx.lineTo(p.sx + w * 0.15, p.sy + h * 0.35);
            ctx.stroke();
          }
        }
      } else if (item.kind === "cyberRing") {
        // Glowing pixel-stepped orbital halo wrapping in 3D
        const p0 = item._p0;
        const p1 = item._p1;
        ctx.save();
        ctx.lineCap = "square";
        // Outer cyan/magenta neon aura
        ctx.strokeStyle = item.idx % 2 === 0 ? "rgba(0, 245, 255, 0.55)" : "rgba(255, 30, 200, 0.55)";
        ctx.lineWidth = Math.max(4, 9 * sc);
        ctx.beginPath();
        ctx.moveTo(Math.round(p0.sx), Math.round(p0.sy));
        ctx.lineTo(Math.round(p1.sx), Math.round(p1.sy));
        ctx.stroke();

        // Crisp bright white-cyan core
        ctx.strokeStyle = item.idx % 5 === 0 ? "#a5f3fc" : "#ffffff";
        ctx.lineWidth = Math.max(1.5, 3 * sc);
        ctx.stroke();
        ctx.restore();
      } else if (item.kind === "ceramicPearlBase") {
        // Luminous champagne-pearl spherical finial hanging underneath the ceramic tree
        const pr = item.r * sc;
        const pg = ctx.createRadialGradient(p.sx - pr * 0.3, p.sy - pr * 0.28, pr * 0.08, p.sx, p.sy, pr);
        pg.addColorStop(0, "#fffdf9");
        pg.addColorStop(0.28, "#f3dfd1");
        pg.addColorStop(0.68, "#cfb09d");
        pg.addColorStop(0.92, "#9f7f6d");
        pg.addColorStop(1, "#e5cfc0"); // Soft bottom bounce glow
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, pr, 0, Math.PI * 2);
        ctx.fill();

        // Crisp pearlescent softbox reflection
        ctx.save();
        ctx.translate(p.sx - pr * 0.34, p.sy - pr * 0.3);
        ctx.rotate(-0.45);
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 0.26, pr * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (item.kind === "ceramicShade") {
        const rx = item.rx * sc;
        const ry = item.ry * sc;
        const cerHue = state.treeHue === 138 ? 152 : state.treeHue;
        const cerSat = state.treeHue === 138 ? 28 : 48;
        ctx.fillStyle = hsl(cerHue + 4, cerSat + 4, 34, 0.92);
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === "ceramicLobe") {
        const rx = item.rx * sc;
        const ry = item.ry * sc;
        const cerHue = state.treeHue === 138 ? 152 : state.treeHue;
        const cerSat = state.treeHue === 138 ? Math.max(12, 28 - frostAmt * 16) : Math.max(18, 56 - frostAmt * 30);
        const frontLight = Math.max(0, Math.min(1, 0.62 - p.depth / 260 - p.rx / 340));
        const baseL = 56 + frontLight * 18 + frostAmt * 18;

        const cg = ctx.createRadialGradient(
          p.sx - rx * 0.28,
          p.sy - ry * 0.42,
          rx * 0.05,
          p.sx,
          p.sy,
          rx * 1.08
        );
        cg.addColorStop(0, "#ffffff");
        cg.addColorStop(0.16, hsl(cerHue, cerSat, Math.min(92, baseL + 16)));
        cg.addColorStop(0.58, hsl(cerHue, cerSat, Math.min(78, baseL)));
        cg.addColorStop(0.88, hsl(cerHue + 4, cerSat + 6, Math.max(24, baseL - 22)));
        cg.addColorStop(1, hsl(cerHue, cerSat, Math.min(84, baseL + 6)));

        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rx, ry * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();

        // Liquid-gloss white highlight streak on front-facing porcelain folds
        if (p.depth < 70) {
          ctx.save();
          ctx.translate(p.sx - rx * 0.28, p.sy - ry * 0.34);
          ctx.rotate(-0.48);
          ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.28, ry * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (item.kind === "twig") {
        ctx.beginPath();
        ctx.moveTo(item._p0.sx, item._p0.sy);
        ctx.lineTo(item._p1.sx, item._p1.sy);
        ctx.strokeStyle = isCyber
          ? "#a855f7"
          : isInk || isVintage
          ? "#2a2118"
          : isMetalRuby
          ? "#d4af37"
          : "#5c3d28";
        ctx.lineWidth = Math.max(2, 4.2 * sc);
        ctx.lineCap = "round";
        ctx.stroke();
      } else if (item.kind === "foliage") {
        const rx = item.rx * sc;
        const ry = item.ry * sc;
        // Lighting from front-left-top + depth AO
        const depthAO = Math.max(0.45, Math.min(1.08, 0.85 - p.depth / 380));
        const frontLight = Math.max(0, Math.min(1, 0.58 - p.depth / 260 - p.rx / 360));
        const baseL = (15 + item.shade * 20 + frontLight * 20) * depthAO;
        const sat = Math.max(18, 70 - frostAmt * 42);
        const finalL = baseL + frostAmt * item.frostBias * 38;

        if (isOrigami) {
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
          // Stepped 3D voxel / glitch-pixel blocks matching cyber-voxel aesthetic
          const hash = Math.abs(Math.sin(item.angle * 17.3 + item.y * 0.13) * 1000);
          const cyberPalette = [
            "#041628", // Deep obsidian shadow voxel
            "#09384c", // Dark cyber teal
            "#00f0ff", // Electric cyan
            "#ff1ec8", // Hot neon magenta
            "#ffd600", // Laser yellow
            "#ff2a3c", // Neon crimson
            "#22ff66", // Acid emerald
            "#041628"
          ];
          const hueShift = state.treeHue === 138 ? 0 : state.treeHue - 138;
          const bw = Math.max(8, Math.round(rx * 0.95));
          const bh = Math.max(7, Math.round(ry * 0.95));
          const bx = Math.round(p.sx - bw * 0.5);
          const by = Math.round(p.sy - bh * 0.5);

          // Primary voxel block
          const baseCol = cyberPalette[Math.floor(hash) % cyberPalette.length];
          ctx.fillStyle = baseCol;
          ctx.fillRect(bx, by, bw, bh);

          // Secondary offset bright pixel block (creates jagged voxel silhouette)
          const subW = Math.max(5, Math.round(bw * 0.55));
          const subH = Math.max(5, Math.round(bh * 0.58));
          const offX = (Math.floor(hash * 3) % 2 === 0 ? 1 : -1) * Math.round(bw * 0.32);
          const offY = (Math.floor(hash * 5) % 2 === 0 ? -1 : 1) * Math.round(bh * 0.25);
          const accentColor =
            hueShift !== 0 && Math.floor(hash) % 3 === 0
              ? hsl(state.treeHue, 96, 56)
              : cyberPalette[(Math.floor(hash) + 2) % cyberPalette.length];
          ctx.fillStyle = accentColor;
          ctx.fillRect(bx + offX, by + offY, subW, subH);

          // Horizontal scanline / code-matrix micro-bars inside foreground blocks
          if (p.depth < 110 && bw > 11) {
            const lineCol = Math.floor(hash * 7) % 2 === 0 ? "#00f5ff" : "#ffd600";
            ctx.fillStyle = lineCol;
            for (let s = 1; s < bh - 2; s += 4) {
              ctx.fillRect(bx + 2, by + s, Math.max(3, bw - 5), 1.5);
            }
          }
          // Frost acts as bright icy white-cyan pixel caps
          if (frostAmt > 0.22 && item.frostBias > 0.48) {
            ctx.fillStyle = `rgba(224, 248, 255, ${(frostAmt * 0.78).toFixed(2)})`;
            ctx.fillRect(bx, by, bw, Math.max(2, Math.round(bh * 0.28)));
          }
        } else if (isInk) {
          ctx.beginPath();
          ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = hsl(state.treeHue, Math.min(45, sat), Math.min(86, finalL + 16), 0.75);
          ctx.fill();
          ctx.strokeStyle = "#1e1b18";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(p.sx - rx * 0.55, p.sy - ry * 0.25);
          ctx.lineTo(p.sx + rx * 0.35, p.sy + ry * 0.45);
          ctx.strokeStyle = "rgba(30, 27, 24, 0.55)";
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else if (isVintage) {
          // Mid-century graphic print bough: muted retro ink + subtle dark umber edge
          const vHue = state.treeHue === 138 ? 148 : state.treeHue;
          const vSat = Math.max(22, sat * 0.62);
          const vL = Math.min(84, finalL + 10);
          ctx.beginPath();
          ctx.moveTo(p.sx - rx * 0.95, p.sy + ry * 0.42);
          ctx.quadraticCurveTo(p.sx, p.sy - ry * 1.15, p.sx + rx * 0.95, p.sy + ry * 0.42);
          ctx.lineTo(p.sx + rx * 0.48, p.sy + ry * 0.86);
          ctx.lineTo(p.sx, p.sy + ry * 0.68);
          ctx.lineTo(p.sx - rx * 0.48, p.sy + ry * 0.86);
          ctx.closePath();
          ctx.fillStyle = hsl(vHue, vSat, vL, 0.95);
          ctx.fill();
          ctx.strokeStyle = "rgba(42, 31, 22, 0.65)";
          ctx.lineWidth = 1.25;
          ctx.stroke();
          if (frostAmt > 0.14 && item.frostBias > 0.45) {
            ctx.fillStyle = `rgba(248, 240, 222, ${(frostAmt * 0.65).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(p.sx, p.sy - ry * 0.18, rx * 0.56, ry * 0.34, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (isCeramic) {
          // Glossy glazed ceramic bough lobe with studio softbox sheen
          const cSat = Math.min(88, sat + 10);
          const cg = ctx.createRadialGradient(
            p.sx - rx * 0.28,
            p.sy - ry * 0.38,
            rx * 0.06,
            p.sx,
            p.sy,
            rx * 1.05
          );
          cg.addColorStop(0, "#ffffff");
          cg.addColorStop(0.18, hsl(state.treeHue, cSat, Math.min(82, finalL + 26)));
          cg.addColorStop(0.65, hsl(state.treeHue, cSat, Math.min(64, finalL + 4)));
          cg.addColorStop(1, hsl(state.treeHue - 6, cSat, Math.max(12, finalL - 14)));
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(p.sx, p.sy, rx * 0.96, ry * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();

          // Crisp glazed porcelain specular streak
          ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
          ctx.beginPath();
          ctx.ellipse(p.sx - rx * 0.28, p.sy - ry * 0.32, rx * 0.26, ry * 0.14, -0.35, 0, Math.PI * 2);
          ctx.fill();

          if (frostAmt > 0.15 && item.frostBias > 0.45) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(frostAmt * 0.55).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(p.sx + rx * 0.1, p.sy - ry * 0.22, rx * 0.45, ry * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (isMetalRuby) {
          // Sculpted brushed champagne-gold / anodized metallic pine spray
          const metalHue = state.treeHue === 138 ? 43 : (43 * 0.65 + state.treeHue * 0.35);
          const metalSat = state.treeHue === 138 ? 64 : 52;
          const mg = ctx.createLinearGradient(p.sx - rx, p.sy - ry, p.sx + rx, p.sy + ry);
          mg.addColorStop(0, hsl(metalHue - 6, metalSat, Math.max(16, finalL * 0.65)));
          mg.addColorStop(0.32, hsl(metalHue, metalSat + 10, Math.min(82, finalL + 28)));
          mg.addColorStop(0.5, hsl(metalHue + 4, 42, Math.min(94, finalL + 42)));
          mg.addColorStop(0.74, hsl(metalHue, metalSat, Math.min(62, finalL + 8)));
          mg.addColorStop(1, hsl(metalHue - 8, metalSat, Math.max(12, finalL * 0.45)));

          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.moveTo(p.sx - rx * 0.98, p.sy + ry * 0.45);
          ctx.lineTo(p.sx - rx * 0.42, p.sy - ry * 0.55);
          ctx.lineTo(p.sx, p.sy - ry * 1.12);
          ctx.lineTo(p.sx + rx * 0.42, p.sy - ry * 0.55);
          ctx.lineTo(p.sx + rx * 0.98, p.sy + ry * 0.45);
          ctx.lineTo(p.sx + rx * 0.42, p.sy + ry * 0.85);
          ctx.lineTo(p.sx, p.sy + ry * 0.62);
          ctx.lineTo(p.sx - rx * 0.42, p.sy + ry * 0.85);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = "rgba(255, 246, 205, 0.45)";
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else {
          // Realistic layered pine bough spray with serrated needle silhouette & fine needle strokes
          const alpha = isWatercolor ? 0.68 : 0.98;
          const grad = ctx.createRadialGradient(
            p.sx - rx * 0.22,
            p.sy - ry * 0.35,
            rx * 0.08,
            p.sx,
            p.sy + ry * 0.1,
            rx * 1.15
          );
          const tipL = Math.min(94, finalL + 14);
          const midL = Math.max(12, finalL);
          const deepL = Math.max(6, finalL - 16);
          grad.addColorStop(0, hsl(state.treeHue + 4, sat, tipL, alpha));
          grad.addColorStop(0.55, hsl(state.treeHue, sat * 0.98, midL, alpha));
          grad.addColorStop(1, hsl(state.treeHue - 10, sat * 0.9, deepL, alpha));

          ctx.fillStyle = grad;
          ctx.beginPath();
          // Serrated organic pine-spray perimeter (7 scalloped needle points)
          ctx.moveTo(p.sx - rx, p.sy + ry * 0.38);
          ctx.lineTo(p.sx - rx * 0.68, p.sy - ry * 0.28);
          ctx.lineTo(p.sx - rx * 0.38, p.sy - ry * 0.08);
          ctx.lineTo(p.sx - rx * 0.18, p.sy - ry * 0.96);
          ctx.lineTo(p.sx, p.sy - ry * 0.55);
          ctx.lineTo(p.sx + rx * 0.22, p.sy - ry * 0.94);
          ctx.lineTo(p.sx + rx * 0.42, p.sy - ry * 0.1);
          ctx.lineTo(p.sx + rx * 0.72, p.sy - ry * 0.24);
          ctx.lineTo(p.sx + rx, p.sy + ry * 0.38);
          ctx.lineTo(p.sx + rx * 0.58, p.sy + ry * 0.88);
          ctx.lineTo(p.sx + rx * 0.22, p.sy + ry * 0.64);
          ctx.lineTo(p.sx, p.sy + ry * 0.92);
          ctx.lineTo(p.sx - rx * 0.24, p.sy + ry * 0.64);
          ctx.lineTo(p.sx - rx * 0.58, p.sy + ry * 0.88);
          ctx.closePath();
          ctx.fill();

          // Fine pine needle strokes on foreground boughs for organic conifer texture
          if (!isWatercolor && p.depth < 110 && rx > 11) {
            ctx.strokeStyle = hsl(state.treeHue + 6, Math.max(15, sat - 8), Math.min(92, tipL + 8), 0.36);
            ctx.lineWidth = Math.max(0.8, 1.15 * sc);
            ctx.lineCap = "round";
            ctx.beginPath();
            for (let n = -3; n <= 3; n++) {
              const nx = p.sx + n * rx * 0.22;
              const ny = p.sy + Math.abs(n) * ry * 0.08;
              ctx.moveTo(nx, ny);
              ctx.lineTo(nx + n * rx * 0.1, ny + ry * 0.46);
            }
            ctx.stroke();
          }

          if (frostAmt > 0.12 && item.frostBias > 0.42) {
            ctx.fillStyle = `rgba(244, 249, 255, ${(frostAmt * 0.66 * item.frostBias).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(p.sx, p.sy - ry * 0.18, rx * 0.68, ry * 0.38, 0, 0, Math.PI * 2);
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
        if (!isInk && !isVintage && !isCeramic) {
          const halo = ctx.createRadialGradient(p.sx, p.sy, 2, p.sx, p.sy, sz * 2.4);
          if (isCyber) {
            halo.addColorStop(0, "rgba(255, 255, 255, 0.95)");
            halo.addColorStop(0.45, "rgba(56, 189, 248, 0.45)");
            halo.addColorStop(1, "rgba(236, 72, 153, 0)");
          } else {
            halo.addColorStop(0, "rgba(254, 240, 138, 0.85)");
            halo.addColorStop(0.5, "rgba(250, 204, 21, 0.25)");
            halo.addColorStop(1, "rgba(250, 204, 21, 0)");
          }
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, sz * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // In Ceramic mode: vertical 24k gold hanging ribbon/rod + jump-ring into star topper
        if (isCeramic) {
          const rodW = Math.max(3, 5.5 * sc);
          const rodGrad = ctx.createLinearGradient(p.sx - rodW, 0, p.sx + rodW, 0);
          rodGrad.addColorStop(0, "#92400e");
          rodGrad.addColorStop(0.38, "#fef08a");
          rodGrad.addColorStop(0.65, "#eab308");
          rodGrad.addColorStop(1, "#78350f");
          ctx.fillStyle = rodGrad;
          ctx.fillRect(p.sx - rodW * 0.5, 0, rodW, Math.max(0, p.sy - sz * 1.15));

          // Eyelet jump-ring
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = Math.max(1.5, 2.2 * sc);
          ctx.beginPath();
          ctx.arc(p.sx, p.sy - sz * 1.02, Math.max(3, 4.5 * sc), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Faceted 3D beveled star topper (6-point sculptural gold star in Ceramic mode)
        const spikes = isCeramic ? 6 : 5;
        const cyberStarFacets = ["#ffffff", "#a5f3fc", "#f9a8d4", "#fef08a", "#e0f2fe"];
        for (let i = 0; i < spikes * 2; i++) {
          const a0 = -Math.PI / 2 + (i * Math.PI) / spikes;
          const a1 = -Math.PI / 2 + ((i + 1) * Math.PI) / spikes;
          const r0 = i % 2 === 0 ? sz : sz * 0.42;
          const r1 = i % 2 === 0 ? sz * 0.42 : sz;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy);
          ctx.lineTo(p.sx + Math.cos(a0) * r0, p.sy + Math.sin(a0) * r0);
          ctx.lineTo(p.sx + Math.cos(a1) * r1, p.sy + Math.sin(a1) * r1);
          ctx.closePath();
          const brightFacet = i % 2 === 0;
          ctx.fillStyle = isCyber
            ? cyberStarFacets[i % cyberStarFacets.length]
            : isInk
            ? brightFacet ? "#f7e094" : "#d6b04d"
            : isVintage
            ? brightFacet ? "#e6c36e" : "#b88a36"
            : isCeramic
            ? brightFacet ? "#fef08a" : "#b45309"
            : isMetalRuby
            ? brightFacet ? "#fffbeb" : "#d4af37"
            : brightFacet ? "#fef08a" : "#ca8a04";
          ctx.fill();
        }
        drawStarShape(ctx, p.sx, p.sy, spikes, sz, sz * 0.42);
        ctx.strokeStyle = isCyber
          ? "#ffffff"
          : isInk || isVintage
          ? "#2b2118"
          : isCeramic
          ? "#fde68a"
          : "rgba(255,255,255,0.45)";
        ctx.lineWidth = isInk || isVintage || isCyber ? 1.5 : 1.0;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawStreamerSegment(ctx, item, sc, timeSec, styleId) {
    const p0 = item._p0;
    const p1 = item._p1;
    const isInk = styleId === "ink";
    const isCyber = styleId === "cyberpunk";
    const isVintage = styleId === "vintage";
    const isMetalRuby = styleId === "metalruby";
    const hue = isMetalRuby ? 43 : item.hue;
    const satBoost = isVintage ? 0.62 : 1.0;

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
      ctx.strokeStyle = isInk ? "#2b241d" : hsl(hue, 86 * satBoost, isMetalRuby ? 72 : 66, 0.92);
      ctx.lineWidth = Math.max(3, 9 * sc);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-len * 0.6, 0);
      ctx.lineTo(len * 0.6, 0);
      ctx.stroke();

      // Tinsel bristles
      ctx.strokeStyle = isInk ? "#4a3f35" : hsl(hue, 96 * satBoost, 86, 0.9);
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
      ctx.fillStyle = isInk ? "#f3efe6" : hsl(hue, 38 * satBoost, isMetalRuby ? 88 : 86);
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.beginPath();
      ctx.arc(mx - r * 0.3, my - r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      if (isInk || isVintage) {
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
      ctx.fillStyle = isInk ? hsl(hue, 45, 62) : hsl(hue, 84 * satBoost, isMetalRuby ? 60 : 52, 0.94);
      ctx.fill();
      ctx.strokeStyle = isInk || isVintage ? "#1e1b18" : hsl(hue, 95, 78, 0.8);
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
    const r = Math.max(3.8, item.size * sc);
    const sx = p.sx;
    const sy = p.sy;
    const hue = item.hue;
    const isInk = styleId === "ink";
    const isCyber = styleId === "cyberpunk";
    const isVintage = styleId === "vintage";
    const isCeramic = styleId === "ceramic";
    const isMetalRuby = styleId === "metalruby";

    // Subtle shadow cast behind ornament onto foliage
    if (!isInk && !isCyber) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
      ctx.beginPath();
      ctx.ellipse(sx + r * 0.22, sy + r * 0.28, r * 0.9, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Realistic brass/silver wire hanger loop + hook (skip in Ceramic where gems are embedded)
    if (!isCeramic) {
      ctx.strokeStyle = isInk || isVintage ? "#2b241d" : isMetalRuby ? "#fef3c7" : "#eab308";
      ctx.lineWidth = Math.max(1, 1.35 * sc);
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.48);
      ctx.lineTo(sx, sy - r * 0.86);
      ctx.stroke();
    }

    // Embedded sparkling pavé rhinestone / crystal clusters in Ceramic mode
    if (isCeramic && item.ornamentType === 0) {
      const gr = r * 0.92;
      const isAqua = item.idx % 3 === 1;
      const gemPalette = isAqua
        ? ["#e0f2fe", "#67e8f9", "#0e7490", "#ffffff"]
        : ["#fef3c7", "#f5d0b5", "#b45309", "#ffffff"];

      // Gold bezel setting
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.arc(sx, sy, gr * 1.08, 0, Math.PI * 2);
      ctx.fill();

      // Multi-faceted pavé crystal stones
      const facets = [
        [0, 0, gr * 0.46, gemPalette[0]],
        [-gr * 0.42, -gr * 0.25, gr * 0.34, gemPalette[3]],
        [gr * 0.4, -gr * 0.28, gr * 0.32, gemPalette[1]],
        [-gr * 0.32, gr * 0.4, gr * 0.34, gemPalette[1]],
        [gr * 0.36, gr * 0.36, gr * 0.34, gemPalette[2]]
      ];
      for (const [fx, fy, fr, fc] of facets) {
        ctx.fillStyle = fc;
        ctx.beginPath();
        ctx.arc(sx + fx, sy + fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sharp white sparkle glint
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sx - gr * 0.22, sy - gr * 0.22, gr * 0.18, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Iridescent holographic crystal diamond ornaments in Cyberpunk mode
    if (isCyber) {
      const dr = r * 1.18;
      const halo = ctx.createRadialGradient(sx, sy, 1, sx, sy, dr * 1.9);
      halo.addColorStop(0, "rgba(255, 255, 255, 0.65)");
      halo.addColorStop(0.45, "rgba(56, 189, 248, 0.28)");
      halo.addColorStop(1, "rgba(236, 72, 153, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, dr * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // 4-quadrant faceted holographic crystal diamond
      const hw = dr * 0.78;
      const hh = dr * 1.24;
      const facets = [
        [[0, -hh], [-hw, 0], [0, -hh * 0.08], "#ffffff"], // Top-left bright white-ice
        [[0, -hh], [hw, 0], [0, -hh * 0.08], "#a5f3fc"], // Top-right cyan prism
        [[-hw, 0], [0, hh], [0, hh * 0.08], "#f9a8d4"], // Bottom-left rose-magenta prism
        [[hw, 0], [0, hh], [0, hh * 0.08], "#fef08a"] // Bottom-right champagne-rainbow
      ];
      for (const [pA, pB, pC, col] of facets) {
        ctx.beginPath();
        ctx.moveTo(sx + pA[0], sy + pA[1]);
        ctx.lineTo(sx + pB[0], sy + pB[1]);
        ctx.lineTo(sx + pC[0], sy + pC[1]);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
      }
      // Inner center diamond facet
      ctx.beginPath();
      ctx.moveTo(sx, sy - hh * 0.45);
      ctx.lineTo(sx + hw * 0.42, sy);
      ctx.lineTo(sx, sy + hh * 0.45);
      ctx.lineTo(sx - hw * 0.42, sy);
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fill();

      // Crisp crystal outline
      ctx.beginPath();
      ctx.moveTo(sx, sy - hh);
      ctx.lineTo(sx + hw, sy);
      ctx.lineTo(sx, sy + hh);
      ctx.lineTo(sx - hw, sy);
      ctx.closePath();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      return;
    }

    if (item.ornamentType === 0) {
      // Realistic Glass / Ceramic / Metallic Bauble
      const effHue = isMetalRuby ? (item.idx % 2 === 0 ? 43 : (hue * 0.35 + 43 * 0.65)) : hue;
      const effSat = isVintage ? 52 : isMetalRuby ? 58 : isCeramic ? 92 : 86;

      const grad = ctx.createRadialGradient(sx - r * 0.34, sy - r * 0.34, r * 0.08, sx, sy, r);
      if (isMetalRuby) {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.22, hsl(effHue, 50, 88));
        grad.addColorStop(0.62, hsl(effHue, 64, 52));
        grad.addColorStop(0.88, hsl(effHue - 8, 60, 22));
        grad.addColorStop(1, hsl(effHue, 55, 44));
      } else {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.22, hsl(effHue, effSat, isCeramic ? 72 : 66));
        grad.addColorStop(0.72, hsl(effHue, effSat, isVintage ? 42 : 44));
        grad.addColorStop(0.92, hsl(effHue, effSat, 20));
        grad.addColorStop(1, hsl(effHue, effSat * 0.8, 34)); // Warm reflected rim light
      }

      ctx.fillStyle = isInk ? hsl(effHue, 55, 58) : grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Glossy specular window reflection (extra crisp on Ceramic & Realistic)
      if (!isInk && !isVintage) {
        ctx.save();
        ctx.translate(sx - r * 0.36, sy - r * 0.36);
        ctx.rotate(-0.6);
        ctx.fillStyle = isCeramic ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.72)";
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.28, r * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (isVintage) {
        // Vintage mercury-glass decorative band
        ctx.strokeStyle = "rgba(250, 240, 215, 0.65)";
        ctx.lineWidth = Math.max(1.2, r * 0.16);
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.72, -0.3, Math.PI + 0.3);
        ctx.stroke();
      }

      if (isInk || isCyber || isVintage) {
        ctx.strokeStyle = isCyber ? hsl(effHue, 100, 75) : "#241c15";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Ribbed metallic ornament crown cap
      const capW = r * 0.56;
      const capH = r * 0.28;
      const capGrad = ctx.createLinearGradient(sx - capW * 0.5, sy - r, sx + capW * 0.5, sy - r);
      capGrad.addColorStop(0, "#92400e");
      capGrad.addColorStop(0.45, "#fde68a");
      capGrad.addColorStop(1, "#78350f");
      ctx.fillStyle = isInk ? "#c7a354" : capGrad;
      ctx.fillRect(sx - capW * 0.5, sy - r * 1.12, capW, capH);
      ctx.strokeStyle = isInk || isVintage ? "#241c15" : "rgba(255,255,255,0.35)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(sx - capW * 0.5, sy - r * 1.12, capW, capH);
    } else if (item.ornamentType === 1) {
      // Faceted 3D Crystal / Metallic Stars
      const spikes = 6;
      const rot = item.seed * 2;
      const outerR = r * 1.18;
      const innerR = r * 0.44;
      const effHue = isMetalRuby ? 44 : hue;
      const effSat = isVintage ? 52 : isMetalRuby ? 64 : 88;
      for (let i = 0; i < spikes * 2; i++) {
        const a0 = rot + (i * Math.PI) / spikes;
        const a1 = rot + ((i + 1) * Math.PI) / spikes;
        const r0 = i % 2 === 0 ? outerR : innerR;
        const r1 = i % 2 === 0 ? innerR : outerR;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a0) * r0, sy + Math.sin(a0) * r0);
        ctx.lineTo(sx + Math.cos(a1) * r1, sy + Math.sin(a1) * r1);
        ctx.closePath();
        const lit = i % 2 === 0;
        ctx.fillStyle = isInk
          ? lit ? hsl(effHue, 50, 72) : hsl(effHue, 50, 52)
          : lit
          ? hsl(effHue, effSat, isCeramic ? 84 : 78)
          : hsl(effHue, effSat, 42);
        ctx.fill();
      }
      drawStarShape(ctx, sx, sy, spikes, outerR, innerR, rot);
      ctx.strokeStyle = isInk || isVintage ? "#241c15" : "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Center jewel glint
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.ornamentType === 2) {
      // Realistic Glossy Striped Candy Canes
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((item.seed - 0.5) * 0.4);
      ctx.lineCap = "round";
      const caneW = Math.max(2.8, r * 0.5);

      // Shadow outline / base
      ctx.strokeStyle = isMetalRuby ? "#e2e8f0" : "#f8fafc";
      ctx.lineWidth = caneW;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.02);
      ctx.lineTo(0, -r * 0.44);
      ctx.arc(r * 0.4, -r * 0.44, r * 0.4, Math.PI, 0, false);
      ctx.stroke();

      // Stripes
      ctx.strokeStyle = isMetalRuby ? "#d4af37" : hsl(hue, isVintage ? 58 : 88, 46);
      ctx.setLineDash([r * 0.34, r * 0.34]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glossy specular ridge along cane
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = Math.max(1, caneW * 0.25);
      ctx.beginPath();
      ctx.moveTo(-caneW * 0.2, r * 0.94);
      ctx.lineTo(-caneW * 0.2, -r * 0.44);
      ctx.stroke();
      ctx.restore();
    } else if (item.ornamentType === 3) {
      // Fluted 3D Glass Icicles
      const effHue = isMetalRuby ? 44 : hue;
      // Left lit facet
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.42, sy - r * 0.65);
      ctx.lineTo(sx, sy - r * 0.65);
      ctx.lineTo(sx, sy + r * 1.72);
      ctx.closePath();
      ctx.fillStyle = isCeramic ? "rgba(255,255,255,0.92)" : hsl(effHue, 70, 82, 0.9);
      ctx.fill();

      // Right shaded facet
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 0.65);
      ctx.lineTo(sx + r * 0.42, sy - r * 0.65);
      ctx.lineTo(sx, sy + r * 1.72);
      ctx.closePath();
      ctx.fillStyle = hsl(effHue, isVintage ? 48 : 80, 48, 0.92);
      ctx.fill();

      // Specular edge
      ctx.strokeStyle = isInk || isVintage ? "#241c15" : "rgba(255,255,255,0.8)";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.12, sy - r * 0.55);
      ctx.lineTo(sx - r * 0.02, sy + r * 1.45);
      ctx.stroke();
    } else if (item.ornamentType === 4) {
      // Detailed Victorian / Brass Fairy Lanterns
      const glow = 0.72 + 0.28 * Math.sin(timeSec * 4 + item.idx);
      const halo = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * 2.1);
      halo.addColorStop(0, hsl(hue, 100, 75, 0.65 * glow));
      halo.addColorStop(1, "rgba(255,220,100,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Lantern frame & pitched roof cap
      ctx.fillStyle = isMetalRuby ? "#d4af37" : "#1e293b";
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.68, sy - r * 0.68);
      ctx.lineTo(sx, sy - r * 1.1);
      ctx.lineTo(sx + r * 0.68, sy - r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(sx - r * 0.58, sy - r * 0.68, r * 1.16, r * 1.48);

      // Glowing glass panes
      const paneG = ctx.createRadialGradient(sx, sy + r * 0.08, 1, sx, sy + r * 0.08, r * 0.7);
      paneG.addColorStop(0, "#ffffff");
      paneG.addColorStop(0.55, hsl(hue, 100, 68));
      paneG.addColorStop(1, hsl(hue, 90, 42));
      ctx.fillStyle = paneG;
      ctx.fillRect(sx - r * 0.4, sy - r * 0.52, r * 0.8, r * 1.12);

      // Center mullion bar
      ctx.fillStyle = isMetalRuby ? "#78350f" : "#0f172a";
      ctx.fillRect(sx - r * 0.05, sy - r * 0.52, r * 0.1, r * 1.12);
    } else if (item.ornamentType === 5) {
      // Realistic Brushed Metallic Jingle Bells
      const effHue = isMetalRuby ? 43 : hue;
      const bg = ctx.createLinearGradient(sx - r * 0.85, sy, sx + r * 0.85, sy);
      bg.addColorStop(0, hsl(effHue - 6, 65, 30));
      bg.addColorStop(0.35, hsl(effHue, 75, 72));
      bg.addColorStop(0.52, "#fffbeb");
      bg.addColorStop(1, hsl(effHue - 8, 70, 26));

      ctx.beginPath();
      ctx.moveTo(sx - r * 0.54, sy - r * 0.48);
      ctx.quadraticCurveTo(sx, sy - r * 1.14, sx + r * 0.54, sy - r * 0.48);
      ctx.lineTo(sx + r * 0.86, sy + r * 0.64);
      ctx.quadraticCurveTo(sx, sy + r * 0.82, sx - r * 0.86, sy + r * 0.64);
      ctx.closePath();
      ctx.fillStyle = isInk ? hsl(effHue, 55, 58) : bg;
      ctx.fill();
      ctx.strokeStyle = isInk || isVintage ? "#241c15" : "rgba(255, 251, 235, 0.7)";
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Keyhole jingle slit + clapper ball
      ctx.strokeStyle = "rgba(40, 20, 5, 0.65)";
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(sx, sy + r * 0.12);
      ctx.lineTo(sx, sy + r * 0.56);
      ctx.stroke();

      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.78, r * 0.24, 0, Math.PI * 2);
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
