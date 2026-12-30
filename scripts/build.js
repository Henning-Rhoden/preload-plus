'use strict';

/*
 * Baut das Store-Paket ohne externe Abhängigkeiten: dist/ leeren, Dateien
 * prüfen, nach dist/preload-plus-<version>-install/ kopieren, je ein ZIP für
 * Chrome/Brave und Microsoft Edge mit der Erweiterung an der Wurzel erzeugen
 * und beide Archive wieder einlesen.
 *
 * Bewusst kein Minifier und kein Bundler: Die Erweiterung hat keinen
 * Build-Schritt, das ZIP ist nur Verpackung.
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

// Nur diese Dateien gehören in den Store-Upload. Tests, Store-Assets und
// Werkzeuge bleiben draußen.
const FILES = [
  'manifest.json',
  'background/service-worker.js',
  'content/settings.js',
  'content/logic.js',
  'content/preload.js',
  'content/content.js',
  'popup/popup.html',
  'popup/popup.js',
  'popup/popup.css',
  'popup/i18n.js',
  'options/options.html',
  'options/options.js',
  'options/about.html',
  'options/about.js',
  'icons/icon16.png',
  'icons/icon32.png',
  'icons/icon48.png',
  'icons/icon128.png',
  '_locales/de/messages.json',
  '_locales/en/messages.json',
  'LICENSE.md'
];

/* ------------------------------------------------------------------ ZIP */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let k = 0; k < 8; k += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[n] = value >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day =
    ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

/**
 * Ein ZIP mit DEFLATE-Einträgen. Bereits gepackte Daten (PNG) bleiben
 * unkomprimiert, wenn DEFLATE sie nicht kleiner macht.
 */
function createZip(entries, date = new Date()) {
  const { time, day } = dosDateTime(date);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const crc = crc32(data);
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const method = deflated.length < data.length ? 8 : 0;
    const stored = method === 8 ? deflated : data;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // Namen sind UTF-8.
    local.writeUInt16LE(method, 8); // 8 = DEFLATE, 0 = STORE
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, stored);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x031e, 4); // Unix, Version 3.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(stored.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + stored.length;
  }

  const centralBuffer = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuffer, end]);
}

/** Liest die Einträge aus dem zentralen Verzeichnis zurück. */
function readZipEntries(buffer) {
  const endOffset = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endOffset < 0) throw new Error('ZIP-Ende (EOCD) fehlt');
  const count = buffer.readUInt16LE(endOffset + 10);
  const size = buffer.readUInt32LE(endOffset + 12);
  const start = buffer.readUInt32LE(endOffset + 16);
  if (start + size > buffer.length) throw new Error('Zentrales Verzeichnis liegt außerhalb');

  const entries = [];
  let cursor = start;
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error(`Zentraler Eintrag ${i} hat eine falsche Signatur`);
    }
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const size = buffer.readUInt32LE(cursor + 24);
    const method = buffer.readUInt16LE(cursor + 10);
    entries.push({ name, size, compressedSize, method });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/* ---------------------------------------------------------------- Build */

function build() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  if (manifest.version !== pkg.version) {
    throw new Error(
      `Version unterschiedlich: manifest.json ${manifest.version}, package.json ${pkg.version}`
    );
  }
  const version = manifest.version;
  // Das Suffix -install hält den Namen vom Quellcode-Archiv auseinander, das
  // GitHub zusätzlich anbietet und das genauso preload-plus-<version>.zip heißt.
  const name = `preload-plus-${version}-install`;
  const folder = path.join(DIST, name);
  const zipFiles = [
    path.join(DIST, `${name}.zip`),
    path.join(DIST, `preload-plus-${version}-edge-install.zip`)
  ];

  const missing = FILES.filter((file) => !fs.existsSync(path.join(ROOT, file)));
  if (missing.length > 0) {
    throw new Error(`Fehlende Dateien: ${missing.join(', ')}`);
  }

  // Beide Sprachen müssen dieselben Schlüssel haben, sonst fehlt im Store-Paket Text.
  const locales = ['de', 'en'].map((locale) => ({
    locale,
    json: JSON.parse(
      fs.readFileSync(path.join(ROOT, '_locales', locale, 'messages.json'), 'utf8')
    )
  }));
  const keys = locales.map((entry) => Object.keys(entry.json).sort().join('\n'));
  if (keys[0] !== keys[1]) throw new Error('Deutsche und englische Locale haben unterschiedliche Schlüssel');

  // dist/ ist reines Build-Ausgabe-Verzeichnis: alte Versionen und Reste
  // werden bei jedem Build entfernt, damit nur das aktuelle Paket bleibt.
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });

  const entries = [];
  for (const file of FILES) {
    const data = fs.readFileSync(path.join(ROOT, file));
    const target = path.join(folder, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    entries.push({ name: file, data });
  }

  const zip = createZip(entries);

  // Beide Archive haben denselben Inhalt; nur der Dateiname unterscheidet
  // Chrome/Brave und Microsoft Edge.
  for (const zipFile of zipFiles) {
    fs.writeFileSync(zipFile, zip);

    // Das gerade geschriebene Archiv wieder einlesen: Namen, Anzahl und Größen.
    const check = readZipEntries(fs.readFileSync(zipFile));
    if (check.length !== FILES.length) {
      throw new Error(`ZIP enthält ${check.length} Einträge, erwartet ${FILES.length}`);
    }
    for (const file of FILES) {
      const found = check.find((entry) => entry.name === file);
      if (!found) throw new Error(`ZIP-Eintrag fehlt: ${file}`);
      if (found.size !== fs.statSync(path.join(ROOT, file)).size) {
        throw new Error(`ZIP-Eintrag hat falsche Größe: ${file}`);
      }
    }
    if (check.some((entry) => entry.name.startsWith('dist/') || entry.name.includes('..'))) {
      throw new Error('ZIP enthält unerwartete Pfade');
    }
  }

  return { version, folder, zipFiles, files: FILES.length, bytes: zip.length };
}

if (require.main === module) {
  try {
    const result = build();
    console.log(
      `Paket bereit: ${path.relative(ROOT, result.folder)}/ (${result.files} Dateien)`
    );
    for (const zipFile of result.zipFiles) {
      console.log(`ZIP: ${path.relative(ROOT, zipFile)} (${result.bytes} Bytes, geprüft)`);
    }
  } catch (error) {
    console.error(`Build fehlgeschlagen: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { build, FILES, createZip, readZipEntries };
