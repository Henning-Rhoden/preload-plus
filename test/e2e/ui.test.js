'use strict';

/*
 * Prüft die drei Erweiterungsseiten in einem echten Browser:
 * neue Füllzustände, Warnungs-Live-Region, Laden der Icons, keine Fehler.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { browserPath, launch, waitFor } = require('./helpers');
const { version } = require('../../manifest.json');

const binary = browserPath();
const skip = !binary
  ? process.env.CI
    ? false
    : 'Kein Brave/Chrome gefunden (BROWSER_PATH setzen)'
  : typeof WebSocket === 'undefined'
    ? 'Node 22 oder neuer nötig (WebSocket)'
    : false;

const BASE = {
  onWatchPage: true,
  enabled: true,
  targetSeconds: 240,
  jumpInProgress: false,
  manualPreload: false,
  effectiveHop: 3,
  hopLocked: false,
  reason: 'interval',
  lastJump: 'ok',
  videoVisible: true,
  dataSaver: false,
  hasVideo: true,
  paused: true,
  currentTime: 120,
  duration: 634,
  bufferedAhead: 186,
  bufferedTotal: 214,
  fillable: true,
  full: false,
  targetCapped: false,
  bufferLimit: false,
  lastFill: null
};

const render = (status) =>
  `(async () => {
    await globalThis.I18N.ready;
    render(${JSON.stringify(status)});
    return {
      label: document.getElementById('fill-label').textContent,
      disabled: document.getElementById('fill').disabled,
      hint: document.getElementById('hint').hidden ? '' : document.getElementById('hint').textContent,
      pauseHidden: document.getElementById('tab-pause').hidden,
      pauseLabel: document.getElementById('tab-pause-label').textContent,
      pausePressed: document.getElementById('tab-pause').getAttribute('aria-pressed'),
      progress: document.getElementById('progress').style.width,
      progressValue: document.getElementById('progress-track').getAttribute('aria-valuenow'),
      version: document.getElementById('version').textContent
    };
  })()`;

test('Popup zeigt Puffer-voll-, Teilfüll- und Nicht-vorladbar-Zustand', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const options = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  await options.evaluate("chrome.storage.sync.set({ language: 'de' })");
  await options.close();

  const popup = await ctx.newPage(`chrome-extension://${ctx.extId}/popup/popup.html`);

  const idle = await popup.evaluate(render(BASE));
  assert.equal(idle.label, 'Puffer auffüllen');
  assert.equal(idle.disabled, false);
  assert.equal(idle.version, `v${version}`, 'Version kommt aus dem Manifest');

  // Fehlt eine Übersetzung, zeigt das Popup den Schlüssel statt abzustürzen.
  const missingLabel = await popup.evaluate("label('__does_not_exist__')");
  assert.equal(missingLabel, '__does_not_exist__');

  const full = await popup.evaluate(render({ ...BASE, bufferedAhead: 240, full: true }));
  assert.equal(full.label, 'Puffer voll');
  assert.equal(full.disabled, true);
  assert.match(full.hint, /Zielpuffer erreicht/);

  // Am Videoende ist das Ziel auf die Restlaufzeit begrenzt. Der Hinweis soll
  // nicht suggerieren, dass noch ein größerer Puffer möglich wäre.
  const videoEnd = await popup.evaluate(
    render({
      ...BASE,
      targetSeconds: 120,
      targetCapped: true,
      currentTime: 120,
      bufferedAhead: 120,
      full: true
    })
  );
  assert.equal(videoEnd.label, 'Puffer voll');
  assert.equal(videoEnd.disabled, true);
  assert.match(videoEnd.hint, /Videoende/);
  assert.doesNotMatch(videoEnd.hint, /Zielpuffer erreicht/);

  // Nach mehreren erfolglosen Sprüngen erscheint nur ein vorsichtiger Hinweis;
  // manuelles Füllen bleibt möglich.
  const bufferLimit = await popup.evaluate(render({ ...BASE, bufferLimit: true }));
  assert.equal(bufferLimit.disabled, false);
  assert.match(bufferLimit.hint, /150 MB/);

  const partial = await popup.evaluate(
    render({ ...BASE, lastFill: { result: 'partial', at: Date.now() } })
  );
  assert.match(partial.hint, /nur teilweise/);

  // Ein alter Teilfüll-Hinweis darf während eines neuen Laufs nicht erscheinen.
  const busyPartial = await popup.evaluate(
    render({
      ...BASE,
      manualPreload: true,
      reason: 'busy',
      lastFill: { result: 'partial', at: Date.now() }
    })
  );
  assert.equal(busyPartial.label, 'Puffer wird gefüllt …');
  assert.doesNotMatch(busyPartial.hint, /teilweise/);

  const live = await popup.evaluate(render({ ...BASE, duration: 0, fillable: false }));
  assert.equal(live.disabled, true);
  assert.match(live.hint, /Livestreams/);

  // Knapper Puffer und Stocken sind Warnungen, blockieren das Füllen aber nicht.
  const low = await popup.evaluate(render({ ...BASE, lowBuffer: true }));
  assert.equal(low.disabled, false);
  assert.match(low.hint, /knapp/);
  assert.equal(low.pauseLabel, 'Diesen Tab pausieren');
  assert.equal(low.pausePressed, 'false');

  const stalled = await popup.evaluate(render({ ...BASE, stalled: true }));
  assert.equal(stalled.disabled, false);
  assert.match(stalled.hint, /stockt/);
  assert.match(stalled.hint, /Puffer ist knapp/);
  assert.doesNotMatch(stalled.hint, /wird nachgeladen/);

  // Die Tab-Pause lässt sich im Popup erkennen und wieder aufheben; manuelles
  // Füllen bleibt ausdrücklich möglich.
  const tabPaused = await popup.evaluate(
    render({ ...BASE, tabPaused: true, reason: 'tab-paused' })
  );
  assert.equal(tabPaused.pauseLabel, 'Tab wieder aktivieren');
  assert.equal(tabPaused.pausePressed, 'true');
  assert.equal(tabPaused.pauseHidden, false);
  assert.equal(tabPaused.disabled, false);
  assert.match(tabPaused.hint, /für diesen Tab pausiert/);

  // Bei nicht füllbarem Video oder erreichtem Ziel darf der Pause-Hinweis
  // kein manuelles Füllen versprechen.
  const tabPausedLive = await popup.evaluate(
    render({ ...BASE, duration: 0, fillable: false, tabPaused: true, reason: 'tab-paused' })
  );
  assert.equal(tabPausedLive.disabled, true);
  assert.match(tabPausedLive.hint, /pausiert/);
  assert.match(tabPausedLive.hint, /Livestreams/);
  assert.doesNotMatch(tabPausedLive.hint, /Manuelles Füllen/);

  const tabPausedFull = await popup.evaluate(
    render({ ...BASE, bufferedAhead: 240, full: true, tabPaused: true, reason: 'tab-paused' })
  );
  assert.equal(tabPausedFull.disabled, true);
  assert.match(tabPausedFull.hint, /pausiert/);
  assert.match(tabPausedFull.hint, /Zielpuffer/);
  assert.doesNotMatch(tabPausedFull.hint, /Manuelles Füllen/);

  // Datensparmodus und unsichtbares Video erklären, warum nicht vorgeladen wird.
  const dataSaver = await popup.evaluate(render({ ...BASE, reason: 'data-saver' }));
  assert.match(dataSaver.hint, /Datensparmodus/);
  const hidden = await popup.evaluate(render({ ...BASE, reason: 'hidden' }));
  assert.match(hidden.hint, /nicht sichtbar/);

  // Am exakten Videoende ist das Ziel 0; ein voller Puffer ist trotzdem 100 %.
  const end = await popup.evaluate(
    render({
      ...BASE,
      targetSeconds: 0,
      targetCapped: true,
      currentTime: 634,
      bufferedAhead: 0,
      full: true
    })
  );
  assert.equal(end.progress, '100%');
  assert.equal(end.progressValue, '100');

  const noPage = await popup.evaluate(
    render({ ...BASE, hasVideo: false, onWatchPage: false })
  );
  assert.equal(noPage.pauseHidden, true);

  const pausedOnHome = await popup.evaluate(
    render({ ...BASE, hasVideo: false, onWatchPage: false, tabPaused: true })
  );
  assert.equal(pausedOnHome.pauseHidden, false, 'Pause bleibt aufhebbar');
  assert.equal(pausedOnHome.pauseLabel, 'Tab wieder aktivieren');
  assert.equal(pausedOnHome.pausePressed, 'true');

  // Konnte die Wiedergabe nicht fortgesetzt werden, ist das der wichtigere
  // Hinweis als "Puffer voll".
  const resumeFailed = await popup.evaluate(
    render({
      ...BASE,
      bufferedAhead: 240,
      full: true,
      lastFill: { result: 'full', at: Date.now(), gained: 215, durationMs: 9000, resumed: false }
    })
  );
  assert.match(resumeFailed.hint, /läuft nicht weiter/);

  assert.deepEqual(popup.errors, [], 'keine Konsolenfehler im Popup');
  await popup.close();
});

test('Options-Warnung ist Live-Region und erscheint bei großem Ziel', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const page = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  const attrs = await page.evaluate(
    "(() => { const w = document.getElementById('target-warning'); const i = document.getElementById('targetMinutes'); i.value = '6'; i.dispatchEvent(new Event('input', { bubbles: true })); return { role: w.getAttribute('role'), hidden: w.hidden, version: document.getElementById('version').textContent, foot: document.getElementById('version-foot').textContent }; })()"
  );
  assert.equal(attrs.role, 'status');
  assert.equal(attrs.hidden, false);
  assert.equal(attrs.version, `v${version}`);
  assert.equal(attrs.foot, `v${version}`);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('About-Seite lädt Icons und zeigt die Manifest-Version', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const options = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  await options.evaluate("chrome.storage.sync.set({ language: 'de' })");
  await options.close();

  const page = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  const info = await page.evaluate(
    "(() => ({ lang: document.documentElement.lang, badge: document.getElementById('version-badge').textContent, images: [...document.images].map((i) => i.naturalWidth > 0) }))()"
  );
  assert.equal(info.lang, 'de');
  assert.equal(info.badge, version);
  assert.ok(info.images.length >= 2);
  assert.ok(info.images.every(Boolean), 'alle Icons laden');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('manuelle Änderung schaltet das Preset auf Benutzerdefiniert', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const page = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  await page.evaluate(
    "chrome.storage.sync.set({ language: 'de', preset: 'normal', targetSeconds: 240, stepSeconds: 3, intervalSeconds: 6, stepTimeoutMs: 12000, preloadMode: 'paused', preloadUnseen: false })"
  );
  await waitFor(
    async () => {
      const value = await page.evaluate("document.getElementById('preset').value");
      if (value !== 'normal') throw new Error(`noch ${value}`);
    },
    5000,
    100
  );

  // "Benutzerdefiniert" ist ein Anzeigezustand, keine direkte Auswahl.
  const customDisabled = await page.evaluate(
    "document.querySelector('#preset option[value=custom]').disabled"
  );
  assert.equal(customDisabled, true);

  const result = await page.evaluate(`(async () => {
    const input = document.getElementById('targetMinutes');
    input.focus();
    input.value = '8';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.blur();
    await new Promise((resolve) => setTimeout(resolve, 900));
    const stored = await chrome.storage.sync.get(null);
    return {
      select: document.getElementById('preset').value,
      storedPreset: stored.preset,
      targetSeconds: stored.targetSeconds
    };
  })()`);

  assert.equal(result.select, 'custom');
  assert.equal(result.storedPreset, 'custom');
  assert.equal(result.targetSeconds, 480);
  await page.close();
});

test('Options übernimmt Änderungen aus einem anderen Tab', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const first = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  const second = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);

  await first.evaluate("chrome.storage.sync.set({ targetSeconds: 600 })");
  const value = await waitFor(
    async () => {
      const current = await second.evaluate(
        "document.getElementById('targetMinutes').value"
      );
      if (current === '10') return current;
      throw new Error(`noch ${current}`);
    },
    4000,
    100
  );
  assert.equal(value, '10');
  await first.close();
  await second.close();
});

test('Popup und About rendern Englisch', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const options = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  await options.evaluate("chrome.storage.sync.set({ language: 'en' })");
  await options.close();

  const popup = await ctx.newPage(`chrome-extension://${ctx.extId}/popup/popup.html`);
  const idle = await popup.evaluate(render(BASE));
  assert.equal(idle.label, 'Fill buffer');

  const full = await popup.evaluate(render({ ...BASE, bufferedAhead: 240, full: true }));
  assert.equal(full.label, 'Buffer full');
  assert.match(full.hint, /Target buffer reached/);
  assert.deepEqual(popup.errors, []);
  await popup.close();

  const about = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  const lang = await about.evaluate('document.documentElement.lang');
  assert.equal(lang, 'en');
  assert.deepEqual(about.errors, []);
  await about.close();
});

test('Options erhält krumme gespeicherte Werte beim Speichern', { skip }, async (t) => {
  const ctx = await launch();
  t.after(() => ctx.close());

  const page = await ctx.newPage(`chrome-extension://${ctx.extId}/options/options.html`);
  await page.evaluate(
    "chrome.storage.sync.set({ language: 'de', targetSeconds: 255, stepTimeoutMs: 12500 })"
  );

  const shown = await waitFor(async () => {
    const values = await page.evaluate(
      "(() => ({ target: document.getElementById('targetMinutes').value, timeout: document.getElementById('stepTimeoutSeconds').value }))()"
    );
    if (values.target !== '4.25' || values.timeout !== '12.5') {
      throw new Error(`noch ${JSON.stringify(values)}`);
    }
    return values;
  }, 5000, 100);
  assert.equal(shown.target, '4.25');
  assert.equal(shown.timeout, '12.5');

  const stored = await page.evaluate(`(async () => {
    const input = document.getElementById('intervalSeconds');
    input.value = '7';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 900));
    return chrome.storage.sync.get(null);
  })()`);
  assert.equal(stored.targetSeconds, 255);
  assert.equal(stored.stepTimeoutMs, 12500);
  assert.equal(stored.intervalSeconds, 7);
  await page.close();
});
