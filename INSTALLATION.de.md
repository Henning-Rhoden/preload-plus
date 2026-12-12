# Preload+ installieren (Schritt für Schritt)

Preload+ ist noch nicht im Chrome Web Store. Deshalb installierst du die
Erweiterung einmalig von Hand. Das dauert etwa zwei Minuten und muss nur
einmal gemacht werden.

Du brauchst: **Chrome** oder **Brave** am Computer (Windows, macOS oder Linux).
Auf dem Handy funktioniert es nicht.

---

## Schritt 1: Datei herunterladen

1. Öffne diese Seite:
   **https://github.com/rhodenhenning-commits/preload-plus/releases/latest**
2. Klicke unter **Assets** auf **`preload-plus-1.12.0.zip`**.
3. Die Datei landet in deinem Download-Ordner.

> Wichtig: Lade die Datei wirklich herunter. Es reicht **nicht**, auf der
> GitHub-Seite zu bleiben – der Browser kann die Erweiterung nicht aus dem
> Internet laden.

---

## Schritt 2: Datei entpacken

- **Windows:** Rechtsklick auf die ZIP-Datei → **Alle extrahieren** → **Extrahieren**.
- **macOS:** Doppelklick auf die ZIP-Datei. Es entsteht ein Ordner daneben.
- **Linux:** Rechtsklick → **Hier entpacken** (oder im Terminal `unzip preload-plus-1.12.0.zip`).

Es entsteht ein Ordner namens **`preload-plus-1.12.0`**. Öffne ihn einmal: Du
musst darin die Datei **`manifest.json`** sehen. Wenn du nur wieder einen
Unterordner siehst, geh einen Ordner tiefer, bis `manifest.json` direkt
sichtbar ist.

> Diesen Ordner brauchst du gleich – und du darfst ihn danach **nicht löschen
> oder verschieben**, sonst ist die Erweiterung beim nächsten Browserstart weg.

---

## Schritt 3: Erweiterungsseite öffnen

Tippe die Adresse in die Adresszeile deines Browsers und drücke Enter:

- **Chrome:** `chrome://extensions`
- **Brave:** `brave://extensions`

---

## Schritt 4: Entwicklermodus einschalten

Oben rechts auf der Seite gibt es den Schalter **`Entwicklermodus`**
(englisch: *Developer mode*). Schalte ihn **ein**.

Daraufhin erscheinen oben links drei neue Knöpfe.

---

## Schritt 5: Erweiterung laden

1. Klicke auf **`Entpackte Erweiterung laden`**
   (englisch: *Load unpacked*).
2. Wähle den Ordner **`preload-plus-1.12.0`** aus Schritt 2 aus
   (den Ordner, in dem `manifest.json` liegt).
3. Bestätige.

Jetzt erscheint eine Karte mit dem Namen **Preload+**. Die Erweiterung ist
installiert.

---

## Schritt 6: Erweiterung anheften und testen

1. Klicke in der Symbolleiste auf das **Puzzle-Symbol** 🧩.
2. Klicke bei **Preload+** auf das **Pin-Symbol**, damit das Icon immer sichtbar ist.
3. Öffne ein YouTube-Video: **https://www.youtube.com/watch?v=...**
4. Klicke auf das Preload+-Icon.

Im Fenster siehst du den aktuellen Puffer, dein Ziel und den Knopf
**„Puffer füllen"**. Fertig.

---

## Häufige Fragen und Probleme

**„Invalid value for 'manifest_version'" / „Manifest-Datei fehlt"**
Du hast den falschen Ordner ausgewählt. Wähle den Ordner, in dem
`manifest.json` **direkt** liegt – nicht den darüber und nicht einen
Unterordner wie `store` oder `icons`.

**„Erweiterungen im Entwicklermodus" – Warnung beim Browserstart**
Das ist normal bei selbst installierten Erweiterungen. Klicke auf
**Abbrechen** (nicht auf „Deaktivieren"), dann bleibt Preload+ aktiv.

**Das Icon ist weg, nachdem ich den Ordner aufgeräumt habe**
Die Erweiterung liest bei jedem Start aus dem Ordner. Verschiebe oder lösche
`preload-plus-1.12.0` nicht. Falls doch passiert: alte Karte entfernen und
ab Schritt 5 neu laden.

**Das Fenster sagt „Player nicht erkannt"**
Lade die YouTube-Seite einmal neu (F5) und öffne das Icon erneut.

**„Puffer füllen" ist ausgegraut**
Das passiert bei Werbung, Live-Streams, Shorts und Videos unter zwei Minuten.
Diese Fälle werden absichtlich übersprungen.

**Der Puffer wird nicht länger als ca. 3–5 Minuten**
Das ist eine feste Grenze von Chrome/Brave und keine Fehlfunktion. Wer mehr
will, muss den Browser mit höheren Werten starten – siehe Abschnitt
„Chromium's hard limit" in der README. Für den normalen Gebrauch sind
3–4 Minuten Zielpuffer genau richtig.

**Updaten**
Neue ZIP von der Release-Seite herunterladen, Ordner ersetzen (oder den alten
umbenennen), dann auf `chrome://extensions` bei Preload+ auf **Neu laden** ↻
klicken und den YouTube-Tab neu laden.

---

## Deinstallieren

`chrome://extensions` bzw. `brave://extensions` öffnen, bei Preload+ auf
**Entfernen** klicken, danach den Ordner `preload-plus-1.12.0` löschen.

---

*Preload+ ist ein unabhängiges Projekt und gehört nicht zu YouTube oder Google.
Lizenz: GNU GPL v3.0.*
