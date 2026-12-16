'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

function read(file) {
  return fs.readFileSync(path.join(root, file), 'utf8');
}

function readJson(file) {
  return JSON.parse(read(file));
}

/** Lädt settings.js in einer isolierten VM und liefert globalThis.YTP. */
function loadSettings() {
  const sandbox = {};
  vm.runInNewContext(read('content/settings.js'), sandbox, { filename: 'settings.js' });
  return sandbox.YTP;
}

module.exports = { root, read, readJson, loadSettings };
