# Preload+ – Chrome Web Store listing

Copy the blocks below into the Developer Dashboard.

> **TODO before publishing (blocking):** replace `<REPOSITORY_URL>` (support
> URL, contact in `PRIVACY.md`) and both `<PRIVACY_URL>` occurrences with the
> public repository and the hosted privacy policy. The dashboard rejects
> unreachable URLs, and the placeholders would otherwise appear verbatim in the
> listing.

## Common fields

- **Name:** Preload+
- **Category:** Tools
- **Language:** German (add English as a second listing language)
- **Website / support URL:** `<REPOSITORY_URL>`
- **Contact:** rhodenhenning@gmail.com
- **Privacy policy URL:** `<PRIVACY_URL>`

### Single purpose (required)

> Preload video data on YouTube watch pages so playback survives slow or unstable
> connections.

### Permission justification

- `storage`: "Stores the extension's settings (buffer target, hop size, switches,
  language) via chrome.storage, so they persist and can sync with the browser."
- Host permission `*://*.youtube.com/*`: "The extension only works on YouTube
  watch pages. The content script has to run there to observe the video buffer
  and trigger the short preload seeks."

### Remote code

> No. All code is packaged with the extension; nothing is loaded remotely.

### Data usage

> The extension does not collect, transmit or sell any user data. Settings stay in
> the browser's sync storage.

---

## English

**Short description (132 characters max):**

> Builds a larger YouTube buffer in the background so long videos keep playing on slow connections.

**Detailed description:**

```
Preload+ gives the YouTube player a larger head start.

YouTube normally buffers only 10–25 seconds ahead. On a slow or unstable
connection that is barely enough, and the video stalls. Preload+ builds a reserve
of several minutes by letting the player fetch data a little further ahead, then
returning to your position.

WHAT IT DOES
• Preloads while the video is paused, so you never see a jump
• “Fill buffer” pauses briefly, preloads and resumes automatically
• Reports “Buffer full” and partial fills; live streams, Shorts and ads are
  marked as not fillable
• Optional preloading while the video is not visible (background tab)
• Freeze frame and mute during the short hop
• Diagnostics in the popup: buffer, hop size, status, last hop
• Respects data saver and very slow connections
• Keyboard shortcuts Alt+Shift+S (toggle) and Alt+Shift+F (fill)
• German and English interface

WHAT IT DOES NOT DO
• No downloads and no offline copies
• No ad blocking, no tracking, no external servers
• Skips ads, live streams, Shorts and videos under two minutes
• Only works on real watch pages (youtube.com/watch)

GOOD TO KNOW
• More buffer means more data traffic. The data saver option stops automatic
  preloading on metered or very slow connections.
• Chromium caps the media buffer at roughly 150 MB (about 5 minutes at 1080p).
• Preloading during playback is optional and off by default; it can show a short
  still frame.
• Independent project, not affiliated with YouTube or Google.

PRIVACY
No telemetry, no analytics, no external servers. Settings are stored in the
browser’s sync storage. Full policy: <PRIVACY_URL>
```

**Screenshot captions:**

1. "More buffer for long videos"
2. "Fill the buffer with one click"
3. "Preloading without a visible jump"
4. "Control over buffer and data"

---

## Deutsch

**Kurzbeschreibung (max. 132 Zeichen):**

> Baut im Hintergrund einen größeren YouTube-Puffer auf, damit lange Videos auch bei langsamer Verbindung weiterlaufen.

**Ausführliche Beschreibung:**

```
Preload+ verschafft dem YouTube-Player einen größeren Vorsprung.

YouTube puffert normalerweise nur 10–25 Sekunden voraus. Bei einer langsamen oder
instabilen Verbindung reicht das kaum, und das Video bleibt stehen. Preload+
baut eine Reserve von mehreren Minuten auf: Der Player lädt ein Stück weiter
voraus, danach kehrt die Wiedergabe an deine Position zurück.

WAS ES MACHT
• Lädt bei pausiertem Video nach – ohne sichtbaren Sprung
• „Puffer auffüllen“ pausiert kurz, lädt nach und spielt automatisch weiter
• Meldet „Puffer voll“ und teilweise gefüllte Puffer; Livestreams, Shorts und
  Werbung sind als nicht auffüllbar gekennzeichnet
• Optionales Vorladen, wenn das Video nicht sichtbar ist (Hintergrund-Tab)
• Freeze-Frame und Stummschaltung während des kurzen Sprungs
• Diagnose im Popup: Puffer, Sprungweite, Status, letzter Sprung
• Rücksicht auf Datensparmodus und sehr langsame Verbindungen
• Tastenkürzel Alt+Shift+S (an/aus) und Alt+Shift+F (füllen)
• Oberfläche auf Deutsch und Englisch

WAS ES NICHT MACHT
• Keine Downloads, keine Offline-Kopien
• Kein Adblocker, kein Tracking, keine externen Server
• Überspringt Werbung, Livestreams, Shorts und Videos unter zwei Minuten
• Funktioniert nur auf echten Watch-Seiten (youtube.com/watch)

GUT ZU WISSEN
• Mehr Puffer bedeutet mehr Datenverkehr. Der Datensparmodus stoppt das
  automatische Vorladen bei gedrosselten oder sehr langsamen Verbindungen.
• Chromium begrenzt den Medienpuffer auf etwa 150 MB (rund 5 Minuten bei 1080p).
• Vorladen während der Wiedergabe ist optional und standardmäßig aus; es kann ein
  kurzes Standbild zeigen.
• Unabhängiges Projekt, nicht mit YouTube oder Google verbunden.

DATENSCHUTZ
Keine Telemetrie, keine Analyse, keine externen Server. Einstellungen liegen im
Sync-Speicher des Browsers. Vollständige Erklärung: <PRIVACY_URL>
```

**Screenshot-Untertitel:**

1. „Mehr Puffer für lange Videos“
2. „Puffer füllen mit einem Klick“
3. „Vorladen ohne sichtbaren Sprung“
4. „Kontrolle über Puffer und Daten“
