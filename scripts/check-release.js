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
// Die READMEs tragen die Version im Badge-Alt-Text ("Version x.y.z"),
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

for (const file of ['store/CHECKLIST.md', 'store/edge/CHECKLIST.md']) {
  const checklist = read(file);
  const expectedZip = file.includes('edge')
    ? `preload-plus-${version}-edge-install.zip`
    : `preload-plus-${version}-install.zip`;
  check(checklist.includes(expectedZip), `${file} verwendet nicht den aktuellen ZIP-Namen`);
  check(checklist.includes(`\`${version}\``), `${file} prüft nicht die aktuelle Version`);
}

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

const images = [
  { file: 'store/assets/promo-440x280.png', width: 440, height: 280 },
  { file: 'store/assets/icon128.png', width: 128, height: 128 },
  { file: 'store/assets/marquee-1400x560.png', width: 1400, height: 560 },
  { file: 'store/edge/assets/logo-300x300.png', width: 300, height: 300 }
];
for (const { file, width, height } of images) {
  if (!exists(file)) {
    fail(`Store-Grafik fehlt: ${file}`);
    continue;
  }
  const size = pngSize(file);
  if (!size) fail(`${file} ist kein lesbares PNG`);
  else if (size.width !== width || size.height !== height) {
    fail(`${file} ist ${size.width}×${size.height}, erwartet ${width}×${height}`);
  }
}

// Alle Store-Vorlagen liegen an einem Ort (store/); release/ wurde entfernt.
const storeDocs = [
  'store/README.md',
  'store/CHECKLIST.md',
  'store/dashboard-felder.md',
  'store/listing.md',
  'store/privacy-practices.md',
  'store/privacy/index.html',
  'store/privacy/privacy-policy.md',
  'store/edge/README.md',
  'store/edge/CHECKLIST.md',
  'store/edge/dashboard-felder.md',
  'store/edge/listing.md',
  'store/edge/privacy-practices.md'
];
for (const file of storeDocs) {
  if (!exists(file)) fail(`Store-Vorlage fehlt: ${file}`);
}
check(!exists('release'), 'Veralteter release/-Ordner existiert noch');

// Doku-Parität: Deutsch und Englisch müssen dieselbe Struktur haben, sonst
// fehlt eine Ergänzung in einer Sprache unbemerkt.
function countMatches(text, pattern) {
  return (text.match(pattern) || []).length;
}

const readmeEn = read('README.md');
const readmeDe = read('README.de.md');
const parityChecks = [
  ['##-Überschriften', /^## /gm],
  ['Funktionspunkte', /^- \*\*/gm],
  ['Code-Zäune', /^```/gm],
  ['Tabellenzeilen', /^\|/gm]
];
for (const [label, pattern] of parityChecks) {
  const en = countMatches(readmeEn, pattern);
  const de = countMatches(readmeDe, pattern);
  check(en === de, `README.md und README.de.md weichen ab: ${label} (${en} vs ${de})`);
}

// Store-Texte: „What's new“ muss in beiden Listing-Dateien die aktuelle
// Version nennen; die Host-Berechtigungen in den Unterlagen müssen zum
// Manifest passen (aktuell nur HTTPS).
for (const file of ['store/listing.md', 'store/edge/listing.md']) {
  check(
    read(file).includes(`What's new in ${version}`),
    `${file} nennt nicht "What's new in ${version}"`
  );
}
for (const file of [
  'store/privacy-practices.md',
  'store/listing.md',
  'store/edge/privacy-practices.md',
  'store/edge/listing.md',
  'store/edge/CHECKLIST.md'
]) {
  for (const host of manifest.host_permissions) {
    check(read(file).includes(host), `${file} nennt die Host-Berechtigung ${host} nicht`);
  }
}

const zips = [
  `dist/preload-plus-${version}-install.zip`,
  `dist/preload-plus-${version}-edge-install.zip`
];
const zipBuffers = new Map();
for (const zip of zips) {
  if (!exists(zip)) {
    warn(`${zip} fehlt noch – mit \`npm run build\` erzeugen.`);
  } else {
    try {
      const buffer = fs.readFileSync(path.join(root, zip));
      zipBuffers.set(zip, buffer);
      const entries = readZipEntries(buffer).map((entry) => entry.name);
      const expected = [...FILES].sort();
      const actual = [...entries].sort();
      check(
        JSON.stringify(actual) === JSON.stringify(expected),
        `${zip}: ZIP-Inhalt weicht vom Store-Paket ab (npm run build ausführen)`
      );
    } catch (error) {
      fail(`${zip} ist nicht lesbar: ${error.message}`);
    }
  }
}
if (zipBuffers.size === zips.length) {
  const [first, second] = zips.map((zip) => zipBuffers.get(zip));
  if (!first.equals(second)) fail('Chrome- und Edge-ZIP haben unterschiedlichen Inhalt');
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
