'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const sandbox = {};
vm.runInNewContext(read('logic.js'), sandbox, { filename: 'logic.js' });
const L = sandbox.YTPL;

/** Baut ein minimales <video>-Objekt mit TimeRanges nach. */
function video(currentTime, ranges) {
  return {
    currentTime,
    buffered: {
      length: ranges.length,
      start: (index) => ranges[index][0],
      end: (index) => ranges[index][1]
    }
  };
}

test('bufferedAhead misst nur den Bereich an der Abspielposition', () => {
  assert.equal(L.bufferedAhead(video(10, [[0, 20]])), 10);
  assert.equal(L.bufferedAhead(video(20, [[0, 20]])), 0);
  assert.ok(Math.abs(L.bufferedAhead(video(19.9, [[0, 20]])) - 0.1) < 1e-9);
  // Lücke: der ferne Bereich beginnt erst bei 30 s.
  assert.equal(L.bufferedAhead(video(10, [[0, 5], [30, 40]])), 0);
  assert.ok(Math.abs(L.bufferedAhead(video(29.8, [[0, 5], [30, 40]])) - 10.2) < 1e-9);
  assert.equal(L.bufferedAhead(video(0, [])), 0);
});

test('bufferedTotal summiert alle Bereiche', () => {
  assert.equal(L.bufferedTotal(video(10, [[0, 10], [20, 25]])), 15);
  assert.equal(L.bufferedTotal(video(0, [])), 0);
});

test('isBuffered prüft inklusive Bereichsgrenzen', () => {
  const v = video(0, [[0, 10]]);
  assert.equal(L.isBuffered(v, 0), true);
  assert.equal(L.isBuffered(v, 5), true);
  assert.equal(L.isBuffered(v, 10), true);
  assert.equal(L.isBuffered(v, 10.01), false);
  assert.equal(L.isBuffered(video(0, []), 5), false);
});

test('hopSeconds verkleinert bei Wiedergabe und im Hintergrund', () => {
  const base = {
    stepSeconds: 3,
    effectiveHop: null,
    paused: true,
    unseen: false,
    preloadUnseen: false
  };
  assert.equal(L.hopSeconds(base), 3);
  assert.equal(L.hopSeconds({ ...base, paused: false }), 2.1);
  assert.equal(L.hopSeconds({ ...base, unseen: true, preloadUnseen: true }), 2.1);
  assert.equal(
    L.hopSeconds({ ...base, paused: false, unseen: true, preloadUnseen: true }),
    1.5
  );
  assert.equal(L.hopSeconds({ ...base, stepSeconds: 1, paused: false }), 1);
  assert.equal(
    L.hopSeconds({ ...base, effectiveHop: 1.6, unseen: true, preloadUnseen: true }),
    1.1
  );
  // Ohne aktiviertes Hintergrund-Vorladen zählt "unseen" nicht.
  assert.equal(L.hopSeconds({ ...base, unseen: true, preloadUnseen: false }), 3);
});

test('intervalMs bildet alle adaptiven Faktoren ab', () => {
  const base = {
    intervalSeconds: 6,
    paused: true,
    lastGain: 10,
    ahead: 0,
    targetSeconds: 240,
    unseen: false,
    preloadUnseen: false
  };
  assert.equal(L.intervalMs(base), 6000);
  assert.equal(L.intervalMs({ ...base, paused: false }), 9600);
  assert.equal(L.intervalMs({ ...base, lastGain: 0 }), 7800);
  // Genau 70 % erreicht noch nicht den "nah am Ziel"-Faktor.
  assert.equal(L.intervalMs({ ...base, ahead: 168 }), 6900);
  assert.equal(L.intervalMs({ ...base, ahead: 180 }), 8400);
  assert.equal(L.intervalMs({ ...base, ahead: 120 }), 6900);
  assert.equal(L.intervalMs({ ...base, ahead: 60 }), 6000);
  assert.equal(L.intervalMs({ ...base, unseen: true, preloadUnseen: true }), 10800);
});
