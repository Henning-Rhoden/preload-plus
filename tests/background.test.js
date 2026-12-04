'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./helpers');

const source = fs.readFileSync(path.join(root, 'background.js'), 'utf8');

function loadWorker() {
  const badge = { text: '', color: null };
  const listeners = {};
  const chrome = {
    action: {
      setBadgeText: ({ text }) => {
        badge.text = text;
      },
      setBadgeBackgroundColor: ({ color }) => {
        badge.color = color;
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
      query: () => {},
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
  return { badge, listeners };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('Badge bleibt, solange ein anderer Tab beschäftigt ist', async () => {
  const { badge, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, { tab: { id: 7 } });
  assert.equal(badge.text, '•');

  listeners.message({ type: 'badge', busy: true }, { tab: { id: 9 } });
  listeners.message({ type: 'badge', busy: false }, { tab: { id: 7 } });
  assert.equal(badge.text, '•', 'Tab 9 läuft noch');

  listeners.message({ type: 'badge', busy: false }, { tab: { id: 9 } });
  await sleep(1400);
  assert.equal(badge.text, '');
});

test('geschlossener oder neu geladener Tab räumt den Punkt ab', async () => {
  const { badge, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, { tab: { id: 3 } });
  listeners.removed(3);
  await sleep(1400);
  assert.equal(badge.text, '');

  listeners.message({ type: 'badge', busy: true }, { tab: { id: 4 } });
  listeners.updated(4, { status: 'loading' });
  await sleep(1400);
  assert.equal(badge.text, '');
});

test('Nachricht ohne Tab-Kontext ändert das Badge nicht', async () => {
  const { badge, listeners } = loadWorker();
  listeners.message({ type: 'badge', busy: true }, {});
  await sleep(20);
  assert.equal(badge.text, '');
});
