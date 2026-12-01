(function () {
  // Native 1280x720 canvas for crisp high-detail scenes; AVS buffers run at 426x240 for speed
  const W = 1280;
  const H = 720;
  const AW = 426;
  const AH = 240;
  const STORAGE_THEME = 'radio_theme_v1';
  const STORAGE_GEO = 'radio_geo_v1';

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

  const envState = {
    city: 'Bucharest',
    lat: 44.4268,
    lon: 26.1025,
    temp: null,
    code: 0,
    isDay: 0,
    season: detectSeason(null, 0),
    weather: 'Clear',
    lastFetch: 0
  };

  function detectSeason(temp, code) {
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'Winter';
    if (typeof temp === 'number' && temp <= 3) return 'Winter';
    const m = new Date().getMonth();
    if (m === 11 || m === 0 || m === 1) return 'Winter';
    if (m >= 2 && m <= 4) return 'Spring';
    if (m >= 5 && m <= 7) return 'Summer';
    return 'Autumn';
  }

  function decodeWeather(code) {
    if (code === 0 || code === 1) return 'Clear';
    if (code === 2 || code === 3 || code === 45 || code === 48) return 'Cloudy';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'Snow';
    if (code >= 95) return 'Storm';
    return 'Cloudy';
  }

  async function refreshCabinWeather(force) {
    const now = Date.now();
    if (!force && now - envState.lastFetch < 15 * 60 * 1000) return;
    envState.lastFetch = now;
    try {
      let geo = null;
      try {
        const rawGeo = localStorage.getItem(STORAGE_GEO);
        if (rawGeo) {
          const parsed = JSON.parse(rawGeo);
          if (now - parsed.ts < 6 * 3600 * 1000) geo = parsed;
        }
      } catch (e) {}
      if (!geo) {
        try {
          const gRes = await fetch('https://get.geojs.io/v1/ip/geo.json');
          if (gRes.ok) {
            const gData = await gRes.json();
            if (gData.latitude && gData.longitude) {
              geo = { lat: parseFloat(gData.latitude), lon: parseFloat(gData.longitude), city: gData.city || 'Local', ts: now };
              try { localStorage.setItem(STORAGE_GEO, JSON.stringify(geo)); } catch (e) {}
            }
          }
        } catch (e) {}
      }
      if (geo) { envState.lat = geo.lat; envState.lon = geo.lon; envState.city = geo.city; }
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + envState.lat +
        '&longitude=' + envState.lon + '&current=temperature_2m,weather_code,is_day&timezone=auto';
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.current) {
        envState.temp = Math.round(data.current.temperature_2m);
        envState.code = data.current.weather_code;
        envState.isDay = data.current.is_day;
        envState.weather = decodeWeather(envState.code);
        envState.season = detectSeason(envState.temp, envState.code);
        notifyListeners();
      }
    } catch (e) {}
  }

  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  function rand(seed) {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  const stars = Array.from({ length: 160 }, function (_, i) {
    return {
      x: Math.floor(rand(i + 1) * W),
      y: Math.floor(rand(i + 101) * H),
      layer: i % 3,
      p: rand(i + 201) * Math.PI * 2,
      col: i % 9 === 0 ? '#93c5fd' : (i % 11 === 0 ? '#fde68a' : (i % 7 === 0 ? '#f0abfc' : '#f8fafc'))
    };
  });

  const asteroids = Array.from({ length: 18 }, function (_, i) {
    return {
      x: rand(i + 301) * W,
      y: 440 + rand(i + 331) * 240,
      sp: 0.7 + rand(i + 361) * 1.5,
      size: 4 + (i % 6)
    };
  });

  const particles = Array.from({ length: 110 }, function (_, i) {
    return {
      x: rand(i + 11) * W,
      y: rand(i + 51) * H,
      sp: 1.5 + rand(i + 91) * 3.5,
      sz: (i % 4 === 0) ? 4 : 2,
      p: rand(i + 141) * Math.PI * 2
    };
  });

  function resolveAutoTheme() {
    const text = ((stationContext.category || '') + ' ' + (stationContext.tags || '') + ' ' + (stationContext.name || '')).toLowerCase();
    if (/(trance|progressive|psy|uplifting)/.test(text)) return 'avs_spiral';
    if (/(house|club|techno|edm|electronic|dance|beat blender|defcon)/.test(text)) return 'avs';
    if (/(sleep|drone|space|deep space|ambient|meditation)/.test(text)) return 'space';
    if (/(jazz|lounge|soul|blues|acoustic|oldies|love|soft pop|chill|lofi|downtempo)/.test(text)) return 'fireplace';
    return 'synth';
  }

  // =========================================================================
  // 1. DEEP SPACE (Native 1280x720 Crisp Detail)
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
    [
      [270, 225, 330, 'rgba(88, 28, 135, 0.28)'],
      [630, 435, 390, 'rgba(30, 58, 138, 0.26)'],
      [960, 195, 285, 'rgba(157, 23, 77, 0.22)'],
      [450, 570, 270, 'rgba(13, 148, 136, 0.16)']
    ].forEach(function (b) {
      const g = sctx.createRadialGradient(b[0], b[1], 12, b[0], b[1], b[2]);
      g.addColorStop(0, b[3]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, W, H);
    });
  })();

  function drawSpace(t) {
    ctx.drawImage(spaceBackdrop, 0, 0);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const speed = s.layer === 0 ? 0.25 : (s.layer === 1 ? 0.7 : 1.4);
      const sx = (s.x - t * speed + W * 20) % W;
      const tw = Math.sin(t * 0.14 + s.p);
      if (tw > -0.35) {
        const sz = s.layer === 2 ? 3 : 2;
        px(sx, s.y, sz, sz, s.col);
        if (i % 15 === 0 && tw > 0.55) {
          px(sx - 5, s.y + 1, 13, 1, 'rgba(255,255,255,0.55)');
          px(sx + 1, s.y - 5, 1, 13, 'rgba(255,255,255,0.55)');
        }
      }
    }

    // Binary Pulsar
    const pulX = 258, pulY = 174;
    const pulGlow = ctx.createRadialGradient(pulX, pulY, 4, pulX, pulY, 75);
    pulGlow.addColorStop(0, 'rgba(103, 232, 249, 0.55)');
    pulGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pulGlow;
    ctx.fillRect(pulX - 80, pulY - 80, 160, 160);
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(pulX, pulY, 5, 0, Math.PI * 2);
    ctx.fill();
    const rayLen = 28 + Math.floor(Math.sin(t * 0.2) * 12);
    px(pulX - rayLen, pulY - 1, rayLen * 2, 2, 'rgba(165, 243, 252, 0.65)');
    px(pulX - 1, pulY - rayLen, 2, rayLen * 2, 'rgba(165, 243, 252, 0.65)');

    // Large Ringed Gas Giant (1280x720 smooth vector/pixel hybrid)
    const px0 = 888, py0 = 336, r = 118;
    const pHalo = ctx.createRadialGradient(px0 - 24, py0 - 24, r * 0.7, px0, py0, r * 1.45);
    pHalo.addColorStop(0, 'rgba(167, 139, 250, 0.28)');
    pHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pHalo;
    ctx.fillRect(px0 - 190, py0 - 190, 380, 380);

    const m1A = t * 0.032;
    const m1x = px0 + Math.cos(m1A) * 225;
    const m1y = py0 + Math.sin(m1A) * 52;
    if (Math.sin(m1A) < 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(m1x, m1y, 11, 0, Math.PI * 2); ctx.fill();
    }

    // Back Rings
    ctx.save();
    ctx.translate(px0, py0);
    ctx.rotate(0.24);
    for (let b = 0; b < 3; b++) {
      ctx.strokeStyle = b === 1 ? 'rgba(221, 214, 254, 0.8)' : 'rgba(139, 92, 246, 0.65)';
      ctx.lineWidth = b === 1 ? 6 : 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 165 + b * 18, 42 + b * 5, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Planet Sphere with banded gradient + crescent shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(px0, py0, r, 0, Math.PI * 2);
    ctx.clip();
    const pGrad = ctx.createLinearGradient(px0, py0 - r, px0, py0 + r);
    pGrad.addColorStop(0, '#c4b5fd');
    pGrad.addColorStop(0.3, '#7c3aed');
    pGrad.addColorStop(0.55, '#5b21b6');
    pGrad.addColorStop(0.8, '#7e22ce');
    pGrad.addColorStop(1, '#3b0764');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px0 - r, py0 - r, r * 2, r * 2);

    // Great Storm Eye
    const eyeX = px0 - 44 + Math.sin(t * 0.015) * 12;
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.ellipse(eyeX, py0 + 22, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath(); ctx.ellipse(eyeX, py0 + 22, 8, 4, 0, 0, Math.PI * 2); ctx.fill();

    // Crescent Shadow
    const shGrad = ctx.createRadialGradient(px0 - 52, py0 - 48, r * 0.45, px0 - 20, py0 - 20, r * 1.15);
    shGrad.addColorStop(0, 'rgba(0,0,0,0)');
    shGrad.addColorStop(0.65, 'rgba(15, 6, 36, 0.45)');
    shGrad.addColorStop(1, 'rgba(10, 4, 26, 0.92)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(px0 - r, py0 - r, r * 2, r * 2);
    ctx.restore();

    // Front Rings
    ctx.save();
    ctx.translate(px0, py0);
    ctx.rotate(0.24);
    for (let b = 0; b < 3; b++) {
      ctx.strokeStyle = b === 1 ? 'rgba(245, 243, 255, 0.9)' : 'rgba(167, 139, 250, 0.75)';
      ctx.lineWidth = b === 1 ? 6 : 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 165 + b * 18, 42 + b * 5, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();

    if (Math.sin(m1A) >= 0) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(m1x, m1y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath(); ctx.arc(m1x + 4, m1y + 2, 9, 0, Math.PI * 2); ctx.fill();
    }
    const m2A = -t * 0.048 + 1.8;
    const m2x = px0 + Math.cos(m2A) * 172;
    const m2y = py0 + Math.sin(m2A) * 70;
    if (Math.sin(m2A) >= 0 || Math.abs(m2x - px0) > r) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(m2x, m2y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(m2x - 2, m2y - 2, 3, 0, Math.PI * 2); ctx.fill();
    }

    // Sleek tapered shooting stars (no blocky ships/stations)
    const cometCycle = (t + 40) % 130;
    if (cometCycle < 55) {
      const cx = W - cometCycle * 25;
      const cy = 64 + cometCycle * 4.2;
      const tailGrad = ctx.createLinearGradient(cx, cy, cx + 110, cy - 18);
      tailGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      tailGrad.addColorStop(0.35, 'rgba(125, 211, 252, 0.65)');
      tailGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 110, cy - 18);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    }

    const comet2 = (t + 105) % 175;
    if (comet2 < 45) {
      const cx2 = 120 + comet2 * 22;
      const cy2 = 140 + comet2 * 3.5;
      const tGrad2 = ctx.createLinearGradient(cx2, cy2, cx2 - 80, cy2 - 12);
      tGrad2.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
      tGrad2.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.strokeStyle = tGrad2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx2, cy2);
      ctx.lineTo(cx2 - 80, cy2 - 12);
      ctx.stroke();
    }
  }

  // =========================================================================
  // 2. SYNTHWAVE (OutRun / Lamborghini Arcade Style @ 1280x720!)
  // =========================================================================
  function drawOutrunPalm(x, y, scale) {
    const h = 150 * scale;
    const w = Math.max(3, 12 * scale);
    // Curved segmented trunk
    ctx.fillStyle = '#090214';
    for (let i = 0; i < 10; i++) {
      const p = i / 10;
      const segY = y - p * h;
      const segX = x + Math.sin(p * 1.4) * 14 * scale;
      ctx.fillRect(segX - w / 2, segY - h / 10, w, h / 10 + 1);
    }
    const topX = x + Math.sin(1.4) * 14 * scale;
    const topY = y - h;
    // 6 sweeping palm fronds
    const dirs = [[-1, -0.35, 64], [1, -0.35, 64], [-1, 0.15, 72], [1, 0.15, 72], [-0.65, -0.8, 48], [0.65, -0.8, 48]];
    ctx.fillStyle = '#070112';
    dirs.forEach(function (d) {
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      const ex = topX + d[0] * d[2] * scale;
      const ey = topY + d[1] * d[2] * scale + 26 * scale;
      ctx.quadraticCurveTo(topX + d[0] * d[2] * 0.55 * scale, topY + d[1] * d[2] * 0.4 * scale - 10 * scale, ex, ey);
      ctx.lineTo(topX + d[0] * d[2] * 0.4 * scale, topY + d[1] * d[2] * 0.4 * scale + 8 * scale);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawSynth(t) {
    const horiz = 408;
    const playing = Boolean(window.__radioIsPlaying);
    const speed = playing ? 0.055 : 0.025;
    // Gentle road curve sway like OutRun
    const roadCurve = Math.sin(t * 0.025) * 85;
    const vpX = W * 0.54 + roadCurve;

    // 1. Deep Sunset Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horiz);
    sky.addColorStop(0, '#070114');
    sky.addColorStop(0.35, '#240548');
    sky.addColorStop(0.72, '#831843');
    sky.addColorStop(0.92, '#e11d48');
    sky.addColorStop(1, '#fb923c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horiz);

    for (let i = 0; i < 60; i++) {
      const s = stars[i];
      if (s.y < 210 && Math.sin(t * 0.1 + s.p) > -0.1) px(s.x, s.y, 2, 2, s.col);
    }

    // 2. Large Glowing OutRun Sun
    const sunX = W * 0.54 + roadCurve * 0.25;
    const sunY = horiz - 96;
    const sunR = 148;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 1.85);
    sunGlow.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
    sunGlow.addColorStop(0.5, 'rgba(225, 29, 72, 0.22)');
    sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(sunX - 280, sunY - 280, 560, 560);

    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    const sGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sGrad.addColorStop(0, '#fef08a');
    sGrad.addColorStop(0.45, '#fb923c');
    sGrad.addColorStop(0.78, '#f43f5e');
    sGrad.addColorStop(1, '#db2777');
    ctx.fillStyle = sGrad;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    // Horizontal scanline cutouts
    ctx.fillStyle = '#831843';
    for (let cut = 18; cut < sunR; cut += 18) {
      ctx.fillRect(sunX - sunR, sunY + cut, sunR * 2, Math.floor(2 + cut * 0.05));
    }
    ctx.restore();

    // 3. Detailed Multi-Ridge Organic Mountains + Distant Neon City Skyline
    // Far jagged mountain ridge
    ctx.beginPath();
    ctx.moveTo(0, horiz);
    for (let x = 0; x <= W; x += 12) {
      const h1 = Math.sin(x * 0.008) * 58 + Math.cos(x * 0.023) * 32 + Math.sin(x * 0.055) * 10;
      const valleyDip = Math.exp(-Math.pow((x - sunX) / 220, 2)) * 45;
      ctx.lineTo(x, horiz - Math.max(12, 72 + h1 - valleyDip));
    }
    ctx.lineTo(W, horiz);
    ctx.closePath();
    const mGrad = ctx.createLinearGradient(0, 240, 0, horiz);
    mGrad.addColorStop(0, '#4c1d95');
    mGrad.addColorStop(1, '#170533');
    ctx.fillStyle = mGrad;
    ctx.fill();

    // Distant Cyberpunk City Skyline across the horizon
    for (let bx = 6; bx < W - 12; bx += 22) {
      if (Math.abs(bx - sunX) < 110) continue; // keep sun center open
      const bw = 16 + Math.floor(rand(bx * 3) * 14);
      const bh = 28 + Math.floor(rand(bx * 5) * 78);
      const by = horiz - bh;
      px(bx, by, bw, bh, '#0b031e');
      px(bx, by, bw, 2, rand(bx * 7) > 0.5 ? '#22d3ee' : '#e879f9');
      if (rand(bx * 11) > 0.65) px(bx + bw / 2, by - 14, 1, 14, '#f43f5e'); // spire
      // Tiny glowing window grid
      for (let wy = by + 6; wy < horiz - 6; wy += 7) {
        for (let wx = bx + 3; wx < bx + bw - 4; wx += 5) {
          if (rand(wx * 13 + wy * 7) > 0.45) {
            px(wx, wy, 2, 3, rand(wx + wy) > 0.5 ? '#22d3ee' : '#f472b6');
          }
        }
      }
    }

    // 4. Synthwave Neon Grid Plain (Ground)
    const floorGrad = ctx.createLinearGradient(0, horiz, 0, H);
    floorGrad.addColorStop(0, '#1e0640');
    floorGrad.addColorStop(0.35, '#0b021d');
    floorGrad.addColorStop(1, '#04010a');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horiz, W, H - horiz);

    ctx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = -16; i <= 16; i++) {
      ctx.beginPath();
      ctx.moveTo(vpX + i * 26, horiz);
      ctx.lineTo(vpX + i * 160, H);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const p = ((i + (t * speed * 2.2) % 1) / 14);
      const gy = horiz + Math.pow(p, 2.2) * (H - horiz);
      ctx.strokeStyle = 'rgba(34, 211, 238, ' + (0.2 + p * 0.55).toFixed(2) + ')';
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // 5. Pseudo-3D OutRun Asphalt Highway + Scrolling Curbs & Center Stripes
    const roadTopW = 36;
    const roadBotW = 540;
    const playerX = W * 0.54; // car stays anchored near center-right, road curves smoothly
    const strips = 48;
    for (let s = 0; s < strips; s++) {
      const p1 = s / strips;
      const p2 = (s + 1) / strips;
      const y1 = horiz + Math.pow(p1, 2.1) * (H - horiz);
      const y2 = horiz + Math.pow(p2, 2.1) * (H - horiz);

      const cx1 = playerX + (vpX - playerX) * (1 - p1);
      const cx2 = playerX + (vpX - playerX) * (1 - p2);
      const w1 = roadTopW + (roadBotW - roadTopW) * p1;
      const w2 = roadTopW + (roadBotW - roadTopW) * p2;

      const phase = Math.floor((s + (t * speed * 28)) % 4);
      const curbCol = phase < 2 ? '#f43f5e' : '#f8fafc';
      const roadCol = phase < 2 ? '#141126' : '#1b1733';

      // Road asphalt
      ctx.fillStyle = roadCol;
      ctx.beginPath();
      ctx.moveTo(cx1 - w1, y1); ctx.lineTo(cx1 + w1, y1);
      ctx.lineTo(cx2 + w2, y2); ctx.lineTo(cx2 - w2, y2);
      ctx.closePath();
      ctx.fill();

      // Shoulder curbs (left & right)
      const cw1 = Math.max(2, w1 * 0.08);
      const cw2 = Math.max(3, w2 * 0.08);
      ctx.fillStyle = curbCol;
      ctx.beginPath();
      ctx.moveTo(cx1 - w1 - cw1, y1); ctx.lineTo(cx1 - w1, y1);
      ctx.lineTo(cx2 - w2, y2); ctx.lineTo(cx2 - w2 - cw2, y2);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx1 + w1, y1); ctx.lineTo(cx1 + w1 + cw1, y1);
      ctx.lineTo(cx2 + w2 + cw2, y2); ctx.lineTo(cx2 + w2, y2);
      ctx.closePath();
      ctx.fill();

      // Dashed yellow/cyan center lane stripe
      if (phase < 2) {
        const lw1 = Math.max(1, w1 * 0.025);
        const lw2 = Math.max(2, w2 * 0.025);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(cx1 - lw1, y1); ctx.lineTo(cx1 + lw1, y1);
        ctx.lineTo(cx2 + lw2, y2); ctx.lineTo(cx2 - lw2, y2);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 6. Rushing 3D Palm Trees along BOTH sides of the highway (far -> near)
    const palmCount = 7;
    const palmSlots = [];
    for (let i = 0; i < palmCount; i++) {
      const z = ((i / palmCount) + (t * speed * 1.15)) % 1;
      palmSlots.push(z);
    }
    palmSlots.sort(function (a, b) { return a - b; }); // draw far-to-near
    palmSlots.forEach(function (p) {
      const py = horiz + Math.pow(p, 2.1) * (H - horiz);
      const roadC = playerX + (vpX - playerX) * (1 - p);
      const roadW = roadTopW + (roadBotW - roadTopW) * p;
      const sc = 0.18 + p * 1.45;
      drawOutrunPalm(roadC - roadW - 42 * sc, py + 6, sc);
      drawOutrunPalm(roadC + roadW + 42 * sc, py + 6, sc);
    });

    // 7. Sleek Lamborghini / OutRun Supercar cruising in the RIGHT LANE (not straddling center line)
    const steer = Math.sin(t * 0.045) * 18;
    const carX = playerX + 128 + steer;
    const carY = 598 + Math.sin(t * 0.3) * 2;

    // Underglow
    const cGlow = ctx.createRadialGradient(carX, carY + 24, 12, carX, carY + 24, 110);
    cGlow.addColorStop(0, 'rgba(34, 211, 238, 0.5)');
    cGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cGlow;
    ctx.fillRect(carX - 115, carY - 10, 230, 68);

    // Wide rear tires
    px(carX - 78, carY + 12, 24, 22, '#040408');
    px(carX + 54, carY + 12, 24, 22, '#040408');
    // Wedge chassis
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(carX - 84, carY + 18);
    ctx.lineTo(carX + 84, carY + 18);
    ctx.lineTo(carX + 74, carY - 8);
    ctx.lineTo(carX - 74, carY - 8);
    ctx.closePath();
    ctx.fill();
    // Cabin & louvers
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(carX - 56, carY - 8);
    ctx.lineTo(carX + 56, carY - 8);
    ctx.lineTo(carX + 42, carY - 28);
    ctx.lineTo(carX - 42, carY - 28);
    ctx.closePath();
    ctx.fill();
    // Rear louver vents
    for (let l = 0; l < 4; l++) px(carX - 38, carY - 24 + l * 4, 76, 2, '#22d3ee');
    // Iconic Countach Rear Wing
    px(carX - 78, carY - 24, 156, 5, '#6366f1');
    px(carX - 66, carY - 19, 6, 12, '#4338ca');
    px(carX + 60, carY - 19, 6, 12, '#4338ca');
    // Glowing Neon Tail Lights & Exhaust
    px(carX - 72, carY - 2, 34, 8, '#f43f5e');
    px(carX + 38, carY - 2, 34, 8, '#f43f5e');
    px(carX - 68, carY, 26, 4, '#fecdd3');
    px(carX + 42, carY, 26, 4, '#fecdd3');
    px(carX - 18, carY + 2, 36, 8, '#e2e8f0');
    if (playing && Math.floor(t) % 4 < 2) {
      px(carX - 58, carY + 18, 10, 4, '#38bdf8');
      px(carX + 48, carY + 18, 10, 4, '#38bdf8');
    }
  }

  // =========================================================================
  // 3. COZY MOUNTAIN CABIN (1280x720 High-Detail Alpine Chalet + Real Moon + IP Season)
  // =========================================================================
  function drawAlpineTree(tx, ty, h, season, isNight) {
    px(tx - 5, ty - 22, 10, 26, isNight ? '#1c120d' : '#3f271c');
    let cDark = '#0f3d26', cMid = '#166534', cTop = '#22c55e';
    if (season === 'Winter') { cDark = '#0f2e24'; cMid = '#14532d'; cTop = '#f1f5f9'; }
    else if (season === 'Autumn') { cDark = '#7c2d12'; cMid = '#c2410c'; cTop = '#f59e0b'; }
    else if (season === 'Spring') { cDark = '#831843'; cMid = '#db2777'; cTop = '#fbcfe8'; }

    for (let tier = 0; tier < 3; tier++) {
      const base = ty - 20 - tier * h * 0.25;
      const hw = h * 0.28 * (1 - tier * 0.22);
      const th = h * 0.36;
      ctx.fillStyle = tier === 2 && season === 'Winter' ? cTop : (tier === 1 ? cMid : cDark);
      ctx.beginPath();
      ctx.moveTo(tx, base - th);
      ctx.lineTo(tx - hw, base);
      ctx.lineTo(tx + hw, base);
      ctx.closePath();
      ctx.fill();
      if (season === 'Winter') {
        ctx.fillStyle = cTop;
        ctx.beginPath();
        ctx.moveTo(tx, base - th);
        ctx.lineTo(tx - hw * 0.45, base - th * 0.55);
        ctx.lineTo(tx + hw * 0.45, base - th * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawFireplace(t) {
    const season = envState.season;
    const weather = envState.weather;
    const isDay = envState.isDay === 1;
    const isNight = !isDay;
    const isRain = weather === 'Rain' || weather === 'Storm';
    const isSnow = weather === 'Snow' || (season === 'Winter' && !isRain && weather !== 'Clear');

    // 1. Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 480);
    if (weather === 'Storm') {
      skyGrad.addColorStop(0, '#090c18'); skyGrad.addColorStop(1, '#1e293b');
    } else if (isNight) {
      skyGrad.addColorStop(0, '#030714'); skyGrad.addColorStop(0.55, '#0c1838'); skyGrad.addColorStop(1, '#1e2c56');
    } else if (season === 'Autumn') {
      skyGrad.addColorStop(0, '#1e3a5f'); skyGrad.addColorStop(0.65, '#9a3412'); skyGrad.addColorStop(1, '#fdba74');
    } else if (season === 'Winter') {
      skyGrad.addColorStop(0, '#1e293b'); skyGrad.addColorStop(0.6, '#475569'); skyGrad.addColorStop(1, '#94a3b8');
    } else {
      skyGrad.addColorStop(0, '#0284c7'); skyGrad.addColorStop(0.65, '#38bdf8'); skyGrad.addColorStop(1, '#bae6fd');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, 500);

    // Stars & Smooth Cratered Moon with Halo
    if (isNight && weather !== 'Storm') {
      for (let i = 0; i < 65; i++) {
        const s = stars[i];
        if (s.y < 320 && Math.sin(t * 0.1 + s.p) > 0) px(s.x, s.y, 2, 2, s.col);
      }
      const mx = 1060, my = 112, mr = 38;
      const mGlow = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.8);
      mGlow.addColorStop(0, 'rgba(254, 249, 195, 0.32)');
      mGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mGlow;
      ctx.fillRect(mx - 120, my - 120, 240, 240);

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      // Subtle lunar craters
      ctx.fillStyle = 'rgba(202, 138, 4, 0.22)';
      ctx.beginPath(); ctx.arc(mx - 12, my - 8, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 14, my + 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx - 4, my + 16, 4, 0, Math.PI * 2); ctx.fill();
    } else if (isDay && !isRain && weather !== 'Storm') {
      const sx = 1050, sy = 115;
      const sGlow = ctx.createRadialGradient(sx, sy, 18, sx, sy, 100);
      sGlow.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
      sGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sGlow;
      ctx.fillRect(sx - 110, sy - 110, 220, 220);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    }

    // Clouds
    const cloudCount = (isRain || weather === 'Cloudy' || weather === 'Storm') ? 7 : 3;
    const cCol1 = (isRain || weather === 'Storm') ? '#334155' : (isNight ? '#1e294b' : '#f1f5f9');
    const cCol2 = (isRain || weather === 'Storm') ? '#475569' : (isNight ? '#334155' : '#cbd5e1');
    for (let i = 0; i < cloudCount; i++) {
      const cx = ((i * 260 + t * (0.55 + i * 0.12)) % (W + 260)) - 220;
      const cy = 54 + (i % 3) * 58;
      px(cx + 30, cy, 130, 18, cCol1);
      px(cx, cy + 16, 190, 22, cCol2);
    }

    // 2. Shaded Faceted Alpine Mountain Ranges (left-lit & right-shadowed slopes!)
    const peaks = [
      { x: 180, y: 210, w: 280 },
      { x: 520, y: 155, w: 340 },
      { x: 900, y: 190, w: 320 },
      { x: 1180, y: 235, w: 260 }
    ];
    const litSlope = isNight ? '#24355e' : '#64748b';
    const darkSlope = isNight ? '#111a33' : '#334155';
    const snowLit = isNight ? '#cbd5e1' : '#ffffff';
    const snowDark = isNight ? '#64748b' : '#94a3b8';

    peaks.forEach(function (pk) {
      // Left lit face
      ctx.fillStyle = litSlope;
      ctx.beginPath(); ctx.moveTo(pk.x, pk.y); ctx.lineTo(pk.x - pk.w, 500); ctx.lineTo(pk.x + 24, 500); ctx.closePath(); ctx.fill();
      // Right shadowed face
      ctx.fillStyle = darkSlope;
      ctx.beginPath(); ctx.moveTo(pk.x, pk.y); ctx.lineTo(pk.x + pk.w, 500); ctx.lineTo(pk.x + 12, 500); ctx.closePath(); ctx.fill();
      // Jagged snow cap (lit + shadow)
      ctx.fillStyle = snowLit;
      ctx.beginPath(); ctx.moveTo(pk.x, pk.y); ctx.lineTo(pk.x - pk.w * 0.34, pk.y + 88); ctx.lineTo(pk.x - 10, pk.y + 72); ctx.lineTo(pk.x + 12, pk.y + 92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = snowDark;
      ctx.beginPath(); ctx.moveTo(pk.x, pk.y); ctx.lineTo(pk.x + pk.w * 0.34, pk.y + 88); ctx.lineTo(pk.x + 12, pk.y + 92); ctx.closePath(); ctx.fill();
    });

    // 3. Rolling Alpine Meadow / Snowy Valley
    let groundCol = '#14532d', groundHi = '#166534';
    if (season === 'Winter') { groundCol = '#cbd5e1'; groundHi = '#f1f5f9'; }
    else if (season === 'Autumn') { groundCol = '#78350f'; groundHi = '#b45309'; }
    else if (season === 'Spring') { groundCol = '#15803d'; groundHi = '#22c55e'; }
    if (isNight && season !== 'Winter') { groundCol = '#092416'; groundHi = '#0f3822'; }
    else if (isNight && season === 'Winter') { groundCol = '#64748b'; groundHi = '#94a3b8'; }

    ctx.fillStyle = groundCol;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) {
      ctx.lineTo(x, 476 - Math.sin(x * 0.006) * 24);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = groundHi;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) {
      const y = 476 - Math.sin(x * 0.006) * 24;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 4. Pine Trees
    [95, 195, 310, 440, 1140, 1225].forEach(function (tx, idx) {
      drawAlpineTree(tx, 505 + (idx % 2) * 20, 125 + (idx % 3) * 28, season, isNight);
    });

    // 5. High-Detail 3D-Perspective Alpine Timber Chalet (front gable + shaded side wall + porch)
    const cx0 = 700, cy0 = 365;
    // Stone Chimney with shaded side & cap
    px(cx0 + 252, cy0 - 52, 24, 86, '#57534e');
    px(cx0 + 276, cy0 - 52, 12, 86, '#3f3b38');
    px(cx0 + 248, cy0 - 58, 44, 8, '#78716c');
    if (season === 'Winter') px(cx0 + 248, cy0 - 63, 44, 5, '#f8fafc');
    for (let s = 0; s < 6; s++) {
      const prog = ((t * 1.6 + s * 28) % 150);
      const smX = cx0 + 266 + Math.sin(prog * 0.045) * 16 + prog * 0.25;
      const smY = cy0 - 66 - prog;
      const smR = 10 + prog * 0.14;
      ctx.fillStyle = 'rgba(226, 232, 240, ' + Math.max(0.05, 0.42 - prog / 360).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(smX, smY, smR, 0, Math.PI * 2); ctx.fill();
    }

    // Snow-dusted stone path leading from front porch
    ctx.fillStyle = season === 'Winter' ? '#94a3b8' : '#57534e';
    ctx.beginPath();
    ctx.moveTo(cx0 + 96, cy0 + 186);
    ctx.lineTo(cx0 + 144, cy0 + 186);
    ctx.lineTo(cx0 + 185, H);
    ctx.lineTo(cx0 + 55, H);
    ctx.closePath();
    ctx.fill();

    // Stone Foundation (3D front + dark side)
    px(cx0 + 24, cy0 + 150, 192, 34, '#44403c');
    px(cx0 + 216, cy0 + 150, 92, 34, '#292524');

    // Front Gable Timber Wall (warm lit wood) + Side Wall (shaded wood)
    const wallGrad = ctx.createLinearGradient(cx0 + 24, cy0 + 52, cx0 + 24, cy0 + 150);
    wallGrad.addColorStop(0, '#6e3f22');
    wallGrad.addColorStop(1, '#4d2b16');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(cx0 + 24, cy0 + 52, 192, 98);
    // Shaded right side wall
    px(cx0 + 216, cy0 + 52, 92, 98, '#361e10');
    // Log grooves on both walls
    for (let ly = cy0 + 60; ly < cy0 + 150; ly += 10) {
      px(cx0 + 24, ly, 192, 2, '#3b2010');
      px(cx0 + 216, ly, 92, 2, '#241309');
    }
    // Stacked firewood pile under right side eave
    for (let fw = 0; fw < 3; fw++) {
      for (let fx = 0; fx < 5; fx++) {
        ctx.fillStyle = fw % 2 === 0 ? '#78350f' : '#92400e';
        ctx.beginPath(); ctx.arc(cx0 + 232 + fx * 12, cy0 + 144 - fw * 9, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 3D Overhanging Slate Roof (Front Gable + Side Slope)
    // Side roof plane (darker slate)
    ctx.fillStyle = '#1e1b24';
    ctx.beginPath();
    ctx.moveTo(cx0 + 120, cy0 - 36);
    ctx.lineTo(cx0 + 240, cy0 - 36);
    ctx.lineTo(cx0 + 324, cy0 + 56);
    ctx.lineTo(cx0 + 224, cy0 + 56);
    ctx.closePath();
    ctx.fill();

    // Front gable timber triangle
    ctx.fillStyle = '#5c341d';
    ctx.beginPath();
    ctx.moveTo(cx0 + 120, cy0 - 24);
    ctx.lineTo(cx0 + 20, cy0 + 56);
    ctx.lineTo(cx0 + 220, cy0 + 56);
    ctx.closePath();
    ctx.fill();

    // Heavy front bargeboards (eaves)
    ctx.strokeStyle = '#29150b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx0 + 6, cy0 + 62);
    ctx.lineTo(cx0 + 120, cy0 - 34);
    ctx.lineTo(cx0 + 232, cy0 + 62);
    ctx.stroke();

    if (season === 'Winter') {
      // Thick organic snow blanket on side roof + gable eaves
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(cx0 + 120, cy0 - 42);
      ctx.lineTo(cx0 + 242, cy0 - 42);
      ctx.lineTo(cx0 + 328, cy0 + 54);
      ctx.lineTo(cx0 + 228, cy0 + 54);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx0 + 4, cy0 + 58);
      ctx.lineTo(cx0 + 120, cy0 - 38);
      ctx.lineTo(cx0 + 234, cy0 + 58);
      ctx.stroke();
    }

    // Warm Golden Window Glow Spill onto porch & snow
    const winFlicker = (Math.floor(t) % 18 < 4) ? '#fef08a' : '#fbbf24';
    const wGlow = ctx.createRadialGradient(cx0 + 120, cy0 + 124, 18, cx0 + 120, cy0 + 124, 210);
    wGlow.addColorStop(0, isNight ? 'rgba(251, 191, 36, 0.34)' : 'rgba(251, 191, 36, 0.12)');
    wGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wGlow;
    ctx.fillRect(cx0 - 80, cy0, 480, 320);

    // Attic + Front + Side Multi-Pane Windows with inner gradient warmth
    [
      [cx0 + 104, cy0 + 10, 32, 26],
      [cx0 + 40, cy0 + 78, 44, 42],
      [cx0 + 156, cy0 + 78, 44, 42],
      [cx0 + 244, cy0 + 78, 36, 36]
    ].forEach(function (w) {
      px(w[0] - 4, w[1] - 4, w[2] + 8, w[3] + 8, '#29150b');
      const wg = ctx.createLinearGradient(0, w[1], 0, w[1] + w[3]);
      wg.addColorStop(0, '#d97706');
      wg.addColorStop(0.55, winFlicker);
      wg.addColorStop(1, '#fef9c3');
      ctx.fillStyle = wg;
      ctx.fillRect(w[0], w[1], w[2], w[3]);
      px(w[0] + w[2] / 2 - 1, w[1], 3, w[3], '#29150b');
      px(w[0], w[1] + w[3] / 2 - 1, w[2], 3, '#29150b');
      if (season === 'Winter') px(w[0] - 5, w[1] + w[3] + 2, w[2] + 10, 4, '#f8fafc');
    });

    // Porch Roof + Pillars + Door + Hanging Warm Lantern
    px(cx0 + 88, cy0 + 82, 64, 8, '#29150b');
    px(cx0 + 92, cy0 + 90, 6, 94, '#3b2010');
    px(cx0 + 142, cy0 + 90, 6, 94, '#3b2010');
    px(cx0 + 104, cy0 + 98, 32, 82, '#361c0e');
    px(cx0 + 110, cy0 + 108, 20, 22, '#f59e0b');
    px(cx0 + 98, cy0 + 96, 8, 12, '#fef08a'); // lantern

    // 6. Season / Weather Atmospheric Particles
    if (isRain) {
      particles.forEach(function (p) {
        p.y = (p.y + p.sp * 4.5) % H;
        p.x = (p.x - 3 + W) % W;
        px(p.x, p.y, 2, 14, '#7dd3fc');
      });
    } else if (isSnow) {
      particles.forEach(function (p) {
        p.y = (p.y + p.sp * 0.9) % H;
        const sx = (p.x + Math.sin(t * 0.05 + p.p) * 14 + W) % W;
        px(sx, p.y, p.sz, p.sz, '#f8fafc');
      });
    } else if (season === 'Autumn') {
      particles.slice(0, 48).forEach(function (p, idx) {
        p.y = (p.y + p.sp * 0.8) % H;
        const lx = (p.x + Math.sin(t * 0.06 + p.p) * 20 + t * 1.1) % W;
        px(lx, p.y, 5, 4, idx % 2 === 0 ? '#f59e0b' : '#dc2626');
      });
    } else if (season === 'Spring') {
      particles.slice(0, 45).forEach(function (p) {
        p.y = (p.y + p.sp * 0.7) % H;
        const sx = (p.x + Math.sin(t * 0.05 + p.p) * 18 + t * 0.9) % W;
        px(sx, p.y, 4, 4, '#fbcfe8');
      });
    } else if (season === 'Summer' && isNight) {
      for (let i = 0; i < 24; i++) {
        const fx = 160 + ((i * 48) % 980) + Math.sin(t * 0.07 + i) * 22;
        const fy = 440 + Math.cos(t * 0.06 + i * 2) * 50;
        if (Math.sin(t * 0.16 + i) > 0.1) px(fx, fy, 4, 4, '#fde047');
      }
    }
  }

  // =========================================================================
  // 4-9. AVS / MILKDROP VISUALIZERS (426x240 buffer scaled cleanly to 1280x720)
  // =========================================================================
  const avsBuf = document.createElement('canvas');
  avsBuf.width = AW; avsBuf.height = AH;
  const actx = avsBuf.getContext('2d', { alpha: false });
  actx.imageSmoothingEnabled = false;
  actx.fillStyle = '#060410'; actx.fillRect(0, 0, AW, AH);

  const avsWork = document.createElement('canvas');
  avsWork.width = AW; avsWork.height = AH;
  const wctx = avsWork.getContext('2d', { alpha: false });
  wctx.imageSmoothingEnabled = false;

  const eqPeaks = Array.from({ length: 42 }, function () { return 0; });
  const eqVals = Array.from({ length: 42 }, function () { return 4; });

  function updateOrganicEq(t, playing) {
    const it = Math.floor(t);
    const bassBeat = playing && (it % 11 === 0 || it % 17 === 0);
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
    actx.fillRect(0, 0, AW, AH);
  }

  function drawAvs(t) {
    const playing = Boolean(window.__radioIsPlaying);
    const energy = playing ? (0.65 + 0.35 * Math.sin(t * 0.24)) : 0.28;
    const beat = playing && (Math.floor(t) % 14 === 0);
    updateOrganicEq(t, playing);
    clearAvsFrame(0.18);
    actx.save();
    actx.translate(AW / 2, AH / 2);
    actx.rotate(Math.sin(t * 0.025) * (playing ? 0.028 : 0.01));
    const zoom = playing ? (beat ? 1.045 : 1.028) : 1.015;
    actx.scale(zoom, zoom);
    actx.globalAlpha = 0.84;
    actx.drawImage(avsWork, -AW / 2, -AH / 2);
    actx.restore();
    const hue = (t * 4) % 360;
    const cx = AW * 0.5, cy = AH * 0.45;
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
      actx.fillRect(bx, AH - 10 - val, 7, val);
      actx.fillStyle = '#ffffff';
      actx.fillRect(bx, AH - 12 - Math.floor(eqPeaks[b]), 7, 1);
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  function drawAvsPlasma(t) {
    const playing = Boolean(window.__radioIsPlaying);
    const speed = playing ? 0.08 : 0.03;
    const step = 6;
    for (let y = 0; y < AH; y += step) {
      for (let x = 0; x < AW; x += step) {
        const v1 = Math.sin(x * 0.035 + t * speed);
        const v2 = Math.cos(y * 0.045 - t * speed * 1.2);
        const v3 = Math.sin((x + y) * 0.025 + t * speed * 0.7);
        const v = (v1 + v2 + v3) / 3;
        const hue = Math.floor(((v + 1) * 180 + t * 2) % 360);
        const lit = 24 + Math.floor((v + 1) * 18);
        actx.fillStyle = 'hsl(' + hue + ', 85%, ' + lit + '%)';
        actx.fillRect(x, y, step, step);
      }
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  function drawAvsSpiral(t) {
    const playing = Boolean(window.__radioIsPlaying);
    clearAvsFrame(0.16);
    actx.save();
    actx.translate(AW / 2, AH / 2);
    actx.rotate(playing ? 0.035 : 0.012);
    actx.scale(1.02, 1.02);
    actx.globalAlpha = 0.86;
    actx.drawImage(avsWork, -AW / 2, -AH / 2);
    actx.restore();
    const hueBase = (t * 3) % 360;
    for (let i = 0; i < 45; i++) {
      const arm = i % 5;
      const dist = ((i * 3.8 + t * (playing ? 1.8 : 0.7)) % 130);
      const angle = (arm * (Math.PI * 2 / 5)) + dist * 0.055 - t * 0.04;
      const x = AW / 2 + Math.cos(angle) * dist * 1.45;
      const y = AH / 2 + Math.sin(angle) * dist * 0.85;
      actx.fillStyle = 'hsl(' + ((hueBase + dist * 2) % 360) + ', 95%, 65%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  const matrixCols = Array.from({ length: 53 }, function (_, i) {
    return { y: rand(i + 500) * AH, sp: 1.5 + rand(i + 600) * 3.5 };
  });
  function drawAvsMatrix(t) {
    const playing = Boolean(window.__radioIsPlaying);
    actx.fillStyle = '#040c0a';
    actx.fillRect(0, 0, AW, AH);
    for (let i = 0; i < matrixCols.length; i++) {
      const c = matrixCols[i];
      c.y = (c.y + c.sp * (playing ? 1.3 : 0.6)) % (AH + 40);
      const x = i * 8;
      for (let tail = 0; tail < 6; tail++) {
        const ty = Math.floor(c.y - tail * 7);
        if (ty >= 0 && ty < AH) {
          actx.fillStyle = tail === 0 ? '#a7f3d0' : (tail < 3 ? '#10b981' : '#064e3b');
          actx.fillRect(x, ty, 3, 5);
        }
      }
    }
    const amp = playing ? 28 : 8;
    for (let x = 0; x < AW; x += 3) {
      const wy = AH / 2 + Math.sin(x * 0.04 + t * 0.25) * amp * Math.cos(x * 0.015 - t * 0.1);
      actx.fillStyle = '#22d3ee';
      actx.fillRect(x, Math.floor(wy), 3, 3);
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  function drawAvsRings(t) {
    const playing = Boolean(window.__radioIsPlaying);
    px(0, 0, W, H, '#080716');
    const cx = W / 2, cy = H / 2;
    const speed = playing ? 6.5 : 2.4;
    for (let r = 0; r < 6; r++) {
      const rad = ((t * speed + r * 95) % 560);
      const hue = (r * 55 + t * 2) % 360;
      ctx.strokeStyle = 'hsl(' + hue + ', 90%, 60%)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = t * 0.03 + i * 0.52;
      const dist = 120 + Math.sin(t * 0.05 + i) * 160;
      px(cx + Math.cos(a) * dist * 1.4, cy + Math.sin(a) * dist, 6, 6, '#fde047');
    }
  }

  const warpStars = Array.from({ length: 90 }, function (_, i) {
    return { x: (rand(i + 700) - 0.5) * 2, y: (rand(i + 800) - 0.5) * 2, z: 0.1 + rand(i + 900) * 1.9 };
  });
  function drawAvsWarp(t) {
    const playing = Boolean(window.__radioIsPlaying);
    px(0, 0, W, H, '#05040f');
    const sp = playing ? 0.055 : 0.022;
    for (let i = 0; i < warpStars.length; i++) {
      const s = warpStars[i];
      s.z -= sp;
      if (s.z <= 0.05) { s.z = 2.0; s.x = (rand(t + i * 7) - 0.5) * 2; s.y = (rand(t + i * 13) - 0.5) * 2; }
      const sx = W / 2 + (s.x / s.z) * (W * 0.45);
      const sy = H / 2 + (s.y / s.z) * (H * 0.45);
      if (sx >= 0 && sx < W && sy >= 0 && sy < H) {
        const sz = s.z < 0.5 ? 6 : (s.z < 1.1 ? 4 : 2);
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
    let detail = THEME_LABELS[activeKey] || activeKey;
    if (activeKey === 'fireplace') {
      const tStr = envState.temp !== null ? (' ' + envState.temp + '°C') : '';
      detail = 'Cabin (' + envState.season + tStr + ' • ' + envState.city + ')';
    }
    return { mode: currentMode, activeKey: activeKey, label: label, detail: detail };
  }

  function setMode(modeId) {
    if (!MODES.some(function (m) { return m.id === modeId; })) return;
    currentMode = modeId;
    try { localStorage.setItem(STORAGE_THEME, currentMode); } catch (e) {}
    if (currentMode === 'fireplace') refreshCabinWeather(false);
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

  refreshCabinWeather(true);
  setInterval(function () { refreshCabinWeather(false); }, 15 * 60 * 1000);

  let tick = 0;
  let lastFrame = 0;
  const FRAME_INTERVAL = 1000 / 30; // 30 FPS smooth arcade motion

  function render(now) {
    requestAnimationFrame(render);
    if (now - lastFrame < FRAME_INTERVAL) return;
    lastFrame = now;
    tick += 0.45; // normalized speed so 30 FPS flows smoothly without speeding up
    const key = getActiveKey();
    const drawer = DRAWERS[key] || drawSpace;
    drawer(tick);
  }

  requestAnimationFrame(render);
})();
