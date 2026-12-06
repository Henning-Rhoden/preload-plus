'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./helpers');

// Eigene Locale nur für diesen Test: deckt benannte und mehrere Platzhalter ab.
const locale = {
  greeting: {
    message: 'Hallo $NAME$!',
    placeholders: { name: { content: '$1' } }
  },
  pair: {
    message: '$A$ und $B$',
    placeholders: { a: { content: '$1' }, b: { content: '$2' } }
  },
  plain: { message: 'Ohne Platzhalter' },
  literal: { message: 'Preis: 5$$' }
};

function loadI18n() {
  const listeners = [];
  const chrome = {
    i18n: {
      getUILanguage: () => 'de-DE',
      getMessage: (key) => `fallback:${key}`
    },
    runtime: { getURL: (file) => `chrome-extension://test/${file}` },
    storage: {
      sync: { get: (defaults, callback) => callback({ language: 'de' }) },
      onChanged: { addListener: (listener) => listeners.push(listener) }
    }
  };
  const document = {
    documentElement: { lang: '' },
    querySelectorAll: () => []
  };
  const sandbox = {
    chrome,
    document,
    fetch: async () => ({ ok: true, json: async () => locale }),
    console
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'i18n.js'), 'utf8'), sandbox, {
    filename: 'i18n.js'
  });
  return sandbox;
}

test('t setzt Platzhalter aus der gewählten Locale ein', async () => {
  const sandbox = loadI18n();
  await sandbox.I18N.ready;

  assert.equal(sandbox.I18N.t('greeting', ['Buffy']), 'Hallo Buffy!');
  assert.equal(sandbox.I18N.t('greeting', 'Buffy'), 'Hallo Buffy!');
  assert.equal(sandbox.I18N.t('pair', ['A', 'B']), 'A und B');
  assert.equal(sandbox.I18N.t('plain'), 'Ohne Platzhalter');
  assert.equal(sandbox.I18N.t('literal'), 'Preis: 5$');
});

test('t fällt bei unbekannten Schlüsseln auf chrome.i18n zurück', async () => {
  const sandbox = loadI18n();
  await sandbox.I18N.ready;

  assert.equal(sandbox.I18N.t('missing'), 'fallback:missing');
});
