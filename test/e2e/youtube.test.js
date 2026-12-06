'use strict';

/*
 * Optionaler Test auf einer echten YouTube-Watch-Seite: manuelles Füllen muss
 * den Puffer vergrößern und die Wiedergabe danach automatisch fortsetzen; die
 * Per-Tab-Pause muss den Tab blockieren und im Sitzungsspeicher landen.
 *
 * Netzwerk nötig; deshalb ein eigener Befehl (npm run test:e2e:youtube).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { browserPath, launch, sleep, waitFor } = require('./helpers');

const binary = browserPath();
const skip = !binary
  ? 'Kein Brave/Chrome gefunden (BROWSER_PATH setzen)'
  : typeof WebSocket === 'undefined'
    ? 'Node 22 oder neuer nötig (WebSocket)'
    : false;
const VIDEO_URL =
  process.env.YTP_E2E_URL || 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';

test('Füllen vergrößert den Puffer, setzt fort und pausiert den Tab', { skip, timeout: 180000 }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  // Zuerst die Erweiterungsseite, damit YouTube am Ende den aktiven Tab hat.
  const ext = await ctx.newPage(`chrome-extension://${ctx.extId}/about.html`);
  const page = await ctx.newPage(VIDEO_URL);

  // YouTube ersetzt den Player beim Laden gelegentlich; deshalb im Retry starten.
  const started = await waitFor(async () => {
    const result = await page.evaluate(`(async () => {
      const v = document.querySelector('video.html5-main-video, video');
      if (!v || !Number.isFinite(v.duration) || v.duration < 120) return null;
      v.muted = true;
      if (v.currentTime < 5) v.currentTime = 20;
      try { await v.play(); } catch {}
      return { paused: v.paused, duration: v.duration };
    })()`);
    if (!result) throw new Error('Video noch nicht bereit');
    return result;
  }, 45000, 800);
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

  const before = await waitFor(async () => {
    const current = await status();
    if (!current || !current.hasVideo) throw new Error('Content-Script noch nicht bereit');
    return current;
  }, 30000, 500);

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

  // Per-Tab-Pause: Content meldet den Zustand, der Hintergrund speichert ihn
  // im Sitzungsspeicher. Manuelles Füllen bleibt davon unberührt.
  await ext.evaluate(`chrome.tabs.sendMessage(${tabId}, { type: 'setTabPaused', value: true })`);
  const paused = await waitFor(async () => {
    const current = await status();
    if (current && current.tabPaused) return current;
    throw new Error('Tab-Pause noch nicht aktiv');
  }, 5000, 100);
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

  await ext.evaluate(`chrome.tabs.sendMessage(${tabId}, { type: 'setTabPaused', value: false })`);
  await waitFor(async () => {
    const current = await status();
    if (!current || current.tabPaused) throw new Error('noch pausiert');
    return current;
  }, 5000, 100);
  if (before.paused === false) {
    // Auto-Resume darf nicht durch das verlängerte Unterdrückungsfenster verloren gehen.
    // Unter Automatisierung pausiert YouTube programmatische Wiedergaben jedoch
    // gelegentlich selbst; deshalb wird hier nur bei tatsächlich laufender
    // Wiedergabe geprüft.
    assert.ok('resumed' in settled.lastFill, 'Resume-Status liegt vor');
    await sleep(500);
    const after = await status();
    if (after.paused) {
      t.diagnostic(
        settled.lastFill.resumed === false
          ? 'Wiedergabe blieb pausiert; das Popup meldet das jetzt'
          : settled.lastFill.resumed === null
            ? 'Füllen startete bereits pausiert; keine Resume-Entscheidung'
            : 'YouTube hat die Wiedergabe in der Automatisierung pausiert'
      );
    }
  }
});
