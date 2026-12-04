(function () {
  var STORAGE_FAVS = 'radio_favs_v1';
  var STORAGE_RECENT = 'radio_recent_v1';
  var STORAGE_LAST = 'radio_last_v1';
  var STORAGE_QOS = 'radio_qos_v1';
  var STORAGE_LAYOUT = 'radio_layout_v1';
  var STORAGE_COUNTRY = 'viberadio_country_v1';

  var SVG_PLAY = '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.5L13.5 8 4 13.5V2.5z"/></svg>';
  var SVG_PAUSE = '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.8" width="3.2" height="10.4" rx="0.8"/><rect x="9.3" y="2.8" width="3.2" height="10.4" rx="0.8"/></svg>';
  var SVG_HEART_EMPTY = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 13.4l-1-.9C3.6 9.5 1.8 7.8 1.8 5.6A3.2 3.2 0 0 1 5 2.4c1.1 0 2.2.5 3 1.4.8-.9 1.9-1.4 3-1.4a3.2 3.2 0 0 1 3.2 3.2c0 2.2-1.8 3.9-5.2 6.9l-1 .9z"/></svg>';
  var SVG_HEART_FULL = '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 13.8l-1.1-1C3.2 9.6 1.2 7.8 1.2 5.4A3.6 3.6 0 0 1 4.8 1.8c1.3 0 2.5.6 3.2 1.6.7-1 1.9-1.6 3.2-1.6a3.6 3.6 0 0 1 3.6 3.6c0 2.4-2 4.2-5.7 7.4L8 13.8z"/></svg>';

  var Logic = window.RadioLogic || null;
  var audio = document.getElementById('audio-player');
  var appEl = document.getElementById('app');
  var hls = null;

  var state = {
    country: loadStoredCountry(),
    category: 'top',
    prevCategory: 'top',
    countryModalOpen: false,
    currentStation: null,
    currentUrls: [],
    currentUrlIndex: 0,
    isPlaying: false,
    isMuted: false,
    favorites: loadJSON(STORAGE_FAVS, []),
    recent: loadJSON(STORAGE_RECENT, []),
    qosStore: loadJSON(STORAGE_QOS, {}),
    activeQueue: [],
    countryCache: {},
    genreCache: {},
    sleepMinutes: 0,
    sleepTimeoutId: null,
    sleepEndTime: 0,
    oledMode: false,
    inactivityTimer: null,
    driftTimer: null,
    healthCache: {},
    healthQueue: [],
    healthRunning: false
  };

  var els = {
    viewSubtitle: document.getElementById('view-subtitle'),
    contentArea: document.getElementById('content-area'),
    genrePanel: document.getElementById('genre-panel'),
    btnCountry: document.getElementById('btn-country'),
    countryCodeLabel: document.getElementById('country-code-label'),
    countryModal: document.getElementById('country-modal'),
    countryGrid: document.getElementById('country-grid'),
    weatherDisplay: document.getElementById('weather-display'),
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
    showcaseArt: document.getElementById('showcase-art'),
    showcaseTitle: document.getElementById('showcase-title'),
    showcaseSub: document.getElementById('showcase-sub'),
    showcaseStatus: document.getElementById('showcase-status'),
    showcaseLiveDot: document.getElementById('showcase-live-dot'),
    showcaseTheme: document.getElementById('showcase-theme'),
    eqBars: document.getElementById('eq-bars'),
    oledOverlay: document.getElementById('oled-overlay'),
    oledDriftBox: document.getElementById('oled-drift-box'),
    oledClock: document.getElementById('oled-clock'),
    oledEq: document.getElementById('oled-eq'),
    oledStation: document.getElementById('oled-station'),
    oledGenre: document.getElementById('oled-genre'),
    oledSceneLabel: document.getElementById('oled-scene-label'),
    clockDisplay: document.getElementById('clock-display'),
    sleepBadge: document.getElementById('sleep-badge'),
    toast: document.getElementById('toast')
  };

  function getSupportedCountryCodes() {
    var list = (window.RadioCatalog && Array.isArray(RadioCatalog.POPULAR_COUNTRIES)) ? RadioCatalog.POPULAR_COUNTRIES : [];
    return list.map(function (c) { return c.code; });
  }

  function loadStoredCountry() {
    try {
      var raw = localStorage.getItem(STORAGE_COUNTRY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.code) {
          var supported = getSupportedCountryCodes();
          return (Logic && typeof Logic.normalizeCountryCode === 'function')
            ? Logic.normalizeCountryCode(parsed.code, supported)
            : String(parsed.code).toUpperCase();
        }
      }
    } catch (e) {}
    return 'GLOBAL';
  }

  function getCountryMeta(code) {
    var list = (window.RadioCatalog && Array.isArray(RadioCatalog.POPULAR_COUNTRIES)) ? RadioCatalog.POPULAR_COUNTRIES : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].code === code) return list[i];
    }
    return { code: 'GLOBAL', name: 'Global', label: 'Global Top' };
  }

  function getCountrySeedFallback(countryCode, mode) {
    var intl = (window.RadioCatalog && RadioCatalog.CURATED_INTL) ? RadioCatalog.CURATED_INTL : {};
    var base = intl[countryCode] || (countryCode === 'RO' ? RadioCatalog.CURATED_ROMANIA : []);
    if (!base.length) {
      base = [].concat(
        intl.US || [],
        intl.GB || [],
        intl.DE || [],
        intl.FR || [],
        (RadioCatalog.CURATED_ROMANIA || []).slice(0, 4)
      );
    }
    if (Logic && typeof Logic.filterStationsByMode === 'function') {
      var filtered = Logic.filterStationsByMode(base, mode);
      return filtered.length ? filtered : base;
    }
    return base;
  }

  function getCurrentFallbackQueue() {
    var cacheKey = state.country + '_' + state.category;
    if (state.countryCache[cacheKey] && state.countryCache[cacheKey].length) {
      return state.countryCache[cacheKey];
    }
    if (state.activeQueue && state.activeQueue.length) {
      return state.activeQueue;
    }
    var topKey = state.country + '_top';
    if (state.countryCache[topKey] && state.countryCache[topKey].length) {
      return state.countryCache[topKey];
    }
    return getCountrySeedFallback(state.country, 'top');
  }

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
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
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      els.toast.classList.add('hidden');
    }, 2400);
  }

  function getInitials(name) {
    var words = (name || 'R').trim().split(/\s+/);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return words[0].slice(0, 2).toUpperCase();
  }

  function formatTags(tags, maxItems) {
    if (Logic && typeof Logic.formatStationMeta === 'function') {
      return Logic.formatStationMeta(tags, maxItems);
    }
    return tags || 'Live Stream';
  }

  function formatIndex(idx) {
    if (Logic && typeof Logic.formatChannelNumber === 'function') {
      return Logic.formatChannelNumber(idx);
    }
    return String(idx + 1);
  }

  function getGenreSvg(tags, size) {
    var sz = size || 22;
    var t = (tags || '').toLowerCase();
    if (t.indexOf('sleep') !== -1 || t.indexOf('ambient') !== -1 || t.indexOf('drone') !== -1) {
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/></svg>';
    }
    if (t.indexOf('house') !== -1 || t.indexOf('trance') !== -1 || t.indexOf('dance') !== -1 || t.indexOf('club') !== -1) {
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="rgba(255,255,255,0.9)" aria-hidden="true"><rect x="4" y="11" width="3" height="9" rx="1"/><rect x="10.5" y="5" width="3" height="15" rx="1"/><rect x="17" y="8" width="3" height="12" rx="1"/></svg>';
    }
    if (t.indexOf('jazz') !== -1 || t.indexOf('lounge') !== -1) {
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/></svg>';
    }
    if (t.indexOf('chill') !== -1) {
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 15c2-4 4-4 6 0s4 4 6 0 4-4 4 0"/><path d="M4 10c2-4 4-4 6 0s4 4 6 0 4-4 4 0" opacity="0.55"/></svg>';
    }
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="rgba(255,255,255,0.9)"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7"/><path d="M5.5 18.5a9.2 9.2 0 0 1 0-13M18.5 5.5a9.2 9.2 0 0 1 0 13" opacity="0.55"/></svg>';
  }

  function hashColor(str) {
    var palette = ['#1f7a5c', '#2b5ea8', '#6842a8', '#b82552', '#c85a17', '#1e7874', '#384ea8', '#8c435a'];
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return palette[Math.abs(h) % palette.length];
  }

  function isFavorite(station) {
    return Boolean(station && state.favorites.some(function (f) { return f.id === station.id; }));
  }

  function toggleFavorite(station) {
    var target = station || state.currentStation;
    if (!target) {
      showToast('Select a station first');
      return;
    }
    var result = Logic && typeof Logic.toggleFavoriteList === 'function'
      ? Logic.toggleFavoriteList(state.favorites, target)
      : (function () {
          var next = state.favorites.slice();
          var idx = next.findIndex(function (f) { return f.id === target.id; });
          if (idx >= 0) {
            next.splice(idx, 1);
            return { favorites: next, added: false };
          }
          next.unshift(target);
          return { favorites: next, added: true };
        })();

    state.favorites = result.favorites;
    showToast((result.added ? 'Saved to Favorites · ' : 'Removed from Favorites · ') + target.name);
    saveJSON(STORAGE_FAVS, state.favorites);
    updatePlayerUI();
    syncRowFavoriteIndicators(target.id, result.added);
    if (state.category === 'favorites') {
      renderCurrentView(false);
    }
  }

  function syncRowFavoriteIndicators(stationId, favState) {
    if (!stationId) return;
    document.querySelectorAll('[data-id="' + CSS.escape(stationId) + '"]').forEach(function (el) {
      var favEl = el.querySelector('.row-fav');
      if (favEl) {
        favEl.classList.toggle('active', favState);
        favEl.textContent = favState ? '♥' : '♡';
      }
      var artWrap = el.querySelector('.card-art-wrap');
      if (artWrap) {
        var existingDot = artWrap.querySelector('.card-fav-dot');
        if (favState && !existingDot) {
          var dot = document.createElement('span');
          dot.className = 'card-fav-dot';
          dot.textContent = '♥';
          artWrap.appendChild(dot);
        } else if (!favState && existingDot) {
          existingDot.remove();
        }
      }
    });
  }

  function getOrderedUrls(station) {
    var raw = (RadioCatalog.getCandidateUrls ? RadioCatalog.getCandidateUrls(station) : [station.url, station.fallbackUrl]).filter(Boolean);
    var rec = state.qosStore[station.id];
    if (Logic && typeof Logic.orderCandidateUrls === 'function') {
      return Logic.orderCandidateUrls(raw, rec);
    }
    return raw;
  }

  function recordUrlQos(stationId, url, ok, latencyMs) {
    if (!stationId || !url) return;
    var now = Date.now();
    var rec = state.qosStore[stationId] || { okCount: 0, failCount: 0, urlStats: {} };
    var uStat = rec.urlStats[url] || { ok: 0, fail: 0, latencyMs: 0 };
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
    var url = state.currentUrls[idx];
    if (!url) return false;
    state.currentUrlIndex = idx;

    if (hls) {
      hls.destroy();
      hls = null;
    }
    audio.pause();
    audio.removeAttribute('src');
    audio.load();

    var isHls = url.toLowerCase().indexOf('.m3u8') !== -1;
    if (isHls && window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(audio);
      hls.on(Hls.Events.MANIFEST_PARSED, function () {
        audio.play().catch(function () {});
      });
      hls.on(Hls.Events.ERROR, function (_, data) {
        if (data && data.fatal) handlePlaybackError(station);
      });
    } else {
      audio.src = url;
      audio.play().catch(function () {});
    }
    return true;
  }

  function playStation(station, queueList) {
    if (!station) return;
    var urls = getOrderedUrls(station);
    if (!urls.length) return;
    if (Array.isArray(queueList) && queueList.length) {
      state.activeQueue = queueList;
    }

    state.currentStation = station;
    state.currentUrls = urls;
    state.currentUrlIndex = 0;
    saveJSON(STORAGE_LAST, station);

    state.recent = [station].concat(state.recent.filter(function (r) { return r.id !== station.id; })).slice(0, 12);
    saveJSON(STORAGE_RECENT, state.recent);

    startStreamAtIndex(station, 0);

    state.isPlaying = true;
    window.__radioIsPlaying = true;
    updatePlayerUI();
    highlightPlayingCards();
    resetInactivityTimer();
  }

  function markStationUnavailable(station) {
    state.healthCache[station.id] = { online: false, checkedAt: Date.now() };
    applyHealthToDom(station.id, false);
    state.isPlaying = false;
    window.__radioIsPlaying = false;
    updatePlayerUI();
    highlightPlayingCards();
    showToast('Stream unavailable · ' + station.name);
  }

  function handlePlaybackError(station) {
    var failedUrl = state.currentUrls[state.currentUrlIndex];
    recordUrlQos(station.id, failedUrl, false);

    var nextIdx = state.currentUrlIndex + 1;
    if (nextIdx < state.currentUrls.length) {
      showToast('Switching mirror (' + (nextIdx + 1) + '/' + state.currentUrls.length + ') · ' + station.name);
      startStreamAtIndex(station, nextIdx);
      return;
    }

    // Level 2 Live Rescue Fallback: query Radio Browser for a fresh alternate mirror once
    if (!station._rescued && RadioCatalog && typeof RadioCatalog.rescueStationStreams === 'function') {
      station._rescued = true;
      showToast('Searching backup stream · ' + station.name);
      RadioCatalog.rescueStationStreams(station).then(function (freshUrls) {
        var added = [];
        for (var i = 0; i < freshUrls.length; i++) {
          if (state.currentUrls.indexOf(freshUrls[i]) === -1) {
            state.currentUrls.push(freshUrls[i]);
            added.push(freshUrls[i]);
          }
        }
        if (added.length && state.currentStation && state.currentStation.id === station.id) {
          showToast('Backup stream found · ' + station.name);
          startStreamAtIndex(station, state.currentUrlIndex + 1);
          return;
        }
        markStationUnavailable(station);
      }).catch(function () {
        markStationUnavailable(station);
      });
      return;
    }

    markStationUnavailable(station);
  }

  audio.addEventListener('playing', function () {
    state.isPlaying = true;
    window.__radioIsPlaying = true;
    if (state.currentStation) {
      var activeUrl = state.currentUrls[state.currentUrlIndex];
      recordUrlQos(state.currentStation.id, activeUrl, true);
      state.healthCache[state.currentStation.id] = { online: true, checkedAt: Date.now(), bestUrl: activeUrl };
      applyHealthToDom(state.currentStation.id, true);
    }
    updatePlayerUI();
    highlightPlayingCards();
  });

  audio.addEventListener('pause', function () {
    state.isPlaying = false;
    window.__radioIsPlaying = false;
    updatePlayerUI();
    highlightPlayingCards();
  });

  audio.addEventListener('error', function () {
    if (state.currentStation && state.isPlaying) {
      handlePlaybackError(state.currentStation);
    }
  });

  function togglePlayPause() {
    if (!state.currentStation) {
      var queue = getCurrentFallbackQueue();
      var first = queue[0] || RadioCatalog.CURATED_ADFREE[0];
      if (first) playStation(first, queue);
      return;
    }
    if (state.isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(function () {
        playStation(state.currentStation);
      });
    }
  }

  function playRelative(delta) {
    var queue = state.activeQueue.length ? state.activeQueue : getCurrentFallbackQueue();
    if (!queue.length) return;
    if (!state.currentStation) {
      playStation(queue[0], queue);
      return;
    }
    var nextIdx = Logic && typeof Logic.findNextPlayableIndex === 'function'
      ? Logic.findNextPlayableIndex(queue, state.currentStation.id, delta, state.healthCache)
      : 0;
    if (nextIdx >= 0 && queue[nextIdx]) {
      playStation(queue[nextIdx], queue);
    }
  }

  function updateCountryUI() {
    var meta = getCountryMeta(state.country);
    if (els.countryCodeLabel) {
      els.countryCodeLabel.textContent = meta.code;
    }
    if (els.btnCountry) {
      els.btnCountry.setAttribute('aria-label', 'Country: ' + meta.name + '. Press OK to change.');
    }
    if (appEl) {
      appEl.setAttribute('data-country', meta.code);
    }
  }

  function renderCountryPicker() {
    if (!els.countryGrid) return;
    var countries = (window.RadioCatalog && Array.isArray(RadioCatalog.POPULAR_COUNTRIES)) ? RadioCatalog.POPULAR_COUNTRIES : [];
    els.countryGrid.innerHTML = '';
    countries.forEach(function (item, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var isSelected = item.code === state.country;
      btn.className = 'country-option focusable' + (isSelected ? ' active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      btn.dataset.code = item.code;
      btn.dataset.index = String(idx);
      btn.dataset.group = 'country-modal';
      btn.innerHTML =
        '<div class="country-option-main">' +
          '<span class="country-option-label">' + escapeHtml(item.label || item.name) + '</span>' +
          '<span class="country-option-code">' + escapeHtml(item.code) + '</span>' +
        '</div>' +
        (isSelected ? '<span class="country-option-check" aria-hidden="true">✓</span>' : '');
      btn.addEventListener('click', function () {
        selectCountry(item.code, true);
      });
      els.countryGrid.appendChild(btn);
    });
  }

  function openCountryModal() {
    if (!els.countryModal || state.countryModalOpen) return;
    state.countryModalOpen = true;
    renderCountryPicker();
    els.countryModal.classList.remove('hidden');
    if (els.btnCountry) els.btnCountry.setAttribute('aria-expanded', 'true');
    var activeOpt = els.countryGrid.querySelector('.country-option.active') || els.countryGrid.querySelector('.country-option');
    if (activeOpt) setFocus(activeOpt);
  }

  function closeCountryModal(focusTarget) {
    if (!els.countryModal || !state.countryModalOpen) return;
    state.countryModalOpen = false;
    els.countryModal.classList.add('hidden');
    if (els.btnCountry) els.btnCountry.setAttribute('aria-expanded', 'false');
    var target = focusTarget || els.btnCountry || document.querySelector('#genre-tabs .tag-chip.active');
    if (target) setFocus(target);
  }

  function selectCountry(code, fromUser) {
    var supported = getSupportedCountryCodes();
    var normalized = (Logic && typeof Logic.normalizeCountryCode === 'function')
      ? Logic.normalizeCountryCode(code, supported)
      : (code || 'GLOBAL');
    var meta = getCountryMeta(normalized);
    var changed = state.country !== normalized;
    state.country = normalized;

    try {
      localStorage.setItem(STORAGE_COUNTRY, JSON.stringify({ code: normalized, ts: Date.now() }));
    } catch (e) {}

    updateCountryUI();

    if (fromUser) {
      var isCountryCat = state.category === 'top' || state.category === 'music' || state.category === 'news';
      if (!isCountryCat) {
        state.prevCategory = 'top';
        state.category = 'top';
      }
      var activeChip = document.querySelector('#genre-tabs .tag-chip[data-cat="' + state.category + '"]') ||
                       document.querySelector('#genre-tabs .tag-chip.active');
      closeCountryModal(activeChip);
      showToast('Country · ' + (meta.label || meta.name) + ' (' + meta.code + ')');
      renderCurrentView(true);
    } else if (changed) {
      renderCurrentView(true);
    }
  }

  function applyLayoutMode(full) {
    if (appEl) appEl.classList.toggle('layout-full', full);
    if (els.btnLayout) els.btnLayout.textContent = full ? 'View: Full' : 'View: Split';
    try { localStorage.setItem(STORAGE_LAYOUT, full ? 'full' : 'split'); } catch (e) {}
  }

  function updateThemeUI(info) {
    var st = info || (window.PixelScene && window.PixelScene.getState());
    if (!st) return;

    if (els.btnTheme) {
      els.btnTheme.textContent = st.mode === 'auto'
        ? 'Scene: Auto'
        : ('Scene: ' + st.label);
    }
    if (els.showcaseTheme) {
      els.showcaseTheme.textContent = st.mode === 'auto'
        ? ('Auto · ' + st.detail)
        : ('Scene · ' + st.detail);
    }
    if (els.oledSceneLabel) {
      els.oledSceneLabel.textContent = st.detail || st.label;
    }
    if (els.weatherDisplay && st.env && st.env.temp !== null && typeof st.env.temp === 'number') {
      els.weatherDisplay.textContent = st.env.city + ' · ' + st.env.temp + '°C';
      els.weatherDisplay.classList.remove('hidden');
    }
    if (appEl) {
      appEl.setAttribute('data-scene', st.activeKey || 'auto');
    }
  }

  function renderArtInto(container, station) {
    if (!container) return;
    if (!station) {
      container.style.background = '#171a29';
      container.innerHTML = '<span class="art-initials">R</span>';
      return;
    }
    var bg = station.color || hashColor(station.name);
    var initials = escapeHtml(getInitials(station.name));
    if (station.favicon) {
      container.style.background = bg;
      container.innerHTML = '<img src="' + escapeHtml(station.favicon) + '" alt="' + escapeHtml(station.name) + '" onerror="this.parentElement.innerHTML=\'<span class=\\\'art-initials\\\'>' + initials + '</span>\'">';
    } else {
      container.style.background = 'linear-gradient(135deg,' + bg + ',#0b0e18)';
      container.innerHTML = '<span class="art-initials">' + initials + '</span>';
    }
  }

  function updatePlayerUI() {
    var s = state.currentStation;
    if (appEl) {
      appEl.setAttribute('data-playing', state.isPlaying ? 'true' : 'false');
    }
    if (!s) {
      els.playerName.textContent = 'Select a station';
      els.playerSub.textContent = 'OK = Play · Arrows = Navigate';
      els.playerLiveBadge.classList.add('hidden');
      els.btnPlay.innerHTML = SVG_PLAY;
      els.btnFav.classList.remove('fav-active');
      els.btnFav.innerHTML = SVG_HEART_EMPTY;
      renderArtInto(els.playerArt, null);
      renderArtInto(els.showcaseArt, null);
      if (els.showcaseTitle) els.showcaseTitle.textContent = 'Select a station';
      if (els.showcaseSub) els.showcaseSub.textContent = 'Press OK on any channel to listen';
      if (els.showcaseStatus) els.showcaseStatus.textContent = 'READY';
      if (els.showcaseLiveDot) els.showcaseLiveDot.classList.add('hidden');
      if (els.eqBars) els.eqBars.classList.remove('active');
      if (els.oledEq) els.oledEq.classList.remove('active');
      if (els.oledStation) els.oledStation.textContent = 'Ready to Listen';
      if (els.oledGenre) els.oledGenre.textContent = 'Select a station to start streaming';
      return;
    }

    var cleanMeta = formatTags(s.tags, 3);
    var origin = s.adFree ? 'Ad-Free' : (s.country || 'Live');

    els.playerName.textContent = s.name;
    els.playerSub.textContent = origin + ' · ' + cleanMeta;
    els.playerLiveBadge.classList.toggle('hidden', !state.isPlaying);
    els.btnPlay.innerHTML = state.isPlaying ? SVG_PAUSE : SVG_PLAY;

    if (els.showcaseTitle) els.showcaseTitle.textContent = s.name;
    if (els.showcaseSub) els.showcaseSub.textContent = origin + ' · ' + cleanMeta;
    if (els.showcaseStatus) {
      els.showcaseStatus.textContent = state.isPlaying
        ? (s.bitrate ? ('ON AIR · ' + s.bitrate + ' KBPS') : 'ON AIR')
        : 'PAUSED';
    }
    if (els.showcaseLiveDot) els.showcaseLiveDot.classList.toggle('hidden', !state.isPlaying);
    if (els.eqBars) els.eqBars.classList.toggle('active', state.isPlaying);
    if (els.oledEq) els.oledEq.classList.toggle('active', state.isPlaying);

    if (window.PixelScene) {
      window.PixelScene.setStationContext({ category: state.category, tags: s.tags, name: s.name });
    }

    var fav = isFavorite(s);
    els.btnFav.classList.toggle('fav-active', fav);
    els.btnFav.innerHTML = fav ? SVG_HEART_FULL : SVG_HEART_EMPTY;

    renderArtInto(els.playerArt, s);
    renderArtInto(els.showcaseArt, s);

    if (els.oledStation) els.oledStation.textContent = s.name;
    if (els.oledGenre) els.oledGenre.textContent = origin + ' · ' + cleanMeta;
  }

  function highlightPlayingCards() {
    var currentId = state.currentStation ? state.currentStation.id : null;
    document.querySelectorAll('.station-card, .station-row').forEach(function (card) {
      var isCurrent = card.dataset.id === currentId;
      card.classList.toggle('playing', isCurrent);

      if (card.classList.contains('station-row')) {
        var idxEl = card.querySelector('.row-index');
        if (idxEl) {
          if (isCurrent && state.isPlaying) {
            idxEl.innerHTML = '<span class="row-mini-eq" aria-hidden="true"><span></span><span></span><span></span></span>';
          } else {
            idxEl.textContent = formatIndex(Number(card.dataset.index || 0));
          }
        }
      } else if (card.classList.contains('station-card')) {
        var wrap = card.querySelector('.card-art-wrap');
        if (wrap) {
          var tag = wrap.querySelector('.card-playing-tag');
          if (isCurrent && state.isPlaying && !tag) {
            var span = document.createElement('span');
            span.className = 'card-playing-tag';
            span.textContent = 'ON AIR';
            wrap.appendChild(span);
          } else if ((!isCurrent || !state.isPlaying) && tag) {
            tag.remove();
          }
        }
      }
    });
  }

  function createStationCard(station, queueList) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'station-card focusable';
    var isCurrent = Boolean(state.currentStation && state.currentStation.id === station.id);
    if (isCurrent) btn.classList.add('playing');
    btn.dataset.id = station.id;
    btn.dataset.group = 'cards';
    btn.setAttribute('aria-label', 'Play ' + station.name);

    var bg = station.color || hashColor(station.name);
    var svg = getGenreSvg(station.tags, 46);
    var favHtml = isFavorite(station) ? '<span class="card-fav-dot" aria-hidden="true">♥</span>' : '';
    var playingTag = (isCurrent && state.isPlaying) ? '<span class="card-playing-tag">ON AIR</span>' : '';

    var artHtml = station.favicon
      ? '<img class="card-art-img" src="' + escapeHtml(station.favicon) + '" loading="lazy" alt="' + escapeHtml(station.name) + '" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
        '<div class="card-art-fallback" style="display:none;background:linear-gradient(135deg,' + bg + ',#0b0e18)">' + svg + '</div>'
      : '<div class="card-art-fallback" style="background:linear-gradient(135deg,' + bg + ',#0b0e18)">' + svg + '</div>';

    btn.innerHTML =
      '<div class="card-art-wrap">' +
        artHtml +
        playingTag +
        favHtml +
      '</div>' +
      '<div class="card-title">' + escapeHtml(station.name) + '</div>' +
      '<div class="card-sub">' + escapeHtml(formatTags(station.tags, 2)) + '</div>';

    btn.addEventListener('click', function () {
      playStation(station, queueList);
    });
    return btn;
  }

  function createStationRow(station, index, queueList) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'station-row focusable';
    var isCurrent = Boolean(state.currentStation && state.currentStation.id === station.id);
    if (isCurrent) btn.classList.add('playing');
    btn.dataset.id = station.id;
    btn.dataset.index = String(index);
    btn.dataset.group = 'cards';

    var bg = station.color || hashColor(station.name);
    var svg = getGenreSvg(station.tags, 19);
    var fav = isFavorite(station);
    var originText = station.adFree ? 'AD-FREE' : (station.country || 'LIVE');
    var originClass = station.adFree ? 'row-origin adfree' : 'row-origin';
    var health = state.healthCache[station.id];
    var isOffline = Boolean(health && health.online === false);
    if (isOffline) btn.classList.add('offline');
    var statusDotClass = !health ? 'status-dot' : (health.online ? 'status-dot online' : 'status-dot offline');

    var artHtml = station.favicon
      ? '<img src="' + escapeHtml(station.favicon) + '" loading="lazy" decoding="async" alt="" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
        '<div style="display:none;width:100%;height:100%;align-items:center;justify-content:center;background:linear-gradient(135deg,' + bg + ',#0b0e18)">' + svg + '</div>'
      : '<div style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;background:linear-gradient(135deg,' + bg + ',#0b0e18)">' + svg + '</div>';

    var idxHtml = (isCurrent && state.isPlaying)
      ? '<span class="row-mini-eq" aria-hidden="true"><span></span><span></span><span></span></span>'
      : formatIndex(index);

    btn.innerHTML =
      '<span class="row-index">' + idxHtml + '</span>' +
      '<div class="row-art">' + artHtml + '</div>' +
      '<div class="row-info">' +
        '<div class="row-title">' + escapeHtml(station.name) + '</div>' +
        '<div class="row-tags">' + escapeHtml(formatTags(station.tags, 3)) + '</div>' +
      '</div>' +
      '<div class="row-meta">' +
        '<span class="' + statusDotClass + '" title="' + (!health ? 'Checking stream' : (health.online ? 'Online' : 'Offline')) + '"></span>' +
        (isOffline ? '<span class="row-offline-text">OFFLINE</span>' : '') +
        (station.bitrate ? '<span class="row-spec">' + station.bitrate + 'k</span>' : '') +
        '<span class="' + originClass + '">' + escapeHtml(originText) + '</span>' +
      '</div>' +
      '<span class="row-fav ' + (fav ? 'active' : '') + '" aria-hidden="true">' + (fav ? '♥' : '♡') + '</span>';

    btn.addEventListener('click', function () {
      playStation(station, queueList);
    });
    return btn;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function renderSection(title, stations, layout) {
    var mode = layout || 'list';
    var section = document.createElement('section');
    section.className = 'section-block';

    var header = document.createElement('div');
    header.className = 'section-header';
    header.innerHTML = '<h2 class="section-title">' + escapeHtml(title) + '</h2><span class="section-count">' + stations.length + ' channels</span>';
    section.appendChild(header);

    if (!stations.length) {
      var empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = state.category === 'favorites'
        ? 'No favorite stations yet. Press the heart button while listening to save channels here.'
        : 'No stations found in this category.';
      section.appendChild(empty);
      return section;
    }

    var container = document.createElement('div');
    if (mode === 'list') {
      container.className = 'stations-list';
      stations.forEach(function (st, idx) {
        container.appendChild(createStationRow(st, idx, stations));
      });
    } else {
      container.className = 'cards-grid';
      stations.forEach(function (st) {
        container.appendChild(createStationCard(st, stations));
      });
    }
    section.appendChild(container);
    scheduleHealthCheck(stations);
    return section;
  }

  // Automatic & recurrent multi-stream QoS health check (5 min TTL)
  var HEALTH_TTL_MS = 5 * 60 * 1000;

  function probeSingleUrl(url) {
    return new Promise(function (resolve) {
      if (!url) return resolve({ ok: false, latencyMs: 9999 });
      var t0 = Date.now();
      if (url.toLowerCase().indexOf('.m3u8') !== -1) {
        fetch(url, { method: 'GET', mode: 'no-cors' })
          .then(function () { resolve({ ok: true, latencyMs: Date.now() - t0 }); })
          .catch(function () { resolve({ ok: false, latencyMs: 9999 }); });
        return;
      }

      var probe = new Audio();
      probe.preload = 'metadata';
      var done = false;

      var finish = function (ok) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        probe.src = '';
        probe.load();
        resolve({ ok: ok, latencyMs: Date.now() - t0 });
      };

      var timer = setTimeout(function () { finish(false); }, 4500);
      probe.addEventListener('loadedmetadata', function () { finish(true); }, { once: true });
      probe.addEventListener('canplay', function () { finish(true); }, { once: true });
      probe.addEventListener('error', function () { finish(false); }, { once: true });
      probe.src = url;
    });
  }

  async function probeStation(station) {
    if (!station) return false;
    var urls = getOrderedUrls(station).slice(0, 3);
    for (var i = 0; i < urls.length; i++) {
      var res = await probeSingleUrl(urls[i]);
      recordUrlQos(station.id, urls[i], res.ok, res.latencyMs);
      if (res.ok) return true;
    }
    return false;
  }

  function applyHealthToDom(stationId, online) {
    document.querySelectorAll('[data-id="' + CSS.escape(stationId) + '"]').forEach(function (el) {
      el.classList.toggle('offline', !online);
      var dot = el.querySelector('.status-dot');
      if (dot) {
        dot.classList.remove('online', 'offline');
        dot.classList.add(online ? 'online' : 'offline');
        dot.title = online ? 'Online' : 'Offline';
      }
      var meta = el.querySelector('.row-meta');
      if (meta) {
        var existingLabel = meta.querySelector('.row-offline-text');
        if (!online && !existingLabel) {
          var label = document.createElement('span');
          label.className = 'row-offline-text';
          label.textContent = 'OFFLINE';
          meta.insertBefore(label, meta.children[1] || null);
        } else if (online && existingLabel) {
          existingLabel.remove();
        }
      }
    });
  }

  async function processHealthQueue() {
    if (state.healthRunning) return;
    state.healthRunning = true;
    while (state.healthQueue.length) {
      var batch = state.healthQueue.splice(0, 2);
      await Promise.all(batch.map(async function (st) {
        var ok = await probeStation(st);
        state.healthCache[st.id] = { online: ok, checkedAt: Date.now() };
        applyHealthToDom(st.id, ok);
      }));
    }
    state.healthRunning = false;
  }

  var bootHealthReady = false;
  var pendingBootStations = null;

  function scheduleHealthCheck(stations) {
    if (!bootHealthReady) {
      pendingBootStations = stations;
      return;
    }
    var now = Date.now();
    stations.slice(0, 25).forEach(function (st) {
      var cached = state.healthCache[st.id];
      if (!cached || (now - cached.checkedAt) > HEALTH_TTL_MS) {
        if (!state.healthQueue.some(function (q) { return q.id === st.id; })) {
          state.healthQueue.push(st);
        }
      }
    });
    processHealthQueue();
  }

  setTimeout(function () {
    bootHealthReady = true;
    if (pendingBootStations && pendingBootStations.length) {
      var queued = pendingBootStations;
      pendingBootStations = null;
      scheduleHealthCheck(queued);
    }
  }, 1800);

  setInterval(function () {
    var visibleIds = Array.from(document.querySelectorAll('.station-row, .station-card')).map(function (el) { return el.dataset.id; });
    if (!visibleIds.length) return;
    var pool = [].concat(RadioCatalog.CURATED_ADFREE, state.favorites, state.activeQueue);
    Object.keys(state.countryCache).forEach(function (k) {
      if (Array.isArray(state.countryCache[k])) pool = pool.concat(state.countryCache[k]);
    });
    Object.keys(state.genreCache).forEach(function (k) {
      if (Array.isArray(state.genreCache[k])) pool = pool.concat(state.genreCache[k]);
    });
    var toCheck = visibleIds
      .map(function (id) { return pool.find(function (s) { return s.id === id; }); })
      .filter(Boolean);
    if (toCheck.length) scheduleHealthCheck(toCheck);
  }, HEALTH_TTL_MS);

  function loadGenreCategory(catKey, countryCode) {
    if (catKey === 'electronic') {
      return RadioCatalog.getGenreStations('house_trance', countryCode);
    }
    if (catKey === 'chill_jazz') {
      return Promise.all([
        RadioCatalog.getGenreStations('chillout', countryCode),
        RadioCatalog.getGenreStations('lounge_jazz', countryCode)
      ]).then(function (lists) {
        if (Logic && typeof Logic.mergeStationCatalogs === 'function') {
          return Logic.mergeStationCatalogs(lists[0], lists[1], 24);
        }
        return (lists[0] || []).concat(lists[1] || []).slice(0, 24);
      });
    }
    return RadioCatalog.getGenreStations(catKey, countryCode);
  }

  function getGenreSeedFallback(catKey) {
    if (catKey === 'electronic') return RadioCatalog.GENRE_SEEDS.house_trance || [];
    if (catKey === 'chill_jazz') {
      var chill = RadioCatalog.GENRE_SEEDS.chillout || [];
      var jazz = RadioCatalog.GENRE_SEEDS.lounge_jazz || [];
      if (Logic && typeof Logic.mergeStationCatalogs === 'function') {
        return Logic.mergeStationCatalogs(chill, jazz, 20);
      }
      return chill.concat(jazz);
    }
    return RadioCatalog.GENRE_SEEDS[catKey] || [];
  }

  async function renderCurrentView(preserveFocus) {
    var keepFocus = preserveFocus !== false;
    if (!keepFocus) {
      els.contentArea.scrollTop = 0;
    }

    if (appEl) {
      appEl.setAttribute('data-category', state.category);
    }

    document.querySelectorAll('#genre-tabs .tag-chip').forEach(function (c) {
      var active = c.dataset.cat === state.category;
      c.classList.toggle('active', active);
      c.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    els.contentArea.innerHTML = '';

    var cMeta = getCountryMeta(state.country);
    var countryLabel = cMeta.code === 'GLOBAL' ? 'Global' : (cMeta.label || cMeta.name);
    var catTitles = {
      top: cMeta.code === 'GLOBAL' ? 'Global Top' : ('Top · ' + countryLabel),
      music: 'Music · ' + countryLabel,
      news: 'News & Talk · ' + countryLabel,
      electronic: 'Electronic · House & Trance',
      chill_jazz: 'Chillout & Jazz',
      adfree: 'Ad-Free · SomaFM Curated',
      favorites: 'Saved Favorites'
    };
    els.viewSubtitle.textContent = catTitles[state.category] || 'VibeRadio';

    if (state.category === 'top' || state.category === 'music' || state.category === 'news') {
      var reqCountry = state.country;
      var reqMode = state.category;
      var cKey = reqCountry + '_' + reqMode;
      var cachedCountry = state.countryCache[cKey];
      var displayList = cachedCountry || getCountrySeedFallback(reqCountry, reqMode);
      els.contentArea.appendChild(renderSection(catTitles[reqMode], displayList, 'list'));

      if (!cachedCountry) {
        var fetched = await RadioCatalog.getCountryStations(reqCountry, reqMode);
        state.countryCache[cKey] = fetched;
        if (state.country === reqCountry && state.category === reqMode) {
          renderCurrentView(true);
        }
      }
    } else if (state.category === 'adfree') {
      els.contentArea.appendChild(renderSection('Ad-Free · SomaFM', RadioCatalog.CURATED_ADFREE, 'grid'));
    } else if (state.category === 'favorites') {
      els.contentArea.appendChild(renderSection('Favorites', state.favorites, 'list'));
    } else {
      var reqCat = state.category;
      var reqCC = state.country;
      var gKey = reqCat + '_' + reqCC;
      var cachedGenre = state.genreCache[gKey];
      var genreDisplay = cachedGenre || getGenreSeedFallback(reqCat);
      els.contentArea.appendChild(renderSection(catTitles[reqCat] || reqCat, genreDisplay, 'list'));
      if (!cachedGenre) {
        var loaded = await loadGenreCategory(reqCat, reqCC);
        state.genreCache[gKey] = loaded;
        if (state.category === reqCat && state.country === reqCC) {
          renderCurrentView(true);
        }
      }
    }

    if (!keepFocus) {
      var firstCard = els.contentArea.querySelector('.focusable');
      if (firstCard && !document.querySelector('.focusable.focused')) {
        setFocus(firstCard);
      }
    }
  }

  // Sleep Timer
  function cycleSleepTimer() {
    state.sleepMinutes = Logic && typeof Logic.getNextSleepMinutes === 'function'
      ? Logic.getNextSleepMinutes(state.sleepMinutes)
      : 0;
    clearTimeout(state.sleepTimeoutId);
    if (state.sleepMinutes === 0) {
      els.btnSleep.textContent = 'Sleep: Off';
      els.sleepBadge.classList.add('hidden');
      showToast('Sleep timer disabled');
    } else {
      state.sleepEndTime = Date.now() + state.sleepMinutes * 60000;
      els.btnSleep.textContent = 'Sleep: ' + state.sleepMinutes + 'm';
      els.sleepBadge.textContent = 'Sleep · ' + state.sleepMinutes + 'm';
      els.sleepBadge.classList.remove('hidden');
      showToast('Sleep timer set · ' + state.sleepMinutes + ' min');
      state.sleepTimeoutId = setTimeout(function () {
        audio.pause();
        state.sleepMinutes = 0;
        els.btnSleep.textContent = 'Sleep: Off';
        els.sleepBadge.classList.add('hidden');
        showToast('Sleep timer ended · Playback paused');
      }, state.sleepMinutes * 60000);
    }
  }

  // OLED Screen Burn-In Protection / Ambient Mode (45s inactivity + 30-min progressive dim to #000000)
  var oledDimTimer = null;
  var oledMinutes = 0;

  function applyOledDim() {
    var dim = Logic && typeof Logic.computeOledDimState === 'function'
      ? Logic.computeOledDimState(oledMinutes)
      : { darkness: Math.min(1, 0.22 + (oledMinutes / 30) * 0.78), boxOpacity: 1 };
    window.__oledDeepDim = oledMinutes >= 15;
    els.oledOverlay.style.background = 'rgba(0, 0, 0, ' + dim.darkness.toFixed(3) + ')';
    els.oledDriftBox.style.opacity = String(dim.boxOpacity.toFixed(2));
  }

  function enterOledMode() {
    if (state.oledMode) return;
    state.oledMode = true;
    oledMinutes = 0;
    if (appEl) {
      appEl.classList.add('oled-active');
      appEl.setAttribute('data-oled', 'true');
    }
    els.oledOverlay.classList.remove('hidden');
    applyOledDim();
    driftOledBox();
    state.driftTimer = setInterval(driftOledBox, 15000);
    oledDimTimer = setInterval(function () {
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
    window.__oledDeepDim = false;
    if (appEl) {
      appEl.classList.remove('oled-active');
      appEl.setAttribute('data-oled', 'false');
    }
    els.oledOverlay.classList.add('hidden');
    els.oledOverlay.style.background = '';
    els.oledDriftBox.style.opacity = '';
    clearInterval(state.driftTimer);
    clearInterval(oledDimTimer);
    resetInactivityTimer();
  }

  function driftOledBox() {
    var x = Math.floor((Math.random() - 0.5) * 320);
    var y = Math.floor((Math.random() - 0.5) * 190);
    els.oledDriftBox.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
  }

  function resetInactivityTimer() {
    clearTimeout(state.inactivityTimer);
    if (!state.isPlaying || state.oledMode) return;
    state.inactivityTimer = setTimeout(enterOledMode, 45000);
  }

  // Clock
  function updateClock() {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    var str = hh + ':' + mm;
    els.clockDisplay.textContent = str;
    els.oledClock.textContent = str;

    if (state.sleepMinutes > 0 && state.sleepEndTime > Date.now()) {
      var rem = Math.ceil((state.sleepEndTime - Date.now()) / 60000);
      els.sleepBadge.textContent = 'Sleep · ' + rem + 'm';
    }
  }

  // Spatial D-pad Navigation (O(1) fast-path for lists & rails + centered smooth scroll)
  function setFocus(el) {
    if (!el) return;
    var prev = document.querySelector('.focusable.focused');
    if (prev && prev !== el) prev.classList.remove('focused');
    el.classList.add('focused');
    el.focus({ preventScroll: true });

    if (el.classList.contains('station-row') || el.classList.contains('station-card')) {
      var area = els.contentArea;
      if (area) {
        var targetTop = el.offsetTop - (area.clientHeight - el.offsetHeight) / 2;
        area.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        return;
      }
    }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  function moveFocus(direction) {
    var current = document.querySelector('.focusable.focused') || document.activeElement;

    // Focus trap inside Country Picker modal (4-column D-pad grid)
    if (state.countryModalOpen && els.countryGrid) {
      var opts = Array.prototype.slice.call(els.countryGrid.querySelectorAll('.country-option'));
      if (!opts.length) return;
      var cIdx = opts.indexOf(current);
      if (cIdx < 0) {
        setFocus(opts[0]);
        return;
      }
      var cols = 4;
      if (direction === 'right' && cIdx + 1 < opts.length) {
        setFocus(opts[cIdx + 1]);
      } else if (direction === 'left' && cIdx - 1 >= 0) {
        setFocus(opts[cIdx - 1]);
      } else if (direction === 'down') {
        if (cIdx + cols < opts.length) {
          setFocus(opts[cIdx + cols]);
        } else if (cIdx < opts.length - 1) {
          setFocus(opts[opts.length - 1]);
        }
      } else if (direction === 'up' && cIdx - cols >= 0) {
        setFocus(opts[cIdx - cols]);
      }
      return;
    }

    // Fast-path for Header Country Selector (#btn-country)
    if (current && current.id === 'btn-country') {
      if (direction === 'down') {
        var activeTabFromHeader = document.querySelector('#genre-tabs .tag-chip.active') ||
                                  document.querySelector('#genre-tabs .tag-chip');
        if (activeTabFromHeader) setFocus(activeTabFromHeader);
      }
      return;
    }

    // Fast-path for horizontal genre tab rail
    if (current && current.classList && current.classList.contains('tag-chip')) {
      if (direction === 'up' && els.btnCountry) {
        setFocus(els.btnCountry);
        return;
      }
      if (direction === 'left' || direction === 'right') {
        var sibling = direction === 'right' ? current.nextElementSibling : current.previousElementSibling;
        if (sibling && sibling.classList.contains('focusable')) {
          setFocus(sibling);
        }
        return;
      }
      if (direction === 'down') {
        var firstStation = els.contentArea.querySelector('.station-row.playing, .station-card.playing') ||
                           els.contentArea.querySelector('.focusable');
        setFocus(firstStation || els.btnPlay);
        return;
      }
    }

    // Fast-path O(1) for station rows (supports both 2-column Full View and 1-column Split View)
    if (current && current.classList && current.classList.contains('station-row')) {
      var isFullGrid = Boolean(appEl && appEl.classList.contains('layout-full'));
      if (isFullGrid && current.parentElement) {
        var rows = Array.prototype.slice.call(current.parentElement.children).filter(function (el) {
          return el.classList && el.classList.contains('focusable');
        });
        var rIdx = rows.indexOf(current);
        if (rIdx >= 0) {
          if (direction === 'right') {
            if (rIdx % 2 === 0 && rows[rIdx + 1]) setFocus(rows[rIdx + 1]);
            return;
          }
          if (direction === 'left') {
            if (rIdx % 2 === 1 && rows[rIdx - 1]) setFocus(rows[rIdx - 1]);
            return;
          }
          if (direction === 'down') {
            if (rows[rIdx + 2]) {
              setFocus(rows[rIdx + 2]);
            } else if (rIdx % 2 === 1 && rows[rIdx + 1]) {
              setFocus(rows[rIdx + 1]);
            } else {
              setFocus(els.btnPlay);
            }
            return;
          }
          if (direction === 'up') {
            if (rIdx - 2 >= 0) {
              setFocus(rows[rIdx - 2]);
            } else {
              var activeGridChip = document.querySelector('#genre-tabs .tag-chip.active') || document.querySelector('#genre-tabs .tag-chip');
              if (activeGridChip) setFocus(activeGridChip);
            }
            return;
          }
        }
      }

      if (direction === 'down') {
        var nextRow = current.nextElementSibling;
        if (nextRow && nextRow.classList.contains('focusable')) {
          setFocus(nextRow);
          return;
        }
        setFocus(els.btnPlay);
        return;
      }
      if (direction === 'up') {
        var prevRow = current.previousElementSibling;
        if (prevRow && prevRow.classList.contains('focusable')) {
          setFocus(prevRow);
          return;
        }
        var activeChip = document.querySelector('#genre-tabs .tag-chip.active') || document.querySelector('#genre-tabs .tag-chip');
        if (activeChip) setFocus(activeChip);
        return;
      }
      if (direction === 'right') {
        setFocus(els.btnTheme || els.btnPlay);
        return;
      }
    }

    // Fast-path for bottom transport bar
    if (current && current.dataset && current.dataset.group === 'player') {
      var playerBtns = Array.from(document.querySelectorAll('#player-bar .focusable')).filter(function (el) { return el.offsetParent !== null; });
      var pIdx = playerBtns.indexOf(current);
      if (direction === 'left' && pIdx > 0) {
        setFocus(playerBtns[pIdx - 1]);
        return;
      }
      if (direction === 'right' && pIdx >= 0 && pIdx < playerBtns.length - 1) {
        setFocus(playerBtns[pIdx + 1]);
        return;
      }
      if (direction === 'up') {
        var targetItem = els.contentArea.querySelector('.station-row.playing, .station-card.playing') ||
                         els.contentArea.querySelector('.focusable');
        var fallbackChip = document.querySelector('#genre-tabs .tag-chip.active');
        setFocus(targetItem || fallbackChip);
        return;
      }
    }

    // Geometric spatial fallback for card grids & cross-zone moves
    var all = Array.from(document.querySelectorAll('.focusable')).filter(function (el) { return el.offsetParent !== null; });
    if (!all.length) return;
    if (!current || all.indexOf(current) === -1) {
      setFocus(all[0]);
      return;
    }

    var r1 = current.getBoundingClientRect();
    var cx1 = r1.left + r1.width / 2;
    var cy1 = r1.top + r1.height / 2;

    var best = null;
    var bestScore = Infinity;

    for (var i = 0; i < all.length; i++) {
      var cand = all[i];
      if (cand === current) continue;
      var r2 = cand.getBoundingClientRect();
      var cx2 = r2.left + r2.width / 2;
      var cy2 = r2.top + r2.height / 2;

      var dx = cx2 - cx1;
      var dy = cy2 - cy1;

      if (direction === 'left' && dx >= -10) continue;
      if (direction === 'right' && dx <= 10) continue;
      if (direction === 'up' && dy >= -10) continue;
      if (direction === 'down' && dy <= 10) continue;

      var primary = (direction === 'left' || direction === 'right') ? Math.abs(dx) : Math.abs(dy);
      var secondary = (direction === 'left' || direction === 'right') ? Math.abs(dy) : Math.abs(dx);
      var score = primary + secondary * 2.4;

      if (score < bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    if (best) setFocus(best);
  }

  // Event Listeners
  document.addEventListener('click', function (e) {
    var focusable = e.target.closest('.focusable');
    if (focusable) setFocus(focusable);
  }, true);

  document.querySelectorAll('#genre-tabs .tag-chip').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.dataset.cat !== 'favorites') state.prevCategory = btn.dataset.cat;
      state.category = btn.dataset.cat;
      renderCurrentView(true);
    });
  });

  els.btnPlay.addEventListener('click', togglePlayPause);
  els.btnPrev.addEventListener('click', function () { playRelative(-1); });
  els.btnNext.addEventListener('click', function () { playRelative(1); });
  els.btnFav.addEventListener('click', function () { toggleFavorite(); });

  if (els.btnLayout) {
    els.btnLayout.addEventListener('click', function () {
      var nextFull = !(appEl && appEl.classList.contains('layout-full'));
      applyLayoutMode(nextFull);
      showToast(nextFull ? 'Layout · Full Screen' : 'Layout · Split Stage');
    });
  }

  if (els.btnTheme) {
    els.btnTheme.addEventListener('click', function () {
      if (!window.PixelScene) return;
      var st = window.PixelScene.cycleMode();
      updateThemeUI(st);
      showToast(st.mode === 'auto' ? ('Scene · Auto (' + st.detail + ')') : ('Scene · ' + st.label));
    });
  }

  els.btnSleep.addEventListener('click', cycleSleepTimer);
  els.btnOledBar.addEventListener('click', enterOledMode);
  els.oledOverlay.addEventListener('click', exitOledMode);

  if (els.btnCountry) {
    els.btnCountry.addEventListener('click', function () {
      if (state.countryModalOpen) {
        closeCountryModal(els.btnCountry);
      } else {
        openCountryModal();
      }
    });
  }

  if (els.countryModal) {
    els.countryModal.addEventListener('click', function (e) {
      if (e.target === els.countryModal) {
        closeCountryModal(els.btnCountry);
      }
    });
  }

  window.addEventListener('keydown', function (e) {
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

    if (state.countryModalOpen) {
      if (e.keyCode === 37) { e.preventDefault(); moveFocus('left'); return; }
      if (e.keyCode === 38) { e.preventDefault(); moveFocus('up'); return; }
      if (e.keyCode === 39) { e.preventDefault(); moveFocus('right'); return; }
      if (e.keyCode === 40) { e.preventDefault(); moveFocus('down'); return; }
      if (e.keyCode === 13) {
        var modalFocused = els.countryGrid && els.countryGrid.querySelector('.focusable.focused');
        if (modalFocused) {
          e.preventDefault();
          modalFocused.click();
        }
        return;
      }
      if (e.keyCode === 461 || e.keyCode === 27) {
        e.preventDefault();
        closeCountryModal(els.btnCountry);
        return;
      }
      return;
    }

    switch (e.keyCode) {
      case 37: e.preventDefault(); moveFocus('left'); break;
      case 38: e.preventDefault(); moveFocus('up'); break;
      case 39: e.preventDefault(); moveFocus('right'); break;
      case 40: e.preventDefault(); moveFocus('down'); break;
      case 13: {
        var focused = document.querySelector('.focusable.focused');
        if (focused) {
          e.preventDefault();
          focused.click();
        }
        break;
      }
      case 461: // webOS Back
      case 27:  // Escape
        if (state.category !== 'top') {
          e.preventDefault();
          state.category = 'top';
          renderCurrentView(false);
        }
        break;
      case 403: // Red -> Toggle Favorites / Home
        e.preventDefault();
        state.category = (state.category === 'favorites') ? (state.prevCategory || 'top') : 'favorites';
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
      var storedLayout = localStorage.getItem(STORAGE_LAYOUT);
      var initialFull = Logic && typeof Logic.resolveInitialLayoutMode === 'function'
        ? Logic.resolveInitialLayoutMode(storedLayout)
        : (storedLayout !== 'split');
      applyLayoutMode(initialFull);
    } catch (e) {
      applyLayoutMode(true);
    }

    updateCountryUI();

    if (window.PixelScene) {
      window.PixelScene.onChange(updateThemeUI);
      updateThemeUI();
    }

    var last = loadJSON(STORAGE_LAST, null);
    if (last) {
      state.currentStation = last;
    }
    updatePlayerUI();

    await renderCurrentView(false);
    var firstChip = document.querySelector('#genre-tabs .tag-chip');
    setFocus(firstChip);

    // Auto-detect user's country via RadioCatalog.detectUserCountry()
    if (window.RadioCatalog && typeof RadioCatalog.detectUserCountry === 'function') {
      RadioCatalog.detectUserCountry().then(function (detectedCode) {
        if (detectedCode && detectedCode !== state.country) {
          selectCountry(detectedCode, false);
        } else {
          updateCountryUI();
        }
      });
    }
  }

  init();
})();
