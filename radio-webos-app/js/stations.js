window.RadioCatalog = (function () {
  var Logic = window.RadioLogic || null;

  // Level 1 Primary: 5 active Radio Browser community mirrors (no dead fr1)
  var API_MIRRORS = [
    'https://de1.api.radio-browser.info/json',
    'https://de2.api.radio-browser.info/json',
    'https://nl1.api.radio-browser.info/json',
    'https://at1.api.radio-browser.info/json',
    'https://fi1.api.radio-browser.info/json'
  ];

  // Level 1 Secondary: GitHub raw fallback JSON if all Radio Browser mirrors fail
  var FALLBACK_CATALOG_URL = 'https://raw.githubusercontent.com/RoDTOX/LG_C3_OLED_Customizations/master/catalog-fallback.json';
  var STORAGE_CATALOG_CACHE = 'viberadio_catalog_cache_v1';
  var STORAGE_COUNTRY = 'viberadio_country_v1';
  var CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  var POPULAR_COUNTRIES = [
    { code: 'GLOBAL', name: 'Global', label: 'Global Top' },
    { code: 'US', name: 'United States', label: 'USA' },
    { code: 'GB', name: 'United Kingdom', label: 'UK' },
    { code: 'DE', name: 'Germany', label: 'Germany' },
    { code: 'FR', name: 'France', label: 'France' },
    { code: 'ES', name: 'Spain', label: 'Spain' },
    { code: 'IT', name: 'Italy', label: 'Italy' },
    { code: 'NL', name: 'Netherlands', label: 'Netherlands' },
    { code: 'RO', name: 'Romania', label: 'Romania' },
    { code: 'PL', name: 'Poland', label: 'Poland' },
    { code: 'JP', name: 'Japan', label: 'Japan' },
    { code: 'BR', name: 'Brazil', label: 'Brazil' },
    { code: 'CA', name: 'Canada', label: 'Canada' },
    { code: 'AU', name: 'Australia', label: 'Australia' }
  ];

  // Curated Romanian stations (built-in tertiary fallback, multi-mirror)
  var CURATED_ROMANIA = [
    {
      id: 'ro-kissfm',
      name: 'Kiss FM Romania',
      url: 'https://live.kissfm.ro/kissfm.aacp',
      urls: ['https://live.kissfm.ro/kissfm.aacp', 'https://live.kissfm.ro/kissfm.mp3'],
      tags: 'pop, hits, top 40, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#e50914'
    },
    {
      id: 'ro-europafm',
      name: 'Europa FM',
      url: 'https://astreaming.edi.ro:8443/EuropaFM_aac',
      urls: ['https://astreaming.edi.ro:8443/EuropaFM_aac', 'https://astreaming.edi.ro:8443/EuropaFM_mp3'],
      tags: 'pop, news, adult contemporary, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#1e50a2'
    },
    {
      id: 'ro-digifm',
      name: 'Digi FM',
      url: 'https://edge76.rcs-rds.ro/digifm/digifm.mp3',
      urls: ['https://edge76.rcs-rds.ro/digifm/digifm.mp3', 'https://edge126.rcs-rds.ro/digifm/digifm.mp3'],
      tags: 'pop, news, talk, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#0072ce'
    },
    {
      id: 'ro-virgin',
      name: 'Virgin Radio Romania',
      url: 'https://astreaming.edi.ro:8443/VirginRadio_aac',
      urls: ['https://astreaming.edi.ro:8443/VirginRadio_aac', 'https://astreaming.edi.ro:8443/VirginRadio_mp3'],
      tags: 'pop, dance, hits, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#d90429'
    },
    {
      id: 'ro-zu',
      name: 'Radio ZU',
      url: 'https://live4ro.antenaplay.ro/radiozu/radiozu-48000.m3u8',
      urls: ['https://live4ro.antenaplay.ro/radiozu/radiozu-48000.m3u8', 'https://live7digi.antenaplay.ro/radiozu/radiozu.m3u8'],
      tags: 'pop, hits, dance, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#ff6b00'
    },
    {
      id: 'ro-profm',
      name: 'ProFM',
      url: 'https://edge126.rcs-rds.ro/profm/profm.mp3',
      urls: ['https://edge126.rcs-rds.ro/profm/profm.mp3', 'https://edge76.rcs-rds.ro/profm/profm.mp3'],
      tags: 'pop, hits, dance, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#0096c7'
    },
    {
      id: 'ro-rockfm',
      name: 'Rock FM',
      url: 'https://live.rockfm.ro/rockfm.aacp',
      urls: ['https://live.rockfm.ro/rockfm.aacp', 'https://live.rockfm.ro/rockfm.mp3'],
      tags: 'rock, classic rock, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#3a3a3c'
    },
    {
      id: 'ro-magicfm',
      name: 'Magic FM',
      url: 'https://live.magicfm.ro/magicfm.aacp',
      urls: ['https://live.magicfm.ro/magicfm.aacp', 'https://live.magicfm.ro/magicfm.mp3'],
      tags: 'soft pop, oldies, love songs, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#9b5de5'
    },
    {
      id: 'ro-guerrilla',
      name: 'Radio Guerrilla',
      url: 'https://live.guerrillaradio.ro:8443/guerrilla.aac',
      urls: ['https://live.guerrillaradio.ro:8443/guerrilla.aac', 'https://live.guerrillaradio.ro:8443/guerrilla.mp3'],
      tags: 'alternative, indie, electronic, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#2b9348'
    },
    {
      id: 'ro-rra',
      name: 'Radio Romania Actualitati',
      url: 'https://stream4.srr.ro:8443/romania-actualitati-mp3',
      urls: [
        'https://stream4.srr.ro:8443/romania-actualitati-mp3',
        'https://stream2.srr.ro:8443/romania-actualitati-mp3',
        'https://stream4.srr.ro:8443/romania-actualitati'
      ],
      tags: 'public radio, news, talk, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#00509d'
    },
    {
      id: 'ro-dancefm',
      name: 'Dance FM',
      url: 'https://edge126.rcs-rds.ro/profm/dancefm.mp3',
      urls: ['https://edge126.rcs-rds.ro/profm/dancefm.mp3', 'https://edge76.rcs-rds.ro/profm/dancefm.mp3'],
      tags: 'house, dance, club, electronic, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#7209b7'
    },
    {
      id: 'ro-vibefm',
      name: 'Vibe FM',
      url: 'https://astreaming.edi.ro:8443/VibeFM_aac',
      urls: ['https://astreaming.edi.ro:8443/VibeFM_aac', 'https://astreaming.edi.ro:8443/VibeFM_mp3'],
      tags: 'dance, chill, electronic, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#f72585'
    },
    {
      id: 'ro-onefm',
      name: 'One FM',
      url: 'https://live.onefm.ro/onefm.aacp',
      urls: ['https://live.onefm.ro/onefm.aacp', 'https://live.onefm.ro/onefm.mp3'],
      tags: 'house, club, electronic, romania',
      country: 'RO',
      bitrate: 128,
      adFree: false,
      color: '#4361ee'
    },
    {
      id: 'ro-tananana',
      name: 'Radio Tananana',
      url: 'https://live.tananana.ro:8443/stream-48.aac',
      urls: ['https://live.tananana.ro:8443/stream-48.aac', 'https://live.tananana.ro:8443/stream-128.mp3'],
      tags: 'alternative, indie, chill, romania',
      country: 'RO',
      bitrate: 64,
      adFree: false,
      color: '#f77f00'
    }
  ];

  // Curated International Seeds (built-in tertiary fallback for major countries)
  var CURATED_INTL = {
    RO: CURATED_ROMANIA,
    US: [
      { id: 'us-kexp', name: 'KEXP 90.3 Seattle', url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3', tags: 'indie, alternative, rock, music', country: 'US', bitrate: 128, color: '#f97316' },
      { id: 'us-npr', name: 'NPR Program Stream', url: 'https://npr-ice.streamguys1.com/live.mp3', tags: 'news, talk, public radio', country: 'US', bitrate: 128, color: '#2563eb' },
      { id: 'us-frisky', name: 'FRISKY Radio', url: 'https://stream2.friskyradio.com/frisky_mp3_hi', tags: 'progressive house, trance, electronic', country: 'US', bitrate: 128, color: '#3a86ff' }
    ],
    GB: [
      { id: 'gb-bbcws', name: 'BBC World Service', url: 'https://stream.live.vc.bbcmedia.co.uk/bbc_world_service', tags: 'news, talk, public radio, world', country: 'GB', bitrate: 128, color: '#b91c1c' },
      { id: 'gb-radioparadise', name: 'Radio Paradise Main', url: 'https://stream.radioparadise.com/aac-128', urls: ['https://stream.radioparadise.com/aac-128', 'https://stream.radioparadise.com/mp3-128'], tags: 'eclectic, rock, indie, ad-free', country: 'GB', bitrate: 128, adFree: true, color: '#0d9488' }
    ],
    DE: [
      { id: 'de-dlf', name: 'Deutschlandfunk', url: 'https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3', tags: 'news, talk, public radio, information', country: 'DE', bitrate: 128, color: '#0284c7' },
      { id: 'de-sunshine', name: 'Sunshine Live', url: 'https://stream.sunshine-live.de/live/mp3-192/stream.sunshine-live.de/', tags: 'electronic, techno, house, trance', country: 'DE', bitrate: 192, color: '#eab308' }
    ],
    FR: [
      { id: 'fr-fip', name: 'FIP Radio France', url: 'https://icecast.radiofrance.fr/fip-midfi.mp3', urls: ['https://icecast.radiofrance.fr/fip-midfi.mp3', 'https://icecast.radiofrance.fr/fip-hifi.aac'], tags: 'eclectic, jazz, chill, soul, music', country: 'FR', bitrate: 128, color: '#ec4899' },
      { id: 'fr-inter', name: 'France Inter', url: 'https://icecast.radiofrance.fr/franceinter-midfi.mp3', tags: 'news, talk, public radio, culture', country: 'FR', bitrate: 128, color: '#dc2626' }
    ]
  };

  // Curated Ad-Free / Ambient (SomaFM & clean streams; auto-expands to ice1/ice2/ice4)
  var CURATED_ADFREE = [
    { id: 'soma-groovesalad', name: 'SomaFM: Groove Salad', url: 'https://ice1.somafm.com/groovesalad-128-mp3', favicon: 'https://somafm.com/img3/groovesalad-400.jpg', tags: 'chillout, ambient, downtempo, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#1db954' },
    { id: 'soma-gsclassic', name: 'SomaFM: Groove Salad Classic', url: 'https://ice1.somafm.com/gsclassic-128-mp3', favicon: 'https://somafm.com/img3/gsclassic-400.jpg', tags: 'chillout, ambient, lounge, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#2a9d8f' },
    { id: 'soma-dronezone', name: 'SomaFM: Drone Zone', url: 'https://ice1.somafm.com/dronezone-128-mp3', favicon: 'https://somafm.com/img3/dronezone-400.jpg', tags: 'sleep, deep ambient, space, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#264653' },
    { id: 'soma-deepspaceone', name: 'SomaFM: Deep Space One', url: 'https://ice1.somafm.com/deepspaceone-128-mp3', favicon: 'https://somafm.com/img3/deepspaceone-400.jpg', tags: 'sleep, space ambient, meditation, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#1d3557' },
    { id: 'soma-lush', name: 'SomaFM: Lush', url: 'https://ice1.somafm.com/lush-128-mp3', favicon: 'https://somafm.com/img3/lush-400.jpg', tags: 'chillout, dreamy, electronic, vocals, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#6d597a' },
    { id: 'soma-beatblender', name: 'SomaFM: Beat Blender', url: 'https://ice1.somafm.com/beatblender-128-mp3', favicon: 'https://somafm.com/img3/beatblender-400.jpg', tags: 'deep house, downtempo, chill, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#457b9d' },
    { id: 'soma-fluid', name: 'SomaFM: Fluid', url: 'https://ice1.somafm.com/fluid-128-mp3', favicon: 'https://somafm.com/img3/fluid-400.jpg', tags: 'chillstep, instrumental hiphop, future garage, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#3d5a80' },
    { id: 'soma-secretagent', name: 'SomaFM: Secret Agent', url: 'https://ice1.somafm.com/secretagent-128-mp3', favicon: 'https://somafm.com/img3/secretagent-400.jpg', tags: 'lounge, downtempo, jazz, spy, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#8d99ae' },
    { id: 'soma-sonicuniverse', name: 'SomaFM: Sonic Universe', url: 'https://ice1.somafm.com/sonicuniverse-128-mp3', favicon: 'https://somafm.com/img3/sonicuniverse-400.jpg', tags: 'nu-jazz, lounge, avant-garde jazz, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#b56576' },
    { id: 'soma-vaporwaves', name: 'SomaFM: Vaporwaves', url: 'https://ice1.somafm.com/vaporwaves-128-mp3', favicon: 'https://somafm.com/img3/vaporwaves-400.jpg', tags: 'chillout, synthwave, lounge, ad-free', country: 'AD-FREE', bitrate: 128, adFree: true, color: '#9d4edd' }
  ];

  var GENRE_SEEDS = {
    house_trance: [
      { id: 'seed-frisky', name: 'FRISKY Radio', url: 'https://stream2.friskyradio.com/frisky_mp3_hi', tags: 'progressive house, trance, electronic', country: 'US', bitrate: 128, color: '#3a86ff' },
      { id: 'seed-dancefm', name: 'Dance FM Romania', url: 'https://edge126.rcs-rds.ro/profm/dancefm.mp3', urls: ['https://edge126.rcs-rds.ro/profm/dancefm.mp3', 'https://edge76.rcs-rds.ro/profm/dancefm.mp3'], tags: 'house, dance, club', country: 'RO', bitrate: 128, color: '#7209b7' },
      { id: 'seed-sunshine', name: 'Sunshine Live', url: 'https://stream.sunshine-live.de/live/mp3-192/stream.sunshine-live.de/', tags: 'electronic, techno, house, trance', country: 'DE', bitrate: 192, color: '#eab308' }
    ],
    pop: [CURATED_ROMANIA[0], CURATED_ROMANIA[1], CURATED_ROMANIA[3], CURATED_ROMANIA[5]],
    chillout: [CURATED_ADFREE[0], CURATED_ADFREE[4], CURATED_ADFREE[6], CURATED_ADFREE[5]],
    lounge_jazz: [CURATED_ADFREE[7], CURATED_ADFREE[8], CURATED_ADFREE[1]],
    sleep: [CURATED_ADFREE[2], CURATED_ADFREE[3], CURATED_ADFREE[4]]
  };

  function getCandidateUrls(station) {
    if (!station) return [];
    var list = [];
    function push(u) {
      if (u && typeof u === 'string' && list.indexOf(u) === -1) list.push(u);
    }
    push(station.url);
    push(station.fallbackUrl);
    if (Array.isArray(station.urls)) {
      for (var i = 0; i < station.urls.length; i++) push(station.urls[i]);
    }
    if (station.url && station.url.indexOf('ice1.somafm.com') !== -1) {
      push(station.url.replace('ice1.somafm.com', 'ice2.somafm.com'));
      push(station.url.replace('ice1.somafm.com', 'ice4.somafm.com'));
    }
    return list;
  }

  function normalizeApiStation(item) {
    return {
      id: 'rb-' + item.stationuuid,
      name: (item.name || 'Unknown Radio').trim(),
      url: item.url_resolved || item.url,
      favicon: item.favicon && item.favicon.indexOf('https://') === 0 ? item.favicon : '',
      tags: item.tags || item.countrycode || 'radio',
      country: item.countrycode || 'INT',
      bitrate: item.bitrate || 128,
      votes: item.votes || 0,
      clickcount: item.clickcount || 0,
      adFree: false
    };
  }

  function fetchWithTimeout(url, timeoutMs) {
    var ms = timeoutMs || 3500;
    if (typeof AbortController === 'function') {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, ms);
      return fetch(url, { mode: 'cors', signal: ctrl.signal }).finally(function () {
        clearTimeout(timer);
      });
    }
    return fetch(url, { mode: 'cors' });
  }

  function fetchApi(path) {
    var idx = 0;
    function tryNext() {
      if (idx >= API_MIRRORS.length) return Promise.resolve([]);
      var url = API_MIRRORS[idx++] + path;
      return fetchWithTimeout(url, 3500)
        .then(function (res) {
          if (!res.ok) return tryNext();
          return res.json().then(function (data) {
            if (!Array.isArray(data)) return tryNext();
            return data
              .filter(function (s) {
                return s && s.url_resolved && s.url_resolved.indexOf('https://') === 0 && s.lastcheckok === 1;
              })
              .map(normalizeApiStation);
          });
        })
        .catch(function () { return tryNext(); });
    }
    return tryNext();
  }

  var fallbackJsonPromise = null;
  function fetchFallbackCatalog() {
    if (!fallbackJsonPromise) {
      fallbackJsonPromise = fetchWithTimeout(FALLBACK_CATALOG_URL, 4000)
        .then(function (res) { return res.ok ? res.json() : null; })
        .catch(function () { return null; });
    }
    return fallbackJsonPromise;
  }

  function readCatalogCache(key) {
    try {
      var raw = localStorage.getItem(STORAGE_CATALOG_CACHE);
      if (!raw) return null;
      var store = JSON.parse(raw);
      var entry = store && store[key];
      if (entry && Array.isArray(entry.items) && (Date.now() - entry.ts) < CACHE_TTL_MS) {
        return entry.items;
      }
    } catch (e) {}
    return null;
  }

  function writeCatalogCache(key, items) {
    if (!Array.isArray(items) || !items.length) return;
    try {
      var raw = localStorage.getItem(STORAGE_CATALOG_CACHE);
      var store = raw ? JSON.parse(raw) : {};
      store[key] = { ts: Date.now(), items: items.slice(0, 40) };
      localStorage.setItem(STORAGE_CATALOG_CACHE, JSON.stringify(store));
    } catch (e) {}
  }

  function mergeUnique(primary, secondary, limit) {
    if (Logic && typeof Logic.mergeStationCatalogs === 'function') {
      return Logic.mergeStationCatalogs(primary, secondary, limit);
    }
    var byKey = {};
    var result = [];
    function add(s) {
      var key = String(s.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      var candidates = getCandidateUrls(s);
      if (!key || !candidates.length) return;
      if (byKey[key]) {
        var ex = byKey[key];
        for (var i = 0; i < candidates.length; i++) {
          if (ex.urls.indexOf(candidates[i]) === -1 && ex.urls.length < 4) ex.urls.push(candidates[i]);
        }
        return;
      }
      var copy = Object.assign({}, s, { url: candidates[0], urls: candidates.slice(0, 4) });
      byKey[key] = copy;
      result.push(copy);
    }
    (primary || []).forEach(add);
    (secondary || []).forEach(add);
    return limit ? result.slice(0, limit) : result;
  }

  function detectUserCountry() {
    try {
      var raw = localStorage.getItem(STORAGE_COUNTRY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.code && (Date.now() - parsed.ts) < CACHE_TTL_MS) {
          return Promise.resolve(parsed.code);
        }
      }
    } catch (e) {}

    var supported = POPULAR_COUNTRIES.map(function (c) { return c.code; });
    return fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json', 3500)
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var rawCode = data && data.country_code ? data.country_code : 'GLOBAL';
        var code = (Logic && Logic.normalizeCountryCode) ? Logic.normalizeCountryCode(rawCode, supported) : rawCode.toUpperCase();
        try { localStorage.setItem(STORAGE_COUNTRY, JSON.stringify({ code: code, ts: Date.now() })); } catch (e) {}
        return code;
      })
      .catch(function () { return 'GLOBAL'; });
  }

  function getCountryStations(countryCode, mode, limit) {
    var supported = POPULAR_COUNTRIES.map(function (c) { return c.code; });
    var cc = (Logic && Logic.normalizeCountryCode) ? Logic.normalizeCountryCode(countryCode, supported) : (countryCode || 'GLOBAL');
    var filterMode = mode || 'top';
    var maxItems = limit || (filterMode === 'news' ? 15 : 20);
    var cacheKey = 'country_' + cc + '_' + filterMode;
    var seeds = CURATED_INTL[cc] || [];

    var apiPath = cc === 'GLOBAL'
      ? '/stations/topclick/50?hidebroken=true'
      : '/stations/bycountrycodeexact/' + encodeURIComponent(cc) + '?order=clickcount&reverse=true&hidebroken=true&limit=60';

    return fetchApi(apiPath).then(function (apiList) {
      if (apiList && apiList.length) {
        var merged = mergeUnique(seeds, apiList, 60);
        var filtered = (Logic && Logic.filterStationsByMode) ? Logic.filterStationsByMode(merged, filterMode) : merged;
        var finalItems = filtered.slice(0, maxItems);
        if (finalItems.length) {
          writeCatalogCache(cacheKey, finalItems);
          return finalItems;
        }
      }

      // Level 1 Secondary: LocalStorage 24h cache
      var cached = readCatalogCache(cacheKey);
      if (cached && cached.length) return cached.slice(0, maxItems);

      // Level 1 Tertiary: GitHub Raw fallback JSON + Built-in seeds
      return fetchFallbackCatalog().then(function (fb) {
        var remoteSeeds = (fb && fb.countries && fb.countries[cc]) ? fb.countries[cc] : [];
        var combined = mergeUnique(seeds, remoteSeeds, 40);
        var filteredFb = (Logic && Logic.filterStationsByMode) ? Logic.filterStationsByMode(combined, filterMode) : combined;
        return filteredFb.length ? filteredFb.slice(0, maxItems) : CURATED_ADFREE.slice(0, maxItems);
      });
    });
  }

  function getRomaniaTop() {
    return getCountryStations('RO', 'top', 25);
  }

  function getGenreStations(genreKey, countryCode) {
    var seeds = GENRE_SEEDS[genreKey] || [];
    var tagMap = {
      house_trance: ['house', 'trance'],
      pop: ['pop'],
      chillout: ['chillout', 'chillstep'],
      lounge_jazz: ['lounge', 'jazz'],
      sleep: ['sleep', 'ambient']
    };
    var tags = tagMap[genreKey] || ['radio'];
    var cacheKey = 'genre_' + genreKey + '_' + (countryCode || 'ALL');

    return Promise.all(
      tags.map(function (t) {
        return fetchApi('/stations/bytag/' + encodeURIComponent(t) + '?order=votes&reverse=true&hidebroken=true&limit=30');
      })
    ).then(function (lists) {
      var flat = [];
      for (var i = 0; i < lists.length; i++) flat = flat.concat(lists[i]);
      flat.sort(function (a, b) { return (b.votes || 0) - (a.votes || 0); });
      if (flat.length) {
        var merged = mergeUnique(seeds, flat, 25);
        writeCatalogCache(cacheKey, merged);
        return merged;
      }
      var cached = readCatalogCache(cacheKey);
      return (cached && cached.length) ? cached : seeds;
    });
  }

  function searchStations(query) {
    var q = (query || '').trim();
    if (!q) return Promise.resolve([]);
    return Promise.all([
      fetchApi('/stations/byname/' + encodeURIComponent(q) + '?order=votes&reverse=true&hidebroken=true&limit=24'),
      fetchApi('/stations/bytag/' + encodeURIComponent(q) + '?order=votes&reverse=true&hidebroken=true&limit=24')
    ]).then(function (res) {
      return mergeUnique(res[0], res[1], 30);
    });
  }

  // Level 2 Live Rescue: fetch alternate working HTTPS stream URLs for a failing station
  function rescueStationStreams(station) {
    if (!station || !station.name) return Promise.resolve([]);
    var cleanName = String(station.name).replace(/\([^)]*\)/g, '').trim();
    if (!cleanName) return Promise.resolve([]);
    var path = '/stations/byname/' + encodeURIComponent(cleanName) + '?order=clickcount&reverse=true&hidebroken=true&limit=6';
    return fetchApi(path).then(function (matches) {
      var urls = [];
      for (var i = 0; i < matches.length; i++) {
        if (matches[i].url && urls.indexOf(matches[i].url) === -1) {
          urls.push(matches[i].url);
        }
      }
      return urls;
    });
  }

  return {
    POPULAR_COUNTRIES: POPULAR_COUNTRIES,
    CURATED_ROMANIA: CURATED_ROMANIA,
    CURATED_INTL: CURATED_INTL,
    CURATED_ADFREE: CURATED_ADFREE,
    GENRE_SEEDS: GENRE_SEEDS,
    getCandidateUrls: getCandidateUrls,
    detectUserCountry: detectUserCountry,
    getCountryStations: getCountryStations,
    getRomaniaTop: getRomaniaTop,
    getGenreStations: getGenreStations,
    searchStations: searchStations,
    rescueStationStreams: rescueStationStreams
  };
})();
