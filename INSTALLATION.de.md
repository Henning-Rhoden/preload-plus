# Preload+ installieren

Zwei Minuten, einmalig, kostenlos. Du brauchst **Chrome**, **Brave** oder **Microsoft Edge** am
Computer (Windows, macOS oder Linux). Auf dem Handy funktioniert es nicht.

Die Bilder unten stammen aus Chrome. In Brave und Edge sieht es genauso aus.

---

## 1. Datei herunterladen

Öffne **https://github.com/rhodenhenning-commits/preload-plus/releases/latest**
und klicke unter **Assets** auf **`preload-plus-1.12.2-install.zip`**.

Die Datei landet in deinem Download-Ordner. Die vielen anderen Dateien auf
GitHub brauchst du nicht — das ist nur der Quellcode.

> **Nicht verwechseln:** Darunter bietet GitHub noch **Source code (zip)** an.
> Das ist der komplette Quellcode für Entwickler. Die richtige Datei erkennst
> du am Wort **install** im Namen und daran, dass sie oben bei **Assets**
> steht — rechts daneben siehst du die Zahl der Downloads.

## 2. Datei entpacken

- **Windows:** Rechtsklick auf die ZIP → **Alle extrahieren** → **Extrahieren**
- **macOS:** Doppelklick auf die ZIP
- **Linux:** Rechtsklick → **Hier entpacken**

Es entsteht ein Ordner **`preload-plus-1.12.2-install`**. Diesen Ordner darfst du
danach **nicht verschieben oder löschen**, sonst ist die Erweiterung beim
nächsten Browserstart weg.

## 3. Erweiterungsseite öffnen

Tippe in die Adresszeile:

- Chrome: `chrome://extensions`
- Brave: `brave://extensions`
- Microsoft Edge: `edge://extensions`

## 4. Entwicklermodus einschalten

Oben rechts auf der Seite ist der Schalter **Entwicklermodus**. Klicke ihn an,
sodass er blau ist.

![Entwicklermodus-Schalter oben rechts auf der Erweiterungsseite](docs/installation/de/01-entwicklermodus.jpg)

## 5. Erweiterung laden

Klicke oben links auf **Entpackte Erweiterung laden** (in Edge heißt der Knopf genauso).

![Knopf „Entpackte Erweiterung laden" oben links](docs/installation/de/02-erweiterung-laden.jpg)

Es öffnet sich ein Fenster zur Ordnerauswahl. Wähle dort den Ordner
**`preload-plus-1.12.2-install`** aus Schritt 2 — den Ordner, in dem die Datei
**`manifest.json`** liegt.

> **Das ist der Schritt, an dem es meistens hakt.** Nimm nicht den
> Download-Ordner und keinen Unterordner wie `icons` oder `store`. Wenn eine
> Fehlermeldung wie „Manifest-Datei fehlt" kommt, war es der falsche Ordner.

## 6. Fertig

Jetzt steht eine Karte **Preload+ 1.12.2** auf der Seite, und oben rechts in
der Symbolleiste erscheint das Preload+-Symbol.

![Karte Preload+ 1.12.2 auf der Erweiterungsseite, Symbol oben rechts markiert](docs/installation/de/03-fertig.jpg)

Öffne ein YouTube-Video und klicke auf das Symbol. Du siehst den Puffer und
den Knopf **Puffer auffüllen**.

![Popup von Preload+ mit Pufferanzeige](store/screenshots/de/01-buffer.jpg)

---

## Wenn etwas nicht klappt

**„Manifest-Datei fehlt" oder „Invalid value for 'manifest_version'"**
Falscher Ordner. Wähle den Ordner, in dem `manifest.json` direkt liegt.

**Beim Browserstart erscheint „Erweiterungen im Entwicklermodus"**
Normal bei Erweiterungen, die nicht aus dem Store kommen. Klicke auf
**Abbrechen** (nicht auf „Deaktivieren"), dann bleibt Preload+ aktiv.

**Das Symbol ist verschwunden**
Der Ordner aus Schritt 2 wurde verschoben oder gelöscht. Karte auf der
Erweiterungsseite entfernen und ab Schritt 5 neu laden.

**„Player nicht erkannt"**
YouTube-Seite neu laden (F5) und das Symbol erneut anklicken.

**„Puffer auffüllen" ist ausgegraut**
Bei Werbung, Live-Streams, Shorts und Videos unter zwei Minuten passiert das
absichtlich nichts.

**Der Puffer wird nicht länger als 3–5 Minuten**
Das ist eine feste Grenze von Chrome, Brave und Edge, kein Fehler. Mehr geht nur mit
Startparametern, siehe Abschnitt „Chromium's hard limit" in der README.

## Updaten

Neue ZIP herunterladen, Ordner ersetzen, auf der Erweiterungsseite bei
Preload+ auf **Neu laden** ↻ klicken, YouTube-Tab neu laden.

## Deinstallieren

Auf der Erweiterungsseite bei Preload+ auf **Entfernen** klicken, danach den
Ordner `preload-plus-1.12.2-install` löschen.

---

*Preload+ ist ein unabhängiges Projekt und gehört nicht zu YouTube, Google oder Microsoft.
Lizenz: GNU GPL v3.0.*
