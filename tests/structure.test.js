'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root, read, readJson } = require('./helpers');

test('alle Skripte sind syntaktisch gültig', () => {
  const scripts = ['background', 'content', 'popup', 'options']
    .flatMap((dir) => fs.readdirSync(path.join(root, dir)).filter((file) => file.endsWith('.js')).map((file) => `${dir}/${file}`));
  assert.ok(scripts.length >= 7);
  for (const file of scripts) {
    const code = read(file);
    assert.doesNotThrow(() => new vm.Script(code, { filename: file }), file);
  }
});

test('die Version ist überall gleich', () => {
  const version = readJson('manifest.json').version;
  assert.equal(readJson('package.json').version, version);
  for (const file of ['README.md', 'README.de.md']) {
    assert.ok(read(file).includes(`Version ${version}`), `${file} nennt ${version} nicht`);
  }
  for (const file of ['popup/popup.html', 'options/options.html', 'options/about.html']) {
    const found = [...read(file).matchAll(/v(\d+\.\d+\.\d+)/g)].map((match) => match[1]);
    for (const value of found) {
      assert.equal(value, version, `${file}: v${value}`);
    }
  }
  assert.ok(read('CHANGELOG.md').includes(`## ${version}`));

  // Auch die Kommentar-Köpfe der Skripte sollen zur Manifest-Version passen.
  const scripts = [
    'background/service-worker.js',
    'content/settings.js',
    'content/logic.js',
    'content/preload.js',
    'content/content.js',
    'popup/i18n.js',
    'popup/popup.js',
    'options/options.js',
    'options/about.js'
  ];
  for (const file of scripts) {
    const head = read(file).split('\n').slice(0, 3).join('\n');
    const match = head.match(/\(v(\d+\.\d+\.\d+)\)/);
    assert.ok(match, `${file}: Versionskopf fehlt`);
    assert.equal(match[1], version, `${file}: Kopf nennt v${match[1]}`);
  }
});

test('keine Debug-Reste und keine Testhaken im Code', () => {
  const scripts = [
    'background/service-worker.js',
    'content/settings.js',
    'content/logic.js',
    'content/preload.js',
    'content/content.js',
    'popup/i18n.js',
    'popup/popup.js',
    'options/options.js',
    'options/about.js'
  ];
  for (const file of scripts) {
    const code = read(file);
    assert.ok(!/console\.(log|debug|info)\(/.test(code), `${file}: console-Ausgabe`);
    assert.ok(!/ytpTest|ytp-debug|jumpStage|TEST_HOLD|TEST_NO_PLAY/.test(code), `${file}: Testhaken`);
  }
});

test('keine Laufzeit-Abhängigkeiten', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

test('im Projektordner liegt kein node_modules', () => {
  assert.equal(fs.existsSync(path.join(root, 'node_modules')), false);
});
