(function () {
  // 426x240 = exact 3x integer pixel scale for 1280x720 (crisp 16-bit pixel art)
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
    { id: 'avs_warp', label: 'AVS: Warp' },
    { id: 'weather', label: 'Weather Live' }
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
    avs_warp: 'AVS: Warp',
    weather: 'Weather Live'
  };

  let currentMode = 'auto';
  try {
    const saved = localStorage.getItem(STORAGE_THEME);
    if (saved && MODES.some(function (m) { return m.id === saved; })) {
      currentMode = saved;
    }
  } catch (e) {}

  let stationContext = { category: 'romania', tags: '', name: '' };

  const weatherState = {
    city: 'Bucharest',
    lat: 44.4268,
    lon: 26.1025,
    temp: null,
    code: 0,
    isDay: 1,
    condition: 'Clear',
    lastFetch: 0
  };

  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  function rand(seed) {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  // Deterministic particles
  const stars = Array.from({ length: 75 }, function (_, i) {
    return {
      x: Math.floor(rand(i + 1) * W),
      y: Math.floor(rand(i + 101) * H),
      layer: i % 3, // 0=far, 1=mid, 2=near
      p: rand(i + 201) * Math.PI * 2,
      col: i % 9 === 0 ? '#93c5fd' : (i % 11 === 0 ? '#fde68a' : (i % 7 === 0 ? '#d8b4fe' : '#f8fafc'))
    };
  });

  const asteroids = Array.from({ length: 10 }, function (_, i) {
    return {
      x: rand(i + 301) * W,
      y: 175 + rand(i + 331) * 52,
      sp: 0.25 + rand(i + 361) * 0.45,
      size: 3 + (i % 4)
    };
  });

  const drops = Array.from({ length: 72 }, function (_, i) {
    return {
      x: rand(i + 11) * W,
      y: rand(i + 51) * H,
      sp: 2.8 + rand(i + 91) * 3.8
    };
  });

  // --- Weather Fetcher (Open-Meteo, free & no API key) ---
  function decodeWeatherCode(code, isDay) {
    if (code === 0 || code === 1) return isDay ? 'Clear' : 'Clear Night';
    if (code === 2 || code === 3) return 'Cloudy';
    if (code === 45 || code === 48) return 'Fog';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'Snow';
    if (code >= 95) return 'Storm';
    return 'Cloudy';
  }

  async function refreshWeather(force) {
    const now = Date.now();
    if (!force && now - weatherState.lastFetch < 15 * 60 * 1000) return;
    weatherState.lastFetch = now;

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
        weatherState.lat = geo.lat;
        weatherState.lon = geo.lon;
        weatherState.city = geo.city;
      }

      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + weatherState.lat +
        '&longitude=' + weatherState.lon + '&current=temperature_2m,weather_code,is_day&timezone=auto';
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.current) {
        weatherState.temp = Math.round(data.current.temperature_2m);
        weatherState.code = data.current.weather_code;
        weatherState.isDay = data.current.is_day;
        weatherState.condition = decodeWeatherCode(weatherState.code, weatherState.isDay);
        notifyListeners();
      }
    } catch (e) {}
  }

  // --- Auto Style Matcher among the 3 signature themes ---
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
  // 1. DEEP SPACE (240p high-detail + ringed planet, moons, ship, station, comets)
  // =========================================================================
  function drawSpace(t) {
    px(0, 0, W, H, '#070617');

    // Distant spiral galaxy (top-center-right)
    const gx = 210, gy = 48;
    px(gx - 12, gy - 2, 24, 4, '#2e1a5e');
    px(gx - 6, gy - 5, 12, 10, '#4c268a');
    px(gx - 2, gy - 2, 4, 4, '#ddd6fe');
    px(gx + 10, gy + 3, 6, 2, '#6d28d9');
    px(gx - 16, gy - 4, 6, 2, '#6d28d9');

    // Drifting multi-color nebula clouds
    for (let i = 0; i < 16; i++) {
      const nx = ((i * 34 + t * 0.14) % (W + 80)) - 40;
      const ny = 60 + Math.sin(i * 0.9) * 45;
      px(nx, ny, 44, 18, i % 3 === 0 ? '#1e164a' : (i % 3 === 1 ? '#361854' : '#112a46'));
      px(nx + 8, ny + 4, 26, 8, i % 2 === 0 ? '#4c1d95' : '#1e3a5f');
    }

    // 3-layer parallax starfield
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const speed = s.layer === 0 ? 0.08 : (s.layer === 1 ? 0.22 : 0.45);
      const sx = (s.x - t * speed + W * 20) % W;
      const twinkle = Math.sin(t * 0.14 + s.p) > -0.3;
      if (twinkle) {
        const sz = s.layer === 2 ? 2 : 1;
        px(sx, s.y, sz, sz, s.col);
      }
    }

    // Orbiting Moon 1 (behind planet when sin < 0)
    const m1Angle = t * 0.035;
    const m1x = 328 + Math.cos(m1Angle) * 62;
    const m1y = 104 + Math.sin(m1Angle) * 14;
    if (Math.sin(m1Angle) < 0) {
      px(m1x - 4, m1y - 4, 8, 8, '#94a3b8');
      px(m1x - 3, m1y - 3, 4, 4, '#e2e8f0');
    }

    // Large Ringed Gas Giant (right side)
    const px0 = 328, py0 = 104, r = 34;
    // Back half of rings
    for (let i = -58; i <= 58; i++) {
      const rx = px0 + i;
      const ry = py0 + Math.floor(i * 0.24);
      if (Math.sin(i * 0.1) > -0.8) {
        px(rx, ry - 2, 2, 2, '#a78bfa');
        px(rx, ry, 2, 2, '#ddd6fe');
      }
    }
    // Planet sphere with atmospheric storm bands + crescent shading
    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      let bandCol = '#6d28d9';
      if (y < -18) bandCol = '#a78bfa';
      else if (y < -8) bandCol = '#7c3aed';
      else if (y < 2) bandCol = '#5b21b6';
      else if (y < 14) bandCol = '#7e22ce';
      else bandCol = '#4c1d95';

      px(px0 - hw, py0 + y, hw * 2, 1, bandCol);
      // Right-bottom shadow crescent
      const shadowW = Math.max(2, Math.floor(hw * 0.65));
      px(px0 + hw - shadowW, py0 + y, shadowW, 1, '#26124d');
    }
    // Storm eye spot
    px(px0 - 12, py0 + 6, 8, 4, '#f472b6');

    // Front half of rings (passes over planet)
    for (let i = -58; i <= 58; i++) {
      const rx = px0 + i;
      const ry = py0 + Math.floor(i * 0.24);
      if (Math.abs(i) > 22 || i > -22) {
        if (i * 0.24 >= -2 || Math.abs(i) > r) {
          px(rx, ry + 4, 2, 2, '#ede9fe');
          px(rx, ry + 6, 2, 1, '#c4b5fd');
        }
      }
    }

    // Orbiting Moon 1 (in front) & Moon 2 (warm amber moon)
    if (Math.sin(m1Angle) >= 0) {
      px(m1x - 4, m1y - 4, 8, 8, '#cbd5e1');
      px(m1x - 3, m1y - 3, 5, 5, '#f8fafc');
    }
    const m2Angle = -t * 0.05 + 2.1;
    const m2x = 328 + Math.cos(m2Angle) * 48;
    const m2y = 104 + Math.sin(m2Angle) * 20;
    if (Math.sin(m2Angle) >= 0 || Math.abs(m2x - px0) > r) {
      px(m2x - 3, m2y - 3, 6, 6, '#f59e0b');
      px(m2x - 2, m2y - 2, 3, 3, '#fef08a');
    }

    // Dynamic Event 1: Drifting Space Station with blinking beacon
    const stX = (t * 0.35) % (W + 80) - 40;
    const stY = 44 + Math.sin(t * 0.04) * 4;
    px(stX, stY, 18, 4, '#64748b');
    px(stX + 6, stY - 5, 6, 14, '#94a3b8');
    px(stX + 2, stY - 7, 3, 18, '#38bdf8'); // solar wing
    px(stX + 13, stY - 7, 3, 18, '#38bdf8');
    if (t % 14 < 6) px(stX + 8, stY - 7, 2, 2, '#f43f5e'); // blinking red beacon

    // Dynamic Event 2: Pixel Cruiser Spaceship flying across with plasma trail
    const shipCycle = t % 220;
    if (shipCycle < 140) {
      const shX = -30 + shipCycle * 3.6;
      const shY = 148 + Math.sin(shipCycle * 0.1) * 5;
      // Thruster flame
      px(shX - 10, shY + 2, 10, 2, t % 2 ? '#38bdf8' : '#22d3ee');
      px(shX - 16, shY + 2, 6, 1, '#a5f3fc');
      // Hull
      px(shX, shY, 14, 5, '#e2e8f0');
      px(shX + 4, shY - 2, 6, 2, '#38bdf8'); // cockpit
      px(shX + 14, shY + 2, 4, 2, '#cbd5e1'); // nose
    }

    // Dynamic Event 3: Shooting Comet
    const cometCycle = (t + 75) % 160;
    if (cometCycle < 70) {
      const cx = W - cometCycle * 7;
      const cy = 22 + cometCycle * 1.4;
      px(cx, cy, 4, 3, '#ffffff');
      px(cx + 4, cy - 1, 8, 2, '#93c5fd');
      px(cx + 12, cy - 2, 10, 1, '#6d28d9');
    }

    // Foreground tumbling asteroid belt
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      a.x = (a.x - a.sp + W) % W;
      px(a.x, a.y, a.size, a.size, '#334155');
      px(a.x, a.y, Math.max(1, a.size - 1), Math.max(1, a.size - 1), '#475569');
    }
  }

  // =========================================================================
  // 2. SYNTHWAVE (240p high-detail + retro sun, mountains, palms, DeLorean, EQ)
  // =========================================================================
  function drawSynth(t) {
    // Rich sunset sky bands
    [[0, 38, '#13052b'], [38, 72, '#2d0a4e'], [72, 106, '#5c1163'], [106, 134, '#9d1757'], [134, 152, '#db2777']].forEach(function (b) {
      px(0, b[0], W, b[1] - b[0], b[2]);
    });

    // Twinkling stars in upper sky
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (s.y < 85 && Math.sin(t * 0.1 + s.p) > 0) px(s.x, s.y, 1, 1, '#fbcfe8');
    }

    // Shooting star across upper purple sky
    const ss = t % 130;
    if (ss < 45) {
      px(40 + ss * 6, 18 + ss * 0.7, 3, 2, '#fef08a');
      px(32 + ss * 6, 17 + ss * 0.7, 8, 1, '#f472b6');
    }

    // Large glowing segmented retro sun
    const cx = 310, cy = 104, r = 46;
    for (let y = -r; y <= r; y++) {
      if (y > 6 && (y % 6 === 0 || y % 6 === 1)) continue;
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      const col = y < -16 ? '#fef08a' : (y < 2 ? '#fb923c' : (y < 20 ? '#f43f5e' : '#db2777'));
      px(cx - hw, cy + y, hw * 2, 1, col);
    }

    // Far & Near neon-rimmed mountains
    for (let x = 0; x < W; x++) {
      const mFar = 142 - Math.floor(Math.abs(Math.sin(x * 0.022)) * 28 + Math.cos(x * 0.05) * 8);
      px(x, mFar, 1, 152 - mFar, '#240b47');
      if (x % 2 === 0) px(x, mFar, 1, 1, '#c084fc');

      const mNear = 148 - Math.floor(Math.abs(Math.sin(x * 0.038 + 1.2)) * 18);
      px(x, mNear, 1, 152 - mNear, '#120526');
      px(x, mNear, 1, 1, '#22d3ee');
    }

    // Music-reactive pixel horizon equalizer bars (subtle when paused, lively when playing)
    const playing = Boolean(window.__radioIsPlaying);
    for (let i = 0; i < 24; i++) {
      const bx = 216 + i * 8;
      const h = playing
        ? 4 + Math.floor((Math.sin(t * 0.45 + i * 0.8) + 1) * 9)
        : 2;
      px(bx, 152 - h, 5, h, i % 2 === 0 ? '#22d3ee' : '#f472b6');
    }

    // Infinite scrolling 3D perspective neon grid
    px(0, 152, W, 88, '#0b031a');
    px(0, 152, W, 2, '#f472b6');
    for (let i = 0; i < 10; i++) {
      const p = ((i + (t * 0.1) % 1) / 10);
      const gy = 152 + Math.floor(Math.pow(p, 1.85) * 88);
      px(0, gy, W, 1, '#ec4899');
    }
    for (let i = -10; i <= 10; i++) {
      const x1 = 310 + i * 10;
      const x2 = 310 + i * 44;
      for (let step = 0; step < 44; step++) {
        const p = step / 44;
        px(x1 + (x2 - x1) * p, 152 + p * 88, 1, 2, '#a855f7');
      }
    }

    // Swaying Palm Tree silhouettes (right edge)
    const sway = Math.floor(Math.sin(t * 0.07) * 2);
    px(392, 102, 5, 58, '#090314');
    px(390, 128, 5, 32, '#090314');
    // Fronds
    px(372 + sway, 98, 22, 3, '#090314');
    px(394 + sway, 98, 24, 3, '#090314');
    px(376 + sway, 92, 18, 3, '#090314');
    px(394 + sway, 92, 20, 3, '#090314');
    px(382 + sway, 104, 14, 3, '#090314');

    // Dynamic Event: Retro DeLorean cruising along the grid
    const carX = 278 + Math.sin(t * 0.05) * 26;
    const carY = 186 + Math.sin(t * 0.25) * 1;
    px(carX, carY, 44, 10, '#1e1b4b'); // body
    px(carX + 6, carY - 6, 32, 6, '#312e81'); // cabin
    px(carX + 9, carY - 4, 26, 3, '#22d3ee'); // rear window tint
    px(carX + 2, carY + 3, 10, 3, '#f43f5e'); // left tail-light
    px(carX + 32, carY + 3, 10, 3, '#f43f5e'); // right tail-light
    px(carX + 14, carY + 4, 16, 2, '#e2e8f0'); // plate
    px(carX + 2, carY + 11, 40, 2, '#22d3ee'); // neon underglow
  }

  // =========================================================================
  // 3. COZY CABIN (240p high-detail + snowy forest window, candles, sleeping cat, fire)
  // =========================================================================
  function drawFireplace(t) {
    // Warm wooden log wall
    px(0, 0, W, H, '#24150f');
    for (let y = 0; y < H; y += 16) {
      px(0, y, W, 2, '#382218');
      px(0, y + 14, W, 1, '#170d09');
    }
    // Wooden floor planks
    px(0, 198, W, 42, '#2e1b12');
    for (let x = 0; x < W; x += 36) px(x, 198, 2, 42, '#1c100a');

    // Large Frosted Window (mid-right) looking out at snowy pine forest
    const wx = 196, wy = 24, ww = 88, wh = 76;
    px(wx - 4, wy - 4, ww + 8, wh + 8, '#523222');
    px(wx, wy, ww, wh, '#0c1633'); // night sky outside
    // Crescent moon & stars outside window
    px(wx + 66, wy + 10, 10, 10, '#fef08a');
    px(wx + 70, wy + 10, 6, 8, '#0c1633');
    px(wx + 14, wy + 12, 1, 1, '#f8fafc');
    px(wx + 38, wy + 18, 1, 1, '#f8fafc');
    // Snowy hills & pines outside
    px(wx, wy + 52, ww, 24, '#cbd5e1');
    for (let tx = wx + 8; tx < wx + ww - 8; tx += 18) {
      px(tx + 4, wy + 36, 4, 16, '#14532d');
      px(tx, wy + 44, 12, 8, '#166534');
      px(tx + 2, wy + 38, 8, 4, '#f8fafc'); // snow cap
    }
    // Falling snow outside window
    for (let i = 0; i < 24; i++) {
      const sx = wx + ((drops[i].x + t * 0.4) % (ww - 2));
      const sy = wy + ((drops[i].y + t * 0.9) % (wh - 2));
      px(sx, sy, 2, 2, '#f8fafc');
    }
    // Window crossbars
    px(wx + ww / 2 - 1, wy, 3, wh, '#523222');
    px(wx, wy + wh / 2 - 1, ww, 3, '#523222');

    // Stone Hearth & Mantelpiece (right)
    const fx = 302, fy = 108;
    px(fx, fy, 106, 94, '#443838');
    // Brick texture
    for (let by = fy + 4; by < 198; by += 10) {
      px(fx + 4 + ((by % 20) ? 8 : 0), by, 14, 5, '#5c4d4d');
      px(fx + 52, by + 2, 16, 5, '#5c4d4d');
      px(fx + 82, by, 16, 5, '#5c4d4d');
    }
    // Wooden mantel shelf
    px(fx - 6, fy - 6, 118, 8, '#6b3e26');

    // Mantel decorations: 2 flickering candles + steaming mug + small plant
    const cFlicker = t % 6 < 3 ? '#fef08a' : '#fb923c';
    px(fx + 10, fy - 18, 5, 12, '#fef3c7');
    px(fx + 11, fy - 22, 3, 4, cFlicker);
    px(fx + 22, fy - 15, 5, 9, '#fef3c7');
    px(fx + 23, fy - 19, 3, 4, cFlicker);
    // Steaming mug on mantel
    px(fx + 52, fy - 14, 8, 8, '#e11d48');
    px(fx + 54, fy - 18 - (t % 8), 2, 2, '#e2e8f0');
    // Potted plant on mantel
    px(fx + 82, fy - 13, 10, 7, '#b45309');
    px(fx + 80, fy - 20, 14, 7, '#22c55e');

    // Firebox opening + glowing logs
    px(fx + 18, fy + 22, 70, 68, '#140a0a');
    px(fx + 24, fy + 80, 58, 8, '#451a03'); // logs
    px(fx + 28, fy + 76, 48, 6, '#7c2d12');

    // Multi-color animated flames
    for (let i = 0; i < 11; i++) {
      const flx = fx + 24 + i * 5;
      const fh = 16 + Math.floor(Math.sin(t * 0.45 + i * 1.5) * 10 + Math.cos(t * 0.3 + i) * 6);
      px(flx, fy + 84 - fh, 4, fh, '#ea580c');
      px(flx + 1, fy + 84 - Math.floor(fh * 0.72), 2, Math.floor(fh * 0.72), '#facc15');
      if (i > 2 && i < 8) px(flx + 1, fy + 84 - Math.floor(fh * 0.35), 2, Math.floor(fh * 0.35), '#fef9c3');
    }
    // Rising sparks/embers
    for (let i = 0; i < 8; i++) {
      const ey = fy + 66 - ((t * 2 + i * 9) % 42);
      const ex = fx + 30 + i * 6 + Math.sin(t * 0.2 + i) * 4;
      px(ex, ey, 2, 2, '#fde047');
    }

    // Warm rug & sleeping pixel cat in front of hearth
    px(222, 206, 96, 18, '#7f1d1d');
    px(226, 209, 88, 12, '#991b1b');
    // Sleeping cat (breathing + occasional tail twitch)
    const breathe = (t % 20 < 10) ? 0 : 1;
    px(254, 204 - breathe, 18, 9 + breathe, '#fb923c'); // body
    px(248, 205, 8, 8, '#fdba74'); // head
    px(248, 202, 2, 3, '#fb923c'); // ear 1
    px(253, 202, 2, 3, '#fb923c'); // ear 2
    const tailY = (t % 36 < 6) ? 202 : 206;
    px(272, tailY, 8, 3, '#ea580c'); // tail
  }

  // =========================================================================
  // 4. AVS / MILKDROP (240p feedback tunnel + oscilloscope + spectrum histogram)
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

  // Helper: organic multi-harmonic pseudo-beat spectrum (no raw repetitive sine wave)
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
      // Smooth attack / decay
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

  // 4A. AVS: Tunnel (centered, fine points + concentric circle instead of big squares)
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

    // Centered Superscope / Lissajous oscilloscope (2px fine dots)
    const hue = (t * 4) % 360;
    const cx = W * 0.5;
    const cy = H * 0.45;
    const points = 64;
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const rad = (28 + 22 * energy) + Math.sin(a * 4 + t * 0.16) * (14 * energy);
      const x = cx + Math.cos(a + t * 0.04) * rad * 1.25;
      const y = cy + Math.sin(a * 3 - t * 0.05) * (rad * 0.78);
      actx.fillStyle = 'hsl(' + ((hue + i * 5) % 360) + ', 95%, 64%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }

    // Full-width 42-band organic spectrum bars
    const startX = 24;
    const barW = 7;
    for (let b = 0; b < 42; b++) {
      const val = Math.floor(eqVals[b]);
      const bx = startX + b * 9;
      const col = b % 3 === 0 ? '#22d3ee' : (b % 3 === 1 ? '#f472b6' : '#facc15');
      actx.fillStyle = col;
      actx.fillRect(bx, H - 10 - val, barW, val);
      actx.fillStyle = '#ffffff';
      actx.fillRect(bx, H - 12 - Math.floor(eqPeaks[b]), barW, 1);
    }

    ctx.drawImage(avsBuf, 0, 0);
  }

  // 4B. AVS: Plasma (classic demoscene interference waves)
  function drawAvsPlasma(t) {
    const playing = Boolean(window.__radioIsPlaying);
    const speed = playing ? 0.08 : 0.03;
    const step = 6; // 6x6 crisp pixel blocks -> super fast (~2800 rects/frame)
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const v1 = Math.sin(x * 0.035 + t * speed);
        const v2 = Math.cos(y * 0.045 - t * speed * 1.2);
        const v3 = Math.sin((x + y) * 0.025 + t * speed * 0.7);
        const v = (v1 + v2 + v3) / 3; // -1 .. 1
        const hue = Math.floor(((v + 1) * 180 + t * 2) % 360);
        const lit = 24 + Math.floor((v + 1) * 18);
        ctx.fillStyle = 'hsl(' + hue + ', 85%, ' + lit + '%)';
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  // 4C. AVS: Galaxy Vortex (rotating spiral particles with feedback trail)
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

    const arms = 5;
    const hueBase = (t * 3) % 360;
    for (let i = 0; i < 45; i++) {
      const arm = i % arms;
      const dist = ((i * 3.8 + t * (playing ? 1.8 : 0.7)) % 130);
      const angle = (arm * (Math.PI * 2 / arms)) + dist * 0.055 - t * 0.04;
      const x = W / 2 + Math.cos(angle) * dist * 1.45;
      const y = H / 2 + Math.sin(angle) * dist * 0.85;
      actx.fillStyle = 'hsl(' + ((hueBase + dist * 2) % 360) + ', 95%, 65%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }
    ctx.drawImage(avsBuf, 0, 0);
  }

  // 4D. AVS: Neon Matrix (digital rain + centered oscilloscope wave)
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

    // Centered bright cyan oscilloscope wave
    const amp = playing ? 28 : 8;
    for (let x = 0; x < W; x += 3) {
      const wy = H / 2 + Math.sin(x * 0.04 + t * 0.25) * amp * Math.cos(x * 0.015 - t * 0.1);
      px(x, wy, 3, 3, '#22d3ee');
    }
  }

  // 4E. AVS: Ripples (expanding concentric neon rings + floating orbs)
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

  // 4F. AVS: Warp Speed (3D starfield flying toward viewer)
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

  // =========================================================================
  // 5. WEATHER LIVE (240p dynamic real-time weather outside)
  // =========================================================================
  function drawWeather(t) {
    const cond = weatherState.condition;
    const isDay = weatherState.isDay === 1;
    const isRain = cond === 'Rain' || cond === 'Storm';
    const isSnow = cond === 'Snow';
    const isCloudy = cond === 'Cloudy' || cond === 'Fog' || isRain || isSnow;

    if (cond === 'Storm') {
      [[0, 70, '#0b1021'], [70, 150, '#16203a'], [150, 240, '#1e293b']].forEach(function (b) { px(0, b[0], W, b[1] - b[0], b[2]); });
    } else if (isDay) {
      const sky = isCloudy
        ? [[0, 60, '#334155'], [60, 130, '#475569'], [130, 240, '#64748b']]
        : [[0, 60, '#1d4ed8'], [60, 130, '#3b82f6'], [130, 240, '#60a5fa']];
      sky.forEach(function (b) { px(0, b[0], W, b[1] - b[0], b[2]); });
    } else {
      [[0, 60, '#070a1c'], [60, 130, '#111836'], [130, 240, '#1e294f']].forEach(function (b) { px(0, b[0], W, b[1] - b[0], b[2]); });
    }

    if (cond === 'Storm' && (t % 47 === 0 || t % 47 === 2)) {
      px(0, 0, W, 170, 'rgba(226, 232, 240, 0.35)');
      px(316, 16, 4, 38, '#fef08a');
      px(310, 54, 8, 4, '#fef08a');
      px(310, 58, 4, 36, '#fef08a');
    }

    if (!isDay && !isRain && !isSnow) {
      stars.forEach(function (s) { if (s.y < 140 && Math.sin(t * 0.1 + s.p) > 0.15) px(s.x, s.y, 1, 1, '#f8fafc'); });
    }
    if (!isRain && !isSnow && cond !== 'Fog') {
      if (isDay) {
        px(330, 28, 26, 26, '#fde047');
        px(335, 33, 16, 16, '#fef08a');
      } else {
        px(336, 28, 22, 22, '#e2e8f0');
        px(344, 28, 14, 16, '#0b1026');
      }
    }

    const cloudCount = isCloudy ? 6 : 3;
    const cloudCol = isRain || cond === 'Storm' ? '#334155' : (isDay ? '#e2e8f0' : '#475569');
    for (let i = 0; i < cloudCount; i++) {
      const cx = ((i * 92 + t * (0.25 + i * 0.05)) % (W + 100)) - 80;
      const cy = 22 + (i % 3) * 24;
      px(cx + 10, cy, 48, 8, cloudCol);
      px(cx, cy + 7, 68, 10, cloudCol);
    }

    const hillCol = isSnow ? '#cbd5e1' : (isDay ? '#166534' : '#0f241d');
    const groundCol = isSnow ? '#94a3b8' : (isDay ? '#14532d' : '#0b1814');
    for (let x = 0; x < W; x++) {
      const hy = 172 - Math.floor(Math.sin(x * 0.02) * 14);
      px(x, hy, 1, H - hy, hillCol);
    }
    px(0, 194, W, 46, groundCol);

    // Cozy house on right
    px(300, 152, 56, 42, isDay ? '#7c2d12' : '#451a03');
    for (let r = 0; r < 18; r++) {
      const rw = 64 - r * 3;
      px(296 + (64 - rw) / 2, 152 - r, rw, 1, isSnow ? '#f8fafc' : '#991b1b');
    }
    const winCol = (!isDay || isRain || isSnow) ? '#fde047' : '#38bdf8';
    px(312, 165, 10, 11, winCol);
    px(334, 165, 10, 11, winCol);
    px(340, 130 - (t % 20), 4, 4, 'rgba(226,232,240,0.45)');

    if (isRain) {
      drops.forEach(function (d) {
        d.y = (d.y + d.sp * 1.9) % H;
        d.x = (d.x - 1.2 + W) % W;
        px(d.x, d.y, 1, 6, '#7dd3fc');
      });
    } else if (isSnow) {
      drops.forEach(function (d, idx) {
        d.y = (d.y + d.sp * 0.5) % H;
        const sx = (d.x + Math.sin(t * 0.08 + idx) * 5 + W) % W;
        px(sx, d.y, 2, 2, '#f8fafc');
      });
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
    avs_warp: drawAvsWarp,
    weather: drawWeather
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
    if (currentMode === 'weather') {
      const tempStr = weatherState.temp !== null ? (weatherState.temp + '°C') : '...';
      detail = tempStr + ' • ' + weatherState.condition + ' • ' + weatherState.city;
    }
    return { mode: currentMode, activeKey: activeKey, label: label, detail: detail, weather: weatherState };
  }

  function setMode(modeId) {
    if (!MODES.some(function (m) { return m.id === modeId; })) return;
    currentMode = modeId;
    try { localStorage.setItem(STORAGE_THEME, currentMode); } catch (e) {}
    if (currentMode === 'weather') refreshWeather(false);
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

  refreshWeather(true);
  setInterval(function () { refreshWeather(false); }, 15 * 60 * 1000);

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
