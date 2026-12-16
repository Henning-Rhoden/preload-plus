# Preload+ – Microsoft Edge Add-ons listing

Texte und Feldwerte für das Partner Center (Microsoft Edge Add-ons). Die
Beschreibungen sind auf Deutsch und Englisch; die Kurzbeschreibung kommt aus
`manifest.json` (`extDescription`).

> **Hinweis:** Die Datenschutzerklärung liegt unter
> <https://rhodenhenning-commits.github.io/preload-plus-privacy/>. Diese URL im
> Feld **Privacy policy URL** eintragen.

## Gemeinsame Felder

- **Extension name:** Preload+
- **Version:** 1.12.2
- **Category:** Productivity
- **Languages:** German, English
- **Website:** optional (leer lassen oder GitHub-Repo eintragen)
- **Support contact detail:** rhodenhenning@gmail.com
- **Privacy policy URL:** https://rhodenhenning-commits.github.io/preload-plus-privacy/
- **Mature content:** No
- **Short description (DE, aus dem Manifest):**
  `Lädt YouTube-Videos über den Standard-Puffer hinaus – für Chrome, Brave und Edge.`
- **Short description (EN, from the manifest):**
  `Loads YouTube videos beyond the default buffer – for Chrome, Brave and Edge.`
- **Search terms (max. 7 Begriffe, je ≤ 30 Zeichen, zusammen ≤ 21 Wörter):**
  `youtube`, `buffer`, `preload`, `preloading`, `video buffer`,
  `slow connection`, `buffering`

### Single purpose

```
Preload video data on YouTube watch pages so playback survives slow or unstable connections.
```

Deutsch:

```
Videodaten auf YouTube-Watch-Seiten vorladen, damit die Wiedergabe bei langsamen oder instabilen Verbindungen weiterläuft.
```

### Permission justification

- `storage`:
  ```
  Stores the extension's settings (buffer target, hop size, switches, language, preset) via chrome.storage so they persist and can sync with the browser.
  ```
- Host permissions `*://www.youtube.com/*` and `*://youtube.com/*`:
  ```
  The extension only works on YouTube watch pages. The content script has to run there to observe the video buffer and trigger the short preload seeks.
  ```

### Remote code

```
No. All code is packaged with the extension; nothing is loaded remotely.
```

### Data usage

```
The extension does not collect, transmit or sell any user data. Settings stay in the browser's sync storage. There are no analytics, no tracking and no external servers.
```

---

## English

### Description (250–10,000 characters)

```
Preload+ gives the YouTube player a larger head start.

YouTube normally buffers only 10–25 seconds ahead. On a slow or unstable connection that is barely enough, and the video stalls. Preload+ builds a reserve of several minutes by letting the player fetch data a little further ahead, then returning to your position.

WHAT IT DOES
• Preloads while the video is paused, so you never see a jump
• Returns to your position even if the player seeks internally (quality switch, stream restart)
• “Fill buffer” pauses for the fill (up to about 60 s), preloads and resumes automatically
• Reports how much was added, whether the target was reached, and warns if playback did not resume
• Caps the target at the remaining runtime and reports a complete buffer at the end of a video
• Stops cleanly at Chromium's buffer limit: restores the buffer at the playback position, then stops automatic preloading and explains the limit in the popup
• Warns with an orange toolbar dot when the buffer drops below 15 seconds or playback stalls for more than 1.2 seconds (only while the extension is enabled)
• “Pause this tab” stops automatic preloading for one tab until you resume it, close it or restart the browser; manual filling keeps working
• Optional smarter preloading while the video is not visible (background tab)
• Freeze frame and mute during the short hop
• Diagnostics in the popup: buffer, hop size, status, last hop
• Presets (Conservative / Normal / Aggressive) plus custom settings
• Respects data saver and very slow connections
• Keyboard shortcuts Alt+Shift+S (toggle) and Alt+Shift+F (fill)
• German and English interface

WHAT IT DOES NOT DO
• No downloads and no offline copies
• No ad blocking, no tracking, no external servers, no remote code
• Skips ads, live streams, Shorts and videos under two minutes
• Only works on desktop YouTube watch pages (www.youtube.com/watch or youtube.com/watch)

GOOD TO KNOW
• More buffer means more data traffic. The data saver option stops automatic preloading on metered or very slow connections.
• Chromium caps the media buffer at roughly 150 MB (about 5 minutes at 1080p). Preload+ cannot raise this limit.
• Preloading during playback is optional and off by default; it can show a short still frame.
• Independent project, not affiliated with YouTube, Google or Microsoft.
• Works in Chrome, Brave and Microsoft Edge.

PRIVACY
No telemetry, no analytics, no external servers. Settings are stored in the browser's sync storage. Contact: rhodenhenning@gmail.com
```

### Screenshots (upload up to 6, in this order, 1280×800)

1. `screenshots/en/01-buffer.jpg` – "More buffer for long videos"
2. `screenshots/en/02-fill.jpg` – "Fill the buffer with one click"
3. `screenshots/en/03-pause.jpg` – "Preloading without a visible jump"
4. `screenshots/en/04-controls.jpg` – "Control over buffer and data"
5. `screenshots/en/05-video-end.jpg` – "Buffered to the end of the video"
6. `screenshots/en/06-buffer-limit.jpg` – "More buffer is not always possible"

### What's new in 1.12.2

```
• Stops cleanly at Chromium's buffer limit instead of jumping back and forth: restores the buffer at the playback position, then stops automatic preloading and explains the limit.
• Works in Chrome, Brave and Microsoft Edge; Edge store package added.
• More reliable return to your position after a hop, including a still frame that follows player size or scroll changes.
```

---

## Deutsch

### Beschreibung (250–10.000 Zeichen)

```
Preload+ verschafft dem YouTube-Player einen größeren Vorsprung.

YouTube puffert normalerweise nur 10–25 Sekunden voraus. Bei einer langsamen oder instabilen Verbindung reicht das kaum, und das Video bleibt stehen. Preload+ baut eine Reserve von mehreren Minuten auf: Der Player lädt ein Stück weiter voraus, danach kehrt die Wiedergabe an deine Position zurück.

WAS ES MACHT
• Lädt bei pausiertem Video nach – ohne sichtbaren Sprung
• Kehrt an deine Position zurück, auch wenn der Player selbst einen Seek auslöst (Qualitätswechsel, Stream-Neustart)
• „Puffer auffüllen“ pausiert für den Fülllauf (bis zu etwa 60 s), lädt nach und spielt automatisch weiter
• Meldet, wie viel hinzugekommen ist, ob das Ziel erreicht wurde, und warnt, falls die Wiedergabe pausiert bleibt
• Begrenzt das Ziel auf die Restlaufzeit und meldet am Videoende einen vollständigen Puffer
• Stoppt an der Puffergrenze von Chromium sauber: stellt den Puffer an der Abspielposition wieder her, beendet dann das automatische Vorladen und erklärt die Grenze im Popup
• Warnt mit einem orangen Toolbar-Punkt, wenn weniger als 15 Sekunden Puffer voraus sind oder die Wiedergabe länger als 1,2 Sekunden stockt (nur bei aktiver Erweiterung)
• „Diesen Tab pausieren“ stoppt das automatische Vorladen für einen Tab, bis du es aufhebst, den Tab schließt oder den Browser neu startest; manuelles Füllen bleibt möglich
• Optionales intelligenteres Vorladen, wenn das Video nicht sichtbar ist
• Freeze-Frame und Stummschaltung während des kurzen Sprungs
• Diagnose im Popup: Puffer, Sprungweite, Status, letzter Sprung
• Voreinstellungen (Konservativ / Normal / Aggressiv) plus eigene Werte
• Rücksicht auf Datensparmodus und sehr langsame Verbindungen
• Tastenkürzel Alt+Shift+S (an/aus) und Alt+Shift+F (füllen)
• Oberfläche auf Deutsch und Englisch

WAS ES NICHT MACHT
• Keine Downloads, keine Offline-Kopien
• Kein Adblocker, kein Tracking, keine externen Server, kein Remote-Code
• Überspringt Werbung, Livestreams, Shorts und Videos unter zwei Minuten
• Funktioniert nur auf Desktop-Watch-Seiten (www.youtube.com/watch oder youtube.com/watch)

GUT ZU WISSEN
• Mehr Puffer bedeutet mehr Datenverkehr. Der Datensparmodus stoppt das automatische Vorladen bei gedrosselten oder sehr langsamen Verbindungen.
• Chromium begrenzt den Medienpuffer auf etwa 150 MB (rund 5 Minuten bei 1080p). Preload+ kann diese Grenze nicht anheben.
• Vorladen während der Wiedergabe ist optional und standardmäßig aus; es kann ein kurzes Standbild zeigen.
• Unabhängiges Projekt, nicht mit YouTube, Google oder Microsoft verbunden.
• Funktioniert in Chrome, Brave und Microsoft Edge.

DATENSCHUTZ
Keine Telemetrie, keine Analyse, keine externen Server. Einstellungen liegen im Sync-Speicher des Browsers. Kontakt: rhodenhenning@gmail.com
```

### Screenshots (bis zu 6 hochladen, in dieser Reihenfolge, 1280×800)

1. `screenshots/de/01-buffer.jpg` – „Mehr Puffer für lange Videos“
2. `screenshots/de/02-fill.jpg` – „Puffer füllen mit einem Klick“
3. `screenshots/de/03-pause.jpg` – „Vorladen ohne sichtbaren Sprung“
4. `screenshots/de/04-controls.jpg` – „Kontrolle über Puffer und Daten“
5. `screenshots/de/05-video-end.jpg` – „Bis zum Videoende durchgepuffert“
6. `screenshots/de/06-buffer-limit.jpg` – „Mehr Puffer geht nicht immer“

### Was ist neu in 1.12.2

```
• Stoppt an der Puffergrenze sauber, statt hin und her zu springen: stellt den Puffer an der Abspielposition wieder her, beendet dann das automatische Vorladen und erklärt die Grenze.
• Funktioniert in Chrome, Brave und Microsoft Edge; Edge-Store-Paket ergänzt.
• Zuverlässigere Rückkehr an deine Position nach einem Sprung – das Standbild folgt jetzt auch Größen- und Scroll-Änderungen des Players.
```
