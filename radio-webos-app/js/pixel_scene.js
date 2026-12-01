(function () {
  // 426x240 = exact 3x integer pixel scale for 1280x720
  const W = 426;
  const H = 240;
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

  // Live IP Weather + Season State for Cozy Mountain Cabin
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
    const m = new Date().getMonth(); // 0=Jan .. 11=Dec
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
              geo = {
                lat: parseFloat(gData.latitude),
                lon: parseFloat(gData.longitude),
                city: gData.city || 'Local',
                ts: now
              };
              try { localStorage.setItem(STORAGE_GEO, JSON.stringify(geo)); } catch (e) {}
            }
          }
        } catch (e) {}
      }

      if (geo) {
        envState.lat = geo.lat;
        envState.lon = geo.lon;
        envState.city = geo.city;
      }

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

  const particles = Array.from({ length: 75 }, function (_, i) {
    return {
      x: rand(i + 11) * W,
      y: rand(i + 51) * H,
      sp: 0.5 + rand(i + 91) * 1.4,
      sz: (i % 5 === 0) ? 2 : 1,
      p: rand(i + 141) * Math.PI * 2
    };
  });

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
  // 1. DEEP SPACE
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
      [90, 75, 110, 'rgba(88, 28, 135, 0.28)'],
      [210, 145, 130, 'rgba(30, 58, 138, 0.26)'],
      [320, 65, 95, 'rgba(157, 23, 77, 0.22)'],
      [150, 190, 90, 'rgba(13, 148, 136, 0.16)']
    ].forEach(function (b) {
      const g = sctx.createRadialGradient(b[0], b[1], 4, b[0], b[1], b[2]);
      g.addColorStop(0, b[3]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, W, H);
    });
  })();

  function drawSpace(t) {
    ctx.drawImage(spaceBackdrop, 0, 0);

    for (let i = 0; i < 6; i++) {
      const dx = ((i * 85 - t * 0.18) % (W + 120) + W + 120) % (W + 120) - 60;
      const dy = 35 + i * 32 + Math.sin(t * 0.02 + i) * 8;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 92, 246, 0.09)' : 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(Math.floor(dx), Math.floor(dy), 68, 10);
    }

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

    const px0 = 296, py0 = 112, r = 40;
    const pHalo = ctx.createRadialGradient(px0 - 8, py0 - 8, r * 0.7, px0, py0, r * 1.45);
    pHalo.addColorStop(0, 'rgba(167, 139, 250, 0.26)');
    pHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pHalo;
    ctx.fillRect(px0 - 65, py0 - 65, 130, 130);

    const m1A = t * 0.032;
    const m1x = px0 + Math.cos(m1A) * 76;
    const m1y = py0 + Math.sin(m1A) * 18;
    if (Math.sin(m1A) < 0) {
      px(m1x - 4, m1y - 4, 8, 8, '#64748b');
      px(m1x - 3, m1y - 3, 5, 5, '#cbd5e1');
    }

    for (let deg = 180; deg < 360; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      for (let band = 0; band < 3; band++) {
        const rr = 54 + band * 6;
        const rx = px0 + Math.cos(rad) * rr;
        const ry = py0 + Math.sin(rad) * (rr * 0.26) + Math.cos(rad) * 12;
        px(rx, ry, 2, 2, band === 1 ? '#ddd6fe' : '#8b5cf6');
      }
    }

    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      const wave = Math.sin(y * 0.22 + t * 0.02);
      let col = '#6d28d9';
      if (y < -22) col = '#c4b5fd';
      else if (wave > 0.35) col = '#a78bfa';
      else if (wave < -0.35) col = '#5b21b6';
      else if (y > 16) col = '#7e22ce';

      px(px0 - hw, py0 + y, hw * 2, 1, col);
      const litEdge = Math.floor(hw * 0.35 - (y * 0.18));
      if (litEdge < hw) {
        px(px0 + Math.max(-hw, litEdge), py0 + y, hw - Math.max(-hw, litEdge), 1, '#1a0c38');
      }
    }
    const eyeX = px0 - 16 + Math.sin(t * 0.015) * 4;
    px(eyeX, py0 + 8, 10, 5, '#f472b6');
    px(eyeX + 2, py0 + 9, 6, 3, '#fbcfe8');

    for (let deg = 0; deg <= 180; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      for (let band = 0; band < 3; band++) {
        const rr = 54 + band * 6;
        const rx = px0 + Math.cos(rad) * rr;
        const ry = py0 + Math.sin(rad) * (rr * 0.26) + Math.cos(rad) * 12;
        px(rx, ry, 2, 2, band === 1 ? '#f5f3ff' : '#a78bfa');
      }
    }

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

    const stX = (t * 0.38) % (W + 90) - 45;
    const stY = 38 + Math.sin(t * 0.04) * 4;
    px(stX, stY, 22, 4, '#94a3b8');
    px(stX + 8, stY - 5, 6, 14, '#cbd5e1');
    px(stX + 2, stY - 9, 3, 22, '#0284c7');
    px(stX + 17, stY - 9, 3, 22, '#0284c7');
    if (t % 12 < 5) px(stX + 10, stY - 7, 2, 2, '#fb7185');

    const shipCycle = t % 190;
    if (shipCycle < 140) {
      const shX = -35 + shipCycle * 3.8;
      const shY = 176 + Math.sin(shipCycle * 0.09) * 6;
      px(shX - 16, shY + 2, 16, 2, t % 2 ? '#22d3ee' : '#38bdf8');
      px(shX, shY, 16, 5, '#f8fafc');
      px(shX + 5, shY - 2, 6, 2, '#38bdf8');
      px(shX + 16, shY + 2, 4, 2, '#cbd5e1');
      px(shX - 24, shY - 11, 10, 1, '#38bdf8');
      px(shX - 14, shY - 12, 10, 3, '#cbd5e1');
    }

    const cometCycle = (t + 65) % 140;
    if (cometCycle < 65) {
      const cx = W - cometCycle * 7.2;
      const cy = 20 + cometCycle * 1.5;
      px(cx, cy, 4, 3, '#ffffff');
      px(cx + 4, cy - 1, 10, 2, '#7dd3fc');
      px(cx + 14, cy - 2, 14, 1, '#a78bfa');
    }

    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      a.x = (a.x - a.sp + W) % W;
      px(a.x, a.y, a.size, a.size, '#334155');
      px(a.x, a.y, Math.max(1, a.size - 1), Math.max(1, a.size - 1), '#64748b');
    }
  }

  // =========================================================================
  // 2. SYNTHWAVE (Complete High-Craft Refactor: Crisp 3D Grid, Cityscape, Palms, Countach)
  // =========================================================================
  function drawPalmTree(baseX, baseY, height, flip, sway) {
    // Curved segmented trunk
    for (let i = 0; i < height; i++) {
      const p = i / height;
      const curve = Math.sin(p * 1.4) * 10 * flip + p * sway;
      const w = Math.max(2, Math.floor(5 - p * 3));
      px(baseX + curve - w / 2, baseY - i, w, 2, '#090214');
    }
    const topX = baseX + Math.sin(1.4) * 10 * flip + sway;
    const topY = baseY - height;
    // 6 graceful arcing fronds
    const fronds = [
      [-1, -0.4, 26], [1, -0.4, 26],
      [-1, 0.15, 30], [1, 0.15, 30],
      [-0.7, -0.8, 20], [0.7, -0.8, 20]
    ];
    ctx.fillStyle = '#090214';
    fronds.forEach(function (f) {
      const dir = f[0], lift = f[1], len = f[2];
      for (let s = 0; s < len; s += 2) {
        const p = s / len;
        const fx = topX + dir * s;
        const fy = topY + lift * s + p * p * 12;
        const leafH = Math.max(1, Math.floor((1 - p) * 4));
        ctx.fillRect(Math.floor(fx), Math.floor(fy), 2, leafH);
      }
    });
  }

  function drawSynth(t) {
    const horiz = 144;
    const cx = W * 0.56;

    // 1. Deep Retro Sunset Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horiz);
    sky.addColorStop(0, '#070114');
    sky.addColorStop(0.35, '#240548');
    sky.addColorStop(0.7, '#7e1268');
    sky.addColorStop(0.92, '#e11d48');
    sky.addColorStop(1, '#fb923c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horiz);

    // Stars in upper sky
    for (let i = 0; i < 45; i++) {
      const s = stars[i];
      if (s.y < 76 && Math.sin(t * 0.1 + s.p) > -0.1) {
        px(s.x, s.y, 1, 1, s.col);
      }
    }

    // 2. Large Glowing Segmented Outrun Sun
    const sunR = 54;
    const sunY = horiz - 34;
    const sunGlow = ctx.createRadialGradient(cx, sunY, sunR * 0.5, cx, sunY, sunR * 1.9);
    sunGlow.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
    sunGlow.addColorStop(0.5, 'rgba(225, 29, 72, 0.24)');
    sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(cx - 110, sunY - 110, 220, 220);

    for (let y = -sunR; y <= sunR; y++) {
      if (sunY + y >= horiz) continue;
      // Classic horizontal scanline cutouts in lower half
      if (y > 4 && (y % 7 === 0 || (y > 20 && y % 7 === 1))) continue;
      const hw = Math.floor(Math.sqrt(sunR * sunR - y * y));
      const p = (y + sunR) / (sunR * 2);
      const col = p < 0.35 ? '#fef08a' : (p < 0.58 ? '#fb923c' : (p < 0.8 ? '#f43f5e' : '#db2777'));
      px(cx - hw, sunY + y, hw * 2, 1, col);
    }

    // 3. Layered Shaded Mountains with Neon Rim-Lighting
    ctx.beginPath();
    ctx.moveTo(0, horiz);
    const peaks = [
      [0, 124], [38, 98], [76, 118], [122, 88], [164, 114],
      [205, 128], [278, 126], [326, 92], [368, 114], [404, 96], [W, 120]
    ];
    peaks.forEach(function (pt) { ctx.lineTo(pt[0], pt[1]); });
    ctx.lineTo(W, horiz);
    ctx.closePath();
    const mGrad = ctx.createLinearGradient(0, 88, 0, horiz);
    mGrad.addColorStop(0, '#3b0764');
    mGrad.addColorStop(1, '#120329');
    ctx.fillStyle = mGrad;
    ctx.fill();

    // Neon rim along mountain crest
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    peaks.forEach(function (pt, idx) {
      if (idx === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    });
    ctx.stroke();

    // 4. Distant Cyberpunk City Skyline along horizon
    for (let bx = 10; bx < W - 10; bx += 14) {
      if (Math.abs(bx - cx) < 44) continue; // keep sun valley open
      const bh = 8 + Math.floor(rand(bx * 3) * 18);
      px(bx, horiz - bh, 11, bh, '#0b031c');
      if (rand(bx * 7) > 0.35) {
        px(bx + 2, horiz - bh + 3, 2, 2, '#22d3ee');
        px(bx + 6, horiz - bh + 7, 2, 2, '#f472b6');
      }
    }

    // 5. Crisp 3D Perspective Neon Grid (true vector lines -> zero jagged dots!)
    const floorGrad = ctx.createLinearGradient(0, horiz, 0, H);
    floorGrad.addColorStop(0, '#1a0638');
    floorGrad.addColorStop(0.25, '#0b021d');
    floorGrad.addColorStop(1, '#04010a');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horiz, W, H - horiz);

    // Horizon glow line
    px(0, horiz, W, 2, '#22d3ee');

    // Radial perspective lines
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.55)';
    ctx.lineWidth = 1;
    for (let i = -14; i <= 14; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 10, horiz);
      ctx.lineTo(cx + i * 52, H);
      ctx.stroke();
    }

    // Scrolling horizontal grid lines
    const speed = Boolean(window.__radioIsPlaying) ? 0.14 : 0.06;
    for (let i = 0; i < 12; i++) {
      const p = ((i + (t * speed) % 1) / 12);
      const gy = horiz + Math.pow(p, 2.1) * (H - horiz);
      ctx.strokeStyle = 'rgba(34, 211, 238, ' + (0.25 + p * 0.65).toFixed(2) + ')';
      ctx.beginPath();
      ctx.moveTo(0, Math.floor(gy) + 0.5);
      ctx.lineTo(W, Math.floor(gy) + 0.5);
      ctx.stroke();
    }

    // 6. Swaying Curved Palm Trees on Left & Right
    const sway = Math.sin(t * 0.06) * 2.5;
    drawPalmTree(34, 188, 74, 1, sway);
    drawPalmTree(398, 194, 86, -1, -sway);

    // 7. Detailed Retro Sports Car (Countach/DeLorean) cruising down the neon grid
    const carX = cx + Math.sin(t * 0.04) * 32;
    const carY = 194 + Math.sin(t * 0.25) * 1;
    // Underglow reflection
    const cGlow = ctx.createRadialGradient(carX, carY + 8, 4, carX, carY + 8, 34);
    cGlow.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
    cGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cGlow;
    ctx.fillRect(carX - 36, carY - 4, 72, 24);

    // Tires
    px(carX - 24, carY + 5, 8, 6, '#05050a');
    px(carX + 16, carY + 5, 8, 6, '#05050a');
    // Lower body
    px(carX - 26, carY - 2, 52, 8, '#1e1b4b');
    px(carX - 24, carY - 3, 48, 2, '#4338ca');
    // Angled cabin + rear louvers
    px(carX - 18, carY - 9, 36, 7, '#312e81');
    px(carX - 14, carY - 8, 28, 4, '#0f172a');
    px(carX - 12, carY - 7, 24, 1, '#22d3ee');
    px(carX - 12, carY - 5, 24, 1, '#22d3ee');
    // Rear wing
    px(carX - 24, carY - 7, 48, 2, '#6366f1');
    // Glowing neon tail lights
    px(carX - 23, carY, 12, 3, '#f43f5e');
    px(carX + 11, carY, 12, 3, '#f43f5e');
    px(carX - 21, carY + 1, 8, 1, '#fecdd3');
    px(carX + 13, carY + 1, 8, 1, '#fecdd3');
    px(carX - 6, carY + 1, 12, 3, '#e2e8f0');
  }

  // =========================================================================
  // 3. COZY MOUNTAIN CABIN (Complete Refactor: Live IP Weather & Season!)
  // =========================================================================
  function drawCabinTree(tx, ty, h, season, isNight) {
    const trunkCol = isNight ? '#1c120d' : '#3f271c';
    px(tx - 2, ty - 8, 4, 10, trunkCol);

    let cDark = '#0f3d26', cMid = '#166534', cTop = '#22c55e';
    if (season === 'Winter') {
      cDark = '#0f2e24'; cMid = '#14532d'; cTop = '#e2e8f0'; // snow-laden tips
    } else if (season === 'Autumn') {
      cDark = '#7c2d12'; cMid = '#c2410c'; cTop = '#f59e0b';
    } else if (season === 'Spring') {
      cDark = '#831843'; cMid = '#db2777'; cTop = '#fbcfe8'; // sakura/blossom
    }

    // 3-tier pine/mountain tree silhouette
    for (let tier = 0; tier < 3; tier++) {
      const tierY = ty - 8 - tier * Math.floor(h * 0.25);
      const tierW = Math.floor((h * 0.55) * (1 - tier * 0.22));
      const tierH = Math.floor(h * 0.35);
      for (let row = 0; row < tierH; row++) {
        const rw = Math.max(2, Math.floor((row / tierH) * tierW));
        const col = row < 3 && season === 'Winter' ? cTop : (row < tierH * 0.5 ? cMid : cDark);
        px(tx - rw / 2, tierY - tierH + row, rw, 1, col);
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

    // 1. Dynamic Sky by Time of Day & Weather
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 155);
    if (weather === 'Storm') {
      skyGrad.addColorStop(0, '#090c18');
      skyGrad.addColorStop(1, '#1e293b');
    } else if (isNight) {
      skyGrad.addColorStop(0, '#040818');
      skyGrad.addColorStop(0.55, '#0f1b3d');
      skyGrad.addColorStop(1, '#1e2952');
    } else if (season === 'Autumn') {
      skyGrad.addColorStop(0, '#1e3a5f');
      skyGrad.addColorStop(0.65, '#9a3412');
      skyGrad.addColorStop(1, '#fdba74');
    } else if (season === 'Winter') {
      skyGrad.addColorStop(0, '#1e293b');
      skyGrad.addColorStop(0.6, '#475569');
      skyGrad.addColorStop(1, '#94a3b8');
    } else {
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.65, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, 165);

    // Storm Lightning
    if (weather === 'Storm' && (t % 49 === 0 || t % 49 === 2)) {
      px(0, 0, W, 150, 'rgba(248, 250, 252, 0.35)');
      px(110, 8, 3, 42, '#fef08a');
      px(105, 50, 8, 3, '#fef08a');
      px(105, 53, 3, 32, '#fef08a');
    }

    // Stars & Moon / Sun
    if (isNight && weather !== 'Storm') {
      for (let i = 0; i < 42; i++) {
        const s = stars[i];
        if (s.y < 110 && Math.sin(t * 0.1 + s.p) > 0) px(s.x, s.y, 1, 1, s.col);
      }
      // Crescent Moon
      px(354, 22, 18, 18, '#fef08a');
      px(360, 22, 12, 14, '#09122b');
    } else if (isDay && !isRain && weather !== 'Storm') {
      px(350, 24, 22, 22, '#fde047');
      px(354, 28, 14, 14, '#fef9c3');
    }

    // Drifting Volumetric Clouds
    const cloudCount = (isRain || weather === 'Cloudy' || weather === 'Storm') ? 6 : 3;
    const cCol1 = (isRain || weather === 'Storm') ? '#334155' : (isNight ? '#1e294b' : '#f1f5f9');
    const cCol2 = (isRain || weather === 'Storm') ? '#475569' : (isNight ? '#334155' : '#cbd5e1');
    for (let i = 0; i < cloudCount; i++) {
      const cx = ((i * 96 + t * (0.18 + i * 0.04)) % (W + 100)) - 80;
      const cy = 18 + (i % 3) * 20;
      px(cx + 12, cy, 44, 7, cCol1);
      px(cx, cy + 6, 68, 9, cCol2);
    }

    // 2. Majestic Alpine Mountain Peaks (far + mid)
    const mFarCol = isNight ? '#16203c' : '#475569';
    const snowCap = isNight ? '#94a3b8' : '#f8fafc';
    const mPts = [[0, 145], [52, 84], [108, 126], [174, 68], [240, 122], [308, 76], [372, 120], [W, 92]];
    ctx.beginPath();
    ctx.moveTo(0, 170);
    mPts.forEach(function (pt) { ctx.lineTo(pt[0], pt[1]); });
    ctx.lineTo(W, 170);
    ctx.closePath();
    ctx.fillStyle = mFarCol;
    ctx.fill();

    // Snow caps on peaks (always in Winter/Spring/Autumn, or high peaks in Summer)
    [mPts[1], mPts[3], mPts[5]].forEach(function (pk) {
      ctx.beginPath();
      ctx.moveTo(pk[0], pk[1]);
      ctx.lineTo(pk[0] - 18, pk[1] + 22);
      ctx.lineTo(pk[0] + 18, pk[1] + 22);
      ctx.closePath();
      ctx.fillStyle = snowCap;
      ctx.fill();
    });

    // 3. Rolling Meadow / Snowy Slope + Pine Forest
    let groundCol = '#14532d', groundHi = '#166534';
    if (season === 'Winter') { groundCol = '#cbd5e1'; groundHi = '#f1f5f9'; }
    else if (season === 'Autumn') { groundCol = '#78350f'; groundHi = '#b45309'; }
    else if (season === 'Spring') { groundCol = '#15803d'; groundHi = '#22c55e'; }
    if (isNight && season !== 'Winter') { groundCol = '#092416'; groundHi = '#0f3822'; }
    else if (isNight && season === 'Winter') { groundCol = '#64748b'; groundHi = '#94a3b8'; }

    for (let x = 0; x < W; x++) {
      const gy = 158 - Math.floor(Math.sin(x * 0.018) * 10);
      px(x, gy, 1, H - gy, groundCol);
      px(x, gy, 1, 4, groundHi);
    }

    // Forest trees framing the valley
    [28, 64, 102, 148, 376, 408].forEach(function (tx, idx) {
      drawCabinTree(tx, 166 + (idx % 2) * 8, 42 + (idx % 3) * 10, season, isNight);
    });

    // 4. Detailed Wooden Mountain Chalet / Cabin (right-center x=230..346)
    const cx0 = 236, cy0 = 122;
    // Chimney + Animated Smoke
    px(cx0 + 78, cy0 - 24, 12, 34, '#57534e');
    for (let s = 0; s < 5; s++) {
      const prog = ((t * 0.6 + s * 11) % 55);
      const smX = cx0 + 82 + Math.sin(prog * 0.12) * 6 + prog * 0.25;
      const smY = cy0 - 26 - prog;
      const smSz = 4 + Math.floor(prog * 0.12);
      ctx.fillStyle = 'rgba(226, 232, 240, ' + Math.max(0.08, 0.5 - prog / 110).toFixed(2) + ')';
      ctx.fillRect(Math.floor(smX), Math.floor(smY), smSz, smSz);
    }

    // Cabin log walls
    px(cx0, cy0 + 16, 104, 50, '#5c341d');
    for (let wy = cy0 + 20; wy < cy0 + 66; wy += 6) {
      px(cx0, wy, 104, 1, '#3b2010');
    }
    // Pitched Chalet Roof + Snow/Eaves
    for (let r = 0; r < 24; r++) {
      const rw = 116 - r * 4;
      const rx = cx0 - 6 + r * 2;
      px(rx, cy0 + 16 - r, rw, 1, season === 'Winter' ? '#f8fafc' : '#451a03');
      if (season === 'Winter' && r < 4) px(rx, cy0 + 17 - r, rw, 1, '#cbd5e1');
    }

    // Warm Glowing Cabin Windows + Door + Porch Lantern
    const winFlicker = (t % 16 < 4) ? '#fde047' : '#fbbf24';
    const glowSpill = ctx.createRadialGradient(cx0 + 52, cy0 + 46, 8, cx0 + 52, cy0 + 46, 78);
    glowSpill.addColorStop(0, isNight ? 'rgba(251, 191, 36, 0.42)' : 'rgba(251, 191, 36, 0.18)');
    glowSpill.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowSpill;
    ctx.fillRect(cx0 - 30, cy0, 170, 120);

    // Left & Right Paned Windows
    [cx0 + 14, cx0 + 70].forEach(function (wx) {
      px(wx - 1, cy0 + 28, 20, 18, '#29150b');
      px(wx, cy0 + 29, 18, 16, winFlicker);
      px(wx + 8, cy0 + 29, 2, 16, '#29150b');
      px(wx, cy0 + 36, 18, 2, '#29150b');
    });
    // Wooden Door + Porch Lantern
    px(cx0 + 44, cy0 + 36, 16, 30, '#361c0e');
    px(cx0 + 47, cy0 + 40, 10, 8, '#f59e0b');
    px(cx0 + 38, cy0 + 36, 4, 6, '#fef08a'); // lantern

    // 5. Season / Weather Atmospheric Particles across the mountain valley
    if (isRain) {
      particles.forEach(function (p) {
        p.y = (p.y + p.sp * 3.5) % H;
        p.x = (p.x - 1.5 + W) % W;
        px(p.x, p.y, 1, 6, '#7dd3fc');
      });
    } else if (isSnow) {
      particles.forEach(function (p) {
        p.y = (p.y + p.sp * 0.65) % H;
        const sx = (p.x + Math.sin(t * 0.05 + p.p) * 5 + W) % W;
        px(sx, p.y, p.sz, p.sz, '#f8fafc');
      });
    } else if (season === 'Autumn') {
      particles.slice(0, 32).forEach(function (p, idx) {
        p.y = (p.y + p.sp * 0.55) % H;
        const lx = (p.x + Math.sin(t * 0.06 + p.p) * 8 + t * 0.4) % W;
        px(lx, p.y, 2, 2, idx % 2 === 0 ? '#f59e0b' : '#dc2626');
      });
    } else if (season === 'Spring') {
      particles.slice(0, 30).forEach(function (p) {
        p.y = (p.y + p.sp * 0.5) % H;
        const sx = (p.x + Math.sin(t * 0.05 + p.p) * 6 + t * 0.3) % W;
        px(sx, p.y, 2, 2, '#fbcfe8');
      });
    } else if (season === 'Summer' && isNight) {
      // Glowing Fireflies around cabin
      for (let i = 0; i < 18; i++) {
        const fx = 60 + ((i * 21) % 320) + Math.sin(t * 0.07 + i) * 8;
        const fy = 148 + Math.cos(t * 0.06 + i * 2) * 18;
        if (Math.sin(t * 0.16 + i) > 0.1) px(fx, fy, 2, 2, '#fde047');
      }
    }
  }

  // =========================================================================
  // 4-9. AVS / MILKDROP VISUALIZERS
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
