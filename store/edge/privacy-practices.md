# Datenschutz und Zertifizierung – Microsoft Edge Partner Center

Antworten für den Privacy-Tab und die Zertifizierungsnotizen.

## Single Purpose (Pflichtfeld)

Englisch:

```
Preload video data on YouTube watch pages so playback survives slow or unstable connections.
```

Deutsch:

```
Videodaten auf YouTube-Watch-Seiten vorladen, damit die Wiedergabe bei langsamen oder instabilen Verbindungen weiterläuft.
```

## Berechtigungsbegründungen

### `storage`

Englisch:

```
Stores the extension's settings (buffer target, hop size, switches, language, preset) via chrome.storage so they persist and can sync with the browser.
```

Deutsch:

```
Speichert die Einstellungen der Erweiterung (Zielpuffer, Sprungweite, Schalter, Sprache, Voreinstellung) über chrome.storage, damit sie erhalten bleiben und mit dem Browser synchronisiert werden können.
```

### Host-Berechtigung `*://www.youtube.com/*` und `*://youtube.com/*`

Englisch:

```
The extension only works on YouTube watch pages. The content script has to run there to observe the video buffer and trigger the short preload seeks.
```

Deutsch:

```
Die Erweiterung funktioniert nur auf YouTube-Watch-Seiten. Dort muss das Content-Script laufen, um den Videopuffer zu beobachten und die kurzen Vorlade-Sprünge auszulösen.
```

## Datennutzung

| Frage | Antwort |
| --- | --- |
| Werden Nutzerdaten erhoben? | `Nein` |
| Werden Daten an Dritte übertragen oder verkauft? | `Nein` |
| Nutzung für Werbung? | `Nein` |
| Nutzung für Bonitätsprüfung? | `Nein` |
| Nutzung für einen anderen Zweck als die Single Purpose? | `Nein` |

Begründung für Rückfragen:

```
All processing happens locally in the page. Settings are stored in chrome.storage.sync; the per-tab pause is stored in chrome.storage.session. Nothing is transmitted to the developer or any third party. The extension makes no network requests of its own and loads no remote code.
```

## Remote-Code

```
No. All code is packaged with the extension; nothing is loaded remotely.
```

## Zertifizierungsnotizen (Prüfschritte für Reviewer)

```
Preload+ is an independent project and is not affiliated with YouTube, Google or Microsoft. It uses only the storage permission and host access to www.youtube.com and youtube.com. It makes no network requests of its own and contains no remote code.

How to verify:
1. Open a YouTube watch page with a video longer than two minutes (for example a standard long video).
2. Click the Preload+ toolbar icon. The popup shows the current forward buffer, the target and a "Fill buffer" button.
3. Click "Fill buffer". The video pauses briefly, preloads in the background, then resumes automatically. The popup reports how much buffer was added.
4. Open the settings page from the popup to see presets, the buffer target and the Chromium buffer limit note.
5. The extension does not run on any other website and does not collect, store remotely or transmit any user data.

Note: Chromium caps the media buffer at roughly 150 MB. On long videos at high resolution the extension now detects this limit, restores the buffer at the playback position if needed, and stops automatic preloading cleanly instead of jumping back and forth.
```

## Datenschutzerklärung

- URL: <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
- öffentliches Repository:
  <https://github.com/rhodenhenning-commits/preload-plus-privacy>
- Quelle im Projekt: `store/privacy/index.html` und
  `store/privacy/privacy-policy.md` (browserneutral, gilt auch für Edge).

## Kontakt

`rhodenhenning@gmail.com`
