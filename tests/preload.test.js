'use strict';

/*
 * Deterministische Tests für die Vorlade-Engine in preload.js.
 * Ein nachgebautes <video> ersetzt den Player; ein sofort auflösendes sleep
 * macht die Sprungschleife ohne echte Zeit testbar.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const sandbox = { setTimeout, clearTimeout };
vm.runInNewContext(read('content/settings.js'), sandbox, { filename: 'settings.js' });
vm.runInNewContext(read('content/logic.js'), sandbox, { filename: 'logic.js' });
vm.runInNewContext(read('content/preload.js'), sandbox, { filename: 'preload.js' });

const YTP = sandbox.YTP;
const { createPreload, MIN_VIDEO_SECONDS } = sandbox.YTPPreload;

function makeState(overrides = {}) {
  const { settings, ...rest } = overrides;
  return {
    settings: YTP.sanitize({ freezeFrame: false, quiet: false, ...settings }),
    video: null,
    jumpInProgress: false,
    lastJumpAt: 0,
    lastUserActionAt: 0,
    manualRunning: false,
    freezeCanvas: null,
    freezeTimer: null,
    effectiveHop: null,
    hopLockedUntil: 0,
    settingsLoaded: true,
    lastGain: 0,
    expectedSeek: null,
    expectedPlayPause: null,
    suppressVolumeUntil: 0,
    lastReason: 'init',
    lastJumpResult: 'none',
    lastFill: null,
    lastVolumeActionAt: 0,
    lastUserInputAt: 0,
    jumpStartedAt: 0,
    videoVisible: true,
    badgeBusy: null,
    badgeLow: false,
    badgeSentAt: 0,
    tabPaused: false,
    tabPauseLoaded: true,
    tabPauseGeneration: 0,
    stalled: false,
    stallTimer: null,
    noGainStreak: 0,
    bufferLimit: false,
    evictionSeen: false,
    evictionAttempts: 0,
    jumpOrigin: null,
    ...rest
  };
}

/**
 * Baut ein Video mit TimeRanges nach. `onSeek` kann das Pufferwachstum
 * nachbilden; standardmäßig wächst der Puffer bis 30 s hinter das Ziel.
 */
function makeVideo({ duration = 600, start = 20, ranges = [[0, 40]], onSeek = null } = {}) {
  let current = start;
  const v = {
    duration,
    paused: true,
    muted: false,
    isConnected: true,
    readyState: 4,
    networkState: 1,
    ended: false,
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
    buffered: {
      get length() {
        return ranges.length;
      },
      start: (index) => ranges[index][0],
      end: (index) => ranges[index][1]
    }
  };
  Object.defineProperty(v, 'currentTime', {
    get: () => current,
    set: (value) => {
      current = value;
      if (onSeek) onSeek(v, value, ranges);
    }
  });
  return v;
}

const extendBuffer = (v, value, ranges) => {
  const last = ranges[ranges.length - 1];
  if (value > last[1]) last[1] = Math.min(v.duration, value + 30);
};

function makeEngine(state, video, sleep = async () => {}) {
  state.video = video;
  return createPreload({
    state,
    currentVideo: () => state.video,
    onWatchPage: () => true,
    adPlaying: () => false,
    isUnseen: () => false,
    dataSaverActive: () => false,
    reportBadge: () => {},
    sleep
  });
}

test('ein normaler Sprung kehrt zur Ausgangsposition zurück und wächst', async () => {
  const video = makeVideo({ onSeek: extendBuffer });
  const state = makeState();
  const engine = makeEngine(state, video);

  const before = video.buffered.end(0) - video.currentTime;
  const result = await engine.jumpOnce();

  assert.equal(result, 'ok');
  assert.equal(video.currentTime, 20);
  assert.ok(video.buffered.end(0) >= 73, 'Puffer reicht bis hinter das Sprungziel');
  const after = video.buffered.end(0) - video.currentTime;
  assert.ok(after > before);
  assert.equal(state.lastGain, after - before);
  assert.equal(state.jumpInProgress, false);
  assert.equal(state.jumpOrigin, null);
});

test('ein Player-interner Seek ohne Nutzereingabe verhindert den Rücksprung nicht', async () => {
  let internalDone = false;
  const video = makeVideo({
    onSeek: (v, value, ranges) => {
      if (value > 50) extendBuffer(v, value, ranges);
    }
  });
  const state = makeState();
  const sleep = async () => {
    if (internalDone) return;
    internalDone = true;
    // Simuliert einen zweiten, nicht erwarteten Seek des Players.
    video.currentTime = 58;
  };
  const engine = makeEngine(state, video, sleep);

  const result = await engine.jumpOnce();

  assert.equal(result, 'ok');
  assert.equal(internalDone, true);
  assert.equal(video.currentTime, 20, 'Rücksprung trotz internem Seek');
  assert.equal(state.lastJumpResult, 'ok');
});

test('ein bestätigter Nutzer-Seek während des Sprungs bleibt erhalten', async () => {
  let internalDone = false;
  const video = makeVideo({
    onSeek: (v, value, ranges) => {
      if (value > 50) extendBuffer(v, value, ranges);
    }
  });
  const state = makeState();
  const sleep = async () => {
    if (internalDone) return;
    internalDone = true;
    // Echte Eingabe (Zeiger/Tastatur) während des Sprungs.
    state.lastUserInputAt = Date.now() + 1000;
    video.currentTime = 58;
  };
  const engine = makeEngine(state, video, sleep);

  await engine.jumpOnce();

  assert.equal(video.currentTime, 58, 'Nutzerposition wird respektiert');
});

test('ein am Videoende begrenzter Sprung halbiert die Weite nicht', async () => {
  const video = makeVideo({
    duration: 600,
    start: 550,
    ranges: [[0, 597]],
    onSeek: extendBuffer
  });
  const state = makeState();
  const engine = makeEngine(state, video);

  const result = await engine.jumpOnce();

  assert.equal(result, 'ok');
  assert.equal(video.currentTime, 550);
  assert.equal(state.effectiveHop, null, 'keine Halbierung');
  assert.equal(state.hopLockedUntil, 0, 'keine Sperre');
});

test('am Videoende gilt der Puffer als vollständig', () => {
  const video = makeVideo({ duration: 600, start: 599, ranges: [[0, 599]] });
  const state = makeState();
  const engine = makeEngine(state, video);

  const status = engine.status();

  assert.equal(status.full, true);
  assert.equal(status.targetCapped, true);
  assert.equal(status.reason, 'init');
});

test('der Status meldet Sprungdauer, Netz und Ladezustand für die Diagnose', async () => {
  const video = makeVideo({ onSeek: extendBuffer });
  const state = makeState();
  const engine = makeEngine(state, video);

  await engine.jumpOnce();
  const status = engine.status();

  assert.equal(typeof status.hopMs, 'number');
  assert.ok(status.hopMs >= 0, 'Sprungdauer wird gemessen');
  assert.equal(status.ready, 4);
  assert.equal(status.network, 1);
  assert.equal(status.noGain, state.noGainStreak);
});

test('isFillable lehnt Livestreams und Kurzvideos ab', () => {
  const state = makeState();
  const short = makeVideo({ duration: MIN_VIDEO_SECONDS - 1 });
  const engine = makeEngine(state, short);
  assert.equal(engine.isFillable(short), false);
  assert.equal(engine.isFillable(makeVideo({ duration: 600 })), true);
  assert.equal(engine.isFillable(makeVideo({ duration: Infinity })), false);
});

test('ein Rückspulen vor die Ausgangsposition bleibt ohne Eingabe erhalten', async () => {
  let done = false;
  const video = makeVideo({
    onSeek: (v, value, ranges) => {
      if (value > 50) extendBuffer(v, value, ranges);
    }
  });
  const state = makeState();
  const sleep = async () => {
    if (done) return;
    done = true;
    video.currentTime = 10;
  };
  const engine = makeEngine(state, video, sleep);

  await engine.jumpOnce();

  assert.equal(video.currentTime, 10, 'Rückspulen wird respektiert');
});


test('eine Puffer-Verdrängung wird repariert und beendet das Vorladen sauber', async () => {
  const ranges = [[0, 60]];
  let evicted = false;
  let targetSeeks = 0;
  const video = makeVideo({
    duration: 3600,
    start: 7,
    ranges,
    onSeek: (_v, value) => {
      if (value > 30 && !evicted) {
        // Sprung ans ferne Ziel verdrängt den Puffer an der Abspielposition.
        evicted = true;
        targetSeeks += 1;
        ranges.length = 0;
        ranges.push([4, 6.4], [13.2, value + 30]);
      } else if (value > 7.5 && value < 30) {
        // Reparatur-Sprung schließt die Lücke an der Abspielposition wieder.
        targetSeeks += 1;
        ranges.length = 0;
        ranges.push([4.2, 60.5]);
      }
    }
  });
  const state = makeState();
  const engine = makeEngine(state, video);

  const first = await engine.jumpOnce();
  assert.equal(first, 'ok');
  assert.equal(state.evictionSeen, true, 'Verdrängung erkannt');
  assert.equal(state.bufferLimit, false, 'noch nicht endgültig gestoppt');
  assert.equal(targetSeeks, 1);
  // An der Abspielposition fehlen jetzt Daten (readyState 1); die Reparatur
  // muss trotzdem erlaubt sein.
  video.readyState = 1;
  assert.equal(engine.blockReason(), null);

  const repaired = await engine.jumpOnce();
  assert.equal(repaired, 'ok');
  assert.equal(video.currentTime, 7, 'bleibt an der Abspielposition');
  assert.ok(video.buffered.end(0) - video.currentTime >= 50, 'Puffer an der Abspielposition steht wieder');
  assert.equal(state.bufferLimit, true, 'Vorladen endet an der Speichergrenze');
  assert.equal(state.evictionSeen, false);
  assert.equal(targetSeeks, 2);

  assert.equal(engine.blockReason(), 'buffer-limit');
  engine.tick();
  assert.equal(targetSeeks, 2, 'kein weiterer Sprung nach der Grenze');
  assert.equal(state.lastReason, 'buffer-limit');
  assert.equal(engine.status().bufferLimit, true);
});

test('eine Ausnahme beim Rücksprung lässt den Sprung nicht hängen', async () => {
  const video = makeVideo({
    onSeek: (v, value, ranges) => {
      if (value === 20) throw new Error('Seek abgelehnt');
      extendBuffer(v, value, ranges);
    }
  });
  const state = makeState();
  const engine = makeEngine(state, video);

  await assert.rejects(engine.jumpOnce(), /Seek abgelehnt/);
  assert.equal(state.jumpInProgress, false, 'Sprung ist beendet');
  assert.equal(state.jumpOrigin, null);
  assert.equal(state.lastJumpResult, 'error');
  assert.equal(state.freezeCanvas, null, 'kein hängendes Overlay');
  assert.notEqual(engine.blockReason(), 'busy');
});

test('manuelles Füllen setzt die Wiedergabe automatisch fort', async () => {
  const video = makeVideo({ start: 20, ranges: [[0, 40]], onSeek: extendBuffer });
  video.paused = false;
  const state = makeState({ settings: { targetSeconds: 30 } });
  const engine = makeEngine(state, video);

  await engine.fillBuffer();

  assert.ok(state.lastFill, 'Füllergebnis vorhanden');
  assert.equal(state.lastFill.result, 'full');
  assert.equal(state.lastFill.resumed, true, 'Resume-Status ist wahr');
  assert.equal(video.paused, false, 'Wiedergabe läuft wieder');
});

test('manuelles Füllen meldet eine verweigerte Wiedergabe', async () => {
  const video = makeVideo({ start: 20, ranges: [[0, 40]], onSeek: extendBuffer });
  video.paused = false;
  video.play = () => Promise.reject(new Error('vom Player abgelehnt'));
  const state = makeState({ settings: { targetSeconds: 30 } });
  const engine = makeEngine(state, video);

  await engine.fillBuffer();

  assert.ok(state.lastFill, 'Füllergebnis vorhanden');
  assert.equal(state.lastFill.resumed, false, 'Resume-Fehler wird gemeldet');
  assert.equal(video.paused, true);
});

test('an der Speichergrenze wird kein weiterer Sprung gestartet', async () => {
  let seeks = 0;
  const video = makeVideo({
    duration: 3600,
    start: 20,
    ranges: [[0, 60]],
    onSeek: () => {
      seeks += 1;
    }
  });
  const state = makeState({ bufferLimit: true });
  const engine = makeEngine(state, video);

  assert.equal(await engine.jumpOnce(), 'skipped');
  assert.equal(seeks, 0);
  assert.equal(engine.blockReason(), 'buffer-limit');
});
