'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, read, readJson } = require('./helpers');

const manifest = readJson('manifest.json');
const en = readJson('_locales/en/messages.json');
const de = readJson('_locales/de/messages.json');

test('Manifest ist MV3 mit minimalen Rechten', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.default_locale, 'en');
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.deepEqual(manifest.host_permissions, [
    'https://www.youtube.com/*',
    'https://youtube.com/*'
  ]);
  // Nur HTTPS: Das Manifest darf keine unverschlüsselten Aufrufe erlauben.
  assert.ok(manifest.content_scripts[0].matches.every((match) => match.startsWith('https://')));
  assert.equal(manifest.minimum_chrome_version, '102');
  assert.ok(manifest.background && manifest.background.service_worker);
  assert.equal(manifest.version, readJson('package.json').version);
  assert.equal(manifest.background.scripts, undefined);
  assert.equal(manifest.browser_action, undefined);
});

test('alle referenzierten Dateien existieren', () => {
  const files = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap((entry) => entry.js)
  ];
  for (const file of files) {
    assert.ok(fs.existsSync(path.join(root, file)), `fehlt: ${file}`);
  }
});

test('Icons sind echte PNGs in der deklarierten Größe', () => {
  for (const [size, file] of Object.entries(manifest.icons)) {
    const buffer = fs.readFileSync(path.join(root, file));
    assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
    assert.equal(buffer.readUInt32BE(16), Number(size), `${file} Breite`);
    assert.equal(buffer.readUInt32BE(20), Number(size), `${file} Höhe`);
  }
});

test('Tastenkürzel sind gültig und in beiden Sprachen erklärt', () => {
  const commands = manifest.commands;
  assert.ok(commands, 'commands fehlen');
  assert.ok(Object.keys(commands).length <= 4, 'mehr als vier Kürzel');
  for (const [name, command] of Object.entries(commands)) {
    assert.match(command.description, /^__MSG_[A-Za-z0-9_]+__$/, name);
    const key = command.description.slice(6, -2);
    assert.ok(en[key], `${name}: ${key} fehlt in en`);
    assert.ok(de[key], `${name}: ${key} fehlt in de`);
    assert.match(command.suggested_key.default, /^Alt\+Shift\+[A-Z]$/, name);
  }
});

test('Content-Scripts laden settings.js, logic.js und preload.js vor content.js', () => {
  const scripts = manifest.content_scripts[0].js;
  for (const name of ['content/settings.js', 'content/logic.js', 'content/preload.js', 'content/content.js']) {
    assert.ok(scripts.includes(name), name);
  }
  assert.ok(scripts.indexOf('content/settings.js') < scripts.indexOf('content/logic.js'));
  assert.ok(scripts.indexOf('content/logic.js') < scripts.indexOf('content/preload.js'));
  assert.ok(scripts.indexOf('content/preload.js') < scripts.indexOf('content/content.js'));
});

test('Standardsprache ist vollständig, jede Nachricht nicht leer', () => {
  for (const [locale, messages] of [
    ['en', en],
    ['de', de]
  ]) {
    for (const [key, entry] of Object.entries(messages)) {
      assert.equal(typeof entry.message, 'string', `${locale}:${key}`);
      assert.ok(entry.message.trim().length > 0, `${locale}:${key} ist leer`);
      assert.ok(!key.startsWith('@@'), `${locale}:${key} ist reserviert`);
    }
  }
});
