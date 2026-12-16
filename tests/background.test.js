'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./helpers');

const source = fs.readFileSync(path.join(root, 'background', 'service-worker.js'), 'utf8');

function loadWorker({ tabs = null, deferQuery = false } = {}) {
  const calls = [];
  const colors = [];
  const listeners = {};
  const session = {};
  let pendingQuery = null;
  const chrome = {
    action: {
      setBadgeText: (details, callback) => {
        calls.push({ ...details });
        if (callback) callback();
      },
      setBadgeBackgroundColor: (details, callback) => {
        colors.push({ ...details });
        if (callback) callback();
      }
    },
    runtime: {
      onInstalled: { addListener: (fn) => (listeners.installed = fn) },
      onStartup: { addListener: (fn) => (listeners.startup = fn) },
      onMessage: { addListener: (fn) => (listeners.message = fn) },
      lastError: null
    },
    commands: { onCommand: { addListener: (fn) => (listeners.command = fn) } },
    tabs: {
      query: (_query, callback) => {
        if (!tabs) return;
        if (deferQuery) pendingQuery = () => callback(tabs);
        else callback(tabs);
      },
      sendMessage: () => {},
      onRemoved: { addListener: (fn) => (listeners.removed = fn) },
      onUpdated: { addListener: (fn) => (listeners.updated = fn) }
    },
    storage: {
      sync: {
        get: (defaults, cb) => cb(defaults),
        set: () => Promise.resolve()
      },
      session: {
        get: (defaults) => Promise.resolve({ ...defaults, ...session }),
        set: (data) => {
          Object.assign(session, data);
          return Promise.resolve();
        }
      }
    }
  };

  vm.runInNewContext(source, { chrome, setTimeout, clearTimeout, console });
  return {
    calls,
    colors,
    listeners,
    session,
    flushQuery: () => pendingQuery && pendingQuery()
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tabCalls = (calls, tabId) => calls.filter((call) => call.tabId === tabId);
const lastFor = (calls, tabId) => tabCalls(calls, tabId).at(-1);

test('Badge gehört zum jeweiligen Tab', async () => {
  const { calls, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, { tab: { id: 7 } });
  assert.deepEqual(lastFor(calls, 7), { text: '•', tabId: 7 });

  listeners.message({ type: 'badge', busy: true }, { tab: { id: 9 } });
  assert.deepEqual(lastFor(calls, 9), { text: '•', tabId: 9 });

  listeners.message({ type: 'badge', busy: false }, { tab: { id: 7 } });
  listeners.message({ type: 'badge', busy: false }, { tab: { id: 9 } });
  await sleep(300);
  assert.equal(lastFor(calls, 7).text, '•', 'Linger läuft noch');
  assert.equal(lastFor(calls, 9).text, '•', 'Tab 9 bleibt unberührt');

  await sleep(1100);
  assert.equal(lastFor(calls, 7).text, '');
  assert.equal(lastFor(calls, 9).text, '', JSON.stringify(calls));
});

test('Worker-Start räumt Badges aus einer früheren Instanz', () => {
  const deferred = loadWorker({ tabs: [{ id: 1 }, { id: 2 }, { id: 3 }], deferQuery: true });
  // Eine Nachricht kann den Worker starten, bevor der Query-Callback läuft.
  deferred.listeners.message({ type: 'badge', busy: true }, { tab: { id: 2 } });
  deferred.flushQuery();
  assert.equal(lastFor(deferred.calls, 1).text, '');
  assert.equal(lastFor(deferred.calls, 2).text, '•', 'gerade aktiver Tab bleibt');
  assert.equal(lastFor(deferred.calls, 3).text, '');

  // Ohne Meldung wird jeder Punkt der alten Instanz geräumt.
  const direct = loadWorker({ tabs: [{ id: 5 }] });
  assert.equal(lastFor(direct.calls, 5).text, '');
});

test('geschlossener oder neu geladener Tab räumt nur sein Badge ab', async () => {
  const { calls, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, { tab: { id: 3 } });
  listeners.removed(3);
  await sleep(1400);
  assert.equal(tabCalls(calls, 3).some((call) => call.text === ''), false, 'geschlossener Tab');

  listeners.message({ type: 'badge', busy: true }, { tab: { id: 4 } });
  listeners.updated(4, { status: 'loading' });
  assert.equal(lastFor(calls, 4).text, '');
});

test('Badge zeigt Warnungen orange und Füllen rot', async () => {
  const { calls, colors, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: false, low: true }, { tab: { id: 3 } });
  assert.deepEqual(lastFor(calls, 3), { text: '•', tabId: 3 });
  assert.deepEqual(colors.at(-1), { color: '#f59e0b', tabId: 3 });
  await sleep(300);
  assert.equal(lastFor(calls, 3).text, '•', 'Warnpunkt bleibt ohne Entwarnung stehen');

  listeners.message({ type: 'badge', busy: true, low: true }, { tab: { id: 3 } });
  assert.deepEqual(colors.at(-1), { color: '#e11d2e', tabId: 3 });

  listeners.message({ type: 'badge', busy: false, low: false }, { tab: { id: 3 } });
  await sleep(1400);
  assert.equal(lastFor(calls, 3).text, '');
});

test('Tab-Pause bleibt pro Tab gespeichert und endet mit dem Tab', async () => {
  const { listeners, session } = loadWorker();
  const ask = (message, tabId) =>
    new Promise((resolve) => {
      const handled = listeners.message(message, { tab: { id: tabId } }, resolve);
      assert.equal(handled, true, 'asynchrone Antwort angekündigt');
    });

  assert.deepEqual({ ...(await ask({ type: 'tabPause', value: true }, 5)) }, {
    ok: true,
    paused: true
  });
  assert.equal(session.pausedTabs[5], true);
  assert.deepEqual({ ...(await ask({ type: 'tabPauseState' }, 5)) }, { paused: true });
  assert.deepEqual({ ...(await ask({ type: 'tabPauseState' }, 6)) }, { paused: false });

  assert.deepEqual({ ...(await ask({ type: 'tabPause', value: false }, 5)) }, {
    ok: true,
    paused: false
  });
  assert.equal(session.pausedTabs[5], undefined);

  // Aufheben darf nur den gewählten Tab treffen.
  await ask({ type: 'tabPause', value: true }, 7);
  await ask({ type: 'tabPause', value: true }, 8);
  assert.deepEqual({ ...(await ask({ type: 'tabPauseState' }, 7)) }, { paused: true });
  listeners.removed(7);
  await sleep(20);
  assert.equal(session.pausedTabs[7], undefined);
  assert.deepEqual({ ...(await ask({ type: 'tabPauseState' }, 8)) }, { paused: true });
});

test('gleichzeitige Tab-Pausen überschreiben sich nicht', async () => {
  const { listeners, session } = loadWorker();
  const ask = (message, tabId) =>
    new Promise((resolve) => {
      listeners.message(message, { tab: { id: tabId } }, resolve);
    });

  await Promise.all([
    ask({ type: 'tabPause', value: true }, 11),
    ask({ type: 'tabPause', value: true }, 12)
  ]);
  assert.equal(session.pausedTabs[11], true);
  assert.equal(session.pausedTabs[12], true);
});

test('Nachricht ohne Tab-Kontext ändert kein Badge', async () => {
  const { calls, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, {});
  await sleep(20);
  assert.equal(calls.filter((call) => call.tabId !== undefined).length, 0);
});
