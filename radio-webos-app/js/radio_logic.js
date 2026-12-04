(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RadioLogic = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  var SLEEP_STEPS = [0, 15, 30, 60, 90];

  function matchScene(text) {
    if (/(trance|progressive|psy|uplifting)/.test(text)) return 'avs_spiral';
    if (/(house|club|techno|edm|electronic|dance|beat blender|defcon)/.test(text)) return 'avs';
    if (/(sleep|drone|meditation)/.test(text)) return 'aurora';
    if (/(space|deep space|ambient|cosmic)/.test(text)) return 'space';
    if (/(chillstep|vaporwave|synthwave|lofi|chillout|future garage|fluid|lush|downtempo)/.test(text)) return 'tokyo_rain';
    if (/(jazz|lounge|soul|blues|acoustic|oldies|love|soft pop|spy|secret agent)/.test(text)) return 'fireplace';
    return null;
  }

  function resolveAutoSceneKey(ctx) {
    var safe = ctx || {};
    var stationText = (String(safe.tags || '') + ' ' + String(safe.name || '')).toLowerCase();
    var matched = matchScene(stationText);
    if (matched) return matched;

    var catText = String(safe.category || '').toLowerCase();
    return matchScene(catText) || 'synth';
  }

  function orderCandidateUrls(urls, qosRecord) {
    var list = Array.isArray(urls) ? urls.filter(Boolean) : [];
    if (!qosRecord || !qosRecord.urlStats) return list;

    return list.slice().sort(function (a, b) {
      if (a === qosRecord.bestUrl) return -1;
      if (b === qosRecord.bestUrl) return 1;
      var sa = qosRecord.urlStats[a] || { ok: 0, fail: 0, latencyMs: 9999 };
      var sb = qosRecord.urlStats[b] || { ok: 0, fail: 0, latencyMs: 9999 };
      var scoreA = (sa.ok - sa.fail * 2) * 1000 - (sa.latencyMs || 500);
      var scoreB = (sb.ok - sb.fail * 2) * 1000 - (sb.latencyMs || 500);
      return scoreB - scoreA;
    });
  }

  function findNextPlayableIndex(queue, currentId, delta, healthCache) {
    if (!Array.isArray(queue) || !queue.length) return -1;
    if (!currentId) return 0;

    var idx = -1;
    for (var i = 0; i < queue.length; i++) {
      if (queue[i] && queue[i].id === currentId) {
        idx = i;
        break;
      }
    }

    var cache = healthCache || {};
    var stepDir = delta < 0 ? -1 : 1;
    for (var step = 1; step <= queue.length; step++) {
      var candIdx = idx === -1 ? 0 : (idx + stepDir * step + queue.length * 2) % queue.length;
      var cand = queue[candIdx];
      var h = cand ? cache[cand.id] : null;
      if (!h || h.online !== false || step === queue.length) {
        return candIdx;
      }
    }
    return 0;
  }

  function toggleFavoriteList(favorites, station) {
    var list = Array.isArray(favorites) ? favorites.slice() : [];
    if (!station || !station.id) {
      return { favorites: list, added: false };
    }
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === station.id) {
        idx = i;
        break;
      }
    }
    if (idx >= 0) {
      list.splice(idx, 1);
      return { favorites: list, added: false };
    }
    list.unshift(station);
    return { favorites: list, added: true };
  }

  function getNextSleepMinutes(currentMinutes) {
    var idx = SLEEP_STEPS.indexOf(currentMinutes);
    var nextIdx = (idx + 1) % SLEEP_STEPS.length;
    return SLEEP_STEPS[nextIdx];
  }

  function computeOledDimState(oledMinutes) {
    var m = Math.max(0, Math.min(30, Number(oledMinutes) || 0));
    var darkness = Math.min(1, 0.08 + (m / 30) * 0.92);
    var boxOpacity = m >= 20 ? Math.max(0.42, 1 - (m - 20) * 0.058) : 1;
    return {
      darkness: Number(darkness.toFixed(3)),
      boxOpacity: Number(boxOpacity.toFixed(2))
    };
  }

  function formatStationMeta(tags, maxItems) {
    var limit = maxItems || 3;
    if (!tags) return 'Live Stream';
    var parts = String(tags)
      .split(',')
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0 && s.toLowerCase() !== 'romania' && s.toLowerCase() !== 'ad-free'; });

    if (!parts.length) {
      parts = String(tags).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    }

    var seen = {};
    var clean = [];
    for (var i = 0; i < parts.length && clean.length < limit; i++) {
      var low = parts[i].toLowerCase();
      if (seen[low]) continue;
      seen[low] = true;
      clean.push(parts[i].charAt(0).toUpperCase() + parts[i].slice(1));
    }
    return clean.length ? clean.join(' · ') : 'Live Stream';
  }

  function formatChannelNumber(index) {
    var n = (Number(index) || 0) + 1;
    return n < 10 ? ('0' + n) : String(n);
  }

  function resolveInitialLayoutMode(storedValue) {
    return storedValue !== 'split';
  }

  return {
    SLEEP_STEPS: SLEEP_STEPS,
    resolveAutoSceneKey: resolveAutoSceneKey,
    orderCandidateUrls: orderCandidateUrls,
    findNextPlayableIndex: findNextPlayableIndex,
    toggleFavoriteList: toggleFavoriteList,
    getNextSleepMinutes: getNextSleepMinutes,
    computeOledDimState: computeOledDimState,
    formatStationMeta: formatStationMeta,
    formatChannelNumber: formatChannelNumber,
    resolveInitialLayoutMode: resolveInitialLayoutMode
  };
}));
