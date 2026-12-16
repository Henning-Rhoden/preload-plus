'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { read, readJson } = require('./helpers');

const en = readJson('_locales/en/messages.json');
const de = readJson('_locales/de/messages.json');

test('beide Sprachen haben dieselben Schlüssel', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(de).sort());
});

test('Platzhalter sind definiert', () => {
  for (const [locale, messages] of [
    ['en', en],
    ['de', de]
  ]) {
    for (const [key, entry] of Object.entries(messages)) {
      const tokens = (entry.message.match(/\$[A-Za-z0-9_]+\$/g) || []).map((token) =>
        token.slice(1, -1).toLowerCase()
      );
      for (const token of tokens) {
        assert.ok(
          entry.placeholders && entry.placeholders[token],
          `${locale}:${key} verwendet $${token}$ ohne Platzhalter`
        );
      }
    }
  }
});

test('alle data-i18n-Schlüssel der Seiten existieren', () => {
  for (const file of ['popup/popup.html', 'options/options.html', 'options/about.html']) {
    const html = read(file);
    const keys = [
      ...html.matchAll(/data-i18n(?:-html|-aria-label|-title)?="([^"]+)"/g)
    ].map((match) => match[1]);
    assert.ok(keys.length > 0, `${file} ohne i18n-Verknüpfung`);
    for (const key of keys) {
      assert.ok(en[key], `${file}: ${key} fehlt in en`);
      assert.ok(de[key], `${file}: ${key} fehlt in de`);
    }
  }
});

test('im Manifest verwendete __MSG__-Schlüssel existieren', () => {
  const manifest = read('manifest.json');
  const keys = [...manifest.matchAll(/__MSG_([A-Za-z0-9_]+)__/g)].map((match) => match[1]);
  assert.ok(keys.length > 0);
  for (const key of keys) {
    assert.ok(en[key], `__MSG_${key}__ fehlt in en`);
    assert.ok(de[key], `__MSG_${key}__ fehlt in de`);
  }
});

test('Schlüssel in REASON_KEYS und JUMP_KEYS existieren', () => {
  const code = read('popup/popup.js');
  for (const name of ['REASON_KEYS', 'JUMP_KEYS']) {
    const block = code.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`));
    assert.ok(block, `${name} nicht gefunden`);
    const keys = [...block[1].matchAll(/^\s*(?:'[^']+'|[A-Za-z0-9_]+):\s*'([^']+)'/gm)].map(
      (match) => match[1]
    );
    assert.ok(keys.length > 0, `${name} ohne Schlüssel`);
    for (const key of keys) {
      assert.ok(en[key], `${name}: ${key} fehlt in en`);
      assert.ok(de[key], `${name}: ${key} fehlt in de`);
    }
  }
});

test('keine verwaisten UI-Schlüssel in den Skripten', () => {
  const scripts = ['popup/popup.js', 'options/options.js', 'options/about.js']
    .map((file) => read(file))
    .join('\n');
  const scriptKeys = new Set(
    [...scripts.matchAll(/label\('([A-Za-z0-9_]+)'|t\('([A-Za-z0-9_]+)'/g)].map(
      (match) => match[1] || match[2]
    )
  );
  for (const key of scriptKeys) {
    assert.ok(en[key], `${key} fehlt in en`);
    assert.ok(de[key], `${key} fehlt in de`);
  }
});
