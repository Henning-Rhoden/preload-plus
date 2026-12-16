# Datenschutzpraktiken – Antworten für das Dashboard

Tab „Datenschutz“ / „Privacy practices“ im Developer Dashboard.

## Single Purpose (Pflichtfeld)

```
Preload video data on YouTube watch pages so playback survives slow or unstable connections.
```

Deutsch, falls das Dashboard die Primärsprache verlangt:

```
Videodaten auf YouTube-Watch-Seiten vorladen, damit die Wiedergabe bei langsamen oder instabilen Verbindungen weiterläuft.
```

## Berechtigungsbegründungen

### `storage`

```
Stores the extension's settings (buffer target, hop size, switches, language,
preset) via chrome.storage, so they persist and can sync with the browser.
```

```
Speichert die Einstellungen der Erweiterung (Zielpuffer, Sprungweite, Schalter,
Sprache, Voreinstellung) über chrome.storage, damit sie erhalten bleiben und mit
dem Browser synchronisiert werden können.
```

### Host-Berechtigung `*://www.youtube.com/*` und `*://youtube.com/*`

```
The extension only works on YouTube watch pages. The content script has to run
there to observe the video buffer and trigger the short preload seeks.
```

```
Die Erweiterung funktioniert nur auf YouTube-Watch-Seiten. Dort muss das
Content-Script laufen, um den Videopuffer zu beobachten und die kurzen
Vorlade-Sprünge auszulösen.
```

## Datennutzung

| Frage | Antwort |
| --- | --- |
| Werden Nutzerdaten erhoben? | `Nein` |
| Übertragung an Dritte? | `Nein` |
| Verkauf von Daten? | `Nein` |
| Nutzung für Werbung? | `Nein` |
| Nutzung für Bonitätsprüfung? | `Nein` |
| Alle drei Zertifizierungs-Kästchen | wahrheitsgemäß bestätigen |

Begründung für Rückfragen im Review:

```
All processing happens locally in the page. Settings are stored in
chrome.storage.sync; nothing is transmitted to the developer or any third party.
The extension makes no network requests of its own.
```

## Remote-Code

```
No. All code is packaged with the extension; nothing is loaded remotely.
```

## Datenschutzerklärung

- Gehostet unter: <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
- Öffentliches Repo: <https://github.com/rhodenhenning-commits/preload-plus-privacy>
  (enthält `index.html`, GitHub Pages baut bei jedem Commit automatisch).
- Quelle im Projekt: `store/privacy/index.html` bzw. `store/privacy/privacy-policy.md`. Bei
  inhaltlichen Änderungen die Seite im Repo ersetzen und beide Dateien angleichen.
- Die erreichbare URL im Feld „Privacy policy URL“ eintragen:
  `https://rhodenhenning-commits.github.io/preload-plus-privacy/`
- Alternative Ablage: Netlify Drop, GitHub Gist (Raw-Link), eigene Website.
  Die URL muss ohne Anmeldung erreichbar sein und zur Erweiterung passen.

## Kontakt

`rhodenhenning@gmail.com`
