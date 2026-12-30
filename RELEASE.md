# Preload+ 1.13.1 – Release-Anleitung

**Stand:** 30. Dezember 2026  
**Status:** GitHub-Release `v1.13.1` ist veröffentlicht. Die Erweiterung ist noch nicht im Chrome Web Store und noch nicht im Microsoft Edge Add-ons Store.

## Feste Angaben

- Version: **1.13.1**
- Git-Tag: **v1.13.1**
- Kategorie Chrome Web Store: **Tools**
- Kategorie Microsoft Edge Add-ons: **Productivity**
- Sprachen: **Deutsch, Englisch**
- Sichtbarkeit: **Öffentlich**
- Preis: **Kostenlos**
- Kontakt: **rhodenhenning@gmail.com**
- Lizenz: **GPL-3.0-only**

## Dateien

- `dist/preload-plus-1.13.1-install.zip` – Upload für den Chrome Web Store und Anhang am GitHub-Release
- `dist/preload-plus-1.13.1-edge-install.zip` – gleiches ZIP mit Edge-Dateinamen für das GitHub-Release und den Edge Add-ons Store
- `dist/preload-plus-1.13.1-install/` – entpackte Kontrolle, nicht hochladen
- `manifest.json`, `background/`, `content/`, `popup/`, `options/`, `_locales/`, `icons/` – Inhalt der Erweiterung
- `store/listing.md`, `store/dashboard-felder.md`, `store/privacy-practices.md`, `store/CHECKLIST.md` – Unterlagen für den Chrome Web Store
- `store/edge/listing.md`, `store/edge/dashboard-felder.md`, `store/edge/privacy-practices.md`, `store/edge/CHECKLIST.md`, `store/edge/assets/logo-300x300.png` – Unterlagen für Microsoft Edge
- `store/screenshots/de/`, `store/screenshots/en/` – je sechs Screenshots, 1280×800
- `store/assets/` – Store-Icon 128×128, kleines und großes Werbebild
- `store/privacy/index.html`, `store/privacy/privacy-policy.md` – Datenschutzseite und Textfassung
- `PRIVACY.md` – Datenschutz im Repository
- `CHANGELOG.md` – Versionshinweise

`dist/` wird bei jedem Build geleert und ist nicht versioniert.

## 1. Adressen

- Repository: <https://github.com/Henning-Rhoden/preload-plus>
- Datenschutzseite: <https://Henning-Rhoden.github.io/preload-plus-privacy/>
- Datenschutz-Repository: <https://github.com/Henning-Rhoden/preload-plus-privacy>

Die Datenschutzseite muss ohne Login erreichbar sein. Der Kontoname lautet überall `Henning-Rhoden`.

## 2. Lokal prüfen

```bash
npm run check
npm test
npm run test:e2e
npm run check:release
npm run build
```

`npm run test:e2e` braucht Brave oder Chrome. Den Pfad bei Bedarf über `BROWSER_PATH` setzen. Auf einem Rechner ohne Anzeige mit `xvfb-run -a npm run test:e2e` starten.

`npm run build` prüft die Dateien, leert `dist/` und schreibt beide ZIP-Dateien sowie den entpackten Ordner. `npm run check:release` prüft Version, Dokumentation, Screenshots, Store-Grafiken und die Gleichheit beider ZIP-Dateien.

ZIP-Inhalt prüfen:

```bash
unzip -l dist/preload-plus-1.13.1-install.zip
unzip -l dist/preload-plus-1.13.1-edge-install.zip
```

`manifest.json` muss im ZIP-Stamm liegen. Im ZIP dürfen keine `store/`, `tests/`, `.git/` oder `node_modules/` enthalten sein. Screenshots bei Bedarf neu erzeugen:

```bash
xvfb-run -a npm run screenshots
```

## 3. GitHub-Release

Vor einer neuen Version:

1. Version in `manifest.json` und `package.json` erhöhen.
2. `CHANGELOG.md` und die Abschnitte in `README.md`, `README.de.md` und den Store-Dateien aktualisieren.
3. `npm run docs:version` ausführen, damit die Installationsanleitungen die neue Version und den neuen ZIP-Namen nennen.
4. `npm run check:release` und `npm run build` erneut ausführen.

Der Workflow `.github/workflows/tests.yml` prüft nur Syntax, Tests, Release-Prüfung und Browser-Tests. Er baut kein Release und lädt keine Dateien hoch. Das GitHub-Release wird deshalb von Hand angelegt – oder mit einem GitHub-Token über die API, die Titel, Changelog-Text und beide ZIP-Dateien anhängt:

```bash
git add manifest.json package.json CHANGELOG.md README.md README.de.md INSTALLATION.de.md store
git commit -m "Release 1.13.1: ..."
git push origin main
git tag -a v1.13.1 -m "Preload+ 1.13.1"
git push origin v1.13.1
```

Danach auf GitHub unter **Releases → Draft a new release**:

1. Tag `v1.13.1` wählen.
2. Titel `Preload+ 1.13.1` eintragen.
3. Den Text aus dem Abschnitt `## 1.13.1` in `CHANGELOG.md` übernehmen.
4. `dist/preload-plus-1.13.1-install.zip` und `dist/preload-plus-1.13.1-edge-install.zip` anhängen.
5. Als **Public release** veröffentlichen.

`dist/` nicht committen; die ZIP-Dateien gehören nur an das Release. Auf GitHub prüfen: Release `v1.13.1`, beide ZIP-Dateien vorhanden, Download-Link im README führt zum neuesten Release.

## 4. Chrome Web Store

Die Erweiterung ist noch nicht veröffentlicht. Der vollständige Ablauf steht in `store/README.md` und `store/CHECKLIST.md`.

1. Im [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) anmelden.
2. `dist/preload-plus-1.13.1-install.zip` hochladen.
3. Texte aus `store/listing.md` und Werte aus `store/dashboard-felder.md` eintragen.
4. Bilder aus `store/assets/` und die fünf Upload-Screenshots je Sprache hochladen, zuletzt `02-fill` bleibt für README und Demo.
5. Datenschutz-Tab mit `store/privacy-practices.md` ausfüllen und die Datenschutz-URL eintragen.
6. Trader-Status **Privatperson**, Sichtbarkeit **Öffentlich**, Preis **Kostenlos** wählen.
7. Einreichen und die Prüfung abwarten.

## 5. Microsoft Edge Add-ons

Die Erweiterung ist noch nicht veröffentlicht. Der vollständige Ablauf steht in `store/edge/README.md` und `store/edge/CHECKLIST.md`.

1. Im [Microsoft Partner Center](https://partner.microsoft.com/dashboard) anmelden.
2. Neues Angebot anlegen oder eine neue Version anlegen.
3. `dist/preload-plus-1.13.1-edge-install.zip` hochladen.
4. Angaben aus `store/edge/listing.md`, `store/edge/dashboard-felder.md` und `store/edge/privacy-practices.md` übernehmen.
5. Logo `store/edge/assets/logo-300x300.png` und alle sechs Screenshots je Sprache hochladen.
6. Sichtbarkeit **Öffentlich**, alle Märkte, Preis **Kostenlos** wählen.
7. Einreichen. Die erste Prüfung kann bis zu sieben Werktage dauern.

## 6. Datenschutzseite

Die Datenschutzseite liegt unter `store/privacy/index.html`. Das veröffentlichte Repository `preload-plus-privacy` enthält `index.html`; ein automatisches Hilfsskript wie bei PureFeed gibt es hier nicht. Nach einer Änderung an der Datenschutzerklärung die geänderte Datei in das Repository `preload-plus-privacy` übernehmen, committen und pushen. Danach prüfen, ob die Seite unter der oben genannten Adresse erreichbar ist und den aktuellen Stand zeigt.

## 7. Nach der Freigabe

- Store-Links notieren.
- Die Installation aus dem Chrome Web Store und aus dem Edge Add-ons Store in einem frischen Profil testen.
- GitHub-Release und Store-Links im README ergänzen, sobald ein Listing live ist.
- `store/CHECKLIST.md` und `store/edge/CHECKLIST.md` abarbeiten.
- Erste Rückmeldungen und Fehlerberichte beobachten.

## Bekannte Grenzen

- Die Optimierung hängt vom Verhalten des YouTube-Players ab. YouTube-Änderungen können die Erkennung und die Sprünge beeinflussen.
- Chromium begrenzt den MediaSource-Puffer auf etwa 150 MB Video und 12 MB Audio. Preload+ erkennt diese Grenze und beendet das automatische Vorladen.
- Werbung, Live-Streams, Shorts und Videos unter zwei Minuten werden übersprungen.
- Die Erweiterung lädt keine Videos herunter und speichert keine Inhalte dauerhaft.
