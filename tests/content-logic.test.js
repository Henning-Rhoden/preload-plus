'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const sandbox = {};
vm.runInNewContext(read('content/logic.js'), sandbox, { filename: 'logic.js' });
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

test('bufferedAheadAt misst an einer beliebigen Position', () => {
  const v = video(0, [[0, 20], [30, 40]]);
  assert.equal(L.bufferedAheadAt(v, 10), 10);
  assert.ok(Math.abs(L.bufferedAheadAt(v, 39.9) - 0.1) < 1e-9);
  assert.equal(L.bufferedAheadAt(v, 25), 0);
  assert.equal(L.bufferedAheadAt(v, 40), 0);
  assert.equal(L.bufferedAheadAt(v, 0), 20);
  // Die Anzeige während eines Sprungs nutzt die Startposition, nicht den
  // temporären Sprungpunkt.
  assert.equal(L.bufferedAheadAt(v, 29.8), 10.2);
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

test('shouldResume entscheidet nur für eine vorher laufende Wiedergabe', () => {
  const base = { wasPlaying: true, paused: true, ended: false, touchedByUser: false };
  assert.equal(L.shouldResume(base), true);
  assert.equal(L.shouldResume({ ...base, wasPlaying: false }), false);
  assert.equal(L.shouldResume({ ...base, paused: false }), false);
  assert.equal(L.shouldResume({ ...base, ended: true }), false);
  assert.equal(L.shouldResume({ ...base, touchedByUser: true }), false);
});

test('fillAction versucht nur mit schrumpfender Weite oder Zugewinn erneut', () => {
  const base = { result: 'timeout', shrank: true, grew: false, timeouts: 1 };
  // Jede echte Nutzeraktion beendet den Lauf, auch wenn der Sprung erfolgreich war.
  assert.equal(L.fillAction({ ...base, userActed: true }), 'stop');
  assert.equal(L.fillAction({ ...base, result: 'ok', userActed: true }), 'stop');
  assert.equal(L.fillAction({ ...base, result: 'ok' }), 'continue');
  assert.equal(L.fillAction({ ...base, result: 'skipped' }), 'stop');
  assert.equal(L.fillAction({ ...base, result: 'capped' }), 'stop');
  assert.equal(L.fillAction(base), 'retry');
  assert.equal(L.fillAction({ ...base, shrank: false, grew: true }), 'retry');
  assert.equal(L.fillAction({ ...base, shrank: false, grew: false }), 'stop');
  assert.equal(L.fillAction({ ...base, timeouts: L.FILL_MAX_TIMEOUTS }), 'retry');
  assert.equal(L.fillAction({ ...base, timeouts: L.FILL_MAX_TIMEOUTS + 1 }), 'stop');
});

test('fillAction beendet den Lauf bei einer Nutzeraktion', () => {
  const base = { result: 'ok', shrank: false, grew: true, timeouts: 0 };
  assert.equal(L.fillAction({ ...base, userActed: true }), 'stop');
  assert.equal(L.fillAction({ ...base, userActed: false }), 'continue');
  assert.equal(
    L.fillAction({ ...base, result: 'timeout', userActed: true }),
    'stop'
  );
});

test('canStartFill blockiert parallele Läufe und laufende Sprünge', () => {
  const base = { manualRunning: false, jumpInProgress: false, onWatchPage: true };
  assert.equal(L.canStartFill(base), true);
  assert.equal(L.canStartFill({ ...base, manualRunning: true }), false);
  assert.equal(L.canStartFill({ ...base, jumpInProgress: true }), false);
  assert.equal(L.canStartFill({ ...base, onWatchPage: false }), false);
  assert.equal(L.canStartFill({ ...base, manualRunning: true, jumpInProgress: true }), false);
});

test('shouldSendBadge sendet Wechsel und Heartbeat während eines Sprungs', () => {
  const now = 1_000_000;
  const base = { busy: true, low: false, lastBusy: null, lastLow: false, lastSentAt: 0, now };
  assert.equal(L.shouldSendBadge(base), true);
  assert.equal(L.shouldSendBadge({ ...base, lastBusy: true, lastSentAt: now - 1 }), false);
  assert.equal(
    L.shouldSendBadge({ ...base, lastBusy: true, lastSentAt: now - L.BADGE_HEARTBEAT_MS }),
    true
  );
  assert.equal(L.shouldSendBadge({ ...base, busy: false, lastBusy: true }), true);
  assert.equal(L.shouldSendBadge({ ...base, busy: false, lastBusy: false }), false);
  // Ein Wechsel von idle zu busy gewinnt immer, auch direkt nach einem Senden.
  assert.equal(L.shouldSendBadge({ ...base, lastBusy: false, lastSentAt: now }), true);
});

test('shouldSendBadge warnt orange und hält den Warnpunkt am Leben', () => {
  const now = 1_000_000;
  const base = {
    busy: false,
    low: true,
    lastBusy: false,
    lastLow: false,
    lastSentAt: now,
    now
  };
  assert.equal(L.shouldSendBadge(base), true, 'Warnung erscheint');
  assert.equal(L.shouldSendBadge({ ...base, lastLow: true }), false);
  assert.equal(
    L.shouldSendBadge({ ...base, lastLow: true, lastSentAt: now - L.BADGE_HEARTBEAT_MS }),
    true,
    'Warnpunkt überlebt einen Worker-Neustart'
  );
  assert.equal(L.shouldSendBadge({ ...base, low: false, lastLow: true }), true, 'Warnung endet');
  // Rot gewinnt und löst keinen Dauer-Heartbeat durch low aus.
  const busy = { ...base, busy: true, low: true, lastLow: false };
  assert.equal(L.shouldSendBadge(busy), true);
  assert.equal(
    L.shouldSendBadge({ ...busy, lastBusy: true, lastSentAt: now - 5000 }),
    false
  );
  assert.equal(
    L.shouldSendBadge({ ...busy, lastBusy: true, lastSentAt: now - L.BADGE_HEARTBEAT_MS }),
    true
  );
});

test('bufferWarning erkennt knappen Puffer und Stocken nur bei Wiedergabe', () => {
  const base = {
    bufferedAhead: 30,
    playing: true,
    tabPaused: false,
    jumpInProgress: false,
    stalled: false
  };
  assert.equal(L.bufferWarning(base), 'none');
  assert.equal(L.bufferWarning({ ...base, bufferedAhead: L.LOW_BUFFER_SECONDS - 0.1 }), 'low');
  // Genau an der Schwelle ist der Puffer noch nicht knapp.
  assert.equal(L.bufferWarning({ ...base, bufferedAhead: L.LOW_BUFFER_SECONDS }), 'none');
  assert.equal(L.bufferWarning({ ...base, stalled: true }), 'stalled');
  assert.equal(L.bufferWarning({ ...base, stalled: true, playing: false }), 'none');
  assert.equal(L.bufferWarning({ ...base, enabled: false, bufferedAhead: 1 }), 'none');
  assert.equal(L.bufferWarning({ ...base, enabled: false, stalled: true }), 'none');
  assert.equal(L.bufferWarning({ ...base, playing: false, bufferedAhead: 1 }), 'none');
  assert.equal(L.bufferWarning({ ...base, tabPaused: true, bufferedAhead: 1 }), 'none');
  assert.equal(L.bufferWarning({ ...base, jumpInProgress: true, bufferedAhead: 1 }), 'none');
  assert.equal(L.bufferWarning({ ...base, stalled: true, jumpInProgress: true }), 'none');
});

test('effectiveTargetSeconds begrenzt das Ziel auf die Restlaufzeit', () => {
  const target = { targetSeconds: 240, duration: 600, currentTime: 0 };
  assert.equal(L.effectiveTargetSeconds(target), 240);
  assert.equal(L.effectiveTargetSeconds({ ...target, currentTime: 500 }), 100);
  assert.equal(L.effectiveTargetSeconds({ ...target, duration: 180 }), 180);
  assert.equal(L.effectiveTargetSeconds({ ...target, duration: 180, currentTime: 170 }), 10);
  assert.equal(L.effectiveTargetSeconds({ ...target, currentTime: 700 }), 0);
  // Unbekannte Dauer oder Position darf das eingestellte Ziel nicht verfälschen.
  assert.equal(L.effectiveTargetSeconds({ ...target, duration: NaN }), 240);
  assert.equal(L.effectiveTargetSeconds({ ...target, currentTime: NaN }), 240);
});

test('isTargetReached berücksichtigt Videoende und kleine Rundungsfehler', () => {
  const base = {
    targetSeconds: 240,
    duration: 600,
    currentTime: 120,
    bufferedAhead: 240
  };
  assert.equal(L.isTargetReached(base), true);
  assert.equal(
    L.isTargetReached({ ...base, bufferedAhead: 240 - L.TARGET_TOLERANCE_SECONDS }),
    true
  );
  assert.equal(
    L.isTargetReached({ ...base, bufferedAhead: 240 - L.TARGET_TOLERANCE_SECONDS - 0.1 }),
    false
  );
  // Am Videoende ist bereits ein Puffer von 0 Sekunden "vollständig".
  assert.equal(
    L.isTargetReached({ ...base, duration: 120, currentTime: 120, bufferedAhead: 0 }),
    true
  );
  assert.equal(
    L.isTargetReached({ ...base, duration: 180, bufferedAhead: 60 }),
    true
  );
});

test('nextNoGainStreak zählt nur echte Sprünge ohne Zuwachs', () => {
  assert.equal(L.nextNoGainStreak({}), 1);
  assert.equal(L.nextNoGainStreak({ streak: 2 }), 3);
  assert.equal(L.nextNoGainStreak({ streak: 2, buffered: true }), 0);
  assert.equal(L.nextNoGainStreak({ streak: 2, aborted: true }), 0);
  assert.ok(L.BUFFER_LIMIT_STREAK >= 2);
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

test('jumpResult halbiert nur echte Timeouts, nicht einen Nutzer-Play', () => {
  assert.equal(L.jumpResult({ buffered: true }), 'ok');
  assert.equal(L.jumpResult({ buffered: false, abortedByPlay: true }), 'capped');
  // Auch während der Wiedergabe ist ein fehlender Puffer ein Timeout.
  assert.equal(L.jumpResult({ buffered: false, abortedByPlay: false }), 'timeout');
  assert.equal(L.jumpResult(), 'timeout');
});

test('isExpectedSeek erkennt nur den passenden eigenen Seek', () => {
  const base = { expectedTime: 120, expectedUntil: 2000, currentTime: 120.2, now: 1500 };
  assert.equal(L.isExpectedSeek(base), true);
  assert.equal(L.isExpectedSeek({ ...base, currentTime: 121 }), false);
  assert.equal(L.isExpectedSeek({ ...base, now: 2001 }), false);
  assert.equal(L.isExpectedSeek({ ...base, expectedTime: null }), false);
  assert.equal(L.isExpectedSeek({ ...base, currentTime: NaN }), false);
  assert.equal(L.isExpectedSeek(), false);
});

test('isTargetReached behandelt den Rest am Videoende als vollständig', () => {
  const base = { targetSeconds: 240, duration: 600, currentTime: 598 };
  // 2 s Rest, davon 1,2 s ungepuffert: kein sinnvoller Sprung mehr.
  assert.equal(L.isTargetReached({ ...base, bufferedAhead: 0.8 }), true);
  assert.equal(L.isTargetReached({ ...base, currentTime: 599, bufferedAhead: 0 }), true);
  // Genau oberhalb der Toleranz bleibt das Ziel erreichbar.
  assert.equal(
    L.isTargetReached({
      ...base,
      currentTime: 596,
      bufferedAhead: 2
    }),
    false
  );
});

test('shouldRestoreAfterHop schützt nur echte Nutzereingaben', () => {
  const base = {
    currentTime: 58,
    origin: 20,
    target: 43,
    userInputAt: 0,
    hopStartedAt: 1000
  };
  // Player-interner Seek (keine Eingabe) → zurückspringen.
  assert.equal(L.shouldRestoreAfterHop(base), true);
  // Steht bereits an der Ausgangsposition → nichts tun.
  assert.equal(L.shouldRestoreAfterHop({ ...base, currentTime: 20.1 }), false);
  // Bestätigte Nutzereingabe an einer anderen Position → respektieren.
  assert.equal(L.shouldRestoreAfterHop({ ...base, userInputAt: 1500 }), false);
  // Eingabe, aber die Wiedergabe steht noch am Sprungziel → zurückspringen.
  assert.equal(
    L.shouldRestoreAfterHop({ ...base, currentTime: 43.5, userInputAt: 1500 }),
    true
  );
  // Eingabe vor dem Sprung zählt nicht.
  assert.equal(L.shouldRestoreAfterHop({ ...base, userInputAt: 900 }), true);
  // Rückspulen vor die Ausgangsposition ist ein Nutzer-Seek, auch ohne Event.
  assert.equal(L.shouldRestoreAfterHop({ ...base, currentTime: 10 }), false);
  assert.equal(L.shouldRestoreAfterHop({ ...base, currentTime: 19 }), true);
  assert.equal(L.shouldRestoreAfterHop({}), false);
});

test('isEditableTarget trennt Formularfelder von Player-Eingaben', () => {
  assert.equal(L.isEditableTarget({ tagName: 'INPUT' }), true);
  assert.equal(L.isEditableTarget({ tagName: 'textarea' }), true);
  assert.equal(L.isEditableTarget({ tagName: 'SELECT' }), true);
  assert.equal(L.isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(L.isEditableTarget({ tagName: 'DIV' }), false);
  assert.equal(L.isEditableTarget({ tagName: 'BODY' }), false);
  assert.equal(L.isEditableTarget({}), false);
  assert.equal(L.isEditableTarget(), false);
});

test('bufferEvicted erkennt verlorenen Puffer an der Abspielposition', () => {
  assert.equal(
    L.bufferEvicted({ buffered: true, atOrigin: true, aheadBefore: 50, aheadAfter: 0 }),
    true
  );
  assert.equal(
    L.bufferEvicted({ buffered: true, atOrigin: true, aheadBefore: 50, aheadAfter: 44 }),
    true
  );
  assert.equal(
    L.bufferEvicted({ buffered: true, atOrigin: true, aheadBefore: 50, aheadAfter: 49.5 }),
    false
  );
  assert.equal(
    L.bufferEvicted({ buffered: false, atOrigin: true, aheadBefore: 50, aheadAfter: 0 }),
    false
  );
  assert.equal(
    L.bufferEvicted({ buffered: true, atOrigin: false, aheadBefore: 50, aheadAfter: 0 }),
    false
  );
});

test('hopAdjustment halbiert nur echte Fehlschläge', () => {
  const ok = { buffered: true, gained: 25, endClamped: false };
  assert.equal(L.hopAdjustment(ok), 'grow');
  // Am Videoende begrenzt: weder wachsen noch halbieren.
  assert.equal(L.hopAdjustment({ ...ok, endClamped: true }), 'keep');
  // Nutzer-Play oder Nutzer-Seek verschiebt die Bewertung nicht.
  assert.equal(L.hopAdjustment({ ...ok, abortedByPlay: true }), 'keep');
  assert.equal(L.hopAdjustment({ ...ok, userMovedAway: true }), 'keep');
  // Kein Zuwachs oder Timeout → halbieren.
  assert.equal(L.hopAdjustment({ buffered: true, gained: 0 }), 'shrink');
  assert.equal(L.hopAdjustment({ buffered: false, gained: 0 }), 'shrink');
  // Ein Timeout direkt am Ende ist kein Fehlschlag.
  assert.equal(L.hopAdjustment({ buffered: false, endClamped: true }), 'keep');
  // Kein Zuwachs, aber am Ende begrenzt: nicht halbieren.
  assert.equal(L.hopAdjustment({ buffered: true, gained: 0, endClamped: true }), 'keep');
});

test('isWatchLocation erkennt nur Desktop-Watch-Seiten mit Video-ID', () => {
  assert.equal(L.isWatchLocation({ hostname: 'www.youtube.com', pathname: '/watch', search: '?v=abc' }), true);
  assert.equal(L.isWatchLocation({ hostname: 'youtube.com', pathname: '/watch', search: '?v=abc' }), true);
  assert.equal(L.isWatchLocation({ hostname: 'm.youtube.com', pathname: '/watch', search: '?v=abc' }), false);
  assert.equal(L.isWatchLocation({ hostname: 'www.youtube.com', pathname: '/watch', search: '' }), false);
  assert.equal(L.isWatchLocation({ hostname: 'www.youtube.com', pathname: '/shorts/abc', search: '?v=abc' }), false);
  assert.equal(L.isWatchLocation({ hostname: 'www.youtube.com', pathname: '/watch?v=abc', search: '' }), false);
  assert.equal(L.isWatchLocation(), false);
});

test('isDataSaverActive beachtet Schalter, saveData und langsame Verbindung', () => {
  assert.equal(L.isDataSaverActive({ respectDataSaver: false, saveData: true }), false);
  assert.equal(L.isDataSaverActive({ respectDataSaver: true, saveData: true }), true);
  assert.equal(L.isDataSaverActive({ respectDataSaver: true, effectiveType: '2g' }), true);
  assert.equal(L.isDataSaverActive({ respectDataSaver: true, effectiveType: 'slow-2g' }), true);
  assert.equal(L.isDataSaverActive({ respectDataSaver: true, effectiveType: '3g' }), false);
  assert.equal(L.isDataSaverActive({ respectDataSaver: true }), false);
  assert.equal(L.isDataSaverActive(), false);
});

test('classifyPlayPause unterscheidet eigene Aktion von Nutzereingabe', () => {
  const expected = { paused: true, until: 2000 };
  assert.equal(L.classifyPlayPause({ expectedPlayPause: expected, paused: true, now: 1500 }), 'expected');
  assert.equal(L.classifyPlayPause({ expectedPlayPause: expected, paused: false, now: 1500 }), 'user');
  assert.equal(L.classifyPlayPause({ expectedPlayPause: expected, paused: true, now: 2001 }), 'user');
  assert.equal(L.classifyPlayPause({ expectedPlayPause: null, paused: true, now: 1500 }), 'user');
});

test('classifySeek trennt erwartete, interne und echte Nutzer-Seek aus', () => {
  const expectedSeek = { time: 120, until: 2000 };
  const base = {
    expectedSeek,
    currentTime: 120.2,
    now: 1500,
    jumpInProgress: true,
    userInput: false,
    origin: 20
  };
  // Eigener Sprung.
  assert.equal(L.classifySeek(base), 'expected');
  // Zeitfenster abgelaufen, aber während des Sprungs ohne Eingabe und nicht
  // vor die Ausgangsposition: Player-intern, keine Nutzeraktion.
  assert.equal(
    L.classifySeek({ ...base, expectedSeek: null, currentTime: 58, now: 2500 }),
    'internal'
  );
  // Bestätigte Nutzereingabe an anderer Position.
  assert.equal(
    L.classifySeek({ ...base, expectedSeek: null, currentTime: 58, userInput: true }),
    'user'
  );
  // Rückspulen vor die Ausgangsposition zählt auch ohne Eingabe.
  assert.equal(
    L.classifySeek({ ...base, expectedSeek: null, currentTime: 10, origin: 20 }),
    'user'
  );
  // Außerhalb eines Sprungs ist jeder fremde Seek eine Nutzeraktion.
  assert.equal(
    L.classifySeek({ ...base, expectedSeek: null, currentTime: 58, jumpInProgress: false }),
    'user'
  );
});
