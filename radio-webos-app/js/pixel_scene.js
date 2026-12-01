(function () {
  // 426x240 = exact 3x integer pixel scale for 1280x720 (crisp 16-bit pixel art)
  const W = 426;
  const H = 240;
  const STORAGE_THEME = 'radio_theme_v1';

  const canvas = document.getElementById('pixel-bg');
  if (!canvas) return;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  const MODES = [
    { id: 'auto', label: 'Auto (Style)' },
    { id: 'space', label: 'Deep Space' },
    { id: 'synth', label: 'Synthwave' },
    { id: 'fireplace', label: 'Cozy Cabin' },
    { id: 'avs', label: 'AVS: Tunnel' },
    { id: 'avs_plasma', label: 'AVS: Plasma' },
    { id: 'avs_spiral', label: 'AVS: Vortex' },
    { id: 'avs_matrix', label: 'AVS: Matrix' },
    { id: 'avs_rings', label: 'AVS: Ripples' },
    { id: 'avs_warp', label: 'AVS: Warp' }
  ];

  const THEME_LABELS = {
    space: 'Deep Space',
    synth: 'Synthwave',
    fireplace: 'Cozy Cabin',
    avs: 'AVS: Tunnel',
    avs_plasma: 'AVS: Plasma',
    avs_spiral: 'AVS: Vortex',
    avs_matrix: 'AVS: Matrix',
    avs_rings: 'AVS: Ripples',
    avs_warp: 'AVS: Warp'
  };

  let currentMode = 'auto';
  try {
    const saved = localStorage.getItem(STORAGE_THEME);
    if (saved && MODES.some(function (m) { return m.id === saved; })) {
      currentMode = saved;
    }
  } catch (e) {}

  let stationContext = { category: 'romania', tags: '', name: '' };

  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  function rand(seed) {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  // Deterministic particles
  const stars = Array.from({ length: 110 }, function (_, i) {
    return {
      x: Math.floor(rand(i + 1) * W),
      y: Math.floor(rand(i + 101) * H),
      layer: i % 3,
      p: rand(i + 201) * Math.PI * 2,
      col: i % 9 === 0 ? '#93c5fd' : (i % 11 === 0 ? '#fde68a' : (i % 7 === 0 ? '#f0abfc' : '#f8fafc'))
    };
  });

  const asteroids = Array.from({ length: 14 }, function (_, i) {
    return {
      x: rand(i + 301) * W,
      y: 155 + rand(i + 331) * 76,
      sp: 0.25 + rand(i + 361) * 0.55,
      size: 2 + (i % 4)
    };
  });

  const snowFlakes = Array.from({ length: 65 }, function (_, i) {
    return {
      x: rand(i + 11) * W,
      y: rand(i + 51) * H,
      sp: 0.45 + rand(i + 91) * 0.9,
      sz: (i % 5 === 0) ? 2 : 1,
      p: rand(i + 141) * Math.PI * 2
    };
  });

  const embers = Array.from({ length: 18 }, function (_, i) {
    return {
      xOff: (rand(i + 401) - 0.5) * 62,
      phase: rand(i + 431) * 60,
      sp: 0.8 + rand(i + 461) * 1.1
    };
  });

  // --- Auto Style Matcher ---
  function resolveAutoTheme() {
    const text = ((stationContext.category || '') + ' ' + (stationContext.tags || '') + ' ' + (stationContext.name || '')).toLowerCase();
    if (/(sleep|drone|space|deep space|ambient|meditation|chillstep|electronic|trance|house|club)/.test(text)) {
      return 'space';
    }
    if (/(jazz|lounge|soul|blues|acoustic|oldies|love|soft pop|chill|lofi|downtempo)/.test(text)) {
      return 'fireplace';
    }
    return 'synth';
  }

  // =========================================================================
  // 1. DEEP SPACE (200% Upgrade: Nebula glow, Binary Pulsar, Tilted Ringed Giant, Fleet)
  // =========================================================================
  const spaceBackdrop = document.createElement('canvas');
  spaceBackdrop.width = W;
  spaceBackdrop.height = H;
  (function bakeSpaceBackdrop() {
    const sctx = spaceBackdrop.getContext('2d', { alpha: false });
    const bgGrad = sctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#040312');
    bgGrad.addColorStop(0.5, '#0b0724');
    bgGrad.addColorStop(1, '#120826');
    sctx.fillStyle = bgGrad;
    sctx.fillRect(0, 0, W, H);

    // Rich layered nebula clouds
    const blobs = [
      [90, 75, 110, 'rgba(88, 28, 135, 0.28)'],
      [210, 145, 130, 'rgba(30, 58, 138, 0.26)'],
      [320, 65, 95, 'rgba(157, 23, 77, 0.22)'],
      [150, 190, 90, 'rgba(13, 148, 136, 0.16)']
    ];
    blobs.forEach(function (b) {
      const g = sctx.createRadialGradient(b[0], b[1], 4, b[0], b[1], b[2]);
      g.addColorStop(0, b[3]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, W, H);
    });
  })();

  function drawSpace(t) {
    ctx.drawImage(spaceBackdrop, 0, 0);

    // Drifting translucent cosmic dust ribbons
    for (let i = 0; i < 6; i++) {
      const dx = ((i * 85 - t * 0.18) % (W + 120) + W + 120) % (W + 120) - 60;
      const dy = 35 + i * 32 + Math.sin(t * 0.02 + i) * 8;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 92, 246, 0.09)' : 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(Math.floor(dx), Math.floor(dy), 68, 10);
    }

    // 3-layer parallax starfield with cross-flare bright stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const speed = s.layer === 0 ? 0.08 : (s.layer === 1 ? 0.24 : 0.5);
      const sx = (s.x - t * speed + W * 20) % W;
      const tw = Math.sin(t * 0.14 + s.p);
      if (tw > -0.35) {
        const sz = s.layer === 2 ? 2 : 1;
        px(sx, s.y, sz, sz, s.col);
        if (i % 13 === 0 && tw > 0.55) {
          px(sx - 2, s.y, 6, 1, 'rgba(255,255,255,0.55)');
          px(sx, s.y - 2, 1, 6, 'rgba(255,255,255,0.55)');
        }
      }
    }

    // Distant Binary Pulsar Star (left-top)
    const pulX = 86, pulY = 58;
    const pulGlow = ctx.createRadialGradient(pulX, pulY, 2, pulX, pulY, 26);
    pulGlow.addColorStop(0, 'rgba(103, 232, 249, 0.55)');
    pulGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pulGlow;
    ctx.fillRect(pulX - 28, pulY - 28, 56, 56);
    px(pulX - 2, pulY - 2, 4, 4, '#ecfeff');
    const rayLen = 10 + Math.floor(Math.sin(t * 0.2) * 4);
    px(pulX - rayLen, pulY, rayLen * 2, 1, 'rgba(165, 243, 252, 0.65)');
    px(pulX, pulY - rayLen, 1, rayLen * 2, 'rgba(165, 243, 252, 0.65)');

    // Ringed Gas Giant (right-center) with atmospheric halo
    const px0 = 296, py0 = 112, r = 40;
    const pHalo = ctx.createRadialGradient(px0 - 8, py0 - 8, r * 0.7, px0, py0, r * 1.45);
    pHalo.addColorStop(0, 'rgba(167, 139, 250, 0.26)');
    pHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pHalo;
    ctx.fillRect(px0 - 65, py0 - 65, 130, 130);

    // Orbiting Moon 1 (behind planet)
    const m1A = t * 0.032;
    const m1x = px0 + Math.cos(m1A) * 76;
    const m1y = py0 + Math.sin(m1A) * 18;
    if (Math.sin(m1A) < 0) {
      px(m1x - 4, m1y - 4, 8, 8, '#64748b');
      px(m1x - 3, m1y - 3, 5, 5, '#cbd5e1');
    }

    // Back Rings (smooth tilted ellipse)
    for (let deg = 180; deg < 360; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      for (let band = 0; band < 3; band++) {
        const rr = 54 + band * 6;
        const rx = px0 + Math.cos(rad) * rr;
        const ry = py0 + Math.sin(rad) * (rr * 0.26) + Math.cos(rad) * 12;
        px(rx, ry, 2, 2, band === 1 ? '#ddd6fe' : '#8b5cf6');
      }
    }

    // Planet Sphere with banded atmosphere + crescent shadow
    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      const wave = Math.sin(y * 0.22 + t * 0.02);
      let col = '#6d28d9';
      if (y < -22) col = '#c4b5fd';
      else if (wave > 0.35) col = '#a78bfa';
      else if (wave < -0.35) col = '#5b21b6';
      else if (y > 16) col = '#7e22ce';

      px(px0 - hw, py0 + y, hw * 2, 1, col);
      // Smooth crescent shadow on bottom-right
      const litEdge = Math.floor(hw * 0.35 - (y * 0.18));
      if (litEdge < hw) {
        px(px0 + Math.max(-hw, litEdge), py0 + y, hw - Math.max(-hw, litEdge), 1, '#1a0c38');
      }
    }
    // Animated Great Storm Eye
    const eyeX = px0 - 16 + Math.sin(t * 0.015) * 4;
    px(eyeX, py0 + 8, 10, 5, '#f472b6');
    px(eyeX + 2, py0 + 9, 6, 3, '#fbcfe8');

    // Front Rings (over planet)
    for (let deg = 0; deg <= 180; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      for (let band = 0; band < 3; band++) {
        const rr = 54 + band * 6;
        const rx = px0 + Math.cos(rad) * rr;
        const ry = py0 + Math.sin(rad) * (rr * 0.26) + Math.cos(rad) * 12;
        px(rx, ry, 2, 2, band === 1 ? '#f5f3ff' : '#a78bfa');
      }
    }

    // Orbiting Moons in front
    if (Math.sin(m1A) >= 0) {
      px(m1x - 4, m1y - 4, 8, 8, '#94a3b8');
      px(m1x - 3, m1y - 3, 5, 5, '#f8fafc');
    }
    const m2A = -t * 0.048 + 1.8;
    const m2x = px0 + Math.cos(m2A) * 58;
    const m2y = py0 + Math.sin(m2A) * 24;
    if (Math.sin(m2A) >= 0 || Math.abs(m2x - px0) > r) {
      px(m2x - 3, m2y - 3, 6, 6, '#f59e0b');
      px(m2x - 2, m2y - 2, 3, 3, '#fef08a');
    }

    // Space Station with rotating solar array & blinking beacon
    const stX = (t * 0.38) % (W + 90) - 45;
    const stY = 38 + Math.sin(t * 0.04) * 4;
    px(stX, stY, 22, 4, '#94a3b8');
    px(stX + 8, stY - 5, 6, 14, '#cbd5e1');
    px(stX + 2, stY - 9, 3, 22, '#0284c7');
    px(stX + 17, stY - 9, 3, 22, '#0284c7');
    if (t % 12 < 5) px(stX + 10, stY - 7, 2, 2, '#fb7185');

    // Spaceship Squadron flying across with glowing plasma trails
    const shipCycle = t % 190;
    if (shipCycle < 140) {
      const shX = -35 + shipCycle * 3.8;
      const shY = 176 + Math.sin(shipCycle * 0.09) * 6;
      // Leader ship
      px(shX - 16, shY + 2, 16, 2, t % 2 ? '#22d3ee' : '#38bdf8');
      px(shX, shY, 16, 5, '#f8fafc');
      px(shX + 5, shY - 2, 6, 2, '#38bdf8');
      px(shX + 16, shY + 2, 4, 2, '#cbd5e1');
      // Wingman
      px(shX - 24, shY - 11, 10, 1, '#38bdf8');
      px(shX - 14, shY - 12, 10, 3, '#cbd5e1');
    }

    // Multi-tail Shooting Comet
    const cometCycle = (t + 65) % 140;
    if (cometCycle < 65) {
      const cx = W - cometCycle * 7.2;
      const cy = 20 + cometCycle * 1.5;
      px(cx, cy, 4, 3, '#ffffff');
      px(cx + 4, cy - 1, 10, 2, '#7dd3fc');
      px(cx + 14, cy - 2, 14, 1, '#a78bfa');
    }

    // Foreground tumbling asteroid belt
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      a.x = (a.x - a.sp + W) % W;
      px(a.x, a.y, a.size, a.size, '#334155');
      px(a.x, a.y, Math.max(1, a.size - 1), Math.max(1, a.size - 1), '#64748b');
    }
  }

  // =========================================================================
  // 2. SYNTHWAVE (200% Upgrade: Glow Sun, Wireframe Mountains, Dual Cars, EQ)
  // =========================================================================
  function drawSynth(t) {
    // Smooth sunset gradient sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 148);
    skyGrad.addColorStop(0, '#0d0221');
    skyGrad.addColorStop(0.45, '#3b0764');
    skyGrad.addColorStop(0.82, '#be185d');
    skyGrad.addColorStop(1, '#fb7185');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, 148);

    // Stars in upper sky
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (s.y < 82 && Math.sin(t * 0.1 + s.p) > 0) px(s.x, s.y, 1, 1, '#fbcfe8');
    }

    // Shooting star
    const ss = t % 120;
    if (ss < 45) {
      px(30 + ss * 7, 16 + ss * 0.65, 3, 2, '#fef08a');
      px(20 + ss * 7, 15 + ss * 0.65, 10, 1, '#f472b6');
    }

    // Sun Atmospheric Halo + Large Segmented Retro Sun
    const cx = 256, cy = 102, r = 52;
    const sunHalo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.65);
    sunHalo.addColorStop(0, 'rgba(251, 113, 133, 0.45)');
    sunHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(cx - 90, cy - 90, 180, 180);

    for (let y = -r; y <= r; y++) {
      if (y > 4 && (y % 7 === 0 || y % 7 === 1)) continue;
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      const col = y < -20 ? '#fef08a' : (y < -2 ? '#fb923c' : (y < 18 ? '#f43f5e' : '#db2777'));
      px(cx - hw, cy + y, hw * 2, 1, col);
    }

    // Twin Outrun Wireframe Mountain Ranges across full width
    for (let x = 0; x < W; x++) {
      const mFar = 136 - Math.floor(Math.abs(Math.sin(x * 0.019)) * 34 + Math.cos(x * 0.045) * 9);
      px(x, mFar, 1, 148 - mFar, '#240847');
      if (x % 16 === 0) px(x, mFar, 1, 148 - mFar, 'rgba(192, 132, 252, 0.25)');
      px(x, mFar, 1, 1, '#e879f9');

      const mNear = 144 - Math.floor(Math.abs(Math.sin(x * 0.032 + 1.4)) * 22);
      px(x, mNear, 1, 148 - mNear, '#110424');
      px(x, mNear, 1, 1, '#22d3ee');
    }

    // Horizon Equalizer Bars across full width
    const playing = Boolean(window.__radioIsPlaying);
    for (let i = 0; i < 40; i++) {
      const bx = 14 + i * 10;
      const h = playing ? 4 + Math.floor((Math.sin(t * 0.42 + i * 0.7) + 1) * 9) : 2;
      px(bx, 148 - h, 6, h, i % 2 === 0 ? '#22d3ee' : '#f472b6');
    }

    // Infinite 3D Perspective Neon Highway
    px(0, 148, W, 92, '#090216');
    px(0, 148, W, 2, '#f472b6');

    // Perspective horizontal lines
    for (let i = 0; i < 11; i++) {
      const p = ((i + (t * 0.11) % 1) / 11);
      const gy = 148 + Math.floor(Math.pow(p, 1.9) * 92);
      px(0, gy, W, 1, 'rgba(236, 72, 153, 0.75)');
    }
    // Perspective radial lines
    for (let i = -12; i <= 12; i++) {
      const x1 = cx + i * 9;
      const x2 = cx + i * 44;
      for (let step = 0; step < 46; step++) {
        const p = step / 46;
        px(x1 + (x2 - x1) * p, 148 + p * 92, 1, 2, 'rgba(168, 85, 247, 0.75)');
      }
    }

    // Center glowing highway dashed lane
    for (let step = 0; step < 6; step++) {
      const p = ((step + (t * 0.18) % 1) / 6);
      const ly = 150 + Math.floor(Math.pow(p, 1.8) * 86);
      const lh = Math.max(2, Math.floor(p * 8));
      px(cx - 2, ly, 4, lh, '#fef08a');
    }

    // Swaying Palm Silhouettes (Left & Right)
    const sway = Math.floor(Math.sin(t * 0.07) * 2);
    [[44, 108], [390, 96]].forEach(function (palm) {
      const pxX = palm[0], pxY = palm[1];
      px(pxX, pxY, 5, 52, '#070212');
      px(pxX - 18 + sway, pxY - 4, 20, 3, '#070212');
      px(pxX + 2 + sway, pxY - 4, 22, 3, '#070212');
      px(pxX - 14 + sway, pxY - 10, 16, 3, '#070212');
      px(pxX + 2 + sway, pxY - 10, 18, 3, '#070212');
    });

    // Retro DeLorean cruising on the highway
    const carX = cx - 22 + Math.sin(t * 0.045) * 28;
    const carY = 188 + Math.sin(t * 0.25) * 1;
    px(carX, carY, 48, 11, '#1e1b4b');
    px(carX + 7, carY - 7, 34, 7, '#312e81');
    px(carX + 10, carY - 5, 28, 4, '#22d3ee'); // rear louver tint
    px(carX + 3, carY + 3, 11, 3, '#f43f5e'); // tail light L
    px(carX + 34, carY + 3, 11, 3, '#f43f5e'); // tail light R
    px(carX + 17, carY + 4, 14, 3, '#f8fafc');
    px(carX + 2, carY + 12, 44, 2, '#22d3ee'); // cyan underglow
  }

  // =========================================================================
  // 3. COZY CABIN (200% Upgrade: Panorama Snowy Window, Fairy Lights, Fire Glow, Cat)
  // =========================================================================
  function drawFireplace(t) {
    // Rich log cabin wall + floor
    px(0, 0, W, H, '#24140e');
    for (let y = 0; y < 194; y += 16) {
      px(0, y, W, 2, '#3b2318');
      px(0, y + 14, W, 1, '#140b07');
    }
    px(0, 194, W, 46, '#2d1a11');
    for (let x = 0; x < W; x += 38) px(x, 194, 2, 46, '#1a0e09');

    // Warm string fairy lights draped across top ceiling beam
    px(0, 10, W, 2, '#1a0e09');
    for (let lx = 18; lx < W - 18; lx += 22) {
      const sag = Math.floor(Math.sin((lx / W) * Math.PI * 3) * 4);
      const lit = ((lx + Math.floor(t / 8)) % 44 < 22) ? '#fde047' : '#fb923c';
      px(lx, 12 + sag, 3, 3, lit);
    }

    // Large Panorama Winter Window (left-center, x=48..204)
    const wx = 48, wy = 32, ww = 156, wh = 104;
    px(wx - 5, wy - 5, ww + 10, wh + 10, '#4f2f1f');
    const winSky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    winSky.addColorStop(0, '#070d24');
    winSky.addColorStop(0.6, '#13214a');
    winSky.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = winSky;
    ctx.fillRect(wx, wy, ww, wh);

    // Subtle Northern Aurora ribbon outside window
    for (let ax = wx + 8; ax < wx + ww - 8; ax += 4) {
      const ay = wy + 22 + Math.sin(ax * 0.06 + t * 0.05) * 6;
      px(ax, ay, 4, 8, 'rgba(52, 211, 153, 0.25)');
    }
    // Crescent moon & stars outside
    px(wx + 124, wy + 12, 14, 14, '#fef08a');
    px(wx + 129, wy + 12, 9, 11, '#0c1533');
    for (let i = 0; i < 14; i++) {
      px(wx + 10 + (i * 11) % (ww - 20), wy + 8 + (i * 7) % 38, 1, 1, '#f8fafc');
    }
    // Snowy mountains & pines outside window
    px(wx, wy + 72, ww, 32, '#cbd5e1');
    for (let tx = wx + 8; tx < wx + ww - 10; tx += 18) {
      px(tx + 4, wy + 52, 4, 22, '#14532d');
      px(tx, wy + 60, 12, 12, '#166534');
      px(tx + 2, wy + 54, 8, 5, '#f8fafc');
    }
    // Falling snow outside window
    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      const sx = wx + ((f.x + Math.sin(t * 0.05 + f.p) * 5 + t * 0.3) % (ww - 2));
      const sy = wy + ((f.y + t * f.sp) % (wh - 2));
      px(sx, sy, f.sz, f.sz, '#f8fafc');
    }
    // Window crossbars
    px(wx + ww / 2 - 2, wy, 4, wh, '#4f2f1f');
    px(wx, wy + wh / 2 - 2, ww, 4, '#4f2f1f');

    // Stone Hearth & Mantelpiece (right, x=244..394)
    const fx = 244, fy = 96;
    // Dynamic flickering firelight halo across room
    const fireRadius = 115 + Math.sin(t * 0.35) * 10;
    const fGlow = ctx.createRadialGradient(fx + 74, fy + 76, 8, fx + 74, fy + 76, fireRadius);
    fGlow.addColorStop(0, 'rgba(251, 146, 60, 0.35)');
    fGlow.addColorStop(0.5, 'rgba(234, 88, 12, 0.14)');
    fGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fGlow;
    ctx.fillRect(fx - 50, fy - 30, 260, 200);

    px(fx, fy, 150, 102, '#443838');
    for (let by = fy + 4; by < 194; by += 11) {
      px(fx + 6 + ((by % 22) ? 10 : 0), by, 18, 6, '#5c4d4d');
      px(fx + 64, by + 2, 20, 6, '#5c4d4d');
      px(fx + 114, by, 22, 6, '#5c4d4d');
    }
    // Wooden mantel shelf + decorations
    px(fx - 8, fy - 7, 166, 9, '#6b3e26');
    const cFlicker = t % 6 < 3 ? '#fef08a' : '#fb923c';
    px(fx + 14, fy - 22, 6, 15, '#fef3c7');
    px(fx + 15, fy - 27, 4, 5, cFlicker);
    px(fx + 28, fy - 18, 6, 11, '#fef3c7');
    px(fx + 29, fy - 23, 4, 5, cFlicker);
    // Steaming mug
    px(fx + 68, fy - 16, 10, 9, '#e11d48');
    px(fx + 71, fy - 21 - (t % 9), 2, 3, 'rgba(248,250,252,0.6)');
    // Plant
    px(fx + 118, fy - 16, 12, 9, '#b45309');
    px(fx + 114, fy - 25, 20, 9, '#22c55e');

    // Firebox + Logs + 4-color Realistic Flames
    px(fx + 26, fy + 24, 98, 72, '#140909');
    px(fx + 34, fy + 84, 82, 9, '#451a03');
    px(fx + 40, fy + 79, 68, 7, '#7c2d12');

    for (let i = 0; i < 16; i++) {
      const flx = fx + 32 + i * 5;
      const fh = 18 + Math.floor(Math.sin(t * 0.45 + i * 1.4) * 12 + Math.cos(t * 0.3 + i) * 7);
      px(flx, fy + 88 - fh, 4, fh, '#dc2626');
      px(flx + 1, fy + 88 - Math.floor(fh * 0.78), 3, Math.floor(fh * 0.78), '#f97316');
      px(flx + 1, fy + 88 - Math.floor(fh * 0.52), 2, Math.floor(fh * 0.52), '#facc15');
      if (i > 3 && i < 12) px(flx + 1, fy + 88 - Math.floor(fh * 0.25), 2, Math.floor(fh * 0.25), '#fef9c3');
    }

    // Rising glowing embers
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const prog = (t * e.sp + e.phase) % 52;
      const ex = fx + 74 + e.xOff + Math.sin(t * 0.18 + i) * 5;
      const ey = fy + 74 - prog;
      px(ex, ey, 2, 2, prog < 26 ? '#fde047' : '#fb923c');
    }

    // Woven rug + Sleeping Cat in front of fireplace
    px(176, 204, 152, 22, '#7f1d1d');
    px(182, 208, 140, 14, '#991b1b');
    const breathe = (t % 22 < 11) ? 0 : 1;
    px(228, 202 - breathe, 22, 10 + breathe, '#fb923c');
    px(220, 203, 10, 9, '#fdba74');
    px(220, 200, 3, 3, '#fb923c');
    px(227, 200, 3, 3, '#fb923c');
    px(250, (t % 40 < 7) ? 200 : 205, 10, 3, '#ea580c');
  }

  // =========================================================================
  // 4-9. AVS / MILKDROP VISUALIZERS (6 Centered Full-Screen Themes)
  // =========================================================================
  const avsBuf = document.createElement('canvas');
  avsBuf.width = W;
  avsBuf.height = H;
  const actx = avsBuf.getContext('2d', { alpha: false });
  actx.imageSmoothingEnabled = false;
  actx.fillStyle = '#060410';
  actx.fillRect(0, 0, W, H);

  const avsWork = document.createElement('canvas');
  avsWork.width = W;
  avsWork.height = H;
  const wctx = avsWork.getContext('2d', { alpha: false });
  wctx.imageSmoothingEnabled = false;

  const eqPeaks = Array.from({ length: 42 }, function () { return 0; });
  const eqVals = Array.from({ length: 42 }, function () { return 4; });

  function updateOrganicEq(t, playing) {
    const bassBeat = playing && (t % 11 === 0 || t % 17 === 0);
    for (let b = 0; b < 42; b++) {
      let target = 3;
      if (playing) {
        const band = b / 42;
        const bassBoost = band < 0.25 && bassBeat ? 26 : 0;
        const h1 = Math.sin(t * 0.29 + b * 0.41) * 0.5 + 0.5;
        const h2 = Math.cos(t * 0.53 - b * 0.77) * 0.5 + 0.5;
        const jitter = rand(t * 13 + b * 7) * 14;
        target = Math.floor(4 + h1 * 18 + h2 * 12 + jitter + bassBoost * (1 - band * 2));
      } else {
        target = Math.floor(2 + (Math.sin(t * 0.08 + b * 0.35) * 0.5 + 0.5) * 6);
      }
      eqVals[b] = eqVals[b] * 0.55 + target * 0.45;
      if (eqVals[b] > eqPeaks[b]) eqPeaks[b] = eqVals[b];
      else eqPeaks[b] = Math.max(0, eqPeaks[b] - 0.9);
    }
  }

  function clearAvsFrame(alpha) {
    wctx.drawImage(avsBuf, 0, 0);
    actx.fillStyle = 'rgba(6, 4, 16, ' + alpha + ')';
    actx.fillRect(0, 0, W, H);
  }

  function drawAvs(t) {
    const playing = Boolean(window.__radioIsPlaying);
    const energy = playing ? (0.65 + 0.35 * Math.sin(t * 0.24)) : 0.28;
    const beat = playing && (t % 14 === 0);
    updateOrganicEq(t, playing);

    clearAvsFrame(0.18);
    actx.save();
    actx.translate(W / 2, H / 2);
    actx.rotate(Math.sin(t * 0.025) * (playing ? 0.028 : 0.01));
    const zoom = playing ? (beat ? 1.045 : 1.028) : 1.015;
    actx.scale(zoom, zoom);
    actx.globalAlpha = 0.84;
    actx.drawImage(avsWork, -W / 2, -H / 2);
    actx.restore();

    const hue = (t * 4) % 360;
    const cx = W * 0.5, cy = H * 0.45;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const rad = (28 + 22 * energy) + Math.sin(a * 4 + t * 0.16) * (14 * energy);
      const x = cx + Math.cos(a + t * 0.04) * rad * 1.25;
      const y = cy + Math.sin(a * 3 - t * 0.05) * (rad * 0.78);
      actx.fillStyle = 'hsl(' + ((hue + i * 5) % 360) + ', 95%, 64%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }

    for (let b = 0; b < 42; b++) {
      const val = Math.floor(eqVals[b]);
      const bx = 24 + b * 9;
      actx.fillStyle = b % 3 === 0 ? '#22d3ee' : (b % 3 === 1 ? '#f472b6' : '#facc15');
      actx.fillRect(bx, H - 10 - val, 7, val);
      actx.fillStyle = '#ffffff';
      actx.fillRect(bx, H - 12 - Math.floor(eqPeaks[b]), 7, 1);
    }
    ctx.drawImage(avsBuf, 0, 0);
  }

  function drawAvsPlasma(t) {
    const playing = Boolean(window.__radioIsPlaying);
    const speed = playing ? 0.08 : 0.03;
    const step = 6;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const v1 = Math.sin(x * 0.035 + t * speed);
        const v2 = Math.cos(y * 0.045 - t * speed * 1.2);
        const v3 = Math.sin((x + y) * 0.025 + t * speed * 0.7);
        const v = (v1 + v2 + v3) / 3;
        const hue = Math.floor(((v + 1) * 180 + t * 2) % 360);
        const lit = 24 + Math.floor((v + 1) * 18);
        ctx.fillStyle = 'hsl(' + hue + ', 85%, ' + lit + '%)';
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  function drawAvsSpiral(t) {
    const playing = Boolean(window.__radioIsPlaying);
    clearAvsFrame(0.16);
    actx.save();
    actx.translate(W / 2, H / 2);
    actx.rotate(playing ? 0.035 : 0.012);
    actx.scale(1.02, 1.02);
    actx.globalAlpha = 0.86;
    actx.drawImage(avsWork, -W / 2, -H / 2);
    actx.restore();

    const hueBase = (t * 3) % 360;
    for (let i = 0; i < 45; i++) {
      const arm = i % 5;
      const dist = ((i * 3.8 + t * (playing ? 1.8 : 0.7)) % 130);
      const angle = (arm * (Math.PI * 2 / 5)) + dist * 0.055 - t * 0.04;
      const x = W / 2 + Math.cos(angle) * dist * 1.45;
      const y = H / 2 + Math.sin(angle) * dist * 0.85;
      actx.fillStyle = 'hsl(' + ((hueBase + dist * 2) % 360) + ', 95%, 65%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }
    ctx.drawImage(avsBuf, 0, 0);
  }

  const matrixCols = Array.from({ length: 53 }, function (_, i) {
    return { y: rand(i + 500) * H, sp: 1.5 + rand(i + 600) * 3.5 };
  });
  function drawAvsMatrix(t) {
    const playing = Boolean(window.__radioIsPlaying);
    ctx.fillStyle = '#040c0a';
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < matrixCols.length; i++) {
      const c = matrixCols[i];
      c.y = (c.y + c.sp * (playing ? 1.3 : 0.6)) % (H + 40);
      const x = i * 8;
      for (let tail = 0; tail < 6; tail++) {
        const ty = Math.floor(c.y - tail * 7);
        if (ty >= 0 && ty < H) {
          ctx.fillStyle = tail === 0 ? '#a7f3d0' : (tail < 3 ? '#10b981' : '#064e3b');
          ctx.fillRect(x, ty, 3, 5);
        }
      }
    }

    const amp = playing ? 28 : 8;
    for (let x = 0; x < W; x += 3) {
      const wy = H / 2 + Math.sin(x * 0.04 + t * 0.25) * amp * Math.cos(x * 0.015 - t * 0.1);
      px(x, wy, 3, 3, '#22d3ee');
    }
  }

  function drawAvsRings(t) {
    const playing = Boolean(window.__radioIsPlaying);
    px(0, 0, W, H, '#080716');
    const cx = W / 2, cy = H / 2;
    const speed = playing ? 2.2 : 0.8;
    for (let r = 0; r < 6; r++) {
      const rad = ((t * speed + r * 32) % 190);
      const hue = (r * 55 + t * 2) % 360;
      ctx.strokeStyle = 'hsl(' + hue + ', 90%, 60%)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = t * 0.03 + i * 0.52;
      const dist = 40 + Math.sin(t * 0.05 + i) * 55;
      px(cx + Math.cos(a) * dist * 1.4, cy + Math.sin(a) * dist, 3, 3, '#fde047');
    }
  }

  const warpStars = Array.from({ length: 70 }, function (_, i) {
    return {
      x: (rand(i + 700) - 0.5) * 2,
      y: (rand(i + 800) - 0.5) * 2,
      z: 0.1 + rand(i + 900) * 1.9
    };
  });
  function drawAvsWarp(t) {
    const playing = Boolean(window.__radioIsPlaying);
    px(0, 0, W, H, '#05040f');
    const sp = playing ? 0.055 : 0.022;
    for (let i = 0; i < warpStars.length; i++) {
      const s = warpStars[i];
      s.z -= sp;
      if (s.z <= 0.05) {
        s.z = 2.0;
        s.x = (rand(t + i * 7) - 0.5) * 2;
        s.y = (rand(t + i * 13) - 0.5) * 2;
      }
      const sx = W / 2 + (s.x / s.z) * (W * 0.45);
      const sy = H / 2 + (s.y / s.z) * (H * 0.45);
      if (sx >= 0 && sx < W && sy >= 0 && sy < H) {
        const sz = s.z < 0.5 ? 3 : (s.z < 1.1 ? 2 : 1);
        const col = i % 4 === 0 ? '#38bdf8' : (i % 7 === 0 ? '#f472b6' : '#f8fafc');
        px(sx, sy, sz, sz, col);
      }
    }
  }

  const DRAWERS = {
    space: drawSpace,
    synth: drawSynth,
    fireplace: drawFireplace,
    avs: drawAvs,
    avs_plasma: drawAvsPlasma,
    avs_spiral: drawAvsSpiral,
    avs_matrix: drawAvsMatrix,
    avs_rings: drawAvsRings,
    avs_warp: drawAvsWarp
  };

  const listeners = [];
  function notifyListeners() {
    const info = getState();
    listeners.forEach(function (fn) { try { fn(info); } catch (e) {} });
  }

  function getActiveKey() {
    if (currentMode === 'auto') return resolveAutoTheme();
    return DRAWERS[currentMode] ? currentMode : 'space';
  }

  function getState() {
    const activeKey = getActiveKey();
    const foundMode = MODES.find(function (m) { return m.id === currentMode; });
    const label = foundMode ? foundMode.label : 'Auto';
    const detail = THEME_LABELS[activeKey] || activeKey;
    return { mode: currentMode, activeKey: activeKey, label: label, detail: detail };
  }

  function setMode(modeId) {
    if (!MODES.some(function (m) { return m.id === modeId; })) return;
    currentMode = modeId;
    try { localStorage.setItem(STORAGE_THEME, currentMode); } catch (e) {}
    notifyListeners();
  }

  function cycleMode() {
    const idx = MODES.findIndex(function (m) { return m.id === currentMode; });
    const next = MODES[(idx + 1) % MODES.length];
    setMode(next.id);
    return getState();
  }

  function setStationContext(ctxObj) {
    stationContext = Object.assign({}, stationContext, ctxObj || {});
    if (currentMode === 'auto') notifyListeners();
  }

  window.PixelScene = {
    MODES: MODES,
    setMode: setMode,
    cycleMode: cycleMode,
    setStationContext: setStationContext,
    getState: getState,
    onChange: function (fn) { listeners.push(fn); }
  };

  let tick = 0;
  let lastFrame = 0;
  const FRAME_INTERVAL = 1000 / 12;

  function render(now) {
    requestAnimationFrame(render);
    if (now - lastFrame < FRAME_INTERVAL) return;
    lastFrame = now;
    tick++;
    const key = getActiveKey();
    const drawer = DRAWERS[key] || drawSpace;
    drawer(tick);
  }

  requestAnimationFrame(render);
})();
