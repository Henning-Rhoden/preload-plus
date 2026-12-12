'use strict';

/*
 * Kleine Release-Prüfung ohne Abhängigkeiten. Sie ersetzt weder den
 * Browser-Test noch den Store-Upload, sondern findet typische Reste vor dem
 * Paketieren: falsche Versionen, fehlende Screenshots oder eine veraltete
 * Checkliste. Das ZIP wird bewusst nicht gebaut.
 */

const fs = require('node:fs');
const path = require('node:path');
const { FILES, readZipEntries } = require('./build');
const { guideFiles, rewrite } = require('./sync-docs-version');

const root = path.resolve(__dirname, '..');
const errors = [];
const warnings = [];

const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(root, file));

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function check(condition, message) {
  if (!condition) fail(message);
}

/** Liest Breite und Höhe aus dem IHDR-Block eines PNG. */
function pngSize(file) {
  const data = fs.readFileSync(path.join(root, file));
  if (data.length < 24) return null;
  if (data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  if (data.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

/** Liest Breite und Höhe aus dem SOF-Marker eines JPEG. */
function jpegSize(file) {
  const data = fs.readFileSync(path.join(root, file));
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;

  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = data[offset + 1];
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    if (marker >= 0xd0 && marker <= 0xd7) {
      offset += 2;
      continue;
    }
    const length = data.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > data.length) return null;
    const isStartOfFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isStartOfFrame) {
      return {
        height: data.readUInt16BE(offset + 5),
        width: data.readUInt16BE(offset + 7)
      };
    }
    offset += 2 + length;
  }
  return null;
}

const manifest = JSON.parse(read('manifest.json'));
const pkg = JSON.parse(read('package.json'));
const version = manifest.version;

check(pkg.version === version, `package.json (${pkg.version}) und manifest.json (${version}) unterscheiden sich`);
// Die READMEs tragen die Version im Badge-Alt-Text ("Version 1.12.0"),
// nicht mehr als eigenständige Backtick-Zeile.
check(read('README.md').includes(`Version ${version}`), 'README.md nennt nicht die Manifest-Version');
check(read('README.de.md').includes(`Version ${version}`), 'README.de.md nennt nicht die Manifest-Version');
check(read('CHANGELOG.md').includes(`## ${version}`), 'CHANGELOG.md hat keinen Abschnitt für die aktuelle Version');

for (const file of guideFiles()) {
  const text = read(file);
  const { text: synced, from } = rewrite(text, version);
  if (from.length > 0) {
    fail(
      `${file} nennt noch die alte Version ${from.join(', ')} – \`npm run docs:version\` ausführen`
    );
  } else if (synced === text && !text.includes(`preload-plus-${version}-install`)) {
    fail(`${file} nennt keine Version – bitte ${version} eintragen`);
  }
}

const checklist = read('store/CHECKLIST.md');
check(checklist.includes(`preload-plus-${version}-install.zip`), 'Store-Checkliste verwendet nicht den aktuellen ZIP-Namen');
check(checklist.includes(`\`${version}\``), 'Store-Checkliste prüft nicht die aktuelle Version');

const screenshots = [
  'store/screenshots/de/01-buffer.jpg',
  'store/screenshots/de/02-fill.jpg',
  'store/screenshots/de/03-pause.jpg',
  'store/screenshots/de/04-controls.jpg',
  'store/screenshots/de/05-video-end.jpg',
  'store/screenshots/de/06-buffer-limit.jpg',
  'store/screenshots/en/01-buffer.jpg',
  'store/screenshots/en/02-fill.jpg',
  'store/screenshots/en/03-pause.jpg',
  'store/screenshots/en/04-controls.jpg',
  'store/screenshots/en/05-video-end.jpg',
  'store/screenshots/en/06-buffer-limit.jpg'
];

for (const file of screenshots) {
  if (!exists(file)) {
    fail(`Screenshot fehlt: ${file}`);
    continue;
  }
  const size = jpegSize(file);
  if (!size) {
    fail(`Screenshot ist kein lesbares JPEG: ${file}`);
    continue;
  }
  if (size.width !== 1280 || size.height !== 800) {
    fail(`${file} ist ${size.width}×${size.height}, erwartet 1280×800`);
  }
}

const promo = 'store/assets/promo-440x280.png';
if (!exists(promo)) {
  fail(`Store-Promo-Tile fehlt: ${promo}`);
} else {
  const size = pngSize(promo);
  if (!size) fail(`${promo} ist kein lesbares PNG`);
  else if (size.width !== 440 || size.height !== 280) {
    fail(`${promo} ist ${size.width}×${size.height}, erwartet 440×280`);
  }
}

const zip = `dist/preload-plus-${version}-install.zip`;
if (!exists(zip)) {
  warn(`${zip} fehlt noch – mit \`npm run build\` erzeugen.`);
} else {
  try {
    const entries = readZipEntries(fs.readFileSync(path.join(root, zip))).map(
      (entry) => entry.name
    );
    const expected = [...FILES].sort();
    const actual = [...entries].sort();
    check(
      JSON.stringify(actual) === JSON.stringify(expected),
      'ZIP-Inhalt weicht vom Store-Paket ab (npm run build ausführen)'
    );
  } catch (error) {
    fail(`${zip} ist nicht lesbar: ${error.message}`);
  }
}

warn('Die Versionsanzeige in den Popup-Screenshots 01/02/05/06 kann dieser Check nicht lesen; bitte im Bild prüfen.');

for (const message of warnings) console.warn(`Hinweis: ${message}`);
for (const message of errors) console.error(`Fehler: ${message}`);

if (errors.length > 0) {
  console.error(`\nRelease-Prüfung fehlgeschlagen (${errors.length} Fehler).`);
  process.exitCode = 1;
} else {
  console.log(`Release-Prüfung für ${version} bestanden.`);
}
