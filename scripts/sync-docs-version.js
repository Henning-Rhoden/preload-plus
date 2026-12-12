'use strict';

/*
 * Hält die Versionsangaben in den Installationsanleitungen synchron zu
 * manifest.json. Die Anleitung nennt den ZIP-Namen, den Ordnernamen nach dem
 * Entpacken und die Karte auf der Erweiterungsseite – alles drei enthält die
 * Version und veraltet sonst beim nächsten Release.
 *
 *   node scripts/sync-docs-version.js          # schreibt die Dateien um
 *   node scripts/sync-docs-version.js --check  # prüft nur (Exitcode 1)
 */

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

/** Alle Anleitungen im Projektstamm, z. B. INSTALLATION.de.md. */
function guideFiles() {
  return fs
    .readdirSync(root)
    .filter((name) => /^INSTALLATION(\.[a-z]{2})?\.md$/i.test(name))
    .sort();
}

/**
 * Ersetzt veraltete Versionsnummern.
 * @returns {{ text: string, from: string[] }}
 */
function rewrite(text, version) {
  const from = new Set();
  const keep = (match, found) => {
    if (found === version) return match;
    from.add(found);
    return match.replace(found, version);
  };

  const wanted = `preload-plus-${version}-install`;
  const rewritten = text
    // preload-plus-1.12.0-install.zip und der Ordner preload-plus-1.12.0-install
    .replace(/preload-plus-(\d+\.\d+\.\d+)(-install)?/g, (match, found, suffix) => {
      if (found === version && suffix === '-install') return match;
      from.add(match);
      return wanted;
    })
    // Karte "Preload+ 1.12.0" auf der Erweiterungsseite
    .replace(/Preload\+ (\d+\.\d+\.\d+)/g, (match, found) => keep(match, found));

  return { text: rewritten, from: [...from] };
}

if (require.main === module) {
  const checkOnly = process.argv.includes('--check');
  const { version } = JSON.parse(
    fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
  );

  const problems = [];
  let changed = 0;

  for (const file of guideFiles()) {
    const filePath = path.join(root, file);
    const before = fs.readFileSync(filePath, 'utf8');
    const { text, from } = rewrite(before, version);

    if (from.length === 0) {
      if (!before.includes(`preload-plus-${version}-install`)) {
        problems.push(`${file} nennt keine Version – bitte ${version} eintragen.`);
      }
      continue;
    }

    if (checkOnly) {
      problems.push(
        `${file} nennt die alte Version ${[...new Set(from)].join(', ')} (aktuell: ${version}).`
      );
      continue;
    }

    fs.writeFileSync(filePath, text);
    changed += 1;
    console.log(`${file}: ${[...new Set(from)].join(', ')} → ${version}`);
  }

  if (checkOnly && problems.length > 0) {
    for (const message of problems) console.error(`Fehler: ${message}`);
    console.error('\nMit "node scripts/sync-docs-version.js" korrigieren.');
    process.exitCode = 1;
  } else {
    const word = changed === 1 ? 'Datei' : 'Dateien';
    console.log(
      checkOnly
        ? `Anleitungen nennen bereits überall ${version}.`
        : `Fertig: ${changed} ${word} auf ${version} gebracht.`
    );
  }
}

module.exports = { guideFiles, rewrite };
