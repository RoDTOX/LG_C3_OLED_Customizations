(function () {
  // Native 1280x720 OLED canvas; AVS visualizers run on lightweight offscreen buffers for LG webOS TV speed
  var W = 1280;
  var H = 720;
  var AW = 426;
  var AH = 240;
  var STORAGE_THEME = 'radio_theme_v1';
  var STORAGE_GEO = 'radio_geo_v1';

  var canvas = document.getElementById('pixel-bg');
  if (!canvas) return;
  canvas.width = W;
  canvas.height = H;
  var ctx = canvas.getContext('2d', { alpha: false });

  var MODES = [
    { id: 'auto', label: 'Auto' },
    { id: 'synth', label: 'Synthwave' },
    { id: 'fireplace', label: 'Cozy Cabin' },
    { id: 'aurora', label: 'Aurora OLED' },
    { id: 'tokyo_rain', label: 'Tokyo Rain' },
    { id: 'space', label: 'Deep Space' },
    { id: 'avs', label: 'AVS: Tunnel' },
    { id: 'avs_plasma', label: 'AVS: Plasma' },
    { id: 'avs_spiral', label: 'AVS: Vortex' },
    { id: 'avs_matrix', label: 'AVS: Matrix' },
    { id: 'avs_rings', label: 'AVS: Ripples' },
    { id: 'avs_warp', label: 'AVS: Warp' }
  ];

  var THEME_LABELS = {
    synth: 'Synthwave',
    fireplace: 'Cozy Cabin',
    aurora: 'Aurora OLED',
    tokyo_rain: 'Tokyo Rain',
    space: 'Deep Space',
    avs: 'AVS: Tunnel',
    avs_plasma: 'AVS: Plasma',
    avs_spiral: 'AVS: Vortex',
    avs_matrix: 'AVS: Matrix',
    avs_rings: 'AVS: Ripples',
    avs_warp: 'AVS: Warp'
  };

  var currentMode = 'auto';
  try {
    var saved = localStorage.getItem(STORAGE_THEME);
    if (saved && MODES.some(function (m) { return m.id === saved; })) {
      currentMode = saved;
    }
  } catch (e) {}

  var stationContext = { category: 'romania', tags: '', name: '' };

  var envState = {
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
    var m = new Date().getMonth();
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
    var now = Date.now();
    if (!force && now - envState.lastFetch < 15 * 60 * 1000) return;
    envState.lastFetch = now;
    try {
      var geo = null;
      try {
        var rawGeo = localStorage.getItem(STORAGE_GEO);
        if (rawGeo) {
          var parsed = JSON.parse(rawGeo);
          if (now - parsed.ts < 6 * 3600 * 1000) geo = parsed;
        }
      } catch (e) {}
      if (!geo) {
        try {
          var gRes = await fetch('https://get.geojs.io/v1/ip/geo.json');
          if (gRes.ok) {
            var gData = await gRes.json();
            if (gData.latitude && gData.longitude) {
              geo = { lat: parseFloat(gData.latitude), lon: parseFloat(gData.longitude), city: gData.city || 'Local', ts: now };
              try { localStorage.setItem(STORAGE_GEO, JSON.stringify(geo)); } catch (e) {}
            }
          }
        } catch (e) {}
      }
      if (geo) { envState.lat = geo.lat; envState.lon = geo.lon; envState.city = geo.city; }
      var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + envState.lat +
        '&longitude=' + envState.lon + '&current=temperature_2m,weather_code,is_day&timezone=auto';
      var res = await fetch(url);
      if (!res.ok) return;
      var data = await res.json();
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
    var x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  // =========================================================================
  // PRE-BAKED IMAGE PLATES & GLOW SPRITES (0 per-frame gradient allocations!)
  // =========================================================================
  function createPlateLoader(src, fallbackDraw) {
    var off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    var octx = off.getContext('2d', { alpha: false });
    if (typeof fallbackDraw === 'function') {
      fallbackDraw(octx);
    } else {
      octx.fillStyle = '#000000';
      octx.fillRect(0, 0, W, H);
    }

    var img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      try {
        octx.drawImage(img, 0, 0, W, H);
      } catch (e) {}
    };
    img.src = src;
    return off;
  }

  function makeGlowSprite(size, stops) {
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var gctx = c.getContext('2d');
    var half = size / 2;
    var g = gctx.createRadialGradient(half, half, 2, half, half, half);
    for (var i = 0; i < stops.length; i++) {
      g.addColorStop(stops[i][0], stops[i][1]);
    }
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  var plateSynth = createPlateLoader('img/synthwave.jpg', function (octx) {
    var g = octx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#020208');
    g.addColorStop(0.52, '#2d0a31');
    g.addColorStop(0.62, '#9a2448');
    g.addColorStop(1, '#04050c');
    octx.fillStyle = g;
    octx.fillRect(0, 0, W, H);
  });

  var plateCabin = createPlateLoader('img/cabin.jpg', function (octx) {
    var g = octx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#030814');
    g.addColorStop(0.6, '#0d1a2c');
    g.addColorStop(1, '#050810');
    octx.fillStyle = g;
    octx.fillRect(0, 0, W, H);
  });

  var plateSpace = createPlateLoader('img/space.jpg', function (octx) {
    var g = octx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#000000');
    g.addColorStop(1, '#080a18');
    octx.fillStyle = g;
    octx.fillRect(0, 0, W, H);
  });

  var plateAurora = createPlateLoader('img/aurora.jpg', function (octx) {
    var g = octx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#000000');
    g.addColorStop(0.55, '#041820');
    g.addColorStop(1, '#000000');
    octx.fillStyle = g;
    octx.fillRect(0, 0, W, H);
  });

  var plateTokyo = createPlateLoader('img/tokyo_rain.jpg', function (octx) {
    var g = octx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#02040a');
    g.addColorStop(0.6, '#0c1220');
    g.addColorStop(1, '#020308');
    octx.fillStyle = g;
    octx.fillRect(0, 0, W, H);
  });

  var spriteAmberGlow = makeGlowSprite(280, [
    [0, 'rgba(255, 178, 72, 0.55)'],
    [0.4, 'rgba(245, 130, 32, 0.24)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  var spriteSunsetGlow = makeGlowSprite(420, [
    [0, 'rgba(255, 138, 60, 0.36)'],
    [0.45, 'rgba(225, 45, 105, 0.16)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  var spriteCyanGlow = makeGlowSprite(160, [
    [0, 'rgba(103, 232, 249, 0.45)'],
    [0.5, 'rgba(56, 189, 248, 0.14)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  var spriteEmeraldGlow = makeGlowSprite(220, [
    [0, 'rgba(52, 211, 153, 0.42)'],
    [0.45, 'rgba(20, 184, 166, 0.18)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  var spriteSmokePuff = makeGlowSprite(96, [
    [0, 'rgba(215, 224, 238, 0.28)'],
    [0.55, 'rgba(180, 195, 215, 0.10)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  var spriteSnowflake = makeGlowSprite(14, [
    [0, 'rgba(255, 255, 255, 0.92)'],
    [0.55, 'rgba(226, 238, 255, 0.45)'],
    [1, 'rgba(255, 255, 255, 0)']
  ]);

  var spriteFirefly = makeGlowSprite(18, [
    [0, 'rgba(254, 240, 138, 0.95)'],
    [0.45, 'rgba(245, 166, 35, 0.38)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  // Shared deterministic particle pools
  var stars = Array.from({ length: 150 }, function (_, i) {
    return {
      x: Math.floor(rand(i + 1) * W),
      y: Math.floor(rand(i + 101) * H),
      layer: i % 3,
      p: rand(i + 201) * Math.PI * 2,
      col: i % 9 === 0 ? '#93c5fd' : (i % 11 === 0 ? '#fde68a' : (i % 7 === 0 ? '#f0abfc' : '#f8fafc'))
    };
  });

  var weatherFlakes = Array.from({ length: 88 }, function (_, i) {
    var depth = 0.45 + rand(i * 19 + 3) * 0.95;
    return {
      x: rand(i * 11 + 5) * W,
      y: rand(i * 23 + 9) * H,
      sp: (0.7 + rand(i * 31) * 1.6) * depth,
      sz: Math.round(5 + depth * 7),
      phase: rand(i * 41) * Math.PI * 2,
      drift: (rand(i * 53) - 0.5) * 0.45
    };
  });

  var synthMotes = Array.from({ length: 42 }, function (_, i) {
    return {
      x: rand(i * 17 + 9) * W,
      y: 260 + rand(i * 29 + 3) * 420,
      sp: 0.35 + rand(i * 13) * 0.85,
      phase: rand(i * 7) * Math.PI * 2,
      warm: i % 3 !== 0
    };
  });

  function resolveAutoTheme() {
    if (window.RadioLogic && typeof window.RadioLogic.resolveAutoSceneKey === 'function') {
      return window.RadioLogic.resolveAutoSceneKey(stationContext);
    }
    var text = ((stationContext.tags || '') + ' ' + (stationContext.name || '')).toLowerCase();
    if (/(trance|progressive|psy|uplifting)/.test(text)) return 'avs_spiral';
    if (/(house|club|techno|edm|electronic|dance|beat blender|defcon)/.test(text)) return 'avs';
    if (/(sleep|drone|meditation)/.test(text)) return 'aurora';
    if (/(space|deep space|ambient|cosmic)/.test(text)) return 'space';
    if (/(chillstep|vaporwave|synthwave|lofi|chillout|future garage|fluid|lush|downtempo)/.test(text)) return 'tokyo_rain';
    if (/(jazz|lounge|soul|blues|acoustic|oldies|love|soft pop|spy|secret agent)/.test(text)) return 'fireplace';
    return 'synth';
  }

  // =========================================================================
  // 1. SYNTHWAVE (Cinema-Grade OutRun Twilight Plate + Reactive Atmosphere)
  // =========================================================================
  function drawSynth(t) {
    var playing = Boolean(window.__radioIsPlaying);
    var pulse = playing ? (0.55 + 0.45 * Math.sin(t * 0.16)) : (0.28 + 0.12 * Math.sin(t * 0.06));

    // 1. Native 1280x720 cinema twilight highway plate
    ctx.drawImage(plateSynth, 0, 0);

    // 2. Subtle twinkling Milky Way stars in upper zenith
    for (var i = 0; i < 75; i++) {
      var s = stars[i];
      if (s.y < 230) {
        var tw = Math.sin(t * 0.11 + s.p);
        if (tw > 0.35) {
          px(s.x, s.y, 2, 2, s.col);
        }
      }
    }

    // 3. Breathing sunset horizon bloom (additive lighting, zero per-frame gradient)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.22 + pulse * 0.26;
    ctx.drawImage(spriteSunsetGlow, 660, 175, 520, 380);

    // 4. Shimmering wet-road specular light reflections along the coastal highway
    for (var r = 0; r < 14; r++) {
      var prog = ((r / 14) + (t * (playing ? 0.012 : 0.004))) % 1;
      var ry = 468 + Math.pow(prog, 1.85) * 238;
      var rx = 640 + Math.pow(prog, 1.35) * 240 + Math.sin(t * 0.09 + r) * 8;
      var rw = 16 + prog * 78;
      var alpha = (0.08 + pulse * 0.14) * Math.sin(prog * Math.PI);
      ctx.globalAlpha = Math.max(0.02, alpha);
      ctx.fillStyle = r % 3 === 0 ? '#38bdf8' : '#fb923c';
      ctx.fillRect(Math.floor(rx), Math.floor(ry), Math.floor(rw), 2);
    }

    // 5. Delicate drifting coastal twilight embers / bokeh dust
    for (var m = 0; m < synthMotes.length; m++) {
      var mo = synthMotes[m];
      mo.x = (mo.x - mo.sp * (playing ? 1.0 : 0.45) + W) % W;
      var my = mo.y + Math.sin(t * 0.05 + mo.phase) * 12;
      var ma = 0.16 + 0.18 * (Math.sin(t * 0.08 + mo.phase) * 0.5 + 0.5);
      ctx.globalAlpha = ma;
      ctx.fillStyle = mo.warm ? '#fdba74' : '#7dd3fc';
      ctx.fillRect(Math.floor(mo.x), Math.floor(my), 2, 2);
    }
    ctx.restore();

    // 6. Occasional slender shooting star across top-right twilight sky
    var meteor = (t + 55) % 240;
    if (meteor < 38) {
      var mx = 1120 - meteor * 15;
      var my2 = 52 + meteor * 3.1;
      ctx.strokeStyle = 'rgba(254, 240, 210, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx, my2);
      ctx.lineTo(mx + 64, my2 - 13);
      ctx.stroke();
    }
  }

  // =========================================================================
  // 2. COZY CABIN (Cinema Nordic A-Frame Plate + Live Hearth + Real Weather)
  // =========================================================================
  function drawFireplace(t) {
    var season = envState.season;
    var weather = envState.weather;
    var isRain = weather === 'Rain' || weather === 'Storm';
    var isSnow = weather === 'Snow' || season === 'Winter' || (!isRain && season !== 'Summer' && season !== 'Autumn');
    var playing = Boolean(window.__radioIsPlaying);

    // 1. Native 1280x720 cinema Nordic A-frame plate
    ctx.drawImage(plateCabin, 0, 0);

    // Subtle weather/storm atmospheric grade
    if (weather === 'Storm') {
      ctx.fillStyle = 'rgba(4, 9, 20, 0.24)';
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Crisp twinkling alpine stars above treeline
    if (weather !== 'Storm') {
      for (var i = 0; i < 65; i++) {
        var s = stars[i];
        if (s.y < 195) {
          var tw = Math.sin(t * 0.09 + s.p);
          if (tw > 0.35) {
            px(s.x, s.y, 2, 2, s.col);
          }
        }
      }
    }

    // 3. Soft wispy chimney smoke rising from exact A-frame chimney (x=888, y=254)
    for (var sm = 0; sm < 7; sm++) {
      var prog = ((t * 0.72 + sm * 24) % 168) / 168;
      var sx = 886 + Math.sin(prog * 5.2 + t * 0.03) * (10 + prog * 22) + prog * 34;
      var sy = 248 - prog * 155;
      var sr = 28 + prog * 68;
      ctx.save();
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.48;
      ctx.drawImage(spriteSmokePuff, sx - sr / 2, sy - sr / 2, sr, sr);
      ctx.restore();
    }

    // 4. Organic warm fireplace flicker glowing inside windows & spilling onto porch snow
    var flicker = 0.58 +
      0.24 * Math.sin(t * 0.27) +
      0.18 * Math.sin(t * 0.63 + 1.3) +
      (playing ? 0.12 * Math.sin(t * 0.19) : 0);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Fireplace core glow inside living room window
    ctx.globalAlpha = 0.24 + flicker * 0.28;
    ctx.drawImage(spriteAmberGlow, 632, 392, 275, 275);
    // Upper A-frame loft warm glow
    ctx.globalAlpha = 0.10 + flicker * 0.12;
    ctx.drawImage(spriteAmberGlow, 650, 225, 210, 210);
    // Subtle warm spill onto snow in front of porch
    ctx.globalAlpha = 0.10 + flicker * 0.14;
    ctx.drawImage(spriteAmberGlow, 560, 520, 390, 190);
    ctx.restore();

    // 5. Real-time local weather particles (soft anti-aliased snow, batched rain, fireflies)
    if (isRain) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (var r = 0; r < rainDrops.length; r++) {
        var d = rainDrops[r];
        d.y = (d.y + d.sp * 1.15) % (H + 30);
        d.x = (d.x - d.sp * 0.22 + W) % W;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
      }
      ctx.stroke();

      // Rare subtle distant lightning flash during storms
      if (weather === 'Storm' && (Math.floor(t) % 190 === 0)) {
        ctx.fillStyle = 'rgba(200, 225, 255, 0.16)';
        ctx.fillRect(0, 0, W, 380);
      }
    } else if (isSnow) {
      for (var f = 0; f < weatherFlakes.length; f++) {
        var fl = weatherFlakes[f];
        fl.y = (fl.y + fl.sp) % (H + 16);
        fl.x = (fl.x + fl.drift + Math.sin(t * 0.035 + fl.phase) * 0.55 + W) % W;
        ctx.drawImage(spriteSnowflake, fl.x - fl.sz / 2, fl.y - fl.sz / 2, fl.sz, fl.sz);
      }
    } else if (season === 'Autumn') {
      for (var a = 0; a < 42; a++) {
        var af = weatherFlakes[a];
        af.y = (af.y + af.sp * 0.85) % (H + 16);
        af.x = (af.x + 0.85 + Math.sin(t * 0.05 + af.phase) * 1.1) % W;
        px(af.x, af.y, 4, 3, a % 2 === 0 ? '#f59e0b' : '#dc2626');
      }
    } else {
      // Summer / Spring gentle fireflies pulsing near evergreens
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var ff = 0; ff < 22; ff++) {
        var fx = 140 + ((ff * 57) % 1020) + Math.sin(t * 0.045 + ff * 1.7) * 28;
        var fy = 410 + Math.cos(t * 0.04 + ff * 2.3) * 85;
        var glow = Math.sin(t * 0.11 + ff * 1.9);
        if (glow > 0) {
          ctx.globalAlpha = glow * 0.85;
          ctx.drawImage(spriteFirefly, fx - 9, fy - 9, 18, 18);
        }
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // 3. DEEP SPACE (Cinema Interstellar Ringed Planet Plate + Parallax Void)
  // =========================================================================
  function drawSpace(t) {
    var playing = Boolean(window.__radioIsPlaying);
    ctx.drawImage(plateSpace, 0, 0);

    // Subtle 3-layer drifting starfield sparkle on true-black OLED space
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var speed = s.layer === 0 ? 0.12 : (s.layer === 1 ? 0.28 : 0.55);
      var sx = (s.x - t * speed + W * 20) % W;
      var tw = Math.sin(t * 0.12 + s.p);
      if (tw > 0.15) {
        var sz = s.layer === 2 ? 2 : 1;
        px(sx, s.y, sz, sz, s.col);
      }
    }

    // Gentle orbital atmospheric rim pulse around the ringed gas giant
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.14 + 0.10 * Math.sin(t * (playing ? 0.09 : 0.04));
    ctx.drawImage(spriteCyanGlow, 755, 130, 310, 310);
    ctx.restore();

    // Sleek tapered shooting stars
    var cometCycle = (t + 40) % 150;
    if (cometCycle < 48) {
      var cx = W - cometCycle * 26;
      var cy = 62 + cometCycle * 4.0;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 92, cy - 15);
      ctx.stroke();
      px(cx - 1, cy - 1, 3, 3, '#ffffff');
    }
  }

  // =========================================================================
  // 4. AURORA OLED (Cinema Norwegian Fjord Plate + Live Silky Aurora Curtains)
  // =========================================================================
  var auroraCurtainSprite = (function makeAuroraCurtain() {
    var c = document.createElement('canvas');
    c.width = 180;
    c.height = 180;
    var gctx = c.getContext('2d');
    var g = gctx.createRadialGradient(90, 96, 8, 90, 90, 90);
    g.addColorStop(0, 'rgba(52, 211, 153, 0.30)');
    g.addColorStop(0.45, 'rgba(20, 184, 166, 0.14)');
    g.addColorStop(0.75, 'rgba(56, 189, 248, 0.06)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 180, 180);
    return c;
  })();

  function drawAurora(t) {
    var playing = Boolean(window.__radioIsPlaying);
    var sp = playing ? 0.026 : 0.013;
    var horiz = 408;

    // 1. Native 1280x720 cinema Norwegian arctic fjord plate
    ctx.drawImage(plateAurora, 0, 0);

    // 2. Crisp twinkling Milky Way stars in the high arctic sky
    for (var i = 0; i < 85; i++) {
      var s = stars[i];
      if (s.y < 245) {
        var tw = Math.sin(t * 0.10 + s.p);
        if (tw > 0.35) {
          px(s.x, s.y, 2, 2, s.col);
        }
      }
    }

    // 3. Seamless feathered additive aurora veils breathing across the arctic sky (zero banding!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var v = 0; v < 6; v++) {
      var vx = 250 + v * 135 + Math.sin(t * sp + v * 1.1) * 45;
      var vy = 105 + Math.cos(t * sp * 1.2 + v * 1.6) * 26;
      var vw = 250 + Math.sin(t * sp * 0.8 + v) * 40;
      var vh = 200 + Math.cos(t * sp * 0.9 + v * 0.7) * 30;
      ctx.globalAlpha = 0.20 + 0.14 * (Math.sin(t * sp * 1.4 + v * 1.3) * 0.5 + 0.5);
      ctx.drawImage(auroraCurtainSprite, vx, vy, vw, vh);
    }

    ctx.globalAlpha = 0.14 + 0.09 * Math.cos(t * sp * 1.1);
    ctx.drawImage(spriteCyanGlow, 640, 90, 420, 260);

    // 4. Tiny warm shoreline cabin glow & organic mirror-lake shimmer
    var cabinPulse = 0.72 + 0.28 * Math.sin(t * 0.16);
    ctx.globalAlpha = 0.26 * cabinPulse;
    ctx.drawImage(spriteAmberGlow, 514, 360, 82, 82);

    // Soft reflected aurora glow shimmering gently on the black fjord water
    ctx.globalAlpha = 0.12 + 0.07 * Math.sin(t * sp * 1.3);
    ctx.drawImage(spriteEmeraldGlow, 340 + Math.sin(t * sp) * 24, 430, 560, 210);

    for (var k = 0; k < 6; k++) {
      var wy = horiz + 14 + k * 9;
      var wx = 549 + Math.sin(t * 0.13 + k * 1.1) * (1.8 + k * 0.55);
      ctx.globalAlpha = Math.max(0.05, (0.34 - k * 0.045) * cabinPulse);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(Math.floor(wx), Math.floor(wy), Math.max(3, 10 - k), 2);
    }
    ctx.restore();
  }

  // =========================================================================
  // 5. TOKYO RAIN (Cinema Shinjuku Midnight Rain Plate + Live Rain & Reflections)
  // =========================================================================
  var rainDrops = Array.from({ length: 125 }, function (_, i) {
    var near = i < 40;
    return {
      x: rand(i * 13 + 7) * W,
      y: rand(i * 29 + 11) * H,
      len: near ? (20 + rand(i * 7) * 26) : (10 + rand(i * 7) * 14),
      sp: near ? (11 + rand(i * 17) * 7) : (5.5 + rand(i * 17) * 4.5),
      near: near
    };
  });

  var puddleRipples = Array.from({ length: 12 }, function (_, i) {
    return {
      x: 340 + rand(i * 37 + 3) * 580,
      y: 505 + rand(i * 53 + 11) * 195,
      phase: rand(i * 19) * 100
    };
  });

  function drawTokyoRain(t) {
    var playing = Boolean(window.__radioIsPlaying);
    var pulse = playing ? (0.6 + 0.4 * Math.sin(t * 0.14)) : (0.35 + 0.15 * Math.sin(t * 0.06));

    // 1. Native 1280x720 cinema midnight Tokyo Shinjuku alley plate
    ctx.drawImage(plateTokyo, 0, 0);

    // 2. Subtle breathing additive glow on paper lanterns & wet-alley neon signage
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var lanternGlow = 0.18 + 0.12 * Math.sin(t * 0.11);
    ctx.globalAlpha = lanternGlow;
    ctx.drawImage(spriteAmberGlow, 152, 285, 185, 185);
    ctx.drawImage(spriteAmberGlow, 298, 326, 150, 150);
    ctx.drawImage(spriteAmberGlow, 775, 340, 165, 165);
    ctx.drawImage(spriteAmberGlow, 828, 295, 175, 175);

    // Gentle neon sign shimmer (blue/cyan & warm crimson signs)
    ctx.globalAlpha = 0.12 + 0.09 * Math.sin(t * 0.18 + 1.2) + pulse * 0.05;
    ctx.drawImage(spriteCyanGlow, 695, 180, 165, 185);
    ctx.globalAlpha = 0.11 + 0.08 * Math.sin(t * 0.21 + 2.5);
    ctx.drawImage(spriteSunsetGlow, 680, 390, 220, 210);

    // 3. Shimmering wet-street reflections on the glistening Shinjuku asphalt
    for (var s = 0; s < 16; s++) {
      var prog = s / 16;
      var sy = 480 + prog * 228;
      var sx = 420 + Math.sin(t * 0.12 + s * 0.9) * (14 + prog * 26) + (s % 2 === 0 ? -40 : 120) * prog;
      var sw = 26 + prog * 95;
      ctx.globalAlpha = (0.05 + pulse * 0.07) * (0.55 + 0.45 * Math.sin(t * 0.16 + s * 1.4));
      ctx.fillStyle = s % 3 === 0 ? '#38bdf8' : (s % 3 === 1 ? '#fb923c' : '#fb7185');
      ctx.fillRect(Math.floor(sx), Math.floor(sy), Math.floor(sw), 2);
    }
    ctx.restore();

    // 4. Tiny live puddle splash ripples on wet pavement
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = 1;
    for (var p = 0; p < puddleRipples.length; p++) {
      var rp = puddleRipples[p];
      var life = ((t * 1.8 + rp.phase) % 60) / 60;
      if (life < 0.7) {
        var rr = 2 + life * 16;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rr, rr * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5. Dual-layer diagonal cinematic midnight rain (2 batched strokes -> zero GC churn)
    var rainMul = playing ? 1.15 : 0.82;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var j = 0; j < rainDrops.length; j++) {
      var d = rainDrops[j];
      d.y = (d.y + d.sp * rainMul) % (H + 40);
      d.x = (d.x - d.sp * 0.16 * rainMul + W) % W;
      if (!d.near) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.16, d.y + d.len);
      }
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.30)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var k = 0; k < rainDrops.length; k++) {
      var d2 = rainDrops[k];
      if (d2.near) {
        ctx.moveTo(d2.x, d2.y);
        ctx.lineTo(d2.x - d2.len * 0.16, d2.y + d2.len);
      }
    }
    ctx.stroke();
  }

  // =========================================================================
  // 6-11. AVS / MILKDROP VISUALIZERS (Fast Low-GC Buffers for webOS TV)
  // =========================================================================
  var avsBuf = document.createElement('canvas');
  avsBuf.width = AW; avsBuf.height = AH;
  var actx = avsBuf.getContext('2d', { alpha: false });
  actx.fillStyle = '#030208'; actx.fillRect(0, 0, AW, AH);

  var avsWork = document.createElement('canvas');
  avsWork.width = AW; avsWork.height = AH;
  var wctx = avsWork.getContext('2d', { alpha: false });

  // Fast ImageData plasma buffer (106x60 -> 15x faster than hsl() string loop!)
  var PW = 106;
  var PH = 60;
  var plasmaCanvas = document.createElement('canvas');
  plasmaCanvas.width = PW;
  plasmaCanvas.height = PH;
  var pctx = plasmaCanvas.getContext('2d', { alpha: false });
  var plasmaImg = pctx.createImageData(PW, PH);
  var plasmaData = plasmaImg.data;
  var plasmaLut = new Uint8Array(256 * 3);
  (function initPlasmaLut() {
    for (var i = 0; i < 256; i++) {
      var a = (i / 256) * Math.PI * 2;
      plasmaLut[i * 3]     = Math.floor(24 + 92 * (Math.sin(a) * 0.5 + 0.5));
      plasmaLut[i * 3 + 1] = Math.floor(14 + 78 * (Math.sin(a + 2.1) * 0.5 + 0.5));
      plasmaLut[i * 3 + 2] = Math.floor(38 + 118 * (Math.sin(a + 4.2) * 0.5 + 0.5));
    }
  })();

  var eqPeaks = Array.from({ length: 42 }, function () { return 0; });
  var eqVals = Array.from({ length: 42 }, function () { return 4; });

  function updateOrganicEq(t, playing) {
    var it = Math.floor(t);
    var bassBeat = playing && (it % 11 === 0 || it % 17 === 0);
    for (var b = 0; b < 42; b++) {
      var target = 3;
      if (playing) {
        var band = b / 42;
        var bassBoost = band < 0.25 && bassBeat ? 26 : 0;
        var h1 = Math.sin(t * 0.29 + b * 0.41) * 0.5 + 0.5;
        var h2 = Math.cos(t * 0.53 - b * 0.77) * 0.5 + 0.5;
        var jitter = rand(t * 13 + b * 7) * 14;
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
    actx.fillStyle = 'rgba(3, 2, 8, ' + alpha + ')';
    actx.fillRect(0, 0, AW, AH);
  }

  function drawAvs(t) {
    var playing = Boolean(window.__radioIsPlaying);
    var energy = playing ? (0.65 + 0.35 * Math.sin(t * 0.24)) : 0.28;
    var beat = playing && (Math.floor(t) % 14 === 0);
    updateOrganicEq(t, playing);
    clearAvsFrame(0.18);
    actx.save();
    actx.translate(AW / 2, AH / 2);
    actx.rotate(Math.sin(t * 0.025) * (playing ? 0.028 : 0.01));
    var zoom = playing ? (beat ? 1.045 : 1.028) : 1.015;
    actx.scale(zoom, zoom);
    actx.globalAlpha = 0.84;
    actx.drawImage(avsWork, -AW / 2, -AH / 2);
    actx.restore();
    var hue = (t * 4) % 360;
    var cx = AW * 0.5, cy = AH * 0.45;
    for (var i = 0; i < 64; i++) {
      var a = (i / 64) * Math.PI * 2;
      var rad = (28 + 22 * energy) + Math.sin(a * 4 + t * 0.16) * (14 * energy);
      var x = cx + Math.cos(a + t * 0.04) * rad * 1.25;
      var y = cy + Math.sin(a * 3 - t * 0.05) * (rad * 0.78);
      actx.fillStyle = 'hsl(' + ((hue + i * 5) % 360) + ', 95%, 64%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }
    for (var b = 0; b < 42; b++) {
      var val = Math.floor(eqVals[b]);
      var bx = 24 + b * 9;
      actx.fillStyle = b % 3 === 0 ? '#22d3ee' : (b % 3 === 1 ? '#f5a623' : '#f472b6');
      actx.fillRect(bx, AH - 10 - val, 7, val);
      actx.fillStyle = '#ffffff';
      actx.fillRect(bx, AH - 12 - Math.floor(eqPeaks[b]), 7, 1);
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  function drawAvsPlasma(t) {
    var playing = Boolean(window.__radioIsPlaying);
    var sp = playing ? 0.075 : 0.028;
    var ts = t * sp;
    var shift = Math.floor(t * 2.2) & 255;
    var idx = 0;
    for (var y = 0; y < PH; y++) {
      var v2 = Math.cos(y * 0.16 - ts * 1.15);
      for (var x = 0; x < PW; x++) {
        var v1 = Math.sin(x * 0.12 + ts);
        var v3 = Math.sin((x + y) * 0.09 + ts * 0.7);
        var lutIdx = (Math.floor(((v1 + v2 + v3) * 0.166 + 0.5) * 255) + shift) & 255;
        var base = lutIdx * 3;
        plasmaData[idx]     = plasmaLut[base];
        plasmaData[idx + 1] = plasmaLut[base + 1];
        plasmaData[idx + 2] = plasmaLut[base + 2];
        plasmaData[idx + 3] = 255;
        idx += 4;
      }
    }
    pctx.putImageData(plasmaImg, 0, 0);
    ctx.drawImage(plasmaCanvas, 0, 0, W, H);
  }

  function drawAvsSpiral(t) {
    var playing = Boolean(window.__radioIsPlaying);
    clearAvsFrame(0.16);
    actx.save();
    actx.translate(AW / 2, AH / 2);
    actx.rotate(playing ? 0.035 : 0.012);
    actx.scale(1.02, 1.02);
    actx.globalAlpha = 0.86;
    actx.drawImage(avsWork, -AW / 2, -AH / 2);
    actx.restore();
    var hueBase = (t * 3) % 360;
    for (var i = 0; i < 45; i++) {
      var arm = i % 5;
      var dist = ((i * 3.8 + t * (playing ? 1.8 : 0.7)) % 130);
      var angle = (arm * (Math.PI * 2 / 5)) + dist * 0.055 - t * 0.04;
      var x = AW / 2 + Math.cos(angle) * dist * 1.45;
      var y = AH / 2 + Math.sin(angle) * dist * 0.85;
      actx.fillStyle = 'hsl(' + ((hueBase + dist * 2) % 360) + ', 95%, 65%)';
      actx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  var matrixCols = Array.from({ length: 53 }, function (_, i) {
    return { y: rand(i + 500) * AH, sp: 1.5 + rand(i + 600) * 3.5 };
  });
  function drawAvsMatrix(t) {
    var playing = Boolean(window.__radioIsPlaying);
    actx.fillStyle = '#020605';
    actx.fillRect(0, 0, AW, AH);
    for (var i = 0; i < matrixCols.length; i++) {
      var c = matrixCols[i];
      c.y = (c.y + c.sp * (playing ? 1.3 : 0.6)) % (AH + 40);
      var x = i * 8;
      for (var tail = 0; tail < 6; tail++) {
        var ty = Math.floor(c.y - tail * 7);
        if (ty >= 0 && ty < AH) {
          actx.fillStyle = tail === 0 ? '#a7f3d0' : (tail < 3 ? '#10b981' : '#064e3b');
          actx.fillRect(x, ty, 3, 5);
        }
      }
    }
    var amp = playing ? 28 : 8;
    for (var wx = 0; wx < AW; wx += 3) {
      var wy = AH / 2 + Math.sin(wx * 0.04 + t * 0.25) * amp * Math.cos(wx * 0.015 - t * 0.1);
      actx.fillStyle = '#22d3ee';
      actx.fillRect(wx, Math.floor(wy), 3, 3);
    }
    ctx.drawImage(avsBuf, 0, 0, W, H);
  }

  function drawAvsRings(t) {
    var playing = Boolean(window.__radioIsPlaying);
    px(0, 0, W, H, '#000000');
    var cx = W / 2, cy = H / 2;
    var speed = playing ? 5.2 : 2.1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.22 + (playing ? 0.12 * Math.sin(t * 0.16) : 0.04);
    ctx.drawImage(spriteCyanGlow, cx - 220, cy - 220, 440, 440);

    for (var r = 0; r < 7; r++) {
      var rad = ((t * speed + r * 88) % 620);
      var life = rad / 620;
      var alpha = Math.sin(life * Math.PI) * 0.58;
      var hue = (195 + r * 28 + t * 1.4) % 360;
      ctx.strokeStyle = 'hsla(' + hue + ', 85%, 64%, ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 2 + (1 - life) * 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (var i = 0; i < 10; i++) {
      var a = t * 0.024 + i * (Math.PI * 2 / 10);
      var dist = 135 + Math.sin(t * 0.045 + i * 1.3) * 145;
      var ox = cx + Math.cos(a) * dist * 1.45;
      var oy = cy + Math.sin(a) * dist * 0.85;
      ctx.globalAlpha = 0.48;
      ctx.drawImage(i % 2 === 0 ? spriteAmberGlow : spriteCyanGlow, ox - 24, oy - 24, 48, 48);
    }
    ctx.restore();
  }

  var warpStars = Array.from({ length: 110 }, function (_, i) {
    return { x: (rand(i + 700) - 0.5) * 2, y: (rand(i + 800) - 0.5) * 2, z: 0.12 + rand(i + 900) * 1.88 };
  });
  function drawAvsWarp(t) {
    var playing = Boolean(window.__radioIsPlaying);
    px(0, 0, W, H, '#000000');
    var sp = playing ? 0.048 : 0.018;
    var trail = playing ? 0.075 : 0.032;

    ctx.save();
    ctx.lineCap = 'round';
    for (var i = 0; i < warpStars.length; i++) {
      var s = warpStars[i];
      var prevZ = s.z + trail;
      s.z -= sp;
      if (s.z <= 0.06) {
        s.z = 2.0;
        s.x = (rand(t + i * 7) - 0.5) * 2;
        s.y = (rand(t + i * 13) - 0.5) * 2;
        continue;
      }
      var sx = W / 2 + (s.x / s.z) * (W * 0.46);
      var sy = H / 2 + (s.y / s.z) * (H * 0.46);
      var px2 = W / 2 + (s.x / prevZ) * (W * 0.46);
      var py2 = H / 2 + (s.y / prevZ) * (H * 0.46);
      if (sx >= 0 && sx < W && sy >= 0 && sy < H) {
        var nearness = Math.max(0, Math.min(1, 1 - s.z / 2.0));
        ctx.strokeStyle = i % 4 === 0
          ? 'rgba(56, 189, 248, ' + (0.25 + nearness * 0.72).toFixed(2) + ')'
          : (i % 7 === 0
            ? 'rgba(251, 191, 36, ' + (0.25 + nearness * 0.72).toFixed(2) + ')'
            : 'rgba(248, 250, 252, ' + (0.22 + nearness * 0.78).toFixed(2) + ')');
        ctx.lineWidth = 1 + nearness * 2.2;
        ctx.beginPath();
        ctx.moveTo(px2, py2);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  var DRAWERS = {
    synth: drawSynth,
    fireplace: drawFireplace,
    aurora: drawAurora,
    tokyo_rain: drawTokyoRain,
    space: drawSpace,
    avs: drawAvs,
    avs_plasma: drawAvsPlasma,
    avs_spiral: drawAvsSpiral,
    avs_matrix: drawAvsMatrix,
    avs_rings: drawAvsRings,
    avs_warp: drawAvsWarp
  };

  var listeners = [];
  function notifyListeners() {
    var info = getState();
    listeners.forEach(function (fn) { try { fn(info); } catch (e) {} });
  }

  function getActiveKey() {
    if (currentMode === 'auto') return resolveAutoTheme();
    return DRAWERS[currentMode] ? currentMode : 'synth';
  }

  function getState() {
    var activeKey = getActiveKey();
    var foundMode = MODES.find(function (m) { return m.id === currentMode; });
    var label = foundMode ? foundMode.label : 'Auto';
    var detail = THEME_LABELS[activeKey] || activeKey;
    if (activeKey === 'fireplace') {
      var tStr = envState.temp !== null ? (' ' + envState.temp + '°C') : '';
      detail = 'Cabin · ' + envState.season + tStr;
    }
    return {
      mode: currentMode,
      activeKey: activeKey,
      label: label,
      detail: detail,
      env: {
        city: envState.city,
        temp: envState.temp,
        weather: envState.weather,
        season: envState.season
      }
    };
  }

  function setMode(modeId) {
    if (!MODES.some(function (m) { return m.id === modeId; })) return;
    currentMode = modeId;
    try { localStorage.setItem(STORAGE_THEME, currentMode); } catch (e) {}
    if (currentMode === 'fireplace') refreshCabinWeather(false);
    notifyListeners();
  }

  function cycleMode() {
    var idx = MODES.findIndex(function (m) { return m.id === currentMode; });
    var next = MODES[(idx + 1) % MODES.length];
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

  // Adaptive FPS scheduler: 30fps playing / 20fps idle / 15fps deep OLED dim / paused when hidden
  var tick = 0;
  var lastFrame = 0;
  var isPageHidden = Boolean(document.hidden);

  document.addEventListener('visibilitychange', function () {
    isPageHidden = Boolean(document.hidden);
    if (!isPageHidden) {
      lastFrame = 0;
    }
  });

  function getTargetInterval() {
    if (window.__oledDeepDim) return 1000 / 15;
    if (window.__radioIsPlaying) return 1000 / 30;
    return 1000 / 20;
  }

  function render(now) {
    requestAnimationFrame(render);
    if (isPageHidden) return;
    var interval = getTargetInterval();
    if (now - lastFrame < interval) return;
    var dt = lastFrame ? Math.min(80, now - lastFrame) : interval;
    lastFrame = now;
    tick += dt * 0.0135; // time-normalized smooth motion regardless of adaptive FPS
    var key = getActiveKey();
    var drawer = DRAWERS[key] || drawSynth;
    drawer(tick);
  }

  requestAnimationFrame(render);
})();
