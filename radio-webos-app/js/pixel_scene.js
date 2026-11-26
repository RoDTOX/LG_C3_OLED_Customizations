(function () {
  const W = 320;
  const H = 180;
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
    { id: 'weather', label: 'Weather Live' },
    { id: 'rooftop', label: 'Lofi Rooftop' },
    { id: 'cyber', label: 'Cyber Rain' },
    { id: 'synth', label: 'Synthwave' },
    { id: 'fireplace', label: 'Cozy Cabin' },
    { id: 'space', label: 'Deep Space' },
    { id: 'lighthouse', label: 'Ocean Beacon' },
    { id: 'sakura', label: 'Sakura Shrine' },
    { id: 'castle', label: 'Dusk Castle' }
  ];

  const THEME_LABELS = {
    rooftop: 'Lofi Rooftop',
    cyber: 'Cyber Rain',
    synth: 'Synthwave',
    fireplace: 'Cozy Cabin',
    space: 'Deep Space',
    lighthouse: 'Ocean Beacon',
    sakura: 'Sakura Shrine',
    castle: 'Dusk Castle'
  };

  let currentMode = 'auto';
  try {
    const saved = localStorage.getItem(STORAGE_THEME);
    if (saved && MODES.some(m => m.id === saved)) currentMode = saved;
  } catch (e) {}

  let stationContext = { category: 'romania', tags: '', name: '' };

  // Live weather state (Open-Meteo, free & no API key)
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

  const stars = Array.from({ length: 36 }, (_, i) => ({
    x: Math.floor(rand(i + 1) * W),
    y: Math.floor(rand(i + 41) * 95),
    p: rand(i + 81) * Math.PI * 2
  }));

  const drops = Array.from({ length: 56 }, (_, i) => ({
    x: rand(i + 11) * W,
    y: rand(i + 51) * H,
    sp: 2.5 + rand(i + 91) * 3.5
  }));

  const petals = Array.from({ length: 30 }, (_, i) => ({
    x: rand(i + 19) * W,
    y: rand(i + 59) * H,
    sp: 0.65 + rand(i + 99) * 0.9,
    p: rand(i + 139) * Math.PI * 2
  }));

  // --- Weather Fetcher ---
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

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${weatherState.lat}&longitude=${weatherState.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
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

  // --- Auto Style Matcher ---
  function resolveAutoTheme() {
    const text = `${stationContext.category || ''} ${stationContext.tags || ''} ${stationContext.name || ''}`.toLowerCase();
    if (/(house|trance|techno|edm|electro|club|defcon|beat blender|dance)/.test(text)) return 'cyber';
    if (/(pop|top 40|hits|80s|synth|disco|virgin|kiss|zu)/.test(text)) return 'synth';
    if (/(jazz|lounge|soul|blues|swing|bossa|acoustic)/.test(text)) return 'fireplace';
    if (/(sleep|drone|space|deep space|meditation|relax)/.test(text)) return 'space';
    if (/(ambient|lush|secret agent|ocean|sea|island)/.test(text)) return 'lighthouse';
    if (/(rock|metal|indie|alternative|guitar|classic rock)/.test(text)) return 'castle';
    if (/(chill|lofi|downtempo|groove|fluid|japanese|anime)/.test(text)) return 'sakura';
    return 'rooftop';
  }

  // --- 8 Pixel Themes + Dynamic Weather Scene (Vivid OLED-tuned palettes) ---
  function drawRooftop(t) {
    [[0, 32, '#1b1444'], [32, 66, '#362169'], [66, 102, '#622b7a'], [102, 140, '#9e3b76'], [140, 180, '#d16866']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    px(260, 18, 20, 20, '#fef08a');
    px(264, 21, 14, 14, '#fef9c3');
    stars.forEach(s => { if (Math.sin(t * 0.12 + s.p) > 0.1) px(s.x, s.y, 1, 1, '#fff7d6'); });

    for (let i = 0; i < 16; i++) {
      const bx = i * 21;
      const bh = 38 + Math.floor(rand(i + 3) * 52);
      px(bx, 142 - bh, 19, bh + 38, '#1a1536');
      px(bx, 142 - bh, 19, 2, '#3b2e66');
      for (let wy = 148 - bh; wy < 136; wy += 7) {
        for (let wx = bx + 3; wx < bx + 15; wx += 5) {
          if (rand(wx * 7 + wy) > 0.4) {
            px(wx, wy, 3, 4, ((wx + wy + Math.floor(t / 30)) % 9 === 0) ? '#38bdf8' : '#fbbf24');
          }
        }
      }
    }

    px(176, 134, 144, 46, '#140f29');
    px(176, 132, 144, 2, '#534380');
    px(204, 114, 22, 18, '#2d264f');
    px(207, 117, 12, 12, '#120f24');
    const f = t % 4;
    px(212, 117, 2, 12, f < 2 ? '#94a3b8' : '#475569');
    px(207, 122, 12, 2, f >= 2 ? '#94a3b8' : '#475569');

    const glow = (t % 24 < 2) ? '#9f1239' : '#fb7185';
    px(242, 104, 56, 16, '#271236');
    px(244, 106, 52, 12, glow);
    px(248, 110, 44, 4, '#fff1f2');

    const sy = 128 - (t % 12);
    px(234, sy, 2, 2, '#f1f5f9');
    px(233, 128, 6, 4, '#f8fafc');
  }

  function drawCyber(t) {
    [[0, 45, '#111033'], [45, 95, '#1e164d'], [95, 145, '#301b63'], [145, 180, '#13162e']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    for (let i = 0; i < 12; i++) {
      const bx = i * 28;
      const bh = 55 + Math.floor(rand(i + 20) * 75);
      px(bx, 150 - bh, 25, bh + 30, '#171c3b');
      px(bx, 150 - bh, 25, 2, '#334155');
      const nc = i % 2 === 0 ? '#22d3ee' : '#f43f5e';
      if ((i + Math.floor(t / 15)) % 3 !== 0) px(bx + 3, 154 - bh, 19, 3, nc);
      px(bx + 6, 164 - bh, 5, 14, (t % 20 < 10) ? '#38bdf8' : '#a855f7');
      px(bx + 15, 164 - bh, 4, 10, '#fbbf24');
    }

    const tx = ((t * 5) % (W + 120)) - 100;
    px(0, 110, W, 4, '#334155');
    px(tx, 102, 84, 8, '#475569');
    for (let w = 4; w < 80; w += 8) px(tx + w, 104, 5, 3, '#67e8f9');

    px(0, 150, W, 30, '#12172b');
    for (let i = 0; i < 22; i++) {
      const rx = (i * 19 + t) % W;
      px(rx, 154 + (i % 5) * 4, 12, 1, i % 2 ? '#22d3ee' : '#fb7185');
    }

    drops.forEach(d => {
      d.y = (d.y + d.sp * 1.6) % H;
      d.x = (d.x - 1.2 + W) % W;
      px(d.x, d.y, 1, 5, '#a5f3fc');
    });
  }

  function drawSynth(t) {
    [[0, 40, '#120624'], [40, 75, '#2b0b42'], [75, 105, '#591158'], [105, 120, '#9d174d']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    stars.forEach(s => { if (s.y < 75 && Math.sin(t * 0.1 + s.p) > 0) px(s.x, s.y, 1, 1, '#fbcfe8'); });

    const cx = 230, cy = 88, r = 34;
    for (let y = -r; y <= r; y++) {
      if (y > 4 && (y % 5 === 0 || y % 5 === 1)) continue;
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      const col = y < -10 ? '#fde047' : y < 8 ? '#fb923c' : '#f43f5e';
      px(cx - hw, cy + y, hw * 2, 1, col);
    }

    for (let x = 0; x < W; x++) {
      const mh = 114 - Math.floor(Math.abs(Math.sin(x * 0.03)) * 18);
      px(x, mh, 1, 120 - mh, '#1a0933');
    }

    px(0, 120, W, 60, '#0d041c');
    for (let i = 0; i < 8; i++) {
      const gy = 120 + Math.floor(Math.pow(((i + (t * 0.08) % 1) / 8), 1.8) * 60);
      px(0, gy, W, 1, '#ff4ecd');
    }
    for (let i = -8; i <= 8; i++) {
      const x1 = 200 + i * 8, x2 = 200 + i * 34;
      for (let step = 0; step < 30; step++) {
        const p = step / 30;
        px(x1 + (x2 - x1) * p, 120 + p * 60, 1, 2, '#a855f7');
      }
    }
  }

  function drawFireplace(t) {
    px(0, 0, W, H, '#1b110d');
    for (let y = 0; y < H; y += 14) px(0, y, W, 1, '#2b1b14');
    px(176, 22, 68, 56, '#0b132b');
    px(174, 20, 72, 2, '#4a2e20');
    px(174, 78, 72, 3, '#4a2e20');
    px(209, 22, 2, 56, '#4a2e20');
    px(176, 49, 68, 2, '#4a2e20');

    drops.slice(0, 22).forEach(d => {
      const sx = 177 + ((d.x + t * 0.3) % 66);
      const sy = 23 + ((d.y + t * 0.8) % 54);
      px(sx, sy, 1, 1, '#e2e8f0');
    });

    px(214, 96, 86, 84, '#2f2424');
    px(228, 114, 58, 54, '#140c0c');
    for (let i = 0; i < 9; i++) {
      const fx = 234 + i * 5;
      const fh = 14 + Math.floor(Math.sin(t * 0.45 + i * 1.7) * 9 + Math.cos(t * 0.3 + i) * 5);
      px(fx, 166 - fh, 4, fh, '#ea580c');
      px(fx + 1, 166 - Math.floor(fh * 0.7), 2, Math.floor(fh * 0.7), '#facc15');
    }
    for (let i = 0; i < 6; i++) {
      const ey = 152 - ((t * 2 + i * 11) % 34);
      const ex = 240 + i * 6 + Math.sin(t * 0.2 + i) * 3;
      px(ex, ey, 1, 1, '#fde047');
    }
  }

  function drawSpace(t) {
    px(0, 0, W, H, '#05040d');
    for (let i = 0; i < 14; i++) {
      const nx = (i * 26 + t * 0.2) % (W + 40) - 20;
      px(nx, 45 + Math.sin(i) * 18, 36, 18, i % 2 ? '#1e133b' : '#2e1645');
    }
    stars.forEach((s, i) => {
      const sx = (s.x - t * (i % 3 === 0 ? 0.4 : 0.15) + W * 10) % W;
      px(sx, s.y * 1.8, (i % 5 === 0) ? 2 : 1, (i % 5 === 0) ? 2 : 1, i % 4 === 0 ? '#c4b5fd' : '#f8fafc');
    });

    const px0 = 242, py0 = 78, r = 24;
    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      px(px0 - hw, py0 + y, hw * 2, 1, y < -6 ? '#8b5cf6' : y < 6 ? '#6d28d9' : '#4c1d95');
    }
    for (let i = -38; i <= 38; i++) {
      const ry = py0 + Math.floor(i * 0.22);
      if (Math.abs(i) > 16 || i > 0) px(px0 + i, ry, 2, 2, '#ddd6fe');
    }
    const cx = (t * 4) % (W + 180);
    if (cx < W) {
      px(cx, 32 + cx * 0.15, 4, 2, '#fff');
      px(cx - 10, 30 + cx * 0.15, 10, 1, '#a78bfa');
    }
  }

  function drawLighthouse(t) {
    [[0, 45, '#071426'], [45, 85, '#0e2742'], [85, 112, '#19425e']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    stars.forEach(s => { if (s.y < 85 && Math.sin(t * 0.1 + s.p) > 0.2) px(s.x, s.y, 1, 1, '#ccfbf1'); });

    const sweep = Math.sin(t * 0.08);
    if (sweep > -0.2) {
      for (let i = 0; i < 140; i += 3) {
        const bx = 252 - i;
        const by = 58 + i * sweep * 0.22;
        const h = 2 + Math.floor(i * 0.08);
        px(bx, by - h / 2, 3, h, 'rgba(204, 251, 241, 0.22)');
      }
    }

    px(230, 102, 90, 20, '#0b1926');
    px(246, 56, 14, 48, '#e2e8f0');
    px(246, 70, 14, 8, '#ef4444');
    px(246, 86, 14, 8, '#ef4444');
    px(248, 50, 10, 6, '#fef08a');
    px(245, 46, 16, 4, '#334155');

    px(0, 112, W, 68, '#082032');
    for (let y = 116; y < 176; y += 8) {
      for (let x = 0; x < W; x += 18) {
        const wx = (x + ((y % 16 === 0 ? 1 : -1) * t * 0.6) + W * 4) % W;
        px(wx, y + Math.sin(x * 0.1 + t * 0.2) * 1.5, 8, 1, '#5eead4');
      }
    }
  }

  function drawSakura(t) {
    [[0, 45, '#190f26'], [45, 95, '#2e183b'], [95, 138, '#4a224a']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    px(230, 26, 26, 26, '#fce7f3');
    px(210, 68, 72, 5, '#7f1d1d');
    px(216, 78, 60, 4, '#991b1b');
    px(222, 73, 6, 68, '#7f1d1d');
    px(264, 73, 6, 68, '#7f1d1d');
    px(206, 98, 6, 9, (t % 16 < 8) ? '#fde047' : '#facc15');
    px(0, 138, W, 42, '#140c1c');
    petals.forEach(p => {
      p.y = (p.y + p.sp) % H;
      p.x = (p.x - 0.6 + Math.sin(t * 0.08 + p.p) * 0.6 + W) % W;
      px(p.x, p.y, 2, 2, '#fda4af');
    });
  }

  function drawCastle(t) {
    [[0, 30, '#120f2b'], [30, 65, '#241947'], [65, 100, '#462862'], [100, 136, '#75396d']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    stars.forEach(s => { if (s.y < 65 && Math.sin(t * 0.1 + s.p) > 0.2) px(s.x, s.y, 1, 1, '#ffe9b3'); });
    for (let x = 0; x < W; x++) px(x, 108 - Math.sin(x * 0.025) * 14, 1, 80, '#221840');
    px(0, 136, W, 44, '#0c111a');

    px(238, 78, 34, 62, '#3d2c44');
    for (let r = 0; r < 20; r++) {
      const rw = Math.floor((r / 20) * 38) + 2;
      px(255 - rw / 2, 58 + r, rw, 1, r % 2 ? '#b84235' : '#8f2d2c');
    }
    px(247, 88, 4, 7, t % 12 < 2 ? '#ffaa3b' : '#ffd269');
    px(259, 88, 4, 7, '#ffd269');

    const count = window.__radioIsPlaying ? 14 : 6;
    for (let i = 0; i < count; i++) {
      const fx = 175 + i * 11 + Math.sin(t * 0.1 + i) * 5;
      const fy = 125 + Math.cos(t * 0.08 + i) * 8;
      if (Math.sin(t * 0.2 + i) > 0) px(fx, fy, 2, 2, '#ffd269');
    }
  }

  function drawWeather(t) {
    const cond = weatherState.condition;
    const isDay = weatherState.isDay === 1;
    const isRain = cond === 'Rain' || cond === 'Storm';
    const isSnow = cond === 'Snow';
    const isCloudy = cond === 'Cloudy' || cond === 'Fog' || isRain || isSnow;

    // Sky palette by Day/Night & Condition
    if (cond === 'Storm') {
      [[0, 50, '#0a0d1a'], [50, 110, '#141a30'], [110, 180, '#1e293b']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    } else if (isDay) {
      const sky = isCloudy
        ? [[0, 45, '#334155'], [45, 95, '#475569'], [95, 180, '#64748b']]
        : [[0, 45, '#1d4ed8'], [45, 95, '#3b82f6'], [95, 180, '#60a5fa']];
      sky.forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    } else {
      [[0, 45, '#070a1c'], [45, 95, '#111836'], [95, 180, '#1e294f']].forEach(([y0, y1, c]) => px(0, y0, W, y1 - y0, c));
    }

    // Lightning flash on Storm
    if (cond === 'Storm' && (t % 47 === 0 || t % 47 === 2)) {
      px(0, 0, W, 130, 'rgba(226, 232, 240, 0.35)');
      px(238, 12, 3, 28, '#fef08a');
      px(234, 40, 6, 3, '#fef08a');
      px(234, 43, 3, 26, '#fef08a');
    }

    // Sun, Moon & Stars
    if (!isDay && !isRain && !isSnow) {
      stars.forEach(s => { if (Math.sin(t * 0.1 + s.p) > 0.15) px(s.x, s.y, 1, 1, '#f8fafc'); });
    }
    if (!isRain && !isSnow && cond !== 'Fog') {
      if (isDay) {
        px(248, 22, 20, 20, '#fde047');
        px(252, 26, 12, 12, '#fef08a');
      } else {
        px(252, 22, 16, 16, '#e2e8f0');
        px(258, 22, 10, 12, '#0b1026');
      }
    }

    // Drifting clouds
    const cloudCount = isCloudy ? 5 : 2;
    const cloudCol = isRain || cond === 'Storm' ? '#334155' : (isDay ? '#e2e8f0' : '#475569');
    for (let i = 0; i < cloudCount; i++) {
      const cx = ((i * 75 + t * (0.2 + i * 0.05)) % (W + 80)) - 60;
      const cy = 18 + (i % 3) * 18;
      px(cx + 8, cy, 38, 6, cloudCol);
      px(cx, cy + 5, 54, 8, cloudCol);
    }

    // Rolling hills & cozy pixel house
    const hillCol = isSnow ? '#cbd5e1' : (isDay ? '#166534' : '#0f241d');
    const groundCol = isSnow ? '#94a3b8' : (isDay ? '#14532d' : '#0b1814');
    for (let x = 0; x < W; x++) {
      const hy = 128 - Math.floor(Math.sin(x * 0.025) * 10);
      px(x, hy, 1, H - hy, hillCol);
    }
    px(0, 146, W, 34, groundCol);

    // Pixel House on right
    px(226, 114, 42, 32, isDay ? '#7c2d12' : '#3f2018');
    for (let r = 0; r < 14; r++) {
      const rw = 48 - r * 3;
      px(223 + (48 - rw) / 2, 114 - r, rw, 1, isSnow ? '#f8fafc' : '#991b1b');
    }
    // Warm windows at night/rain/snow
    const winCol = (!isDay || isRain || isSnow) ? '#fde047' : '#38bdf8';
    px(234, 124, 7, 8, winCol);
    px(251, 124, 7, 8, winCol);
    // Chimney smoke
    const smY = 98 - (t % 16);
    px(256, smY, 3, 3, 'rgba(226,232,240,0.45)');

    // Rain or Snow particles
    if (isRain) {
      drops.forEach(d => {
        d.y = (d.y + d.sp * 1.8) % H;
        d.x = (d.x - 1 + W) % W;
        px(d.x, d.y, 1, 5, '#7dd3fc');
      });
    } else if (isSnow) {
      drops.forEach((d, idx) => {
        d.y = (d.y + d.sp * 0.45) % H;
        const sx = (d.x + Math.sin(t * 0.08 + idx) * 4 + W) % W;
        px(sx, d.y, 2, 2, '#f8fafc');
      });
    }
  }

  const DRAWERS = {
    rooftop: drawRooftop,
    cyber: drawCyber,
    synth: drawSynth,
    fireplace: drawFireplace,
    space: drawSpace,
    lighthouse: drawLighthouse,
    sakura: drawSakura,
    castle: drawCastle,
    weather: drawWeather
  };

  const listeners = [];
  function notifyListeners() {
    const info = getState();
    listeners.forEach(fn => { try { fn(info); } catch (e) {} });
  }

  function getActiveKey() {
    if (currentMode === 'auto') return resolveAutoTheme();
    return currentMode;
  }

  function getState() {
    const activeKey = getActiveKey();
    const foundMode = MODES.find(m => m.id === currentMode);
    const label = foundMode ? foundMode.label : 'Auto';
    let detail = THEME_LABELS[activeKey] || activeKey;
    if (currentMode === 'weather') {
      const tempStr = weatherState.temp !== null ? `${weatherState.temp}°C` : '...';
      detail = `${tempStr} • ${weatherState.condition} • ${weatherState.city}`;
    }
    return { mode: currentMode, activeKey, label, detail, weather: weatherState };
  }

  function setMode(modeId) {
    if (!MODES.some(m => m.id === modeId)) return;
    currentMode = modeId;
    try { localStorage.setItem(STORAGE_THEME, currentMode); } catch (e) {}
    if (currentMode === 'weather') refreshWeather(false);
    notifyListeners();
  }

  function cycleMode() {
    const idx = MODES.findIndex(m => m.id === currentMode);
    const next = MODES[(idx + 1) % MODES.length];
    setMode(next.id);
    return getState();
  }

  function setStationContext(ctxObj) {
    stationContext = Object.assign({}, stationContext, ctxObj || {});
    if (currentMode === 'auto') notifyListeners();
  }

  window.PixelScene = {
    MODES,
    setMode,
    cycleMode,
    setStationContext,
    getState,
    onChange(fn) { listeners.push(fn); }
  };

  // Fetch weather in background so it's ready immediately when selected
  refreshWeather(true);
  setInterval(() => refreshWeather(false), 15 * 60 * 1000);

  let tick = 0;
  let lastFrame = 0;
  const FRAME_INTERVAL = 1000 / 12;

  function render(now) {
    requestAnimationFrame(render);
    if (now - lastFrame < FRAME_INTERVAL) return;
    lastFrame = now;
    tick++;
    const key = getActiveKey();
    const drawer = DRAWERS[key] || drawRooftop;
    drawer(tick);
  }

  requestAnimationFrame(render);
})();
