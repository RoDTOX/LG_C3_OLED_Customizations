window.RadioCatalog = (function () {
  const API_MIRRORS = [
    'https://de1.api.radio-browser.info/json',
    'https://fr1.api.radio-browser.info/json',
    'https://at1.api.radio-browser.info/json'
  ];

  // Curated Romanian stations (public FM + online-only, multi-mirror for QoS)
  const CURATED_ROMANIA = [
    {
      id: 'ro-kissfm',
      name: 'Kiss FM Romania',
      url: 'https://live.kissfm.ro/kissfm.aacp',
      urls: [
        'https://live.kissfm.ro/kissfm.aacp',
        'https://live.kissfm.ro/kissfm.mp3'
      ],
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
      urls: [
        'https://astreaming.edi.ro:8443/EuropaFM_aac',
        'https://astreaming.edi.ro:8443/EuropaFM_mp3'
      ],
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
      urls: [
        'https://edge76.rcs-rds.ro/digifm/digifm.mp3',
        'https://edge126.rcs-rds.ro/digifm/digifm.mp3'
      ],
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
      urls: [
        'https://astreaming.edi.ro:8443/VirginRadio_aac',
        'https://astreaming.edi.ro:8443/VirginRadio_mp3'
      ],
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
      urls: [
        'https://live4ro.antenaplay.ro/radiozu/radiozu-48000.m3u8',
        'https://live7digi.antenaplay.ro/radiozu/radiozu.m3u8'
      ],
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
      urls: [
        'https://edge126.rcs-rds.ro/profm/profm.mp3',
        'https://edge76.rcs-rds.ro/profm/profm.mp3'
      ],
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
      urls: [
        'https://live.rockfm.ro/rockfm.aacp',
        'https://live.rockfm.ro/rockfm.mp3'
      ],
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
      urls: [
        'https://live.magicfm.ro/magicfm.aacp',
        'https://live.magicfm.ro/magicfm.mp3'
      ],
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
      urls: [
        'https://live.guerrillaradio.ro:8443/guerrilla.aac',
        'https://live.guerrillaradio.ro:8443/guerrilla.mp3'
      ],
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
      urls: [
        'https://edge126.rcs-rds.ro/profm/dancefm.mp3',
        'https://edge76.rcs-rds.ro/profm/dancefm.mp3'
      ],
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
      urls: [
        'https://astreaming.edi.ro:8443/VibeFM_aac',
        'https://astreaming.edi.ro:8443/VibeFM_mp3'
      ],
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
      urls: [
        'https://live.onefm.ro/onefm.aacp',
        'https://live.onefm.ro/onefm.mp3'
      ],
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
      urls: [
        'https://live.tananana.ro:8443/stream-48.aac',
        'https://live.tananana.ro:8443/stream-128.mp3'
      ],
      tags: 'alternative, indie, chill, romania',
      country: 'RO',
      bitrate: 64,
      adFree: false,
      color: '#f77f00'
    }
  ];

  // Curated Ad-Free / Ambient (SomaFM & clean streams)
  const CURATED_ADFREE = [
    {
      id: 'soma-groovesalad',
      name: 'SomaFM: Groove Salad',
      url: 'https://ice1.somafm.com/groovesalad-128-mp3',
      favicon: 'https://somafm.com/img3/groovesalad-400.jpg',
      tags: 'chillout, ambient, downtempo, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#1db954'
    },
    {
      id: 'soma-gsclassic',
      name: 'SomaFM: Groove Salad Classic',
      url: 'https://ice1.somafm.com/gsclassic-128-mp3',
      favicon: 'https://somafm.com/img3/gsclassic-400.jpg',
      tags: 'chillout, ambient, lounge, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#2a9d8f'
    },
    {
      id: 'soma-dronezone',
      name: 'SomaFM: Drone Zone',
      url: 'https://ice1.somafm.com/dronezone-128-mp3',
      favicon: 'https://somafm.com/img3/dronezone-400.jpg',
      tags: 'sleep, deep ambient, space, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#264653'
    },
    {
      id: 'soma-deepspaceone',
      name: 'SomaFM: Deep Space One',
      url: 'https://ice1.somafm.com/deepspaceone-128-mp3',
      favicon: 'https://somafm.com/img3/deepspaceone-400.jpg',
      tags: 'sleep, space ambient, meditation, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#1d3557'
    },
    {
      id: 'soma-lush',
      name: 'SomaFM: Lush',
      url: 'https://ice1.somafm.com/lush-128-mp3',
      favicon: 'https://somafm.com/img3/lush-400.jpg',
      tags: 'chillout, dreamy, electronic, vocals, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#6d597a'
    },
    {
      id: 'soma-beatblender',
      name: 'SomaFM: Beat Blender',
      url: 'https://ice1.somafm.com/beatblender-128-mp3',
      favicon: 'https://somafm.com/img3/beatblender-400.jpg',
      tags: 'deep house, downtempo, chill, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#457b9d'
    },
    {
      id: 'soma-fluid',
      name: 'SomaFM: Fluid',
      url: 'https://ice1.somafm.com/fluid-128-mp3',
      favicon: 'https://somafm.com/img3/fluid-400.jpg',
      tags: 'chillstep, instrumental hiphop, future garage, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#3d5a80'
    },
    {
      id: 'soma-secretagent',
      name: 'SomaFM: Secret Agent',
      url: 'https://ice1.somafm.com/secretagent-128-mp3',
      favicon: 'https://somafm.com/img3/secretagent-400.jpg',
      tags: 'lounge, downtempo, jazz, spy, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#8d99ae'
    },
    {
      id: 'soma-sonicuniverse',
      name: 'SomaFM: Sonic Universe',
      url: 'https://ice1.somafm.com/sonicuniverse-128-mp3',
      favicon: 'https://somafm.com/img3/sonicuniverse-400.jpg',
      tags: 'nu-jazz, lounge, avant-garde jazz, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#b56576'
    },
    {
      id: 'soma-vaporwaves',
      name: 'SomaFM: Vaporwaves',
      url: 'https://ice1.somafm.com/vaporwaves-128-mp3',
      favicon: 'https://somafm.com/img3/vaporwaves-400.jpg',
      tags: 'chillout, synthwave, lounge, ad-free',
      country: 'AD-FREE',
      bitrate: 128,
      adFree: true,
      color: '#9d4edd'
    }
  ];

  // Curated seed stations per requested genre
  const GENRE_SEEDS = {
    house_trance: [
      {
        id: 'seed-ibiza',
        name: 'Ibiza Global Radio',
        url: 'https://ibizaglobalradio.streaming-pro.com:8024/ibizaglobalradio.mp3',
        tags: 'house, deep house, tech house, ibiza',
        country: 'ES',
        bitrate: 128,
        color: '#ff006e'
      },
      {
        id: 'seed-frisky',
        name: 'FRISKY Radio',
        url: 'https://stream2.friskyradio.com/frisky_mp3_hi',
        tags: 'progressive house, trance, electronic',
        country: 'US',
        bitrate: 128,
        color: '#3a86ff'
      },
      {
        id: 'seed-dancefm',
        name: 'Dance FM Romania',
        url: 'https://edge126.rcs-rds.ro/profm/dancefm.mp3',
        tags: 'house, dance, club',
        country: 'RO',
        bitrate: 128,
        color: '#7209b7'
      }
    ],
    pop: [
      CURATED_ROMANIA[0],
      CURATED_ROMANIA[1],
      CURATED_ROMANIA[3],
      CURATED_ROMANIA[5]
    ],
    chillout: [
      CURATED_ADFREE[0],
      CURATED_ADFREE[4],
      CURATED_ADFREE[6],
      CURATED_ADFREE[5]
    ],
    lounge_jazz: [
      CURATED_ADFREE[7],
      CURATED_ADFREE[8],
      CURATED_ADFREE[1]
    ],
    sleep: [
      CURATED_ADFREE[2],
      CURATED_ADFREE[3],
      CURATED_ADFREE[4]
    ]
  };

  function normalizeApiStation(item) {
    return {
      id: 'rb-' + item.stationuuid,
      name: (item.name || 'Unknown Radio').trim(),
      url: item.url_resolved || item.url,
      favicon: item.favicon && item.favicon.startsWith('https://') ? item.favicon : '',
      tags: item.tags || item.countrycode || 'radio',
      country: item.countrycode || 'INT',
      bitrate: item.bitrate || 128,
      votes: item.votes || 0,
      adFree: false
    };
  }

  async function fetchApi(path) {
    for (let i = 0; i < API_MIRRORS.length; i++) {
      try {
        const res = await fetch(API_MIRRORS[i] + path, { mode: 'cors' });
        if (!res.ok) continue;
        const data = await res.json();
        if (Array.isArray(data)) {
          return data
            .filter(s => s.url_resolved && s.url_resolved.startsWith('https://') && s.lastcheckok === 1)
            .map(normalizeApiStation);
        }
      } catch (e) {
        // try next mirror
      }
    }
    return [];
  }

  function getCandidateUrls(station) {
    if (!station) return [];
    const list = [];
    const push = (u) => {
      if (u && typeof u === 'string' && !list.includes(u)) list.push(u);
    };
    push(station.url);
    push(station.fallbackUrl);
    if (Array.isArray(station.urls)) station.urls.forEach(push);
    // Auto-add SomaFM mirrors (ice2, ice4) for QoS failover
    if (station.url && station.url.includes('ice1.somafm.com')) {
      push(station.url.replace('ice1.somafm.com', 'ice2.somafm.com'));
      push(station.url.replace('ice1.somafm.com', 'ice4.somafm.com'));
    }
    return list;
  }

  function mergeUnique(primary, secondary, limit) {
    const byKey = new Map();
    const result = [];
    const add = (s) => {
      const key = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const candidates = getCandidateUrls(s);
      if (byKey.has(key)) {
        const existing = byKey.get(key);
        const merged = getCandidateUrls(existing);
        candidates.forEach(u => { if (!merged.includes(u) && merged.length < 4) merged.push(u); });
        existing.urls = merged;
        return;
      }
      const copy = Object.assign({}, s, { urls: candidates });
      byKey.set(key, copy);
      result.push(copy);
    };
    primary.forEach(add);
    secondary.forEach(add);
    return limit ? result.slice(0, limit) : result;
  }

  async function getRomaniaTop() {
    const apiList = await fetchApi('/stations/bycountrycodeexact/RO?order=votes&reverse=true&hidebroken=true&limit=35');
    return mergeUnique(CURATED_ROMANIA, apiList, 40);
  }

  async function getGenreStations(genreKey) {
    const seeds = GENRE_SEEDS[genreKey] || [];
    const tagMap = {
      house_trance: ['house', 'trance'],
      pop: ['pop'],
      chillout: ['chillout', 'chillstep'],
      lounge_jazz: ['lounge', 'jazz'],
      sleep: ['sleep', 'ambient']
    };
    const tags = tagMap[genreKey] || ['radio'];
    const lists = await Promise.all(
      tags.map(t => fetchApi(`/stations/bytag/${encodeURIComponent(t)}?order=votes&reverse=true&hidebroken=true&limit=25`))
    );
    const mergedApi = lists.flat().sort((a, b) => (b.votes || 0) - (a.votes || 0));
    return mergeUnique(seeds, mergedApi, 40);
  }

  async function searchStations(query) {
    const q = (query || '').trim();
    if (!q) return [];
    const [byName, byTag] = await Promise.all([
      fetchApi(`/stations/byname/${encodeURIComponent(q)}?order=votes&reverse=true&hidebroken=true&limit=24`),
      fetchApi(`/stations/bytag/${encodeURIComponent(q)}?order=votes&reverse=true&hidebroken=true&limit=24`)
    ]);
    return mergeUnique(byName, byTag, 40);
  }

  return {
    CURATED_ROMANIA,
    CURATED_ADFREE,
    GENRE_SEEDS,
    getCandidateUrls,
    getRomaniaTop,
    getGenreStations,
    searchStations
  };
})();
