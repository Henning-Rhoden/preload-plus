'use strict';

/*
 * Optionaler Test auf einer echten YouTube-Watch-Seite: manuelles Füllen muss
 * den Puffer vergrößern und die Wiedergabe danach automatisch fortsetzen; die
 * Per-Tab-Pause muss den Tab blockieren und im Sitzungsspeicher landen. Ein
 * echter Reload muss die Pause anschließend wiederherstellen.
 *
 * Netzwerk nötig; deshalb ein eigener Befehl (npm run test:e2e:youtube).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { browserPath, launch, sleep, waitFor } = require('./helpers');

/**
 * Wartet, bis ein Watch-Video bereit ist (Dauer >= 120 s, Position ab 20 s).
 * YouTube lädt in der Automatisierung gelegentlich nicht beim ersten Versuch;
 * dann wird die Seite frisch neu geladen und noch einmal gewartet.
 * prepare: zusätzlicher Code im Video-Kontext (play/pause).
 * afterNavigate: läuft vor jedem Warteversuch (z. B. pause-Override).
 */
async function loadVideo(page, { prepare = '', afterNavigate = null } = {}) {
  const tryOnce = () =>
    waitFor(async () => {
      const result = await page.evaluate(`(async () => {
        const v = document.querySelector('video.html5-main-video, video');
        if (!v || !Number.isFinite(v.duration) || v.duration < 120) return null;
        v.muted = true;
        if (v.currentTime < 5) v.currentTime = 20;
        ${prepare}
        return { paused: v.paused, duration: v.duration, currentTime: v.currentTime };
      })()`);
      if (!result) throw new Error('Video noch nicht bereit');
      return result;
    }, 45000, 800);

  let started = null;
  let loadError = null;
  for (let attempt = 0; attempt < 2 && !started; attempt++) {
    try {
      if (attempt > 0) {
        await page.goto(VIDEO_URL);
        await sleep(1500);
      }
      if (afterNavigate) await afterNavigate();
      started = await tryOnce();
    } catch (error) {
      loadError = error;
    }
  }
  if (!started) throw loadError || new Error('Video noch nicht bereit');
  return started;
}

const binary = browserPath();
const skip = !binary
  ? process.env.CI
    ? false
    : 'Kein Brave/Chrome gefunden (BROWSER_PATH setzen)'
  : typeof WebSocket === 'undefined'
    ? 'Node 22 oder neuer nötig (WebSocket)'
    : false;
const VIDEO_URL =
  process.env.YTP_E2E_URL || 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';

test('Füllen vergrößert den Puffer, setzt fort und stellt die Tab-Pause nach Reload wieder her', { skip, timeout: 180000 }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  // Zuerst die Erweiterungsseite, damit YouTube am Ende den aktiven Tab hat.
  const ext = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  const page = await ctx.newPage(VIDEO_URL);

  const started = await loadVideo(page, { prepare: 'try { await v.play(); } catch {}' });
  assert.ok(Number.isFinite(started.duration) && started.duration > 120, 'Video ist lang genug');

  const tabId = await ext.evaluate(`(async () => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find((entry) => entry.url && entry.url.includes('youtube.com/watch'));
    return tab ? tab.id : null;
  })()`);
  assert.ok(tabId, 'YouTube-Tab gefunden');

  const status = () =>
    ext.evaluate(`(async () => {
      try { return await chrome.tabs.sendMessage(${tabId}, { type: 'status' }); }
      catch { return null; }
    })()`);

  await waitFor(async () => {
    const current = await status();
    if (!current || !current.hasVideo) throw new Error('Content-Script noch nicht bereit');
    return current;
  }, 30000, 500);

  const before = await status();
  assert.ok(before.bufferedAhead >= 0, 'Status vor dem Füllen');

  await ext.evaluate(`chrome.tabs.sendMessage(${tabId}, { type: 'fillBuffer' })`);

  const grown = await waitFor(
    async () => {
      const current = await status();
      if (!current) throw new Error('kein Status');
      if (current.bufferedAhead >= before.bufferedAhead + 20 || current.full) return current;
      throw new Error('Puffer wächst noch');
    },
    100000,
    1000
  );

  assert.ok(
    grown.bufferedAhead > before.bufferedAhead,
    `Puffer wuchs: ${before.bufferedAhead} → ${grown.bufferedAhead}`
  );

  const settled = await waitFor(async () => {
    const current = await status();
    if (current && !current.manualPreload) return current;
    throw new Error('Füllen läuft noch');
  }, 90000, 1000);

  assert.equal(settled.onWatchPage, true);
  assert.ok(settled.lastFill, 'Füllergebnis vorhanden');

  // Auto-Resume wird im Live-Test nur bestätigt, wenn die Wiedergabe vor dem
  // Füllen wirklich lief und YouTube nicht selbst gepaart/gestartet hat: Der
  // Player pausiert oder startet in der Automatisierung gern selbst, und ein
  // eigenes play() des Players zählt wie eine Nutzeraktion (kein Resume).
  // Den Resume-Pfad decken tests/preload.test.js (Erfolg und Verweigerung)
  // deterministisch ab.
  if (settled.lastFill.resumed === true) {
    await sleep(500);
    const after = await status();
    if (after.paused) {
      t.diagnostic(
        'YouTube hat die Wiedergabe in der Automatisierung erneut pausiert (nicht die Erweiterung)'
      );
    }
  } else {
    t.diagnostic(
      `Auto-Resume im Live-Test nicht bestätigt (resumed=${settled.lastFill.resumed}); deterministisch geprüft in tests/preload.test.js`
    );
  }

  // Per-Tab-Pause: Content meldet den Zustand, der Hintergrund speichert ihn
  // im Sitzungsspeicher. Manuelles Füllen bleibt davon unberührt.
  await ext.evaluate(`chrome.tabs.sendMessage(${tabId}, { type: 'setTabPaused', value: true })`);
  // Direkt nach dem Füllen kann ein automatischer Sprung noch laufen (reason
  // "busy"); deshalb warten, bis die Pause als Grund gemeldet wird.
  const paused = await waitFor(async () => {
    const current = await status();
    if (current && current.tabPaused && current.reason === 'tab-paused') return current;
    throw new Error('Tab-Pause noch nicht aktiv');
  }, 10000, 200);
  assert.equal(paused.reason, 'tab-paused');
  const pausedTabs = await waitFor(async () => {
    const stored = await ext.evaluate(`(async () => {
      const result = await chrome.storage.session.get('pausedTabs');
      return result.pausedTabs || {};
    })()`);
    if (!stored[tabId]) throw new Error('noch nicht gespeichert');
    return stored;
  }, 5000, 100);
  assert.equal(Boolean(pausedTabs[tabId]), true, 'Tab-Pause im Sitzungsspeicher');

  // Echter Reload: Der Content startet neu und muss die Pause aus dem
  // Sitzungsspeicher des Hintergrunds wieder einsetzen.
  await page.goto(VIDEO_URL);
  const restored = await waitFor(async () => {
    const current = await status();
    if (!current) throw new Error('Content-Script nach Reload noch nicht bereit');
    if (!current.tabPaused) throw new Error('Pause nach Reload noch nicht wiederhergestellt');
    if (current.reason !== 'tab-paused') {
      throw new Error(`Pause blockiert nach Reload noch nicht (${current.reason})`);
    }
    return current;
  }, 30000, 300);
  assert.equal(restored.tabPaused, true);
  assert.equal(restored.reason, 'tab-paused');

  const storedAfterReload = await ext.evaluate(`(async () => {
    const result = await chrome.storage.session.get('pausedTabs');
    return result.pausedTabs || {};
  })()`);
  assert.equal(Boolean(storedAfterReload[tabId]), true, 'Pause überlebt den Reload');

  await ext.evaluate(`chrome.tabs.sendMessage(${tabId}, { type: 'setTabPaused', value: false })`);
  await waitFor(async () => {
    const current = await status();
    if (!current || current.tabPaused) throw new Error('noch pausiert');
    return current;
  }, 5000, 100);
});

test('Nutzer-Seek während des Füllens beendet den Lauf und bleibt erhalten', { skip, timeout: 120000 }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const ext = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  // Großes Ziel, damit der Fülllauf beim Nutzer-Seek sicher noch läuft.
  await ext.evaluate(
    `chrome.storage.sync.set({ enabled: true, targetSeconds: 600, stepSeconds: 6, intervalSeconds: 2, stepTimeoutMs: 12000, preloadMode: 'paused' })`
  );
  await sleep(300);

  const page = await ctx.newPage(VIDEO_URL);
  const started = await loadVideo(page, { prepare: 'v.pause();' });
  assert.ok(started.duration > 120, 'Video ist lang genug');

  const tabId = await ext.evaluate(`(async () => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find((entry) => entry.url && entry.url.includes('youtube.com/watch'));
    return tab ? tab.id : null;
  })()`);
  assert.ok(tabId, 'YouTube-Tab gefunden');

  const status = () =>
    ext.evaluate(`(async () => {
      try { return await chrome.tabs.sendMessage(${tabId}, { type: 'status' }); }
      catch { return null; }
    })()`);

  await waitFor(async () => {
    const current = await status();
    if (!current || !current.hasVideo) throw new Error('Content-Script noch nicht bereit');
    return current;
  }, 30000, 500);

  await ext.evaluate(`chrome.tabs.sendMessage(${tabId}, { type: 'fillBuffer' })`);
  await waitFor(async () => {
    const current = await status();
    if (!current || !current.manualPreload) throw new Error('Füllen läuft noch nicht');
    return current;
  }, 15000, 200);

  // Ein echter Tastendruck (CDP-Eingabe) bestätigt die Nutzeraktion, wie ein
  // Klick im Player. Ohne ihn gilt ein programmatischer Seek während eines
  // Sprungs zwischen Ausgangspunkt und Sprungziel als player-intern und wird
  // zurückgesetzt – der Player löst solche Seeks z. B. bei Qualitätswechseln aus.
  const shiftKey = { key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16, nativeVirtualKeyCode: 16 };
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...shiftKey });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...shiftKey });

  const userPosition = await page.evaluate(`(() => {
    const v = document.querySelector('video.html5-main-video, video');
    if (!v) return null;
    // Für die spätere Prüfung merken, ob YouTube dasselbe Video-Element behält.
    window.__ytpTestVideo = v;
    v.currentTime = Math.max(2, v.currentTime - 8);
    return v.currentTime;
  })()`);
  assert.ok(Number.isFinite(userPosition), 'Nutzerposition gesetzt');

  const settled = await waitFor(async () => {
    const current = await status();
    if (!current) throw new Error('kein Status');
    if (current.manualPreload) throw new Error('Füllen läuft noch');
    return current;
  }, 30000, 250);
  assert.ok(settled.lastFill, 'Füllergebnis vorhanden');

  // Der Lauf darf die Nutzerposition nicht wieder auf ein Sprungziel ziehen.
  const afterStop = await page.evaluate(`(() => {
    const v = document.querySelector('video.html5-main-video, video');
    if (!v) return null;
    return { currentTime: v.currentTime, sameElement: v === window.__ytpTestVideo };
  })()`);
  assert.ok(afterStop, 'Video noch vorhanden');
  if (afterStop.sameElement) {
    assert.ok(
      Math.abs(afterStop.currentTime - userPosition) < 2,
      `Nutzerposition nach dem Stopp: ${userPosition} → ${afterStop.currentTime}`
    );
  } else {
    t.diagnostic('YouTube hat das Video-Element direkt nach dem Stopp ausgetauscht');
  }

  // Auch ein verzögerter Sprung darf die Position nicht mehr verändern.
  // YouTube setzt in der Automatisierung gelegentlich das Video neu auf (neues
  // Element oder loadstart/emptied, Position dann 0). Das wird über einen
  // kurzen Zeitraum beobachtet und als Diagnose gemeldet, nicht als Fehler der
  // Erweiterung. Ein Sprung der Erweiterung würde an das Puffer-Ende führen.
  await page.evaluate(`(() => {
    const v = document.querySelector('video.html5-main-video, video');
    if (!v) return;
    window.__ytpPlayerReset = false;
    for (const type of ['emptied', 'loadstart', 'abort']) {
      v.addEventListener(type, () => { window.__ytpPlayerReset = true; }, { once: true });
    }
    v.pause();
  })()`);
  const history = [];
  for (let i = 0; i < 4; i += 1) {
    await sleep(300);
    const snapshot = await page.evaluate(`(() => {
      const v = document.querySelector('video.html5-main-video, video');
      if (!v) return null;
      return {
        currentTime: v.currentTime,
        sameElement: v === window.__ytpTestVideo,
        playerReset: Boolean(window.__ytpPlayerReset),
        readyState: v.readyState
      };
    })()`);
    history.push(snapshot);
  }
  const last = history[history.length - 1];
  assert.ok(last, 'Video noch vorhanden');
  if (last.sameElement && Math.abs(last.currentTime - userPosition) < 2) {
    // Nutzerposition bleibt erhalten.
  } else if (!last.sameElement || last.playerReset) {
    t.diagnostic(
      `YouTube hat das Video in der Automatisierung neu aufgesetzt (Verlauf: ${JSON.stringify(history)})`
    );
  } else {
    assert.fail(
      `Nutzerposition bleibt erhalten: ${userPosition} → ${last.currentTime} (Verlauf: ${JSON.stringify(history)})`
    );
  }
});

test('Stall-Warnung erscheint bei unterbrochener Wiedergabe', { skip, timeout: 120000 }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const ext = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  const page = await ctx.newPage(VIDEO_URL);
  // YouTube pausiert programmatische Wiedergaben in der Automatisierung
  // gelegentlich selbst. Für diesen Test bleibt das Video laufen; gefüllt
  // wird hier nicht. Der Override wird nach jedem Neuladen erneut gesetzt.
  const keepPlaying = () => page.evaluate('HTMLMediaElement.prototype.pause = function () {};');
  const started = await loadVideo(page, {
    prepare: 'try { await v.play(); } catch {}',
    afterNavigate: keepPlaying
  });
  assert.ok(Number.isFinite(started.duration) && started.duration > 120, 'Video ist lang genug');

  const tabId = await ext.evaluate(`(async () => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find((entry) => entry.url && entry.url.includes('youtube.com/watch'));
    return tab ? tab.id : null;
  })()`);
  assert.ok(tabId, 'YouTube-Tab gefunden');

  const status = () =>
    ext.evaluate(`(async () => {
      try { return await chrome.tabs.sendMessage(${tabId}, { type: 'status' }); }
      catch { return null; }
    })()`);

  await waitFor(async () => {
    const current = await status();
    if (!current || !current.hasVideo) throw new Error('Content-Script noch nicht bereit');
    return current;
  }, 30000, 500);

  // Erst warten, bis die Seite ruhig ist: Direkt nach dem Start kann ein echtes
  // playing/canplay den geplanten Stall-Timer wieder löschen und der Test
  // würde die Warnung zu früh erwarten.
  await waitFor(async () => {
    const current = await status();
    if (!current) throw new Error('kein Status');
    if (current.reason === 'init' || current.reason === 'loading') {
      throw new Error('Seite noch im Start');
    }
    return current;
  }, 15000, 250);
  await sleep(1500);
  await waitFor(async () => {
    const ready = await page.evaluate(`(() => {
      const v = document.querySelector('video.html5-main-video, video');
      return v ? { readyState: v.readyState, paused: v.paused } : null;
    })()`);
    if (!ready || ready.readyState < 2) throw new Error('Video noch nicht bereit');
    if (ready.paused) throw new Error('Video pausiert');
    return ready;
  }, 15000, 250);

  await page.send('Network.enable');
  const target = await page.evaluate(`(() => {
    const v = document.querySelector('video.html5-main-video, video');
    if (!v) return null;
    let bufferEnd = 0;
    for (let i = 0; i < v.buffered.length; i++) {
      bufferEnd = Math.max(bufferEnd, v.buffered.end(i));
    }
    return Math.min(v.duration - 2, Math.max(v.currentTime + 30, bufferEnd + 20));
  })()`);
  assert.ok(Number.isFinite(target), 'Zielposition für den Stall-Test vorhanden');

  // Offline schalten und über den Puffer hinaus springen. Der Player kann das
  // Segment nicht laden, der Content-Script muss nach 1,2 s warnen. `play()`
  // wird nicht awaited: Bei fehlenden Daten bleibt sein Promise offen, während
  // das Video bereits auf `waiting` steht.
  await page.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0
  });
  const setup = await page.evaluate(`(() => {
    const v = document.querySelector('video.html5-main-video, video');
    v.muted = true;
    v.currentTime = ${target};
    try { v.play().catch(() => {}); } catch {}
    return { paused: v.paused, currentTime: v.currentTime };
  })()`);
  assert.equal(setup.paused, false, 'Wiedergabe läuft im Stall-Test');

  try {
    const stalled = await waitFor(async () => {
      const current = await status();
      if (!current) throw new Error('kein Status');
      if (!current.stalled) throw new Error('Stocken noch nicht erkannt');
      return current;
    }, 15000, 300);
    assert.equal(stalled.stalled, true);
    assert.equal(stalled.onWatchPage, true);
  } finally {
    await page.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1
    });
  }
});
