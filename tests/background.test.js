'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./helpers');

const source = fs.readFileSync(path.join(root, 'background.js'), 'utf8');

function loadWorker({ tabs = null, deferQuery = false } = {}) {
  const calls = [];
  const listeners = {};
  let pendingQuery = null;
  const chrome = {
    action: {
      setBadgeText: (details, callback) => {
        calls.push({ ...details });
        if (callback) callback();
      },
      setBadgeBackgroundColor: () => {}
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
      }
    }
  };

  vm.runInNewContext(source, { chrome, setTimeout, clearTimeout, console });
  return { calls, listeners, flushQuery: () => pendingQuery && pendingQuery() };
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

test('Nachricht ohne Tab-Kontext ändert kein Badge', async () => {
  const { calls, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, {});
  await sleep(20);
  assert.equal(calls.filter((call) => call.tabId !== undefined).length, 0);
});
