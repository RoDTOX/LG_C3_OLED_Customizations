import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const RadioLogic = require('../radio-webos-app/js/radio_logic.js');

test('resolveAutoSceneKey maps genres and station contexts to OLED scenes', () => {
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'sleep', tags: 'drone, ambient', name: 'Drone Zone' }), 'aurora');
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'chillout', tags: 'chillstep, lofi', name: 'Fluid' }), 'tokyo_rain');
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'lounge_jazz', tags: 'nu-jazz, lounge', name: 'Sonic Universe' }), 'fireplace');
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'house_trance', tags: 'progressive trance', name: 'FRISKY' }), 'avs_spiral');
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'house_trance', tags: 'house, club', name: 'Dance FM' }), 'avs');
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'adfree', tags: 'deep space, cosmic', name: 'Deep Space One' }), 'space');
  assert.equal(RadioLogic.resolveAutoSceneKey({ category: 'romania', tags: 'pop, hits', name: 'Kiss FM' }), 'synth');
});

test('orderCandidateUrls prioritizes bestUrl and higher QoS score', () => {
  const urls = ['https://a.stream/1', 'https://b.stream/2', 'https://c.stream/3'];
  const qos = {
    bestUrl: 'https://c.stream/3',
    urlStats: {
      'https://a.stream/1': { ok: 1, fail: 3, latencyMs: 600 },
      'https://b.stream/2': { ok: 3, fail: 0, latencyMs: 120 },
      'https://c.stream/3': { ok: 2, fail: 0, latencyMs: 200 }
    }
  };
  assert.deepEqual(RadioLogic.orderCandidateUrls(urls, qos), [
    'https://c.stream/3',
    'https://b.stream/2',
    'https://a.stream/1'
  ]);
});

test('findNextPlayableIndex skips offline stations and wraps cleanly', () => {
  const queue = [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }];
  const health = {
    s2: { online: false },
    s3: { online: true }
  };
  assert.equal(RadioLogic.findNextPlayableIndex(queue, 's1', 1, health), 2);
  assert.equal(RadioLogic.findNextPlayableIndex(queue, 's3', -1, health), 0);
  assert.equal(RadioLogic.findNextPlayableIndex(queue, 's4', 1, health), 0);
});

test('toggleFavoriteList adds and removes immutably', () => {
  const st = { id: 'ro-kissfm', name: 'Kiss FM' };
  const added = RadioLogic.toggleFavoriteList([], st);
  assert.equal(added.added, true);
  assert.equal(added.favorites.length, 1);

  const removed = RadioLogic.toggleFavoriteList(added.favorites, st);
  assert.equal(removed.added, false);
  assert.equal(removed.favorites.length, 0);
});

test('getNextSleepMinutes cycles through 0 -> 15 -> 30 -> 60 -> 90 -> 0', () => {
  assert.equal(RadioLogic.getNextSleepMinutes(0), 15);
  assert.equal(RadioLogic.getNextSleepMinutes(15), 30);
  assert.equal(RadioLogic.getNextSleepMinutes(30), 60);
  assert.equal(RadioLogic.getNextSleepMinutes(60), 90);
  assert.equal(RadioLogic.getNextSleepMinutes(90), 0);
});

test('computeOledDimState progresses to pure black at 30 minutes', () => {
  const start = RadioLogic.computeOledDimState(0);
  assert.equal(start.darkness, 0.08);
  assert.equal(start.boxOpacity, 1);

  const end = RadioLogic.computeOledDimState(30);
  assert.equal(end.darkness, 1);
  assert.ok(end.boxOpacity < 0.5 && end.boxOpacity >= 0.42);
});

test('formatStationMeta formats clean unboxed typographic metadata', () => {
  assert.equal(RadioLogic.formatStationMeta('pop, hits, top 40, romania'), 'Pop · Hits · Top 40');
  assert.equal(RadioLogic.formatStationMeta('chillout, ambient, downtempo, ad-free'), 'Chillout · Ambient · Downtempo');
  assert.equal(RadioLogic.formatChannelNumber(0), '01');
  assert.equal(RadioLogic.formatChannelNumber(9), '10');
});

test('resolveInitialLayoutMode defaults to Full View unless explicitly split', () => {
  assert.equal(RadioLogic.resolveInitialLayoutMode(null), true);
  assert.equal(RadioLogic.resolveInitialLayoutMode(undefined), true);
  assert.equal(RadioLogic.resolveInitialLayoutMode(''), true);
  assert.equal(RadioLogic.resolveInitialLayoutMode('full'), true);
  assert.equal(RadioLogic.resolveInitialLayoutMode('split'), false);
});

test('isNewsOrTalkStation and filterStationsByMode separate music from news/talk', () => {
  const sample = [
    { id: '1', name: 'Kiss FM', tags: 'pop, hits, top 40' },
    { id: '2', name: 'BBC World Service', tags: 'news, talk, public radio' },
    { id: '3', name: 'Radio Romania Actualitati', tags: 'public radio, news' },
    { id: '4', name: 'KEXP', tags: 'indie, alternative, rock' }
  ];
  assert.equal(RadioLogic.isNewsOrTalkStation(sample[0]), false);
  assert.equal(RadioLogic.isNewsOrTalkStation(sample[1]), true);
  assert.deepEqual(RadioLogic.filterStationsByMode(sample, 'music').map(s => s.id), ['1', '4']);
  assert.deepEqual(RadioLogic.filterStationsByMode(sample, 'news').map(s => s.id), ['2', '3']);
  assert.equal(RadioLogic.filterStationsByMode(sample, 'top').length, 4);
});

test('mergeStationCatalogs deduplicates by name and aggregates up to 4 mirror URLs', () => {
  const primary = [{ id: 'a', name: 'Kiss FM', url: 'https://m1/kiss.aacp' }];
  const secondary = [
    { id: 'b', name: 'Kiss FM!', url: 'https://m2/kiss.mp3' },
    { id: 'c', name: 'Kiss FM', urls: ['https://m3/kiss.mp3', 'https://m4/kiss.mp3', 'https://m5/kiss.mp3'] }
  ];
  const merged = RadioLogic.mergeStationCatalogs(primary, secondary, 10);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].urls, [
    'https://m1/kiss.aacp',
    'https://m2/kiss.mp3',
    'https://m3/kiss.mp3',
    'https://m4/kiss.mp3'
  ]);
});

test('normalizeCountryCode maps UK -> GB and falls back to GLOBAL', () => {
  const supported = ['GLOBAL', 'US', 'GB', 'DE', 'RO'];
  assert.equal(RadioLogic.normalizeCountryCode('uk', supported), 'GB');
  assert.equal(RadioLogic.normalizeCountryCode('ro', supported), 'RO');
  assert.equal(RadioLogic.normalizeCountryCode('zz', supported), 'GLOBAL');
  assert.equal(RadioLogic.normalizeCountryCode('', supported), 'GLOBAL');
});
