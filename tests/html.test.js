'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, read } = require('./helpers');

const pages = ['popup/popup.html', 'options/options.html', 'options/about.html'];

test('keine doppelten IDs', () => {
  for (const file of pages) {
    const html = read(file);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    assert.deepEqual(duplicates, [], `${file}: doppelte IDs`);
  }
});

test('lokale src-/href-Verweise existieren', () => {
  for (const file of pages) {
    const html = read(file);
    const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
    for (const ref of refs) {
      if (/^(https?:|mailto:|data:|#)/.test(ref)) continue;
      assert.ok(fs.existsSync(path.join(path.dirname(path.join(root, file)), ref)), `${file}: ${ref} fehlt`);
    }
  }
});

test('alle im JS angesprochenen IDs existieren im HTML', () => {
  const pairs = [
    ['popup/popup.js', 'popup/popup.html', /getElementById\('([^']+)'\)/g],
    ['options/options.js', 'options/options.html', /(?:field|getElementById)\('([^']+)'\)/g]
  ];
  for (const [script, page, pattern] of pairs) {
    const code = read(script);
    const markup = read(page);
    const ids = new Set([...code.matchAll(pattern)].map((match) => match[1]));
    assert.ok(ids.size > 0, `${script}: keine IDs gefunden`);
    for (const id of ids) {
      assert.ok(markup.includes(`id="${id}"`), `${script}: #${id} fehlt in ${page}`);
    }
  }
});

test('about.js und Versionselemente sind vorhanden', () => {
  const html = read('options/about.html');
  for (const id of ['open-options', 'open-options-2', 'version', 'version-badge']) {
    assert.ok(html.includes(`id="${id}"`), `#${id} fehlt`);
  }
});

test('jede Seite lädt settings.js oder braucht es nicht', () => {
  const popup = read('popup/popup.html');
  const options = read('options/options.html');
  const about = read('options/about.html');
  assert.ok(popup.includes('settings.js'));
  assert.ok(options.includes('settings.js'));
  assert.ok(about.includes('i18n.js'));
});
