(function () {
  const STORAGE_FAVS = 'radio_favs_v1';
  const STORAGE_RECENT = 'radio_recent_v1';
  const STORAGE_LAST = 'radio_last_v1';
  const STORAGE_QOS = 'radio_qos_v1';
  const STORAGE_LAYOUT = 'radio_layout_v1';

  const SVG_PLAY = '<svg shape-rendering="crispEdges" width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><rect x="4" y="2" width="2" height="12"/><rect x="6" y="3" width="2" height="10"/><rect x="8" y="4" width="2" height="8"/><rect x="10" y="5" width="2" height="6"/><rect x="12" y="7" width="2" height="2"/></svg>';
  const SVG_PAUSE = '<svg shape-rendering="crispEdges" width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="4" height="10"/><rect x="9" y="3" width="4" height="10"/></svg>';
  const SVG_HEART_EMPTY = '<svg shape-rendering="crispEdges" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 5 L5 3 L8 5 L11 3 L13 5 L13 8 L8 13 L3 8 Z"/></svg>';
  const SVG_HEART_FULL = '<svg shape-rendering="crispEdges" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="3" height="2"/><rect x="10" y="3" width="3" height="2"/><rect x="2" y="5" width="12" height="3"/><rect x="3" y="8" width="10" height="2"/><rect x="5" y="10" width="6" height="2"/><rect x="7" y="12" width="2" height="2"/></svg>';

  const audio = document.getElementById('audio-player');
  let hls = null;

  const state = {
    category: 'romania',
    prevCategory: 'romania',
    currentStation: null,
    currentUrls: [],
    currentUrlIndex: 0,
    isPlaying: false,
    isMuted: false,
    favorites: loadJSON(STORAGE_FAVS, []),
    recent: loadJSON(STORAGE_RECENT, []),
    qosStore: loadJSON(STORAGE_QOS, {}), // id -> { bestUrl, okCount, failCount, lastOkAt, lastFailAt, latencyMs, urlStats }
    activeQueue: [],
    romaniaStations: RadioCatalog.CURATED_ROMANIA.slice(),
    genreCache: {},
    searchResults: [],
    sleepMinutes: 0,
    sleepTimeoutId: null,
    sleepEndTime: 0,
    oledMode: false,
    inactivityTimer: null,
    driftTimer: null,
    healthCache: {},      // id -> { online: bool, checkedAt: number, bestUrl?: string, latencyMs?: number }
    healthQueue: [],
    healthRunning: false
  };

  const els = {
    viewSubtitle: document.getElementById('view-subtitle'),
    contentArea: document.getElementById('content-area'),
    genrePanel: document.getElementById('genre-panel'),
    playerArt: document.getElementById('player-art'),
    playerName: document.getElementById('player-name'),
    playerSub: document.getElementById('player-sub'),
    playerLiveBadge: document.getElementById('player-live-badge'),
    btnPlay: document.getElementById('btn-play'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    btnFav: document.getElementById('btn-fav'),
    btnLayout: document.getElementById('btn-layout'),
    btnTheme: document.getElementById('btn-theme'),
    btnSleep: document.getElementById('btn-sleep'),
    btnOledBar: document.getElementById('btn-oled-bar'),
    showcaseTitle: document.getElementById('showcase-title'),
    showcaseSub: document.getElementById('showcase-sub'),
    showcaseStatus: document.getElementById('showcase-status'),
    showcaseTheme: document.getElementById('showcase-theme'),
    eqBars: document.getElementById('eq-bars'),
    oledOverlay: document.getElementById('oled-overlay'),
    oledDriftBox: document.getElementById('oled-drift-box'),
    oledClock: document.getElementById('oled-clock'),
    oledStation: document.getElementById('oled-station'),
    oledGenre: document.getElementById('oled-genre'),
    clockDisplay: document.getElementById('clock-display'),
    sleepBadge: document.getElementById('sleep-badge'),
    toast: document.getElementById('toast')
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toast.classList.add('hidden'), 2600);
  }

  function getInitials(name) {
    const words = (name || 'R').trim().split(/\s+/);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return words[0].slice(0, 2).toUpperCase();
  }

  function getGenreSvg(tags, size = 22) {
    const t = (tags || '').toLowerCase();
    if (t.includes('sleep') || t.includes('ambient') || t.includes('drone')) {
      return `<svg shape-rendering="crispEdges" width="${size}" height="${size}" viewBox="0 0 16 16" fill="rgba(255,255,255,0.92)"><rect x="6" y="2" width="4" height="2"/><rect x="4" y="4" width="3" height="2"/><rect x="3" y="6" width="3" height="4"/><rect x="4" y="10" width="3" height="2"/><rect x="6" y="12" width="5" height="2"/><rect x="11" y="10" width="2" height="2"/></svg>`;
    }
    if (t.includes('house') || t.includes('trance') || t.includes('dance') || t.includes('club')) {
      return `<svg shape-rendering="crispEdges" width="${size}" height="${size}" viewBox="0 0 16 16" fill="rgba(255,255,255,0.92)"><rect x="2" y="8" width="2" height="6"/><rect x="5" y="4" width="2" height="10"/><rect x="8" y="2" width="2" height="12"/><rect x="11" y="6" width="2" height="8"/></svg>`;
    }
    if (t.includes('jazz') || t.includes('lounge')) {
      return `<svg shape-rendering="crispEdges" width="${size}" height="${size}" viewBox="0 0 16 16" fill="rgba(255,255,255,0.92)"><rect x="4" y="2" width="8" height="2"/><rect x="2" y="4" width="2" height="8"/><rect x="12" y="4" width="2" height="8"/><rect x="4" y="12" width="8" height="2"/><rect x="7" y="7" width="2" height="2"/></svg>`;
    }
    if (t.includes('chill')) {
      return `<svg shape-rendering="crispEdges" width="${size}" height="${size}" viewBox="0 0 16 16" fill="rgba(255,255,255,0.92)"><rect x="4" y="2" width="8" height="2"/><rect x="2" y="4" width="2" height="8"/><rect x="12" y="4" width="2" height="8"/><rect x="4" y="8" width="2" height="4"/><rect x="10" y="8" width="2" height="4"/></svg>`;
    }
    return `<svg shape-rendering="crispEdges" width="${size}" height="${size}" viewBox="0 0 16 16" fill="rgba(255,255,255,0.92)"><rect x="7" y="7" width="2" height="2"/><rect x="4" y="5" width="2" height="6"/><rect x="10" y="5" width="2" height="6"/><rect x="1" y="3" width="2" height="10"/><rect x="13" y="3" width="2" height="10"/></svg>`;
  }

  function hashColor(str) {
    const palette = ['#1db954', '#3a86ff', '#8338ec', '#ff006e', '#fb5607', '#2a9d8f', '#4361ee', '#b56576'];
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return palette[Math.abs(h) % palette.length];
  }

  function isFavorite(station) {
    return station && state.favorites.some(f => f.id === station.id);
  }

  function toggleFavorite(station) {
    const target = station || state.currentStation;
    if (!target) return;
    const idx = state.favorites.findIndex(f => f.id === target.id);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      showToast('Removed from Favorites: ' + target.name);
    } else {
      state.favorites.unshift(target);
      showToast('Added to Favorites: ' + target.name);
    }
    saveJSON(STORAGE_FAVS, state.favorites);
    updatePlayerUI();
    if (state.category === 'favorites') {
      renderCurrentView(false);
    }
  }

  function getOrderedUrls(station) {
    const raw = (RadioCatalog.getCandidateUrls ? RadioCatalog.getCandidateUrls(station) : [station.url, station.fallbackUrl]).filter(Boolean);
    const rec = state.qosStore[station.id];
    if (!rec || !rec.urlStats) return raw;
    return raw.slice().sort((a, b) => {
      if (a === rec.bestUrl) return -1;
      if (b === rec.bestUrl) return 1;
      const sa = rec.urlStats[a] || { ok: 0, fail: 0, latencyMs: 9999 };
      const sb = rec.urlStats[b] || { ok: 0, fail: 0, latencyMs: 9999 };
      const scoreA = (sa.ok - sa.fail * 2) * 1000 - (sa.latencyMs || 500);
      const scoreB = (sb.ok - sb.fail * 2) * 1000 - (sb.latencyMs || 500);
      return scoreB - scoreA;
    });
  }

  function recordUrlQos(stationId, url, ok, latencyMs) {
    if (!stationId || !url) return;
    const now = Date.now();
    const rec = state.qosStore[stationId] || { okCount: 0, failCount: 0, urlStats: {} };
    const uStat = rec.urlStats[url] || { ok: 0, fail: 0, latencyMs: 0 };
    if (ok) {
      rec.okCount = (rec.okCount || 0) + 1;
      rec.lastOkAt = now;
      rec.bestUrl = url;
      if (typeof latencyMs === 'number') rec.latencyMs = latencyMs;
      uStat.ok += 1;
      uStat.lastOkAt = now;
      if (typeof latencyMs === 'number') uStat.latencyMs = latencyMs;
    } else {
      rec.failCount = (rec.failCount || 0) + 1;
      rec.lastFailAt = now;
      uStat.fail += 1;
      uStat.lastFailAt = now;
      if (rec.bestUrl === url) rec.bestUrl = null;
    }
    rec.urlStats[url] = uStat;
    state.qosStore[stationId] = rec;
    saveJSON(STORAGE_QOS, state.qosStore);
  }

  function startStreamAtIndex(station, idx) {
    const url = state.currentUrls[idx];
    if (!url) return false;
    state.currentUrlIndex = idx;

    if (hls) {
      hls.destroy();
      hls = null;
    }
    audio.pause();
    audio.removeAttribute('src');
    audio.load();

    const isHls = url.toLowerCase().includes('.m3u8');
    if (isHls && window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(audio);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        audio.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) handlePlaybackError(station);
      });
    } else {
      audio.src = url;
      audio.play().catch(() => {});
    }
    return true;
  }

  function playStation(station, queueList) {
    if (!station) return;
    const urls = getOrderedUrls(station);
    if (!urls.length) return;
    if (Array.isArray(queueList) && queueList.length) {
      state.activeQueue = queueList;
    }

    state.currentStation = station;
    state.currentUrls = urls;
    state.currentUrlIndex = 0;
    saveJSON(STORAGE_LAST, station);

    // Update recent list
    state.recent = [station, ...state.recent.filter(r => r.id !== station.id)].slice(0, 12);
    saveJSON(STORAGE_RECENT, state.recent);

    startStreamAtIndex(station, 0);

    state.isPlaying = true;
    updatePlayerUI();
    highlightPlayingCards();
    resetInactivityTimer();
  }

  function handlePlaybackError(station) {
    const failedUrl = state.currentUrls[state.currentUrlIndex];
    recordUrlQos(station.id, failedUrl, false);

    const nextIdx = state.currentUrlIndex + 1;
    if (nextIdx < state.currentUrls.length) {
      showToast(`Mirror ${nextIdx + 1}/${state.currentUrls.length}: ${station.name}`);
      startStreamAtIndex(station, nextIdx);
      return;
    }

    state.healthCache[station.id] = { online: false, checkedAt: Date.now() };
    applyHealthToDom(station.id, false);
    state.isPlaying = false;
    updatePlayerUI();
    showToast('Stream unavailable: ' + station.name);
  }

  audio.addEventListener('playing', () => {
    state.isPlaying = true;
    window.__radioIsPlaying = true;
    if (state.currentStation) {
      const activeUrl = state.currentUrls[state.currentUrlIndex];
      recordUrlQos(state.currentStation.id, activeUrl, true);
      state.healthCache[state.currentStation.id] = { online: true, checkedAt: Date.now(), bestUrl: activeUrl };
      applyHealthToDom(state.currentStation.id, true);
    }
    updatePlayerUI();
  });

  audio.addEventListener('pause', () => {
    state.isPlaying = false;
    window.__radioIsPlaying = false;
    updatePlayerUI();
  });

  audio.addEventListener('error', () => {
    if (state.currentStation && state.isPlaying) {
      handlePlaybackError(state.currentStation);
    }
  });

  function togglePlayPause() {
    if (!state.currentStation) {
      const first = state.romaniaStations[0] || RadioCatalog.CURATED_ADFREE[0];
      if (first) playStation(first, state.romaniaStations);
      return;
    }
    if (state.isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(() => playStation(state.currentStation));
    }
  }

  function playRelative(delta) {
    const queue = state.activeQueue.length ? state.activeQueue : state.romaniaStations;
    if (!queue.length) return;
    if (!state.currentStation) {
      playStation(queue[0], queue);
      return;
    }
    const idx = queue.findIndex(s => s.id === state.currentStation.id);
    for (let step = 1; step <= queue.length; step++) {
      const candIdx = (idx === -1 ? 0 : (idx + delta * step + queue.length * 2) % queue.length);
      const cand = queue[candIdx];
      const h = state.healthCache[cand.id];
      if (!h || h.online !== false || step === queue.length) {
        playStation(cand, queue);
        return;
      }
    }
  }

  function updateThemeUI(info) {
    const st = info || (window.PixelScene && window.PixelScene.getState());
    if (!st) return;
    function applyLayoutMode(full) {
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.toggle('layout-full', full);
    if (els.btnLayout) els.btnLayout.textContent = full ? 'View: Full' : 'View: Split';
    try { localStorage.setItem(STORAGE_LAYOUT, full ? 'full' : 'split'); } catch (e) {}
  }

  if (els.btnLayout) {
    els.btnLayout.addEventListener('click', () => {
      const appEl = document.getElementById('app');
      const nextFull = !(appEl && appEl.classList.contains('layout-full'));
      applyLayoutMode(nextFull);
    });
  }

  if (els.btnTheme) {
      els.btnTheme.textContent = st.mode === 'auto'
        ? `Theme: Auto (${st.detail})`
        : st.mode === 'weather'
          ? `Theme: Weather`
          : `Theme: ${st.label}`;
    }
    if (els.showcaseTheme) {
      els.showcaseTheme.textContent = st.mode === 'auto'
        ? `Auto Style → ${st.detail}`
        : st.mode === 'weather'
          ? `Weather: ${st.detail}`
          : `Theme: ${st.label}`;
    }
  }

  function updatePlayerUI() {
    const s = state.currentStation;
    if (!s) {
      els.playerName.textContent = 'Select a station';
      els.playerSub.textContent = 'Press OK on any channel to play';
      els.playerLiveBadge.classList.add('hidden');
      els.btnPlay.innerHTML = SVG_PLAY;
      els.btnFav.classList.remove('fav-active');
      els.btnFav.innerHTML = SVG_HEART_EMPTY;
      if (els.showcaseTitle) els.showcaseTitle.textContent = 'Select a station';
      if (els.showcaseSub) els.showcaseSub.textContent = 'Press OK to play';
      if (els.showcaseStatus) els.showcaseStatus.textContent = 'READY';
      if (els.eqBars) els.eqBars.classList.remove('active');
      return;
    }

    els.playerName.textContent = s.name;
    els.playerSub.textContent = `${s.adFree ? 'Ad-Free' : (s.country || 'LIVE')} • ${s.tags || 'Radio'}`;
    els.playerLiveBadge.classList.toggle('hidden', !state.isPlaying);
    els.btnPlay.innerHTML = state.isPlaying ? SVG_PAUSE : SVG_PLAY;

    if (els.showcaseTitle) els.showcaseTitle.textContent = s.name;
    if (els.showcaseSub) els.showcaseSub.textContent = s.tags || 'Live Radio';
    if (els.showcaseStatus) {
      els.showcaseStatus.textContent = state.isPlaying
        ? (s.bitrate ? `LIVE ${s.bitrate}K` : 'LIVE')
        : 'PAUSED';
    }
    if (els.eqBars) els.eqBars.classList.toggle('active', state.isPlaying);
    if (window.PixelScene) {
      window.PixelScene.setStationContext({ category: state.category, tags: s.tags, name: s.name });
    }

    const fav = isFavorite(s);
    els.btnFav.classList.toggle('fav-active', fav);
    els.btnFav.innerHTML = fav ? SVG_HEART_FULL : SVG_HEART_EMPTY;

    if (s.favicon) {
      els.playerArt.innerHTML = `<img src="${s.favicon}" alt="" onerror="this.parentElement.innerHTML='<span class=\\'art-initials\\'>${getInitials(s.name)}</span>'">`;
    } else {
      els.playerArt.style.background = s.color || hashColor(s.name);
      els.playerArt.innerHTML = `<span class="art-initials" style="color:#fff">${getInitials(s.name)}</span>`;
    }

    els.oledStation.textContent = s.name;
    els.oledGenre.textContent = `${s.adFree ? 'Ad-Free' : (s.country || 'Radio')} • ${s.tags || ''}`;
  }

  function highlightPlayingCards() {
    const currentId = state.currentStation ? state.currentStation.id : null;
    document.querySelectorAll('.station-card, .station-row').forEach(card => {
      card.classList.toggle('playing', card.dataset.id === currentId);
    });
  }

  function createStationCard(station, queueList) {
    const btn = document.createElement('button');
    btn.className = 'station-card focusable';
    if (state.currentStation && state.currentStation.id === station.id) {
      btn.classList.add('playing');
    }
    btn.dataset.id = station.id;
    btn.dataset.group = 'cards';

    const bg = station.color || hashColor(station.name);
    const svg = getGenreSvg(station.tags, 54);
    const favHtml = isFavorite(station) ? '<span class="card-fav-dot">♥</span>' : '';
    const badgeText = station.adFree ? 'AD-FREE' : (station.country || 'LIVE');
    const badgeClass = station.adFree ? 'card-badge adfree' : 'card-badge';

    const artHtml = station.favicon
      ? `<img class="card-art-img" src="${station.favicon}" loading="lazy" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
         <div class="card-art-fallback" style="display:none;background:linear-gradient(135deg,${bg},#0b0f14)">${svg}</div>`
      : `<div class="card-art-fallback" style="background:linear-gradient(135deg,${bg},#0b0f14)">${svg}</div>`;

    btn.innerHTML = `
      <div class="card-art-wrap">
        ${artHtml}
        <span class="${badgeClass}">${badgeText}</span>
        ${favHtml}
      </div>
      <div class="card-title">${escapeHtml(station.name)}</div>
      <div class="card-sub">${escapeHtml(station.tags || 'Live Radio')}</div>
    `;

    btn.addEventListener('click', () => playStation(station, queueList));
    return btn;
  }

  function createStationRow(station, index, queueList) {
    const btn = document.createElement('div');
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.className = 'station-row focusable';
    const isCurrent = state.currentStation && state.currentStation.id === station.id;
    if (isCurrent) btn.classList.add('playing');
    btn.dataset.id = station.id;
    btn.dataset.group = 'cards';

    const bg = station.color || hashColor(station.name);
    const svg = getGenreSvg(station.tags, 26);
    const fav = isFavorite(station);
    const badgeText = station.adFree ? 'AD-FREE' : (station.country || 'LIVE');
    const badgeClass = station.adFree ? 'row-pill adfree' : 'row-pill';
    const health = state.healthCache[station.id];
    const isOffline = health && health.online === false;
    if (isOffline) btn.classList.add('offline');
    const statusDotClass = !health ? 'status-dot' : (health.online ? 'status-dot online' : 'status-dot offline');

    const artHtml = station.favicon
      ? `<img src="${station.favicon}" loading="lazy" decoding="async" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
         <div style="display:none;width:100%;height:100%;align-items:center;justify-content:center;background:linear-gradient(135deg,${bg},#0b0f14)">${svg}</div>`
      : `<div style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;background:linear-gradient(135deg,${bg},#0b0f14)">${svg}</div>`;

    btn.innerHTML = `
      <span class="row-index">${isCurrent && state.isPlaying ? '▶' : (index + 1)}</span>
      <div class="row-art">${artHtml}</div>
      <div class="row-info">
        <div class="row-title">${escapeHtml(station.name)}</div>
        <div class="row-tags">${escapeHtml(station.tags || 'Live Radio')}</div>
      </div>
      <div class="row-meta">
        <span class="${statusDotClass}" title="${!health ? 'Checking...' : (health.online ? 'Online' : 'Offline')}"></span>
        ${isOffline ? '<span class="row-pill offline-pill">OFFLINE</span>' : ''}
        ${station.bitrate ? `<span class="row-pill">${station.bitrate}k</span>` : ''}
        <span class="${badgeClass}">${badgeText}</span>
      </div>
      <span class="row-fav ${fav ? 'active' : ''}">${fav ? '♥' : '♡'}</span>
    `;

    btn.addEventListener('click', () => playStation(station, queueList));
    return btn;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function renderSection(title, stations, layout = 'row') {
    const section = document.createElement('section');
    section.className = 'section-block';

    const header = document.createElement('div');
    header.className = 'section-header';
    header.innerHTML = `<h2 class="section-title">${title}</h2><span class="section-count">${stations.length} channels</span>`;
    section.appendChild(header);

    if (!stations.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No stations found in this section.';
      section.appendChild(empty);
      return section;
    }

    const container = document.createElement('div');
    if (layout === 'list') {
      container.className = 'stations-list';
      stations.forEach((st, idx) => container.appendChild(createStationRow(st, idx, stations)));
    } else {
      container.className = layout === 'grid' ? 'cards-grid' : 'cards-row';
      stations.forEach(st => container.appendChild(createStationCard(st, stations)));
    }
    section.appendChild(container);
    scheduleHealthCheck(stations);
    return section;
  }

  // Automatic & recurrent multi-stream QoS health check (5 min TTL)
  const HEALTH_TTL_MS = 5 * 60 * 1000;

  function probeSingleUrl(url) {
    return new Promise((resolve) => {
      if (!url) return resolve({ ok: false, latencyMs: 9999 });
      const t0 = Date.now();
      if (url.toLowerCase().includes('.m3u8')) {
        fetch(url, { method: 'GET', mode: 'no-cors' })
          .then(() => resolve({ ok: true, latencyMs: Date.now() - t0 }))
          .catch(() => resolve({ ok: false, latencyMs: 9999 }));
        return;
      }

      const probe = new Audio();
      probe.preload = 'metadata';
      let done = false;

      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        probe.src = '';
        probe.load();
        resolve({ ok, latencyMs: Date.now() - t0 });
      };

      const timer = setTimeout(() => finish(false), 4500);
      probe.addEventListener('loadedmetadata', () => finish(true), { once: true });
      probe.addEventListener('canplay', () => finish(true), { once: true });
      probe.addEventListener('error', () => finish(false), { once: true });
      probe.src = url;
    });
  }

  async function probeStation(station) {
    if (!station) return false;
    const urls = getOrderedUrls(station).slice(0, 3);
    for (let i = 0; i < urls.length; i++) {
      const res = await probeSingleUrl(urls[i]);
      recordUrlQos(station.id, urls[i], res.ok, res.latencyMs);
      if (res.ok) return true;
    }
    return false;
  }

  function applyHealthToDom(stationId, online) {
    document.querySelectorAll(`[data-id="${CSS.escape(stationId)}"]`).forEach(el => {
      el.classList.toggle('offline', !online);
      const dot = el.querySelector('.status-dot');
      if (dot) {
        dot.classList.remove('online', 'offline');
        dot.classList.add(online ? 'online' : 'offline');
        dot.title = online ? 'Online' : 'Offline';
      }
      const meta = el.querySelector('.row-meta');
      if (meta) {
        const existingPill = meta.querySelector('.offline-pill');
        if (!online && !existingPill) {
          const pill = document.createElement('span');
          pill.className = 'row-pill offline-pill';
          pill.textContent = 'OFFLINE';
          meta.insertBefore(pill, meta.children[1] || null);
        } else if (online && existingPill) {
          existingPill.remove();
        }
      }
    });
  }

  async function processHealthQueue() {
    if (state.healthRunning) return;
    state.healthRunning = true;
    while (state.healthQueue.length) {
      const batch = state.healthQueue.splice(0, 2);
      await Promise.all(batch.map(async (st) => {
        const ok = await probeStation(st);
        state.healthCache[st.id] = { online: ok, checkedAt: Date.now() };
        applyHealthToDom(st.id, ok);
      }));
    }
    state.healthRunning = false;
  }

  function scheduleHealthCheck(stations) {
    const now = Date.now();
    stations.slice(0, 25).forEach(st => {
      const cached = state.healthCache[st.id];
      if (!cached || (now - cached.checkedAt) > HEALTH_TTL_MS) {
        if (!state.healthQueue.some(q => q.id === st.id)) {
          state.healthQueue.push(st);
        }
      }
    });
    processHealthQueue();
  }

  setInterval(() => {
    const visibleIds = Array.from(document.querySelectorAll('.station-row, .station-card')).map(el => el.dataset.id);
    if (!visibleIds.length) return;
    const pool = [...state.romaniaStations, ...RadioCatalog.CURATED_ADFREE, ...state.favorites, ...state.searchResults];
    const toCheck = visibleIds
      .map(id => pool.find(s => s.id === id))
      .filter(Boolean);
    if (toCheck.length) scheduleHealthCheck(toCheck);
  }, HEALTH_TTL_MS);

  async function renderCurrentView(preserveFocus = true) {
    if (!preserveFocus) {
      document.getElementById('main-content').scrollTop = 0;
    }

    document.querySelectorAll('#genre-tabs .tag-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.cat === state.category);
    });

    els.contentArea.innerHTML = '';

    const catTitles = {
      romania: 'Top Romania (Public & Online)',
      house_trance: 'House / Trance',
      pop: 'Pop',
      chillout: 'Chillout / Chillstep',
      lounge_jazz: 'Lounge / Jazz',
      sleep: 'Sleep Music',
      adfree: 'Ad-Free • Ambient & Chill (SomaFM)',
      favorites: 'Your Favorite Stations'
    };
    els.viewSubtitle.textContent = catTitles[state.category] || 'Radio';

    if (state.category === 'romania') {
      els.contentArea.appendChild(renderSection('Top Romania', state.romaniaStations, 'list'));
    } else if (state.category === 'adfree') {
      els.contentArea.appendChild(renderSection('Ad-Free (SomaFM)', RadioCatalog.CURATED_ADFREE, 'grid'));
    } else if (state.category === 'favorites') {
      els.contentArea.appendChild(renderSection('Favorites', state.favorites, 'list'));
    } else {
      const cached = state.genreCache[state.category] || RadioCatalog.GENRE_SEEDS[state.category] || [];
      els.contentArea.appendChild(renderSection(catTitles[state.category], cached, 'list'));
      if (!state.genreCache[state.category]) {
        const loaded = await RadioCatalog.getGenreStations(state.category);
        state.genreCache[state.category] = loaded;
        if (state.category !== 'romania' && state.category !== 'adfree' && state.category !== 'favorites') {
          renderCurrentView(false);
        }
      }
    }

    if (!preserveFocus) {
      const firstCard = els.contentArea.querySelector('.focusable');
      if (firstCard && !document.querySelector('.focusable.focused')) {
        setFocus(firstCard);
      }
    }
  }

  // Sleep Timer
  function cycleSleepTimer() {
    const steps = [0, 15, 30, 60, 90];
    const nextIdx = (steps.indexOf(state.sleepMinutes) + 1) % steps.length;
    state.sleepMinutes = steps[nextIdx];
    clearTimeout(state.sleepTimeoutId);
    if (state.sleepMinutes === 0) {
      els.btnSleep.textContent = '⏱ Sleep: Off';
      els.sleepBadge.classList.add('hidden');
      showToast('Sleep Timer off');
    } else {
      state.sleepEndTime = Date.now() + state.sleepMinutes * 60000;
      els.btnSleep.textContent = `⏱ Sleep: ${state.sleepMinutes}m`;
      els.sleepBadge.textContent = `Sleep: ${state.sleepMinutes}m`;
      els.sleepBadge.classList.remove('hidden');
      showToast(`Sleep Timer set for ${state.sleepMinutes} min`);
      state.sleepTimeoutId = setTimeout(() => {
        audio.pause();
        state.sleepMinutes = 0;
        els.btnSleep.textContent = '⏱ Sleep: Off';
        els.sleepBadge.classList.add('hidden');
        showToast('Sleep Timer: Playback stopped');
      }, state.sleepMinutes * 60000);
    }
  }

  // OLED Screen Off / Ambient Mode (45s inactivity + progressive 30-min dim to pure black)
  let oledDimTimer = null;
  let oledMinutes = 0;

  function applyOledDim() {
    const darkness = Math.min(1, 0.15 + (oledMinutes / 30) * 0.85);
    els.oledOverlay.style.background = `rgba(0, 0, 0, ${darkness.toFixed(3)})`;
    // Gently dim the drifting clock box too in the last 10 minutes
    const boxOpacity = oledMinutes >= 20 ? Math.max(0.45, 1 - (oledMinutes - 20) * 0.05) : 1;
    els.oledDriftBox.style.opacity = String(boxOpacity.toFixed(2));
  }

  function enterOledMode() {
    if (state.oledMode) return;
    state.oledMode = true;
    oledMinutes = 0;
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.add('oled-active');
    els.oledOverlay.classList.remove('hidden');
    applyOledDim();
    driftOledBox();
    state.driftTimer = setInterval(driftOledBox, 15000);
    oledDimTimer = setInterval(() => {
      if (oledMinutes < 30) {
        oledMinutes += 1;
        applyOledDim();
      }
    }, 60000);
  }

  function exitOledMode() {
    if (!state.oledMode) return;
    state.oledMode = false;
    oledMinutes = 0;
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.remove('oled-active');
    els.oledOverlay.classList.add('hidden');
    els.oledOverlay.style.background = '';
    els.oledDriftBox.style.opacity = '';
    clearInterval(state.driftTimer);
    clearInterval(oledDimTimer);
    resetInactivityTimer();
  }

  function driftOledBox() {
    const x = Math.floor((Math.random() - 0.5) * 320);
    const y = Math.floor((Math.random() - 0.5) * 200);
    els.oledDriftBox.style.transform = `translate(${x}px, ${y}px)`;
  }

  function resetInactivityTimer() {
    clearTimeout(state.inactivityTimer);
    if (!state.isPlaying || state.oledMode) return;
    // Auto-enter OLED ambient mode after 45 seconds of no remote activity
    state.inactivityTimer = setTimeout(enterOledMode, 45000);
  }

  // Clock
  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const str = `${hh}:${mm}`;
    els.clockDisplay.textContent = str;
    els.oledClock.textContent = str;

    if (state.sleepMinutes > 0 && state.sleepEndTime > Date.now()) {
      const rem = Math.ceil((state.sleepEndTime - Date.now()) / 60000);
      els.sleepBadge.textContent = `Sleep: ${rem}m`;
    }
  }

  // Spatial D-pad Navigation (O(1) fast-path for station lists + smooth scroll)
  function setFocus(el) {
    if (!el) return;
    const prev = document.querySelector('.focusable.focused');
    if (prev && prev !== el) prev.classList.remove('focused');
    el.classList.add('focused');
    el.focus({ preventScroll: true });

    if (el.classList.contains('station-row') || el.classList.contains('station-card')) {
      const area = els.contentArea;
      if (area) {
        const targetTop = el.offsetTop - (area.clientHeight - el.offsetHeight) / 2;
        area.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        return;
      }
    }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  function moveFocus(direction) {
    const current = document.querySelector('.focusable.focused') || document.activeElement;

    // Fast-path O(1) for vertical list rows (avoids layout thrashing on TV CPU)
    if (current && current.classList && current.classList.contains('station-row')) {
      if (direction === 'down') {
        const nextRow = current.nextElementSibling;
        if (nextRow && nextRow.classList.contains('focusable')) {
          setFocus(nextRow);
          return;
        }
        setFocus(els.btnPlay);
        return;
      }
      if (direction === 'up') {
        const prevRow = current.previousElementSibling;
        if (prevRow && prevRow.classList.contains('focusable')) {
          setFocus(prevRow);
          return;
        }
        const activeChip = document.querySelector('#genre-tabs .tag-chip.active') || document.querySelector('#genre-tabs .tag-chip');
        if (activeChip) setFocus(activeChip);
        return;
      }
    }

    const all = Array.from(document.querySelectorAll('.focusable')).filter(el => el.offsetParent !== null);
    if (!all.length) return;
    if (!current || !all.includes(current)) {
      setFocus(all[0]);
      return;
    }

    const r1 = current.getBoundingClientRect();
    const cx1 = r1.left + r1.width / 2;
    const cy1 = r1.top + r1.height / 2;

    let best = null;
    let bestScore = Infinity;

    for (const cand of all) {
      if (cand === current) continue;
      const r2 = cand.getBoundingClientRect();
      const cx2 = r2.left + r2.width / 2;
      const cy2 = r2.top + r2.height / 2;

      const dx = cx2 - cx1;
      const dy = cy2 - cy1;

      if (direction === 'left' && dx >= -10) continue;
      if (direction === 'right' && dx <= 10) continue;
      if (direction === 'up' && dy >= -10) continue;
      if (direction === 'down' && dy <= 10) continue;

      const primary = (direction === 'left' || direction === 'right') ? Math.abs(dx) : Math.abs(dy);
      const secondary = (direction === 'left' || direction === 'right') ? Math.abs(dy) : Math.abs(dx);
      const score = primary + secondary * 2.4;

      if (score < bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    if (best) setFocus(best);
  }

  // Event Listeners
  document.addEventListener('click', (e) => {
    const focusable = e.target.closest('.focusable');
    if (focusable) setFocus(focusable);
  }, true);

  document.querySelectorAll('#genre-tabs .tag-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.cat !== 'favorites') state.prevCategory = btn.dataset.cat;
      state.category = btn.dataset.cat;
      renderCurrentView(true);
    });
  });

  els.btnPlay.addEventListener('click', togglePlayPause);
  els.btnPrev.addEventListener('click', () => playRelative(-1));
  els.btnNext.addEventListener('click', () => playRelative(1));
  els.btnFav.addEventListener('click', () => toggleFavorite());
  function applyLayoutMode(full) {
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.toggle('layout-full', full);
    if (els.btnLayout) els.btnLayout.textContent = full ? 'View: Full' : 'View: Split';
    try { localStorage.setItem(STORAGE_LAYOUT, full ? 'full' : 'split'); } catch (e) {}
  }

  if (els.btnLayout) {
    els.btnLayout.addEventListener('click', () => {
      const appEl = document.getElementById('app');
      const nextFull = !(appEl && appEl.classList.contains('layout-full'));
      applyLayoutMode(nextFull);
    });
  }

  if (els.btnTheme) {
    els.btnTheme.addEventListener('click', () => {
      if (!window.PixelScene) return;
      const st = window.PixelScene.cycleMode();
      updateThemeUI(st);
      showToast(st.mode === 'auto' ? `Theme: Auto (${st.detail})` : `Theme: ${st.label}`);
    });
  }
  els.btnSleep.addEventListener('click', cycleSleepTimer);
  els.btnOledBar.addEventListener('click', enterOledMode);
  els.oledOverlay.addEventListener('click', exitOledMode);

  window.addEventListener('keydown', (e) => {
    resetInactivityTimer();

    if (state.oledMode) {
      e.preventDefault();
      if (e.keyCode === 13) {
        togglePlayPause();
      } else {
        exitOledMode();
      }
      return;
    }

    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' && e.keyCode === 13) {
      els.searchSubmit.click();
      return;
    }

    switch (e.keyCode) {
      case 37: e.preventDefault(); moveFocus('left'); break;
      case 38: e.preventDefault(); moveFocus('up'); break;
      case 39: e.preventDefault(); moveFocus('right'); break;
      case 40: e.preventDefault(); moveFocus('down'); break;
      case 13: {
        const focused = document.querySelector('.focusable.focused');
        if (focused) {
          e.preventDefault();
          focused.click();
        }
        break;
      }
      case 461: // webOS Back
      case 27:  // Escape
        if (state.category !== 'romania') {
          e.preventDefault();
          state.category = 'romania';
          renderCurrentView(false);
        }
        break;
      case 403: // Red -> Toggle Favorites / Home
        e.preventDefault();
        state.category = (state.category === 'favorites') ? (state.prevCategory || 'romania') : 'favorites';
        renderCurrentView(false);
        break;
      case 404: // Green -> Play / Pause
        e.preventDefault();
        togglePlayPause();
        break;
      case 405: // Yellow -> Previous station
        e.preventDefault();
        playRelative(-1);
        break;
      case 406: // Blue -> Next station
        e.preventDefault();
        playRelative(1);
        break;
      case 415: // Play
      case 19:  // Pause
        e.preventDefault();
        togglePlayPause();
        break;
      case 412: // Rewind
        e.preventDefault();
        playRelative(-1);
        break;
      case 417: // FastForward
        e.preventDefault();
        playRelative(1);
        break;
    }
  });

  // Init
  async function init() {
    updateClock();
    setInterval(updateClock, 15000);

    try {
      applyLayoutMode(localStorage.getItem(STORAGE_LAYOUT) === 'full');
    } catch (e) {}

    if (window.PixelScene) {
      window.PixelScene.onChange(updateThemeUI);
      updateThemeUI();
    }

    const last = loadJSON(STORAGE_LAST, null);
    if (last) {
      state.currentStation = last;
      updatePlayerUI();
    }

    await renderCurrentView(false);
    const firstChip = document.querySelector('#genre-tabs .tag-chip');
    setFocus(firstChip);

    // Refresh Romania stations from Radio Browser API in background
    RadioCatalog.getRomaniaTop().then(list => {
      if (list && list.length) {
        state.romaniaStations = list;
        if (state.category === 'romania') {
          renderCurrentView(true);
        }
      }
    });
  }

  init();
})();
