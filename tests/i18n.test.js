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
  literal: { message: 'Preis: 5$$' },
  markup: {
    message: 'A <strong>B</strong> <em>C</em> <code>D</code> <script>x</script> <br> E'
  }
};

function loadI18n({ language = 'de', fetchImpl, documentImpl } = {}) {
  const listeners = [];
  const chrome = {
    i18n: {
      getUILanguage: () => 'de-DE',
      getMessage: (key) => `fallback:${key}`
    },
    runtime: { getURL: (file) => `chrome-extension://test/${file}` },
    storage: {
      sync: { get: (defaults, callback) => callback({ language }) },
      onChanged: { addListener: (listener) => listeners.push(listener) }
    }
  };
  const document = documentImpl || {
    documentElement: { lang: '' },
    querySelectorAll: () => []
  };
  const sandbox = {
    chrome,
    document,
    fetch: fetchImpl || (async () => ({ ok: true, json: async () => locale })),
    console
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'popup', 'i18n.js'), 'utf8'), sandbox, {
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
  // Ersetzungswerte dürfen nicht als $-Muster interpretiert werden.
  assert.equal(sandbox.I18N.t('greeting', ['A$&B']), 'Hallo A$&B!');
  // Auch ein literales "$$" im Wert bleibt unangetastet.
  assert.equal(sandbox.I18N.t('greeting', ['A$$B']), 'Hallo A$$B!');
});

test('ein langsamer älterer Sprachwechsel überschreibt den neueren nicht', async () => {
  const en = {
    greeting: { message: 'Hello $NAME$!', placeholders: { name: { content: '$1' } } }
  };
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const sandbox = loadI18n({
    language: 'en',
    fetchImpl: async (url) => {
      if (url.includes('/de/')) {
        await sleep(25);
        return { ok: true, json: async () => locale };
      }
      return { ok: true, json: async () => en };
    }
  });
  await sandbox.I18N.ready;
  assert.equal(sandbox.I18N.locale, 'en');

  // Deutsch wird zuerst angefragt, ist aber langsamer als das bereits
  // gecachte Englisch. Der spätere Aufruf muss gewinnen.
  const slowGerman = sandbox.I18N.setLanguage('de');
  const fastEnglish = sandbox.I18N.setLanguage('en');
  await Promise.all([slowGerman, fastEnglish]);

  assert.equal(sandbox.I18N.locale, 'en');
  assert.equal(sandbox.I18N.t('greeting', 'Buffy'), 'Hello Buffy!');
});

test('t fällt bei unbekannten Schlüsseln auf chrome.i18n zurück', async () => {
  const sandbox = loadI18n();
  await sandbox.I18N.ready;

  assert.equal(sandbox.I18N.t('missing'), 'fallback:missing');
});

test('ein fehlgeschlagener Locale-Fetch behält die bisherigen Texte', async () => {
  let fail = false;
  const sandbox = loadI18n({
    language: 'de',
    fetchImpl: async () => {
      if (fail) return { ok: false, status: 503 };
      return { ok: true, json: async () => locale };
    }
  });
  await sandbox.I18N.ready;
  assert.equal(sandbox.I18N.t('greeting', 'Buffy'), 'Hallo Buffy!');

  fail = true;
  await sandbox.I18N.setLanguage('en');
  assert.equal(sandbox.I18N.locale, 'en');
  assert.equal(sandbox.I18N.t('greeting', 'Buffy'), 'Hallo Buffy!');
});

test('data-i18n-html fügt nur erlaubte Auszeichnungen als HTML ein', async () => {
  const htmlElement = {
    dataset: { i18nHtml: 'markup' },
    children: [],
    setAttribute() {},
    textContent: '',
    replaceChildren(...nodes) {
      this.children = nodes;
    }
  };
  const makeNode = (tagName) => ({
    tagName: tagName.toUpperCase(),
    children: [],
    appendChild(child) {
      this.children.push(child);
      return child;
    }
  });
  const documentImpl = {
    documentElement: { lang: '' },
    createElement: (tag) => makeNode(tag),
    createTextNode: (text) => ({ text }),
    createDocumentFragment: () => makeNode('#fragment'),
    querySelectorAll: (selector) => (selector === '[data-i18n-html]' ? [htmlElement] : [])
  };
  const sandbox = loadI18n({ documentImpl });
  await sandbox.I18N.ready;

  const fragment = htmlElement.children[0];
  const flat = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.text !== undefined) flat.push(['text', node.text]);
      else {
        flat.push(['tag', node.tagName]);
        walk(node.children);
      }
    }
  };
  walk(fragment.children);

  const tags = flat.filter(([kind]) => kind === 'tag').map(([, name]) => name);
  assert.deepEqual(tags, ['STRONG', 'EM', 'CODE', 'BR']);
  assert.equal(tags.includes('SCRIPT'), false, 'unbekannte Tags bleiben Text');
  const text = flat.filter(([kind]) => kind === 'text').map(([, value]) => value).join('');
  assert.match(text, /<script>x<\/script>/);
  assert.match(text, /^A /);
  assert.match(text, / E$/);
});
